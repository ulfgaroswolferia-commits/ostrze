import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const ostrzePublicDir = path.resolve(rootDir, 'public');

function copyOstrzePublicPlugin(): Plugin {
  let outDir = path.resolve(rootDir, 'dist');
  return {
    name: 'copy-ostrze-public',
    configResolved(config) {
      outDir = path.resolve(rootDir, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = (req.url ?? '').split('?')[0].replace(/^\/+/, '');
        if (!cleanUrl || cleanUrl.includes('..')) return next();
        const candidate = path.join(ostrzePublicDir, cleanUrl);
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          if (cleanUrl.endsWith('.svg')) res.setHeader('Content-Type', 'image/svg+xml');
          else if (cleanUrl.endsWith('.webmanifest')) res.setHeader('Content-Type', 'application/manifest+json');
          res.end(fs.readFileSync(candidate));
          return;
        }
        next();
      });
    },
    closeBundle() {
      if (!fs.existsSync(ostrzePublicDir) || !fs.existsSync(outDir)) return;
      for (const entry of fs.readdirSync(ostrzePublicDir, { withFileTypes: true })) {
        if (entry.isFile()) {
          fs.copyFileSync(path.join(ostrzePublicDir, entry.name), path.join(outDir, entry.name));
        }
      }
    }
  };
}

export default defineConfig({
  base: './',
  publicDir: path.resolve(rootDir, 'engine/public'),
  plugins: [copyOstrzePublicPlugin()],
  resolve: {
    alias: {
      '@ulf': path.resolve(rootDir, 'engine/src'),
      '@ostrze': path.resolve(rootDir, 'src'),
      'pixi.js': path.resolve(rootDir, 'node_modules/pixi.js')
    }
  },
  server: {
    port: 5174,
    host: true
  },
  build: {
    target: 'es2022',
    // Pixi is 571 kB raw / 165 kB gzip; all application and data chunks are below 500 kB.
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id, { getModuleInfo }) {
          const normalizedId = id.replaceAll('\\', '/');
          if (normalizedId.includes('/node_modules/pixi.js/')) {
            return 'vendor-pixi';
          }
          if (
            normalizedId.includes('/engine/src/') &&
            !normalizedId.endsWith('/engine/src/ui/inspectorPanel.ts')
          ) {
            if (normalizedId.includes('/engine/src/renderer/')) {
              return 'engine-renderer';
            }
            return 'engine-core';
          }
          if (normalizedId.includes('/origin/data/art/')) {
            const assetName = normalizedId.split('/').pop()?.split('?')[0] ?? '';
            let hash = 0;
            for (const character of assetName) {
              hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
            }
            return `ostrze-art-${hash % 4}`;
          }
          if (normalizedId.includes('/origin/data/travel.json')) {
            return 'ostrze-travel-data';
          }
          if (normalizedId.includes('/origin/data/dialogues/')) {
            const importers = getModuleInfo(id)?.importers ?? [];
            const isEagerOriginDialogue = importers.some((imp) =>
              imp.replaceAll('\\', '/').endsWith('/src/game/data/originData.ts')
            );
            return isEagerOriginDialogue ? 'ostrze-dialogue-data' : undefined;
          }
          if (normalizedId.includes('/origin/data/')) {
            return 'ostrze-rules-data';
          }
          if (normalizedId.includes('/src/game/assets/')) {
            return 'ostrze-assets-manifest';
          }
          if (normalizedId.includes('/src/game/rules/')) {
            return 'ostrze-rules-engine';
          }
          if (normalizedId.includes('/src/game/scenes/PrologueDirector')) {
            return 'ostrze-prologue';
          }
          return undefined;
        }
      }
    }
  }
});
