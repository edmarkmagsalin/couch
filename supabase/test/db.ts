import { PGlite } from '@electric-sql/pglite';
import { readdirSync, readFileSync } from 'node:fs';

// Stand-ins for what Supabase provides, including its permissive default grants.
const SUPABASE_STUB = `
  create role anon; create role authenticated;
  create schema auth; create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create schema realtime;
  create table realtime.messages (extension text);
  alter table realtime.messages enable row level security;
  create function realtime.topic() returns text language sql stable
    as $$ select current_setting('test.topic', true) $$;
  grant usage on schema public, auth, realtime to anon, authenticated;
  grant select, insert on realtime.messages to authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated;
`;

export async function createDb() {
  const db = new PGlite();
  await db.exec(SUPABASE_STUB);
  const migrations = new URL('../migrations/', import.meta.url);
  for (const file of readdirSync(migrations).sort()) {
    await db.exec(readFileSync(new URL(file, migrations), 'utf8'));
  }
  return db;
}
