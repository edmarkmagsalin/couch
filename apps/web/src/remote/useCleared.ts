import { parseCleared, withCleared, type Cleared } from '@couch/core';
import { useEffect, useState } from 'react';

const KEY = 'couch-cleared';
const UNDO_MS = 6_000;

function read(): Cleared {
  try {
    return parseCleared(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  } catch {
    // Blocked or damaged storage: nothing is cleared.
    return {};
  }
}

/** Clearing hides messages in this browser only. Undo is offered for a few seconds. */
export function useCleared(code: string) {
  const [cleared, setCleared] = useState(read);
  const [undo, setUndo] = useState<{ code: string; time: number } | null>(null);

  // Keeps other tabs of this browser the same.
  useEffect(() => {
    const follow = (event: StorageEvent) => {
      if (event.key === KEY) setCleared(read());
    };
    addEventListener('storage', follow);
    return () => removeEventListener('storage', follow);
  }, []);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  const save = (time: number) => {
    const next = withCleared(cleared, code, time);
    setCleared(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Still cleared until the page reloads.
    }
  };

  return {
    since: cleared[code] ?? 0,
    canUndo: undo?.code === code,
    clear(time: number) {
      setUndo({ code, time: cleared[code] ?? 0 });
      save(time);
    },
    undo() {
      if (undo?.code !== code) return;
      save(undo.time);
      setUndo(null);
    },
  };
}
