import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The popup is an ordinary page. It is built after the content script, into the same folder.
export default defineConfig({
  base: './',
  // One `.env` at the repo root.
  envDir: '../..',
  plugins: [react(), tailwindcss()],
  build: { emptyOutDir: false, rollupOptions: { input: 'popup.html' } },
});
