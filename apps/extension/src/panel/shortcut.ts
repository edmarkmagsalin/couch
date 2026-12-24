/** `Alt+Shift+C`. Uses the key’s position, since Option changes the character on a Mac. */
export function isToggleShortcut(event: Event) {
  const { type, code, altKey, shiftKey, ctrlKey, metaKey } = event as KeyboardEvent;
  return type === 'keydown' && code === 'KeyC' && altKey && shiftKey && !ctrlKey && !metaKey;
}
