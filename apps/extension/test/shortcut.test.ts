import { describe, expect, it } from 'vitest';
import { isToggleShortcut } from '../src/panel/shortcut';

const key = (changes = {}) =>
  ({ type: 'keydown', code: 'KeyC', altKey: true, shiftKey: true, ctrlKey: false, metaKey: false, ...changes }) as never;

describe('panel shortcut', () => {
  it('is Alt+Shift+C only', () => {
    expect(isToggleShortcut(key())).toBe(true);
    expect(isToggleShortcut(key({ shiftKey: false }))).toBe(false);
    expect(isToggleShortcut(key({ ctrlKey: true }))).toBe(false);
    expect(isToggleShortcut(key({ type: 'keyup' }))).toBe(false);
  });
});
