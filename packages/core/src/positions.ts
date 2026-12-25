import type { SupabaseClient } from '@supabase/supabase-js';
import type { Membership } from './membership';
import { fetchPlayback } from './playback';
import type { Requests } from './requests';
import { listUsernames, STATUS_CHECK_INTERVAL_MS } from './room';
import { furthestBehind, type Position } from './sync';
import type { Participant, PlayerPosition } from './types';

export interface PositionSource {
  requests: Requests;
  membership: Membership;
  participants: Participant[];
  /** This device's video position, if it has one. Other devices can't ask it. */
  ownPosition?: number | null;
}

/** Each online user's video position, host first. `null` means unavailable. */
export async function collectPositions(
  { requests, membership, participants, ownPosition }: PositionSource,
): Promise<PlayerPosition[]> {
  return Promise.all(listUsernames(participants, membership.host).map(async (username) => {
    if (username === membership.username && typeof ownPosition === 'number') {
      return { username, timestamp: ownPosition };
    }
    const reply = await requests.ask(username, 'playback') as { timestamp?: unknown } | null;
    const timestamp = typeof reply?.timestamp === 'number' ? reply.timestamp : null;
    return { username, timestamp };
  }));
}

const available = (positions: PlayerPosition[]) =>
  positions.filter((position): position is Position => position.timestamp !== null);

/** Posts everyone's position in the chat. */
export async function checkPositions(
  client: SupabaseClient,
  source: PositionSource,
  onDemand: boolean,
): Promise<void> {
  const positions = await collectPositions(source);
  const { error } = await client.rpc('log_positions', {
    code: source.membership.code,
    positions,
    sync_target: furthestBehind(available(positions))?.username ?? null,
    on_demand: onDemand,
  });
  if (error) throw error;
}

/** Moves everyone to `username`, if they are still the furthest behind. */
export async function syncToFurthestBehind(
  client: SupabaseClient,
  source: PositionSource,
  username: string,
): Promise<void> {
  const { code } = source.membership;
  const before = await fetchPlayback(client, code);
  const target = furthestBehind(available(await collectPositions(source)));
  if (target?.username !== username) {
    throw new Error('Playback times changed. Check them again before syncing.');
  }
  if ((await fetchPlayback(client, code)).updatedAt !== before.updatedAt) {
    throw new Error('The room changed. Check playback times and try again.');
  }
  const { error } = await client.rpc('sync_room', { code, username, position_seconds: target.timestamp });
  if (error) throw error;
}

/** Runs the timed check while this device belongs to the host. Returns a stop function. */
export function scheduleStatusChecks(
  isHost: () => boolean,
  check: () => Promise<void>,
  onError: (error: unknown) => void,
): () => void {
  const timer = setInterval(() => {
    if (isHost()) void check().catch(onError);
  }, STATUS_CHECK_INTERVAL_MS);
  return () => clearInterval(timer);
}
