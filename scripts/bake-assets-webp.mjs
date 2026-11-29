import { readdir, readFile, stat, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = process.cwd();
const DEFAULT_PROPS_DIR = path.join(ROOT, 'src', 'game', 'assets', 'props');
const PAINTERLY_PROPS_TS = path.join(ROOT, 'src', 'game', 'assets', 'painterlyProps.ts');

function parseArgs(argv) {
  const opts = {
    input: null,
    out: null,
    size: null,
    quality: 0.88,
    keyOut: true
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--input' && argv[i + 1]) opts.input = argv[++i];
    else if (a === '--out' && argv[i + 1]) opts.out = argv[++i];
    else if (a === '--size' && argv[i + 1]) opts.size = Math.max(32, Math.min(1024, Number(argv[++i]) || 512));
    else if (a === '--quality' && argv[i + 1]) opts.quality = Math.max(0.1, Math.min(1, Number(argv[++i]) || 0.88));
    else if (a === '--no-keyout') opts.keyOut = false;
  }
  return opts;
}

/**
 * Reads painterlyProps.ts to compute max targetWidthPx per base filename,
 * returning Retina 2x bake sizes clamped to [192, 512] (rounded to 16px).
 */
async function readPropBakeSizes() {
  const sizes = new Map();
  try {
    const src = await readFile(PAINTERLY_PROPS_TS, 'utf8');
    const importMap = new Map();
    for (const m of src.matchAll(/import\s+(\w+)\s+from\s+'\.\/props\/([^']+)';/g)) {
      const varName = m[1];
      const baseName = m[2].replace(/\.(jpg|jpeg|png|webp)$/i, '');
      importMap.set(varName, baseName);
    }
    const specRe = /url:\s*(\w+),[\s\S]*?targetWidthPx:\s*(\d+)/g;
    for (const m of src.matchAll(specRe)) {
      const baseName = importMap.get(m[1]);
      const w = Number(m[2]);
      if (!baseName || !Number.isFinite(w)) continue;
      const prev = sizes.get(baseName) ?? 0;
      if (w > prev) sizes.set(baseName, w);
    }
  } catch {
    // Fallback to default size if painterlyProps.ts is unavailable
  }

  const bakeSizes = new Map();
  for (const [baseName, maxW] of sizes.entries()) {
    const retina = Math.ceil((maxW * 2) / 16) * 16;
    bakeSizes.set(baseName, Math.max(192, Math.min(512, retina)));
  }
  return bakeSizes;
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

async function collectInputFiles(inputPath) {
  const st = await stat(inputPath);
  if (st.isFile()) return [inputPath];
  const entries = await readdir(inputPath);
  return entries
    .filter((name) => /\.(jpe?g|png)$/i.test(name))
    .sort()
    .map((name) => path.join(inputPath, name));
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const inputPath = opts.input ? path.resolve(ROOT, opts.input) : DEFAULT_PROPS_DIR;
  const files = await collectInputFiles(inputPath);
  if (files.length === 0) {
    console.log(`No .jpg/.jpeg/.png files found in ${inputPath}`);
    return;
  }

  const propBakeSizes = !opts.input ? await readPropBakeSizes() : new Map();
  const browser = await chromium.launch({ headless: true });

  let totalInBytes = 0;
  let totalOutBytes = 0;

  try {
    const page = await browser.newPage();

    for (const srcPath of files) {
      const baseName = path.basename(srcPath, path.extname(srcPath));
      const targetSize = opts.size ?? propBakeSizes.get(baseName) ?? 512;
      const outPath = opts.out
        ? (files.length === 1 && opts.out.endsWith('.webp')
            ? path.resolve(ROOT, opts.out)
            : path.join(path.resolve(ROOT, opts.out), `${baseName}.webp`))
        : path.join(path.dirname(srcPath), `${baseName}.webp`);

      await mkdir(path.dirname(outPath), { recursive: true });

      const rawBytes = await readFile(srcPath);
      totalInBytes += rawBytes.length;
      const dataUri = `data:${getMimeType(srcPath)};base64,${rawBytes.toString('base64')}`;

      const webpBase64 = await page.evaluate(
        async ({ uri, targetSize: tSize, quality, keyOut }) => {
          function keyOutWhiteBackgroundRgba(px, width, height) {
            const total = width * height;
            const visited = new Uint8Array(total);
            const queue = new Int32Array(total);
            let head = 0;
            let tail = 0;

            const isBgLike = (idx4) => {
              const a = px[idx4 + 3];
              if (a < 20) return true;
              const r = px[idx4];
              const g = px[idx4 + 1];
              const b = px[idx4 + 2];
              const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
              const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
              return mn >= 216 && mx - mn <= 18;
            };

            const isPureWhiteSeed = (idx4) => {
              const a = px[idx4 + 3];
              if (a < 20) return false;
              const r = px[idx4];
              const g = px[idx4 + 1];
              const b = px[idx4 + 2];
              const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
              const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
              return mn >= 222 && mx - mn <= 15;
            };

            const pushIfBg = (x, y) => {
              const p = y * width + x;
              if (visited[p]) return;
              if (isBgLike(p * 4)) {
                visited[p] = 1;
                queue[tail++] = p;
              }
            };

            const drainQueue = () => {
              while (head < tail) {
                const p = queue[head++];
                px[p * 4 + 3] = 0;
                const x = p % width;
                const y = (p - x) / width;
                if (x > 0) pushIfBg(x - 1, y);
                if (x < width - 1) pushIfBg(x + 1, y);
                if (y > 0) pushIfBg(x, y - 1);
                if (y < height - 1) pushIfBg(x, y + 1);
              }
            };

            for (let x = 0; x < width; x++) {
              pushIfBg(x, 0);
              pushIfBg(x, height - 1);
            }
            for (let y = 0; y < height; y++) {
              pushIfBg(0, y);
              pushIfBg(width - 1, y);
            }
            drainQueue();

            for (let p = 0; p < total; p++) {
              if (visited[p]) continue;
              if (isPureWhiteSeed(p * 4)) {
                visited[p] = 1;
                queue[tail++] = p;
                drainQueue();
              }
            }

            for (let y = 0; y < height; y++) {
              for (let x = 0; x < width; x++) {
                const p = y * width + x;
                if (visited[p]) continue;
                const touchesBg =
                  (x > 0 && visited[p - 1] === 1) ||
                  (x < width - 1 && visited[p + 1] === 1) ||
                  (y > 0 && visited[p - width] === 1) ||
                  (y < height - 1 && visited[p + width] === 1);
                if (!touchesBg) continue;

                const i4 = p * 4;
                const r = px[i4];
                const g = px[i4 + 1];
                const b = px[i4 + 2];
                const mn = r < g ? (r < b ? r : b) : g < b ? g : b;
                const mx = r > g ? (r > b ? r : b) : g > b ? g : b;
                if (mn >= 115 && mx - mn <= 32) {
                  const lum = r * 0.299 + g * 0.587 + b * 0.114;
                  const alpha = Math.max(0, Math.min(1, (232 - lum) / 117));
                  if (alpha <= 0.06) {
                    px[i4 + 3] = 0;
                  } else {
                    px[i4] = Math.max(0, Math.min(255, Math.round((r - 255 * (1 - alpha)) / alpha)));
                    px[i4 + 1] = Math.max(0, Math.min(255, Math.round((g - 255 * (1 - alpha)) / alpha)));
                    px[i4 + 2] = Math.max(0, Math.min(255, Math.round((b - 255 * (1 - alpha)) / alpha)));
                    px[i4 + 3] = Math.round(px[i4 + 3] * alpha);
                  }
                }
              }
            }
          }

          const img = new Image();
          await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
            img.src = uri;
          });

          const aspect = (img.naturalHeight || tSize) / Math.max(1, img.naturalWidth || tSize);
          const outW = tSize;
          const outH = Math.max(32, Math.round(outW * aspect));

          const outCanvas = document.createElement('canvas');
          outCanvas.width = outW;
          outCanvas.height = outH;
          const outCtx = outCanvas.getContext('2d');

          if (keyOut) {
            const workW = Math.max(outW, Math.min(512, img.naturalWidth || outW));
            const workH = Math.max(outH, Math.round(workW * aspect));
            const workCanvas = document.createElement('canvas');
            workCanvas.width = workW;
            workCanvas.height = workH;
            const workCtx = workCanvas.getContext('2d');
            workCtx.drawImage(img, 0, 0, workW, workH);
            const workData = workCtx.getImageData(0, 0, workW, workH);
            keyOutWhiteBackgroundRgba(workData.data, workW, workH);
            workCtx.putImageData(workData, 0, 0);

            outCtx.imageSmoothingEnabled = true;
            outCtx.imageSmoothingQuality = 'high';
            outCtx.drawImage(workCanvas, 0, 0, outW, outH);
          } else {
            outCtx.imageSmoothingEnabled = true;
            outCtx.imageSmoothingQuality = 'high';
            outCtx.drawImage(img, 0, 0, outW, outH);
          }

          const webpDataUrl = outCanvas.toDataURL('image/webp', quality);
          return webpDataUrl.replace(/^data:image\/webp;base64,/, '');
        },
        { uri: dataUri, targetSize, quality: opts.quality, keyOut: opts.keyOut }
      );

      const outBuf = Buffer.from(webpBase64, 'base64');
      await writeFile(outPath, outBuf);
      totalOutBytes += outBuf.length;

      const kbIn = (rawBytes.length / 1024).toFixed(0);
      const kbOut = (outBuf.length / 1024).toFixed(0);
      const pct = ((1 - outBuf.length / rawBytes.length) * 100).toFixed(0);
      console.log(
        `${baseName.padEnd(24)} ${String(targetSize).padStart(3)}px  ${kbIn.padStart(4)} KB -> ${kbOut.padStart(3)} KB  (-${pct}%)`
      );
    }
  } finally {
    await browser.close();
  }

  const mbIn = (totalInBytes / (1024 * 1024)).toFixed(2);
  const mbOut = (totalOutBytes / (1024 * 1024)).toFixed(2);
  const totalPct = ((1 - totalOutBytes / Math.max(1, totalInBytes)) * 100).toFixed(1);
  console.log(`\nBaked ${files.length} asset(s): ${mbIn} MB -> ${mbOut} MB (-${totalPct}%)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
