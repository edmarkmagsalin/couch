import { afterEach, describe, expect, it, vi } from 'vitest';
import { createTabPlayer, TAB_TIMEOUT_MS } from '../src/tab-player';

const state = { status: 'playing' as const, timestamp: 12 };
afterEach(() => vi.useRealTimers());

describe('tab player', () => {
  it('matches each answer to its question', async () => {
    const send = vi.fn(() => true);
    const player = createTabPlayer(send);
    const position = player.getState();
    const volume = player.getVolume();
    player.receive({ type: 'report', id: 2, state, volume: 0.3 });
    player.receive({ type: 'report', id: 1, state, volume: 0.3 });

    expect(await position).toEqual(state);
    expect(await volume).toBe(0.3);
  });

  it('has nothing to say without a tab, or when the tab is silent', async () => {
    vi.useFakeTimers();
    expect(await createTabPlayer(() => false).getVolume()).toBeNull();

    const reply = createTabPlayer(() => true).getState();
    await vi.advanceTimersByTimeAsync(TAB_TIMEOUT_MS);
    expect(await reply).toBeNull();
  });
});
