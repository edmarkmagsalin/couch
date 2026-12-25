import type { SyncedTab } from './messages';

export type PanelState = 'none' | 'open' | 'hidden';

export interface ToggleDeps {
  /** Throws on pages that block extensions. */
  panelState(tabId: number): Promise<PanelState>;
  /** Opens a missing panel, shows a hidden one and closes an open one. */
  runPanel(tabId: number): Promise<void>;
  closePanel(tabId: number): Promise<void>;
  runVideo(tabId: number): Promise<void>;
  readTab(): Promise<SyncedTab | undefined>;
  saveTab(tab: SyncedTab | null): Promise<void>;
  setBlocked(tabId: number, blocked: boolean): void;
}

/** The toolbar icon. A tab with a panel is the tab that syncs, and there is only one. */
export function createToggle(deps: ToggleDeps) {
  let queue = Promise.resolve();

  async function toggle(tabId: number) {
    const state = await deps.panelState(tabId);
    const synced = await deps.readTab();
    await deps.runPanel(tabId);
    deps.setBlocked(tabId, false);
    if (state === 'open') {
      if (synced?.id === tabId) await deps.saveTab(null);
      return;
    }
    if (synced?.id !== tabId) {
      // The old tab may be gone or on another site by now.
      if (synced) await deps.closePanel(synced.id).catch(() => {});
      await deps.saveTab({ id: tabId, publish: true });
    }
    await deps.runVideo(tabId);
  }

  return (tabId: number): Promise<void> => {
    // In turn, so a double click can't open two.
    queue = queue.then(() => toggle(tabId)).catch(() => deps.setBlocked(tabId, true));
    return queue;
  };
}
