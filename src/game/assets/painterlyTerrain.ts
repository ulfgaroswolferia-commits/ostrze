import type { TileTerrainType } from '@ulf/core/worldMap';
import { registerCustomTerrainTexture } from '@ulf/renderer/isoSceneView';
import terenBrukUrl from './terrain/teren_bruk.webp';
import terenLochyUrl from './terrain/teren_lochy.webp';
import terenMarmurUrl from './terrain/teren_marmur.webp';
import terenSciolkaUrl from './terrain/teren_sciolka.webp';
import terenTraktUrl from './terrain/teren_trakt.webp';
import terenTrawaUrl from './terrain/teren_trawa.webp';

export interface PainterlyTerrainSpec {
  terrain: TileTerrainType;
  url: string;
}

/**
 * Seamless 512x512 WebP painterly dark Slavic fantasy ground textures sampled in
 * continuous 4x4 world-space UV coordinates (eliminating isometric grid repetition).
 */
export const PAINTERLY_TERRAIN_SPECS: readonly PainterlyTerrainSpec[] = [
  { terrain: 'forest_grass', url: terenTrawaUrl },
  { terrain: 'dirt_path', url: terenTraktUrl },
  { terrain: 'forest_soil', url: terenSciolkaUrl },
  { terrain: 'mossy_cobble', url: terenBrukUrl },
  { terrain: 'dungeon_stone', url: terenLochyUrl },
  { terrain: 'sanctum_marble', url: terenMarmurUrl }
];

export function registerOstrzePainterlyTerrain(): void {
  for (const spec of PAINTERLY_TERRAIN_SPECS) {
    registerCustomTerrainTexture(spec.terrain, spec.url);
  }
}
