import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDb } from './db';

const ANA = '00000000-0000-0000-0000-000000000001';
const BEN = '00000000-0000-0000-0000-000000000002';
const EVE = '00000000-0000-0000-0000-000000000003';
let db: PGlite;

/** Runs one statement the way the API would for a signed-in user. */
async function as(uid: string, sql: string) {
  await db.exec(`set test.uid = '${uid}'; set role authenticated`);
  try {
    return await db.query(sql);
  } finally {
    await db.exec('reset role');
  }
}

const react = (uid: string, emoji: string | null, id = 'm1') =>
  as(uid, `select react_to_message('abc123', '${id}', ${emoji === null ? 'null' : `'${emoji}'`})`);
const saved = async () => (await db.query('select username, emoji from message_reactions order by username')).rows;
const sent = async () => (await db.query('select payload from realtime.sent')).rows;

beforeAll(async () => {
  db = await createDb();
  await db.exec(`insert into auth.users values ('${ANA}'), ('${BEN}'), ('${EVE}')`);
  await as(ANA, "select create_room('abc123', 'Ana', 'extension')");
  await as(BEN, "select join_room('abc123', 'Ben', 'remote')");
});

beforeEach(async () => {
  await db.exec(`delete from messages;
    insert into messages (room_code, id, sender, body) values
      ('abc123', 'm1', 'Ana', 'hi'), ('abc123', 's1', 'System', 'Ben joined');
    delete from realtime.sent`);
});

describe('message reactions', () => {
  it('keeps one per name, which can be changed and removed', async () => {
    await react(BEN, '🔥');
    await react(BEN, '♥️');
    await react(ANA, '😂');
    expect(await saved()).toEqual([{ username: 'Ana', emoji: '😂' }, { username: 'Ben', emoji: '♥️' }]);
    await react(BEN, null);
    expect(await saved()).toEqual([{ username: 'Ana', emoji: '😂' }]);
  });

  it('announces each change with the message id only', async () => {
    await react(BEN, '🔥');
    await react(BEN, '🔥');
    await react(BEN, null);
    expect(await sent()).toEqual([{ payload: { id: 'm1' } }, { payload: { id: 'm1' } }]);
  });

  it('stays quiet when a message takes its reactions with it', async () => {
    await react(BEN, '🔥');
    await db.exec("delete from realtime.sent; delete from messages where id = 'm1'");
    expect(await saved()).toEqual([]);
    expect(await sent()).toEqual([]);
  });

  it('refuses system messages, missing messages and long text', async () => {
    await expect(react(BEN, '🔥', 's1')).rejects.toThrow();
    await expect(react(BEN, '🔥', 'nope')).rejects.toThrow();
    await expect(react(BEN, 'x'.repeat(17))).rejects.toThrow();
    await expect(react(BEN, '')).rejects.toThrow();
  });

  it('lets only members react and read, and only through the function', async () => {
    await react(BEN, '🔥');
    await expect(react(EVE, '🔥')).rejects.toThrow('not in this room');
    expect((await as(EVE, 'select * from message_reactions')).rows).toEqual([]);
    expect((await as(ANA, 'select * from message_reactions')).rows).toHaveLength(1);
    await expect(as(ANA, "update message_reactions set emoji = '😂'")).rejects.toThrow('permission denied');
    await expect(as(ANA, 'delete from message_reactions')).rejects.toThrow('permission denied');
  });
});
