import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { fetchHistory, mergeMessages, reactToMessage, sendMessage } from '../src/messages';

const room = { code: 'abc123', userId: 'u1', username: 'Ana', host: 'Ana' };
const fake = (code?: string) => {
  const insert = vi.fn(async () => ({ error: code ? { code } : null }));
  return { insert, client: { from: () => ({ insert }) } as unknown as SupabaseClient };
};

describe('messages', () => {
  it('merges by id in time order', () => {
    const message = (id: string, time: number) => ({ id, sender: 'Ana', text: id, time });
    const merged = mergeMessages([message('b', 2)], [message('a', 1), message('b', 2)]);
    expect(merged.map(({ id }) => id)).toEqual(['a', 'b']);
  });

  it('treats a repeated id as already sent', async () => {
    await expect(sendMessage(fake('23505').client, room, { id: '1', text: 'hi' })).resolves.toBeUndefined();
    await expect(sendMessage(fake('42501').client, room, { id: '1', text: 'hi' })).rejects.toBeDefined();
  });

  it('does not send an empty message', async () => {
    const { client, insert } = fake();
    await expect(sendMessage(client, room, { id: '1', text: '  ' })).rejects.toThrow('empty');
    expect(insert).not.toHaveBeenCalled();
  });

  it('reads reactions, and leaves the field out when there are none', async () => {
    const row = (id: string, message_reactions: { username: string; emoji: string }[]) => ({
      id, sender: 'Ana', body: 'hi', reply_to: null, highlighted_usernames: [],
      created_at: '2026-12-30T00:00:00Z', data: null, message_seen: [], message_reactions,
    });
    const rows = [row('2', []), row('1', [{ username: 'Ben', emoji: '🔥' }])];
    const query = { select: () => query, eq: () => query, order: () => query, limit: async () => ({ data: rows, error: null }) };
    const [first, second] = await fetchHistory({ from: () => query } as unknown as SupabaseClient, 'abc123');
    expect(first?.reactions).toEqual([{ username: 'Ben', emoji: '🔥' }]);
    expect(second).not.toHaveProperty('reactions');
  });

  it('sets or removes a reaction through the database function', async () => {
    const rpc = vi.fn(async () => ({ error: null }));
    const client = { rpc } as unknown as SupabaseClient;
    await reactToMessage(client, 'abc123', '1', '🔥');
    await reactToMessage(client, 'abc123', '1', null);
    expect(rpc.mock.calls).toEqual([
      ['react_to_message', { code: 'abc123', message_id: '1', emoji: '🔥' }],
      ['react_to_message', { code: 'abc123', message_id: '1', emoji: null }],
    ]);
  });
});
