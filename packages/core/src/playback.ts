import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { isNewerState, isPlaybackState } from './sync';
import type { PlaybackState, PlaybackStatus } from './types';

/**
 * Milliseconds to add to this device's clock to get database time. Use it as
 * `currentPosition(state, Date.now() + offset)`. The quickest sample wins.
 */
export async function measureClockOffset(client: SupabaseClient, samples = 3): Promise<number> {
  let best = { roundTrip: Infinity, offset: 0 };
  for (let i = 0; i < samples; i += 1) {
    const sentAt = Date.now();
    const { data, error } = await client.rpc('server_time');
    if (error) throw error;
    const roundTrip = Date.now() - sentAt;
    if (roundTrip < best.roundTrip) best = { roundTrip, offset: data - (sentAt + roundTrip / 2) };
  }
  return best.offset;
}

export async function fetchPlayback(client: SupabaseClient, code: string): Promise<PlaybackState> {
  const { data, error } = await client
    .from('rooms').select('playback_status, position_seconds, playback_updated_at').eq('code', code).single();
  if (error) throw error;
  return {
    status: data.playback_status,
    timestamp: data.position_seconds,
    updatedAt: Date.parse(data.playback_updated_at),
  };
}

/** Play, pause or seek. Leave out `status` to seek. */
export async function setPlayback(
  client: SupabaseClient,
  code: string,
  timestamp: number,
  status?: PlaybackStatus,
): Promise<void> {
  const { error } = await client.rpc('set_playback', {
    code, position_seconds: Math.max(0, timestamp), status: status ?? null,
  });
  if (error) throw error;
}

/** `own` is true for this device's changes, which its player has already applied. */
export function followPlayback(
  channel: RealtimeChannel,
  userId: string,
  onState: (state: PlaybackState, own: boolean) => void,
): void {
  let latest: PlaybackState | undefined;
  channel.on('broadcast', { event: 'playback' }, ({ payload }) => {
    if (!isPlaybackState(payload) || (latest && !isNewerState(payload, latest))) return;
    const { status, timestamp, updatedAt } = payload;
    latest = { status, timestamp, updatedAt };
    onState(latest, (payload as { by?: unknown }).by === userId);
  });
}
