import { isToggleShortcut } from './shortcut';

const EVENTS = ['keydown', 'keyup', 'keypress'] as const;

/** Whether a key event comes from a text field inside `host`. */
export function isTypingIn(path: readonly unknown[], host: unknown) {
  const target = path[0] as { tagName?: string; isContentEditable?: boolean } | undefined;
  return path.includes(host)
    && !!target
    && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || !!target.isContentEditable);
}

/**
 * Keeps the site's shortcuts from reacting to typing in the panel, including
 * sites that listen before the event gets to the panel. Typing and submitting
 * still work, but the panel's text fields don't receive key events themselves.
 */
export function guardKeys(host: EventTarget) {
  const guard = (event: Event) => {
    // The panel’s own shortcut has to work while typing too.
    if (isToggleShortcut(event)) return;
    if (isTypingIn(event.composedPath(), host)) event.stopImmediatePropagation();
  };
  for (const type of EVENTS) window.addEventListener(type, guard, true);
  return () => {
    for (const type of EVENTS) window.removeEventListener(type, guard, true);
  };
}
