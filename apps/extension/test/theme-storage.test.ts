import { afterEach, describe, expect, it, vi } from 'vitest';
import { connectTheme } from '../src/theme-storage';

afterEach(() => vi.unstubAllGlobals());

describe('theme storage', () => {
  it('applies the saved choice and saves a new one', async () => {
    const set = vi.fn(async () => {});
    vi.stubGlobal('chrome', { storage: { local: {
      get: async () => ({ 'couch-theme': 'dark' }),
      set,
      onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
    } } });
    const target = { dataset: {} as DOMStringMap };
    const { storage } = await connectTheme(target);

    expect(target.dataset.theme).toBe('dark');
    storage.setItem('couch-theme', 'light');
    expect(storage.getItem('couch-theme')).toBe('light');
    expect(set).toHaveBeenCalledWith({ 'couch-theme': 'light' });
  });
});
