import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const demoOutDir = path.resolve(rootDir, 'demo');

export default defineConfig({
  base: './',
  publicDir: false,
  resolve: {
    alias: {
      '@ulf': path.resolve(rootDir, 'engine/src'),
      '@ostrze': path.resolve(rootDir, 'src'),
      'pixi.js': path.resolve(rootDir, 'node_modules/pixi.js')
    }
  },
  plugins: [
    {
      name: 'rename-demo-entry-to-index',
      closeBundle() {
        const srcHtml = path.join(demoOutDir, 'demo-entry.html');
        const dstHtml = path.join(demoOutDir, 'index.html');
        if (fs.existsSync(srcHtml)) {
          if (fs.existsSync(dstHtml)) fs.unlinkSync(dstHtml);
          fs.renameSync(srcHtml, dstHtml);
        }
        // Copy engine static sprite/tileset fallbacks so IsoSceneView preloader has zero 404s (skips heavy audio/)
        const srcAssets = path.resolve(rootDir, 'engine/public/assets');
        const dstAssets = path.join(demoOutDir, 'assets');
        if (fs.existsSync(srcAssets)) {
          fs.cpSync(srcAssets, dstAssets, { recursive: true });
        }
      }
    }
  ],
  build: {
    outDir: demoOutDir,
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: path.resolve(rootDir, 'demo-entry.html'),
      output: {
        manualChunks(id) {
          const normalizedId = id.replaceAll('\\', '/');
          if (normalizedId.includes('/node_modules/pixi.js/')) {
            return 'vendor-pixi';
          }
          if (normalizedId.includes('/engine/src/renderer/')) {
            return 'engine-renderer';
          }
          if (normalizedId.includes('/engine/src/')) {
            return 'engine-core';
          }
          return undefined;
        }
      }
    }
  }
});
