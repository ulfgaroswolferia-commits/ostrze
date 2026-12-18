import { describe, expect, it } from 'vitest';
import { generateTilePbrBuffers } from '@ulf/assets/proceduralForge';
import { generateTerrainTransitionPbr, getTerrainBlendPriority } from '@ulf/assets/terrainBlending';
import type { TileTerrainType } from '@ulf/core/worldMap';
import { PAINTERLY_TERRAIN_SPECS, registerOstrzePainterlyTerrain } from '../src/game/assets/painterlyTerrain';
import { classifyFootstepSurface } from '../src/game/audio/ostrzeAudio';
import {
  createKraterGwiazdyScene,
  createObserwatoriumScene,
  createPoleSzklaScene
} from '../src/game/maps/chapter3Maps';
import {
  createObozWroniaScene,
  createSpalonaWiesScene
} from '../src/game/maps/chapter4aMaps';
import {
  createLochPodPalacemScene,
  createStareWodociagiScene,
  createUlfgrodScene
} from '../src/game/maps/chapter4bcMaps';
import {
  createDomCzarnegoSzklaScene,
  createPrzystanJarnowoScene
} from '../src/game/maps/chapter5Maps';
import { createWirLysaSkalaScene } from '../src/game/maps/chapter6Maps';

const NEW_BIOME_TERRAINS: readonly TileTerrainType[] = [
  'ash_glass',
  'crater_metal',
  'war_mud',
  'scorched_earth',
  'capital_cobble',
  'sewer_water',
  'coastal_sand',
  'black_glass'
];

function collectTerrains(tiles: { terrain: TileTerrainType }[][]): Set<TileTerrainType> {
  const out = new Set<TileTerrainType>();
  for (const row of tiles) {
    for (const cell of row) {
      out.add(cell.terrain);
    }
  }
  return out;
}

describe('Etap 1 — 8 nowych bezszwowych tekstur terenu (Akty III–VI)', () => {
  it('rejestruje wszystkie 14 tekstur terenu (6 bazowych + 8 biomów Aktów III–VI) z poprawnymi URL-ami WebP', () => {
    expect(PAINTERLY_TERRAIN_SPECS.length).toBe(14);
    const byTerrain = new Map(PAINTERLY_TERRAIN_SPECS.map((s) => [s.terrain, s.url]));
    for (const terrain of NEW_BIOME_TERRAINS) {
      const url = byTerrain.get(terrain);
      expect(typeof url).toBe('string');
      expect((url ?? '').length).toBeGreaterThan(0);
    }
    expect(() => registerOstrzePainterlyTerrain()).not.toThrow();
  });

  it('generuje poprawne bufory PBR, przejścia krawędzi i klasyfikację kroków dla wszystkich 8 nowych terenów', () => {
    for (const terrain of NEW_BIOME_TERRAINS) {
      expect(getTerrainBlendPriority(terrain)).toBeGreaterThan(0);
      const tileBuf = generateTilePbrBuffers(terrain, 1, 0);
      expect(tileBuf.width).toBeGreaterThan(0);
      expect(tileBuf.albedoRGBA.length).toBe(tileBuf.width * tileBuf.height * 4);
      const transBuf = generateTerrainTransitionPbr(terrain, 'edge_tl', 'edge', 0);
      expect(transBuf.width).toBeGreaterThan(0);
    }

    expect(classifyFootstepSurface('ash_glass')).toBe('glass_ash');
    expect(classifyFootstepSurface('war_mud')).toBe('mud');
    expect(classifyFootstepSurface('scorched_earth')).toBe('dirt');
    expect(classifyFootstepSurface('coastal_sand')).toBe('sand');
    expect(classifyFootstepSurface('sewer_water')).toBe('water');
    expect(classifyFootstepSurface('crater_metal')).toBe('stone');
    expect(classifyFootstepSurface('capital_cobble')).toBe('stone');
    expect(classifyFootstepSurface('black_glass')).toBe('stone');
  });

  it('wykorzystuje wszystkie 8 nowych biomów w mapach Aktów III–VI', () => {
    const used = new Set<TileTerrainType>();
    const scenes = [
      createObserwatoriumScene(),
      createPoleSzklaScene(),
      createKraterGwiazdyScene(),
      createObozWroniaScene(),
      createSpalonaWiesScene(),
      createUlfgrodScene(),
      createStareWodociagiScene(),
      createLochPodPalacemScene(),
      createPrzystanJarnowoScene(),
      createDomCzarnegoSzklaScene(),
      createWirLysaSkalaScene()
    ];

    for (const scene of scenes) {
      for (const t of collectTerrains(scene.map.tiles)) {
        used.add(t);
      }
    }

    for (const terrain of NEW_BIOME_TERRAINS) {
      expect(used.has(terrain), `Biome terrain ${terrain} not used in Acts III–VI`).toBe(true);
    }
  });
});
