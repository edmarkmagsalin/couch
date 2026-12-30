import { describe, expect, it } from 'vitest';
import { chooseTheme, initTheme, THEME_STORAGE_KEY, type ThemeStorage } from '../src/theme';

function memory(saved?: string): ThemeStorage {
  const values = new Map(saved ? [[THEME_STORAGE_KEY, saved]] : []);
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
  };
}

const blocked: ThemeStorage = {
  getItem: () => { throw new Error('blocked'); },
  setItem: () => { throw new Error('blocked'); },
};

describe('theme', () => {
  it('applies only a valid saved choice', () => {
    const target = { dataset: {} as DOMStringMap };
    initTheme(target, memory('blue'));
    expect(target.dataset.theme).toBeUndefined();
    initTheme(target, memory('dark'));
    expect(target.dataset.theme).toBe('dark');
  });

  it('saves a choice, and goes back to the system', () => {
    const target = { dataset: {} as DOMStringMap };
    const storage = memory();
    chooseTheme(target, 'dark', storage);
    expect(target.dataset.theme).toBe('dark');
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    chooseTheme(target, null, storage);
    expect(target.dataset.theme).toBeUndefined();
    initTheme(target, storage);
    expect(target.dataset.theme).toBeUndefined();
  });

  it('works when storage is blocked', () => {
    const target = { dataset: {} as DOMStringMap };
    expect(() => initTheme(target, blocked)).not.toThrow();
    chooseTheme(target, 'dark', blocked);
    expect(target.dataset.theme).toBe('dark');
  });
});
