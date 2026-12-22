import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const ostrzePublicDir = path.resolve(rootDir, 'public');
const enginePublicDir = path.resolve(rootDir, 'engine/public');
const ENGINE_ASSET_SUBDIRS = ['glionox', 'oga', 'dialogues'] as const;

const CONTENT_TYPES: Record<string, string> = {
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.js': 'application/javascript; charset=utf-8'
};

interface StaticMount {
  urlPrefix: string;
  sourceDir: string;
  outSubdir: string;
}

const STATIC_MOUNTS: StaticMount[] = [
  { urlPrefix: '', sourceDir: ostrzePublicDir, outSubdir: '' },
  { urlPrefix: 'audio/', sourceDir: path.join(enginePublicDir, 'audio'), outSubdir: 'audio' },
  ...ENGINE_ASSET_SUBDIRS.map((subdir) => ({
    urlPrefix: `assets/${subdir}/`,
    sourceDir: path.join(enginePublicDir, 'assets', subdir),
    outSubdir: path.join('assets', subdir)
  }))
];

function selectiveStaticAssetsPlugin(): Plugin {
  let outDir = path.resolve(rootDir, 'dist');
  const serveStatic = (
    req: { url?: string },
    res: { setHeader: (k: string, v: string) => void; end: (b: Buffer) => void },
    next: () => void
  ): void => {
    const rawPath = (req.url ?? '').split('?')[0].replace(/^\/+/, '');
    if (!rawPath) return next();
    let decoded: string;
    try {
      decoded = decodeURIComponent(rawPath);
    } catch {
      return next();
    }
    for (const mount of STATIC_MOUNTS) {
      if (mount.urlPrefix && !decoded.startsWith(mount.urlPrefix)) continue;
      const rel = mount.urlPrefix ? decoded.slice(mount.urlPrefix.length) : decoded;
      if (!rel) continue;
      const candidate = path.resolve(mount.sourceDir, rel);
      if (!candidate.startsWith(mount.sourceDir + path.sep)) continue;
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        const ext = path.extname(candidate).toLowerCase();
        if (CONTENT_TYPES[ext]) res.setHeader('Content-Type', CONTENT_TYPES[ext]);
        res.end(fs.readFileSync(candidate));
        return;
      }
    }
    next();
  };
  return {
    name: 'selective-static-assets',
    configResolved(config) {
      outDir = path.resolve(rootDir, config.build.outDir);
    },
    configureServer(server) {
      server.middlewares.use(serveStatic);
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveStatic);
    },
    transformIndexHtml() {
      return [
        {
          tag: 'link',
          attrs: { rel: 'stylesheet', href: './fonts/fonts.css' },
          injectTo: 'head'
        }
      ];
    },
    closeBundle() {
      if (!fs.existsSync(outDir)) return;
      for (const mount of STATIC_MOUNTS) {
        if (!fs.existsSync(mount.sourceDir)) continue;
        const target = mount.outSubdir ? path.join(outDir, mount.outSubdir) : outDir;
        fs.mkdirSync(target, { recursive: true });
        fs.cpSync(mount.sourceDir, target, { recursive: true });
      }
      const swPath = path.join(outDir, 'sw.js');
      if (fs.existsSync(swPath)) {
        const buildId = Date.now().toString(36);
        const swContent = fs.readFileSync(swPath, 'utf-8').replace('__OSTRZE_BUILD_ID__', buildId);
        fs.writeFileSync(swPath, swContent, 'utf-8');
      }
    }
  };
}

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [selectiveStaticAssetsPlugin()],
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
          if (
            normalizedId.includes('/src/game/rules/') ||
            normalizedId.includes('/src/game/data/secretCachesAndRelics') ||
            normalizedId.includes('/src/game/ui/escapeHtml')
          ) {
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
