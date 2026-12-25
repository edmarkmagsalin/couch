import type { ChatMessage } from '@couch/core';

/** Other people’s messages that haven’t been on screen. System messages don’t count. */
export function unreadMessages(messages: ChatMessage[], username: string, read: ReadonlySet<string>) {
  return messages.filter(({ id, sender, seenBy }) =>
    sender !== username && sender !== 'System' && !seenBy?.includes(username) && !(id && read.has(id)));
}

export interface Unread {
  count: number;
  /** The newest unread message, or empty. */
  preview: string;
}

export const NONE_UNREAD: Unread = { count: 0, preview: '' };

export function summarize(unread: ChatMessage[]): Unread {
  const last = unread.at(-1);
  return last ? { count: unread.length, preview: `${last.sender}: ${last.text}` } : NONE_UNREAD;
}
