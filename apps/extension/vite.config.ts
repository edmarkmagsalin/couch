import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Content scripts cannot be ES modules, so build one self-contained file.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    lib: {
      entry: 'src/content.tsx',
      formats: ['iife'],
      name: 'CouchSpike',
      fileName: () => 'content.js',
    },
  },
});
