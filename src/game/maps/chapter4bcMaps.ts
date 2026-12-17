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
    isOpen?: boolean;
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
    interactive: opts?.interactive ?? false,
    isOpen: opts?.isOpen
  };
}

function makeCapitalActor(opts: {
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
    const hp = opts.hp ?? 46;
    const ap = opts.ap ?? 7;
    actor.combat = {
      hp,
      maxHp: hp,
      ap,
      maxAp: ap,
      proficiencies: createDefaultProficiencies(),
      isHostile: true,
      isAlive: true,
      xpReward: opts.xpReward ?? 85,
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
 * Akt IVb — Hub (44×36): Ulfgród (Cesarska Stolica).
 */
export function createUlfgrodScene(): CustomSceneConfig {
  const width = 44;
  const height = 36;
  const tiles = buildGrid(width, height, (x, y) => {
    const isBorder = x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2;
    const onAvenue =
      (Math.abs(x - 22) <= 2 && y >= 6 && y <= height - 3) ||
      (Math.abs(y - 18) <= 2 && x >= 6 && x <= width - 7);
    const inPlaza = x >= 15 && x <= 29 && y >= 13 && y <= 24;
    let terrain: TileTerrainType = 'capital_cobble';
    if (inPlaza) terrain = 'sanctum_marble';
    else if (onAvenue) terrain = 'dungeon_stone';
    else if (organicPatchNoise(x, y, 4501) < -0.3) terrain = 'mossy_cobble';
    return { z: isBorder ? 1 : 0, terrain, walkable: !isBorder };
  });

  const props: WorldPropEntity[] = [
    makeProp('ulf_karczma', 'Gospoda Hjalmara (Odpoczynek)', 'slavic_cottage', 9, 11, 0, {
      sizeX: 3,
      sizeY: 2,
      heightZ: 3,
      variant: 12,
      blocksSight: true,
      interactive: true
    }),
    makeProp('ulf_kancelaria', 'Dom Pisarza i Archiwum', 'slavic_cottage', 31, 11, 0, {
      sizeX: 3,
      sizeY: 2,
      heightZ: 3,
      variant: 1,
      blocksSight: true
    }),
    makeProp('ulf_baszta_1', 'Baszta Miejska', 'watchtower', 21, 5, 0, {
      sizeX: 2,
      sizeY: 1,
      heightZ: 3,
      blocksSight: true
    }),
    makeProp('ulf_studnia', 'Wielka Studnia Miejska', 'slavic_well', 22, 18, 0, { heightZ: 2 }),
    makeProp('ulf_palenisko', 'Palenisko przy Gospodzie (Ognisko, Warzenie i Odpoczynek)', 'campfire', 15, 16, 0, {
      blocksMovement: false,
      interactive: true,
      isOpen: true
    }),
    makeProp('ulf_stragan_1', 'Kram Hurtownika (Sklep)', 'market_stall', 15, 22, 0, { sizeX: 2, sizeY: 1, heightZ: 2, interactive: true }),
    makeProp('ulf_stragan_2', 'Kram Szklarza (Sklep i Ulepszenia)', 'market_stall', 27, 22, 0, { sizeX: 2, sizeY: 1, heightZ: 2, interactive: true }),
    makeProp('ulf_drogowskaz', 'Brama Dzielnic Ulfgrodu (Mapa Świata)', 'travel_signpost', 22, 30, 0, {
      heightZ: 2,
      interactive: true
    }),
    makeProp('ulf_tablica_zlecen', 'Tablica Miejskich Zleceń Pobocznych', 'travel_signpost', 17, 25, 0, {
      heightZ: 2,
      variant: 1,
      interactive: true
    }),
    makeProp('ulf_skrytka_smyka', 'Skrytka Smyka (Set Cienia Ulfgrodu)', 'chest', 11, 25, 0, {
      interactive: true
    }),
    makeProp('ulf_sztandar_1', 'Sztandar Cesarski', 'school_banner', 19, 8, 0, { heightZ: 2 }),
    makeProp('ulf_sztandar_2', 'Sztandar Cesarski', 'school_banner', 25, 8, 0, { heightZ: 2 }),
    makeProp('ulf_kruk_1', 'Kruk na studni', 'perched_crow', 23, 18, 0, { blocksMovement: false }),
    makeProp('ulf_kruk_2', 'Kruk przy bramie', 'perched_crow', 20, 29, 0, { blocksMovement: false }),
    makeProp('ulf_beczki', 'Beczki portowe', 'dungeon_barrel', 30, 23, 0),
    makeProp('ulf_skrzynie', 'Skrzynie kupieckie', 'dungeon_crate', 31, 24, 0),
    makeProp('ulf_latarnia_1', 'Latarnia miejska', 'torch_sconce', 18, 13, 0, { heightZ: 2, isOpen: true }),
    makeProp('ulf_latarnia_2', 'Latarnia miejska', 'torch_sconce', 26, 13, 0, { heightZ: 2, isOpen: true })
  ];

  const actors: ActorEntity[] = [
    makeCapitalActor({
      id: 'npc_hjalmar',
      seed: 4511,
      name: 'Hjalmar (Karczmarz)',
      title: 'Gospoda w Ulfgrodzie',
      x: 12,
      y: 14,
      direction: 2,
      dialogueId: 'hjalmar'
    }),
    makeCapitalActor({
      id: 'npc_pisarz_stolica',
      seed: 4512,
      name: 'Pisarz Miejski',
      title: 'Archiwum Ulfgrodu',
      x: 31,
      y: 14,
      direction: 5,
      dialogueId: 'pisarz'
    }),
    makeCapitalActor({
      id: 'npc_smyk',
      seed: 4513,
      name: 'Smyk (Złodziejaszek)',
      title: 'Zna każde drzwi w stolicy',
      x: 16,
      y: 26,
      direction: 3,
      dialogueId: 'smyk'
    }),
    makeCapitalActor({
      id: 'npc_urzednik_skarbu',
      seed: 4514,
      name: 'Urzędnik Skarbca',
      title: 'Sprawa zaginionego skarbnika',
      x: 28,
      y: 16,
      direction: 5,
      dialogueId: 'rozstrzygniecie_zaginiony_skarbnik'
    }),
    makeCapitalActor({
      id: 'npc_straznik_ulf_1',
      seed: 4515,
      name: 'Strażnik Miejski',
      title: 'Patrol Rynku',
      x: 19,
      y: 22,
      direction: 4,
      dialogueId: 'straznik_ulf_patrol',
      patrolPoints: [
        { x: 19, y: 22 },
        { x: 25, y: 22 },
        { x: 25, y: 15 },
        { x: 19, y: 15 }
      ]
    }),
    makeCapitalActor({
      id: 'npc_straznik_smyka',
      seed: 4516,
      name: 'Strażnik przy Smyku',
      title: 'Warta przy zaułku',
      x: 25,
      y: 28,
      direction: 4,
      dialogueId: 'straznik_przy_smyku'
    }),
    makeCapitalActor({
      id: 'npc_kupiec_ulf_1',
      seed: 4517,
      name: 'Kupiec Hurtownik',
      title: 'Kramy Ulfgrodu',
      x: 16,
      y: 23,
      direction: 2,
      dialogueId: 'kupiec_ulf_plotki'
    }),
    makeCapitalActor({
      id: 'npc_mieszczka_ulf_1',
      seed: 4518,
      name: 'Kobieta przy Studni',
      title: 'Mieszkanka Ulfgrodu',
      x: 21,
      y: 19,
      direction: 3,
      dialogueId: 'mieszczka_ulf_plotki'
    })
  ];

  props.push(
    makeProp('ulf_kapliczka', 'Kapliczka Cesarska (Błogosławieństwo)', 'slavic_shrine', 33, 19, 0, {
      heightZ: 2,
      interactive: true
    })
  );

  const map: IsometricWorldMap = {
    id: 'slavic_village' as MapId,
    name: 'Ulfgród — Cesarska Stolica',
    subtitle: 'Akt IVb: Stolica — Zaułki, patrole i droga pod Pałac',
    width,
    height,
    maxElevation: 2,
    tiles,
    props,
    lights: [
      { id: 'ulf_l1', x: 22, y: 18, z: 1.2, color: { r: 255, g: 190, b: 105 }, radius: 7, intensity: 1.0, flickerSpeed: 2.0, enabled: true },
      { id: 'ulf_l2', x: 15, y: 16, z: 0.8, color: { r: 255, g: 160, b: 70 }, radius: 6, intensity: 1.05, flickerSpeed: 3.1, enabled: true },
      { id: 'ulf_l3', x: 31, y: 14, z: 1.2, color: { r: 255, g: 195, b: 115 }, radius: 6, intensity: 0.85, flickerSpeed: 1.8, enabled: true },
      { id: 'ulf_l4', x: 22, y: 27, z: 1.2, color: { r: 255, g: 185, b: 95 }, radius: 6, intensity: 0.85, flickerSpeed: 2.2, enabled: true }
    ]
  };

  applyWorldDressing(map, {
    seed: 4501,
    spawnX: 22,
    spawnY: 28,
    actors,
    reservedPoints: [
      { x: 22, y: 28, radius: 4 },
      { x: 22, y: 18, radius: 7 }
    ],
    cliffSides: ['N'],
    ruinsScatter: true,
    beltDepth: 2
  });

  return {
    id: 'ulfgrod',
    map,
    spawnX: 22,
    spawnY: 28,
    actors,
    ambientLightIntensity: 0.78,
    fogOfWarEnabled: false,
    introLog: '🏛️ Ulfgród — wysokie mury, patrole miejskie i szepty w zaułkach pod samym Pałacem cesarskim.'
  };
}

function buildCapitalDistrictScene(opts: {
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
  ambientLightIntensity?: number;
  locationType?: 'town' | 'dungeon';
  fogOfWarEnabled?: boolean;
  waterEdge?: 'N' | 'S';
  introLog: string;
}): CustomSceneConfig {
  const { width, height, seed, primaryTerrain, secondaryTerrain } = opts;
  const tiles = buildGrid(width, height, (x, y) => {
    const isBorder = x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2;
    const isWaterBank =
      (opts.waterEdge === 'N' && y <= 4) || (opts.waterEdge === 'S' && y >= height - 5);
    const onStreet = Math.abs(y - Math.round(height / 2)) <= 2 || Math.abs(x - Math.round(width / 2)) <= 2;
    if (isWaterBank && !onStreet) {
      return { z: 0, terrain: 'abyss_water', walkable: false };
    }
    const patch = organicPatchNoise(x, y, seed);
    const terrain: TileTerrainType = onStreet
      ? primaryTerrain
      : patch > 0
        ? secondaryTerrain
        : primaryTerrain;
    return { z: isBorder ? 1 : 0, terrain, walkable: !isBorder };
  });

  const map: IsometricWorldMap = {
    id: 'slavic_village' as MapId,
    name: opts.name,
    subtitle: opts.subtitle,
    locationType: opts.locationType ?? (opts.actors.some((a) => a.combat?.isHostile) ? 'dungeon' : 'town'),
    width,
    height,
    maxElevation: 2,
    tiles,
    props: [
      makeProp(`${opts.id}_exit_sign`, 'Drogowskaz Dzielnicy (Mapa Świata)', 'travel_signpost', opts.spawnX - 2, opts.spawnY + 1, 0, {
        heightZ: 2,
        interactive: true
      }),
      ...opts.props
    ],
    lights: [
      { id: `${opts.id}_torch`, x: Math.round(width * 0.5), y: Math.round(height * 0.45), z: 1.0, color: { r: 255, g: 175, b: 85 }, radius: 6, intensity: 0.9, flickerSpeed: 2.5, enabled: true },
      { id: `${opts.id}_torch_entry`, x: Math.min(width - 4, opts.spawnX + 4), y: opts.spawnY, z: 1.0, color: { r: 255, g: 165, b: 78 }, radius: 5, intensity: 0.8, flickerSpeed: 2.1, enabled: true }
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
    ruinsScatter: true,
    beltDepth: 2
  });

  return {
    id: opts.id,
    map,
    spawnX: opts.spawnX,
    spawnY: opts.spawnY,
    actors: opts.actors,
    ambientLightIntensity: opts.ambientLightIntensity ?? 0.72,
    fogOfWarEnabled: opts.fogOfWarEnabled ?? false,
    introLog: opts.introLog
  };
}

export function createTargPodMuremScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildCapitalDistrictScene({
    id: 'targ_pod_murem',
    name: 'Targ Pod Murem',
    subtitle: 'Akt IVb — Gwar kramów, przekupki i szulerzy',
    width: 36,
    height: 30,
    seed: 4511,
    primaryTerrain: 'capital_cobble',
    secondaryTerrain: 'dirt_path',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('tpm_k1', 'Kram Przekupki', 'market_stall', 16, 11, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('tpm_k2', 'Kram Szulerów', 'market_stall', 23, 18, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('tpm_well', 'Studnia targowa', 'slavic_well', 20, 15, 0, { heightZ: 2 }),
      makeProp('tpm_chest', 'Zapomniany kufer kupiecki', 'chest', 27, 12, 0, { interactive: true }),
      makeProp('tpm_crow', 'Kruk na kramie', 'perched_crow', 17, 10, 0, { blocksMovement: false })
    ],
    actors: [
      makeCapitalActor({ id: 'npc_przekupka', seed: 4521, name: 'Przekupka', title: 'Targ Pod Murem', x: 17, y: 13, dialogueId: 'przekupka' }),
      makeCapitalActor({ id: 'npc_szulerzy', seed: 4522, name: 'Szulerzy', title: 'Stolik pod murem', x: 24, y: 19, dialogueId: 'szulerzy' }),
      makeCapitalActor({ id: 'npc_piekarz_muru', seed: 4523, name: 'Piekarz spod Muru', title: 'Chleb dla grabarza', x: 13, y: 18, dialogueId: 'dostawa_chleb_dla_grabarza' }),
      makeCapitalActor({ id: 'npc_dluznik_przekupki', seed: 4524, name: 'Dłużnik Przekupki', title: 'Dług na targu', x: 14, y: 11, dialogueId: 'rozstrzygniecie_dlug_przekupki' }),
      ...(opts?.cleared
        ? []
        : [
            makeCapitalActor({
              id: 'enemy_targ_1',
              seed: 4525,
              name: 'Rzezimieszek z targu',
              title: 'Zasadzka pod murem',
              x: 27,
              y: 14,
              hostile: true,
              hp: 44,
              xpReward: 85,
              dialogueId: 'zasadzka_targ'
            }),
            makeCapitalActor({
              id: 'enemy_targ_2',
              seed: 4526,
              name: 'Kieszonkowiec',
              title: 'Zasadzka pod murem',
              x: 29,
              y: 17,
              hostile: true,
              hp: 38,
              xpReward: 75
            })
          ])
    ],
    introLog: '🧺 Targ Pod Murem — zgiełk kramarzy i szybkie spojrzenia kieszonkowców.'
  });
}

export function createZaulekSzklarzyScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildCapitalDistrictScene({
    id: 'zaulek_szklarzy',
    name: 'Zaułek Szklarzy',
    subtitle: 'Akt IVb — Dymiące piece i tajemnice ciemnego szkła',
    width: 36,
    height: 30,
    seed: 4512,
    primaryTerrain: 'capital_cobble',
    secondaryTerrain: 'dungeon_stone',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('zs_warsztat', 'Huta Szklarzy (Sklep i Kuźnia)', 'slavic_cottage', 18, 10, 0, { sizeX: 3, sizeY: 2, heightZ: 3, variant: 4, interactive: true }),
      makeProp('zs_crys', 'Płyta z ciemnego szkła', 'arcane_crystal', 22, 15, 0, { heightZ: 2 }),
      makeProp('oil_barrel_zaulek_1', 'Beczka z olejem szklarskim (Łatwopalna)', 'dungeon_barrel', 21, 16, 0, { variant: 1, interactive: false }),
      makeProp('zs_chest', 'Skrzynia huty', 'chest', 27, 16, 0, { interactive: true }),
      makeProp('skrytka_zaulek_szklarzy', 'Skrytka za piecem hutniczym w Zaułku (Sekretna skrytka)', 'chest', 23, 10, 0, { interactive: true })
    ],
    actors: [
      makeCapitalActor({ id: 'npc_zaulek_swiadek', seed: 4531, name: 'Czeladnik Szklarzy', title: 'Zaułek Szklarzy', x: 16, y: 14, dialogueId: 'rozstrzygniecie_kto_pali_w_zaulku' }),
      makeCapitalActor({ id: 'npc_poslaniec_smyka', seed: 4539, name: 'Zwiadowca Smyka', title: 'Smyk i klucz do bramy', x: 12, y: 18, dialogueId: 'rozstrzygniecie_smyk_i_klucz' }),
      ...(opts?.cleared
        ? []
        : [
            makeCapitalActor({
              id: 'enemy_zaulek_weszyciel',
              seed: 4532,
              name: 'Cesarski węszyciel',
              title: 'Patrol Zaułka',
              x: 24,
              y: 14,
              hostile: true,
              hp: 46,
              xpReward: 90,
              patrolPoints: [
                { x: 24, y: 14 },
                { x: 20, y: 14 },
                { x: 20, y: 18 },
                { x: 24, y: 18 }
              ]
            }),
            makeCapitalActor({ id: 'enemy_zaulek_rzezimieszek', seed: 4533, name: 'Rzezimieszek z portu', title: 'Zaułek Szklarzy', x: 25, y: 18, hostile: true, hp: 42, xpReward: 80 })
          ])
    ],
    introLog: '🔮 Zaułek Szklarzy — przez szczeliny okiennic bije niepokojący blask stopionego szkła.'
  });
}

export function createDomCiszyScene(): CustomSceneConfig {
  return buildCapitalDistrictScene({
    id: 'dom_ciszy',
    name: 'Dom Ciszy',
    subtitle: 'Akt IVb — Klasztorny azyl Sióstr Ciszy',
    width: 34,
    height: 30,
    seed: 4513,
    primaryTerrain: 'sanctum_marble',
    secondaryTerrain: 'capital_cobble',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('dc_shrine', 'Ołtarz Ciszy (Błogosławieństwo)', 'slavic_shrine', 20, 14, 0, { heightZ: 2, interactive: true }),
      makeProp('dc_p1', 'Kolumna', 'pillar', 16, 11, 0, { heightZ: 3 }),
      makeProp('dc_p2', 'Kolumna', 'pillar', 24, 11, 0, { heightZ: 3 }),
      makeProp('dc_well', 'Studnia klasztorna', 'slavic_well', 14, 19, 0, { heightZ: 2 }),
      makeProp('dc_ziola_1', 'Zioła klasztorne (Zbierz)', 'wildflower_patch', 17, 20, 0, { blocksMovement: false, interactive: true }),
      makeProp('dc_ziola_2', 'Zioła klasztorne (Zbierz)', 'wildflower_patch', 23, 19, 0, { blocksMovement: false, interactive: true }),
      makeProp('dc_chest', 'Skrzynia kronik klasztornych', 'chest', 26, 15, 0, { interactive: true })
    ],
    actors: [
      makeCapitalActor({ id: 'npc_siostra_ciszy', seed: 4541, name: 'Siostra Domu Ciszy', title: 'Opiekunka Domu Ciszy', x: 19, y: 16, dialogueId: 'siostra_domu_ciszy' }),
      makeCapitalActor({ id: 'npc_siostra_zielarka', seed: 4542, name: 'Siostra Zielarka', title: 'Ogród Domu Ciszy', x: 16, y: 20, dialogueId: 'siostra_zielarka_ciszy' }),
      makeCapitalActor({ id: 'npc_nowicjuszka_ciszy', seed: 4543, name: 'Kobieta w Habicie', title: 'Nowicjuszka', x: 23, y: 16, dialogueId: 'siostra_domu_ciszy' })
    ],
    introLog: '🕯️ Dom Ciszy — za ciężką furtą gwar stolicy milknie niemal całkowicie.'
  });
}

export function createPortRzecznyScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildCapitalDistrictScene({
    id: 'port_rzeczny',
    name: 'Port rzeczny',
    subtitle: 'Akt IVb — Nabrzeże, przemyt i łodzie ku morzu',
    width: 36,
    height: 30,
    seed: 4514,
    primaryTerrain: 'capital_cobble',
    secondaryTerrain: 'coastal_sand',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('pr_magazyn', 'Kantor i Magazyn Portowy (Sklep)', 'slavic_cottage', 18, 9, 0, { sizeX: 3, sizeY: 2, heightZ: 3, variant: 2, interactive: true }),
      makeProp('pr_crates', 'Skrzynie z kontrabandą', 'dungeon_crate', 21, 15, 0),
      makeProp('oil_barrel_port_1', 'Beczka ze smołą portową (Łatwopalna)', 'dungeon_barrel', 22, 16, 0, { variant: 1, interactive: false }),
      makeProp('pr_chest', 'Skrytka przemytników', 'chest', 27, 15, 0, { interactive: true }),
      makeProp('pr_crow', 'Kruk portowy', 'perched_crow', 21, 14, 0, { blocksMovement: false }),
      makeProp('pr_pomost', 'Pomost portowy', 'fallen_log', 13, 18, 0, { sizeX: 2, sizeY: 1, blocksMovement: false })
    ],
    actors: [
      makeCapitalActor({ id: 'npc_przemyt_port', seed: 4551, name: 'Szyper z Nabrzeża', title: 'Port rzeczny', x: 16, y: 15, dialogueId: 'rozstrzygniecie_przemyt_z_portu' }),
      makeCapitalActor({ id: 'npc_goniec_marszalka', seed: 4554, name: 'Goniec Marszałka', title: 'List dla marszałka', x: 13, y: 12, dialogueId: 'rozstrzygniecie_list_dla_marszalka' }),
      ...(opts?.cleared
        ? []
        : [
            makeCapitalActor({
              id: 'enemy_port_1',
              seed: 4552,
              name: 'Rzezimieszek z portu',
              title: 'Port rzeczny',
              x: 24,
              y: 13,
              hostile: true,
              hp: 44,
              xpReward: 85,
              dialogueId: 'zasadzka_port',
              patrolPoints: [
                { x: 24, y: 13 },
                { x: 24, y: 18 },
                { x: 20, y: 18 },
                { x: 20, y: 13 }
              ]
            }),
            makeCapitalActor({ id: 'enemy_port_2', seed: 4553, name: 'Kieszonkowiec', title: 'Port rzeczny', x: 25, y: 18, hostile: true, hp: 38, xpReward: 75 })
          ])
    ],
    waterEdge: 'S',
    introLog: '⚓ Port rzeczny — zapach smoły, ryb i mokrego drewna unosi się nad nabrzeżem.'
  });
}

export function createKoszaryScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildCapitalDistrictScene({
    id: 'koszary',
    name: 'Koszary miejskie',
    subtitle: 'Akt IVb — Garnizon straży i patrole Ulfgrodu',
    width: 36,
    height: 30,
    seed: 4515,
    primaryTerrain: 'capital_cobble',
    secondaryTerrain: 'dungeon_stone',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('kosz_baszta', 'Wieża Koszar', 'watchtower', 22, 9, 0, { sizeX: 2, sizeY: 1, heightZ: 3 }),
      makeProp('kosz_dummy', 'Manekin ćwiczebny', 'training_dummy', 18, 16, 0),
      makeProp('oil_barrel_koszary_1', 'Beczka oleju i oliwy koszarowej (Łatwopalna)', 'dungeon_barrel', 21, 15, 0, { variant: 1, interactive: false }),
      makeProp('kosz_chest', 'Zbrojownia koszar', 'chest', 27, 15, 0, { interactive: true })
    ],
    actors: [
      makeCapitalActor({ id: 'npc_kwatermistrz_koszar', seed: 4561, name: 'Kwatermistrz Koszar', title: 'Koszary miejskie', x: 15, y: 14, dialogueId: 'kwatermistrz_koszar' }),
      makeCapitalActor({ id: 'npc_kapral_koszar', seed: 4569, name: 'Kapral Koszar', title: 'Wino dla garnizonu', x: 13, y: 18, dialogueId: 'rozstrzygniecie_wino_dla_koszar' }),
      ...(opts?.cleared
        ? []
        : [
            makeCapitalActor({
              id: 'enemy_koszary_patrol_1',
              seed: 4562,
              name: 'Strażnik miejski',
              title: 'Patrol Koszar',
              x: 23,
              y: 13,
              hostile: true,
              hp: 48,
              xpReward: 90,
              dialogueId: 'zasadzka_koszary',
              patrolPoints: [
                { x: 23, y: 13 },
                { x: 20, y: 13 },
                { x: 20, y: 18 },
                { x: 23, y: 18 }
              ]
            }),
            makeCapitalActor({ id: 'enemy_koszary_patrol_2', seed: 4563, name: 'Cesarski kusznik', title: 'Patrol Koszar', x: 25, y: 18, hostile: true, hp: 42, xpReward: 85 })
          ])
    ],
    introLog: '🛡️ Koszary miejskie — tutaj rozpisuje się trasy patroli pilnujących bram Ulfgrodu.'
  });
}

export function createCmentarzZbiorowyScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildCapitalDistrictScene({
    id: 'cmentarz_zbiorowy',
    name: 'Cmentarz zbiorowy',
    subtitle: 'Akt IVb — Bezimienne mogiły na przedmieściu stolicy',
    width: 36,
    height: 30,
    seed: 4516,
    primaryTerrain: 'forest_soil',
    secondaryTerrain: 'mossy_cobble',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('cz_fence_1', 'Ogrodzenie cmentarne', 'graveyard_fence', 16, 12, 0),
      makeProp('cz_fence_2', 'Ogrodzenie cmentarne', 'graveyard_fence', 17, 12, 0),
      makeProp('cz_sarc', 'Mogiła zbiorowa', 'sarcophagus', 22, 15, 0, { sizeX: 1, sizeY: 2, heightZ: 2 }),
      makeProp('cz_crow_1', 'Kruk cmentarny', 'perched_crow', 17, 11, 0, { blocksMovement: false }),
      makeProp('cz_loot', 'Skrytka przy murze', 'ground_loot', 26, 16, 0, { blocksMovement: false, interactive: true }),
      makeProp('skrytka_cmentarz_zbiorowy', 'Zamaskowana płyta przy murze cmentarnym (Sekretna skrytka)', 'chest', 14, 19, 0, { interactive: true })
    ],
    actors: [
      makeCapitalActor({ id: 'npc_grabarz_stolica', seed: 4571, name: 'Grabarz ze Stolicy', title: 'Cmentarz zbiorowy', x: 18, y: 16, dialogueId: 'rozstrzygniecie_cmentarz_bez_nazwisk' }),
      ...(opts?.cleared
        ? []
        : [
            makeCapitalActor({ id: 'enemy_cmentarz_1', seed: 4572, name: 'Włamywacz grobowy', title: 'Cmentarz zbiorowy', x: 25, y: 13, hostile: true, hp: 44, xpReward: 85 }),
            makeCapitalActor({ id: 'enemy_cmentarz_2', seed: 4573, name: 'Kieszonkowiec', title: 'Cmentarz zbiorowy', x: 27, y: 18, hostile: true, hp: 40, xpReward: 80 })
          ])
    ],
    ambientLightIntensity: 0.62,
    introLog: '⚰️ Cmentarz zbiorowy — rzędy świeżych mogił bez nazwisk przypominają o cenie wojny.'
  });
}

export function createPalacScene(): CustomSceneConfig {
  return buildCapitalDistrictScene({
    id: 'palac',
    name: 'Pałac cesarski',
    subtitle: 'Akt IVb — Dziedziniec tronowy i zejście do Lochu pod Pałacem',
    width: 38,
    height: 32,
    seed: 4517,
    primaryTerrain: 'sanctum_marble',
    secondaryTerrain: 'arcane_inlay',
    spawnX: 8,
    spawnY: 16,
    props: [
      makeProp('pal_p1', 'Kolumna pałacowa', 'pillar', 18, 10, 0, { heightZ: 3 }),
      makeProp('pal_p2', 'Kolumna pałacowa', 'pillar', 28, 10, 0, { heightZ: 3 }),
      makeProp('pal_p3', 'Kolumna pałacowa', 'pillar', 18, 22, 0, { heightZ: 3 }),
      makeProp('pal_p4', 'Kolumna pałacowa', 'pillar', 28, 22, 0, { heightZ: 3 }),
      makeProp('pal_tron', 'Zejście do Lochu pod Pałacem (Akt IVc)', 'runic_altar', 29, 16, 0, {
        sizeX: 2,
        sizeY: 1,
        heightZ: 2,
        interactive: true
      }),
      makeProp('pal_sztandar', 'Sztandar Cesarza', 'school_banner', 23, 12, 0, { heightZ: 2 }),
      makeProp('pal_sztandar_2', 'Sztandar Cesarza', 'school_banner', 23, 20, 0, { heightZ: 2 }),
      makeProp('pal_chest', 'Skrzynia Darów Dworskich', 'chest', 26, 20, 0, { interactive: true })
    ],
    actors: [
      makeCapitalActor({
        id: 'npc_cesarz',
        seed: 4581,
        name: 'Cesarz',
        title: 'Władca Ulfgrodu',
        x: 24,
        y: 16,
        direction: 4,
        dialogueId: 'cesarz'
      }),
      makeCapitalActor({ id: 'npc_gwardzista_pal_1', seed: 4582, name: 'Gwardzista Cesarski', title: 'Straż Pałacowa', x: 19, y: 12, dialogueId: 'gwardzista_palacu' }),
      makeCapitalActor({ id: 'npc_gwardzista_pal_2', seed: 4583, name: 'Gwardzista Cesarski', title: 'Straż Pałacowa', x: 19, y: 20, dialogueId: 'gwardzista_palacu' }),
      makeCapitalActor({ id: 'npc_gwardzista_pal_3', seed: 4584, name: 'Gwardzista Cesarski', title: 'Straż Pałacowa', x: 27, y: 12, dialogueId: 'gwardzista_palacu' }),
      makeCapitalActor({ id: 'npc_herold_palacu', seed: 4585, name: 'Herold Dworski', title: 'Kancelaria Pałacu', x: 15, y: 16, dialogueId: 'herold_palacu' })
    ],
    introLog: '👑 Pałac cesarski — marmurowa kolumnada prowadzi prosto przed oblicze Cesarza i zejście do Lochu.'
  });
}

export function createStareWodociagiScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildCapitalDistrictScene({
    id: 'stare_wodociagi',
    name: 'Stare wodociągi',
    subtitle: 'Akt IVb — Podziemne kanały pod Ulfgrodem',
    width: 36,
    height: 30,
    seed: 4518,
    primaryTerrain: 'dungeon_stone',
    secondaryTerrain: 'sewer_water',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('sw_sup_1', 'Podpora kanału', 'dungeon_support', 17, 12, 0, { heightZ: 2 }),
      makeProp('sw_sup_2', 'Podpora kanału', 'dungeon_support', 24, 18, 0, { heightZ: 2 }),
      makeProp('sw_chest', 'Skrytka kanałowa', 'chest', 27, 15, 0, { interactive: true }),
      makeProp('skrytka_stare_wodociagi', 'Krata przemytników w kanale (Sekretna skrytka)', 'chest', 14, 19, 0, { interactive: true })
    ],
    actors: opts?.cleared
      ? []
      : [
          makeCapitalActor({ id: 'enemy_wodociagi_1', seed: 4591, name: 'Upiór schodów', title: 'Stare wodociągi', x: 21, y: 13, hostile: true, hp: 48, xpReward: 95 }),
          makeCapitalActor({
            id: 'boss_kapitan_weszycieli',
            seed: 4592,
            name: 'Naczelnik Węszycieli Ulfgrodu',
            title: 'Mini-Boss — Dowódca Tajnej Straży',
            x: 24,
            y: 17,
            hostile: true,
            difficulty: 'very_hard',
            hp: 90,
            ap: 8,
            xpReward: 200,
            patrolPoints: [
              { x: 24, y: 17 },
              { x: 19, y: 17 },
              { x: 19, y: 13 },
              { x: 24, y: 13 }
            ]
          })
        ],
    ambientLightIntensity: 0.6,
    fogOfWarEnabled: true,
    introLog: '💧 Stare wodociągi — echo kroków odbija się od wilgotnych kamiennych sklepień.'
  });
}

export function createOpuszczonyKlasztorScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildCapitalDistrictScene({
    id: 'opuszczony_klasztor',
    name: 'Opuszczony klasztor',
    subtitle: 'Akt IVb — Zrujnowane opactwo nad rzeką',
    width: 36,
    height: 30,
    seed: 4519,
    primaryTerrain: 'mossy_cobble',
    secondaryTerrain: 'sanctum_marble',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('okl_sarc', 'Stary sarkofag', 'sarcophagus', 21, 14, 0, { sizeX: 1, sizeY: 2, heightZ: 2 }),
      makeProp('okl_shrine', 'Kapliczka Opactwa (Błogosławieństwo)', 'slavic_shrine', 15, 19, 0, { heightZ: 2, interactive: true }),
      makeProp('okl_chest', 'Relikwiarz klasztoru', 'chest', 27, 15, 0, { interactive: true }),
      makeProp('skrytka_opuszczony_klasztor', 'Zamknięta nisza w krypcie opactwa (Sekretna skrytka)', 'chest', 25, 20, 0, { interactive: true })
    ],
    actors: opts?.cleared
      ? []
      : [
          makeCapitalActor({ id: 'enemy_klasztor_1', seed: 4601, name: 'Upiór schodów', title: 'Opuszczony klasztor', x: 22, y: 13, hostile: true, hp: 50, xpReward: 95 }),
          makeCapitalActor({ id: 'enemy_klasztor_2', seed: 4602, name: 'Upiór schodów', title: 'Opuszczony klasztor', x: 24, y: 18, hostile: true, hp: 50, xpReward: 95 })
        ],
    ambientLightIntensity: 0.62,
    introLog: '⛪ Opuszczony klasztor — z pękniętych sklepień sypie się tynk, a w nawie krążą cienie.'
  });
}

/** Side-quest mini-location 1 (30×26): Piwnice Szklarzy (Set: Rękawice Mistrza Szklarzy + Pieczęć Skarbnika). */
export function createPiwniceSzklarzyScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildCapitalDistrictScene({
    id: 'piwnice_szklarzy',
    name: 'Piwnice Szklarzy',
    subtitle: 'Zlecenie poboczne — Skład ciemnego szkła i element setu Ulfgrodu',
    width: 30,
    height: 26,
    seed: 4621,
    primaryTerrain: 'dungeon_stone',
    secondaryTerrain: 'sewer_water',
    spawnX: 7,
    spawnY: 13,
    props: [
      makeProp('psz_crys', 'Kryształ szklarski', 'arcane_crystal', 18, 12, 0, { heightZ: 2 }),
      makeProp('psz_crates', 'Skrzynie ze szkłem', 'dungeon_crate', 15, 15, 0),
      makeProp('psz_chest', 'Kufer Mistrza Szklarzy (Set Ulfgrodu)', 'chest', 23, 13, 0, { interactive: true })
    ],
    actors: opts?.cleared
      ? []
      : [
          makeCapitalActor({ id: 'enemy_psz_1', seed: 4622, name: 'Cesarski węszyciel', title: 'Piwnice Szklarzy', x: 18, y: 11, hostile: true, hp: 46, xpReward: 90 }),
          makeCapitalActor({ id: 'enemy_psz_2', seed: 4623, name: 'Rzezimieszek z portu', title: 'Piwnice Szklarzy', x: 20, y: 16, hostile: true, hp: 44, xpReward: 85 })
        ],
    ambientLightIntensity: 0.6,
    fogOfWarEnabled: true,
    introLog: '🧤 Piwnice Szklarzy — w ciemnym składzie węszyciele pilnują kufra mistrza.'
  });
}

/** Side-quest mini-location 2 (30×26): Komora Śluz (Set: Płaszcz ze Starych Wodociągów + Kielich). */
export function createKomoraSluzScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildCapitalDistrictScene({
    id: 'komora_sluz',
    name: 'Komora Śluz',
    subtitle: 'Zlecenie poboczne — Skarbiec przemytników w wodociągach',
    width: 30,
    height: 26,
    seed: 4631,
    primaryTerrain: 'sewer_water',
    secondaryTerrain: 'dungeon_stone',
    spawnX: 7,
    spawnY: 13,
    props: [
      makeProp('ksl_p1', 'Kolumna śluzy', 'pillar', 15, 10, 0, { heightZ: 3 }),
      makeProp('ksl_p2', 'Kolumna śluzy', 'pillar', 22, 16, 0, { heightZ: 3 }),
      makeProp('ksl_chest', 'Skarbiec Przemytników (Set Ulfgrodu)', 'chest', 24, 13, 0, { interactive: true })
    ],
    actors: opts?.cleared
      ? []
      : [
          makeCapitalActor({ id: 'enemy_ksl_1', seed: 4632, name: 'Upiór schodów', title: 'Komora Śluz', x: 18, y: 11, hostile: true, hp: 50, xpReward: 95 }),
          makeCapitalActor({ id: 'enemy_ksl_2', seed: 4633, name: 'Upiór schodów', title: 'Komora Śluz', x: 21, y: 16, hostile: true, hp: 50, xpReward: 95 })
        ],
    ambientLightIntensity: 0.58,
    fogOfWarEnabled: true,
    introLog: '🌊 Komora Śluz — za zardzewiałymi kratami lśni przemytniczy skarbiec.'
  });
}

/**
 * Akt IVc (42×34): Loch pod pałacem — Boss #8 (Nieśpiący) & finał wątku cesarza (bunt / zamach / pęknięcie).
 */
export function createLochPodPalacemScene(opts?: { bossDefeated?: boolean }): CustomSceneConfig {
  const width = 42;
  const height = 34;
  const tiles = buildGrid(width, height, (x, y) => {
    const isBorder = x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2;
    const isChamber = x >= 18 && x <= 34 && y >= 10 && y <= 24;
    const isDrainChannel = !isChamber && (y <= 5 || y >= height - 6);
    const terrain: TileTerrainType = isChamber
      ? 'sanctum_marble'
      : isDrainChannel
        ? 'sewer_water'
        : 'dungeon_stone';
    return { z: isBorder ? 1 : 0, terrain, walkable: !isBorder };
  });

  const actors: ActorEntity[] = opts?.bossDefeated
    ? []
    : [
        makeCapitalActor({
          id: 'boss_niespiacy_straznik',
          seed: 4700,
          name: 'Nieśpiący',
          title: 'Boss Aktu IVc — Strażnik Lochu pod Pałacem',
          x: 26,
          y: 17,
          hostile: true,
          difficulty: 'very_hard',
          hp: 116,
          ap: 8,
          xpReward: 280,
          mainHand: 'weapon_sunblade_longsword',
          cloak: 'cloak_forest'
        }),
        makeCapitalActor({
          id: 'enemy_loch_upior_1',
          seed: 4701,
          name: 'Upiór schodów',
          title: 'Loch pod pałacem',
          x: 22,
          y: 13,
          hostile: true,
          hp: 50,
          xpReward: 95
        }),
        makeCapitalActor({
          id: 'enemy_loch_upior_2',
          seed: 4702,
          name: 'Upiór schodów',
          title: 'Loch pod pałacem',
          x: 22,
          y: 21,
          hostile: true,
          hp: 50,
          xpReward: 95
        })
      ];

  const map: IsometricWorldMap = {
    id: 'sanctum_dungeon' as MapId,
    name: 'Loch pod pałacem',
    subtitle: 'Akt IVc — Podziemia Ulfgrodu i rozstrzygnięcie losu cesarza',
    width,
    height,
    maxElevation: 2,
    tiles,
    props: [
      makeProp('loch_tron_ciszy', 'Komora Ciszy (Rozstrzygnięcie Losu Cesarza)', 'runic_altar', 31, 17, 0, {
        sizeX: 2,
        sizeY: 1,
        heightZ: 2,
        interactive: true
      }),
      makeProp('loch_p1', 'Kolumna lochu', 'pillar', 19, 11, 0, { heightZ: 3 }),
      makeProp('loch_p2', 'Kolumna lochu', 'pillar', 30, 11, 0, { heightZ: 3 }),
      makeProp('loch_p3', 'Kolumna lochu', 'pillar', 19, 23, 0, { heightZ: 3 }),
      makeProp('loch_p4', 'Kolumna lochu', 'pillar', 30, 23, 0, { heightZ: 3 }),
      makeProp('loch_sarc', 'Stary sarkofag dworski (Zbadaj)', 'sarcophagus', 14, 12, 0, { sizeX: 1, sizeY: 2, heightZ: 2, interactive: true }),
      makeProp('loch_kryjowka', 'Ukryte ognisko w niszy lochu (Odpoczynek i Obóz)', 'campfire', 12, 20, 0, { blocksMovement: false, interactive: true }),
      makeProp('oil_barrel_loch_1', 'Beczka oleju i oliwy (Łatwopalna)', 'dungeon_barrel', 20, 17, 0, { variant: 1, interactive: false }),
      makeProp('loch_chest', 'Skarbiec pod Pałacem', 'chest', 33, 17, 0, { interactive: true })
    ],
    lights: [
      { id: 'loch_l1', x: 26, y: 17, z: 1.0, color: { r: 120, g: 190, b: 255 }, radius: 9, intensity: 1.05, flickerSpeed: 1.5, enabled: true },
      { id: 'loch_l2', x: 11, y: 17, z: 1.0, color: { r: 255, g: 168, b: 84 }, radius: 6, intensity: 0.85, flickerSpeed: 2.2, enabled: true },
      { id: 'loch_l3', x: 19, y: 11, z: 1.0, color: { r: 255, g: 158, b: 78 }, radius: 5, intensity: 0.75, flickerSpeed: 2.0, enabled: true },
      { id: 'loch_l4', x: 19, y: 23, z: 1.0, color: { r: 255, g: 158, b: 78 }, radius: 5, intensity: 0.75, flickerSpeed: 1.8, enabled: true }
    ]
  };

  applyWorldDressing(map, {
    seed: 4700,
    spawnX: 8,
    spawnY: 17,
    actors,
    reservedPoints: [
      { x: 8, y: 17, radius: 4 },
      { x: 26, y: 17, radius: 7 }
    ],
    ruinsScatter: true,
    beltDepth: 2
  });

  return {
    id: 'loch_pod_palacem',
    map,
    spawnX: 8,
    spawnY: 17,
    actors,
    ambientLightIntensity: 0.34,
    fogOfWarEnabled: true,
    introLog: '⛓️ Loch pod pałacem — chłód starego kamienia i ciężki krok Nieśpiącego strzegącego Komory Ciszy.'
  };
}
