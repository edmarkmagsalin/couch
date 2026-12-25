import type { SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it, vi } from 'vitest';
import { mergeMessages, sendMessage } from '../src/messages';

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
});
