/// <reference types="vite/client" />
import { createRoot } from 'react-dom/client';
import { toShadowCss } from '../shadow-css';
import type { PanelRequest } from '../panel-messages';
import css from '../styles.css?inline';
import { connectTheme } from '../theme-storage';
import { followFullscreen } from './fullscreen';
import { guardKeys } from './key-guard';
import { Panel } from './Panel';

const TAG = 'couch-panel';
const CLOSE = 'couch-close';

/** Lets the service worker bring the panel back after a new page. */
const remember = (open: boolean) => {
  const message: PanelRequest = { type: 'panel', open };
  void chrome.runtime.sendMessage(message).catch(() => {});
};

/** Everything lives inside one element, so it can move into a fullscreen player. */
async function open() {
  const host = document.createElement(TAG);
  host.style.cssText = 'position:relative;z-index:2147483647';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = toShadowCss(css);
  const mount = document.createElement('div');
  mount.className = 'couch-root';
  shadow.append(style, mount);
  // Added before waiting, so a second click finds it.
  document.documentElement.append(host);

  // Typing here shouldn't trigger the site's shortcuts.
  for (const type of ['keydown', 'keyup', 'keypress']) {
    host.addEventListener(type, (event) => event.stopPropagation());
  }
  const unguard = guardKeys(host);
  const unfollow = followFullscreen(host);
  remember(true);

  let closed = false;
  let cleanUp = () => {};
  const close = () => {
    closed = true;
    remember(false);
    unguard();
    unfollow();
    cleanUp();
    host.remove();
  };
  host.addEventListener(CLOSE, close);

  const theme = await connectTheme(host);
  if (closed) return theme.stop();
  const root = createRoot(mount);
  cleanUp = () => {
    theme.stop();
    root.unmount();
  };
  root.render(<Panel host={host} storage={theme.storage} onClose={close} />);
}

// Running the script again closes the panel. The event reaches the run that opened it.
const existing = document.querySelector(TAG);
if (existing) {
  existing.dispatchEvent(new Event(CLOSE));
  existing.remove();
} else {
  void open();
}
