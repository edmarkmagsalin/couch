import { afterEach, describe, expect, it, vi } from 'vitest';
import { ANNOUNCE_DELAY_MS, createTabSync } from '../src/tab-sync';

function setup() {
  const deps = {
    roomState: vi.fn(async () => ({ status: 'paused' as const, timestamp: 90 })),
    setPlayback: vi.fn(async () => {}),
    joinState: vi.fn(async () => ({ status: 'playing' as const, timestamp: 80 })),
    logAction: vi.fn(async () => {}),
    logMedia: vi.fn(async () => {}),
    send: vi.fn(),
    onError: vi.fn(),
  };
  return { deps, sync: createTabSync(deps) };
}

const state = { status: 'playing' as const, timestamp: 5 };
afterEach(() => vi.useRealTimers());

describe('tab sync', () => {
  it('moves a guest to the room, and sets the room from a new host tab', async () => {
    const { deps, sync } = setup();
    await sync.handle({ type: 'ready', state });
    expect(deps.send).toHaveBeenCalledWith({ type: 'apply', state: { status: 'paused', timestamp: 90 } });
    await sync.handle({ type: 'ready', state }, 'publish');
    expect(deps.setPlayback).toHaveBeenCalledWith(5, 'playing');
    expect(deps.send).toHaveBeenCalledOnce();
  });

  it("starts a new guest tab at the host's position", async () => {
    const { deps, sync } = setup();
    await sync.handle({ type: 'ready', state }, 'join');
    expect(deps.send).toHaveBeenCalledWith({ type: 'apply', state: { status: 'playing', timestamp: 80 } });
    expect(deps.roomState).not.toHaveBeenCalled();
  });

  it('announces only the seek when a pause and seek come together', async () => {
    vi.useFakeTimers();
    const { deps, sync } = setup();
    void sync.handle({ type: 'action', action: 'pause', timestamp: 5 });
    void sync.handle({ type: 'action', action: 'seek', timestamp: 40 });
    await vi.advanceTimersByTimeAsync(ANNOUNCE_DELAY_MS);
    expect(deps.setPlayback.mock.calls).toEqual([[5, 'paused'], [40, undefined]]);
    expect(deps.logAction.mock.calls).toEqual([['seek', 40]]);
  });
});
