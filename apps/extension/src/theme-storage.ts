import { THEME_STORAGE_KEY, type ThemeStorage, type ThemeTarget } from '@couch/ui';

/**
 * The theme choice in `chrome.storage`, so it is the same on every website and
 * in the popup. Applies it to `target`, now and when it changes elsewhere.
 */
export async function connectTheme(target: ThemeTarget) {
  let saved: string | null = null;
  const use = (value: unknown) => {
    if (value !== 'light' && value !== 'dark') return;
    saved = value;
    target.dataset.theme = value;
  };
  const follow = (changes: Record<string, chrome.storage.StorageChange>) => {
    use(changes[THEME_STORAGE_KEY]?.newValue);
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
  return { storage, stop: () => chrome.storage.local.onChanged.removeListener(follow) };
}
