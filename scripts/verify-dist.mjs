import fs from 'node:fs';
import path from 'node:path';

const DIST_DIR = path.resolve('dist');
const MAX_DIST_MB = 95;

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

const errors = [];

if (!fs.existsSync(DIST_DIR)) {
  console.error('ERROR: dist/ directory does not exist. Run `npm run build` first.');
  process.exit(1);
}

const requiredPaths = [
  'index.html',
  'manifest.webmanifest',
  'icon-ostrze.svg',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png',
  'sw.js',
  'fonts/fonts.css',
  'audio',
  'assets/glionox',
  'assets/oga'
];

for (const rel of requiredPaths) {
  if (!fs.existsSync(path.join(DIST_DIR, rel))) {
    errors.push(`Missing required dist asset: ${rel}`);
  }
}

const swPath = path.join(DIST_DIR, 'sw.js');
if (fs.existsSync(swPath)) {
  const swText = fs.readFileSync(swPath, 'utf-8');
  if (swText.includes('__OSTRZE_BUILD_ID__')) {
    errors.push('dist/sw.js still contains unreplaced __OSTRZE_BUILD_ID__ placeholder.');
  }
}

const indexPath = path.join(DIST_DIR, 'index.html');
if (fs.existsSync(indexPath)) {
  const html = fs.readFileSync(indexPath, 'utf-8');
  if (html.includes('fonts.googleapis.com') || html.includes('fonts.gstatic.com')) {
    errors.push('dist/index.html still references external Google Fonts CDN.');
  }
}

const allFiles = walkFiles(DIST_DIR);
let totalBytes = 0;
let normalCount = 0;
let legacyCount = 0;

for (const file of allFiles) {
  totalBytes += fs.statSync(file).size;
  const rel = path.relative(DIST_DIR, file).replaceAll('\\', '/');
  if (rel.includes('__normal')) normalCount++;
  if (rel.startsWith('assets/dungeon/') || rel.startsWith('assets/characters/')) legacyCount++;
}

if (normalCount > 0) errors.push(`Found ${normalCount} debug __normal files inside dist/.`);
if (legacyCount > 0) errors.push(`Found ${legacyCount} legacy engine dungeon/characters files inside dist/.`);

const totalMB = totalBytes / (1024 * 1024);
if (totalMB > MAX_DIST_MB) {
  errors.push(`dist/ size ${totalMB.toFixed(2)} MB exceeds budget of ${MAX_DIST_MB} MB.`);
}

if (errors.length > 0) {
  console.error('dist/ verification FAILED:');
  for (const err of errors) console.error(`  - ${err}`);
  process.exit(1);
}

console.log(
  `dist/ verification PASSED: ${allFiles.length} files, ${totalMB.toFixed(2)} MB (budget <= ${MAX_DIST_MB} MB), ` +
    `normals=0, legacy=0, PWA+SW+self-hosted fonts OK.`
);
