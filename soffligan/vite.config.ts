import preact from '@preact/preset-vite';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
const web = resolve(import.meta.dirname, 'web');
export default defineConfig({
  root: 'web', publicDir: '../public', plugins: [preact()],
  build: {
    outDir: '../dist', emptyOutDir: true, assetsDir: 'spela/assets', assetsInlineLimit: 0, target: ['es2020', 'chrome80', 'safari14'],
    rollupOptions: { input: { spela: resolve(web, 'spela/index.html'), tv: resolve(web, 'tv/index.html') } },
  },
});
