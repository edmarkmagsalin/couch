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

export function toggleTheme(
  target: ThemeTarget,
  systemPrefersDark: boolean,
  storage = defaultStorage(),
): Theme {
  const current = isTheme(target.dataset.theme)
    ? target.dataset.theme
    : systemPrefersDark ? 'dark' : 'light';
  const next: Theme = current === 'dark' ? 'light' : 'dark';
  target.dataset.theme = next;
  try {
    storage?.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // The choice still applies for this visit.
  }
  return next;
}
