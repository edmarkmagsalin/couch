import { defineConfig } from 'vite';

// Content scripts cannot be ES modules, so build one self-contained file.
export default defineConfig({
  // One `.env` at the repo root.
  envDir: '../..',
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    lib: {
      entry: 'src/content.ts',
      formats: ['iife'],
      name: 'CouchContent',
      fileName: () => 'content.js',
    },
  },
});
