/// <reference types="vite/client" />
import type {
  SpriteSheet3DActorSpec,
  SpriteSheet3DClipRole,
  SpriteSheet3DClipSpec
} from '@ulf/assets/customActorSpriteRegistry';

interface BlenderClipJson {
  model: string;
  clip: string;
  fps: number;
  loop: boolean;
  frames: number;
  frameW: number;
  frameH: number;
  columns: number;
  rowsPerDirection: number;
  directions: number[];
  anchorX: number;
  anchorY: number;
  targetHeightPx: number;
}

const SHEET_WEBP_MODULES = import.meta.glob<string>('./actors3d/*/*.webp', {
  eager: true,
  import: 'default'
});

const SHEET_JSON_MODULES = import.meta.glob<BlenderClipJson>('./actors3d/*/*.json', {
  eager: true,
  import: 'default'
});

const CLIP_NAME_TO_ROLE: Record<string, SpriteSheet3DClipRole> = {
  Idle_Alert: 'idle',
  Idle_Explore: 'idle',
  Idle_Combat: 'idle_combat',
  Idle_Stand: 'idle',
  Hover_Idle: 'idle',
  Walk_Prowl: 'walk',
  Walk: 'walk',
  Stealth_Walk: 'stealth_walk',
  Glide_Move: 'walk',
  Run_Gallop: 'run',
  Run: 'run',
  Attack_Bite_Pounce: 'attack',
  Attack_Primary: 'attack',
  Attack_Sword: 'attack',
  Attack_Spear: 'attack',
  Attack_Bow: 'attack',
  Attack_Melee: 'attack',
  Hit_Recoil: 'hit',
  Death_Collapse: 'death',
  Death_Dissipate: 'death'
};

/**
 * Per-model silhouette fill ratio inside the padded 256×256 Blender render cell
 * (matching `skala` in Blender's `podglad.html`: e.g. wolf body is ~96px inside 256px -> 68/96 = 0.7083).
 */
const MODEL_FRAME_SCALE_OVERRIDES: Record<string, number> = {
  wolf_ostrze: 0.7083333333333334,
  hero_ostrze_sword: 0.654275,
  hero_ostrze_spear: 0.634806,
  hero_ostrze_bow: 0.656716
};

/**
 * Per-model vertical foot/paw grounding override inside the Blender render cell
 * (ensures paws/boots rest directly on `groundScrY` inside the contact shadow with zero floating).
 */
const MODEL_ANCHOR_Y_OVERRIDES: Record<string, number> = {
  wolf_ostrze: 0.75,
  hero_ostrze_sword: 0.857,
  hero_ostrze_spear: 0.856,
  hero_ostrze_bow: 0.854
};

/**
 * Per-model, per-Blender-direction (0..7) pixel-measured paw/boot contact Y (normalized 0..1).
 * Eliminates the vertical hop when turning between side profiles (dir 0/4) and diagonals.
 */
const MODEL_ANCHOR_Y_BY_DIR: Record<string, readonly number[]> = {
  wolf_ostrze: [0.711, 0.742, 0.746, 0.742, 0.711, 0.746, 0.75, 0.746],
  hero_ostrze_sword: [0.849, 0.844, 0.875, 0.875, 0.849, 0.844, 0.854, 0.865],
  hero_ostrze_spear: [0.849, 0.844, 0.875, 0.875, 0.849, 0.833, 0.854, 0.865],
  hero_ostrze_bow: [0.849, 0.844, 0.87, 0.875, 0.849, 0.833, 0.854, 0.859]
};

/**
 * Per-model physical stride lengths (tiles per full animation cycle), measured pixel-by-pixel
 * from foot/paw stance displacement in the Blender sprite sheets to guarantee zero foot-sliding.
 */
const MODEL_STRIDE_OVERRIDES: Record<string, { walkTilesPerCycle: number; runTilesPerCycle: number }> = {
  wolf_ostrze: {
    walkTilesPerCycle: 0.68,
    runTilesPerCycle: 1.82
  },
  hero_ostrze_sword: {
    walkTilesPerCycle: 1.06,
    runTilesPerCycle: 1.9
  },
  hero_ostrze_spear: {
    walkTilesPerCycle: 1.06,
    runTilesPerCycle: 1.9
  },
  hero_ostrze_bow: {
    walkTilesPerCycle: 1.06,
    runTilesPerCycle: 1.9
  }
};

/**
 * Builds a ready-to-register `SpriteSheet3DActorSpec` from any Blender 3D sprite pack
 * placed in `src/game/assets/actors3d/<modelId>/`.
 */
export function resolveBlender3DActorSpec(modelId: string): SpriteSheet3DActorSpec | null {
  const clips: Partial<Record<SpriteSheet3DClipRole, SpriteSheet3DClipSpec>> = {};
  let anchorX = 0.5;
  let anchorY = 0.7;
  let frameH = 256;
  let targetHeightPx = 68;
  let foundAny = false;

  for (const [jsonPath, meta] of Object.entries(SHEET_JSON_MODULES)) {
    if (!jsonPath.includes(`/${modelId}/`) && !jsonPath.includes(`\\${modelId}\\`)) continue;
    const role = CLIP_NAME_TO_ROLE[meta.clip];
    if (!role) continue;

    const basePrefix = jsonPath.replace(/\.json$/i, '');
    const albedoUrl = SHEET_WEBP_MODULES[`${basePrefix}.webp`];
    if (!albedoUrl) continue;
    const normalUrl = SHEET_WEBP_MODULES[`${basePrefix}__normal.webp`];

    clips[role] = {
      albedoUrl,
      normalUrl,
      fps: meta.fps,
      loop: meta.loop,
      frames: meta.frames,
      frameW: meta.frameW,
      frameH: meta.frameH,
      columns: meta.columns,
      rowsPerDirection: meta.rowsPerDirection,
      directions: meta.directions
    };
    anchorX = meta.anchorX;
    anchorY = meta.anchorY;
    frameH = meta.frameH;
    targetHeightPx = meta.targetHeightPx;
    foundAny = true;
  }

  if (!foundAny) return null;

  const frameScale =
    MODEL_FRAME_SCALE_OVERRIDES[modelId] ??
    Math.max(0.25, targetHeightPx / Math.max(1, frameH * 0.4));

  const stride = MODEL_STRIDE_OVERRIDES[modelId];
  return {
    frameScale,
    anchorX,
    anchorY: MODEL_ANCHOR_Y_OVERRIDES[modelId] ?? anchorY,
    anchorYByDir: MODEL_ANCHOR_Y_BY_DIR[modelId],
    walkTilesPerCycle: stride?.walkTilesPerCycle,
    runTilesPerCycle: stride?.runTilesPerCycle,
    clips
  };
}
