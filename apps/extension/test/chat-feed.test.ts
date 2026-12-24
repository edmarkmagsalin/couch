import { describe, expect, it, vi } from 'vitest';
import { createChatFeed } from '../src/chat-feed';

const message = (id: string) => ({ id, sender: 'Ana', text: id, time: Number(id) });

describe('chat feed', () => {
  it('sends history and new messages, and drops those of an old room', async () => {
    const listener = vi.fn();
    const feed = createChatFeed(async () => [message('1')], vi.fn());
    feed.setRoom('abc123');
    feed.listen(listener);
    await feed.load();
    feed.add('abc123', [message('2')]);
    expect(listener.mock.lastCall![0].messages).toEqual([message('1'), message('2')]);

    feed.setRoom('');
    feed.add('abc123', [message('3')]);
    expect(listener.mock.lastCall![0]).toEqual({ code: '', messages: [] });
  });
});
