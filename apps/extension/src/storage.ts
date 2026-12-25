/**
 * Keeps the Supabase session in `chrome.storage`, which web pages can't read.
 * The page's `localStorage` would hand the token to the site.
 */
export const chromeStorage = {
  async getItem(key: string): Promise<string | null> {
    const value = (await chrome.storage.local.get(key))[key];
    return typeof value === 'string' ? value : null;
  },
  setItem: (key: string, value: string) => chrome.storage.local.set({ [key]: value }),
  removeItem: (key: string) => chrome.storage.local.remove(key),
};
