/// <reference types="vite/client" />
import { initTheme } from '@couch/ui';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';

// Before the first render, so a saved theme doesn't flash.
initTheme(document.documentElement);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App path={location.pathname} />
  </StrictMode>,
);
