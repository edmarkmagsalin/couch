import type { Participant } from './types';

export const EMPTY_ROOM_GRACE_MS = 60_000;
export const STATUS_CHECK_INTERVAL_MS = 5 * 60_000;
export const REPLY_TIMEOUT_MS = 5_000;

const randomCode = (length: number) =>
  Array.from({ length }, () => Math.floor(Math.random() * 36).toString(36)).join('');

export const isRoomCode = (code: string) => /^[a-z0-9]{6}$/.test(code);
export const createRoomCode = () => randomCode(6);
export const createGuestName = () => `Guest-${randomCode(5)}`;
export const normalizeRoomCode = (code: string) => code.trim().toLowerCase();

/** Unique usernames in join order, host first. */
export function listUsernames(participants: Participant[], host: string | null): string[] {
  const names = [...new Set(participants.map((participant) => participant.username))];
  if (host && names.includes(host)) return [host, ...names.filter((name) => name !== host)];
  return names;
}

/** Keeps the host while any of their devices is connected, else picks the earliest joiner. */
export function resolveHost(participants: Participant[], host: string | null): string | null {
  if (participants.some((participant) => participant.username === host)) return host;
  return participants[0]?.username ?? null;
}
