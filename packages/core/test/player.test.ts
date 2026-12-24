import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { askVolume, fetchJoinState, servePlayer, setDeviceVolume, type Player } from '../src/player';
import { connectRequests } from '../src/requests';

type Listener = (event: { payload: unknown }) => void;

/** Channels that deliver to each other but not to themselves. */
function room() {
  const all: Map<string, Listener>[] = [];
  return (username: string, userId: string) => {
    const listeners = new Map<string, Listener>();
    all.push(listeners);
    const channel = {
      on(_type: string, { event }: { event: string }, run: Listener) {
        listeners.set(event, run);
        return channel;
      },
      async send({ event, payload }: { event: string; payload: unknown }) {
        all.filter((other) => other !== listeners).forEach((other) => other.get(event)?.({ payload }));
        return 'ok';
      },
    };
    const membership = { code: 'abc123', userId, username, host: 'Ana' };
    return connectRequests(channel as unknown as RealtimeChannel, membership);
  };
}

const player = (volume: number | null): Player => ({
  getState: () => (volume === null ? null : { status: 'playing', timestamp: 42 }),
  getVolume: () => volume,
  setVolume: vi.fn(),
});

afterEach(() => vi.useRealTimers());

describe('player requests', () => {
  it('reaches only that user, skipping a device without a video', async () => {
    const join = room();
    const remote = join('Ana', 'u1');
    const empty = player(null);
    const other = player(0.9);
    const video = player(0.4);
    servePlayer(join('Ana', 'u2'), empty);
    servePlayer(join('Ben', 'u3'), other);
    servePlayer(join('Ana', 'u4'), video);

    expect(await askVolume(remote, 'Ana')).toBe(0.4);
    expect(await setDeviceVolume(remote, 'Ana', 0.2)).toBe(true);
    expect(video.setVolume).toHaveBeenCalledWith(0.2);
    expect(other.setVolume).not.toHaveBeenCalled();
    expect(empty.setVolume).not.toHaveBeenCalled();
  });

  it('waits for a device that answers later', async () => {
    const join = room();
    const remote = join('Ana', 'u1');
    servePlayer(join('Ana', 'u2'), { ...player(1), getVolume: async () => 0.7 });

    expect(await askVolume(remote, 'Ana')).toBe(0.7);
  });

  it('gives up when nobody answers', async () => {
    vi.useFakeTimers();
    const reply = askVolume(room()('Ana', 'u1'), 'Ana');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(await reply).toBeNull();
  });

  it("starts a joiner at the host's position", async () => {
    const join = room();
    const ben = join('Ben', 'u2');
    servePlayer(join('Ana', 'u1'), player(1));
    const saved = { playback_status: 'paused', position_seconds: 3, playback_updated_at: '2026-01-01' };
    const query = { select: () => query, eq: () => query, single: async () => ({ data: saved, error: null }) };
    const client = { from: () => query } as unknown as SupabaseClient;

    const state = await fetchJoinState(client, ben, { code: 'abc123', userId: 'u2', username: 'Ben', host: 'Ana' }, 0);
    expect(state).toMatchObject({ status: 'playing', timestamp: 42 });
  });
});
