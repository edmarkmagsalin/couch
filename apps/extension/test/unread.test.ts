import { describe, expect, it } from 'vitest';
import { summarize, unreadMessages } from '../src/panel/unread';

const message = (id: string, sender: string, seenBy: string[] = []) => ({ id, sender, text: `text ${id}`, seenBy });

describe('unread messages', () => {
  it('counts only other people’s unseen messages', () => {
    const messages = [
      message('1', 'Ben'), message('2', 'Ana'), message('3', 'System'),
      message('4', 'Ben', ['Ana']), message('5', 'Ben'), message('6', 'Cat'),
    ];
    expect(summarize(unreadMessages(messages as never, 'Ana', new Set(['1']))))
      .toEqual({ count: 2, preview: 'Cat: text 6' });
  });

  it('is empty when everything was read', () => {
    expect(summarize([])).toEqual({ count: 0, preview: '' });
  });
});
