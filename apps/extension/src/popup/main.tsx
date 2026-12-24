/// <reference types="vite/client" />
import { createRoot } from 'react-dom/client';
import { connectTheme } from '../theme-storage';
import { Popup } from './Popup';
import './popup.css';

void connectTheme(document.documentElement).then(({ storage }) => {
  createRoot(document.getElementById('root')!).render(<Popup themeStorage={storage} />);
});
