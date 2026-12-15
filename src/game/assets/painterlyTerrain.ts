import type { TileTerrainType } from '@ulf/core/worldMap';
import { registerCustomTerrainTexture } from '@ulf/renderer/isoSceneView';
import terenBlotoFrontUrl from './terrain/teren_bloto_front.webp';
import terenBrukUrl from './terrain/teren_bruk.webp';
import terenBrukStolicaUrl from './terrain/teren_bruk_stolica.webp';
import terenCzarneSzkloUrl from './terrain/teren_czarne_szklo.webp';
import terenKanalyWodaUrl from './terrain/teren_kanaly_woda.webp';
import terenKraterMetalUrl from './terrain/teren_krater_metal.webp';
import terenLochyUrl from './terrain/teren_lochy.webp';
import terenMarmurUrl from './terrain/teren_marmur.webp';
import terenPiasekWybrzezeUrl from './terrain/teren_piasek_wybrzeze.webp';
import terenPogorzeliskoUrl from './terrain/teren_pogorzelisko.webp';
import terenSciolkaUrl from './terrain/teren_sciolka.webp';
import terenSzkloPopiolUrl from './terrain/teren_szklo_popiol.webp';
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
  { terrain: 'sanctum_marble', url: terenMarmurUrl },
  // Acts III–VI biome terrains
  { terrain: 'ash_glass', url: terenSzkloPopiolUrl },
  { terrain: 'crater_metal', url: terenKraterMetalUrl },
  { terrain: 'war_mud', url: terenBlotoFrontUrl },
  { terrain: 'scorched_earth', url: terenPogorzeliskoUrl },
  { terrain: 'capital_cobble', url: terenBrukStolicaUrl },
  { terrain: 'sewer_water', url: terenKanalyWodaUrl },
  { terrain: 'coastal_sand', url: terenPiasekWybrzezeUrl },
  { terrain: 'black_glass', url: terenCzarneSzkloUrl }
];

export function registerOstrzePainterlyTerrain(): void {
  for (const spec of PAINTERLY_TERRAIN_SPECS) {
    registerCustomTerrainTexture(spec.terrain, spec.url);
  }
}
