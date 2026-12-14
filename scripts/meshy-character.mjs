/**
 * Meshy.ai REST API v2 + Blender AA Sprite Pipeline CLI for Ostrze 2.5D.
 *
 * Full API mode (requires MESHY_API_KEY in .env or environment; Meshy Pro+ plan):
 *   node scripts/meshy-character.mjs \
 *     --id hero_ostrze_sword \
 *     --front path/to/front_apose.png \
 *     --back path/to/back_apose.png \
 *     --weapon sword \
 *     --clips-dir tools/blender/assets-3d/mixamo_sword
 *
 * Local / Free-plan fallback mode (manual .glb downloaded from meshy.ai):
 *   node scripts/meshy-character.mjs \
 *     --id hero_ostrze_sword \
 *     --local-glb tools/blender/assets-3d/meshy/hero_rigged.glb \
 *     --clips-dir tools/blender/assets-3d/mixamo_sword \
 *     --weapon sword
 *
 * Dry run (validates inputs and prints API payloads without spending credits):
 *   node scripts/meshy-character.mjs --id hero_ostrze_sword --front a.png --back b.png --dry-run
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const MESHY_API_BASE = 'https://api.meshy.ai';

export const DEFAULT_SLAVIC_TEXTURE_PROMPT =
  'matte hand-painted Slavic dark fantasy CRPG materials, weathered wool, oiled leather, subtle dirt and wear, low gloss fabric, realistic forged steel accents, Pillars of Eternity aesthetic';

export function parseDotEnv(content) {
  const result = {};
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

export function loadLocalEnv(cwd = process.cwd()) {
  const envPath = path.join(cwd, '.env');
  if (!fs.existsSync(envPath)) return {};
  const parsed = parseDotEnv(fs.readFileSync(envPath, 'utf-8'));
  for (const [k, v] of Object.entries(parsed)) {
    if (!process.env[k]) {
      process.env[k] = v;
    }
  }
  return parsed;
}

export function imageToDataUri(filePathOrUrl) {
  if (/^https?:\/\//i.test(filePathOrUrl) || filePathOrUrl.startsWith('data:')) {
    return filePathOrUrl;
  }
  const resolved = path.resolve(filePathOrUrl);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Image file not found: ${resolved}`);
  }
  const buf = fs.readFileSync(resolved);
  const ext = path.extname(resolved).toLowerCase();
  let mime = '';
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    mime = 'image/png';
  } else if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    mime = 'image/jpeg';
  } else if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    mime = 'image/webp';
  } else {
    mime =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.jpg' || ext === '.jpeg'
            ? 'image/jpeg'
            : 'application/octet-stream';
  }
  const base64 = buf.toString('base64');
  return `data:${mime};base64,${base64}`;
}

export function parseCliArgs(argv) {
  const opts = {
    id: '',
    images: [],
    localGlb: '',
    clipsDir: '',
    actionsJson: '',
    weapon: 'none',
    weaponGlb: '',
    poseMode: 'a-pose',
    aiModel: 'latest',
    textureModel: 'meshy-7',
    targetPolycount: 30000,
    heightMeters: 1.75,
    skeletonTemplate: 'mixamo',
    texturePrompt: '',
    tier: 'S',
    frameSize: 0,
    targetHeightPx: 88,
    outDir: '',
    previewDir: '',
    fast: false,
    dryRun: false,
    bakeOnly: false,
    meshyOnly: false,
    skipRigging: false,
    skipAnimations: false,
    faunaPreset: '',
    yawDeg: 0,
    pollIntervalMs: 5000,
    timeoutMs: 15 * 60 * 1000
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`Missing value for ${arg}`);
      return argv[++i];
    };
    switch (arg) {
      case '--id':
        opts.id = next();
        break;
      case '--front':
      case '--back':
      case '--image':
        opts.images.push(next());
        break;
      case '--local-glb':
        opts.localGlb = next();
        break;
      case '--clips-dir':
        opts.clipsDir = next();
        break;
      case '--actions-json':
        opts.actionsJson = next();
        break;
      case '--weapon':
        opts.weapon = next();
        break;
      case '--weapon-glb':
        opts.weaponGlb = next();
        break;
      case '--pose':
        opts.poseMode = next();
        break;
      case '--ai-model':
        opts.aiModel = next();
        break;
      case '--texture-model':
        opts.textureModel = next();
        break;
      case '--polycount':
        opts.targetPolycount = Number(next());
        break;
      case '--height':
        opts.heightMeters = Number(next());
        break;
      case '--skeleton':
        opts.skeletonTemplate = next();
        break;
      case '--texture-prompt':
        opts.texturePrompt = next();
        break;
      case '--tier':
        opts.tier = next().toUpperCase();
        break;
      case '--frame-size':
        opts.frameSize = Number(next());
        break;
      case '--target-height':
        opts.targetHeightPx = Number(next());
        break;
      case '--out-dir':
        opts.outDir = next();
        break;
      case '--preview-dir':
        opts.previewDir = next();
        break;
      case '--szybko':
      case '--fast':
        opts.fast = true;
        break;
      case '--dry-run':
        opts.dryRun = true;
        break;
      case '--bake-only':
        opts.bakeOnly = true;
        break;
      case '--meshy-only':
        opts.meshyOnly = true;
        break;
      case '--skip-rigging':
        opts.skipRigging = true;
        break;
      case '--skip-animations':
        opts.skipAnimations = true;
        break;
      case '--fauna-preset':
        opts.faunaPreset = next();
        break;
      case '--yaw-deg':
        opts.yawDeg = Number(next());
        break;
      case '--poll-ms':
        opts.pollIntervalMs = Number(next());
        break;
      default:
        throw new Error(`Unknown option: ${arg}`);
    }
  }

  if (!opts.id) {
    throw new Error('Missing required --id <modelId> (e.g. --id hero_ostrze_sword)');
  }
  return opts;
}

export function buildModelRequestSpec(opts, encodedImages) {
  const poseField =
    opts.poseMode && opts.poseMode !== 'none' ? { pose_mode: opts.poseMode } : {};
  const texPromptField = opts.texturePrompt
    ? { texture_prompt: opts.texturePrompt }
    : {};

  if (encodedImages.length >= 2) {
    return {
      endpoint: '/openapi/v2/multi-image-to-3d',
      payload: {
        image_urls: encodedImages,
        ai_model: opts.aiModel,
        should_remesh: true,
        target_polycount: opts.targetPolycount,
        should_texture: true,
        texture_model: opts.textureModel,
        enable_pbr: true,
        target_formats: ['glb'],
        ...poseField,
        ...texPromptField
      }
    };
  }
  return {
    endpoint: '/openapi/v1/image-to-3d',
    payload: {
      image_url: encodedImages[0],
      ai_model: opts.aiModel,
      should_remesh: true,
      target_polycount: opts.targetPolycount,
      should_texture: true,
      enable_pbr: true,
      target_formats: ['glb'],
      ...poseField,
      ...texPromptField
    }
  };
}

export function buildRiggingPayload(inputTaskId, opts) {
  const payload = {
    input_task_id: inputTaskId,
    height_meters: opts.heightMeters
  };
  if (opts.skeletonTemplate && opts.skeletonTemplate !== 'none') {
    payload.skeleton_template = opts.skeletonTemplate;
  }
  return payload;
}

export function extractGlbUrl(taskResult) {
  const root = taskResult?.output ?? taskResult?.result ?? taskResult ?? {};
  return (
    root?.rigged_character_glb_url ||
    root?.animation_glb_url ||
    root?.model_urls?.glb ||
    taskResult?.model_urls?.glb ||
    null
  );
}

export function extractTaskId(createResponse) {
  return createResponse?.result || createResponse?.id || createResponse?.task_id || null;
}

async function meshyFetch(apiKey, endpoint, init = {}) {
  const url = endpoint.startsWith('http') ? endpoint : `${MESHY_API_BASE}${endpoint}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      ...(init.headers || {})
    }
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Meshy API ${res.status} on ${endpoint}: ${body}`);
  }
  return res.json();
}

async function pollTask(apiKey, endpoint, taskId, pollIntervalMs, timeoutMs) {
  const started = Date.now();
  const pollBase = endpoint.replace(/^\/openapi\/v2\//, '/openapi/v1/');
  const statusUrl = `${pollBase}/${taskId}`;
  while (Date.now() - started < timeoutMs) {
    const data = await meshyFetch(apiKey, statusUrl, { method: 'GET' });
    const status = String(data?.status || '').toUpperCase();
    const progress = data?.progress ?? 0;
    process.stdout.write(`\r  [${endpoint}] ${taskId} -> ${status} (${progress}%)   `);
    if (status === 'SUCCEEDED') {
      process.stdout.write('\n');
      return data;
    }
    if (status === 'FAILED' || status === 'EXPIRED' || status === 'CANCELED') {
      process.stdout.write('\n');
      throw new Error(
        `Meshy task ${taskId} ended with ${status}: ${JSON.stringify(data?.task_error || data)}`
      );
    }
    await new Promise((r) => setTimeout(r, pollIntervalMs));
  }
  throw new Error(`Timed out waiting for Meshy task ${taskId}`);
}

async function downloadFile(url, destPath) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to download ${url}: HTTP ${res.status}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(destPath, buf);
  return destPath;
}

function loadState(stateFile) {
  if (!fs.existsSync(stateFile)) return {};
  return JSON.parse(fs.readFileSync(stateFile, 'utf-8'));
}

function saveState(stateFile, state) {
  fs.mkdirSync(path.dirname(stateFile), { recursive: true });
  fs.writeFileSync(stateFile, JSON.stringify(state, null, 2), 'utf-8');
}

export function buildBlenderImportArgs(opts, riggedGlbPath, clipsDir, rootDir = process.cwd()) {
  const outDir = opts.outDir || path.join(rootDir, 'src', 'game', 'assets', 'actors3d', opts.id);
  const previewDir =
    opts.previewDir || path.join(rootDir, 'tools', 'blender', 'out', 'meshy_preview', opts.id);
  const args = [
    '-NoProfile',
    '-ExecutionPolicy',
    'Bypass',
    '-File',
    path.join(rootDir, 'tools', 'blender', 'run.ps1'),
    'import_meshy.py',
    '--id',
    opts.id,
    '--glb',
    riggedGlbPath,
    '--out-dir',
    outDir,
    '--preview-dir',
    previewDir,
    '--height',
    String(opts.heightMeters),
    '--tier',
    opts.tier,
    '--target-height',
    String(opts.targetHeightPx),
    '--weapon',
    opts.weapon
  ];
  if (opts.frameSize > 0) {
    args.push('--frame-size', String(opts.frameSize));
  }
  if (clipsDir) {
    args.push('--clips-dir', clipsDir);
  }
  if (opts.weaponGlb) {
    args.push('--weapon-glb', path.resolve(opts.weaponGlb));
  }
  if (opts.faunaPreset) {
    args.push('--fauna-preset', opts.faunaPreset);
  }
  if (opts.yawDeg && Number.isFinite(opts.yawDeg)) {
    args.push('--yaw-deg', String(opts.yawDeg));
  }
  if (opts.fast) {
    args.push('--szybko');
  }
  return args;
}

export async function runPipeline(argv = process.argv.slice(2), rootDir = process.cwd()) {
  loadLocalEnv(rootDir);
  const opts = parseCliArgs(argv);
  const cacheDir = path.join(rootDir, '.cache', 'meshy', opts.id);
  const stateFile = path.join(cacheDir, 'state.json');
  const state = loadState(stateFile);

  let riggedGlbPath = opts.localGlb
    ? path.resolve(opts.localGlb)
    : (opts.skipRigging ? state.baseGlbPath : state.riggedGlbPath) || state.baseGlbPath || '';
  let effectiveClipsDir = opts.clipsDir ? path.resolve(opts.clipsDir) : state.clipsDir || '';

  const needsApi = !opts.bakeOnly && !opts.localGlb;

  if (needsApi) {
    if (opts.images.length === 0 && !state.modelTaskId) {
      throw new Error(
        'Provide at least --front <image> (and optionally --back <image>), or use --local-glb <file.glb>.'
      );
    }

    const encodedImages = opts.dryRun
      ? opts.images.map((p) => `<image:${p}>`)
      : opts.images.map(imageToDataUri);

    const modelSpec = opts.images.length > 0 ? buildModelRequestSpec(opts, encodedImages) : null;

    if (opts.dryRun) {
      console.log('=== DRY RUN (no API requests, no credits spent) ===');
      console.log('Model spec:', JSON.stringify(modelSpec, null, 2));
      console.log('Rigging payload:', JSON.stringify(buildRiggingPayload('<modelTaskId>', opts), null, 2));
      const blenderArgs = buildBlenderImportArgs(
        opts,
        riggedGlbPath || path.join(cacheDir, 'rigged.glb'),
        effectiveClipsDir || path.join(cacheDir, 'clips'),
        rootDir
      );
      console.log('Blender command: powershell', blenderArgs.join(' '));
      return { dryRun: true, modelSpec, blenderArgs };
    }

    const apiKey = process.env.MESHY_API_KEY;
    if (!apiKey) {
      throw new Error(
        'Missing MESHY_API_KEY in environment or .env file. Copy .env.example to .env and set your Meshy Pro API key, or pass --local-glb <file.glb> for offline baking.'
      );
    }

    // 1. Image-to-3D / Multi-Image-to-3D (cached by modelTaskId)
    if (!state.modelTaskId) {
      console.log(`[1/4] Creating Meshy 3D model via ${modelSpec.endpoint}...`);
      const created = await meshyFetch(apiKey, modelSpec.endpoint, {
        method: 'POST',
        body: JSON.stringify(modelSpec.payload)
      });
      state.modelTaskId = extractTaskId(created);
      state.modelEndpoint = modelSpec.endpoint;
      saveState(stateFile, state);
    } else {
      console.log(`[1/4] Reusing cached modelTaskId: ${state.modelTaskId}`);
    }

    if (!state.modelSucceeded) {
      const modelRes = await pollTask(
        apiKey,
        state.modelEndpoint || modelSpec.endpoint,
        state.modelTaskId,
        opts.pollIntervalMs,
        opts.timeoutMs
      );
      state.modelSucceeded = true;
      const baseGlbUrl = extractGlbUrl(modelRes);
      if (baseGlbUrl) {
        state.baseGlbPath = await downloadFile(baseGlbUrl, path.join(cacheDir, 'base.glb'));
      }
      saveState(stateFile, state);
    }

    // 2. Auto-Rigging via Meshy v2 Rigging API (cached by rigTaskId; skipped for non-humanoid fauna/props)
    if (opts.skipRigging) {
      console.log('[2/4] Skipping Meshy Auto-Rigging (--skip-rigging); using base.glb.');
      riggedGlbPath = state.baseGlbPath || '';
    } else {
      if (!state.rigTaskId) {
        console.log('[2/4] Submitting Meshy v2 Auto-Rigging task...');
        const rigCreated = await meshyFetch(apiKey, '/openapi/v2/rigging', {
          method: 'POST',
          body: JSON.stringify(buildRiggingPayload(state.modelTaskId, opts))
        });
        state.rigTaskId = extractTaskId(rigCreated);
        saveState(stateFile, state);
      } else {
        console.log(`[2/4] Reusing cached rigTaskId: ${state.rigTaskId}`);
      }

      if (!state.riggedGlbPath || !fs.existsSync(state.riggedGlbPath)) {
        const rigRes = await pollTask(
          apiKey,
          '/openapi/v2/rigging',
          state.rigTaskId,
          opts.pollIntervalMs,
          opts.timeoutMs
        );
        const rigGlbUrl = extractGlbUrl(rigRes);
        if (!rigGlbUrl) {
          throw new Error(`Rigging task ${state.rigTaskId} did not return a rigged GLB URL.`);
        }
        state.riggedGlbPath = await downloadFile(rigGlbUrl, path.join(cacheDir, 'rigged.glb'));
        saveState(stateFile, state);
      }
      riggedGlbPath = state.riggedGlbPath;
    }

    // 3. Optional Meshy Animation API clips (if --actions-json provided)
    if (!opts.skipAnimations && opts.actionsJson) {
      const actionsMap = JSON.parse(fs.readFileSync(path.resolve(opts.actionsJson), 'utf-8'));
      const apiClipsDir = path.join(cacheDir, 'clips');
      fs.mkdirSync(apiClipsDir, { recursive: true });
      state.animationTasks = state.animationTasks || {};

      console.log(`[3/4] Fetching ${Object.keys(actionsMap).length} Meshy animation clips...`);
      for (const [clipName, actionId] of Object.entries(actionsMap)) {
        const clipOut = path.join(apiClipsDir, `${clipName}.glb`);
        if (fs.existsSync(clipOut)) {
          console.log(`  - Reusing cached clip ${clipName}.glb`);
          continue;
        }
        let animTaskId = state.animationTasks[clipName];
        if (!animTaskId) {
          const animCreated = await meshyFetch(apiKey, '/openapi/v1/animations', {
            method: 'POST',
            body: JSON.stringify({
              rig_task_id: state.rigTaskId,
              action_id: Number(actionId)
            })
          });
          animTaskId = extractTaskId(animCreated);
          state.animationTasks[clipName] = animTaskId;
          saveState(stateFile, state);
        }
        const animRes = await pollTask(
          apiKey,
          '/openapi/v1/animations',
          animTaskId,
          opts.pollIntervalMs,
          opts.timeoutMs
        );
        const animUrl = extractGlbUrl(animRes);
        if (!animUrl) {
          throw new Error(`Animation task ${animTaskId} (${clipName}) returned no GLB URL.`);
        }
        await downloadFile(animUrl, clipOut);
      }
      if (!effectiveClipsDir) {
        effectiveClipsDir = apiClipsDir;
        state.clipsDir = effectiveClipsDir;
        saveState(stateFile, state);
      }
    } else {
      console.log('[3/4] Skipping Meshy Animation API (using embedded or --clips-dir clips).');
    }
  } else if (opts.dryRun) {
    const blenderArgs = buildBlenderImportArgs(opts, riggedGlbPath, effectiveClipsDir, rootDir);
    console.log('=== DRY RUN (local bake) ===');
    console.log('Blender command: powershell', blenderArgs.join(' '));
    return { dryRun: true, blenderArgs };
  }

  if (!riggedGlbPath || !fs.existsSync(riggedGlbPath)) {
    throw new Error(`Rigged GLB not found: ${riggedGlbPath || '(empty)'}`);
  }

  if (opts.meshyOnly) {
    console.log(`[4/4] Skipping Blender bake (--meshy-only). GLB ready at: ${riggedGlbPath}`);
    return { dryRun: false, meshyOnly: true, riggedGlbPath, clipsDir: effectiveClipsDir };
  }

  // 4. Invoke Blender AA lookdev + 8-dir sprite sheet baker
  console.log(`[4/4] Baking 8-dir AA sprites in Blender for "${opts.id}"...`);
  const blenderArgs = buildBlenderImportArgs(opts, riggedGlbPath, effectiveClipsDir, rootDir);
  execFileSync('powershell', blenderArgs, { cwd: rootDir, stdio: 'inherit' });
  console.log(`Done! Sprites baked for "${opts.id}".`);
  return { dryRun: false, riggedGlbPath, clipsDir: effectiveClipsDir };
}

const isDirectEntry =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectEntry) {
  runPipeline().catch((err) => {
    console.error(`\n[meshy-character] ERROR: ${err.message}`);
    process.exit(1);
  });
}
