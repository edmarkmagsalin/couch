import { describe, expect, it, vi } from 'vitest';
import type { SyncedTab } from '../src/messages';
import { createToggle, type PanelState } from '../src/toggle';

function setup(state: PanelState, synced?: SyncedTab) {
  const deps = {
    panelState: vi.fn(async () => state),
    runPanel: vi.fn(async () => {}),
    closePanel: vi.fn(async () => {}),
    runVideo: vi.fn(async () => {}),
    readTab: vi.fn(async () => synced),
    saveTab: vi.fn(async () => {}),
    setBlocked: vi.fn(),
  };
  return { deps, toggle: createToggle(deps) };
}

describe('toolbar icon', () => {
  it('opens the panel and moves syncing to that tab', async () => {
    const { deps, toggle } = setup('none', { id: 1, publish: false });
    await toggle(2);
    expect(deps.closePanel).toHaveBeenCalledWith(1);
    expect(deps.saveTab).toHaveBeenCalledWith({ id: 2, publish: true });
    expect(deps.runVideo).toHaveBeenCalledWith(2);
  });

  it('stops syncing when it closes the panel', async () => {
    const { deps, toggle } = setup('open', { id: 2, publish: false });
    await toggle(2);
    expect(deps.saveTab).toHaveBeenCalledWith(null);
    expect(deps.runVideo).not.toHaveBeenCalled();
  });

  it('keeps syncing when it shows a hidden panel', async () => {
    const { deps, toggle } = setup('hidden', { id: 2, publish: false });
    await toggle(2);
    expect(deps.saveTab).not.toHaveBeenCalled();
  });

  it('marks a page that blocks extensions and leaves syncing alone', async () => {
    const { deps, toggle } = setup('none');
    deps.panelState.mockRejectedValue(new Error('blocked'));
    await toggle(3);
    expect(deps.setBlocked).toHaveBeenCalledWith(3, true);
    expect(deps.saveTab).not.toHaveBeenCalled();
  });
});
