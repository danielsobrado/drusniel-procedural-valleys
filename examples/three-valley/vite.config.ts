import { defineConfig } from 'vite';

export default defineConfig({
  build: { target: 'es2022' },
  // The linked package lies outside this folder.
  server: { fs: { allow: ['../..'] } }
});
