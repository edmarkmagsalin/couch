import { THEME_STORAGE_KEY, type Theme, type ThemeStorage, type ThemeTarget } from '@couch/ui';

/**
 * The theme choice in `chrome.storage`, so it is the same on every website and
 * elsewhere. Applies it to `target`, now and when it changes elsewhere.
 */
export async function connectTheme(target: ThemeTarget) {
  let saved: string | null = null;
  const use = (value: unknown) => {
    saved = value === 'light' || value === 'dark' ? value : null;
    // With no choice saved, CSS follows the system.
    if (saved) target.dataset.theme = saved;
    else delete target.dataset.theme;
  };
  const follow = (changes: Record<string, chrome.storage.StorageChange>) => {
    if (THEME_STORAGE_KEY in changes) use(changes[THEME_STORAGE_KEY]!.newValue);
  };
  chrome.storage.local.onChanged.addListener(follow);
  use((await chrome.storage.local.get(THEME_STORAGE_KEY))[THEME_STORAGE_KEY]);

  const storage: ThemeStorage = {
    getItem: () => saved,
    setItem: (key, value) => {
      saved = value;
      void chrome.storage.local.set({ [key]: value });
    },
  };
  /** `null` follows the system. */
  const choose = (theme: Theme | null) => {
    use(theme);
    if (theme) void chrome.storage.local.set({ [THEME_STORAGE_KEY]: theme });
    else void chrome.storage.local.remove(THEME_STORAGE_KEY);
  };
  return { storage, choose, stop: () => chrome.storage.local.onChanged.removeListener(follow) };
}
