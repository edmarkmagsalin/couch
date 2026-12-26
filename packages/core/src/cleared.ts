import type { ChatMessage } from './types';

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
