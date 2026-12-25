import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { createDb } from './db';

let db: PGlite;
const count = async (table: string) =>
  (await db.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0]?.n;

beforeAll(async () => {
  db = await createDb();
});

describe('schema', () => {
  it('rejects a bad room code', async () => {
    await expect(db.exec("insert into rooms (code, host_name) values ('NOPE', 'Ana')")).rejects.toThrow();
  });

  it('enables row level security on every table', async () => {
    const open = await db.query(
      "select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity",
    );
    expect(open.rows).toEqual([]);
  });

  it('keeps 50 messages and removes everything with the room', async () => {
    await db.exec("insert into rooms (code, host_name) values ('abc123', 'Ana')");
    for (let i = 1; i <= 52; i += 1) {
      await db.exec(`insert into messages (room_code, id, sender, body) values ('abc123', '${i}', 'Ana', 'hi')`);
      if (i === 1) await db.exec("insert into message_seen (room_code, message_id, username) values ('abc123', '1', 'Ben')");
    }
    expect(await count('messages')).toBe(50);
    expect(await count('message_seen')).toBe(0);
    await db.exec("delete from rooms where code = 'abc123'");
    expect(await count('messages')).toBe(0);
  });
});

describe('name length', () => {
  const room = (code: string, name: string) =>
    db.query('insert into rooms (code, host_name) values ($1, $2)', [code, name]);

  it('allows 1 to 15 characters', async () => {
    await expect(room('name01', 'a'.repeat(15))).resolves.toBeDefined();
    await expect(room('name02', 'a'.repeat(16))).rejects.toThrow();
    await expect(room('name03', '   ')).rejects.toThrow();
  });
});
