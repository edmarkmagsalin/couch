import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { followPlayback, measureClockOffset } from '../src/playback';

afterEach(() => vi.useRealTimers());

describe('playback', () => {
  it('takes the clock offset from the quickest sample', async () => {
    vi.useFakeTimers({ now: 1_000 });
    const delays = [400, 20, 200];
    const client = {
      rpc: async () => {
        const delay = delays.shift()!;
        const data = Date.now() + delay / 2 + (delay === 20 ? 5_000 : 9_000);
        vi.advanceTimersByTime(delay);
        return { data, error: null };
      },
    } as unknown as SupabaseClient;
    expect(await measureClockOffset(client)).toBe(5_000);
  });

  it('ignores invalid and older states and marks its own', () => {
    let receive: (event: { payload: object }) => void = () => {};
    const channel = { on: (_type: string, _filter: object, run: typeof receive) => { receive = run; } };
    const onState = vi.fn();
    followPlayback(channel as unknown as RealtimeChannel, 'u1', onState);

    receive({ payload: { status: 'playing', timestamp: 5, updatedAt: 20, by: 'u1' } });
    receive({ payload: { status: 'paused', timestamp: 1, updatedAt: 10, by: 'u2' } });
    receive({ payload: { status: 'stopped' } });
    expect(onState).toHaveBeenCalledOnce();
    expect(onState).toHaveBeenCalledWith({ status: 'playing', timestamp: 5, updatedAt: 20 }, true);
  });
});
