import { describe, expect, it } from 'vitest';
import { containsPauseTrigger, getMessageId, isEmojiOnly, normalizeReply } from '../src';

describe('chat', () => {
  it('detects pause words', () => {
    expect(containsPauseTrigger('BRB')).toBe(true);
    expect(containsPauseTrigger('Sandali lang')).toBe(true);
    expect(containsPauseTrigger('play it')).toBe(false);
  });

  it('detects emoji-only messages', () => {
    expect(isEmojiOnly('😂🔥')).toBe(true);
    expect(isEmojiOnly('lol 😂')).toBe(false);
    expect(isEmojiOnly('123')).toBe(false);
  });

  it('keeps or derives message ids', () => {
    const message = { sender: 'Ana', text: 'hi', time: 1 };
    expect(getMessageId({ ...message, id: 'a' })).toBe('a');
    expect(getMessageId(message)).toBe(getMessageId({ ...message }));
    expect(getMessageId(message)).toMatch(/^legacy-/);
  });

  it('validates and trims replies', () => {
    expect(normalizeReply({ id: 'a' })).toBeNull();
    expect(normalizeReply({ id: 'a', sender: 'Ana', text: 'x'.repeat(900) })?.text).toHaveLength(500);
  });
});
