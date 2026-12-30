export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'couch-theme';

/** The element carrying `data-theme`: `<html>` in web apps, the shadow host in the extension. */
export type ThemeTarget = { dataset: DOMStringMap };

export type ThemeStorage = Pick<Storage, 'getItem' | 'setItem'>;

const isTheme = (value: unknown): value is Theme => value === 'light' || value === 'dark';

// Reading `localStorage` can throw when storage is blocked.
function defaultStorage(): ThemeStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}

/** Applies the saved choice. With none saved, CSS follows the system setting. */
export function initTheme(target: ThemeTarget, storage = defaultStorage()): void {
  try {
    const saved = storage?.getItem(THEME_STORAGE_KEY);
    if (isTheme(saved)) target.dataset.theme = saved;
  } catch {
    // Storage is blocked: keep following the system.
  }
}

/** `null` follows the system again. */
export function chooseTheme(target: ThemeTarget, theme: Theme | null, storage = defaultStorage()): void {
  if (theme) target.dataset.theme = theme;
  else delete target.dataset.theme;
  try {
    // An empty value isn't a theme, so `initTheme` ignores it.
    storage?.setItem(THEME_STORAGE_KEY, theme ?? '');
  } catch {
    // The choice still applies for this visit.
  }
}
