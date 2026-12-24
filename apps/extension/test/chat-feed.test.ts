import { describe, expect, it, vi } from 'vitest';
import { createChatFeed } from '../src/chat-feed';

const message = (id: string) => ({ id, sender: 'Ana', text: id, time: Number(id) });

describe('chat feed', () => {
  it('sends history and new messages, and drops those of an old room', async () => {
    const listener = vi.fn();
    const feed = createChatFeed(async () => [message('1')], vi.fn(async () => {}), vi.fn());
    feed.setRoom('abc123');
    feed.listen(listener);
    await feed.load();
    feed.add('abc123', [message('2')]);
    expect(listener.mock.lastCall![0].messages).toEqual([message('1'), message('2')]);

    feed.setRoom('');
    feed.add('abc123', [message('3')]);
    expect(listener.mock.lastCall![0]).toEqual({ code: '', messages: [], typing: [] });
  });

  it('passes typing and seen on, and stops typing when a panel closes', () => {
    const markSeen = vi.fn(async () => {});
    const typer = vi.fn();
    const feed = createChatFeed(async () => [], markSeen, vi.fn());
    feed.connectTyper(typer);
    const panel = feed.listen(vi.fn());
    panel.receive({ type: 'typing', isTyping: true });
    panel.receive({ type: 'visible' });
    panel.stop();

    expect(typer.mock.calls).toEqual([[true], [false]]);
    expect(markSeen).toHaveBeenCalledWith([]);
  });
});
