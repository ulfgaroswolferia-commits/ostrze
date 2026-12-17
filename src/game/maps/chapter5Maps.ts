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

function makeIslandActor(opts: {
  id: string;
  seed: number;
  name: string;
  title: string;
  x: number;
  y: number;
  direction?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  torso?: string;
  cloak?: string | null;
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
    head: null,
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
    z: 0,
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
    const hp = opts.hp ?? 52;
    const ap = opts.ap ?? 7;
    actor.combat = {
      hp,
      maxHp: hp,
      ap,
      maxAp: ap,
      proficiencies: createDefaultProficiencies(),
      isHostile: true,
      isAlive: true,
      xpReward: opts.xpReward ?? 95,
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

/** Akt V — Hub (44×36): Przystań Jarnowo. */
export function createPrzystanJarnowoScene(): CustomSceneConfig {
  const width = 44;
  const height = 36;
  const tiles = buildGrid(width, height, (x, y) => {
    const isBorder = x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2;
    const isHarborWater = y >= height - 5 && (x < 17 || x > 27);
    const onRoad =
      (Math.abs(x - 22) <= 2 && y >= 8 && y <= height - 3) ||
      (Math.abs(y - 18) <= 2 && x >= 8 && x <= width - 9);
    const patch = organicPatchNoise(x, y, 5001);
    let terrain: TileTerrainType = 'coastal_sand';
    if (isHarborWater) terrain = 'abyss_water';
    else if (onRoad) terrain = 'capital_cobble';
    else if (patch > 0.2) terrain = 'mossy_cobble';
    return { z: isBorder ? 1 : 0, terrain, walkable: !isBorder && !isHarborWater };
  });

  const props: WorldPropEntity[] = [
    makeProp('jar_kapitanat', 'Kapitanat Przystani (Odpoczynek)', 'slavic_cottage', 9, 11, 0, {
      sizeX: 3,
      sizeY: 2,
      heightZ: 3,
      variant: 12,
      blocksSight: true,
      interactive: true
    }),
    makeProp('jar_magazyn', 'Magazyn Prochowy Arsenału', 'slavic_cottage', 31, 11, 0, {
      sizeX: 3,
      sizeY: 2,
      heightZ: 3,
      variant: 4,
      blocksSight: true,
      interactive: true
    }),
    makeProp('jar_latarnia', 'Wieża Latarniana Przystani', 'watchtower', 21, 5, 0, {
      sizeX: 2,
      sizeY: 1,
      heightZ: 3,
      blocksSight: true
    }),
    makeProp('jar_studnia', 'Studnia Przystani', 'slavic_well', 17, 19, 0, { heightZ: 2 }),
    makeProp('jar_ognisko', 'Ognisko Portowe', 'campfire', 22, 20, 0, { blocksMovement: false, interactive: true }),
    makeProp('jar_kram', 'Kram Żeglarski (Sklep i Kuźnia Stoczni)', 'market_stall', 27, 21, 0, { sizeX: 2, sizeY: 1, heightZ: 2, interactive: true }),
    makeProp('jar_kapliczka', 'Kapliczka Morska Jarnowa (Błogosławieństwo)', 'slavic_shrine', 12, 18, 0, { heightZ: 2, interactive: true }),
    makeProp('jar_drogowskaz', 'Drogowskaz Wyspy Jarnowo (Mapa Świata)', 'travel_signpost', 22, 30, 0, {
      heightZ: 2,
      interactive: true
    }),
    makeProp('jar_tablica_zlecen', 'Tablica Zleceń Wyspiarzy', 'travel_signpost', 16, 25, 0, {
      heightZ: 2,
      variant: 1,
      interactive: true
    }),
    makeProp('jar_skrytka_szypra', 'Kufer Starego Szypra (Set Jarnowa)', 'chest', 11, 24, 0, {
      interactive: true
    }),
    makeProp('jar_beczki', 'Beczki z prochem', 'dungeon_barrel', 30, 16, 0, { variant: 1 }),
    makeProp('jar_skrzynie', 'Skrzynie okrętowe', 'dungeon_crate', 31, 17, 0),
    makeProp('jar_kruk_1', 'Kruk portowy', 'perched_crow', 18, 19, 0, { blocksMovement: false }),
    makeProp('jar_kruk_2', 'Kruk na beczkach', 'perched_crow', 30, 15, 0, { blocksMovement: false }),
    makeProp('jar_pomost', 'Pomost przystani', 'fallen_log', 26, 28, 0, { sizeX: 2, sizeY: 1, blocksMovement: false })
  ];

  const actors: ActorEntity[] = [
    makeIslandActor({
      id: 'npc_kapitan_przystani',
      seed: 5101,
      name: 'Kapitan Przystani',
      title: 'Przystań Jarnowo',
      x: 13,
      y: 14,
      direction: 2,
      dialogueId: 'kapitan_przystani'
    }),
    makeIslandActor({
      id: 'npc_stoczniowiec_hub',
      seed: 5102,
      name: 'Mistrz Stoczniowiec',
      title: 'Nabrzeże Przystani',
      x: 27,
      y: 23,
      direction: 5,
      dialogueId: 'stoczniowiec'
    }),
    makeIslandActor({
      id: 'npc_brygida_wyspa',
      seed: 5103,
      name: 'Brygida (na Jarnowie)',
      title: 'Badaczka gwiezdnego metalu',
      x: 20,
      y: 15,
      direction: 4,
      dialogueId: 'brygida_wyspa'
    }),
    makeIslandActor({
      id: 'npc_smyk_jarnowo',
      seed: 5104,
      name: 'Smyk (Przewodnik po Wyspie)',
      title: 'Przejście przez przystań',
      x: 15,
      y: 25,
      direction: 2,
      dialogueId: 'rozstrzygniecie_przejscie_smyka'
    }),
    makeIslandActor({
      id: 'npc_marynarz_jar_1',
      seed: 5105,
      name: 'Marynarz Floty',
      title: 'Nabrzeże Przystani',
      x: 19,
      y: 24,
      direction: 4,
      dialogueId: 'marynarz_jar_wiesci'
    }),
    makeIslandActor({
      id: 'npc_marynarz_jar_2',
      seed: 5106,
      name: 'Rybak z Jarnowa',
      title: 'Przystań Jarnowo',
      x: 30,
      y: 21,
      direction: 5,
      dialogueId: 'rybak_jar_wiesci'
    }),
    makeIslandActor({
      id: 'npc_wartownik_latarni',
      seed: 5107,
      name: 'Wartownik Latarni',
      title: 'Straż Przystani',
      x: 22,
      y: 9,
      direction: 4,
      dialogueId: 'wartownik_latarni_wiesci'
    }),
    makeIslandActor({
      id: 'npc_kupiec_jar',
      seed: 5108,
      name: 'Kupiec Żeglarski',
      title: 'Kram Przystani',
      x: 26,
      y: 22,
      direction: 4,
      dialogueId: 'kupiec_jar_wiesci'
    })
  ];

  const map: IsometricWorldMap = {
    id: 'slavic_village' as MapId,
    name: 'Przystań Jarnowo',
    subtitle: 'Akt V: Jarnowo — Port wyspiarzy przed Łysą Skałą',
    width,
    height,
    maxElevation: 2,
    tiles,
    props,
    lights: [
      { id: 'jar_l1', x: 22, y: 20, z: 0.8, color: { r: 255, g: 175, b: 80 }, radius: 7, intensity: 1.1, flickerSpeed: 3.0, enabled: true },
      { id: 'jar_l2', x: 21, y: 6, z: 2.0, color: { r: 255, g: 225, b: 145 }, radius: 9, intensity: 1.15, flickerSpeed: 1.2, enabled: true },
      { id: 'jar_l3', x: 11, y: 14, z: 1.0, color: { r: 255, g: 185, b: 95 }, radius: 6, intensity: 0.85, flickerSpeed: 2.0, enabled: true }
    ]
  };

  applyWorldDressing(map, {
    seed: 5001,
    spawnX: 22,
    spawnY: 28,
    actors,
    reservedPoints: [
      { x: 22, y: 28, radius: 4 },
      { x: 22, y: 18, radius: 7 }
    ],
    cliffSides: ['N'],
    forestSides: ['W', 'E'],
    beltDepth: 2
  });

  return {
    id: 'przystan_jarnowo',
    map,
    spawnX: 22,
    spawnY: 28,
    actors,
    ambientLightIntensity: 0.78,
    fogOfWarEnabled: false,
    introLog: '⚓ Przystań Jarnowo — słony wiatr znad morza miesza się z dymem wyspiarskich kuźni.'
  };
}

function buildIslandLocationScene(opts: {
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
    const onRoad = Math.abs(y - Math.round(height / 2 + Math.sin(x * 0.2) * 2)) <= 2;
    if (isWaterBank && !onRoad) {
      return { z: 0, terrain: 'abyss_water', walkable: false };
    }
    const patch = organicPatchNoise(x, y, seed);
    const terrain: TileTerrainType = onRoad
      ? 'dirt_path'
      : patch > 0
        ? primaryTerrain
        : secondaryTerrain;
    return { z: isBorder ? 1 : 0, terrain, walkable: !isBorder };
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
      { id: `${opts.id}_l1`, x: Math.round(width * 0.55), y: Math.round(height * 0.5), z: 1.0, color: { r: 120, g: 200, b: 255 }, radius: 6, intensity: 0.85, flickerSpeed: 1.5, enabled: true },
      { id: `${opts.id}_l2`, x: Math.min(width - 4, opts.spawnX + 4), y: opts.spawnY, z: 1.0, color: { r: 255, g: 175, b: 85 }, radius: 5, intensity: 0.8, flickerSpeed: 2.2, enabled: true }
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
    cliffSides: ['N', 'E'],
    forestSides: ['W'],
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

export function createStoczniaScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildIslandLocationScene({
    id: 'stocznia',
    name: 'Stocznia',
    subtitle: 'Akt V — Kadłuby okrętów i decyzja o arsenale prochu',
    width: 36,
    height: 30,
    seed: 5111,
    primaryTerrain: 'coastal_sand',
    secondaryTerrain: 'capital_cobble',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('st_warsztat', 'Hala Stoczni (Sklep i Kuźnia)', 'slavic_cottage', 18, 9, 0, { sizeX: 3, sizeY: 2, heightZ: 3, variant: 2, interactive: true }),
      makeProp('st_proch', 'Beczki Prochu Floty (Decyzja Epilogu)', 'dungeon_barrel', 22, 16, 0, { variant: 1, interactive: true }),
      makeProp('st_crates', 'Skrzynie z gwoździami', 'dungeon_crate', 16, 17, 0),
      makeProp('st_chest', 'Skrzynia cieśli', 'chest', 27, 14, 0, { interactive: true }),
      makeProp('skrytka_stocznia', 'Kuta skrzynia pod stępką okrętu (Sekretna skrytka)', 'chest', 14, 21, 0, { interactive: true })
    ],
    actors: [
      makeIslandActor({ id: 'npc_stocznia_gwozdzie', seed: 5121, name: 'Cieśla Stoczniowy', title: 'Stocznia', x: 17, y: 14, dialogueId: 'dostawa_gwozdzie_dla_stoczni' }),
      ...(opts?.cleared
        ? []
        : [
            makeIslandActor({ id: 'enemy_stocznia_1', seed: 5122, name: 'Szabrownik prochu', title: 'Szopa prochowa', x: 26, y: 18, hostile: true, hp: 52, xpReward: 95 }),
            makeIslandActor({ id: 'enemy_stocznia_2', seed: 5123, name: 'Szabrownik prochu', title: 'Szopa prochowa', x: 28, y: 15, hostile: true, hp: 50, xpReward: 95 })
          ])
    ],
    introLog: '⛵ Stocznia — zapach świeżej sosny, smoły i zapas beczek prochu dla floty.'
  });
}

export function createKuznieScene(): CustomSceneConfig {
  return buildIslandLocationScene({
    id: 'kuznie',
    name: 'Kuźnie wyspiarzy',
    subtitle: 'Akt V — Kuźnie Ragnara produkujące rusznice',
    width: 36,
    height: 30,
    seed: 5112,
    primaryTerrain: 'dungeon_stone',
    secondaryTerrain: 'mossy_cobble',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('kuz_budynek', 'Kuźnia Ragnara (Sklep Kowalski)', 'slavic_cottage', 19, 9, 0, { sizeX: 3, sizeY: 2, heightZ: 3, variant: 4, interactive: true }),
      makeProp('kuz_kowadlo', 'Piece Rusznikarskie (Decyzja Epilogu)', 'runic_altar', 22, 16, 0, { sizeX: 2, sizeY: 1, heightZ: 2, interactive: true }),
      makeProp('kuz_chest', 'Skrzynia kowalska', 'chest', 27, 15, 0, { interactive: true })
    ],
    actors: [
      makeIslandActor({ id: 'npc_kowal_wyspy', seed: 5131, name: 'Kowal Ragnar', title: 'Kuźnie wyspiarzy', x: 19, y: 14, dialogueId: 'kowal_wyspy' }),
      makeIslandActor({ id: 'npc_czeladnik_ragnara', seed: 5132, name: 'Czeladnik Kuźni', title: 'Sprawa rusznic wyspiarzy', x: 15, y: 17, dialogueId: 'rozstrzygniecie_kowal_i_rusznice' })
    ],
    introLog: '⚒️ Kuźnie wyspiarzy — ciężkie młoty biją bez przerwy, wykuwając kolejne lufy rusznic.'
  });
}

export function createCmentarzLodziScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildIslandLocationScene({
    id: 'cmentarz_lodzi',
    name: 'Cmentarz Łodzi',
    subtitle: 'Akt V — Spalone kadłuby na kamienistej plaży',
    width: 36,
    height: 30,
    seed: 5113,
    primaryTerrain: 'coastal_sand',
    secondaryTerrain: 'war_mud',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('cl_wrak', 'Rozbity kadłub łodzi', 'fallen_log', 19, 13, 0, { sizeY: 2 }),
      makeProp('oil_barrel_cmentarz_lodzi_1', 'Beczka ze smołą szkutniczą (Łatwopalna)', 'dungeon_barrel', 21, 16, 0, { variant: 1, interactive: false }),
      makeProp('cl_crow', 'Kruk na wraku', 'perched_crow', 19, 12, 0, { blocksMovement: false }),
      makeProp('cl_chest', 'Skrzynia z rozbitej łodzi', 'chest', 27, 15, 0, { interactive: true }),
      makeProp('skrytka_cmentarz_lodzi', 'Skrzynia nawigatora pod stępką (Sekretna skrytka)', 'chest', 14, 19, 0, { interactive: true })
    ],
    actors: [
      makeIslandActor({ id: 'npc_rybak_wrakow', seed: 5149, name: 'Stary Rybak przy Łodzi', title: 'Łódź bez załogi', x: 12, y: 14, dialogueId: 'rozstrzygniecie_lodz_bez_zalogi' }),
      ...(opts?.cleared
        ? []
        : [
            makeIslandActor({
              id: 'enemy_cl_1',
              seed: 5141,
              name: 'Szabrownik wraków',
              title: 'Cmentarz Łodzi',
              x: 22,
              y: 13,
              hostile: true,
              hp: 52,
              xpReward: 95,
              patrolPoints: [
                { x: 22, y: 13 },
                { x: 22, y: 18 },
                { x: 18, y: 18 },
                { x: 18, y: 12 }
              ]
            }),
            makeIslandActor({ id: 'enemy_cl_2', seed: 5142, name: 'Szabrownik wraków', title: 'Cmentarz Łodzi', x: 24, y: 18, hostile: true, hp: 52, xpReward: 95 })
          ])
    ],
    introLog: '⚓ Cmentarz Łodzi — żebra starych łodzi sterczą z piasku jak ości wieloryba.'
  });
}

export function createObozHetmanaScene(): CustomSceneConfig {
  return buildIslandLocationScene({
    id: 'oboz_hetmana',
    name: 'Obóz hetmana',
    subtitle: 'Akt V — Kwatera Hetmana Skjeldomira',
    width: 38,
    height: 32,
    seed: 5114,
    primaryTerrain: 'forest_grass',
    secondaryTerrain: 'mossy_cobble',
    spawnX: 8,
    spawnY: 16,
    props: [
      makeProp('oh_namiot', 'Namiot Hetmana Skjeldomira', 'ranger_tent', 21, 12, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('oh_namiot_2', 'Namiot Straży Hetmana', 'ranger_tent', 15, 11, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('oh_namiot_3', 'Namiot Zwiadowców', 'ranger_tent', 26, 19, 0, { sizeX: 2, sizeY: 1, heightZ: 2 }),
      makeProp('oh_banner', 'Sztandar Jarnowian', 'school_banner', 24, 12, 0, { heightZ: 2 }),
      makeProp('oh_manekin', 'Manekin ćwiczebny', 'training_dummy', 15, 19, 0),
      makeProp('oh_camp', 'Ognisko obozu (Obóz i Warzenie)', 'campfire', 20, 18, 0, { blocksMovement: false, interactive: true }),
      makeProp('oh_chest', 'Skrzynia sztabowa', 'chest', 28, 16, 0, { interactive: true })
    ],
    actors: [
      makeIslandActor({ id: 'npc_hetman', seed: 5151, name: 'Hetman Skjeldomir', title: 'Wódz Jarnowa', x: 21, y: 15, dialogueId: 'hetman' }),
      makeIslandActor({ id: 'npc_gwardzista_hetmana_1', seed: 5152, name: 'Gwardzista Jarnowa', title: 'Straż Hetmana', x: 18, y: 14, dialogueId: 'gwardzista_hetmana' }),
      makeIslandActor({
        id: 'npc_gwardzista_hetmana_2',
        seed: 5153,
        name: 'Wartownik Obozu',
        title: 'Patrol Hetmana',
        x: 24,
        y: 17,
        dialogueId: 'gwardzista_hetmana',
        patrolPoints: [
          { x: 24, y: 17 },
          { x: 24, y: 21 },
          { x: 17, y: 21 },
          { x: 17, y: 17 }
        ]
      }),
      makeIslandActor({ id: 'npc_zwiadowca_hetmana', seed: 5154, name: 'Zwiadowca z Wybrzeża', title: 'Obóz Hetmana', x: 14, y: 16, dialogueId: 'gwardzista_hetmana' })
    ],
    introLog: '🚩 Obóz hetmana — przed głównym namiotem powiewa sztandar wyspiarzy.'
  });
}

export function createDomCzarnegoSzklaScene(opts?: { bossDefeated?: boolean }): CustomSceneConfig {
  return buildIslandLocationScene({
    id: 'dom_czarnego_szkla',
    name: 'Dom z Czarnego Szkła',
    subtitle: 'Akt V — Monolity i Boss: Strażnik Czarnego Szkła',
    width: 38,
    height: 32,
    seed: 5115,
    primaryTerrain: 'black_glass',
    secondaryTerrain: 'arcane_inlay',
    spawnX: 8,
    spawnY: 16,
    props: [
      makeProp('dcs_monolit', 'Monolit Czarnego Szkła', 'runic_altar', 27, 16, 0, { sizeX: 2, sizeY: 1, heightZ: 2, interactive: true }),
      makeProp('dcs_crys_1', 'Czarny kryształ', 'arcane_crystal', 21, 11, 0, { heightZ: 2 }),
      makeProp('dcs_crys_2', 'Czarny kryształ', 'arcane_crystal', 21, 21, 0, { heightZ: 2, variant: 1 }),
      makeProp('dcs_crys_3', 'Czarny kryształ', 'arcane_crystal', 28, 11, 0, { heightZ: 2 }),
      makeProp('dcs_crys_4', 'Czarny kryształ', 'arcane_crystal', 28, 21, 0, { heightZ: 2, variant: 1 }),
      makeProp('dcs_p1', 'Monolit obronny', 'pillar', 16, 12, 0, { heightZ: 3 }),
      makeProp('dcs_p2', 'Monolit obronny', 'pillar', 16, 20, 0, { heightZ: 3 }),
      makeProp('oil_barrel_dcs_1', 'Amfora z czarną naftą (Łatwopalna)', 'dungeon_barrel', 19, 16, 0, { variant: 1, interactive: false }),
      makeProp('dcs_shrine', 'Stary Kamień Ochronny (Błogosławieństwo)', 'slavic_shrine', 11, 13, 0, { heightZ: 2, interactive: true }),
      makeProp('dcs_chest', 'Relikwiarz Czarnego Szkła', 'chest', 30, 16, 0, { interactive: true })
    ],
    actors: opts?.bossDefeated
      ? []
      : [
          makeIslandActor({
            id: 'boss_straznik_czarnego_szkla',
            seed: 5200,
            name: 'Strażnik Czarnego Szkła',
            title: 'Boss Aktu V — Dom z Czarnego Szkła',
            x: 24,
            y: 16,
            hostile: true,
            difficulty: 'very_hard',
            hp: 126,
            ap: 8,
            xpReward: 310,
            mainHand: 'weapon_sunblade_longsword',
            cloak: 'cloak_forest'
          }),
          makeIslandActor({
            id: 'enemy_dcs_sluga_1',
            seed: 5201,
            name: 'Sługa Wiru',
            title: 'Dom z Czarnego Szkła',
            x: 21,
            y: 13,
            hostile: true,
            hp: 54,
            xpReward: 100,
            patrolPoints: [
              { x: 21, y: 13 },
              { x: 18, y: 13 },
              { x: 18, y: 19 },
              { x: 21, y: 19 }
            ]
          }),
          makeIslandActor({ id: 'enemy_dcs_sluga_2', seed: 5202, name: 'Sługa Wiru', title: 'Dom z Czarnego Szkła', x: 21, y: 19, hostile: true, hp: 54, xpReward: 100 })
        ],
    ambientLightIntensity: 0.6,
    introLog: '🖤 Dom z Czarnego Szkła — idealnie gładkie ściany odbijają blask nieba i sylwetkę Strażnika.'
  });
}

export function createWrakiFlotyScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildIslandLocationScene({
    id: 'wraki_floty',
    name: 'Wraki floty',
    subtitle: 'Akt V — Zniszczone okręty na skałach wybrzeża',
    width: 36,
    height: 30,
    seed: 5116,
    primaryTerrain: 'coastal_sand',
    secondaryTerrain: 'black_glass',
    spawnX: 8,
    spawnY: 15,
    props: [
      makeProp('wf_log', 'Maszt okrętowy', 'fallen_log', 20, 14, 0, { sizeY: 2 }),
      makeProp('oil_barrel_wraki_floty_1', 'Beczka ze smołą okrętową (Łatwopalna)', 'dungeon_barrel', 22, 16, 0, { variant: 1, interactive: false }),
      makeProp('wf_chest', 'Skrzynia admiralska', 'chest', 27, 15, 0, { interactive: true }),
      makeProp('skrytka_wraki_floty', 'Zapieczętowany kufer kapitański (Sekretna skrytka)', 'chest', 14, 19, 0, { interactive: true })
    ],
    actors: opts?.cleared
      ? []
      : [
          makeIslandActor({
            id: 'enemy_wf_1',
            seed: 5161,
            name: 'Jarnowski strzelec',
            title: 'Wraki floty',
            x: 22,
            y: 13,
            hostile: true,
            hp: 54,
            xpReward: 100,
            patrolPoints: [
              { x: 22, y: 13 },
              { x: 18, y: 13 },
              { x: 18, y: 18 },
              { x: 22, y: 18 }
            ]
          }),
          makeIslandActor({
            id: 'boss_korsarz_wrakow',
            seed: 5162,
            name: 'Bosman Wraków',
            title: 'Mini-Boss — Król Szabrowników',
            x: 24,
            y: 18,
            hostile: true,
            difficulty: 'very_hard',
            hp: 98,
            ap: 8,
            xpReward: 230,
            mainHand: 'weapon_iron_longsword'
          })
        ],
    introLog: '🌊 Wraki floty — fale rozbijają się o postrzępione burty dawnej armady.'
  });
}

export function createLysaSkalaScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildIslandLocationScene({
    id: 'lysa_skala',
    name: 'Łysa Skała',
    subtitle: 'Akt V — Grań przed finałowym wejściem w Wir (Akt VI)',
    width: 38,
    height: 32,
    seed: 5117,
    primaryTerrain: 'black_glass',
    secondaryTerrain: 'crater_metal',
    spawnX: 8,
    spawnY: 16,
    props: [
      makeProp('ls_brama', 'Brama Wiru — Wejście do Finału (Akt VI)', 'runic_altar', 28, 16, 0, {
        sizeX: 2,
        sizeY: 1,
        heightZ: 2,
        interactive: true
      }),
      makeProp('ls_crys_1', 'Kryształ Wiru', 'arcane_crystal', 24, 12, 0, { heightZ: 2 }),
      makeProp('ls_crys_2', 'Kryształ Wiru', 'arcane_crystal', 24, 20, 0, { heightZ: 2, variant: 1 }),
      makeProp('ls_crys_3', 'Kryształ Wiru', 'arcane_crystal', 18, 11, 0, { heightZ: 2 }),
      makeProp('ls_crys_4', 'Kryształ Wiru', 'arcane_crystal', 18, 21, 0, { heightZ: 2, variant: 1 }),
      makeProp('ls_p1', 'Monolit grani', 'pillar', 15, 12, 0, { heightZ: 3 }),
      makeProp('ls_p2', 'Monolit grani', 'pillar', 15, 20, 0, { heightZ: 3 }),
      makeProp('ls_ognisko', 'Ognisko Ostatniej Nocy (Obóz i Warzenie)', 'campfire', 12, 16, 0, { blocksMovement: false, interactive: true }),
      makeProp('ls_kapliczka', 'Kapliczka Przodków przed Wirem (Błogosławieństwo)', 'slavic_shrine', 12, 12, 0, { heightZ: 2, interactive: true }),
      makeProp('ls_skrzynia', 'Skrzynia Zaopatrzenia Ekspedycji', 'chest', 13, 20, 0, { interactive: true }),
      makeProp('skrytka_lysa_skala', 'Szczelina ofiarna pod progiem Łysej Skały (Sekretna skrytka)', 'chest', 16, 23, 0, { interactive: true })
    ],
    actors: [
      makeIslandActor({
        id: 'npc_zwiadowca_lysa_skala',
        seed: 5118,
        name: 'Zwiadowca Ekspedycji',
        title: 'Ostatni posterunek przed Wirem',
        x: 11,
        y: 17,
        dialogueId: 'zwiadowca_lysa_skala'
      }),
      ...(opts?.cleared
        ? []
        : [
            makeIslandActor({ id: 'enemy_lysa_1', seed: 5171, name: 'Sługa Wiru', title: 'Straż progu Łysej Skały', x: 22, y: 14, hostile: true, hp: 56, xpReward: 110 }),
            makeIslandActor({ id: 'enemy_lysa_2', seed: 5172, name: 'Sługa Wiru', title: 'Straż progu Łysej Skały', x: 22, y: 18, hostile: true, hp: 56, xpReward: 110 })
          ])
    ],
    ambientLightIntensity: 0.44,
    introLog: '🌀 Łysa Skała — nad szczytem niebo wygina się w cichy wir światła. Za Bramą czeka finał.'
  });
}

/** Side-quest mini-location 1 (30×26): Jaskinia Szypra (Set: Buty Morskie z Jarnowa + Bursztynowy Kompas). */
export function createJaskiniaSzypraScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildIslandLocationScene({
    id: 'jaskinia_szypra',
    name: 'Jaskinia Szypra',
    subtitle: 'Zlecenie poboczne — Nadbrzeżna grota i Buty Morskie z Jarnowa',
    width: 30,
    height: 26,
    seed: 5121,
    primaryTerrain: 'dungeon_stone',
    secondaryTerrain: 'sewer_water',
    spawnX: 7,
    spawnY: 13,
    props: [
      makeProp('jsz_well', 'Słodkie źródło w grocie', 'slavic_well', 12, 18, 0, { heightZ: 2 }),
      makeProp('jsz_camp', 'Wygasłe ognisko przemytników (Obóz)', 'campfire', 11, 13, 0, { blocksMovement: false, interactive: true }),
      makeProp('oil_barrel_jsz_1', 'Beczka ze smołą szypra (Łatwopalna)', 'dungeon_barrel', 17, 13, 0, { variant: 1, interactive: false }),
      makeProp('jsz_sup', 'Stara podpora groty', 'dungeon_support', 15, 10, 0, { heightZ: 2 }),
      makeProp('jsz_chest', 'Skrzynia Szypra (Set Jarnowa)', 'chest', 23, 13, 0, { interactive: true })
    ],
    actors: opts?.cleared
      ? []
      : [
          makeIslandActor({ id: 'enemy_jsz_1', seed: 5122, name: 'Szabrownik wraków', title: 'Jaskinia Szypra', x: 18, y: 11, hostile: true, hp: 52, xpReward: 95 }),
          makeIslandActor({ id: 'enemy_jsz_2', seed: 5123, name: 'Szabrownik wraków', title: 'Jaskinia Szypra', x: 20, y: 16, hostile: true, hp: 52, xpReward: 95 })
        ],
    ambientLightIntensity: 0.6,
    fogOfWarEnabled: true,
    introLog: '🧭 Jaskinia Szypra — w głębi groty połyskuje okuty kufer żeglarski.'
  });
}

/** Side-quest mini-location 2 (30×26): Rafy Wraków (Set: Pas Kapitana Floty + Czarna Perła). */
export function createRafyWrakowScene(opts?: { cleared?: boolean }): CustomSceneConfig {
  return buildIslandLocationScene({
    id: 'rafy_wrakow',
    name: 'Rafy Wraków',
    subtitle: 'Zlecenie poboczne — Mielizna sług Wiru i Pas Kapitana Floty',
    width: 30,
    height: 26,
    seed: 5131,
    primaryTerrain: 'coastal_sand',
    secondaryTerrain: 'black_glass',
    spawnX: 7,
    spawnY: 13,
    props: [
      makeProp('rw_crys', 'Kryształ na rafie', 'arcane_crystal', 18, 13, 0, { heightZ: 2 }),
      makeProp('rw_log_1', 'Szczątki kadłuba', 'fallen_log', 14, 11, 0, { sizeY: 2 }),
      makeProp('rw_log_2', 'Szczątki masztu', 'fallen_log', 20, 17, 0, { sizeY: 2 }),
      makeProp('rw_loot', 'Wyrzucony bagaż morski', 'ground_loot', 14, 16, 0, { blocksMovement: false, interactive: true }),
      makeProp('rw_chest', 'Kufer Kapitana Floty (Set Jarnowa)', 'chest', 24, 13, 0, { interactive: true })
    ],
    waterEdge: 'S',
    actors: opts?.cleared
      ? []
      : [
          makeIslandActor({ id: 'enemy_rw_1', seed: 5132, name: 'Sługa Wiru', title: 'Rafy Wraków', x: 18, y: 11, hostile: true, hp: 56, xpReward: 105 }),
          makeIslandActor({
            id: 'enemy_rw_2',
            seed: 5133,
            name: 'Sługa Wiru',
            title: 'Rafy Wraków',
            x: 21,
            y: 16,
            hostile: true,
            hp: 56,
            xpReward: 105,
            patrolPoints: [
              { x: 21, y: 16 },
              { x: 17, y: 16 },
              { x: 17, y: 12 },
              { x: 21, y: 12 }
            ]
          })
        ],
    ambientLightIntensity: 0.62,
    introLog: '🦪 Rafy Wraków — między skałami połyskują szczątki flagowego okrętu i sylwetki Sług Wiru.'
  });
}
