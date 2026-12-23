/// <reference types="vite/client" />
import { initTheme } from '@couch/ui';
import { createRoot } from 'react-dom/client';
import { toShadowCss } from './shadow-css';
import { Spike } from './Spike';
import css from './styles.css?inline';

const TAG = 'couch-spike';

function toggle() {
  const existing = document.querySelector(TAG);
  if (existing) return existing.remove();

  const host = document.createElement(TAG);
  host.style.cssText = 'position:relative;z-index:2147483647';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = toShadowCss(css);
  const mount = document.createElement('div');
  mount.className = 'couch-root';
  shadow.append(style, mount);
  initTheme(host);
  document.documentElement.append(host);

  const root = createRoot(mount);
  root.render(<Spike host={host} onClose={() => { root.unmount(); host.remove(); }} />);
}

toggle();
