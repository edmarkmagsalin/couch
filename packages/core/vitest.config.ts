import { defineConfig } from 'vitest/config';

// Stops Vitest from loading the remote's config at the repo root.
export default defineConfig({ test: { include: ['test/**/*.test.ts'] } });
