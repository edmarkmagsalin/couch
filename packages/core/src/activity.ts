import type { SupabaseClient } from '@supabase/supabase-js';

export type PlaybackAction = 'play' | 'pause' | 'seek';

/** Adds "Ana paused playback at 1:05." to the chat. Call it for a person's action only. */
export async function logPlaybackAction(
  client: SupabaseClient,
  code: string,
  action: PlaybackAction,
  timestamp: number,
): Promise<void> {
  const { error } = await client.rpc('log_playback', { code, action, position_seconds: timestamp });
  if (error) throw error;
}

/** Adds "Ana is playing "Title"." to the chat. */
export async function logMediaChange(client: SupabaseClient, code: string, title: string): Promise<void> {
  if (!title.trim()) return;
  const { error } = await client.rpc('log_media', { code, title });
  if (error) throw error;
}
