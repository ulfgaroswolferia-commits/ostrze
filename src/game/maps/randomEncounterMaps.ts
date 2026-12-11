import {
  IsometricWorldMap,
  MapId,
  PropKind,
  TileCell,
  TileTerrainType,
  WorldPropEntity
} from '@ulf/core/worldMap';
import type { CustomSceneConfig } from '../../engine-bridge/OstrzeEngineState';
import { organicPatchNoise } from './terrainNoise';
import { applyWorldDressing } from './worldDressing';

function buildGrid(
  width: number,
  height: number,
  tileFn: (x: number, y: number) => { z: number; terrain: TileTerrainType; walkable: boolean }
): TileCell[][] {
  const tiles: TileCell[][] = [];
  for (let y = 0; y < height; y++) {
    const row: TileCell[] = [];
    for (let x = 0; x < width; x++) {
      row.push({ x, y, ...tileFn(x, y) });
    }
    tiles.push(row);
  }
  return tiles;
}

function makeProp(
  id: string,
  name: string,
  kind: PropKind,
  x: number,
  y: number,
  z = 0,
  opts?: {
    variant?: number;
    sizeX?: number;
    sizeY?: number;
    heightZ?: number;
    blocksMovement?: boolean;
    blocksSight?: boolean;
    interactive?: boolean;
  }
): WorldPropEntity {
  return {
    id,
    name,
    kind,
    variant: opts?.variant ?? 0,
    x,
    y,
    z,
    sizeX: opts?.sizeX ?? 1,
    sizeY: opts?.sizeY ?? 1,
    heightZ: opts?.heightZ ?? 1,
    blocksMovement: opts?.blocksMovement ?? true,
    blocksSight: opts?.blocksSight ?? false,
    interactive: opts?.interactive ?? false
  };
}

export type RoadArenaKind = 'wolf_pack' | 'viper_nest' | 'caravan_ambush';

/**
 * Resolves the most thematic spacious 2.5D arena for a random road combat encounter.
 */
export function resolveRoadArenaKind(
  encounterId: string | undefined,
  enemyIds: readonly string[]
): RoadArenaKind {
  const idLower = (encounterId ?? '').toLowerCase();
  if (idLower.includes('karawan') || idLower.includes('bandyc') || idLower.includes('rabus')) {
    return 'caravan_ambush';
  }
  if (idLower.includes('zmij') || enemyIds.some((e) => e.includes('zmija'))) {
    return 'viper_nest';
  }
  if (enemyIds.some((e) => e.includes('bandyta') || e.includes('rabus') || e.includes('maruder'))) {
    return 'caravan_ambush';
  }
  return 'wolf_pack';
}

/**
 * Spacious 30×26 forest clearing for wolf pack & beast ambushes.
 * Gives 3D AA models wide flanking lanes around fallen logs and boulders.
 */
export function createWolfPackArenaScene(sceneId = 'trakt_podroz_wilki'): CustomSceneConfig {
  const width = 30;
  const height = 26;
  const tiles = buildGrid(width, height, (x, y) => {
    const isBorder = x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2;
    const roadCenter = Math.round(height / 2 + Math.sin(x * 0.25) * 1.8);
    const onRoad = Math.abs(y - roadCenter) <= 2;
    const patch = organicPatchNoise(x, y, 711);
    let terrain: TileTerrainType = onRoad
      ? 'dirt_path'
      : patch > 0.1
        ? 'forest_grass'
        : 'forest_soil';
    let z = onRoad ? 0 : patch > 0.55 ? 1 : 0;
    if (isBorder) {
      terrain = 'forest_soil';
      z = 1;
    }
    return { z, terrain, walkable: !isBorder };
  });

  const map: IsometricWorldMap = {
    id: 'forest_clearing' as MapId,
    name: 'Leśna Polana — Zasadzka Watahy',
    subtitle: 'Spotkanie losowe na trakcie',
    width,
    height,
    maxElevation: 2,
    tiles,
    props: [
      makeProp('re_wolf_tree_1', 'Stary dąb', 'ancient_oak', 4, 4, 0, { variant: 1, heightZ: 3, blocksSight: true }),
      makeProp('re_wolf_tree_2', 'Sosna', 'pine_tree', 25, 5, 0, { variant: 2, heightZ: 3, blocksSight: true }),
      makeProp('re_wolf_tree_3', 'Dąb', 'ancient_oak', 5, 21, 0, { variant: 0, heightZ: 3, blocksSight: true }),
      makeProp('re_wolf_tree_4', 'Sosna', 'pine_tree', 24, 21, 0, { variant: 1, heightZ: 3, blocksSight: true }),
      makeProp('re_wolf_log_1', 'Zwalony pień', 'fallen_log', 11, 8, 0, { sizeY: 2 }),
      makeProp('re_wolf_log_2', 'Zwalony pień', 'fallen_log', 19, 17, 0, { sizeY: 2, variant: 1 }),
      makeProp('re_wolf_rock_1', 'Głaz polodowcowy', 'rock_cliff', 14, 16, 0, { variant: 0 }),
      makeProp('re_wolf_rock_2', 'Głaz', 'rock_cliff', 18, 8, 0, { variant: 2 }),
      makeProp('re_wolf_bush_1', 'Krzak jagód', 'berry_bush', 9, 18, 0, { blocksMovement: false, variant: 1 }),
      makeProp('re_wolf_bush_2', 'Krzak jagód', 'berry_bush', 22, 10, 0, { blocksMovement: false, variant: 0 }),
      makeProp('re_wolf_camp', 'Wygasłe ognisko myśliwych', 'campfire', 12, 11, 0, { blocksMovement: false }),
      makeProp('re_wolf_tent', 'Porzucony namiot zwiadowcy', 'ranger_tent', 10, 6, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('re_wolf_well', 'Stara studnia leśna', 'slavic_well', 22, 19, 0, { heightZ: 2 }),
      makeProp('re_wolf_crow_1', 'Kruk na pniu', 'perched_crow', 11, 7, 0, { blocksMovement: false }),
      makeProp('re_wolf_crow_2', 'Kruk na głazie', 'perched_crow', 18, 7, 0, { blocksMovement: false }),
      makeProp('re_wolf_flowers', 'Polne zioła', 'wildflower_patch', 15, 19, 0, { blocksMovement: false }),
      makeProp('re_wolf_loot', 'Porzucona sakwa wędrowca', 'ground_loot', 12, 7, 0, { blocksMovement: false, interactive: true })
    ],
    lights: []
  };

  applyWorldDressing(map, {
    seed: 711,
    spawnX: 8,
    spawnY: 13,
    actors: [],
    reservedPoints: [
      { x: 18, y: 12, radius: 5 },
      { x: 8, y: 13, radius: 3 }
    ],
    forestSides: ['N', 'S', 'E', 'W'],
    beltDepth: 2
  });

  return {
    id: sceneId,
    map,
    spawnX: 8,
    spawnY: 13,
    actors: [],
    ambientLightIntensity: 0.78,
    fogOfWarEnabled: false,
    introLog: '🌲 Na śródleśnej polanie rozlega się niskie warczenie — wataha odcina ci drogę!'
  };
}

/**
 * Spacious 30×26 rocky ravine for viper nests and venomous ambush encounters.
 */
export function createViperNestArenaScene(sceneId = 'trakt_podroz_zmije'): CustomSceneConfig {
  const width = 30;
  const height = 26;
  const tiles = buildGrid(width, height, (x, y) => {
    const isBorder = x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2;
    const roadCenter = Math.round(height / 2 + Math.cos(x * 0.22) * 2.0);
    const onRoad = Math.abs(y - roadCenter) <= 2;
    const patch = organicPatchNoise(x, y, 733);
    let terrain: TileTerrainType = onRoad
      ? 'dirt_path'
      : patch > 0.05
        ? 'mossy_cobble'
        : 'forest_soil';
    let z = onRoad ? 0 : patch > 0.5 ? 1 : 0;
    if (isBorder) {
      terrain = 'dungeon_stone';
      z = 1;
    }
    return { z, terrain, walkable: !isBorder };
  });

  const map: IsometricWorldMap = {
    id: 'forest_clearing' as MapId,
    name: 'Kamienisty Wąwóz — Gniazdo Żmij',
    subtitle: 'Spotkanie losowe na trakcie',
    width,
    height,
    maxElevation: 2,
    tiles,
    props: [
      makeProp('re_vip_rock_1', 'Urwisko skalne', 'rock_cliff', 5, 5, 0, { heightZ: 2 }),
      makeProp('re_vip_rock_2', 'Urwisko skalne', 'rock_cliff', 24, 6, 0, { heightZ: 2, variant: 1 }),
      makeProp('re_vip_rock_3', 'Głaz', 'rock_cliff', 13, 9, 0, { variant: 0 }),
      makeProp('re_vip_rock_4', 'Głaz', 'rock_cliff', 18, 16, 0, { variant: 2 }),
      makeProp('re_vip_rock_5', 'Głaz', 'rock_cliff', 11, 18, 0, { variant: 1 }),
      makeProp('re_vip_stump', 'Uschnięty pień', 'tree_stump', 21, 11, 0),
      makeProp('re_vip_bush', 'Dziki krzew', 'berry_bush', 15, 7, 0, { blocksMovement: false, variant: 1 }),
      makeProp('re_vip_shrine', 'Przydrożna kapliczka', 'slavic_shrine', 6, 19, 0, { heightZ: 2 }),
      makeProp('re_vip_dead_1', 'Uschnięte drzewo', 'dead_tree', 22, 19, 0, { heightZ: 3, blocksSight: true }),
      makeProp('re_vip_dead_2', 'Uschnięte drzewo', 'dead_tree', 8, 6, 0, { heightZ: 3, variant: 1, blocksSight: true }),
      makeProp('re_vip_pillar', 'Zawalony filar graniczny', 'pillar', 15, 19, 0, { heightZ: 2 }),
      makeProp('re_vip_crow_1', 'Kruk na kapliczce', 'perched_crow', 7, 19, 0, { blocksMovement: false }),
      makeProp('re_vip_crow_2', 'Kruk na skale', 'perched_crow', 13, 8, 0, { blocksMovement: false }),
      makeProp('re_vip_chest', 'Stara skrzynia pod skałą', 'chest', 21, 18, 0, { interactive: true })
    ],
    lights: []
  };

  applyWorldDressing(map, {
    seed: 733,
    spawnX: 8,
    spawnY: 13,
    actors: [],
    reservedPoints: [
      { x: 18, y: 12, radius: 5 },
      { x: 8, y: 13, radius: 3 }
    ],
    cliffSides: ['N', 'S'],
    forestSides: ['E', 'W'],
    ruinsScatter: true,
    beltDepth: 2
  });

  return {
    id: sceneId,
    map,
    spawnX: 8,
    spawnY: 13,
    actors: [],
    ambientLightIntensity: 0.82,
    fogOfWarEnabled: false,
    introLog: '🐍 Między nagrzanymi głazami rozlega się syk — wpadłeś w sam środek żmijowiska!'
  };
}

/**
 * Spacious 32×26 merchant highway for bandit caravan ambushes with merchant cart,
 * wooden supply crates, and tactical oil barrel placement.
 */
export function createCaravanAmbushArenaScene(sceneId = 'trakt_podroz_karawana'): CustomSceneConfig {
  const width = 32;
  const height = 26;
  const tiles = buildGrid(width, height, (x, y) => {
    const isBorder = x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2;
    const onRoad = y >= 10 && y <= 15;
    const patch = organicPatchNoise(x, y, 755);
    const terrain: TileTerrainType = onRoad
      ? 'dirt_path'
      : patch > 0.1
        ? 'forest_grass'
        : 'forest_soil';
    const z = onRoad ? 0 : patch > 0.6 ? 1 : 0;
    return { z, terrain, walkable: !isBorder };
  });

  const map: IsometricWorldMap = {
    id: 'forest_clearing' as MapId,
    name: 'Gościniec Kupiecki — Napad na Karawanę',
    subtitle: 'Spotkanie losowe na trakcie',
    width,
    height,
    maxElevation: 2,
    tiles,
    props: [
      makeProp('re_car_wagon', 'Wóz kupiecki (karawana)', 'market_stall', 14, 11, 0, {
        sizeX: 2,
        sizeY: 1,
        heightZ: 2,
        blocksSight: true
      }),
      makeProp('re_car_crates', 'Skrzynie kupieckie', 'dungeon_crate', 12, 14, 0),
      makeProp('re_car_oil', 'Beczka z olejem', 'dungeon_barrel', 18, 13, 0, {
        variant: 1,
        interactive: true
      }),
      makeProp('re_car_barrel', 'Beczka z zapasami', 'dungeon_barrel', 15, 15, 0, { variant: 0 }),
      makeProp('re_car_sign', 'Drogowskaz na gościńcu', 'travel_signpost', 9, 9, 0, { heightZ: 2 }),
      makeProp('re_car_tree_1', 'Dąb', 'ancient_oak', 6, 5, 0, { heightZ: 3, blocksSight: true }),
      makeProp('re_car_tree_2', 'Sosna', 'pine_tree', 25, 6, 0, { heightZ: 3, variant: 1, blocksSight: true }),
      makeProp('re_car_tree_3', 'Dąb', 'ancient_oak', 7, 20, 0, { heightZ: 3, variant: 2, blocksSight: true }),
      makeProp('re_car_tree_4', 'Sosna', 'pine_tree', 26, 20, 0, { heightZ: 3, blocksSight: true }),
      makeProp('re_car_log', 'Zwalony pień', 'fallen_log', 21, 9, 0, { sizeY: 2, variant: 1 }),
      makeProp('re_car_cottage', 'Przydrożna chata dróżnika', 'slavic_cottage', 11, 5, 0, {
        sizeX: 2,
        sizeY: 1,
        heightZ: 2,
        variant: 2,
        blocksSight: true
      }),
      makeProp('re_car_well', 'Studnia przy gościńcu', 'slavic_well', 15, 6, 0, { heightZ: 2 }),
      makeProp('re_car_fence_1', 'Płot pleciony', 'wattle_fence', 10, 7, 0),
      makeProp('re_car_fence_2', 'Płot pleciony', 'wattle_fence', 11, 7, 0),
      makeProp('re_car_fence_3', 'Płot pleciony', 'wattle_fence', 12, 7, 0),
      makeProp('re_car_camp', 'Ognisko podróżne', 'campfire', 10, 17, 0, { blocksMovement: false }),
      makeProp('re_car_crow_1', 'Kruk na płocie', 'perched_crow', 12, 6, 0, { blocksMovement: false }),
      makeProp('re_car_crow_2', 'Kruk przy wozie', 'perched_crow', 16, 10, 0, { blocksMovement: false }),
      makeProp('re_car_flowers', 'Przydrożne kwiaty', 'wildflower_patch', 22, 18, 0, { blocksMovement: false })
    ],
    lights: []
  };

  applyWorldDressing(map, {
    seed: 755,
    spawnX: 8,
    spawnY: 13,
    actors: [],
    reservedPoints: [
      { x: 15, y: 12, radius: 6 },
      { x: 20, y: 13, radius: 5 },
      { x: 8, y: 13, radius: 3 }
    ],
    forestSides: ['N', 'S'],
    beltDepth: 2
  });

  return {
    id: sceneId,
    map,
    spawnX: 8,
    spawnY: 13,
    actors: [],
    ambientLightIntensity: 0.84,
    fogOfWarEnabled: false,
    introLog: '🛞 Na gościńcu widać zatrzymany wóz kupiecki — zbójcy otaczają przerażonego woźnicę!'
  };
}

export function createRoadEncounterArenaScene(
  encounterId: string | undefined,
  enemyIds: readonly string[]
): CustomSceneConfig {
  const kind = resolveRoadArenaKind(encounterId, enemyIds);
  if (kind === 'viper_nest') return createViperNestArenaScene();
  if (kind === 'caravan_ambush') return createCaravanAmbushArenaScene();
  return createWolfPackArenaScene();
}
