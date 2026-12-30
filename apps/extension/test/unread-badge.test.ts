import { describe, expect, it } from 'vitest';
import { createUnreadBadge } from '../src/unread-badge';

function setup() {
  const badge = { text: '', owner: undefined as number | undefined };
  const show = createUnreadBadge({
    setText: async (text) => void (badge.text = text),
    readOwner: async () => badge.owner,
    saveOwner: async (tabId) => void (badge.owner = tabId ?? undefined),
  });
  return { badge, show };
}

describe('unread count on the toolbar icon', () => {
  it('shows the count, up to 99+, and removes it', async () => {
    const { badge, show } = setup();
    await show(1, 3);
    expect(badge.text).toBe('3');
    await show(1, 100);
    expect(badge.text).toBe('99+');
    await show(1, 0);
    expect(badge.text).toBe('');
  });

  it('is not cleared by another tab', async () => {
    const { badge, show } = setup();
    await show(1, 2);
    await show(2, 0);
    expect(badge.text).toBe('2');
  });

  it('keeps the newest count when several arrive at once', async () => {
    const { badge, show } = setup();
    void show(1, 1);
    await show(1, 0);
    expect(badge.text).toBe('');
  });
});
