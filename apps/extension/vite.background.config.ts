import { defineConfig } from 'vite';

export default defineConfig({
  // One `.env` at the repo root.
  envDir: '../..',
  publicDir: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    emptyOutDir: false,
    lib: {
      entry: 'src/background.ts',
      formats: ['iife'],
      name: 'CouchBackground',
      fileName: () => 'background.js',
    },
  },
});
