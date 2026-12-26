import { defineConfig } from 'vitest/config';
// @ts-expect-error A plain script without types.
import { growthVersion } from './scripts/growth-version.mjs';

export default defineConfig({
  base: './',
  define: { __GROWTH_VERSION__: JSON.stringify(growthVersion()) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
  worker: { format: 'es' },
  resolve: { dedupe: ['three'] },
  // Found one by one on a first start, they would bring a second three.js along, and shaders would fail.
  optimizeDeps: { entries: ['index.html'], include: ['three', 'three/examples/jsm/controls/OrbitControls.js', 'three/examples/jsm/exporters/GLTFExporter.js', 'three/tsl', 'three/webgpu'] },
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 30_000
  }
});
