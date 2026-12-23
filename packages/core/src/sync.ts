import type { PlaybackState } from './types';

/** A video is only moved when it is further off than this. */
export const SEEK_TOLERANCE_SECONDS = 0.5;
/** Devices further apart than this are offered a sync. */
export const SPREAD_THRESHOLD_SECONDS = 1;

export function isPlaybackState(value: unknown): value is PlaybackState {
  if (typeof value !== 'object' || value === null) return false;
  const { status, timestamp, updatedAt } = value as Record<string, unknown>;
  return (
    (status === 'playing' || status === 'paused') &&
    typeof timestamp === 'number' &&
    Number.isFinite(timestamp) &&
    timestamp >= 0 &&
    typeof updatedAt === 'number' &&
    Number.isFinite(updatedAt)
  );
}

export function currentPosition(state: PlaybackState, now = Date.now()): number {
  const elapsed = state.status === 'playing' ? Math.max(0, now - state.updatedAt) / 1000 : 0;
  return Math.max(0, state.timestamp + elapsed);
}

export const isNewerState = (incoming: PlaybackState, current: PlaybackState) =>
  incoming.updatedAt > current.updatedAt;

export const needsSeek = (actual: number, target: number) =>
  Math.abs(actual - target) > SEEK_TOLERANCE_SECONDS;

export interface Position {
  username: string;
  timestamp: number;
}

/** The slowest user, or null when everyone is close enough. A user with two devices counts once. */
export function furthestBehind(positions: Position[]): Position | null {
  const byUser = new Map<string, number>();
  for (const { username, timestamp } of positions) {
    byUser.set(username, Math.min(timestamp, byUser.get(username) ?? timestamp));
  }
  if (byUser.size < 2) return null;

  const [first, ...rest] = [...byUser].sort((a, b) => a[1] - b[1]);
  const last = rest.at(-1);
  if (!first || !last || last[1] - first[1] <= SPREAD_THRESHOLD_SECONDS) return null;
  return { username: first[0], timestamp: first[1] };
}
