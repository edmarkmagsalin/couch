import { useEffect, useState } from 'react';

export const DOCKS = ['left', 'bottom', 'right', 'float'] as const;
export type Dock = (typeof DOCKS)[number];

const KEY = 'couch-dock';

export const parseDock = (value: unknown): Dock => DOCKS.find((dock) => dock === value) ?? 'right';

/** Where the panel sits: one choice for every website. `null` while it is being read. */
export function useDock() {
  const [dock, setDock] = useState<Dock | null>(null);

  useEffect(() => {
    const follow = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (KEY in changes) setDock(parseDock(changes[KEY]!.newValue));
    };
    chrome.storage.local.onChanged.addListener(follow);
    void chrome.storage.local.get(KEY).then((stored) => setDock(parseDock(stored[KEY])));
    return () => chrome.storage.local.onChanged.removeListener(follow);
  }, []);

  const choose = (next: Dock) => {
    setDock(next);
    void chrome.storage.local.set({ [KEY]: next });
  };

  return [dock, choose] as const;
}
