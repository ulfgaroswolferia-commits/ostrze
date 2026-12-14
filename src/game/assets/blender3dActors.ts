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

const SHEET_ALBEDO_MODULES = import.meta.glob<string>(
  ['./actors3d/*/*.webp', '!./actors3d/*/*__normal.webp'],
  {
    eager: true,
    import: 'default'
  }
);

const SHEET_JSON_MODULES = import.meta.glob<BlenderClipJson>('./actors3d/*/*.json', {
  eager: true,
  import: 'default'
});

const CLIP_NAME_TO_ROLE: Record<string, SpriteSheet3DClipRole> = {
  Idle_Alert: 'idle',
  Idle_Explore: 'idle',
  Idle_Fidget: 'idle_fidget',
  Idle_Combat: 'idle_combat',
  Idle_Stand: 'idle',
  Idle_Perch: 'idle',
  Idle_Sniff: 'idle',
  Idle_Peck: 'idle',
  Idle_Graze: 'idle',
  Alert_HeadUp: 'idle_fidget',
  Hover_Idle: 'idle',
  Walk_Prowl: 'walk',
  Walk: 'walk',
  Walk_Scratch: 'walk',
  Stealth_Walk: 'stealth_walk',
  Glide_Move: 'walk',
  Run_Gallop: 'run',
  Run: 'run',
  Fly_Away: 'run',
  Scurry_Run: 'run',
  Scatter_Flap: 'run',
  Bound_Flee: 'run',
  Takeoff: 'attack',
  Attack_Bite_Pounce: 'attack',
  Attack_Primary: 'attack',
  Attack_Sword: 'attack',
  Attack_Sword_2: 'attack_2',
  Attack_Sword_3: 'attack_3',
  Attack_Spear: 'attack',
  Attack_Spear_2: 'attack_2',
  Attack_Spear_3: 'attack_3',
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
  hero_ostrze_sword: 1.275362,
  hero_ostrze_spear: 1.442623,
  kruk_ostrze: 0.641509,
  szczur_lochy: 0.521739,
  kura_wies: 0.384615,
  jelonek_las: 1.064516,
  wilk_aa: 0.85,
  pies_aa: 0.696629,
  dzik_aa: 0.709677,
  zmija_aa: 0.915254,
  skrzat_aa: 0.487395,
  utopiec_aa: 0.705882,
  blednik_aa: 0.848,
  upior_aa: 0.75,
  boss_basior: 0.719298,
  boss_herszt: 0.731343,
  boss_pradawny_topielec: 0.778626,
  boss_dowodca_oblawy: 0.680272,
  boss_zmora_kopalni: 0.688312,
  istota_aa: 0.774194,
  wojowniczka_aa: 0.988506,
  mistrz_szkoly_aa: 0.891089,
  skarimir_aa: 0.82243,
  wojmir_aa: 0.677419,
  kurier_aa: 0.693548,
  kowal_aa: 0.709677,
  karczmarz_aa: 0.693548,
  corka_borka_aa: 0.580645,
  straznik_aa: 1.08642,
  bandyta_aa: 0.834951,
  zwiadowca_aa: 0.868687,
  kupiec_aa: 0.693548,
  kobieta_wies_aa: 0.66129,
  wiesniak_aa: 0.677419
};

/**
 * Per-model vertical foot/paw grounding override inside the Blender render cell
 * (ensures paws/boots rest directly on `groundScrY` inside the contact shadow with zero floating).
 */
const MODEL_ANCHOR_Y_OVERRIDES: Record<string, number> = {
  hero_ostrze_sword: 0.691,
  hero_ostrze_spear: 0.67,
  kruk_ostrze: 0.727,
  szczur_lochy: 0.696,
  kura_wies: 0.82,
  jelonek_las: 0.785,
  wilk_aa: 0.776,
  pies_aa: 0.844,
  dzik_aa: 0.776,
  zmija_aa: 0.714,
  skrzat_aa: 0.854,
  utopiec_aa: 0.844,
  blednik_aa: 0.726,
  upior_aa: 0.849,
  boss_basior: 0.808,
  boss_herszt: 0.84,
  boss_pradawny_topielec: 0.847,
  boss_dowodca_oblawy: 0.844,
  boss_zmora_kopalni: 0.838,
  istota_aa: 0.802,
  wojowniczka_aa: 0.847,
  mistrz_szkoly_aa: 0.847,
  skarimir_aa: 0.851,
  wojmir_aa: 0.8,
  kurier_aa: 0.8,
  kowal_aa: 0.802,
  karczmarz_aa: 0.8,
  corka_borka_aa: 0.794,
  straznik_aa: 0.839,
  bandyta_aa: 0.836,
  zwiadowca_aa: 0.836,
  kupiec_aa: 0.8,
  kobieta_wies_aa: 0.794,
  wiesniak_aa: 0.8
};

/**
 * Per-model, per-Blender-direction (0..7) pixel-measured paw/boot contact Y (normalized 0..1).
 * Eliminates the vertical hop when turning between side profiles (dir 0/4) and diagonals.
 */
const MODEL_ANCHOR_Y_BY_DIR: Record<string, readonly number[]> = {
  hero_ostrze_sword: [0.695, 0.68, 0.676, 0.691, 0.691, 0.684, 0.691, 0.695],
  hero_ostrze_spear: [0.672, 0.66, 0.66, 0.672, 0.672, 0.66, 0.668, 0.672],
  kruk_ostrze: [0.711, 0.727, 0.711, 0.727, 0.711, 0.75, 0.789, 0.75],
  szczur_lochy: [0.609, 0.688, 0.711, 0.688, 0.609, 0.703, 0.758, 0.703],
  kura_wies: [0.82, 0.828, 0.82, 0.828, 0.82, 0.797, 0.781, 0.797],
  jelonek_las: [0.773, 0.781, 0.781, 0.789, 0.773, 0.828, 0.859, 0.844],
  wilk_aa: [0.724, 0.781, 0.792, 0.781, 0.724, 0.771, 0.823, 0.771],
  pies_aa: [0.786, 0.844, 0.849, 0.844, 0.786, 0.844, 0.844, 0.844],
  dzik_aa: [0.74, 0.776, 0.766, 0.776, 0.74, 0.802, 0.802, 0.802],
  zmija_aa: [0.667, 0.714, 0.729, 0.714, 0.667, 0.719, 0.766, 0.714],
  skrzat_aa: [0.875, 0.854, 0.854, 0.875, 0.854, 0.818, 0.833, 0.854],
  utopiec_aa: [0.859, 0.844, 0.844, 0.87, 0.854, 0.797, 0.807, 0.844],
  blednik_aa: [0.729, 0.734, 0.729, 0.729, 0.724, 0.724, 0.724, 0.724],
  upior_aa: [0.865, 0.854, 0.865, 0.87, 0.844, 0.807, 0.823, 0.844],
  boss_basior: [0.762, 0.816, 0.816, 0.82, 0.762, 0.801, 0.848, 0.801],
  boss_herszt: [0.852, 0.84, 0.844, 0.855, 0.836, 0.805, 0.82, 0.84],
  boss_pradawny_topielec: [0.871, 0.84, 0.836, 0.867, 0.855, 0.812, 0.828, 0.859],
  boss_dowodca_oblawy: [0.855, 0.84, 0.844, 0.863, 0.844, 0.809, 0.824, 0.844],
  boss_zmora_kopalni: [0.848, 0.828, 0.84, 0.871, 0.855, 0.824, 0.805, 0.836],
  istota_aa: [0.792, 0.812, 0.823, 0.802, 0.771, 0.781, 0.802, 0.807],
  wojowniczka_aa: [0.859, 0.844, 0.844, 0.865, 0.849, 0.823, 0.828, 0.849],
  mistrz_szkoly_aa: [0.854, 0.839, 0.844, 0.865, 0.849, 0.818, 0.828, 0.849],
  skarimir_aa: [0.865, 0.849, 0.849, 0.87, 0.854, 0.823, 0.833, 0.854],
  wojmir_aa: [0.792, 0.802, 0.823, 0.802, 0.766, 0.781, 0.797, 0.807],
  kurier_aa: [0.792, 0.802, 0.823, 0.807, 0.771, 0.776, 0.797, 0.812],
  kowal_aa: [0.797, 0.802, 0.823, 0.807, 0.776, 0.781, 0.802, 0.818],
  karczmarz_aa: [0.797, 0.792, 0.823, 0.807, 0.776, 0.781, 0.802, 0.818],
  corka_borka_aa: [0.792, 0.812, 0.823, 0.797, 0.76, 0.781, 0.792, 0.797],
  straznik_aa: [0.849, 0.839, 0.839, 0.854, 0.844, 0.818, 0.823, 0.839],
  bandyta_aa: [0.844, 0.833, 0.839, 0.854, 0.833, 0.802, 0.818, 0.839],
  zwiadowca_aa: [0.849, 0.833, 0.833, 0.854, 0.839, 0.812, 0.818, 0.839],
  kupiec_aa: [0.797, 0.792, 0.823, 0.807, 0.776, 0.781, 0.802, 0.818],
  kobieta_wies_aa: [0.792, 0.812, 0.823, 0.797, 0.76, 0.781, 0.792, 0.797],
  wiesniak_aa: [0.792, 0.802, 0.823, 0.802, 0.766, 0.781, 0.797, 0.807]
};

/**
 * Per-model physical stride lengths (tiles per full animation cycle), measured pixel-by-pixel
 * from foot/paw stance displacement in the Blender sprite sheets to guarantee zero foot-sliding.
 */
const MODEL_STRIDE_OVERRIDES: Record<string, { walkTilesPerCycle: number; runTilesPerCycle: number }> = {
  hero_ostrze_sword: {
    walkTilesPerCycle: 1.06,
    runTilesPerCycle: 1.9
  },
  hero_ostrze_spear: {
    walkTilesPerCycle: 1.06,
    runTilesPerCycle: 1.9
  },
  wilk_aa: { walkTilesPerCycle: 0.72, runTilesPerCycle: 1.85 },
  pies_aa: { walkTilesPerCycle: 0.68, runTilesPerCycle: 1.75 },
  dzik_aa: { walkTilesPerCycle: 0.66, runTilesPerCycle: 1.65 },
  zmija_aa: { walkTilesPerCycle: 0.58, runTilesPerCycle: 1.35 },
  skrzat_aa: { walkTilesPerCycle: 0.72, runTilesPerCycle: 1.4 },
  utopiec_aa: { walkTilesPerCycle: 0.98, runTilesPerCycle: 1.8 },
  blednik_aa: { walkTilesPerCycle: 0.9, runTilesPerCycle: 1.6 },
  upior_aa: { walkTilesPerCycle: 1.05, runTilesPerCycle: 1.88 },
  boss_basior: { walkTilesPerCycle: 0.82, runTilesPerCycle: 2.05 },
  boss_herszt: { walkTilesPerCycle: 1.08, runTilesPerCycle: 1.92 },
  boss_pradawny_topielec: { walkTilesPerCycle: 1.12, runTilesPerCycle: 1.96 },
  boss_dowodca_oblawy: { walkTilesPerCycle: 1.08, runTilesPerCycle: 1.92 },
  boss_zmora_kopalni: { walkTilesPerCycle: 1.14, runTilesPerCycle: 2.0 },
  istota_aa: { walkTilesPerCycle: 1.08, runTilesPerCycle: 1.8 },
  wojowniczka_aa: { walkTilesPerCycle: 1.04, runTilesPerCycle: 1.88 },
  mistrz_szkoly_aa: { walkTilesPerCycle: 1.06, runTilesPerCycle: 1.9 },
  skarimir_aa: { walkTilesPerCycle: 1.06, runTilesPerCycle: 1.9 },
  wojmir_aa: { walkTilesPerCycle: 1.0, runTilesPerCycle: 1.75 },
  kurier_aa: { walkTilesPerCycle: 1.04, runTilesPerCycle: 1.85 },
  kowal_aa: { walkTilesPerCycle: 1.02, runTilesPerCycle: 1.78 },
  karczmarz_aa: { walkTilesPerCycle: 0.98, runTilesPerCycle: 1.72 },
  corka_borka_aa: { walkTilesPerCycle: 0.88, runTilesPerCycle: 1.55 },
  straznik_aa: { walkTilesPerCycle: 1.06, runTilesPerCycle: 1.9 },
  bandyta_aa: { walkTilesPerCycle: 1.04, runTilesPerCycle: 1.88 },
  zwiadowca_aa: { walkTilesPerCycle: 1.04, runTilesPerCycle: 1.88 },
  kupiec_aa: { walkTilesPerCycle: 0.98, runTilesPerCycle: 1.72 },
  kobieta_wies_aa: { walkTilesPerCycle: 0.94, runTilesPerCycle: 1.65 },
  wiesniak_aa: { walkTilesPerCycle: 1.0, runTilesPerCycle: 1.75 }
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
    const albedoUrl = SHEET_ALBEDO_MODULES[`${basePrefix}.webp`];
    if (!albedoUrl) continue;
    // Normal maps are only rendered in debug 'normal_map' buffer mode; exclude them from prod bundles.
    const normalUrl = import.meta.env.DEV
      ? `/src/game/assets/${basePrefix.replace(/^\.\//, '')}__normal.webp`
      : undefined;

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
