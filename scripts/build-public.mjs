import { spawnSync } from 'node:child_process';

function run(cmd, args, extraEnv = {}) {
  const res = spawnSync(cmd, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, ...extraEnv }
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

console.log('=== Public Release Build (VITE_SERVER_GATE=false) ===');
run('npx', ['tsc', '--noEmit']);
run('npx', ['vite', 'build'], { VITE_SERVER_GATE: 'false' });
run('node', ['scripts/verify-dist.mjs']);
