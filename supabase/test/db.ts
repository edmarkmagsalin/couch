import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';

// Stand-ins for what Supabase provides, including its permissive default grants.
const SUPABASE_STUB = `
  create role anon; create role authenticated;
  create schema auth; create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create schema cron;
  create function cron.schedule(name text, schedule text, command text) returns bigint
    language sql as 'select 1::bigint';
  create schema realtime;
  create table realtime.messages (extension text);
  alter table realtime.messages enable row level security;
  create function realtime.topic() returns text language sql stable
    as $$ select current_setting('test.topic', true) $$;
  create table realtime.sent (payload jsonb, event text, topic text, private boolean);
  create function realtime.send(payload jsonb, event text, topic text, private boolean) returns void
    language sql as 'insert into realtime.sent values ($1, $2, $3, $4)';
  grant usage on schema public, auth, realtime to anon, authenticated;
  grant select, insert on realtime.messages to authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
`;

export async function createDb() {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  const migrations = new URL('../migrations/', import.meta.url);
  for (const file of readdirSync(migrations).sort()) {
    const sql = readFileSync(new URL(file, migrations), 'utf8');
    // PGlite has no pg_cron: the stub above stands in for it.
    await db.exec(sql.replace('create extension if not exists pg_cron;', ''));
  }
  return db;
}
