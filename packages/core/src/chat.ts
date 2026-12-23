import type { ChatMessage, ReplyReference } from './types';

export const CHAT_HISTORY_LIMIT = 50;

const PAUSE_TRIGGERS = ['wait', 'brb', 'sandali'];
const EMOJI = /(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F|\p{Emoji_Modifier_Base}\p{Emoji_Modifier}|\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3)/u;

export function containsPauseTrigger(text: string): boolean {
  const normalized = text.toLowerCase();
  return PAUSE_TRIGGERS.some((trigger) => normalized.includes(trigger));
}

export function isEmojiOnly(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;

  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  return [...segmenter.segment(trimmed)].every(({ segment }) => EMOJI.test(segment));
}

/** Stable id for messages saved without one. */
export function getMessageId(message: Partial<ChatMessage>): string {
  if (message.id) return message.id;

  const source = [
    message.sender ?? '',
    Number.isFinite(message.time) ? message.time : '',
    message.text ?? '',
  ].join('\0');
  let first = 2166136261;
  let second = 2246822519;
  for (let index = 0; index < source.length; index += 1) {
    const character = source.charCodeAt(index);
    first = Math.imul(first ^ character, 16777619);
    second = Math.imul(second ^ character, 3266489917);
  }
  return `legacy-${(first >>> 0).toString(36)}-${(second >>> 0).toString(36)}`;
}

/** Trims a quoted message to safe lengths. */
export function normalizeReply(reply: Partial<ReplyReference> | null | undefined): ReplyReference | null {
  if (typeof reply?.id !== 'string' || typeof reply.sender !== 'string' || typeof reply.text !== 'string') {
    return null;
  }
  return {
    id: reply.id.slice(0, 100),
    sender: reply.sender.slice(0, 80),
    text: reply.text.slice(0, 500),
  };
}
