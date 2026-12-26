import { defineConfig } from 'vitest/config';
// @ts-expect-error A plain script without types.
import { growthVersion } from './scripts/growth-version.mjs';

export default defineConfig({
  base: './',
  define: { __GROWTH_VERSION__: JSON.stringify(growthVersion()) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
  worker: { format: 'es' },
  resolve: { dedupe: ['three'] },
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000
  }
});
