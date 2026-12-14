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
        // Copy only the engine static tileset/dialogue fallbacks actually read by IsoSceneView (skips heavy audio/, dungeon/, characters/)
        const srcAssetsRoot = path.resolve(rootDir, 'engine/public/assets');
        for (const subdir of ['glionox', 'oga', 'dialogues']) {
          const srcSubdir = path.join(srcAssetsRoot, subdir);
          const dstSubdir = path.join(demoOutDir, 'assets', subdir);
          if (fs.existsSync(srcSubdir)) {
            fs.mkdirSync(dstSubdir, { recursive: true });
            fs.cpSync(srcSubdir, dstSubdir, { recursive: true });
          }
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
