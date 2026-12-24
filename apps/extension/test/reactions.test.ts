import { describe, expect, it } from 'vitest';
import { isReaction } from '../src/panel/reactions';

const message = (text: string, sender = 'Ana') => ({ id: '1', sender, text, time: 1 });

describe('reactions', () => {
  it('flies only a person’s lone bar emoji', () => {
    expect(isReaction(message('🔥'))).toBe(true);
    expect(isReaction(message('so good 🔥'))).toBe(false);
    expect(isReaction(message('🔥', 'System'))).toBe(false);
  });
});
