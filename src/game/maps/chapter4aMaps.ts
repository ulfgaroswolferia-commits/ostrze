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

function makeFrontActor(opts: {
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
    const hp = opts.hp ?? 40;
    const ap = opts.ap ?? 7;
    actor.combat = {
      hp,
      maxHp: hp,
      ap,
      maxAp: ap,
      proficiencies: createDefaultProficiencies(),
      isHostile: true,
      isAlive: true,
      xpReward: opts.xpReward ?? 70,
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
 * Akt IVa — Hub (42×36): Obóz na Wroniej Górze.
 * Spacious fortified war camp with command tent, field hospital (Dobromiła), canteen,
 * field smithy, Slavic well, watchtower, barricades, perched crows, and side-quest board.
 */
export function createObozWroniaScene(): CustomSceneConfig {
  const width = 42;
  const height = 36;
  const tiles = buildGrid(width, height, (x, y) => {
    const isBorder = x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2;
    const inCamp = x >= 10 && x <= 32 && y >= 9 && y <= 27;
    const onRoad =
      (Math.abs(x - 21) <= 2 && y >= 10 && y <= height - 3) ||
      (Math.abs(y - 18) <= 2 && x >= 9 && x <= 33);
    const patch = organicPatchNoise(x, y, 4101);
    let terrain: TileTerrainType = 'forest_soil';
    if (onRoad) terrain = 'dirt_path';
    else if (inCamp && patch > 0.1) terrain = 'mossy_cobble';
    else if (!inCamp && patch > 0) terrain = 'forest_grass';
    const z = isBorder ? 1 : 0;
    return { z, terrain, walkable: !isBorder };
  });

  const props: WorldPropEntity[] = [
    makeProp('wr_baszta', 'Wieża Obserwacyjna Obozu', 'watchtower', 20, 7, 0, {
      sizeX: 2,
      sizeY: 1,
      heightZ: 3,
      blocksSight: true
    }),
    makeProp('wr_namiot_kapitana', 'Namiot Sztabowy Kapitana', 'ranger_tent', 17, 11, 0, {
      sizeX: 2,
      sizeY: 1,
      heightZ: 2,
      blocksSight: true
    }),
    makeProp('wr_szpital', 'Szpital Polowy Dobromiły', 'slavic_cottage', 9, 13, 0, {
      sizeX: 3,
      sizeY: 2,
      heightZ: 3,
      variant: 2,
      blocksSight: true,
      interactive: true
    }),
    makeProp('wr_kantyna', 'Kantyna Obozowa (Sklep i Zapasy)', 'slavic_cottage', 29, 13, 0, {
      sizeX: 3,
      sizeY: 2,
      heightZ: 3,
      variant: 12,
      blocksSight: true,
      interactive: true
    }),
    makeProp('wr_kuznia_polowa', 'Kuźnia Polowa (Sklep i Ulepszenia)', 'market_stall', 28, 22, 0, {
      sizeX: 2,
      sizeY: 1,
      heightZ: 2,
      interactive: true
    }),
    makeProp('wr_studnia', 'Studnia Obozowa', 'slavic_well', 16, 20, 0, { heightZ: 2 }),
    makeProp('wr_ognisko', 'Wielkie Ognisko Obozowe', 'campfire', 21, 20, 0, {
      blocksMovement: false,
      interactive: true
    }),
    makeProp('wr_drogowskaz', 'Drogowskaz Frontu (Mapa Świata)', 'travel_signpost', 21, 30, 0, {
      heightZ: 2,
      interactive: true
    }),
    makeProp('wr_tablica_zlecen', 'Tablica Rozkazów i Zleceń Pobocznych', 'travel_signpost', 16, 25, 0, {
      heightZ: 2,
      variant: 1,
      interactive: true
    }),
    makeProp('wr_skrzynia_set', 'Skrzynia Kwatermistrza (Set Frontu)', 'chest', 11, 22, 0, {
      interactive: true
    }),
    makeProp('wr_beczka_proch_1', 'Beczki prochu', 'dungeon_barrel', 25, 16, 0, { variant: 1 }),
    makeProp('wr_beczka_proch_2', 'Skrzynie amunicyjne', 'dungeon_crate', 26, 16, 0),
    makeProp('wr_barykada_1', 'Zasieki obozowe', 'wattle_fence', 13, 27, 0),
    makeProp('wr_barykada_2', 'Zasieki obozowe', 'wattle_fence', 14, 27, 0),
    makeProp('wr_barykada_3', 'Zasieki obozowe', 'wattle_fence', 27, 27, 0),
    makeProp('wr_barykada_4', 'Zasieki obozowe', 'wattle_fence', 28, 27, 0),
    makeProp('wr_sztandar', 'Sztandar obozu', 'school_banner', 22, 11, 0, { heightZ: 2 }),
    makeProp('wr_kruk_1', 'Kruk na zasiekach', 'perched_crow', 14, 26, 0, { blocksMovement: false }),
    makeProp('wr_kruk_2', 'Kruk przy studni', 'perched_crow', 17, 20, 0, { blocksMovement: false }),
    makeProp('wr_kwiaty', 'Zioła polowe (Zbierz)', 'wildflower_patch', 10, 26, 0, { blocksMovement: false, interactive: true })
  ];

  const actors: ActorEntity[] = [
    makeFrontActor({
      id: 'npc_kapitan_front',
      seed: 4111,
      name: 'Kapitan Garnizonu',
      title: 'Dowódca Obozu na Wroniej Górze',
      x: 19,
      y: 13,
      direction: 4,
      torso: 'torso_warden_brigandine',
      cloak: 'cloak_forest',
      mainHand: 'weapon_iron_longsword',
      dialogueId: 'kapitan'
    }),
    makeFrontActor({
      id: 'npc_medyczka_dobromila',
      seed: 4112,
      name: 'Medyczka Dobromiła',
      title: 'Szpital Polowy',
      x: 12,
      y: 16,
      direction: 2,
      torso: 'torso_przeszywanica',
      dialogueId: 'medyczka'
    }),
    makeFrontActor({
      id: 'npc_kantyna_gospodarz',
      seed: 4113,
      name: 'Gospodarz Kantyny',
      title: 'Kantyna i wieści z frontu',
      x: 29,
      y: 16,
      direction: 5,
      torso: 'torso_przeszywanica',
      dialogueId: 'kantyna'
    }),
    makeFrontActor({
      id: 'npc_kowal_polowy',
      seed: 4114,
      name: 'Kowal Polowy',
      title: 'Ulepszenia rynsztunku',
      x: 28,
      y: 23,
      direction: 5,
      torso: 'torso_warden_brigandine',
      dialogueId: 'ulepszenia_polowa'
    }),
    makeFrontActor({
      id: 'npc_wartownik_butow',
      seed: 4118,
      name: 'Wartownik Posterunku',
      title: 'Zniszczone buty frontowe',
      x: 15,
      y: 25,
      direction: 2,
      torso: 'torso_przeszywanica',
      dialogueId: 'dostawa_buty_dla_wartownika'
    }),
    makeFrontActor({
      id: 'npc_furman_front',
      seed: 4119,
      name: 'Furman z Beczkami',
      title: 'Transport zaopatrzenia',
      x: 24,
      y: 25,
      direction: 4,
      torso: 'torso_przeszywanica',
      dialogueId: 'rozstrzygniecie_furman_z_beczkami'
    }),
    makeFrontActor({
      id: 'npc_kantynier_wedrowny',
      seed: 4120,
      name: 'Wędrowny Kantynier',
      title: 'Towary Kantyniera (Handel)',
      x: 13,
      y: 26,
      direction: 4,
      torso: 'torso_przeszywanica',
      dialogueId: 'road_front_kantynier'
    }),
    makeFrontActor({
      id: 'npc_tomasz_front',
      seed: 4121,
      name: 'Tomasz (Wędrowiec)',
      title: 'Sojusznik ze Szklanego Wzgórza',
      x: 28,
      y: 26,
      direction: 4,
      torso: 'torso_przeszywanica',
      cloak: 'cloak_forest',
      dialogueId: 'tomasz_na_froncie'
    }),
    makeFrontActor({
      id: 'npc_stary_zolnierz_front',
      seed: 4122,
      name: 'Stary Żołnierz',
      title: 'Weteran z Ostatniej Strażnicy',
      x: 15,
      y: 18,
      direction: 2,
      torso: 'torso_warden_brigandine',
      cloak: 'cloak_forest',
      dialogueId: 'stary_zolnierz_na_froncie'
    })
  ];

  props.push(makeProp('wr_manekin', 'Manekin ćwiczebny garnizonu', 'training_dummy', 25, 22, 0));
  props.push(makeProp('wr_kapliczka', 'Polowa kapliczka frontowa (Błogosławieństwo)', 'slavic_shrine', 14, 13, 0, { heightZ: 2, interactive: true }));

  const map: IsometricWorldMap = {
    id: 'slavic_village' as MapId,
    name: 'Obóz na Wroniej Górze',
    subtitle: 'Akt IVa: Front — Główny obóz nad linią wojny',
    width,
    height,
    maxElevation: 2,
    tiles,
    props,
    lights: [
      { id: 'wr_l_fire', x: 21, y: 20, z: 0.6, color: { r: 255, g: 155, b: 60 }, radius: 7, intensity: 1.15, flickerSpeed: 3.5, enabled: true },
      { id: 'wr_l_hosp', x: 11, y: 15, z: 1.0, color: { r: 255, g: 185, b: 95 }, radius: 6, intensity: 0.85, flickerSpeed: 2.2, enabled: true },
      { id: 'wr_l_kant', x: 29, y: 16, z: 1.0, color: { r: 255, g: 170, b: 80 }, radius: 6, intensity: 0.9, flickerSpeed: 2.6, enabled: true }
    ]
  };

  applyWorldDressing(map, {
    seed: 4101,
    spawnX: 21,
    spawnY: 28,
    actors,
    reservedPoints: [
      { x: 21, y: 28, radius: 4 },
      { x: 21, y: 18, radius: 7 },
      { x: 19, y: 13, radius: 4 }
    ],
    forestSides: ['N', 'W', 'E'],
    deadForest: true,
    beltDepth: 3
  });

  return {
    id: 'oboz_wronia',
    map,
    spawnX: 21,
    spawnY: 28,
    actors,
    ambientLightIntensity: 0.74,
    fogOfWarEnabled: false,
    introLog: '🔥 Obóz na Wroniej Górze — w powietrzu czuć dym z ognisk i gryzący zapach prochu znad rzeki Szarej.'
  };
}

function buildFrontFieldScene(opts: {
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
  waterEdge?: 'N' | 'S';
  ambientLightIntensity?: number;
  locationType?: 'town' | 'dungeon';
  introLog: string;
}): CustomSceneConfig {
  const { width, height, seed, primaryTerrain, secondaryTerrain } = opts;
  const tiles = buildGrid(width, height, (x, y) => {
    const isBorder = x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2;
    const isWaterBank =
      (opts.waterEdge === 'N' && y <= 4) || (opts.waterEdge === 'S' && y >= height - 5);
    const roadCenter = Math.round(height / 2 + Math.sin(x * 0.2 + seed) * 2.0);
    const onRoad = Math.abs(y - roadCenter) <= 2;
    if (isWaterBank && !onRoad) {
      return { z: 0, terrain: 'abyss_water', walkable: false };
    }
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
      { id: `${opts.id}_fire`, x: Math.round(width * 0.5), y: Math.round(height * 0.5), z: 0.6, color: { r: 255, g: 140, b: 55 }, radius: 6, intensity: 0.9, flickerSpeed: 3.0, enabled: true }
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
    ambientLightIntensity: opts.ambientLightIntensity ?? 0.72,
    fogOfWarEnabled: false,
    introLog: opts.introLog
  };
}

export function createPrzeprawaSzarejScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = [
    makeFrontActor({
      id: 'npc_wartownik_most',
      seed: 4201,
      name: 'Wartownik przy Moście',
      title: 'Przeprawa przez Szarą',
      x: 15,
      y: 14,
      dialogueId: 'rozstrzygniecie_most_bez_straznika'
    }),
    ...(opts?.cleared
      ? []
      : [
          makeFrontActor({
            id: 'enemy_przeprawa_1',
            seed: 4202,
            name: 'Jarnowski strzelec',
            title: 'Zwiad nad Szarą',
            x: 24,
            y: 13,
            hostile: true,
            hp: 40,
            xpReward: 75
          }),
          makeFrontActor({
            id: 'enemy_przeprawa_2',
            seed: 4203,
            name: 'Jarnowski zwiadowca',
            title: 'Zwiad nad Szarą',
            x: 26,
            y: 17,
            hostile: true,
            hp: 38,
            xpReward: 70
          })
        ])
  ];

  return buildFrontFieldScene({
    id: 'przeprawa_szarej',
    name: 'Przeprawa przez Szarą',
    subtitle: 'Akt IVa — Zerwany most i posterunki po obu brzegach',
    width: 36,
    height: 30,
    seed: 4111,
    primaryTerrain: 'forest_grass',
    secondaryTerrain: 'forest_soil',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('psza_barykada', 'Barykada mostowa', 'wattle_fence', 18, 13, 0),
      makeProp('psza_barykada_2', 'Barykada mostowa', 'wattle_fence', 18, 16, 0),
      makeProp('psza_oil', 'Beczka prochu (Dym prochowy)', 'dungeon_barrel', 21, 15, 0, {
        variant: 1,
        interactive: true
      }),
      makeProp('psza_tent', 'Namiot strażniczy', 'ranger_tent', 13, 10, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('psza_chest', 'Skrzynia furmana', 'chest', 27, 15, 0, { interactive: true }),
      makeProp('psza_crow', 'Kruk nad rzeką', 'perched_crow', 18, 12, 0, { blocksMovement: false })
    ],
    actors: [
      ...actors,
      makeFrontActor({
        id: 'npc_mul_cesarz',
        seed: 4129,
        name: 'Poganiacz Muła «Cesarza»',
        title: 'Zaginiony muł z kantyny',
        x: 12,
        y: 12,
        direction: 3,
        torso: 'torso_przeszywanica',
        dialogueId: 'mul_cesarz'
      })
    ],
    forestSides: ['N', 'S'],
    waterEdge: 'S',
    introLog: '🌊 Przeprawa przez Szarą — deski rozbitego mostu sterczą z nurtu, a za barykadą błyskają lufy rusznic.'
  });
}

export function createPoleBitwyScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = [
    makeFrontActor({
      id: 'npc_szuler_woz',
      seed: 4211,
      name: 'Szuler z Wozu',
      title: 'Handlarz na pobojowisku',
      x: 15,
      y: 13,
      dialogueId: 'woz_szulera'
    }),
    ...(opts?.cleared
      ? []
      : [
          makeFrontActor({
            id: 'enemy_pole_szabrownik_1',
            seed: 4212,
            name: 'Szabrownik',
            title: 'Pole sprzed trzech dni',
            x: 23,
            y: 12,
            hostile: true,
            hp: 40,
            xpReward: 75
          }),
          makeFrontActor({
            id: 'enemy_pole_szabrownik_2',
            seed: 4213,
            name: 'Szabrownik',
            title: 'Pole sprzed trzech dni',
            x: 25,
            y: 17,
            hostile: true,
            hp: 40,
            xpReward: 75
          })
        ])
  ];

  return buildFrontFieldScene({
    id: 'pole_bitwy',
    name: 'Pole sprzed trzech dni',
    subtitle: 'Akt IVa — Pobojowisko, kruki i szulerzy',
    width: 36,
    height: 30,
    seed: 4112,
    primaryTerrain: 'forest_soil',
    secondaryTerrain: 'mossy_cobble',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('pb_woz', 'Wóz szulera', 'market_stall', 14, 11, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('pb_dead_1', 'Spalone drzewo', 'dead_tree', 20, 10, 0, { heightZ: 3 }),
      makeProp('pb_dead_2', 'Spalone drzewo', 'dead_tree', 24, 20, 0, { heightZ: 3, variant: 1 }),
      makeProp('pb_oil', 'Beczka prochu (Dym prochowy)', 'dungeon_barrel', 21, 15, 0, { variant: 1, interactive: true }),
      makeProp('pb_crow_1', 'Kruk na pobojowisku', 'perched_crow', 20, 14, 0, { blocksMovement: false }),
      makeProp('pb_crow_2', 'Kruk na pobojowisku', 'perched_crow', 23, 19, 0, { blocksMovement: false }),
      makeProp('pb_camp', 'Ognisko sanitariuszy (Obóz)', 'campfire', 12, 18, 0, { blocksMovement: false, interactive: true }),
      makeProp('pb_loot', 'Porzucony ekwipunek poległych', 'ground_loot', 27, 14, 0, { blocksMovement: false, interactive: true })
    ],
    actors: [
      ...actors,
      makeFrontActor({
        id: 'npc_ranni_zolnierze',
        seed: 4215,
        name: 'Ranni Żołnierze',
        title: 'Rannych się nie liczy',
        x: 15,
        y: 19,
        direction: 2,
        torso: 'torso_przeszywanica',
        dialogueId: 'rozstrzygniecie_rannych_sie_nie_liczy'
      })
    ],
    forestSides: ['N', 'S', 'E'],
    deadForest: true,
    introLog: '⚔️ Pole sprzed trzech dni — zryta kopytami ziemia, połamane drzewce i stada kruków.'
  });
}

export function createSpalonaWiesScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = [
    makeFrontActor({
      id: 'npc_skjeldowo_swiadek',
      seed: 4221,
      name: 'Ocalały ze Skjeldowa',
      title: 'Przy zatrutej studni',
      x: 18,
      y: 15,
      dialogueId: 'rozstrzygniecie_studnia_pod_skjeldowem'
    }),
    ...(opts?.cleared
      ? []
      : [
          makeFrontActor({
            id: 'enemy_skjeldowo_1',
            seed: 4222,
            name: 'Maruder ze Skjeldowa',
            title: 'Plądrujący pogorzelisko',
            x: 25,
            y: 14,
            hostile: true,
            hp: 44,
            xpReward: 80,
            mainHand: 'weapon_iron_longsword'
          }),
          makeFrontActor({
            id: 'enemy_skjeldowo_2',
            seed: 4223,
            name: 'Jarnowski strzelec',
            title: 'Zwiad w Skjeldowie',
            x: 27,
            y: 17,
            hostile: true,
            hp: 40,
            xpReward: 80
          })
        ])
  ];

  return buildFrontFieldScene({
    id: 'spalona_wies',
    name: 'Skjeldowo, pogorzelisko',
    subtitle: 'Akt IVa — Spalone chałupy i zatruta studnia',
    width: 36,
    height: 30,
    seed: 4113,
    primaryTerrain: 'forest_soil',
    secondaryTerrain: 'mossy_cobble',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('sk_studnia', 'Studnia pod Skjeldowem', 'slavic_well', 20, 15, 0, { heightZ: 2, interactive: true }),
      makeProp('sk_chata_1', 'Ocalała chata', 'slavic_cottage', 15, 10, 0, { sizeX: 3, sizeY: 2, heightZ: 3, variant: 1 }),
      makeProp('sk_chata_2', 'Pogorzelisko chaty', 'slavic_cottage', 24, 18, 0, { sizeX: 2, sizeY: 1, heightZ: 2, variant: 3 }),
      makeProp('sk_camp', 'Tlące się zgliszcza (Ognisko)', 'campfire', 17, 19, 0, { blocksMovement: false, interactive: true }),
      makeProp('sk_crow', 'Kruk na studni', 'perched_crow', 20, 14, 0, { blocksMovement: false }),
      makeProp('sk_oil', 'Beczka prochu (Dym prochowy)', 'dungeon_barrel', 22, 16, 0, { variant: 1, interactive: true }),
      makeProp('sk_chest', 'Piwniczka pod pogorzeliskiem', 'chest', 26, 12, 0, { interactive: true }),
      makeProp('skrytka_spalona_wies', 'Piwniczka pod pogorzeliskiem Skjeldowa (Sekretna skrytka)', 'chest', 14, 12, 0, { interactive: true })
    ],
    actors,
    forestSides: ['N', 'S', 'E', 'W'],
    deadForest: true,
    introLog: '🏚️ Skjeldowo — nad spalonymi strzechami wciąż unosi się swąd mokrego popiołu.'
  });
}

export function createRuinyFortuScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = opts?.cleared
    ? []
    : [
        makeFrontActor({
          id: 'boss_kapitan_fortu',
          seed: 4231,
          name: 'Kapitan Garnizonu Fortu',
          title: 'Mini-Boss — Dowódca Ruin Fortu',
          x: 21,
          y: 13,
          hostile: true,
          difficulty: 'very_hard',
          hp: 84,
          ap: 8,
          xpReward: 185,
          mainHand: 'weapon_iron_longsword'
        }),
        makeFrontActor({
          id: 'enemy_fort_kusznik_2',
          seed: 4232,
          name: 'Cesarski kusznik',
          title: 'Ruiny fortu granicznego',
          x: 25,
          y: 17,
          hostile: true,
          hp: 38,
          xpReward: 75
        })
      ];

  return buildFrontFieldScene({
    id: 'ruiny_fortu',
    name: 'Ruiny fortu granicznego',
    subtitle: 'Akt IVa — Stara twierdza na rubieży frontu',
    width: 36,
    height: 30,
    seed: 4114,
    primaryTerrain: 'dungeon_stone',
    secondaryTerrain: 'mossy_cobble',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('rf_baszta', 'Zrujnowana baszta', 'watchtower', 23, 9, 0, { sizeX: 2, sizeY: 1, heightZ: 3 }),
      makeProp('rf_p1', 'Filar fortu', 'pillar', 17, 11, 0, { heightZ: 3 }),
      makeProp('rf_p2', 'Filar fortu', 'pillar', 17, 19, 0, { heightZ: 3 }),
      makeProp('rf_oil', 'Beczka prochu (Dym prochowy)', 'dungeon_barrel', 20, 15, 0, { variant: 1, interactive: true }),
      makeProp('rf_chest', 'Skrzynia z żołdem garnizonu', 'chest', 27, 15, 0, { interactive: true }),
      makeProp('skrytka_ruiny_fortu', 'Zamurowana skrzynia saperska fortu (Sekretna skrytka)', 'chest', 14, 21, 0, { interactive: true })
    ],
    actors,
    cliffSides: ['N', 'E'],
    ruinsScatter: true,
    introLog: '🏰 Ruiny fortu granicznego — wykruszone mury dają osłonę przed ogniem z rusznic.'
  });
}

export function createObozCesarskiPrzedniScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = [
    makeFrontActor({
      id: 'npc_zold_garnizonu',
      seed: 4241,
      name: 'Kwatermistrz Cesarski',
      title: 'Przedni obóz cesarski',
      x: 15,
      y: 14,
      dialogueId: 'rozstrzygniecie_zold_dla_garnizonu'
    }),
    ...(opts?.cleared
      ? []
      : [
          makeFrontActor({
            id: 'enemy_cesarski_1',
            seed: 4242,
            name: 'Cesarski pikinier',
            title: 'Przedni obóz cesarski',
            x: 23,
            y: 12,
            hostile: true,
            hp: 46,
            xpReward: 85,
            mainHand: 'weapon_iron_longsword',
            patrolPoints: [
              { x: 23, y: 12 },
              { x: 23, y: 18 },
              { x: 18, y: 18 },
              { x: 18, y: 13 }
            ]
          }),
          makeFrontActor({
            id: 'enemy_cesarski_2',
            seed: 4243,
            name: 'Cesarski kusznik',
            title: 'Przedni obóz cesarski',
            x: 26,
            y: 17,
            hostile: true,
            hp: 40,
            xpReward: 80
          })
        ])
  ];

  return buildFrontFieldScene({
    id: 'oboz_cesarski_przedni',
    name: 'Przedni obóz cesarski',
    subtitle: 'Akt IVa — Wysunięta reduta armii cesarskiej',
    width: 38,
    height: 32,
    seed: 4115,
    primaryTerrain: 'mossy_cobble',
    secondaryTerrain: 'forest_soil',
    spawnX: 8,
    spawnY: 16,
    props: [
      makeProp('ocp_tent_1', 'Namiot pikinierów', 'ranger_tent', 18, 10, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('ocp_tent_2', 'Namiot oficerski', 'ranger_tent', 25, 11, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('ocp_barykada', 'Zasieki cesarskie', 'wattle_fence', 20, 15, 0),
      makeProp('ocp_oil', 'Beczka prochu (Dym prochowy)', 'dungeon_barrel', 22, 16, 0, { variant: 1, interactive: true }),
      makeProp('ocp_chest', 'Kasa polowa', 'chest', 29, 15, 0, { interactive: true })
    ],
    actors,
    forestSides: ['N', 'S'],
    introLog: '🚩 Przedni obóz cesarski — równe szeregi namiotów i zaostrzone pale na przedpolu.'
  });
}

export function createObozJarnowianPrzedniScene(opts?: { bossDefeated?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = opts?.bossDefeated
    ? []
    : [
        makeFrontActor({
          id: 'boss_setnik_hauk',
          seed: 4300,
          name: 'Setnik Hauk',
          title: 'Boss Aktu IVa — Dowódca Frontu',
          x: 25,
          y: 16,
          hostile: true,
          difficulty: 'very_hard',
          hp: 104,
          ap: 8,
          xpReward: 250,
          mainHand: 'weapon_sunblade_longsword',
          cloak: 'cloak_forest',
          dialogueId: 'setnik_hauk'
        }),
        makeFrontActor({
          id: 'enemy_hauk_strzelec_1',
          seed: 4301,
          name: 'Jarnowski strzelec',
          title: 'Obstawa Setnika Hauka',
          x: 22,
          y: 12,
          hostile: true,
          hp: 42,
          xpReward: 80,
          patrolPoints: [
            { x: 22, y: 12 },
            { x: 22, y: 16 },
            { x: 18, y: 16 },
            { x: 18, y: 12 }
          ]
        }),
        makeFrontActor({
          id: 'enemy_hauk_kowal_2',
          seed: 4302,
          name: 'Jarnowski kowal',
          title: 'Obstawa Setnika Hauka',
          x: 22,
          y: 20,
          hostile: true,
          hp: 46,
          xpReward: 85
        })
      ];

  return buildFrontFieldScene({
    id: 'oboz_jarnowian_przedni',
    name: 'Przedni obóz Jarnowian',
    subtitle: 'Akt IVa — Finał Frontu (Setnik Hauk)',
    width: 38,
    height: 32,
    seed: 4116,
    primaryTerrain: 'forest_soil',
    secondaryTerrain: 'mossy_cobble',
    spawnX: 8,
    spawnY: 16,
    props: [
      makeProp('ojp_tent_hauk', 'Namiot Setnika Hauka', 'ranger_tent', 27, 14, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('ojp_barykada_1', 'Barykada strzelców', 'wattle_fence', 20, 13, 0),
      makeProp('ojp_barykada_2', 'Barykada strzelców', 'wattle_fence', 20, 19, 0),
      makeProp('ojp_oil', 'Beczka prochu (Dym prochowy)', 'dungeon_barrel', 21, 16, 0, { variant: 1, interactive: true }),
      makeProp('ojp_chest', 'Skrzynia Setnika Hauka', 'chest', 30, 16, 0, { interactive: true }),
      makeProp('ojp_crow', 'Kruk nad obozem', 'perched_crow', 20, 12, 0, { blocksMovement: false })
    ],
    actors,
    cliffSides: ['N', 'E'],
    forestSides: ['S'],
    introLog: '💥 Przedni obóz Jarnowian — za zasiekami czeka Setnik Hauk i jego strzelcy z rusznicami.'
  });
}

export function createWzgorzeWisielcowScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = opts?.cleared
    ? []
    : [
        makeFrontActor({
          id: 'enemy_wisielce_1',
          seed: 4251,
          name: 'Szabrownik',
          title: 'Wzgórze Wisielców',
          x: 21,
          y: 13,
          hostile: true,
          hp: 42,
          xpReward: 80,
          patrolPoints: [
            { x: 21, y: 13 },
            { x: 17, y: 13 },
            { x: 17, y: 17 },
            { x: 21, y: 17 }
          ]
        }),
        makeFrontActor({
          id: 'enemy_wisielce_2',
          seed: 4252,
          name: 'Maruder',
          title: 'Wzgórze Wisielców',
          x: 24,
          y: 17,
          hostile: true,
          hp: 46,
          xpReward: 85
        })
      ];

  return buildFrontFieldScene({
    id: 'wzgorze_wisielcow',
    name: 'Wzgórze Wisielców',
    subtitle: 'Akt IVa — Ponure wzgórze przy głównym trakcie wojennym',
    width: 34,
    height: 30,
    seed: 4117,
    primaryTerrain: 'forest_soil',
    secondaryTerrain: 'forest_grass',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('ww_dead_1', 'Drzewo wisielców (Zbadaj)', 'dead_tree', 20, 12, 0, { heightZ: 3, interactive: true }),
      makeProp('ww_dead_2', 'Martwy dąb', 'dead_tree', 24, 19, 0, { heightZ: 3, variant: 1 }),
      makeProp('ww_crow_1', 'Kruk na gałęzi', 'perched_crow', 20, 11, 0, { blocksMovement: false }),
      makeProp('ww_crow_2', 'Kruk na głazie', 'perched_crow', 23, 18, 0, { blocksMovement: false }),
      makeProp('ww_loot', 'Skrytka pod wzgórzem', 'ground_loot', 26, 15, 0, { blocksMovement: false, interactive: true }),
      makeProp('ww_oil', 'Beczka prochu (Dym prochowy)', 'dungeon_barrel', 22, 16, 0, { variant: 1, interactive: true }),
      makeProp('skrytka_wzgorze_wisielcow', 'Płytki schowek pod korzeniami (Sekretna skrytka)', 'chest', 14, 19, 0, { interactive: true })
    ],
    actors: [
      ...actors,
      makeFrontActor({
        id: 'npc_stary_dozorca',
        seed: 4255,
        name: 'Stary Dozorca',
        title: 'Grabarz spod Wzgórza',
        x: 12,
        y: 14,
        direction: 2,
        torso: 'torso_przeszywanica',
        dialogueId: 'stary_dozorca'
      })
    ],
    forestSides: ['N', 'S', 'E', 'W'],
    deadForest: true,
    ambientLightIntensity: 0.64,
    introLog: '🐦‍⬛ Wzgórze Wisielców — wiatr kołysze linami na starym dębie, a z krzaków wychodzą szabrownicy.'
  });
}

export function createJarDezerterowScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = [
    makeFrontActor({
      id: 'npc_gniewosz_jar',
      seed: 4261,
      name: 'Gniewosz (Dezerter)',
      title: 'Jar Dezerterów',
      x: 19,
      y: 15,
      dialogueId: 'gniewosz'
    }),
    makeFrontActor({
      id: 'npc_dwoch_dezerterow',
      seed: 4262,
      name: 'Dwóch Dezerterów',
      title: 'Przy ognisku w jarze',
      x: 23,
      y: 17,
      dialogueId: 'rozstrzygniecie_dwoch_dezerterow'
    }),
    ...(opts?.cleared
      ? []
      : [
          makeFrontActor({
            id: 'enemy_jar_pogon_1',
            seed: 4263,
            name: 'Cesarski pikinier',
            title: 'Pościg za dezerterami',
            x: 29,
            y: 14,
            hostile: true,
            hp: 46,
            xpReward: 85,
            mainHand: 'weapon_iron_longsword'
          }),
          makeFrontActor({
            id: 'enemy_jar_pogon_2',
            seed: 4264,
            name: 'Szabrownik',
            title: 'Pościg za dezerterami',
            x: 30,
            y: 18,
            hostile: true,
            hp: 42,
            xpReward: 80
          })
        ])
  ];

  return buildFrontFieldScene({
    id: 'jar_dezerterow',
    name: 'Jar Dezerterów',
    subtitle: 'Akt IVa — Ukryty wąwóz ludzi, którzy mieli dość wojny',
    width: 36,
    height: 30,
    seed: 4118,
    primaryTerrain: 'forest_grass',
    secondaryTerrain: 'forest_soil',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('jd_tent_1', 'Szałas dezerterów', 'ranger_tent', 17, 11, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('jd_tent_2', 'Szałas dezerterów', 'ranger_tent', 24, 12, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('jd_camp', 'Ognisko w jarze (Obóz i Warzenie)', 'campfire', 21, 16, 0, { blocksMovement: false, interactive: true }),
      makeProp('jd_well', 'Źródło leśne', 'slavic_well', 15, 20, 0, { heightZ: 2 }),
      makeProp('jd_oil', 'Beczka prochu (Dym prochowy)', 'dungeon_barrel', 26, 16, 0, { variant: 1, interactive: true }),
      makeProp('jd_chest', 'Zapasy dezerterów', 'chest', 27, 14, 0, { interactive: true }),
      makeProp('skrytka_jar_dezerterow', 'Zasypany schron dezerterów w jarze (Sekretna skrytka)', 'chest', 14, 11, 0, { interactive: true })
    ],
    actors,
    cliffSides: ['N', 'S'],
    forestSides: ['E', 'W'],
    introLog: '🌲 Jar Dezerterów — głęboki parów ukryty przed patrolami obu armii.'
  });
}

/**
 * Side-quest mini-location 1 (30×26): Okopy Saperów.
 * Awards XP, Beczułka Drobnego Prochu (80 gr) & Płaszcz Saperów Frontu (Set piece).
 */
export function createOkopySaperowScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = opts?.cleared
    ? []
    : [
        makeFrontActor({
          id: 'enemy_okopy_1',
          seed: 4401,
          name: 'Jarnowski strzelec',
          title: 'Okopy Saperów',
          x: 18,
          y: 11,
          hostile: true,
          hp: 40,
          xpReward: 80
        }),
        makeFrontActor({
          id: 'enemy_okopy_2',
          seed: 4402,
          name: 'Jarnowski strzelec',
          title: 'Okopy Saperów',
          x: 21,
          y: 16,
          hostile: true,
          hp: 40,
          xpReward: 80,
          patrolPoints: [
            { x: 21, y: 16 },
            { x: 17, y: 16 },
            { x: 17, y: 12 },
            { x: 21, y: 12 }
          ]
        }),
        makeFrontActor({
          id: 'enemy_okopy_3',
          seed: 4403,
          name: 'Jarnowski kowal',
          title: 'Okopy Saperów',
          x: 19,
          y: 19,
          hostile: true,
          hp: 44,
          xpReward: 85
        })
      ];

  return buildFrontFieldScene({
    id: 'okopy_saperow',
    name: 'Okopy Saperów',
    subtitle: 'Zlecenie poboczne — Linia okopów z zapasem prochu i elementem setu',
    width: 30,
    height: 26,
    seed: 4121,
    primaryTerrain: 'forest_soil',
    secondaryTerrain: 'mossy_cobble',
    spawnX: 7,
    spawnY: 13,
    props: [
      makeProp('osap_b1', 'Barykada okopu', 'wattle_fence', 15, 11, 0),
      makeProp('osap_b2', 'Barykada okopu', 'wattle_fence', 15, 15, 0),
      makeProp('osap_oil', 'Beczka prochu (Dym prochowy)', 'dungeon_barrel', 17, 13, 0, { variant: 1, interactive: true }),
      makeProp('oil_barrel_okopy_1', 'Beczka oleju i oliwy (Łatwopalna)', 'dungeon_barrel', 18, 16, 0, { variant: 1, interactive: false }),
      makeProp('osap_well', 'Studnia polowa', 'slavic_well', 12, 18, 0, { heightZ: 2 }),
      makeProp('osap_chest', 'Skrzynia Saperów (Set Frontu)', 'chest', 23, 13, 0, { interactive: true }),
      makeProp('osap_crow', 'Kruk nad okopem', 'perched_crow', 15, 10, 0, { blocksMovement: false })
    ],
    actors,
    forestSides: ['N', 'S', 'E', 'W'],
    deadForest: true,
    introLog: '💣 Okopy Saperów — między drewnianymi zasiekami stoją beczki prochu i skrzynia saperska.'
  });
}

/**
 * Side-quest mini-location 2 (30×26): Kurhan Chorążego.
 * Awards XP, Srebrny Sygnet Pułkowy (95 gr) & Napierśnik Chorążego (Set piece).
 */
export function createKurhanChorazegoScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  const actors: ActorEntity[] = opts?.cleared
    ? []
    : [
        makeFrontActor({
          id: 'enemy_kurhan_1',
          seed: 4411,
          name: 'Szabrownik',
          title: 'Kurhan Chorążego',
          x: 19,
          y: 11,
          hostile: true,
          hp: 44,
          xpReward: 85
        }),
        makeFrontActor({
          id: 'enemy_kurhan_2',
          seed: 4412,
          name: 'Maruder',
          title: 'Kurhan Chorążego',
          x: 21,
          y: 16,
          hostile: true,
          hp: 48,
          xpReward: 90
        })
      ];

  return buildFrontFieldScene({
    id: 'kurhan_chorazego',
    name: 'Kurhan Chorążego',
    subtitle: 'Zlecenie poboczne — Mogiła pułkowa i ciężki napierśnik setowy',
    width: 30,
    height: 26,
    seed: 4122,
    primaryTerrain: 'mossy_cobble',
    secondaryTerrain: 'forest_soil',
    spawnX: 7,
    spawnY: 13,
    props: [
      makeProp('kch_sarc', 'Kurhan Chorążego', 'sarcophagus', 20, 12, 0, { sizeX: 1, sizeY: 2, heightZ: 2 }),
      makeProp('kch_banner', 'Poszarpany sztandar pułku', 'school_banner', 18, 12, 0, { heightZ: 2 }),
      makeProp('kch_shrine', 'Polowa kapliczka (Błogosławieństwo)', 'slavic_shrine', 12, 18, 0, { heightZ: 2, interactive: true }),
      makeProp('kch_oil', 'Beczka prochu (Dym prochowy)', 'dungeon_barrel', 17, 14, 0, { variant: 1, interactive: true }),
      makeProp('kch_chest', 'Relikwiarz Pułkowy (Set Frontu)', 'chest', 24, 13, 0, { interactive: true }),
      makeProp('kch_crow', 'Kruk na sztandarze', 'perched_crow', 18, 11, 0, { blocksMovement: false })
    ],
    actors,
    cliffSides: ['N', 'E'],
    forestSides: ['S', 'W'],
    deadForest: true,
    introLog: '🛡️ Kurhan Chorążego — na mogile powiewa podarty sztandar, a wokół kręcą się maruderzy.'
  });
}
