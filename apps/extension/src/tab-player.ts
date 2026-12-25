import type { Player } from '@couch/core';
import type { FromTab, ToTab } from './messages';

/** Shorter than the time the asking device waits. */
export const TAB_TIMEOUT_MS = 2_000;

type Report = Extract<FromTab, { type: 'report' }>;

/** The synced tab's video, asked over its port. `send` is false when there is no tab. */
export function createTabPlayer(send: (message: ToTab) => boolean) {
  const pending = new Map<number, (report: Report | null) => void>();
  let lastId = 0;

  function ask(): Promise<Report | null> {
    const id = ++lastId;
    return new Promise((resolve) => {
      const finish = (report: Report | null) => {
        clearTimeout(timer);
        pending.delete(id);
        resolve(report);
      };
      const timer = setTimeout(finish, TAB_TIMEOUT_MS, null);
      pending.set(id, finish);
      if (!send({ type: 'ask', id })) finish(null);
    });
  }

  return {
    getState: async () => (await ask())?.state ?? null,
    getVolume: async () => (await ask())?.volume ?? null,
    setVolume: (volume: number) => void send({ type: 'set-volume', volume }),
    receive: (report: Report) => pending.get(report.id)?.(report),
  } satisfies Player & { receive: (report: Report) => void };
}
