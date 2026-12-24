/// <reference types="vite/client" />
import { initTheme } from '@couch/ui';
import { createRoot } from 'react-dom/client';
import { Popup } from './Popup';
import './popup.css';

initTheme(document.documentElement);
createRoot(document.getElementById('root')!).render(<Popup />);
