import type { ChatMessage } from '@couch/core';
import { useEffect, useState } from 'react';

const KEY = 'couch-cleared';
/** Rooms remembered. Rooms expire after a day idle, so a few are enough. */
const ROOMS = 20;

/** Room code to the time of the newest message cleared there. */
export type Cleared = Record<string, number>;

export function parseCleared(value: unknown): Cleared {
  return Object.fromEntries(
    Object.entries((value ?? {}) as object).filter((entry): entry is [string, number] => Number.isFinite(entry[1])),
  );
}

/** A time of 0 forgets the room. The oldest rooms are dropped first. */
export function withCleared(cleared: Cleared, code: string, time: number): Cleared {
  const others = Object.entries(cleared).filter(([room]) => room !== code);
  return Object.fromEntries((time ? [...others, [code, time] as const] : others).slice(-ROOMS));
}

export const after = (messages: ChatMessage[], time: number) => messages.filter((message) => message.time > time);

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
