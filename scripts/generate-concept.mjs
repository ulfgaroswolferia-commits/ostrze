#!/usr/bin/env node
/**
 * 2D A-pose concept art generator for Ostrze 3D AA pipeline via Google Gemini API.
 *
 * Usage:
 *   node scripts/generate-concept.mjs --list-models
 *   node scripts/generate-concept.mjs \
 *     --out docs/assets-3d/concepts/hero_ostrze_sword/front.png \
 *     --ref src/game/assets/portraits/hero_miecz.webp \
 *     --prompt "..." \
 *     --model gemini-2.5-flash-image
 */
import fs from 'node:fs';
import path from 'node:path';
import { loadLocalEnv } from './meshy-character.mjs';

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_MODELS = [
  'gemini-2.5-flash-image',
  'gemini-3.1-flash-image',
  'gemini-3.1-flash-image-preview',
  'gemini-3.1-flash-lite-image',
  'gemini-3-pro-image'
];

function mimeForFile(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  return 'application/octet-stream';
}

function parseArgs(argv) {
  const opts = {
    listModels: false,
    model: '',
    out: '',
    prompt: '',
    refs: [],
    aspectRatio: '1:1'
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`Missing value for ${a}`);
      return argv[++i];
    };
    switch (a) {
      case '--list-models':
        opts.listModels = true;
        break;
      case '--model':
        opts.model = next();
        break;
      case '--out':
        opts.out = next();
        break;
      case '--prompt':
        opts.prompt = next();
        break;
      case '--prompt-file':
        opts.prompt = fs.readFileSync(path.resolve(next()), 'utf-8').trim();
        break;
      case '--ref':
        opts.refs.push(next());
        break;
      case '--aspect':
        opts.aspectRatio = next();
        break;
      default:
        throw new Error(`Unknown option: ${a}`);
    }
  }
  return opts;
}

async function listImageModels(apiKey) {
  const res = await fetch(`${GEMINI_API_BASE}/models?key=${encodeURIComponent(apiKey)}`);
  if (!res.ok) {
    throw new Error(`List models failed (${res.status}): ${await res.text()}`);
  }
  const data = await res.json();
  return (data.models || [])
    .map((m) => String(m.name || '').replace(/^models\//, ''))
    .filter((name) => /image|imagen/i.test(name));
}

async function generateWithModel(apiKey, model, prompt, refs) {
  const parts = [];
  for (const refPath of refs) {
    const resolved = path.resolve(refPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Reference image not found: ${resolved}`);
    }
    parts.push({
      inlineData: {
        mimeType: mimeForFile(resolved),
        data: fs.readFileSync(resolved).toString('base64')
      }
    });
  }
  parts.push({ text: prompt });

  const url = `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseModalities: ['TEXT', 'IMAGE']
      }
    })
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`Model ${model} HTTP ${res.status}: ${body.slice(0, 400)}`);
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  const candidates = data?.candidates || [];
  for (const cand of candidates) {
    const respParts = cand?.content?.parts || [];
    for (const part of respParts) {
      const inline = part?.inlineData || part?.inline_data;
      if (inline?.data) {
        return {
          mimeType: inline.mimeType || inline.mime_type || 'image/png',
          buffer: Buffer.from(inline.data, 'base64')
        };
      }
    }
  }
  throw new Error(`Model ${model} returned no image data: ${JSON.stringify(data).slice(0, 400)}`);
}

async function main() {
  loadLocalEnv(process.cwd());
  const opts = parseArgs(process.argv.slice(2));
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY in .env or environment.');
  }

  if (opts.listModels) {
    const models = await listImageModels(apiKey);
    console.log('Available image models:', models.join(', ') || '(none)');
    return;
  }

  if (!opts.out || !opts.prompt) {
    throw new Error('Required: --out <path.png> and --prompt <text> (or --prompt-file <file>)');
  }

  const modelsToTry = opts.model ? [opts.model] : DEFAULT_MODELS;
  let lastErr = null;
  for (const model of modelsToTry) {
    try {
      console.log(`[generate-concept] Calling ${model}...`);
      const result = await generateWithModel(apiKey, model, opts.prompt, opts.refs);
      const outPath = path.resolve(opts.out);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, result.buffer);
      console.log(`[generate-concept] Saved (${result.mimeType}, ${result.buffer.length} bytes) -> ${outPath}`);
      return;
    } catch (err) {
      lastErr = err;
      console.warn(`[generate-concept] ${err.message}`);
    }
  }
  throw lastErr || new Error('All image models failed.');
}

main().catch((err) => {
  console.error(`[generate-concept] ERROR: ${err.message}`);
  process.exit(1);
});
