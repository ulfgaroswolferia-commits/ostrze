import { generateRandomCharacterRecipe } from '@ulf/assets/characterBakery';
import { IsometricWorldMap, MapId, TileCell, TileTerrainType } from '@ulf/core/worldMap';

type DemoMapProp = IsometricWorldMap['props'][number];
type DemoMapLight = IsometricWorldMap['lights'][number];
import { createDefaultProficiencies } from '@ulf/rpg/combatSystem';
import { ActorEntity } from '@ulf/rpg/gameLoop';
import {
  SHOWCASE_DUEL_WOLF_A_ID,
  SHOWCASE_DUEL_WOLF_B_ID
} from '../game/maps/modelShowcaseMap';

export interface Demo3DSceneConfig {
  map: IsometricWorldMap;
  spawnX: number;
  spawnY: number;
  actors: ActorEntity[];
  ambientLightIntensity: number;
}

function makeShowcaseWolf(opts: {
  id: string;
  seed: number;
  name: string;
  title: string;
  x: number;
  y: number;
  z: number;
  direction: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  hostile?: boolean;
  hp?: number;
  isFallenCorpse?: boolean;
  patrolPoints?: Array<{ x: number; y: number }>;
}): ActorEntity {
  const recipe = generateRandomCharacterRecipe(opts.seed, opts.id);
  recipe.name = opts.name;
  recipe.title = opts.title;
  recipe.equipment = {
    head: null,
    torso: 'torso_przeszywanica',
    cloak: null,
    legs: 'legs_leather_boots',
    mainHand: null,
    offHand: null
  };

  const actor: ActorEntity = {
    id: opts.id,
    recipe,
    x: opts.x + 0.5,
    y: opts.y + 0.5,
    z: opts.z,
    tileX: opts.x,
    tileY: opts.y,
    direction: opts.direction,
    isMoving: false,
    animFrame: 0,
    animTimer: 0,
    path: [],
    isFallenCorpse: opts.isFallenCorpse,
    patrolPoints: opts.patrolPoints,
    patrolIndex: opts.patrolPoints ? 0 : undefined,
    patrolWaitTimer: opts.patrolPoints ? 0.45 : undefined
  };

  if (opts.hostile) {
    const hp = opts.hp ?? 35;
    actor.combat = {
      hp,
      maxHp: hp,
      ap: 6,
      maxAp: 6,
      proficiencies: createDefaultProficiencies(),
      isHostile: true,
      isAlive: true,
      xpReward: 25,
      lootTable: [],
      difficulty: 'normal',
      aggroRadius: 4,
      dazedHeadTurns: 0,
      crippledLegsTurns: 0,
      defending: false,
      customArmorBonus: 0
    };
  }

  return actor;
}

/**
 * 3× larger (38×38 = 1444 tiles vs 22×22 = 484 tiles) standalone 3D Character Model Showcase Map.
 *
 * Central arena preserves ALL 10 original showcase wolves & choreographies verbatim,
 * surrounded by 4 rich painterly districts showcasing all 6 seamless terrains and best props:
 * - North: Szkoła Ostrzy Manor, Karczma & Kuźnia cobblestone courtyard
 * - East: Ancient Dungeon Stone & Sanctum Marble Runic Shrine with cyan crystal lighting
 * - West: Stary Młyn, Birch/Pine Forest Trails & Scout Camp with campfire
 * - South: Sparring Ring, Watchtower & Brama Szlaku southern boulevard
 */
export function createDemo3DShowcaseScene(): Demo3DSceneConfig {
  const width = 38;
  const height = 38;
  const OX = 8; // Central arena offset X (original 22x22 -> x: 8..29)
  const OY = 8; // Central arena offset Y (original 22x22 -> y: 8..29)
  const tiles: TileCell[][] = [];

  for (let y = 0; y < height; y++) {
    const row: TileCell[] = [];
    for (let x = 0; x < width; x++) {
      const isOuterBorder = x === 0 || y === 0 || x === width - 1 || y === height - 1;

      // Central arena (exact original layout shifted by +8, +8)
      const isNorthTerrace = y >= OY + 2 && y <= OY + 4 && x >= OX + 6 && x <= OX + 15;
      const isCentralSquare = x >= OX + 6 && x <= OX + 16 && y >= OY + 6 && y <= OY + 14;
      const isCobblePad = x >= OX + 8 && x <= OX + 13 && y >= OY + 8 && y <= OY + 12;
      const isSouthSparringRing = x >= OX + 8 && x <= OX + 13 && y >= OY + 16 && y <= OY + 19;

      // 4 Surrounding Scenic Districts + Connecting Roads
      const isNorthCourtyard = y >= 2 && y <= 8 && x >= 8 && x <= 29;
      const isNorthManorDais = y >= 2 && y <= 5 && x >= 13 && x <= 24;
      const isEastRuins = x >= 29 && x <= 35 && y >= 11 && y <= 26;
      const isEastMarbleSanctum = x >= 31 && x <= 34 && y >= 15 && y <= 22;
      const isWestForestGlade = x >= 2 && x <= 8 && y >= 11 && y <= 27;
      const isSouthBoulevard = y >= 29 && y <= 35 && x >= 14 && x <= 23;

      // Scenic connecting paths (N-S, E-W, and outer forest loop)
      const isNSRoad = x >= 17 && x <= 19 && y >= 6 && y <= 35;
      const isEWRoad = y >= 17 && y <= 19 && x >= 5 && x <= 31;
      const isOuterLoop =
        ((x === 6 || x === 7) && y >= 7 && y <= 30) ||
        ((y === 7 || y === 8) && x >= 6 && x <= 30) ||
        ((x === 28 || x === 29) && y >= 7 && y <= 30) ||
        ((y === 30 || y === 31) && x >= 6 && x <= 29);

      let terrain: TileTerrainType = 'forest_grass';
      let z = 0;
      let walkable = true;

      if (isOuterBorder) {
        z = 1;
        terrain = 'forest_soil';
        walkable = false;
      } else if (isEastMarbleSanctum) {
        z = 1;
        terrain = 'sanctum_marble';
      } else if (isEastRuins) {
        terrain = 'dungeon_stone';
      } else if (isNorthManorDais) {
        z = 1;
        terrain = 'mossy_cobble';
      } else if (isNorthTerrace) {
        z = 1;
        terrain = 'mossy_cobble';
      } else if (isCobblePad || isNorthCourtyard) {
        terrain = 'mossy_cobble';
      } else if (isSouthSparringRing) {
        terrain = 'forest_soil';
      } else if (isCentralSquare || isNSRoad || isEWRoad || isSouthBoulevard || isOuterLoop) {
        terrain = 'dirt_path';
      } else if (isWestForestGlade && (x + y) % 3 === 0) {
        terrain = 'forest_soil';
      }

      row.push({ x, y, z, terrain, walkable });
    }
    tiles.push(row);
  }

  const prop = (
    id: string,
    name: string,
    kind: DemoMapProp['kind'],
    x: number,
    y: number,
    opts?: Partial<DemoMapProp>
  ): DemoMapProp => ({
    id,
    name,
    kind,
    x,
    y,
    z: tiles[y]?.[x]?.z ?? 0,
    sizeX: 1,
    sizeY: 1,
    heightZ: 2,
    blocksMovement: true,
    blocksSight: false,
    interactive: false,
    ...opts
  });

  const props: DemoMapProp[] = [
    // === CENTRAL ARENA (original showcase props shifted by +8, +8) ===
    prop('showcase_campfire', 'Ognisko Poligonu (Światło Dynamiczne)', 'campfire', OX + 17, OY + 10, {
      heightZ: 1,
      interactive: true,
      linkedLightId: 'light_showcase_fire'
    }),
    prop('showcase_well', 'Studnia Słowiańska', 'slavic_well', OX + 3, OY + 9, { heightZ: 1 }),
    prop('showcase_dummy', 'Kukła Ćwiczebna (1.8 m)', 'training_dummy', OX + 5, OY + 13, { variant: 0 }),
    prop('showcase_oak', 'Brzoza Centralna', 'ancient_oak', OX + 3, OY + 3, { heightZ: 3, blocksSight: true }),
    prop('showcase_pine', 'Sosna Centralna', 'pine_tree', OX + 18, OY + 3, { heightZ: 3, blocksSight: true }),

    // === NORTH DISTRICT: DZIEDZINIEC SZKOŁY OSTRZY, KARCZMA & KUŹNIA ===
    prop('brzezina_dwor_szkoly', 'Dwór Szkoły Ostrzy', 'slavic_cottage', 18, 3, {
      sizeX: 3,
      sizeY: 2,
      heightZ: 3,
      blocksSight: true
    }),
    prop('wb_karczma', 'Karczma Pod Czarnym Krukiem', 'slavic_cottage', 27, 4, {
      sizeX: 2,
      sizeY: 2,
      heightZ: 3,
      blocksSight: true
    }),
    prop('wb_kuznia', 'Kuźnia Zbycha', 'slavic_cottage', 10, 4, {
      sizeX: 2,
      sizeY: 2,
      heightZ: 2,
      blocksSight: true
    }),
    prop('demo_banner_l', 'Sztandar Szkoły Ostrzy', 'school_banner', 15, 6),
    prop('demo_banner_r', 'Sztandar Szkoły Ostrzy', 'school_banner', 21, 6),
    prop('demo_market_stall', 'Stragan Kupiecki', 'market_stall', 23, 6),
    prop('wb_woz_ostromira', 'Wóz Kupiecki', 'trakt_woz' as DemoMapProp['kind'], 12, 7, { sizeX: 2, sizeY: 1 }),
    prop('demo_torch_n1', 'Pochodnia Dziedzińca', 'torch_sconce', 16, 8, { linkedLightId: 'light_north_1' }),
    prop('demo_torch_n2', 'Pochodnia Dziedzińca', 'torch_sconce', 21, 8, { linkedLightId: 'light_north_2' }),
    prop('demo_dummy_n', 'Kukła Treningowa', 'training_dummy', 13, 6, { variant: 1 }),

    // === EAST DISTRICT: MARMUROWE SANKTUARIUM & RUINY ===
    prop('demo_altar', 'Ołtarz Runiczny', 'runic_altar', 33, 18, { heightZ: 2 }),
    prop('demo_pillar_1', 'Filar Kamienny', 'pillar', 31, 15, { heightZ: 3 }),
    prop('demo_pillar_2', 'Filar Kamienny', 'pillar', 34, 15, { heightZ: 3 }),
    prop('demo_pillar_3', 'Filar Kamienny', 'pillar', 31, 22, { heightZ: 3 }),
    prop('demo_pillar_4', 'Filar Kamienny', 'pillar', 34, 22, { heightZ: 3 }),
    prop('demo_crystal_1', 'Kryształ Runiczny (Światło Zimne)', 'arcane_crystal', 32, 16, {
      linkedLightId: 'light_crystal_1'
    }),
    prop('demo_crystal_2', 'Kryształ Runiczny (Światło Zimne)', 'arcane_crystal', 32, 21, {
      linkedLightId: 'light_crystal_2'
    }),
    prop('demo_sarcophagus', 'Stary Sarkofag', 'sarcophagus', 33, 12, { heightZ: 1 }),
    prop('demo_grave_fence_1', 'Płot Cmentarny', 'graveyard_fence', 30, 12, { heightZ: 1 }),
    prop('demo_grave_fence_2', 'Płot Cmentarny', 'graveyard_fence', 30, 25, { heightZ: 1 }),
    prop('demo_dead_tree_e1', 'Martwe Drzewo', 'dead_tree', 35, 11, { heightZ: 3 }),
    prop('demo_dead_tree_e2', 'Martwe Drzewo', 'dead_tree', 35, 26, { heightZ: 3 }),

    // === WEST DISTRICT: STARY MŁYN, OBÓZ ZWIADOWCÓW & LAS ===
    prop('mlyn_budynek', 'Stary Młyn', 'slavic_cottage', 3, 14, {
      sizeX: 2,
      sizeY: 2,
      heightZ: 3,
      blocksSight: true
    }),
    prop('demo_tent_1', 'Namiot Zwiadowców', 'ranger_tent', 4, 22, { sizeX: 2, sizeY: 1 }),
    prop('demo_camp_fire_w', 'Ognisko Zwiadowców', 'campfire', 5, 24, {
      heightZ: 1,
      interactive: true,
      linkedLightId: 'light_west_camp'
    }),
    prop('demo_shrine_w', 'Przydrożna Kapliczka', 'slavic_shrine', 8, 16),
    prop('demo_signpost_w', 'Drogowskaz Traktu', 'travel_signpost', 9, 19),
    prop('demo_log_w', 'Zwalony Pień', 'fallen_log', 4, 19, { heightZ: 1 }),
    prop('demo_stump_w', 'Pień Drzewa', 'tree_stump', 3, 25, { heightZ: 1 }),
    prop('demo_bush_w1', 'Krzak Jagód', 'berry_bush', 3, 20, { heightZ: 1, blocksMovement: false }),
    prop('demo_bush_w2', 'Krzak Jagód', 'berry_bush', 8, 25, { heightZ: 1, blocksMovement: false }),
    prop('demo_fence_w1', 'Płot Pleciony', 'wattle_fence', 5, 12, { heightZ: 1 }),
    prop('demo_fence_w2', 'Płot Pleciony', 'wattle_fence', 5, 13, { heightZ: 1 }),

    // === SOUTH DISTRICT: BRAMA SZLAKU & STRAŻNICA ===
    prop('demo_south_gate', 'Brama Szlaku', 'exit_path', 18, 35, { heightZ: 3, blocksMovement: false }),
    prop('demo_watchtower_s', 'Wieża Strażnicza', 'watchtower', 25, 33, { heightZ: 4, blocksSight: true }),
    prop('demo_cliff_sw', 'Skalny Klif', 'rock_cliff', 11, 34, { heightZ: 3 }),
    prop('demo_cliff_se', 'Skalny Klif', 'rock_cliff', 31, 33, { heightZ: 3 }),
    prop('demo_torch_s1', 'Pochodnia Bramy', 'torch_sconce', 16, 33, { linkedLightId: 'light_south_1' }),
    prop('demo_torch_s2', 'Pochodnia Bramy', 'torch_sconce', 20, 33, { linkedLightId: 'light_south_2' }),
    prop('demo_crates_s', 'Skrzynie Zaopatrzenia', 'dungeon_crate', 23, 32, { heightZ: 1 }),
    prop('demo_barrels_s', 'Beczki', 'dungeon_barrel', 24, 32, { heightZ: 1 }),

    // === SCENIC PERIMETER FOREST (Birches & Pines framing the 38x38 world) ===
    prop('demo_tree_nw1', 'Brzoza', 'ancient_oak', 3, 3, { heightZ: 3, blocksSight: true }),
    prop('demo_tree_nw2', 'Sosna', 'pine_tree', 5, 4, { heightZ: 3, blocksSight: true }),
    prop('demo_tree_nw3', 'Brzoza', 'ancient_oak', 2, 8, { heightZ: 3, blocksSight: true }),
    prop('demo_tree_ne1', 'Sosna', 'pine_tree', 33, 3, { heightZ: 3, blocksSight: true }),
    prop('demo_tree_ne2', 'Brzoza', 'ancient_oak', 35, 6, { heightZ: 3, blocksSight: true }),
    prop('demo_tree_ne3', 'Sosna', 'pine_tree', 31, 7, { heightZ: 3, blocksSight: true }),
    prop('demo_tree_sw1', 'Sosna', 'pine_tree', 3, 31, { heightZ: 3, blocksSight: true }),
    prop('demo_tree_sw2', 'Brzoza', 'ancient_oak', 5, 34, { heightZ: 3, blocksSight: true }),
    prop('demo_tree_sw3', 'Sosna', 'pine_tree', 8, 33, { heightZ: 3, blocksSight: true }),
    prop('demo_tree_se1', 'Sosna', 'pine_tree', 34, 30, { heightZ: 3, blocksSight: true }),
    prop('demo_tree_se2', 'Brzoza', 'ancient_oak', 34, 34, { heightZ: 3, blocksSight: true }),
    prop('demo_tree_se3', 'Sosna', 'pine_tree', 28, 34, { heightZ: 3, blocksSight: true })
  ];

  const lights: DemoMapLight[] = [
    {
      id: 'light_showcase_fire',
      x: OX + 17,
      y: OY + 10,
      z: 0.7,
      color: { r: 255, g: 168, b: 84 },
      intensity: 1.5,
      radius: 7.0,
      flickerSpeed: 4.0,
      enabled: true
    },
    {
      id: 'light_north_1',
      x: 16,
      y: 8,
      z: 1.1,
      color: { r: 255, g: 176, b: 92 },
      intensity: 1.25,
      radius: 6.0,
      flickerSpeed: 3.4,
      enabled: true
    },
    {
      id: 'light_north_2',
      x: 21,
      y: 8,
      z: 1.1,
      color: { r: 255, g: 176, b: 92 },
      intensity: 1.25,
      radius: 6.0,
      flickerSpeed: 3.6,
      enabled: true
    },
    {
      id: 'light_crystal_1',
      x: 32,
      y: 16,
      z: 1.6,
      color: { r: 96, g: 214, b: 255 },
      intensity: 1.45,
      radius: 6.5,
      flickerSpeed: 1.6,
      enabled: true
    },
    {
      id: 'light_crystal_2',
      x: 32,
      y: 21,
      z: 1.6,
      color: { r: 96, g: 214, b: 255 },
      intensity: 1.45,
      radius: 6.5,
      flickerSpeed: 1.8,
      enabled: true
    },
    {
      id: 'light_west_camp',
      x: 5,
      y: 24,
      z: 0.7,
      color: { r: 255, g: 158, b: 78 },
      intensity: 1.4,
      radius: 6.5,
      flickerSpeed: 4.2,
      enabled: true
    },
    {
      id: 'light_south_1',
      x: 16,
      y: 33,
      z: 1.1,
      color: { r: 255, g: 172, b: 88 },
      intensity: 1.2,
      radius: 5.5,
      flickerSpeed: 3.3,
      enabled: true
    },
    {
      id: 'light_south_2',
      x: 20,
      y: 33,
      z: 1.1,
      color: { r: 255, g: 172, b: 88 },
      intensity: 1.2,
      radius: 5.5,
      flickerSpeed: 3.5,
      enabled: true
    }
  ];

  const map: IsometricWorldMap = {
    id: 'forest_clearing' as MapId,
    name: 'Ostrze 2.5D — Poligon Modeli 3D (Demo)',
    subtitle: 'Bohater 3D (Miecz / Włócznia / Łuk) + Wataha Wilków 3D · 8 kierunków + Normal Mapy',
    width,
    height,
    maxElevation: 2,
    tiles,
    props,
    lights
  };

  // === ALL 10 ORIGINAL SHOWCASE WOLVES (preserved verbatim, shifted to central arena) ===
  const duelWolfA = makeShowcaseWolf({
    id: SHOWCASE_DUEL_WOLF_A_ID,
    seed: 9110,
    name: 'Wilk Walczący A (Atak / Odrzut)',
    title: 'Pokaz walki na żywo — wymiana ciosów',
    x: OX + 13,
    y: OY + 10,
    z: tiles[OY + 10][OX + 13].z,
    direction: 2
  });

  const duelWolfB = makeShowcaseWolf({
    id: SHOWCASE_DUEL_WOLF_B_ID,
    seed: 9111,
    name: 'Wilk Walczący B (Kontratak / Odrzut)',
    title: 'Pokaz walki na żywo — wymiana ciosów',
    x: OX + 15,
    y: OY + 10,
    z: tiles[OY + 10][OX + 15].z,
    direction: 6
  });

  const patrolOuter = makeShowcaseWolf({
    id: 'showcase_wilk_patrol_outer',
    seed: 9101,
    name: 'Wilk — Spacer Zewnętrzny (4 kierunki)',
    title: 'Pętla chodu N / E / S / W po placu',
    x: OX + 6,
    y: OY + 6,
    z: tiles[OY + 6][OX + 6].z,
    direction: 2,
    patrolPoints: [
      { x: OX + 16, y: OY + 6 },
      { x: OX + 16, y: OY + 14 },
      { x: OX + 6, y: OY + 14 },
      { x: OX + 6, y: OY + 6 }
    ]
  });

  const patrolDiagonal = makeShowcaseWolf({
    id: 'showcase_wilk_patrol_diag',
    seed: 9102,
    name: 'Wilk — Galop 360° (Run_Gallop)',
    title: 'Ósemka po skosach — pełny galop w 8 kierunkach',
    x: OX + 8,
    y: OY + 8,
    z: tiles[OY + 8][OX + 8].z,
    direction: 3,
    patrolPoints: [
      { x: OX + 12, y: OY + 12 },
      { x: OX + 12, y: OY + 8 },
      { x: OX + 8, y: OY + 12 },
      { x: OX + 8, y: OY + 8 }
    ]
  });

  const patrolTerrace = makeShowcaseWolf({
    id: 'showcase_wilk_patrol_terrace',
    seed: 9106,
    name: 'Basior — Spacer na Tarasie (Z=1)',
    title: 'Test wysokości i kontrastu na bruku',
    x: OX + 7,
    y: OY + 3,
    z: tiles[OY + 3][OX + 7].z,
    direction: 2,
    patrolPoints: [
      { x: OX + 14, y: OY + 3 },
      { x: OX + 7, y: OY + 3 }
    ]
  });

  const patrolGrass = makeShowcaseWolf({
    id: 'showcase_wilk_patrol_grass',
    seed: 9108,
    name: 'Wilk — Spacer po Trawie (Zachód)',
    title: 'Test ruchu i kolorystyki na zieleni',
    x: OX + 4,
    y: OY + 6,
    z: tiles[OY + 6][OX + 4].z,
    direction: 4,
    patrolPoints: [
      { x: OX + 4, y: OY + 14 },
      { x: OX + 2, y: OY + 12 },
      { x: OX + 2, y: OY + 6 },
      { x: OX + 4, y: OY + 6 }
    ]
  });

  const idleFront = makeShowcaseWolf({
    id: 'showcase_wilk_idle_front',
    seed: 9103,
    name: 'Wilk — Idle 3/4 Przód',
    title: 'Spokojny oddech i machanie ogonem',
    x: OX + 9,
    y: OY + 9,
    z: tiles[OY + 9][OX + 9].z,
    direction: 2
  });

  const idleBack = makeShowcaseWolf({
    id: 'showcase_wilk_idle_back',
    seed: 9104,
    name: 'Wilk — Idle 3/4 Tył',
    title: 'Ujęcie od tyłu — sylwetka i ogon',
    x: OX + 11,
    y: OY + 9,
    z: tiles[OY + 9][OX + 11].z,
    direction: 6
  });

  const fallenWolf = makeShowcaseWolf({
    id: 'showcase_wilk_corpse',
    seed: 9109,
    name: 'Wilk — Poza Upadku (Death)',
    title: 'Podgląd modelu leżącego na ziemi (Z=0)',
    x: OX + 7,
    y: OY + 11,
    z: tiles[OY + 11][OX + 7].z,
    direction: 2,
    isFallenCorpse: true
  });

  const sparringWolf = makeShowcaseWolf({
    id: 'showcase_wilk_sparing',
    seed: 9107,
    name: 'Wilk Bojowy (Ring Sparingowy)',
    title: 'Podejdź na południe, aby stoczyć walkę turową',
    x: OX + 10,
    y: OY + 18,
    z: tiles[OY + 18][OX + 10].z,
    direction: 6,
    hostile: true,
    hp: 35
  });

  return {
    map,
    spawnX: OX + 10,
    spawnY: OY + 10,
    actors: [
      duelWolfA,
      duelWolfB,
      patrolOuter,
      patrolDiagonal,
      patrolTerrace,
      patrolGrass,
      idleFront,
      idleBack,
      fallenWolf,
      sparringWolf
    ],
    ambientLightIntensity: 0.92
  };
}
