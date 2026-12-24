/// <reference types="vite/client" />
import { createRoot } from 'react-dom/client';
import { toShadowCss } from '../shadow-css';
import css from '../styles.css?inline';
import { connectTheme } from '../theme-storage';
import { Panel } from './Panel';

const TAG = 'couch-panel';
const CLOSE = 'couch-close';

/** Everything lives inside one element, so it can later move into a fullscreen player. */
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

  let closed = false;
  let cleanUp = () => {};
  const close = () => {
    closed = true;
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
