import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const i18n = require('./i18n/babel-plugin.cjs');
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  // every Arabic string becomes t(…) so the app also runs in English (see i18n/babel-plugin.cjs)
  plugins: [react({ include: /\.(jsx?|mjs)$/, babel: { plugins: [[i18n, { runtime: fileURLToPath(new URL('./src/i18n.js', import.meta.url)) }]] } })],
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false },
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000' }, fs: { allow: ['..'] } }
});
