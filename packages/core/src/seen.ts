import type { SupabaseClient } from '@supabase/supabase-js';
import type { Membership } from './membership';
import type { ChatMessage } from './types';

/** Marks other people's messages as seen. Safe to call again with the same ones. */
export async function markSeen(
  client: SupabaseClient,
  { code, username }: Membership,
  messages: ChatMessage[],
): Promise<void> {
  const rows = messages
    .filter(({ sender, seenBy }) => sender !== username && sender !== 'System' && !seenBy?.includes(username))
    .flatMap(({ id }) => (id ? [{ room_code: code, message_id: id, username }] : []));
  if (!rows.length) return;

  const { error } = await client.from('message_seen')
    .upsert(rows, { onConflict: 'room_code,message_id,username', ignoreDuplicates: true });
  if (error) throw error;
}
