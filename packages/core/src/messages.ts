import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { CHAT_HISTORY_LIMIT, normalizeReply } from './chat';
import type { Membership } from './membership';
import type { ChatMessage, MessageReaction, PositionCheck, ReplyReference } from './types';

export const NAME_MAX_LENGTH = 15;
export const MESSAGE_MAX_LENGTH = 2000;

const DUPLICATE_KEY = '23505';
const COLUMNS = 'id, sender, body, reply_to, highlighted_usernames, created_at, data, message_seen(username), message_reactions(username, emoji)';

interface MessageRow {
  id: string;
  sender: string;
  body: string;
  reply_to: ReplyReference | null;
  highlighted_usernames: string[];
  created_at: string;
  data: (PositionCheck & { kind: 'positions' }) | null;
  message_seen: { username: string }[];
  message_reactions: MessageReaction[];
}

function toMessage(row: MessageRow): ChatMessage {
  const replyTo = normalizeReply(row.reply_to);
  return {
    id: row.id,
    sender: row.sender,
    text: row.body,
    time: Date.parse(row.created_at),
    seenBy: row.message_seen.map(({ username }) => username),
    ...(replyTo ? { replyTo } : {}),
    ...(row.message_reactions.length ? { reactions: row.message_reactions } : {}),
    ...(row.data?.kind === 'positions'
      ? { positionCheck: { heading: row.data.heading, syncTarget: row.data.syncTarget, positions: row.data.positions } }
      : {}),
    ...(row.highlighted_usernames.length ? { highlightedUsernames: row.highlighted_usernames } : {}),
  };
}

/** Adds or replaces messages by id, oldest first, keeping the newest 50. */
export function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map([...current, ...incoming].map((message) => [message.id, message]));
  return [...byId.values()].sort((a, b) => a.time - b.time).slice(-CHAT_HISTORY_LIMIT);
}

export async function fetchHistory(client: SupabaseClient, code: string): Promise<ChatMessage[]> {
  const { data, error } = await client
    .from('messages').select(COLUMNS).eq('room_code', code)
    .order('seq', { ascending: false }).limit(CHAT_HISTORY_LIMIT);
  if (error) throw error;
  return (data as MessageRow[]).reverse().map(toMessage);
}

export interface OutgoingMessage {
  /** Make it once per message and reuse it when retrying. */
  id: string;
  text: string;
  replyTo?: ReplyReference | null;
}

export async function sendMessage(
  client: SupabaseClient,
  { code, userId, username }: Membership,
  { id, text, replyTo }: OutgoingMessage,
): Promise<void> {
  if (!text.trim()) throw new Error('Message is empty');
  if (text.length > MESSAGE_MAX_LENGTH) throw new Error('Message is too long');

  const { error } = await client.from('messages').insert({
    room_code: code, id, user_id: userId, sender: username, body: text, reply_to: normalizeReply(replyTo),
  });
  // A duplicate id means an earlier attempt already arrived.
  if (error && error.code !== DUPLICATE_KEY) throw error;
}

/** Sets or changes this person’s reaction. `null` removes it. */
export async function reactToMessage(
  client: SupabaseClient,
  code: string,
  messageId: string,
  emoji: string | null,
): Promise<void> {
  const { error } = await client.rpc('react_to_message', { code, message_id: messageId, emoji });
  if (error) throw error;
}

/**
 * Calls `onMessage` for each new message, including this device's own, and again
 * when someone sees it or reacts to it. Combine the results with `mergeMessages`.
 */
export function followMessages(
  client: SupabaseClient,
  channel: RealtimeChannel,
  code: string,
  onMessage: (message: ChatMessage) => void,
  onError: (error: unknown) => void,
): void {
  async function load(ids: string[]) {
    const { data, error } = await client
      .from('messages').select(COLUMNS).eq('room_code', code).in('id', ids);
    if (error) throw error;
    (data as MessageRow[]).map(toMessage).forEach(onMessage);
  }

  channel.on('broadcast', { event: 'message' }, ({ payload }) => {
    const ids = [payload?.id, ...(Array.isArray(payload?.ids) ? payload.ids : [])]
      .filter((id): id is string => typeof id === 'string');
    if (ids.length) void load(ids).catch(onError);
  });
}
