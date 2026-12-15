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

function makeChapter3Actor(opts: {
  id: string;
  seed: number;
  name: string;
  title: string;
  x: number;
  y: number;
  z?: number;
  direction?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  torso?: string;
  cloak?: string | null;
  head?: string | null;
  mainHand?: string | null;
  hostile?: boolean;
  difficulty?: 'easy' | 'normal' | 'very_hard';
  hp?: number;
  ap?: number;
  xpReward?: number;
  dialogueId?: string;
  patrolPoints?: Array<{ x: number; y: number }>;
}): ActorEntity {
  const recipe = generateRandomCharacterRecipe(opts.seed, opts.id);
  recipe.id = opts.id;
  recipe.name = opts.name;
  recipe.title = opts.title;
  recipe.equipment = {
    head: opts.head ?? null,
    torso: opts.torso ?? 'torso_warden_brigandine',
    cloak: opts.cloak ?? null,
    legs: 'legs_leather_boots',
    mainHand: opts.mainHand ?? null,
    offHand: null
  };

  const actor: ActorEntity = {
    id: opts.id,
    recipe,
    x: opts.x + 0.5,
    y: opts.y + 0.5,
    z: opts.z ?? 0,
    tileX: opts.x,
    tileY: opts.y,
    direction: opts.direction ?? 4,
    isMoving: false,
    animFrame: 0,
    animTimer: 0,
    path: [],
    dialogueId: opts.dialogueId ?? (!opts.hostile ? opts.id : undefined),
    patrolPoints: opts.patrolPoints,
    patrolIndex: opts.patrolPoints ? 0 : undefined,
    patrolWaitTimer: opts.patrolPoints ? 1.8 : undefined
  };

  if (opts.hostile) {
    const hp = opts.hp ?? 34;
    const ap = opts.ap ?? 7;
    actor.combat = {
      hp,
      maxHp: hp,
      ap,
      maxAp: ap,
      proficiencies: createDefaultProficiencies(),
      isHostile: true,
      isAlive: true,
      xpReward: opts.xpReward ?? 55,
      lootTable: [],
      difficulty: opts.difficulty ?? 'normal',
      aggroRadius: 5.5,
      dazedHeadTurns: 0,
      crippledLegsTurns: 0,
      defending: false
    };
  }

  return actor;
}

/**
 * Akt III — Hub (42×36): Obserwatorium na Szklanym Wzgórzu.
 * Spacious mountain-top sanctuary with Hieronim's tower, Brygida's star-metal forge,
 * quarters, Slavic well, glass crystal garden, perched crows, and side-quest notice board.
 */
export function createObserwatoriumScene(): CustomSceneConfig {
  const width = 42;
  const height = 36;
  const tiles = buildGrid(width, height, (x, y) => {
    const isBorder = x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2;
    const inCourtyard = x >= 12 && x <= 30 && y >= 10 && y <= 26;
    const onMainRoad =
      (Math.abs(x - 21) <= 2 && y >= 14 && y <= height - 3) ||
      (Math.abs(y - 18) <= 1 && x >= 10 && x <= 32);
    const patch = organicPatchNoise(x, y, 3001);
    let terrain: TileTerrainType = 'forest_grass';
    if (inCourtyard && patch > -0.15) terrain = 'mossy_cobble';
    else if (onMainRoad) terrain = 'dirt_path';
    else if (patch < -0.25) terrain = 'forest_soil';
    if (x >= 18 && x <= 24 && y >= 9 && y <= 13) terrain = 'sanctum_marble';
    const z = isBorder ? 1 : y <= 9 && x >= 15 && x <= 27 ? 1 : 0;
    return { z, terrain, walkable: !isBorder };
  });

  const props: WorldPropEntity[] = [
    makeProp('obs_wieza_hieronima', 'Wieża Obserwacyjna Hieronima', 'watchtower', 20, 7, 1, {
      sizeX: 2,
      sizeY: 1,
      heightZ: 3,
      blocksSight: true,
      interactive: true
    }),
    makeProp('obs_czeladna', 'Izba Czeladna (Odpoczynek)', 'slavic_cottage', 9, 12, 0, {
      sizeX: 3,
      sizeY: 2,
      heightZ: 3,
      variant: 3,
      blocksSight: true,
      interactive: true
    }),
    makeProp('obs_kuznia_brygidy', 'Warsztat i Kuźnia Gwiezdnego Metalu', 'slavic_cottage', 29, 13, 0, {
      sizeX: 3,
      sizeY: 2,
      heightZ: 3,
      variant: 4,
      blocksSight: true,
      interactive: true
    }),
    makeProp('obs_warsztat_ulepszenia', 'Stół Ulepszeń Brygidy (Hartowanie broni i zbroi)', 'market_stall', 26, 17, 0, {
      interactive: true
    }),
    makeProp('obs_altar_kuznia', 'Gwiezdne Kowadło (Kucie Ostrza Gwiazd)', 'runic_altar', 28, 17, 0, {
      sizeX: 2,
      sizeY: 1,
      heightZ: 1,
      interactive: true
    }),
    makeProp('obs_studnia', 'Studnia na Szklanym Wzgórzu', 'slavic_well', 17, 19, 0, { heightZ: 2 }),
    makeProp('obs_ognisko', 'Ognisko Obserwatorium', 'campfire', 21, 21, 0, {
      blocksMovement: false,
      interactive: true
    }),
    makeProp('obs_drogowskaz', 'Drogowskaz Szklanego Wzgórza (Mapa Świata)', 'travel_signpost', 21, 30, 0, {
      heightZ: 2,
      interactive: true
    }),
    makeProp('obs_tablica_zlecen', 'Tablica Zleceń Badaczy (Zadania Poboczne)', 'travel_signpost', 16, 24, 0, {
      heightZ: 2,
      variant: 1,
      interactive: true
    }),
    makeProp('obs_skrzynia_set', 'Kufer Bractwa Astrolabium', 'chest', 11, 22, 0, {
      interactive: true
    }),
    makeProp('obs_krysztal_1', 'Odłamek Szklany', 'arcane_crystal', 18, 11, 0, { heightZ: 2 }),
    makeProp('obs_krysztal_2', 'Odłamek Szklany', 'arcane_crystal', 24, 11, 0, { heightZ: 2, variant: 1 }),
    makeProp('obs_krysztal_3', 'Rezonujący Kryształ', 'arcane_crystal', 33, 21, 0, { heightZ: 2 }),
    makeProp('obs_kapliczka', 'Kapliczka Gwiazd', 'slavic_shrine', 9, 25, 0, { heightZ: 2, interactive: true }),
    makeProp('obs_kram', 'Stragan Zbieracza Odłamków (Sklep i Zapasy)', 'market_stall', 27, 24, 0, {
      sizeX: 2,
      sizeY: 1,
      heightZ: 2,
      interactive: true
    }),
    makeProp('obs_beczka_1', 'Beczka z zapasami', 'dungeon_barrel', 31, 17, 0),
    makeProp('obs_skrzynia_1', 'Skrzynie z rudą', 'dungeon_crate', 32, 18, 0),
    makeProp('obs_plot_1', 'Płot pleciony', 'wattle_fence', 13, 15, 0),
    makeProp('obs_plot_2', 'Płot pleciony', 'wattle_fence', 14, 15, 0),
    makeProp('obs_kruk_1', 'Kruk na płocie', 'perched_crow', 14, 14, 0, { blocksMovement: false }),
    makeProp('obs_kruk_2', 'Kruk przy studni', 'perched_crow', 18, 19, 0, { blocksMovement: false }),
    makeProp('obs_kwiaty_1', 'Zioła górskie (Zbierz)', 'wildflower_patch', 13, 27, 0, { blocksMovement: false, interactive: true }),
    makeProp('obs_kwiaty_2', 'Zioła górskie (Zbierz)', 'wildflower_patch', 29, 28, 0, { blocksMovement: false, interactive: true })
  ];

  const actors: ActorEntity[] = [
    makeChapter3Actor({
      id: 'npc_hieronim',
      seed: 3101,
      name: 'Hieronim (Astrolog)',
      title: 'Mistrz Obserwatorium',
      x: 21,
      y: 12,
      direction: 4,
      torso: 'torso_przeszywanica',
      cloak: 'cloak_forest',
      dialogueId: 'hieronim'
    }),
    makeChapter3Actor({
      id: 'npc_brygida',
      seed: 3102,
      name: 'Brygida (Rzemieślniczka)',
      title: 'Kuźnia Gwiezdnego Metalu',
      x: 29,
      y: 18,
      direction: 5,
      torso: 'torso_warden_brigandine',
      dialogueId: 'brygida'
    }),
    makeChapter3Actor({
      id: 'npc_uczen_hieronima',
      seed: 3109,
      name: 'Uczeń Obserwatorium',
      title: 'Zaginiony notatnik badacza',
      x: 15,
      y: 17,
      direction: 2,
      torso: 'torso_przeszywanica',
      dialogueId: 'dostawa_notatnik_ucznia'
    }),
    makeChapter3Actor({
      id: 'npc_wartownik_obs',
      seed: 3110,
      name: 'Wartownik Wzgórza',
      title: 'Straż Obserwatorium',
      x: 17,
      y: 27,
      direction: 4,
      torso: 'torso_warden_brigandine',
      dialogueId: 'wartownik_obs'
    }),
    makeChapter3Actor({
      id: 'npc_alchemik_gwiazdy',
      seed: 3111,
      name: 'Wędrowny Alchemik',
      title: 'Namiot Alchemika (Handel)',
      x: 25,
      y: 26,
      direction: 5,
      torso: 'torso_przeszywanica',
      cloak: 'cloak_forest',
      dialogueId: 'road_gwiazdy_alchemik'
    }),
    makeChapter3Actor({
      id: 'npc_pomocnik_latarnia',
      seed: 3112,
      name: 'Pomocnik z Latarnią',
      title: 'Opiekun Kota Komety',
      x: 24,
      y: 16,
      direction: 4,
      torso: 'torso_przeszywanica',
      dialogueId: 'pomocnik_latarnia'
    }),
    makeChapter3Actor({
      id: 'npc_tomasz',
      seed: 3103,
      name: 'Tomasz (Wędrowiec)',
      title: 'Przy ognisku Obserwatorium',
      x: 19,
      y: 22,
      direction: 2,
      torso: 'torso_przeszywanica',
      dialogueId: 'tomasz'
    }),
    makeChapter3Actor({
      id: 'npc_zbieracz_odlamkow',
      seed: 3104,
      name: 'Zbieracz Odłamków (Kupiec)',
      title: 'Handel i zlecenia',
      x: 27,
      y: 25,
      direction: 5,
      torso: 'torso_przeszywanica',
      dialogueId: 'dostawa_odlamki_dla_zbieracza'
    })
  ];

  const map: IsometricWorldMap = {
    id: 'slavic_village' as MapId,
    name: 'Obserwatorium na Szklanym Wzgórzu',
    subtitle: 'Akt III: Gwiazdy — Siedziba Hieronima i Brygidy',
    width,
    height,
    maxElevation: 2,
    tiles,
    props,
    lights: [
      { id: 'obs_l_fire', x: 21, y: 21, z: 0.6, color: { r: 255, g: 170, b: 68 }, radius: 6, intensity: 1.1, flickerSpeed: 3.5, enabled: true },
      { id: 'obs_l_crys1', x: 18, y: 11, z: 1.0, color: { r: 110, g: 203, b: 255 }, radius: 5, intensity: 0.9, flickerSpeed: 0, enabled: true },
      { id: 'obs_l_crys2', x: 24, y: 11, z: 1.0, color: { r: 110, g: 203, b: 255 }, radius: 5, intensity: 0.9, flickerSpeed: 0, enabled: true }
    ]
  };

  applyWorldDressing(map, {
    seed: 3001,
    spawnX: 21,
    spawnY: 28,
    actors,
    reservedPoints: [
      { x: 21, y: 28, radius: 4 },
      { x: 21, y: 18, radius: 7 },
      { x: 21, y: 11, radius: 5 }
    ],
    cliffSides: ['N'],
    forestSides: ['W', 'E'],
    beltDepth: 3
  });

  return {
    id: 'obserwatorium',
    map,
    spawnX: 21,
    spawnY: 28,
    actors,
    ambientLightIntensity: 0.78,
    fogOfWarEnabled: false,
    introLog: '🔭 Obserwatorium na Szklanym Wzgórzu — na horyzoncie połyskują pola szkła i ruiny z nieba.'
  };
}

/**
 * Helper to build spacious Act III satellite & side-quest maps (30×26 to 38×32)
 * with rich biome dressing, glass anomalies, crows, loot chests, and optional enemies.
 */
function buildChapter3WildsScene(opts: {
  id: string;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  seed: number;
  primaryTerrain: TileTerrainType;
  secondaryTerrain: TileTerrainType;
  spawnX: number;
  spawnY: number;
  props: WorldPropEntity[];
  actors: ActorEntity[];
  cliffSides?: ReadonlyArray<'N' | 'S' | 'E' | 'W'>;
  forestSides?: ReadonlyArray<'N' | 'S' | 'E' | 'W'>;
  deadForest?: boolean;
  ruinsScatter?: boolean;
  ambientLightIntensity?: number;
  locationType?: 'town' | 'dungeon';
  fogOfWarEnabled?: boolean;
  introLog: string;
}): CustomSceneConfig {
  const { width, height, seed, primaryTerrain, secondaryTerrain } = opts;
  const tiles = buildGrid(width, height, (x, y) => {
    const isBorder = x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2;
    const roadCenter = Math.round(height / 2 + Math.sin(x * 0.18 + seed) * 2.2);
    const onRoad = Math.abs(y - roadCenter) <= 2;
    const patch = organicPatchNoise(x, y, seed);
    let terrain: TileTerrainType = onRoad
      ? 'dirt_path'
      : patch > 0.05
        ? primaryTerrain
        : secondaryTerrain;
    let z = onRoad ? 0 : patch > 0.55 ? 1 : 0;
    if (isBorder) {
      terrain = secondaryTerrain;
      z = 1;
    }
    return { z, terrain, walkable: !isBorder };
  });

  const map: IsometricWorldMap = {
    id: 'forest_clearing' as MapId,
    name: opts.name,
    subtitle: opts.subtitle,
    locationType: opts.locationType ?? (opts.actors.some((a) => a.combat?.isHostile) ? 'dungeon' : 'town'),
    width,
    height,
    maxElevation: 2,
    tiles,
    props: [
      makeProp(`${opts.id}_exit_sign`, 'Drogowskaz (Powrót na Mapę Świata)', 'travel_signpost', opts.spawnX - 2, opts.spawnY + 1, 0, {
        heightZ: 2,
        interactive: true
      }),
      ...opts.props
    ],
    lights: [
      { id: `${opts.id}_l1`, x: Math.round(width * 0.55), y: Math.round(height * 0.45), z: 1, color: { r: 112, g: 208, b: 255 }, radius: 7, intensity: 0.85, flickerSpeed: 0, enabled: true }
    ]
  };

  applyWorldDressing(map, {
    seed,
    spawnX: opts.spawnX,
    spawnY: opts.spawnY,
    actors: opts.actors,
    reservedPoints: [
      { x: opts.spawnX, y: opts.spawnY, radius: 4 },
      { x: Math.round(width * 0.55), y: Math.round(height * 0.5), radius: 6 }
    ],
    cliffSides: opts.cliffSides,
    forestSides: opts.forestSides,
    deadForest: opts.deadForest,
    ruinsScatter: opts.ruinsScatter,
    beltDepth: 2
  });

  return {
    id: opts.id,
    map,
    spawnX: opts.spawnX,
    spawnY: opts.spawnY,
    actors: opts.actors,
    ambientLightIntensity: opts.ambientLightIntensity ?? 0.74,
    fogOfWarEnabled: opts.fogOfWarEnabled ?? false,
    introLog: opts.introLog
  };
}

export function createPoleSzklaScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = opts?.cleared
    ? []
    : [
        makeChapter3Actor({
          id: 'enemy_straz_szklanna_1',
          seed: 3201,
          name: 'Strażnik szklany',
          title: 'Pole Szkła',
          x: 21,
          y: 12,
          hostile: true,
          hp: 36,
          xpReward: 65,
          mainHand: 'weapon_iron_longsword'
        }),
        makeChapter3Actor({
          id: 'enemy_straz_szklanna_2',
          seed: 3202,
          name: 'Strażnik szklany',
          title: 'Pole Szkła',
          x: 25,
          y: 16,
          hostile: true,
          hp: 36,
          xpReward: 65,
          mainHand: 'weapon_iron_longsword',
          patrolPoints: [
            { x: 25, y: 16 },
            { x: 25, y: 12 },
            { x: 21, y: 16 },
            { x: 25, y: 19 }
          ]
        })
      ];

  return buildChapter3WildsScene({
    id: 'pole_szkla',
    name: 'Pole Szkła',
    subtitle: 'Akt III — Szklista pustka i szept odłamków',
    width: 36,
    height: 30,
    seed: 3011,
    primaryTerrain: 'mossy_cobble',
    secondaryTerrain: 'forest_soil',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('ps_crys_1', 'Śpiewająca iglica szkła (Zbadaj)', 'arcane_crystal', 18, 12, 0, { heightZ: 2, interactive: true }),
      makeProp('ps_crys_2', 'Kryształ rezonansu (Aktywuj)', 'arcane_crystal', 24, 14, 0, { heightZ: 2, variant: 1, interactive: true }),
      makeProp('ps_crys_3', 'Odłamek szkła', 'arcane_crystal', 16, 19, 0, { heightZ: 2 }),
      makeProp('ps_pillar', 'Pęknięty filar', 'pillar', 20, 18, 0, { heightZ: 2 }),
      makeProp('ps_loot', 'Skrytka wśród szkła', 'chest', 28, 13, 0, { interactive: true }),
      makeProp('ps_crow', 'Kruk na filarze', 'perched_crow', 20, 17, 0, { blocksMovement: false }),
      makeProp('ps_camp', 'Ognisko zbieraczy (Obóz i Warzenie)', 'campfire', 12, 12, 0, { blocksMovement: false, interactive: true })
    ],
    actors: [
      ...actors,
      makeChapter3Actor({
        id: 'npc_zbieracz_szkla',
        seed: 3119,
        name: 'Zbieracz Odłamków',
        title: 'Szkło pamięta dawne głosy',
        x: 13,
        y: 14,
        direction: 2,
        torso: 'torso_przeszywanica',
        dialogueId: 'szklo_pamieta'
      })
    ],
    cliffSides: ['N', 'E'],
    forestSides: ['W', 'S'],
    deadForest: true,
    ruinsScatter: true,
    introLog: '✨ Pole Szkła — pod butami chrzęszczą stopione odłamki, a powietrze drży od rezonansu.'
  });
}

export function createKraterGwiazdyScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = opts?.cleared
    ? []
    : [
        makeChapter3Actor({
          id: 'enemy_kustosz_krater_1',
          seed: 3211,
          name: 'Kustosz Kabli',
          title: 'Krater Spadłej Gwiazdy',
          x: 20,
          y: 14,
          hostile: true,
          hp: 42,
          xpReward: 75,
          mainHand: 'weapon_iron_longsword'
        }),
        makeChapter3Actor({
          id: 'enemy_szeptacz_krater_2',
          seed: 3212,
          name: 'Szeptacz',
          title: 'Krater Spadłej Gwiazdy',
          x: 24,
          y: 18,
          hostile: true,
          hp: 34,
          xpReward: 70
        })
      ];

  return buildChapter3WildsScene({
    id: 'krater_gwiazdy',
    name: 'Krater Spadłej Gwiazdy',
    subtitle: 'Akt III — Miejsce uderzenia i gwiezdny metal',
    width: 36,
    height: 32,
    seed: 3012,
    primaryTerrain: 'dungeon_stone',
    secondaryTerrain: 'arcane_inlay',
    spawnX: 8,
    spawnY: 16,
    props: [
      makeProp('kg_rdzen', 'Gwiezdny Rdzeń w Kraterze (Zbadaj)', 'runic_altar', 21, 16, 0, {
        sizeX: 2,
        sizeY: 1,
        heightZ: 2,
        interactive: true
      }),
      makeProp('kg_crys_1', 'Rozżarzony kryształ (Rezonans)', 'arcane_crystal', 17, 13, 0, { heightZ: 2, interactive: true }),
      makeProp('kg_crys_2', 'Rozżarzony kryształ', 'arcane_crystal', 26, 14, 0, { heightZ: 2, variant: 1 }),
      makeProp('kg_crys_3', 'Rozżarzony kryształ', 'arcane_crystal', 22, 21, 0, { heightZ: 2 }),
      makeProp('kg_camp', 'Ognisko badaczy krateru (Obóz)', 'campfire', 11, 18, 0, { blocksMovement: false, interactive: true }),
      makeProp('kg_rock_1', 'Skała krateru', 'rock_cliff', 14, 19, 0, { heightZ: 2 }),
      makeProp('kg_chest', 'Wydobyta skrzynia z rudą', 'chest', 27, 19, 0, { interactive: true }),
      makeProp('kg_crow', 'Kruk nad kraterem', 'perched_crow', 14, 18, 0, { blocksMovement: false })
    ],
    actors: [
      ...actors,
      makeChapter3Actor({
        id: 'npc_sluchacz_krateru',
        seed: 3129,
        name: 'Badacz Krateru',
        title: 'Szept ze szkła',
        x: 12,
        y: 15,
        direction: 2,
        torso: 'torso_przeszywanica',
        dialogueId: 'moral_szept_ze_szkla'
      })
    ],
    cliffSides: ['N', 'S', 'E'],
    ruinsScatter: true,
    ambientLightIntensity: 0.68,
    introLog: '☄️ Krater Spadłej Gwiazdy — czarne szkło i chłodna poświata wskazują żyłę gwiezdnego metalu.'
  });
}

export function createMenhiryScene(): CustomSceneConfig {
  const actors: ActorEntity[] = [
    makeChapter3Actor({
      id: 'npc_pustelnik_menhiry',
      seed: 3120,
      name: 'Pustelnik z Kręgu',
      title: 'Strażnik starych znaków',
      x: 18,
      y: 16,
      direction: 4,
      torso: 'torso_przeszywanica',
      cloak: 'cloak_forest',
      dialogueId: 'dostawa_zwoj_dla_pustelnika'
    }),
    makeChapter3Actor({
      id: 'npc_stara_kamieniarka',
      seed: 3121,
      name: 'Stara Kamieniarka',
      title: 'Znawczyni starych run',
      x: 23,
      y: 15,
      direction: 5,
      torso: 'torso_przeszywanica',
      dialogueId: 'stara_kamieniarka'
    })
  ];

  return buildChapter3WildsScene({
    id: 'menhiry',
    name: 'Krąg Menhirów',
    subtitle: 'Akt III — Kamienie na wzgórzu sprzed czasów Cesarstwa',
    width: 36,
    height: 30,
    seed: 3013,
    primaryTerrain: 'forest_grass',
    secondaryTerrain: 'mossy_cobble',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('men_altar', 'Główny Menhir (Odczytaj znaki)', 'runic_altar', 20, 14, 0, {
        sizeX: 2,
        sizeY: 1,
        heightZ: 2,
        interactive: true
      }),
      makeProp('men_p1', 'Menhir', 'pillar', 16, 11, 0, { heightZ: 3 }),
      makeProp('men_p2', 'Menhir', 'pillar', 25, 11, 0, { heightZ: 3 }),
      makeProp('men_p3', 'Menhir', 'pillar', 16, 19, 0, { heightZ: 3 }),
      makeProp('men_p4', 'Menhir', 'pillar', 25, 19, 0, { heightZ: 3 }),
      makeProp('men_shrine', 'Kapliczka Przodków', 'slavic_shrine', 20, 9, 0, { heightZ: 2, interactive: true }),
      makeProp('men_camp', 'Ognisko pustelnika (Obóz i Warzenie)', 'campfire', 15, 16, 0, { blocksMovement: false, interactive: true }),
      makeProp('men_tent', 'Szałas pustelnika', 'ranger_tent', 12, 11, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('men_crow', 'Kruk na menhirze', 'perched_crow', 16, 10, 0, { blocksMovement: false }),
      makeProp('men_flowers', 'Polne kwiaty i zioła (Zbierz)', 'wildflower_patch', 23, 17, 0, { blocksMovement: false, interactive: true }),
      makeProp('skrytka_menhiry', 'Runiczna nisza pod centralnym menhirem (Sekretna skrytka)', 'chest', 21, 11, 0, { interactive: true })
    ],
    actors,
    forestSides: ['N', 'S', 'E', 'W'],
    introLog: '🪨 Krąg Menhirów — wiatr gwiżdże między wysokimi kamieniami, jakby ktoś szeptał stare imiona.'
  });
}

export function createWrakMaszynyScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = opts?.cleared
    ? []
    : [
        makeChapter3Actor({
          id: 'enemy_straznik_progu_1',
          seed: 3221,
          name: 'Strażnik Progu',
          title: 'Wrak Maszyny',
          x: 21,
          y: 13,
          hostile: true,
          hp: 40,
          xpReward: 75,
          mainHand: 'weapon_iron_longsword'
        }),
        makeChapter3Actor({
          id: 'enemy_straznik_progu_2',
          seed: 3222,
          name: 'Strażnik Progu',
          title: 'Wrak Maszyny',
          x: 25,
          y: 17,
          hostile: true,
          hp: 38,
          xpReward: 70,
          mainHand: 'weapon_iron_longsword'
        })
      ];

  return buildChapter3WildsScene({
    id: 'wrak_maszyny',
    name: 'Wrak Maszyny',
    subtitle: 'Akt III — Obca konstrukcja wrośnięta w wzgórze',
    width: 36,
    height: 30,
    seed: 3014,
    primaryTerrain: 'dungeon_stone',
    secondaryTerrain: 'forest_soil',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('wrak_panel', 'Panel Sterowniczy Wraku (Zbadaj)', 'runic_altar', 22, 15, 0, {
        sizeX: 2,
        sizeY: 1,
        heightZ: 2,
        interactive: true
      }),
      makeProp('wrak_rib_1', 'Żebro kadłuba', 'dungeon_support', 18, 11, 0, { heightZ: 2 }),
      makeProp('wrak_rib_2', 'Żebro kadłuba', 'dungeon_support', 26, 11, 0, { heightZ: 2 }),
      makeProp('wrak_crys', 'Rdzeń zasilający (Rezonans)', 'arcane_crystal', 24, 13, 0, { heightZ: 2, interactive: true }),
      makeProp('wrak_chest', 'Zasobnik z wraku', 'chest', 27, 18, 0, { interactive: true }),
      makeProp('skrytka_wrak_maszyny', 'Zapieczętowany luk pomiarowy wraku (Sekretna skrytka)', 'chest', 26, 9, 0, { interactive: true }),
      makeProp('oil_barrel_wrak_1', 'Beczka z olejem (Łatwopalna)', 'dungeon_barrel', 17, 16, 0, { variant: 1, interactive: false })
    ],
    actors: [
      ...actors,
      makeChapter3Actor({
        id: 'npc_zlomiarz_wrak',
        seed: 3125,
        name: 'Złomiarz spod Wraku',
        title: 'Zbieracz drutów i stali',
        x: 12,
        y: 13,
        direction: 2,
        torso: 'torso_przeszywanica',
        dialogueId: 'zlomiarz_wrak'
      })
    ],
    cliffSides: ['N', 'E'],
    forestSides: ['W', 'S'],
    ruinsScatter: true,
    introLog: '⚙️ Wrak Maszyny — pod mchem i ziemią widać nienaturalnie gładkie płyty obcego pochodzenia.'
  });
}

export function createZapadliskoCiszyScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = [
    makeChapter3Actor({
      id: 'npc_zaginiony_zwiadowca',
      seed: 3130,
      name: 'Zaginiony Zwiadowca',
      title: 'Ocalały na brzegu zapadliska',
      x: 14,
      y: 14,
      direction: 2,
      torso: 'torso_warden_brigandine',
      dialogueId: 'zaginiony_zwiadowca'
    }),
    ...(opts?.cleared
      ? []
      : [
          makeChapter3Actor({
            id: 'enemy_szeptacz_zap_1',
            seed: 3231,
            name: 'Szeptacz',
            title: 'Zapadlisko Ciszy',
            x: 23,
            y: 13,
            hostile: true,
            hp: 36,
            xpReward: 70,
            patrolPoints: [
              { x: 23, y: 13 },
              { x: 20, y: 13 },
              { x: 20, y: 17 },
              { x: 23, y: 17 }
            ]
          }),
          makeChapter3Actor({
            id: 'enemy_szeptacz_zap_2',
            seed: 3232,
            name: 'Szeptacz',
            title: 'Zapadlisko Ciszy',
            x: 25,
            y: 18,
            hostile: true,
            hp: 36,
            xpReward: 70
          })
        ])
  ];

  return buildChapter3WildsScene({
    id: 'zapadlisko_ciszy',
    name: 'Zapadlisko Ciszy',
    subtitle: 'Akt III — Mgła, w której milkną ptaki',
    width: 34,
    height: 30,
    seed: 3015,
    primaryTerrain: 'forest_soil',
    secondaryTerrain: 'mossy_cobble',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('zap_dead_1', 'Martwy dąb', 'dead_tree', 18, 10, 0, { heightZ: 3, blocksSight: true }),
      makeProp('zap_dead_2', 'Martwy dąb', 'dead_tree', 24, 21, 0, { heightZ: 3, variant: 1, blocksSight: true }),
      makeProp('zap_crys', 'Cichy odłamek (Rezonans)', 'arcane_crystal', 21, 15, 0, { heightZ: 2, interactive: true }),
      makeProp('zap_loot', 'Porzucony ekwipunek zwiadowcy', 'ground_loot', 26, 15, 0, {
        blocksMovement: false,
        interactive: true
      }),
      makeProp('zap_szkielet', 'Szkielet Zwiadowcy (Zbadaj)', 'ground_loot', 18, 17, 0, {
        blocksMovement: false,
        interactive: true
      }),
      makeProp('zap_camp', 'Ognisko na brzegu mgły (Obóz)', 'campfire', 12, 18, 0, {
        blocksMovement: false,
        interactive: true
      }),
      makeProp('zap_log', 'Zwalony pień', 'fallen_log', 16, 19, 0, { sizeY: 2 })
    ],
    actors: [
      ...actors,
      makeChapter3Actor({
        id: 'npc_niemowa_zapadlisko',
        seed: 3131,
        name: 'Niemowa z Zapadliska',
        title: 'Człowiek, który nie mówi',
        x: 15,
        y: 11,
        direction: 4,
        torso: 'torso_przeszywanica',
        cloak: 'cloak_forest',
        dialogueId: 'niemowa_zapadlisko'
      })
    ],
    forestSides: ['N', 'S', 'E', 'W'],
    deadForest: true,
    ambientLightIntensity: 0.64,
    introLog: '🌫️ Zapadlisko Ciszy — nagle cichnie wiatr, a w gęstej mgle majaczą nieruchome sylwetki.'
  });
}

export function createOstatniaStraznicaScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = [
    makeChapter3Actor({
      id: 'npc_stary_zolnierz',
      seed: 3140,
      name: 'Stary Żołnierz',
      title: 'Dowódca Ostatniej Strażnicy',
      x: 20,
      y: 15,
      direction: 4,
      torso: 'torso_warden_brigandine',
      cloak: 'cloak_forest',
      mainHand: 'weapon_iron_longsword',
      dialogueId: 'stary_zolnierz'
    }),
    makeChapter3Actor({
      id: 'npc_wartownik_straznica',
      seed: 3141,
      name: 'Wartownik na Murze',
      title: 'Strażnik Ostatniej Strażnicy',
      x: 16,
      y: 16,
      direction: 2,
      torso: 'torso_warden_brigandine',
      dialogueId: 'wartownik_straznica'
    }),
    ...(opts?.cleared
      ? []
      : [
          makeChapter3Actor({
            id: 'enemy_maruder_os_1',
            seed: 3241,
            name: 'Maruder ze Wzgórz',
            title: 'Napastnik pod Strażnicą',
            x: 29,
            y: 14,
            hostile: true,
            hp: 40,
            xpReward: 75,
            mainHand: 'weapon_iron_longsword'
          }),
          makeChapter3Actor({
            id: 'enemy_maruder_os_2',
            seed: 3242,
            name: 'Maruder ze Wzgórz',
            title: 'Napastnik pod Strażnicą',
            x: 31,
            y: 18,
            hostile: true,
            hp: 38,
            xpReward: 75,
            mainHand: 'weapon_iron_longsword'
          })
        ])
  ];

  return buildChapter3WildsScene({
    id: 'ostatnia_strazica',
    name: 'Ostatnia Strażnica',
    subtitle: 'Akt III — Samotna wieża na górskiej grani',
    width: 38,
    height: 32,
    seed: 3016,
    primaryTerrain: 'mossy_cobble',
    secondaryTerrain: 'forest_grass',
    spawnX: 8,
    spawnY: 16,
    props: [
      makeProp('os_baszta', 'Wieża Ostatniej Strażnicy', 'watchtower', 21, 10, 0, {
        sizeX: 2,
        sizeY: 1,
        heightZ: 3,
        blocksSight: true
      }),
      makeProp('os_chata', 'Kwatera wartowników', 'slavic_cottage', 14, 11, 0, {
        sizeX: 3,
        sizeY: 2,
        heightZ: 3,
        variant: 2,
        blocksSight: true
      }),
      makeProp('os_studnia', 'Studnia strażnicy', 'slavic_well', 17, 18, 0, { heightZ: 2 }),
      makeProp('os_ognisko', 'Ognisko wartownicze', 'campfire', 21, 18, 0, {
        blocksMovement: false,
        interactive: true
      }),
      makeProp('os_plot_1', 'Palisada strażnicy', 'wattle_fence', 13, 21, 0),
      makeProp('os_plot_2', 'Palisada strażnicy', 'wattle_fence', 14, 21, 0),
      makeProp('os_plot_3', 'Palisada strażnicy', 'wattle_fence', 15, 21, 0),
      makeProp('os_chest', 'Skrzynia kwatermistrza', 'chest', 26, 15, 0, { interactive: true }),
      makeProp('skrytka_ostatnia_strazica', 'Szczelina w murze Ostatniej Strażnicy (Sekretna skrytka)', 'chest', 23, 9, 0, { interactive: true }),
      makeProp('os_crow', 'Kruk na palisadzie', 'perched_crow', 15, 20, 0, { blocksMovement: false })
    ],
    actors,
    cliffSides: ['N', 'E'],
    forestSides: ['W', 'S'],
    introLog: '🏰 Ostatnia Strażnica — stara wieża wciąż stoi na grani, a z paleniska unosi się cienka smuga dymu.'
  });
}

export function createRozbitaLodzScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = opts?.cleared
    ? []
    : [
        makeChapter3Actor({
          id: 'enemy_lodz_straz_1',
          seed: 3251,
          name: 'Strażnik szklany',
          title: 'Rozbita łódź z nieba',
          x: 21,
          y: 13,
          hostile: true,
          hp: 38,
          xpReward: 75,
          mainHand: 'weapon_iron_longsword'
        }),
        makeChapter3Actor({
          id: 'enemy_lodz_kustosz_2',
          seed: 3252,
          name: 'Kustosz Kabli',
          title: 'Rozbita łódź z nieba',
          x: 25,
          y: 17,
          hostile: true,
          hp: 40,
          xpReward: 75
        })
      ];

  return buildChapter3WildsScene({
    id: 'rozbita_lodz',
    name: 'Rozbita łódź z nieba',
    subtitle: 'Akt III — Rdzawy kadłub pod Szklanymi Wzgórzami',
    width: 36,
    height: 30,
    seed: 3017,
    primaryTerrain: 'forest_soil',
    secondaryTerrain: 'dungeon_stone',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('rl_kadlub', 'Komora rozbitej łodzi', 'sarcophagus', 22, 14, 0, {
        sizeX: 1,
        sizeY: 2,
        heightZ: 2,
        interactive: true
      }),
      makeProp('rl_crys_1', 'Uszkodzony rdzeń (Rezonans)', 'arcane_crystal', 20, 12, 0, { heightZ: 2, interactive: true }),
      makeProp('rl_crys_2', 'Uszkodzony rdzeń', 'arcane_crystal', 24, 17, 0, { heightZ: 2, variant: 1 }),
      makeProp('rl_szkielet', 'Metalowy Szkielet przy Kadłubie (Zbadaj)', 'ground_loot', 17, 13, 0, { blocksMovement: false, interactive: true }),
      makeProp('rl_chest', 'Ocalała skrzynia ładunkowa', 'chest', 27, 14, 0, { interactive: true }),
      makeProp('skrytka_rozbita_lodz', 'Ukryta komora w poszyciu łodzi (Sekretna skrytka)', 'chest', 15, 20, 0, { interactive: true }),
      makeProp('rl_crow', 'Kruk na kadłubie', 'perched_crow', 22, 13, 0, { blocksMovement: false })
    ],
    actors: [
      ...actors,
      makeChapter3Actor({
        id: 'npc_astronom_gwidon',
        seed: 3145,
        name: 'Astronom Gwidon',
        title: 'Badacz upadłej łodzi',
        x: 12,
        y: 12,
        direction: 2,
        torso: 'torso_przeszywanica',
        dialogueId: 'astronom_gwidon'
      })
    ],
    cliffSides: ['N', 'S'],
    ruinsScatter: true,
    introLog: '🛸 Rozbita łódź z nieba — wygięty metal i stopiona ziemia znaczą miejsce pradawnego upadku.'
  });
}

export function createRuinyStacjiScene(opts?: { bossDefeated?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = opts?.bossDefeated
    ? []
    : [
        makeChapter3Actor({
          id: 'boss_pelnomocnik_rdzenia',
          seed: 3300,
          name: 'Pełnomocnik Rdzenia',
          title: 'Boss Aktu III — Strażnik Stacji',
          x: 24,
          y: 15,
          hostile: true,
          difficulty: 'very_hard',
          hp: 92,
          ap: 8,
          xpReward: 220,
          mainHand: 'weapon_sunblade_longsword',
          cloak: 'cloak_forest',
          dialogueId: 'pelnomocnik'
        }),
        makeChapter3Actor({
          id: 'enemy_stacja_straz_1',
          seed: 3301,
          name: 'Strażnik Progu',
          title: 'Obstawa Rdzenia',
          x: 21,
          y: 12,
          hostile: true,
          hp: 38,
          xpReward: 70
        }),
        makeChapter3Actor({
          id: 'enemy_stacja_straz_2',
          seed: 3302,
          name: 'Kustosz Kabli',
          title: 'Obstawa Rdzenia',
          x: 21,
          y: 18,
          hostile: true,
          hp: 38,
          xpReward: 70
        })
      ];

  return buildChapter3WildsScene({
    id: 'ruiny_stacji',
    name: 'Ruiny stacji',
    subtitle: 'Akt III — Finał Szklanego Wzgórza (Pełnomocnik Rdzenia)',
    width: 38,
    height: 32,
    seed: 3018,
    primaryTerrain: 'sanctum_marble',
    secondaryTerrain: 'arcane_inlay',
    spawnX: 8,
    spawnY: 16,
    props: [
      makeProp('rs_rdzen', 'Główny Rdzeń Stacji', 'runic_altar', 27, 15, 0, {
        sizeX: 2,
        sizeY: 1,
        heightZ: 2,
        interactive: true
      }),
      makeProp('rs_p1', 'Kolumna stacji', 'pillar', 18, 10, 0, { heightZ: 3 }),
      makeProp('rs_p2', 'Kolumna stacji', 'pillar', 28, 10, 0, { heightZ: 3 }),
      makeProp('rs_p3', 'Kolumna stacji', 'pillar', 18, 21, 0, { heightZ: 3 }),
      makeProp('rs_p4', 'Kolumna stacji', 'pillar', 28, 21, 0, { heightZ: 3 }),
      makeProp('rs_crys_1', 'Kryształ rezonansu (Aktywuj)', 'arcane_crystal', 22, 10, 0, { heightZ: 2, interactive: true }),
      makeProp('rs_crys_2', 'Kryształ rezonansu (Aktywuj)', 'arcane_crystal', 22, 21, 0, { heightZ: 2, variant: 1, interactive: true }),
      makeProp('oil_barrel_ruiny_stacji_1', 'Stary zbiornik z olejem (Łatwopalny)', 'dungeon_barrel', 19, 15, 0, {
        variant: 1,
        interactive: false
      }),
      makeProp('rs_chest', 'Relikwiarz Stacji', 'chest', 30, 15, 0, { interactive: true })
    ],
    actors: [
      ...actors,
      makeChapter3Actor({
        id: 'npc_kustosz_jaromir',
        seed: 3150,
        name: 'Kustosz Jaromir',
        title: 'Kronikarz Ruin Stacji',
        x: 12,
        y: 15,
        direction: 2,
        torso: 'torso_przeszywanica',
        cloak: 'cloak_forest',
        dialogueId: 'kustosz_jaromir'
      })
    ],
    cliffSides: ['N', 'S', 'E'],
    ruinsScatter: true,
    ambientLightIntensity: 0.66,
    introLog: '🏛️ Ruiny stacji — zimny kamień i pulsujące linie światła prowadzą wprost przed Pełnomocnika Rdzenia.'
  });
}

/**
 * Side-quest mini-location 1 (30×26): Szczelina Odłamków.
 * Optional combat & loot map awarding XP, Czysty Odłamek Rdzenia, and Rękawice ze Szklanego Splatu (Set piece).
 */
export function createSzczelinaOdlamkowScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = opts?.cleared
    ? []
    : [
        makeChapter3Actor({
          id: 'enemy_szczelina_1',
          seed: 3401,
          name: 'Strażnik szklany',
          title: 'Szczelina Odłamków',
          x: 18,
          y: 11,
          hostile: true,
          hp: 36,
          xpReward: 70
        }),
        makeChapter3Actor({
          id: 'enemy_szczelina_2',
          seed: 3402,
          name: 'Strażnik szklany',
          title: 'Szczelina Odłamków',
          x: 21,
          y: 15,
          hostile: true,
          hp: 36,
          xpReward: 70
        }),
        makeChapter3Actor({
          id: 'enemy_szczelina_3',
          seed: 3403,
          name: 'Szeptacz',
          title: 'Szczelina Odłamków',
          x: 19,
          y: 18,
          hostile: true,
          hp: 32,
          xpReward: 65
        })
      ];

  return buildChapter3WildsScene({
    id: 'szczelina_odlamkow',
    name: 'Szczelina Odłamków',
    subtitle: 'Zlecenie poboczne — Gniazdo szkła i ukryty rynsztunek',
    width: 30,
    height: 26,
    seed: 3021,
    primaryTerrain: 'dungeon_stone',
    secondaryTerrain: 'mossy_cobble',
    spawnX: 7,
    spawnY: 13,
    props: [
      makeProp('szo_crys_1', 'Klaster odłamków (Rezonans)', 'arcane_crystal', 16, 10, 0, { heightZ: 2, interactive: true }),
      makeProp('szo_crys_2', 'Klaster odłamków', 'arcane_crystal', 22, 16, 0, { heightZ: 2, variant: 1 }),
      makeProp('szo_zagon', 'Szklany Zagon (Zbadaj)', 'ground_loot', 14, 15, 0, { blocksMovement: false, interactive: true }),
      makeProp('szo_shrine', 'Kapliczka Odłamków (Błogosławieństwo)', 'slavic_shrine', 11, 18, 0, { heightZ: 2, interactive: true }),
      makeProp('szo_chest', 'Skrzynia Zwiadowcy (Set Obserwatora)', 'chest', 23, 12, 0, { interactive: true }),
      makeProp('szo_crow', 'Kruk nad szczeliną', 'perched_crow', 11, 17, 0, { blocksMovement: false }),
      makeProp('oil_barrel_szczelina_1', 'Porzucona beczka oleju (Łatwopalna)', 'dungeon_barrel', 16, 14, 0, { variant: 1, interactive: false })
    ],
    actors,
    cliffSides: ['N', 'S', 'E'],
    forestSides: ['W'],
    deadForest: true,
    introLog: '💎 Szczelina Odłamków — w głębi rozpadliny połyskuje skrzynia, której strzegą szklane istoty.'
  });
}

/**
 * Side-quest mini-location 2 (30×26): Krypta Astrolabium.
 * Optional combat & loot map awarding XP, Stara Soczewka Astrolabium, and Hełm Bractwa Astrolabium (Set piece).
 */
export function createKryptaAstrolabiumScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = opts?.cleared
    ? []
    : [
        makeChapter3Actor({
          id: 'boss_kustosz_krypty',
          seed: 3411,
          name: 'Starszy Kustosz Astrolabium',
          title: 'Mini-Boss — Strażnik Krypty',
          x: 19,
          y: 11,
          hostile: true,
          difficulty: 'very_hard',
          hp: 76,
          ap: 8,
          xpReward: 165
        }),
        makeChapter3Actor({
          id: 'enemy_krypta_2',
          seed: 3412,
          name: 'Strażnik Progu',
          title: 'Krypta Astrolabium',
          x: 21,
          y: 16,
          hostile: true,
          hp: 40,
          xpReward: 75,
          patrolPoints: [
            { x: 21, y: 16 },
            { x: 17, y: 16 },
            { x: 17, y: 11 },
            { x: 21, y: 11 }
          ]
        })
      ];

  return buildChapter3WildsScene({
    id: 'krypta_astrolabium',
    name: 'Krypta Astrolabium',
    subtitle: 'Zlecenie poboczne — Dawna komora Bractwa Gwiazd',
    width: 30,
    height: 26,
    seed: 3022,
    primaryTerrain: 'sanctum_marble',
    secondaryTerrain: 'dungeon_stone',
    spawnX: 7,
    spawnY: 13,
    props: [
      makeProp('ka_sarc', 'Sarkofag Mistrza Astrolabium (Zbadaj)', 'sarcophagus', 20, 12, 0, {
        sizeX: 1,
        sizeY: 2,
        heightZ: 2,
        interactive: true
      }),
      makeProp('ka_p1', 'Kolumna krypty', 'pillar', 15, 9, 0, { heightZ: 3 }),
      makeProp('ka_p2', 'Kolumna krypty', 'pillar', 23, 9, 0, { heightZ: 3 }),
      makeProp('ka_p3', 'Kolumna krypty', 'pillar', 15, 17, 0, { heightZ: 3 }),
      makeProp('ka_p4', 'Kolumna krypty', 'pillar', 23, 17, 0, { heightZ: 3 }),
      makeProp('ka_chest', 'Relikwiarz Astrolabium (Set Obserwatora)', 'chest', 24, 13, 0, { interactive: true }),
      makeProp('ka_crys', 'Kryształ Astrolabium (Rezonans)', 'arcane_crystal', 18, 16, 0, { heightZ: 2, interactive: true })
    ],
    actors,
    cliffSides: ['N', 'S', 'E', 'W'],
    ruinsScatter: true,
    ambientLightIntensity: 0.62,
    fogOfWarEnabled: true,
    introLog: '🧭 Krypta Astrolabium — pod marmurową posadzką drzemie zapomniany rynsztunek dawnych badaczy.'
  });
}
