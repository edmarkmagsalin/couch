import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import type { Membership } from './membership';
import { fetchPlayback } from './playback';
import type { Requests } from './requests';
import { isPlaybackState } from './sync';
import type { PlaybackState } from './types';

type Awaitable<T> = T | Promise<T>;

/** What a device with a video, such as the extension, lets others do. */
export interface Player {
  /** `null` when there is no video. */
  getState(): Awaitable<Pick<PlaybackState, 'status' | 'timestamp'> | null>;
  getVolume(): Awaitable<number | null>;
  setVolume(volume: number): void;
}

const isVolume = (value: unknown): value is number =>
  typeof value === 'number' && value >= 0 && value <= 1;

export function servePlayer(requests: Requests, player: Player): void {
  requests.answer('playback', async () => (await player.getState()) ?? undefined);
  requests.answer('volume', async () => (await player.getVolume()) ?? undefined);
  requests.answer('set-volume', async (volume) => {
    if (!isVolume(volume) || (await player.getVolume()) === null) return undefined;
    player.setVolume(volume);
    return true;
  });
}

/** `null` when none of this user's devices has a video. */
export async function askVolume(requests: Requests, username: string): Promise<number | null> {
  const reply = await requests.ask(username, 'volume');
  return isVolume(reply) ? reply : null;
}

export async function setDeviceVolume(requests: Requests, username: string, volume: number): Promise<boolean> {
  return (await requests.ask(username, 'set-volume', volume)) === true;
}

/** Call when the volume changes on the device itself. Pass `null` when the video is gone. */
export async function publishVolume(
  channel: RealtimeChannel,
  { username }: Membership,
  volume: number | null,
): Promise<void> {
  await channel.send({ type: 'broadcast', event: 'volume', payload: { username, volume } });
}

/** Follows the volume of this user's own devices. */
export function followVolume(
  channel: RealtimeChannel,
  { username }: Membership,
  onVolume: (volume: number | null) => void,
): void {
  channel.on('broadcast', { event: 'volume' }, ({ payload }) => {
    if (payload?.username !== username) return;
    onVolume(isVolume(payload.volume) ? payload.volume : null);
  });
}

/**
 * Where someone joining should start: the host's actual position, or the saved
 * one if the host doesn't answer. Call it once the channel is connected.
 */
export async function fetchJoinState(
  client: SupabaseClient,
  requests: Requests,
  { code, host }: Membership,
  clockOffset: number,
): Promise<PlaybackState> {
  const saved = await fetchPlayback(client, code);
  const reply = await requests.ask(host, 'playback');
  const latest = await fetchPlayback(client, code);
  // Someone pressed play, pause or seek while we waited: that wins.
  if (latest.updatedAt !== saved.updatedAt) return latest;

  const state = { ...(reply as object), updatedAt: Date.now() + clockOffset };
  return reply && isPlaybackState(state) ? state : latest;
}
