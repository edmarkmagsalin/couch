import { describe, expect, it } from 'vitest';
import { isTypingIn } from '../src/panel/key-guard';

const host = { tagName: 'COUCH-PANEL' };

describe('keyboard guard', () => {
  it('covers text fields in the panel', () => {
    expect(isTypingIn([{ tagName: 'INPUT' }, host], host)).toBe(true);
    expect(isTypingIn([{ tagName: 'TEXTAREA' }, host], host)).toBe(true);
  });

  it('leaves the panel’s buttons and the page’s fields alone', () => {
    expect(isTypingIn([{ tagName: 'BUTTON' }, host], host)).toBe(false);
    expect(isTypingIn([{ tagName: 'INPUT' }, {}], host)).toBe(false);
  });
});
