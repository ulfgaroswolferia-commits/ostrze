import { generateRandomCharacterRecipe } from '@ulf/assets/characterBakery';
import {
  IsometricWorldMap,
  MapId,
  PropKind,
  TileCell,
  TileTerrainType,
  WorldPropEntity
} from '@ulf/core/worldMap';
import { createDefaultProficiencies } from '@ulf/rpg/combatSystem';
import { ActorEntity } from '@ulf/rpg/gameLoop';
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

function makeWirBossActor(opts: {
  id: string;
  seed: number;
  name: string;
  title: string;
  x: number;
  y: number;
  hp: number;
  ap: number;
  xpReward: number;
  difficulty: 'normal' | 'very_hard';
  mainHand?: string | null;
}): ActorEntity {
  const recipe = generateRandomCharacterRecipe(opts.seed, opts.id);
  recipe.id = opts.id;
  recipe.name = opts.name;
  recipe.title = opts.title;
  recipe.equipment = {
    head: null,
    torso: 'torso_warden_brigandine',
    cloak: 'cloak_forest',
    legs: 'legs_leather_boots',
    mainHand: opts.mainHand ?? null,
    offHand: null
  };

  return {
    id: opts.id,
    recipe,
    x: opts.x + 0.5,
    y: opts.y + 0.5,
    z: 0,
    tileX: opts.x,
    tileY: opts.y,
    direction: 4,
    isMoving: false,
    animFrame: 0,
    animTimer: 0,
    path: [],
    combat: {
      hp: opts.hp,
      maxHp: opts.hp,
      ap: opts.ap,
      maxAp: opts.ap,
      proficiencies: createDefaultProficiencies(),
      isHostile: true,
      isAlive: true,
      xpReward: opts.xpReward,
      lootTable: [],
      difficulty: opts.difficulty,
      aggroRadius: 8,
      dazedHeadTurns: 0,
      crippledLegsTurns: 0,
      defending: false
    }
  };
}

/**
 * Akt VI — Monumental Final Arena (44×36): Wir na Łysej Skale.
 * Concentric sanctum marble & arcane inlay rings surrounded by dark cliffs,
 * resonating vortex crystals, perched ravens, and the final confrontation with Istota.
 */
export function createWirLysaSkalaScene(opts?: { bossDefeated?: boolean }): CustomSceneConfig {
  const width = 44;
  const height = 36;
  const cx = 25;
  const cy = 18;

  const tiles = buildGrid(width, height, (x, y) => {
    const isBorder = x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2;
    const dist = Math.hypot(x - cx, y - cy);
    const onApproach = Math.abs(y - cy) <= 2 && x >= 5 && x <= cx;
    const patch = organicPatchNoise(x, y, 6001);
    let terrain: TileTerrainType = 'dungeon_stone';
    if (dist <= 6.5) terrain = 'arcane_inlay';
    else if (dist <= 11.5 || onApproach) terrain = 'sanctum_marble';
    else if (patch > 0.25) terrain = 'mossy_cobble';
    const z = isBorder ? 1 : dist > 15 ? 1 : 0;
    return { z, terrain, walkable: !isBorder };
  });

  const actors: ActorEntity[] = opts?.bossDefeated
    ? []
    : [
        makeWirBossActor({
          id: 'boss_istota_wir',
          seed: 6100,
          name: 'Istota zza Gwiazd',
          title: 'Boss Finałowy — Serce Wiru',
          x: 27,
          y: 18,
          hp: 150,
          ap: 9,
          xpReward: 500,
          difficulty: 'very_hard',
          mainHand: 'weapon_sunblade_longsword'
        }),
        makeWirBossActor({
          id: 'enemy_straznik_wiru_1',
          seed: 6101,
          name: 'Strażnik Wiru',
          title: 'Tarcza Bramy',
          x: 23,
          y: 14,
          hp: 58,
          ap: 7,
          xpReward: 120,
          difficulty: 'normal'
        }),
        makeWirBossActor({
          id: 'enemy_straznik_wiru_2',
          seed: 6102,
          name: 'Strażnik Wiru',
          title: 'Tarcza Bramy',
          x: 23,
          y: 22,
          hp: 58,
          ap: 7,
          xpReward: 120,
          difficulty: 'normal'
        })
      ];

  const props: WorldPropEntity[] = [
    makeProp('wir_serce_bramy', 'Serce Wiru — Ostateczny Wybór (Finał)', 'runic_altar', 31, 18, 0, {
      sizeX: 2,
      sizeY: 1,
      heightZ: 2,
      interactive: true
    }),
    makeProp('wir_crys_1', 'Kryształ Wiru', 'arcane_crystal', 21, 11, 0, { heightZ: 2 }),
    makeProp('wir_crys_2', 'Kryształ Wiru', 'arcane_crystal', 29, 11, 0, { heightZ: 2, variant: 1 }),
    makeProp('wir_crys_3', 'Kryształ Wiru', 'arcane_crystal', 21, 25, 0, { heightZ: 2 }),
    makeProp('wir_crys_4', 'Kryształ Wiru', 'arcane_crystal', 29, 25, 0, { heightZ: 2, variant: 1 }),
    makeProp('wir_p1', 'Monolit kręgu', 'pillar', 16, 12, 0, { heightZ: 3 }),
    makeProp('wir_p2', 'Monolit kręgu', 'pillar', 16, 24, 0, { heightZ: 3 }),
    makeProp('wir_p3', 'Monolit kręgu', 'pillar', 34, 12, 0, { heightZ: 3 }),
    makeProp('wir_p4', 'Monolit kręgu', 'pillar', 34, 24, 0, { heightZ: 3 }),
    makeProp('wir_shrine', 'Ołtarz Przodków (Błogosławieństwo przed Finałem)', 'slavic_shrine', 12, 14, 0, { heightZ: 2, interactive: true }),
    makeProp('wir_kryjowka', 'Ognisko na Progu Wiru (Ostatni Odpoczynek)', 'campfire', 10, 21, 0, { blocksMovement: false, interactive: true }),
    makeProp('wir_galeria_lustr', 'Próg I: Galeria Lustr (Echo Przeszłości)', 'arcane_crystal', 14, 16, 0, { heightZ: 2, interactive: true }),
    makeProp('wir_hala_cewek', 'Próg II: Hala Cewek (Rezonans Gwiazd)', 'arcane_crystal', 17, 20, 0, { heightZ: 2, variant: 1, interactive: true }),
    makeProp('wir_pomost_wiru', 'Próg III: Pomost Wiru (Próba Woli)', 'runic_altar', 20, 15, 0, { heightZ: 2, interactive: true }),
    makeProp('wir_oil', 'Stara amfora z ogniem', 'dungeon_barrel', 20, 18, 0, { variant: 1, interactive: true }),
    makeProp('wir_crow_1', 'Kruk nad przepaścią', 'perched_crow', 16, 11, 0, { blocksMovement: false }),
    makeProp('wir_crow_2', 'Kruk nad przepaścią', 'perched_crow', 16, 23, 0, { blocksMovement: false })
  ];

  const map: IsometricWorldMap = {
    id: 'sanctum_dungeon' as MapId,
    name: 'Wir na Łysej Skale',
    subtitle: 'Akt VI — Finał kampanii: Istota, Dług i Wola',
    width,
    height,
    maxElevation: 2,
    tiles,
    props,
    lights: [
      { id: 'wir_l_core', x: 28, y: 18, z: 1.5, color: { r: 100, g: 215, b: 255 }, radius: 11, intensity: 1.35, flickerSpeed: 2.2, enabled: true },
      { id: 'wir_l_c1', x: 21, y: 11, z: 1.0, color: { r: 165, g: 120, b: 255 }, radius: 6, intensity: 0.95, flickerSpeed: 1.4, enabled: true },
      { id: 'wir_l_c2', x: 21, y: 25, z: 1.0, color: { r: 165, g: 120, b: 255 }, radius: 6, intensity: 0.95, flickerSpeed: 1.4, enabled: true },
      { id: 'wir_l_c3', x: 29, y: 11, z: 1.0, color: { r: 110, g: 205, b: 255 }, radius: 6, intensity: 0.9, flickerSpeed: 1.7, enabled: true },
      { id: 'wir_l_c4', x: 29, y: 25, z: 1.0, color: { r: 110, g: 205, b: 255 }, radius: 6, intensity: 0.9, flickerSpeed: 1.7, enabled: true }
    ]
  };

  applyWorldDressing(map, {
    seed: 6001,
    spawnX: 8,
    spawnY: 18,
    actors,
    reservedPoints: [
      { x: 8, y: 18, radius: 4 },
      { x: 26, y: 18, radius: 9 }
    ],
    cliffSides: ['N', 'S', 'E'],
    ruinsScatter: true,
    beltDepth: 2
  });

  return {
    id: 'wir_lysa_skala',
    map,
    spawnX: 8,
    spawnY: 18,
    actors,
    ambientLightIntensity: 0.38,
    fogOfWarEnabled: false,
    introLog: '🌀 Wir na Łysej Skale — powietrze tętni zimnym światłem, a pośrodku kamiennego kręgu czeka Istota zza Gwiazd.'
  };
}
