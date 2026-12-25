import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // One `.env` at the repo root.
  envDir: '../..',
  // Pre-bundling breaks ffmpeg's worker in dev.
  optimizeDeps: { exclude: ['@ffmpeg/ffmpeg'] },
});
