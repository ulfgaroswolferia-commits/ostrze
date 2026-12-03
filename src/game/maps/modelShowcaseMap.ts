import { generateRandomCharacterRecipe } from '@ulf/assets/characterBakery';
import { IsometricWorldMap, MapId, TileCell, TileTerrainType } from '@ulf/core/worldMap';
import { createDefaultProficiencies } from '@ulf/rpg/combatSystem';
import { ActorEntity } from '@ulf/rpg/gameLoop';
import type { CustomSceneConfig } from '../../engine-bridge/OstrzeEngineState';

export const MODEL_SHOWCASE_SCENE_ID = 'model_showcase_3d';
export const SHOWCASE_DUEL_WOLF_A_ID = 'showcase_wilk_duel_a';
export const SHOWCASE_DUEL_WOLF_B_ID = 'showcase_wilk_duel_b';

export interface ShowcaseChoreographyState {
  paused: boolean;
  duelTimerSec: number;
  /** Alternates which dueling wolf strikes next (0 = A strikes B, 1 = B strikes A). */
  duelTurn: 0 | 1;
  /** Delayed impact countdown (0.33s = frame 8 of 20-frame Attack_Bite_Pounce) so blood & recoil fire on bite contact. */
  pendingHitDelaySec: number | null;
  pendingHitTurn: 0 | 1;
}

export function createShowcaseChoreographyState(): ShowcaseChoreographyState {
  return {
    paused: false,
    duelTimerSec: 0.9,
    duelTurn: 0,
    pendingHitDelaySec: null,
    pendingHitTurn: 0
  };
}

/**
 * Advances live ambient choreography on the 3D Model Showcase map:
 * - Two dueling wolves continuously trade lunges (wind-up -> strike -> follow-through)
 *   and hit recoils synchronized to frame 8 (0.33s) of Attack_Bite_Pounce so blood & recoil
 *   land exactly on bite impact.
 */
export function stepModelShowcaseChoreography(
  npcs: readonly ActorEntity[],
  dtSec: number,
  state: ShowcaseChoreographyState,
  onDuelHit?: (attacker: ActorEntity, defender: ActorEntity) => void
): void {
  if (state.paused || dtSec <= 0) return;

  const wolfA = npcs.find((n) => n.id === SHOWCASE_DUEL_WOLF_A_ID);
  const wolfB = npcs.find((n) => n.id === SHOWCASE_DUEL_WOLF_B_ID);
  if (!wolfA || !wolfB) return;

  // Keep them facing each other cleanly
  wolfA.direction = 2; // facing SE/E toward wolfB
  wolfB.direction = 6; // facing NW/W toward wolfA

  // Phase 2: Deliver Hit_Recoil + blood VFX right at frame 8 (0.33s) bite impact
  if (state.pendingHitDelaySec !== null) {
    state.pendingHitDelaySec -= dtSec;
    if (state.pendingHitDelaySec <= 0) {
      const attacker = state.pendingHitTurn === 0 ? wolfA : wolfB;
      const defender = state.pendingHitTurn === 0 ? wolfB : wolfA;
      defender.hitRecoilMaxTimer = 0.5;
      defender.hitRecoilTimer = 0.5;
      defender.hitFromX = attacker.x;
      defender.hitFromY = attacker.y;
      defender.damageFlashTimer = 0.22;
      onDuelHit?.(attacker, defender);
      state.pendingHitDelaySec = null;
    }
  }

  // Phase 1: Start next Attack_Bite_Pounce
  state.duelTimerSec -= dtSec;
  if (state.duelTimerSec > 0) return;

  const attacker = state.duelTurn === 0 ? wolfA : wolfB;
  const defender = state.duelTurn === 0 ? wolfB : wolfA;

  // Trigger full 20-frame Blender Attack_Bite_Pounce (20 / 24 FPS = 0.833s) on attacker
  attacker.attackAnimMaxTimer = 0.833;
  attacker.attackAnimTimer = 0.833;
  attacker.attackTargetX = defender.x;
  attacker.attackTargetY = defender.y;

  // Schedule impact recoil + blood spray at 0.33s (frame 8 peak pounce contact)
  state.pendingHitTurn = state.duelTurn;
  state.pendingHitDelaySec = 0.33;

  state.duelTurn = state.duelTurn === 0 ? 1 : 0;
  state.duelTimerSec = 1.75;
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
    const hp = opts.hp ?? 30;
    actor.combat = {
      hp,
      maxHp: hp,
      ap: 6,
      maxAp: 6,
      proficiencies: createDefaultProficiencies(),
      isHostile: true,
      isAlive: true,
      xpReward: 20,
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
 * Dedicated 3D Blender Model Inspection & Showcase Map (`model_showcase_3d`).
 *
 * Alive showcase choreography demonstrating EVERY movement & animation capability of the Wolf:
 * - 2 Dueling Wolves trading live attack lunges, wind-ups, strikes & hit recoils continuously
 * - 4 Patrolling Wolves walking different trajectories (4-dir outer loop, 8-dir diagonal figure-8,
 *   elevated stone terrace Z=1, and western grass/soil trail)
 * - 2 Stationary Idle Wolves (front 3/4 & back 3/4) beside hero spawn for scale & breathing inspection
 * - 1 Fallen/Death-pose Wolf (`isFallenCorpse: true`) showing ground collapse on Z=0
 * - 1 Isolated Hostile Sparring Wolf in the south ring for interactive turn-based combat testing
 */
export function createModelShowcase3DScene(): CustomSceneConfig {
  const width = 22;
  const height = 22;
  const tiles: TileCell[][] = [];

  for (let y = 0; y < height; y++) {
    const row: TileCell[] = [];
    for (let x = 0; x < width; x++) {
      const isBorder = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      const isNorthTerrace = y >= 2 && y <= 4 && x >= 6 && x <= 15;
      const isCentralSquare = x >= 6 && x <= 16 && y >= 6 && y <= 14;
      const isCobblePad = x >= 8 && x <= 13 && y >= 8 && y <= 12;
      const isSouthSparringRing = x >= 8 && x <= 13 && y >= 16 && y <= 19;

      let terrain: TileTerrainType = 'forest_grass';
      let z = 0;
      let walkable = true;

      if (isBorder) {
        z = 1;
        terrain = 'forest_soil';
        walkable = false;
      } else if (isNorthTerrace) {
        z = 1;
        terrain = 'mossy_cobble';
      } else if (isCobblePad) {
        terrain = 'mossy_cobble';
      } else if (isCentralSquare) {
        terrain = 'dirt_path';
      } else if (isSouthSparringRing) {
        terrain = 'forest_soil';
      }

      row.push({ x, y, z, terrain, walkable });
    }
    tiles.push(row);
  }

  const map: IsometricWorldMap = {
    id: 'forest_clearing' as MapId,
    name: 'Poligon Modeli 3D — Blender Showcase',
    subtitle: 'Żywa sceneria testowa · Obiekt: Wilk (spacer, 8 kierunków, walka, idle, upadek)',
    width,
    height,
    maxElevation: 2,
    tiles,
    props: [
      {
        id: 'showcase_campfire',
        name: 'Ognisko Testowe (Światło Dynamiczne)',
        kind: 'campfire',
        x: 17,
        y: 10,
        z: 0,
        sizeX: 1,
        sizeY: 1,
        heightZ: 1,
        blocksMovement: true,
        blocksSight: false,
        interactive: true,
        linkedLightId: 'light_showcase_fire'
      },
      {
        id: 'showcase_well',
        name: 'Studnia (Skala Referencyjna)',
        kind: 'slavic_well',
        x: 3,
        y: 9,
        z: 0,
        sizeX: 1,
        sizeY: 1,
        heightZ: 1,
        blocksMovement: true,
        blocksSight: false,
        interactive: false
      },
      {
        id: 'showcase_dummy',
        name: 'Kukła Ćwiczebna (Skala ~1.8 m)',
        kind: 'training_dummy',
        variant: 0,
        x: 5,
        y: 13,
        z: 0,
        sizeX: 1,
        sizeY: 1,
        heightZ: 2,
        blocksMovement: true,
        blocksSight: false,
        interactive: false
      },
      {
        id: 'showcase_oak',
        name: 'Dąb Referencyjny (Tło Malarskie)',
        kind: 'ancient_oak',
        x: 3,
        y: 3,
        z: 0,
        sizeX: 1,
        sizeY: 1,
        heightZ: 3,
        blocksMovement: true,
        blocksSight: true,
        interactive: false
      },
      {
        id: 'showcase_pine',
        name: 'Sosna Referencyjna',
        kind: 'pine_tree',
        x: 18,
        y: 3,
        z: 0,
        sizeX: 1,
        sizeY: 1,
        heightZ: 3,
        blocksMovement: true,
        blocksSight: true,
        interactive: false
      }
    ],
    lights: [
      {
        id: 'light_showcase_fire',
        x: 17,
        y: 10,
        z: 0.7,
        color: { r: 255, g: 168, b: 84 },
        intensity: 1.4,
        radius: 6.5,
        flickerSpeed: 4.0,
        enabled: true
      }
    ]
  };

  // === 1. DWA WALCZĄCE WILKI (Pokaz animacji ataku, zamachu, odrzutu na żywo) ===
  const duelWolfA = makeShowcaseWolf({
    id: SHOWCASE_DUEL_WOLF_A_ID,
    seed: 9110,
    name: 'Wilk Walczący A (Atak / Odrzut)',
    title: 'Pokaz walki na żywo — wymiana ciosów',
    x: 13,
    y: 10,
    z: tiles[10][13].z,
    direction: 2
  });

  const duelWolfB = makeShowcaseWolf({
    id: SHOWCASE_DUEL_WOLF_B_ID,
    seed: 9111,
    name: 'Wilk Walczący B (Kontratak / Odrzut)',
    title: 'Pokaz walki na żywo — wymiana ciosów',
    x: 15,
    y: 10,
    z: tiles[10][15].z,
    direction: 6
  });

  // === 2. WATAHA SPACERUJĄCA (4 wilki na różnych trasach — pełny wachlarz kierunków i terenu) ===
  const patrolOuter = makeShowcaseWolf({
    id: 'showcase_wilk_patrol_outer',
    seed: 9101,
    name: 'Wilk — Spacer Zewnętrzny (4 kierunki)',
    title: 'Pętla chodu N / E / S / W po placu',
    x: 6,
    y: 6,
    z: tiles[6][6].z,
    direction: 2,
    patrolPoints: [
      { x: 16, y: 6 },
      { x: 16, y: 14 },
      { x: 6, y: 14 },
      { x: 6, y: 6 }
    ]
  });

  const patrolDiagonal = makeShowcaseWolf({
    id: 'showcase_wilk_patrol_diag',
    seed: 9102,
    name: 'Wilk — Galop 360° (Run_Gallop)',
    title: 'Ósemka po skosach — pełny galop w 8 kierunkach',
    x: 8,
    y: 8,
    z: tiles[8][8].z,
    direction: 3,
    patrolPoints: [
      { x: 12, y: 12 },
      { x: 12, y: 8 },
      { x: 8, y: 12 },
      { x: 8, y: 8 }
    ]
  });

  const patrolTerrace = makeShowcaseWolf({
    id: 'showcase_wilk_patrol_terrace',
    seed: 9106,
    name: 'Basior — Spacer na Tarasie (Z=1)',
    title: 'Test wysokości i kontrastu na bruku',
    x: 7,
    y: 3,
    z: tiles[3][7].z,
    direction: 2,
    patrolPoints: [
      { x: 14, y: 3 },
      { x: 7, y: 3 }
    ]
  });

  const patrolGrass = makeShowcaseWolf({
    id: 'showcase_wilk_patrol_grass',
    seed: 9108,
    name: 'Wilk — Spacer po Trawie (Zachód)',
    title: 'Test ruchu i kolorystyki na zieleni',
    x: 4,
    y: 6,
    z: tiles[6][4].z,
    direction: 4,
    patrolPoints: [
      { x: 4, y: 14 },
      { x: 2, y: 12 },
      { x: 2, y: 6 },
      { x: 4, y: 6 }
    ]
  });

  // === 3. POZY STATYCZNE IDLE (Oddech, ogon, skala 1:1 przy Bohaterze) ===
  const idleFront = makeShowcaseWolf({
    id: 'showcase_wilk_idle_front',
    seed: 9103,
    name: 'Wilk — Idle 3/4 Przód',
    title: 'Spokojny oddech i machanie ogonem',
    x: 9,
    y: 9,
    z: tiles[9][9].z,
    direction: 2
  });

  const idleBack = makeShowcaseWolf({
    id: 'showcase_wilk_idle_back',
    seed: 9104,
    name: 'Wilk — Idle 3/4 Tył',
    title: 'Ujęcie od tyłu — sylwetka i ogon',
    x: 11,
    y: 9,
    z: tiles[9][11].z,
    direction: 6
  });

  // === 4. POZA ŚMIERCI / UPADKU (Death_Collapse na Z=0) ===
  const fallenWolf = makeShowcaseWolf({
    id: 'showcase_wilk_corpse',
    seed: 9109,
    name: 'Wilk — Poza Upadku (Death)',
    title: 'Podgląd modelu leżącego na ziemi (Z=0)',
    x: 7,
    y: 11,
    z: tiles[11][7].z,
    direction: 2,
    isFallenCorpse: true
  });

  // === 5. WILK BOJOWY (Opcjonalny test realnej walki turowej z graczem) ===
  const sparringWolf = makeShowcaseWolf({
    id: 'showcase_wilk_sparing',
    seed: 9107,
    name: 'Wilk Bojowy (Ring Sparingowy)',
    title: 'Podejdź na południe, aby stoczyć walkę turową',
    x: 10,
    y: 18,
    z: tiles[18][10].z,
    direction: 6,
    hostile: true,
    hp: 30
  });

  return {
    id: MODEL_SHOWCASE_SCENE_ID,
    map,
    spawnX: 10,
    spawnY: 10,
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
    ambientLightIntensity: 0.92,
    fogOfWarEnabled: false,
    introLog:
      'Poligon Modeli 3D (Wilk): 2 wilki walczą ze sobą na wschodzie, 4 spacerują po różnych trasach (4 i 8 kierunków, trawa, bruk Z=1), 2 prezentują Idle, 1 pozę upadku, a na południu czeka Wilk Bojowy.'
  };
}
