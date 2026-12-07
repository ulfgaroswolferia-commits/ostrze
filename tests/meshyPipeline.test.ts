import { describe, expect, it } from 'vitest';
import {
  buildBlenderImportArgs,
  buildModelRequestSpec,
  buildRiggingPayload,
  extractGlbUrl,
  extractTaskId,
  parseCliArgs,
  parseDotEnv,
  runPipeline
} from '../scripts/meshy-character.mjs';

describe('Meshy REST API v2 + Blender AA pipeline CLI', () => {
  it('parses .env files with comments and quoted values', () => {
    const parsed = parseDotEnv(`
      # comment
      MESHY_API_KEY="msy_test_123"
      BLENDER='C:\\blender.exe'
      EMPTY=
    `);
    expect(parsed.MESHY_API_KEY).toBe('msy_test_123');
    expect(parsed.BLENDER).toBe('C:\\blender.exe');
    expect(parsed.EMPTY).toBe('');
  });

  it('routes 2+ images to /openapi/v2/multi-image-to-3d with a-pose and PBR enabled', () => {
    const opts = parseCliArgs([
      '--id',
      'hero_ostrze_sword',
      '--front',
      'front.png',
      '--back',
      'back.png',
      '--weapon',
      'sword'
    ]);
    const spec = buildModelRequestSpec(opts, ['data:image/png;base64,AAA', 'data:image/png;base64,BBB']);
    expect(spec.endpoint).toBe('/openapi/v2/multi-image-to-3d');
    expect(spec.payload.image_urls).toHaveLength(2);
    expect(spec.payload.pose_mode).toBe('a-pose');
    expect(spec.payload.should_remesh).toBe(true);
    expect(spec.payload.should_texture).toBe(true);
    expect(spec.payload.enable_pbr).toBe(true);
    expect(spec.payload.target_formats).toEqual(['glb']);
  });

  it('routes a single image to /openapi/v1/image-to-3d and builds v2 mixamo rigging payload', () => {
    const opts = parseCliArgs(['--id', 'hero_ostrze_spear', '--front', 'front.png', '--height', '1.78']);
    const spec = buildModelRequestSpec(opts, ['https://example.com/hero.png']);
    expect(spec.endpoint).toBe('/openapi/v1/image-to-3d');
    expect(spec.payload.image_url).toBe('https://example.com/hero.png');

    const rig = buildRiggingPayload('task-42', opts);
    expect(rig).toEqual({
      input_task_id: 'task-42',
      height_meters: 1.78,
      skeleton_template: 'mixamo'
    });
  });

  it('extracts GLB URLs and task IDs from both v1 and v2 response shapes', () => {
    expect(extractTaskId({ result: 'abc-1' })).toBe('abc-1');
    expect(extractTaskId({ id: 'abc-2' })).toBe('abc-2');
    expect(extractGlbUrl({ output: { rigged_character_glb_url: 'https://cdn/rig.glb' } })).toBe(
      'https://cdn/rig.glb'
    );
    expect(extractGlbUrl({ result: { animation_glb_url: 'https://cdn/anim.glb' } })).toBe(
      'https://cdn/anim.glb'
    );
    expect(extractGlbUrl({ model_urls: { glb: 'https://cdn/base.glb' } })).toBe(
      'https://cdn/base.glb'
    );
  });

  it('builds Blender import_meshy.py command and supports --dry-run without API key', async () => {
    const opts = parseCliArgs([
      '--id',
      'hero_ostrze_sword',
      '--front',
      'front.png',
      '--back',
      'back.png',
      '--weapon',
      'sword',
      '--szybko',
      '--dry-run'
    ]);
    const blenderArgs = buildBlenderImportArgs(opts, 'C:\\tmp\\rigged.glb', 'C:\\tmp\\clips', 'C:\\proj');
    expect(blenderArgs).toContain('import_meshy.py');
    expect(blenderArgs).toContain('--weapon');
    expect(blenderArgs).toContain('sword');
    expect(blenderArgs).toContain('--szybko');
    expect(blenderArgs.some((a) => a.replaceAll('\\', '/').endsWith('/src/game/assets/actors3d/hero_ostrze_sword'))).toBe(
      true
    );

    const res = await runPipeline([
      '--id',
      'hero_ostrze_sword',
      '--front',
      'front.png',
      '--back',
      'back.png',
      '--dry-run'
    ]);
    expect(res.dryRun).toBe(true);
    expect(res.modelSpec?.endpoint).toBe('/openapi/v2/multi-image-to-3d');
  });
});
