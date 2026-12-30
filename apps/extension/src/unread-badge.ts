export interface BadgeDeps {
  /** An empty text removes the count. */
  setText(text: string): Promise<void>;
  /** The tab whose panel put the count there. Kept, because the service worker restarts. */
  readOwner(): Promise<number | undefined>;
  saveOwner(tabId: number | null): Promise<void>;
}

/** The unread count on the toolbar icon, the same on every tab. */
export function createUnreadBadge(deps: BadgeDeps) {
  let queue = Promise.resolve();

  async function apply(tabId: number, count: number) {
    if (count > 0) {
      await deps.saveOwner(tabId);
      await deps.setText(count > 99 ? '99+' : String(count));
    } else if ((await deps.readOwner()) === tabId) {
      // Only its own count: a panel on another tab may have nothing to read.
      await deps.saveOwner(null);
      await deps.setText('');
    }
  }

  /** Use 0 when the tab's panel is shown, closed or gone. */
  return (tabId: number, count: number): Promise<void> => {
    // In turn, so an older count can't land last.
    queue = queue.then(() => apply(tabId, count)).catch((error) => console.warn('Couch: the unread count failed', error));
    return queue;
  };
}
