/** These can't show anything added inside them. */
const NO_CHILDREN = ['VIDEO', 'AUDIO', 'IFRAME', 'IMG', 'CANVAS', 'EMBED', 'OBJECT'];

/** Pointer events a player would otherwise read as play, pause or leave fullscreen. */
const CLICKS = ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'contextmenu', 'wheel'];

/** Where the panel has to be to show: the fullscreen element when it can hold it. */
export function panelParent<T extends { tagName: string; shadowRoot: unknown }>(fullscreen: T | null, page: T): T {
  // Something with its own shadow tree wouldn't show a plain child.
  if (!fullscreen || NO_CHILDREN.includes(fullscreen.tagName) || fullscreen.shadowRoot) return page;
  return fullscreen;
}

/** `moveBefore` (Chrome 133) keeps focus and the chat’s scroll position. */
function move(host: Element, parent: Element) {
  if (host.parentElement === parent) return;
  const target = parent as Element & { moveBefore?: (node: Node, child: Node | null) => void };
  if (target.moveBefore && host.isConnected) target.moveBefore(host, null);
  else parent.append(host);
}

/** Keeps the panel on screen in fullscreen. Returns a function that stops following. */
export function followFullscreen(host: HTMLElement) {
  const follow = () => move(host, panelParent(document.fullscreenElement, document.documentElement));
  const keep = (event: Event) => event.stopPropagation();

  for (const type of CLICKS) host.addEventListener(type, keep);
  document.addEventListener('fullscreenchange', follow);
  follow();

  return () => {
    for (const type of CLICKS) host.removeEventListener(type, keep);
    document.removeEventListener('fullscreenchange', follow);
  };
}
