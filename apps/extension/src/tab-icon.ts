import type { SyncedTab } from './messages';
import type { Status } from './status';

const path = (suffix: string) => ({ 16: `icons/icon16${suffix}.png`, 32: `icons/icon32${suffix}.png` });
/** The manifest’s default is the grey one. */
export const RED_ICON = path('');
export const GREY_ICON = path('-grey');

export interface TabIconDeps {
  readTab(): Promise<SyncedTab | undefined>;
  status(): Status;
  /** Throws if the tab is gone. */
  setIcon(tabId: number, path: typeof RED_ICON): Promise<void>;
}

/** Red on the syncing tab while its room is fine, grey otherwise. */
export function createTabIcon(deps: TabIconDeps) {
  let queue = Promise.resolve();

  async function apply(others: number[]) {
    const synced = (await deps.readTab())?.id;
    const { code, problem } = deps.status();
    for (const tabId of new Set([...others, ...(synced === undefined ? [] : [synced])])) {
      const red = tabId === synced && !!code && !problem;
      await deps.setIcon(tabId, red ? RED_ICON : GREY_ICON).catch(() => {});
    }
  }

  /** Repaints the syncing tab, and any `others` that may have stopped syncing. */
  return (...others: number[]): Promise<void> => {
    // In turn, so an older colour can't land last.
    queue = queue.then(() => apply(others)).catch((error) => console.warn('Couch: the icon update failed', error));
    return queue;
  };
}
