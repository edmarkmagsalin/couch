import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Injected like the content script, so also one self-contained file.
export default defineConfig({
  // One `.env` at the repo root.
  envDir: '../..',
  publicDir: false,
  plugins: [react(), tailwindcss()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    emptyOutDir: false,
    lib: {
      entry: 'src/panel/main.tsx',
      formats: ['iife'],
      name: 'CouchPanel',
      fileName: () => 'panel.js',
    },
  },
});
