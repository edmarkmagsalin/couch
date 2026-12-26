import { parseCleared, withCleared, type Cleared } from '@couch/core';
import { useEffect, useState } from 'react';

const KEY = 'couch-cleared';
const UNDO_MS = 6_000;

/** Clearing hides messages on this device only. Undo is offered for a few seconds. */
export function useCleared(code: string) {
  // `null` while being read, so cleared messages don't flash up.
  const [cleared, setCleared] = useState<Cleared | null>(null);
  const [undo, setUndo] = useState<{ code: string; time: number } | null>(null);

  useEffect(() => {
    const follow = (changes: Record<string, chrome.storage.StorageChange>) => {
      if (KEY in changes) setCleared(parseCleared(changes[KEY]!.newValue));
    };
    chrome.storage.local.onChanged.addListener(follow);
    void chrome.storage.local.get(KEY).then((stored) => setCleared(parseCleared(stored[KEY])));
    return () => chrome.storage.local.onChanged.removeListener(follow);
  }, []);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  const save = (time: number) => {
    const next = withCleared(cleared ?? {}, code, time);
    setCleared(next);
    void chrome.storage.local.set({ [KEY]: next });
  };

  return {
    since: cleared && (cleared[code] ?? 0),
    canUndo: undo?.code === code,
    clear(time: number) {
      setUndo({ code, time: cleared?.[code] ?? 0 });
      save(time);
    },
    undo() {
      if (undo?.code !== code) return;
      save(undo.time);
      setUndo(null);
    },
  };
}
