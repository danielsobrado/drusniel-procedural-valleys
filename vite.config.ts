import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
  worker: { format: 'es' },
  resolve: { dedupe: ['three'] },
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000
  }
});
