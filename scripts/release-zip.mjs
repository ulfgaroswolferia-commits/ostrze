import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const DIST_DIR = path.resolve('dist');
const OUT_ZIP = path.resolve('ostrze-release.zip');

if (!fs.existsSync(DIST_DIR)) {
  console.error('ERROR: dist/ does not exist. Run `npm run build` or `npm run build:public` first.');
  process.exit(1);
}

const verify = spawnSync('node', ['scripts/verify-dist.mjs'], {
  stdio: 'inherit',
  shell: process.platform === 'win32'
});
if (verify.status !== 0) process.exit(verify.status ?? 1);

if (fs.existsSync(OUT_ZIP)) fs.unlinkSync(OUT_ZIP);

if (process.platform === 'win32') {
  const res = spawnSync(
    'powershell',
    [
      '-NoProfile',
      '-Command',
      `Compress-Archive -Path "${path.join(DIST_DIR, '*')}" -DestinationPath "${OUT_ZIP}" -CompressionLevel Optimal`
    ],
    { stdio: 'inherit' }
  );
  if (res.status !== 0) process.exit(res.status ?? 1);
} else {
  const res = spawnSync('zip', ['-rq', OUT_ZIP, '.'], { cwd: DIST_DIR, stdio: 'inherit' });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

const sizeMB = (fs.statSync(OUT_ZIP).size / (1024 * 1024)).toFixed(2);
console.log(`Created ${path.basename(OUT_ZIP)} (${sizeMB} MB).`);
