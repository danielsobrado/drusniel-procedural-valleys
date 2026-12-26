import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
// @ts-expect-error A plain script without types.
import { growthVersion } from './scripts/growth-version.mjs';

const entry = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  publicDir: false,
  define: { __GROWTH_VERSION__: JSON.stringify(growthVersion()) },
  build: {
    target: 'es2022',
    outDir: 'package-dist',
    emptyOutDir: true,
    minify: false,
    lib: {
      entry: {
        index: entry('./src/library/index.ts'),
        three: entry('./src/library/three/index.ts'),
        worker: entry('./src/library/worker.ts')
      },
      formats: ['es'],
      fileName: (_format, entryName) => `${entryName}.js`
    },
    rolldownOptions: { external: [/^three($|\/)/] }
  }
});
