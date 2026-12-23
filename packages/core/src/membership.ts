import type { SupabaseClient } from '@supabase/supabase-js';
import { ensureSignedIn } from './auth';
import { createRoomCode, normalizeRoomCode } from './room';
import type { ClientType } from './types';

const DUPLICATE_KEY = '23505';
const CODE_ATTEMPTS = 3;

export interface Membership {
  code: string;
  userId: string;
  username: string;
  host: string;
}

export interface JoinOptions {
  username: string;
  clientType: ClientType;
}

export async function readHost(client: SupabaseClient, code: string): Promise<string> {
  const { data, error } = await client.from('rooms').select('host_name').eq('code', code).single();
  if (error) throw error;
  return data.host_name;
}

export async function createRoom(
  client: SupabaseClient,
  { username, clientType }: JoinOptions,
): Promise<Membership> {
  const userId = await ensureSignedIn(client.auth);
  const name = username.trim();

  for (let attempt = 1; ; attempt += 1) {
    const code = createRoomCode();
    const { error } = await client.rpc('create_room', { code, username: name, client_type: clientType });
    if (!error) return { code, userId, username: name, host: name };
    // Another room already has this code: try a new one.
    if (error.code !== DUPLICATE_KEY || attempt === CODE_ATTEMPTS) throw error;
  }
}

export async function joinRoom(
  client: SupabaseClient,
  roomCode: string,
  { username, clientType }: JoinOptions,
): Promise<Membership> {
  const userId = await ensureSignedIn(client.auth);
  const code = normalizeRoomCode(roomCode);
  const name = username.trim();

  const { error } = await client.rpc('join_room', { code, username: name, client_type: clientType });
  if (error) throw error;
  return { code, userId, username: name, host: await readHost(client, code) };
}

export async function leaveRoom(
  client: SupabaseClient,
  { code, userId }: Pick<Membership, 'code' | 'userId'>,
): Promise<void> {
  const { error } = await client.from('room_members').delete().eq('room_code', code).eq('user_id', userId);
  if (error) throw error;
}
