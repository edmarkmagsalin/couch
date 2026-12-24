import type { ChatMessage } from '@couch/core';

export interface SyncStatus {
  text: string;
  /** Who everyone can be moved to, when someone is behind. */
  target: string | null;
  /** When the times were read. `null` if never. */
  checkedAt: number | null;
}

/** As written by the database's `sync_room`. */
const SYNCED = 'Everyone synced to ';

const duration = (seconds: number) =>
  (seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`);

/** Read from the newest position check in the chat. */
export function syncStatus(messages: ChatMessage[], username: string): SyncStatus {
  const index = messages.findLastIndex((message) => message.positionCheck);
  const message = messages[index];
  if (!message?.positionCheck) return { text: 'Times not checked yet', target: null, checkedAt: null };

  const { positions, syncTarget } = message.positionCheck;
  const status = (text: string, target: string | null = null) => ({ text, target, checkedAt: message.time });

  if (messages.slice(index + 1).some(({ sender, text }) => sender === 'System' && text.startsWith(SYNCED))) {
    return status('Synced since the last check');
  }
  const known = positions.flatMap(({ username: name, timestamp }) =>
    (timestamp === null ? [] : [{ name, timestamp }]));
  if (syncTarget) {
    const target = Math.min(...known.filter(({ name }) => name === syncTarget).map(({ timestamp }) => timestamp));
    const lag = Math.round(Math.max(...known.map(({ timestamp }) => timestamp)) - target);
    const who = syncTarget === username ? 'You are' : `${syncTarget} is`;
    if (Number.isFinite(lag)) return status(`${who} ${duration(lag)} behind`, syncTarget);
  }
  return status(new Set(known.map(({ name }) => name)).size < 2 ? 'Not enough video times to compare' : 'In sync');
}
