import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from './db';

const ANA = '00000000-0000-0000-0000-000000000001';
const BEN = '00000000-0000-0000-0000-000000000002';
const EVE = '00000000-0000-0000-0000-000000000003';
let db: PGlite;

/** Runs one statement the way the API would for a signed-in user. */
async function as(uid: string, sql: string, topic = 'room:abc123') {
  await db.exec(`set test.uid = '${uid}'; set test.topic = '${topic}'; set role authenticated`);
  try {
    return await db.query(sql);
  } finally {
    await db.exec('reset role');
  }
}

const send = (uid: string, sender: string, id: string) =>
  as(uid, `insert into messages (room_code, id, user_id, sender, body)
    values ('abc123', '${id}', '${uid}', '${sender}', 'hi')`);

beforeAll(async () => {
  db = await createDb();
  await db.exec(`insert into auth.users values ('${ANA}'), ('${BEN}'), ('${EVE}')`);
  await as(ANA, "select create_room('abc123', 'Ana', 'extension')");
  await as(BEN, "select join_room('abc123', 'Ben', 'remote')");
  await db.exec("insert into realtime.messages values ('broadcast')");
});

describe('access', () => {
  it('lets the daily keepalive run without signing in, and nothing else', async () => {
    await db.exec('set role anon');
    try {
      expect((await db.query('select keepalive() as ok')).rows).toEqual([{ ok: true }]);
      await expect(db.query('select * from rooms')).rejects.toThrow('permission denied');
    } finally {
      await db.exec('reset role');
    }
  });

  it('lets members chat and read', async () => {
    await send(ANA, 'Ana', 'm1');
    expect((await as(BEN, "select * from messages where sender <> 'System'")).rows).toHaveLength(1);
    await as(BEN, "insert into message_seen (room_code, message_id, username) values ('abc123', 'm1', 'Ben')");
  });

  it('announces only the message id, on the private room channel', async () => {
    const sent = await db.query("select * from realtime.sent where payload->>'id' = 'm1'");
    expect(sent.rows).toEqual([{ payload: { id: 'm1' }, event: 'message', topic: 'room:abc123', private: true }]);
  });

  it('announces seen messages once', async () => {
    await db.exec('delete from message_seen; delete from realtime.sent');
    const mark = () => as(BEN, `insert into message_seen (room_code, message_id, username)
      values ('abc123', 'm1', 'Ben') on conflict do nothing`);
    await mark();
    await mark();
    const sent = await db.query('select payload from realtime.sent where payload is not null');
    expect(sent.rows).toEqual([{ payload: { ids: ['m1'] } }]);
  });

  it('hides everything from outsiders', async () => {
    for (const table of ['rooms', 'room_members', 'messages', 'message_seen', 'realtime.messages']) {
      expect((await as(EVE, `select * from ${table}`)).rows).toEqual([]);
    }
    await expect(send(EVE, 'Eve', 'm2')).rejects.toThrow();
    await expect(as(EVE, "insert into realtime.messages values ('broadcast')")).rejects.toThrow();
  });

  it('allows the room channel only', async () => {
    expect((await as(BEN, 'select * from realtime.messages')).rows).toHaveLength(1);
    expect((await as(BEN, 'select * from realtime.messages', 'room:zzz999')).rows).toEqual([]);
  });

  it('blocks impersonation, host changes and direct joins', async () => {
    await expect(send(BEN, 'Ana', 'm3')).rejects.toThrow();
    await expect(as(BEN, "update rooms set host_name = 'Ben'")).rejects.toThrow();
    await expect(as(EVE, `insert into room_members values ('abc123', '${EVE}', 'Eve', 'remote')`)).rejects.toThrow();
    await expect(as(EVE, "select join_room('abc123', 'System', 'remote')")).rejects.toThrow();
    await expect(as(EVE, "select join_room('nope00', 'Eve', 'remote')")).rejects.toThrow('Room does not exist');
  });

  it('keeps pruning when a member sends', async () => {
    for (let i = 0; i < 52; i += 1) await send(ANA, 'Ana', `p${i}`);
    expect((await as(ANA, 'select * from messages')).rows).toHaveLength(50);
  });

  it('moves the host once, and only for members', async () => {
    const claim = async (uid: string) =>
      (await as(uid, "select claim_host('abc123', 'Ana') as ok")).rows[0];
    expect(await claim(EVE)).toEqual({ ok: false });
    expect(await claim(BEN)).toEqual({ ok: true });
    expect(await claim(ANA)).toEqual({ ok: false });
  });

  it('expires only rooms idle for 24 hours', async () => {
    const age = () => db.exec("update rooms set last_active_at = now() - interval '25 hours'");
    const rooms = async () => (await db.query('select code from rooms')).rows.length;
    await age();
    await as(EVE, "select touch_room('abc123')");
    await as(ANA, "select touch_room('abc123')");
    await db.exec('select private.expire_rooms()');
    expect(await rooms()).toBe(1);

    await age();
    await as(EVE, "select touch_room('abc123')");
    await db.exec('begin; select private.expire_rooms()');
    expect(await rooms()).toBe(0);
    await db.exec('rollback');
  });

  it('announces extensions joining and the new host, not remotes', async () => {
    await db.exec("delete from messages; delete from room_members where username = 'Ben'");
    expect((await db.query('select * from messages')).rows).toEqual([]);

    await as(EVE, "select join_room('abc123', 'Eve', 'extension')");
    await as(EVE, "select join_room('abc123', 'Eve', 'extension')");
    await db.exec("update rooms set host_name = 'Eve'");
    await as(EVE, 'delete from room_members where user_id = auth.uid()');
    const after = await db.query<{ body: string }>('select body from messages order by seq');
    expect(after.rows.map(({ body }) => body)).toEqual([
      'Eve joined the party.', 'Eve is now the room host.', 'Eve left the party.',
    ]);
    await as(BEN, "select join_room('abc123', 'Ben', 'remote')");
  });

  it('lets only members change playback, and announces it', async () => {
    await db.exec('delete from realtime.sent');
    await expect(as(EVE, "select set_playback('abc123', 5, 'playing')")).rejects.toThrow();
    await expect(as(BEN, 'update rooms set position_seconds = 9')).rejects.toThrow();
    await as(BEN, "select set_playback('abc123', 5, 'playing')");
    await as(BEN, "select set_playback('abc123', 30)");
    const sent = await db.query<{ payload: object }>(
      "select payload from realtime.sent where event = 'playback'");
    expect(sent.rows.map(({ payload }) => payload)).toMatchObject([
      { status: 'playing', timestamp: 5, by: BEN },
      { status: 'playing', timestamp: 30, by: BEN },
    ]);
  });

  it('pauses for everyone on a trigger word', async () => {
    await as(ANA, "select set_playback('abc123', 10, 'playing')");
    await db.exec('delete from realtime.sent');
    await as(BEN, `insert into messages (room_code, id, user_id, sender, body)
      values ('abc123', 'w2', '${BEN}', 'Ben', 'Wait lang')`);
    const sent = await db.query<{ payload: { status: string; timestamp: number; by: null } }>(
      "select payload from realtime.sent where event = 'playback'");
    expect(sent.rows).toHaveLength(1);
    expect(sent.rows[0]?.payload).toMatchObject({ status: 'paused', by: null });
    expect(sent.rows[0]?.payload.timestamp).toBeGreaterThanOrEqual(10);
  });

  it('writes playback messages for members only', async () => {
    await expect(as(EVE, "select log_media('abc123', 'Up')")).rejects.toThrow();
    await as(BEN, "select log_playback('abc123', 'pause', 3725.9)");
    await as(BEN, "select log_playback('abc123', 'seek', 65)");
    await as(BEN, "select log_media('abc123', ' Up ')");
    const { rows } = await db.query<{ body: string }>('select body from messages order by seq desc limit 3');
    expect(rows.map(({ body }) => body).reverse()).toEqual([
      'Ben paused playback at 1:02:05.', 'Ben changed the playback time at 1:05.', 'Ben is playing "Up".',
    ]);
  });

  it('posts positions once per interval and syncs the room', async () => {
    const check = () => as(BEN, `select log_positions('abc123',
      '[{"username":"Ana","timestamp":65},{"username":"Ben","timestamp":null},{"username":"Zed","timestamp":1}]',
      'Ana', false)`);
    await db.exec("update rooms set host_name = 'Ana'; delete from messages");
    await check();
    await check();
    const posted = await db.query<{ body: string }>('select body from messages');
    expect(posted.rows).toEqual([{ body: 'Status check every 5 mins\nAna (host): 1:05\nBen: unavailable' }]);

    await db.exec('delete from realtime.sent');
    await expect(as(EVE, "select sync_room('abc123', 'Ana', 1)")).rejects.toThrow();
    await as(BEN, "select sync_room('abc123', 'Ana', 65)");
    const sent = await db.query("select payload from realtime.sent where event = 'playback'");
    expect(sent.rows).toMatchObject([{ payload: { status: 'playing', timestamp: 65, by: null } }]);
    await expect(as(BEN, `insert into messages (room_code, id, user_id, sender, body, data)
      values ('abc123', 'x', '${BEN}', 'Ben', 'hi', '{}')`)).rejects.toThrow();
  });

  it('removes access after leaving', async () => {
    await as(BEN, 'delete from room_members where user_id = auth.uid()');
    expect((await as(BEN, 'select * from messages')).rows).toEqual([]);
  });
});
