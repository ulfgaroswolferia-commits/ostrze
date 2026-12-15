import type {
  IsometricWorldMap,
  PointLightSource,
  PropKind,
  TileCell,
  TileTerrainType,
  WorldPropEntity
} from '@ulf/core/worldMap';
import type { ActorEntity } from '@ulf/rpg/gameLoop';
import type { CustomSceneConfig } from '../../engine-bridge/OstrzeEngineState';
import { organicPatchNoise } from './terrainNoise';

export type ClassicMapBiome =
  | 'village_hub'
  | 'forest'
  | 'swamp'
  | 'ruins'
  | 'road'
  | 'mine_dungeon';

export interface ClassicMapExpandOptions {
  /** Target width (must be >= current width and strictly smaller than Act III–V maps). */
  targetWidth: number;
  /** Target height (must be >= current height and strictly smaller than Act III–V maps). */
  targetHeight: number;
  biome: ClassicMapBiome;
  seed: number;
  /** Optional fallback outer terrain for organic patch blending. */
  outerTerrain?: TileTerrainType;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function hash2D(x: number, y: number, seed: number): number {
  let h =
    Math.imul(x + 374761393, 668265263) ^
    Math.imul(y + 1274126177, 2246822519) ^
    Math.imul(seed + 1013904223, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function defaultOuterTerrain(biome: ClassicMapBiome): TileTerrainType {
  switch (biome) {
    case 'mine_dungeon':
      return 'dungeon_stone';
    case 'swamp':
      return 'forest_soil';
    case 'ruins':
      return 'mossy_cobble';
    default:
      return 'forest_grass';
  }
}

interface DressingCandidate {
  kind: PropKind;
  name: string;
  blocksMovement: boolean;
  blocksSight: boolean;
  heightZ: number;
  addWarmLight?: boolean;
}

function pickBiomeDressing(
  biome: ClassicMapBiome,
  roll: number
): DressingCandidate | null {
  switch (biome) {
    case 'village_hub':
      if (roll < 0.28) return { kind: 'pine_tree', name: 'Sosna na skraju osady', blocksMovement: true, blocksSight: true, heightZ: 3 };
      if (roll < 0.44) return { kind: 'wildflower_patch', name: 'Polne zioła', blocksMovement: false, blocksSight: false, heightZ: 0 };
      if (roll < 0.58) return { kind: 'berry_bush', name: 'Krzak jagód', blocksMovement: false, blocksSight: false, heightZ: 1 };
      if (roll < 0.70) return { kind: 'wattle_fence', name: 'Płot pleciony', blocksMovement: true, blocksSight: false, heightZ: 1 };
      if (roll < 0.80) return { kind: 'tree_stump', name: 'Pień drzewa', blocksMovement: true, blocksSight: false, heightZ: 1 };
      if (roll < 0.88) return { kind: 'dungeon_barrel', name: 'Beczka przy drodze', blocksMovement: true, blocksSight: false, heightZ: 1 };
      if (roll < 0.94) return { kind: 'torch_sconce', name: 'Pochodnia przy trakcie', blocksMovement: true, blocksSight: false, heightZ: 2, addWarmLight: true };
      return { kind: 'rock_cliff', name: 'Głaz narzutowy', blocksMovement: true, blocksSight: false, heightZ: 2 };

    case 'forest':
      if (roll < 0.36) return { kind: 'pine_tree', name: 'Stara sosna', blocksMovement: true, blocksSight: true, heightZ: 3 };
      if (roll < 0.54) return { kind: 'berry_bush', name: 'Leśny krzak', blocksMovement: false, blocksSight: false, heightZ: 1 };
      if (roll < 0.68) return { kind: 'wildflower_patch', name: 'Leśne zioła', blocksMovement: false, blocksSight: false, heightZ: 0 };
      if (roll < 0.80) return { kind: 'tree_stump', name: 'Mszysty pień', blocksMovement: true, blocksSight: false, heightZ: 1 };
      if (roll < 0.90) return { kind: 'rock_cliff', name: 'Mszysty głaz', blocksMovement: true, blocksSight: false, heightZ: 2 };
      return { kind: 'dead_tree', name: 'Uschły dąb', blocksMovement: true, blocksSight: true, heightZ: 3 };

    case 'swamp':
      if (roll < 0.34) return { kind: 'dead_tree', name: 'Bagienne drzewo', blocksMovement: true, blocksSight: true, heightZ: 3 };
      if (roll < 0.56) return { kind: 'rock_cliff', name: 'Mszysta skała', blocksMovement: true, blocksSight: false, heightZ: 2 };
      if (roll < 0.74) return { kind: 'tree_stump', name: 'Zbutwiały pień', blocksMovement: true, blocksSight: false, heightZ: 1 };
      if (roll < 0.88) return { kind: 'wildflower_patch', name: 'Tatarak i zioła bagienne', blocksMovement: false, blocksSight: false, heightZ: 0 };
      return { kind: 'berry_bush', name: 'Bagienna krzewina', blocksMovement: false, blocksSight: false, heightZ: 1 };

    case 'ruins':
      if (roll < 0.28) return { kind: 'rock_cliff', name: 'Osuwisko kamieni', blocksMovement: true, blocksSight: false, heightZ: 2 };
      if (roll < 0.48) return { kind: 'dead_tree', name: 'Spalone drzewo', blocksMovement: true, blocksSight: true, heightZ: 3 };
      if (roll < 0.64) return { kind: 'pillar', name: 'Pęknięty filar', blocksMovement: true, blocksSight: true, heightZ: 2 };
      if (roll < 0.78) return { kind: 'dungeon_crate', name: 'Porzucone skrzynie', blocksMovement: true, blocksSight: false, heightZ: 1 };
      if (roll < 0.90) return { kind: 'wildflower_patch', name: 'Chwasty w ruinach', blocksMovement: false, blocksSight: false, heightZ: 0 };
      return { kind: 'torch_sconce', name: 'Dogasająca pochodnia', blocksMovement: true, blocksSight: false, heightZ: 2, addWarmLight: true };

    case 'road':
      if (roll < 0.30) return { kind: 'pine_tree', name: 'Przydrożna sosna', blocksMovement: true, blocksSight: true, heightZ: 3 };
      if (roll < 0.48) return { kind: 'rock_cliff', name: 'Przydrożny głaz', blocksMovement: true, blocksSight: false, heightZ: 2 };
      if (roll < 0.64) return { kind: 'berry_bush', name: 'Krzew przy trakcie', blocksMovement: false, blocksSight: false, heightZ: 1 };
      if (roll < 0.80) return { kind: 'wildflower_patch', name: 'Polne kwiaty', blocksMovement: false, blocksSight: false, heightZ: 0 };
      if (roll < 0.90) return { kind: 'wattle_fence', name: 'Połamany płot', blocksMovement: true, blocksSight: false, heightZ: 1 };
      return { kind: 'tree_stump', name: 'Pień przy trakcie', blocksMovement: true, blocksSight: false, heightZ: 1 };

    case 'mine_dungeon':
      if (roll < 0.30) return { kind: 'rock_cliff', name: 'Skalny występ kopalni', blocksMovement: true, blocksSight: true, heightZ: 2 };
      if (roll < 0.52) return { kind: 'dungeon_support', name: 'Stempel górniczy', blocksMovement: true, blocksSight: false, heightZ: 2 };
      if (roll < 0.70) return { kind: 'dungeon_crate', name: 'Skrzynie górnicze', blocksMovement: true, blocksSight: false, heightZ: 1 };
      if (roll < 0.86) return { kind: 'dungeon_barrel', name: 'Beczka kopalniana', blocksMovement: true, blocksSight: false, heightZ: 1 };
      return { kind: 'torch_sconce', name: 'Kaganiec kopalniany', blocksMovement: true, blocksSight: false, heightZ: 2, addWarmLight: true };
  }
}

/**
 * Expands a classic Act I / Act II map symmetrically to a roomier intermediate scale
 * (larger than original 22x22–28x28, while remaining strictly smaller than Act III–V 34x30–44x36),
 * shifts all existing entities/patrols/lights cleanly, opens the former border ring into walkable space,
 * and enriches the new perimeter with collision-safe biome landmarks and warm lights.
 */
export function expandAndEnrichClassicScene(
  scene: CustomSceneConfig,
  opts: ClassicMapExpandOptions
): CustomSceneConfig {
  const oldMap = scene.map;
  const oldW = oldMap.width;
  const oldH = oldMap.height;
  const newW = Math.max(oldW, opts.targetWidth);
  const newH = Math.max(oldH, opts.targetHeight);

  if (newW === oldW && newH === oldH) {
    return scene;
  }

  const padLeft = Math.floor((newW - oldW) / 2);
  const padTop = Math.floor((newH - oldH) / 2);
  const outerBase = opts.outerTerrain ?? defaultOuterTerrain(opts.biome);

  // Build shifted prop occupancy so we know if an old border tile held a blocking prop
  const oldBlockingPropTiles = new Set<string>();
  for (const p of oldMap.props) {
    if (!p.blocksMovement) continue;
    for (let dy = 0; dy < p.sizeY; dy++) {
      for (let dx = 0; dx < p.sizeX; dx++) {
        oldBlockingPropTiles.add(`${p.x + dx},${p.y + dy}`);
      }
    }
  }

  // 1. Build expanded tile grid
  const newTiles: TileCell[][] = [];
  for (let ny = 0; ny < newH; ny++) {
    const row: TileCell[] = [];
    for (let nx = 0; nx < newW; nx++) {
      const ox = nx - padLeft;
      const oy = ny - padTop;
      const isNewBorder = nx === 0 || ny === 0 || nx === newW - 1 || ny === newH - 1;
      const isOldInterior = ox > 0 && ox < oldW - 1 && oy > 0 && oy < oldH - 1;

      if (isOldInterior) {
        const orig = oldMap.tiles[oy][ox];
        row.push({ x: nx, y: ny, z: orig.z, terrain: orig.terrain, walkable: orig.walkable });
        continue;
      }

      const ix = clamp(ox, 1, oldW - 2);
      const iy = clamp(oy, 1, oldH - 2);
      const nearestInterior = oldMap.tiles[iy][ix];
      const origBorder =
        ox >= 0 && ox < oldW && oy >= 0 && oy < oldH ? oldMap.tiles[oy][ox] : null;

      // Preserve water edges seamlessly into the expanded perimeter
      if (origBorder?.terrain === 'abyss_water' || nearestInterior.terrain === 'abyss_water') {
        row.push({ x: nx, y: ny, z: 0, terrain: 'abyss_water', walkable: false });
        continue;
      }

      // Preserve roads exiting straight out to the new border
      const isRoadExtension =
        nearestInterior.terrain === 'dirt_path' &&
        (ox < 1 || ox > oldW - 2 ? oy === iy : ox === ix);

      const patch = organicPatchNoise(nx, ny, opts.seed);
      let terrain: TileTerrainType = nearestInterior.terrain;
      if (!isRoadExtension && !origBorder) {
        if (opts.biome === 'mine_dungeon') {
          terrain = 'dungeon_stone';
        } else if (patch < -0.15) {
          terrain = outerBase;
        }
      } else if (origBorder && !origBorder.walkable && !isNewBorder) {
        // Open the former border ring using the adjacent interior terrain so it blends naturally
        terrain = isRoadExtension ? 'dirt_path' : nearestInterior.terrain;
      }

      const blockedByOldProp = origBorder ? oldBlockingPropTiles.has(`${ox},${oy}`) : false;
      const walkable = !isNewBorder && !blockedByOldProp;
      const z = isNewBorder ? 1 : 0;
      row.push({ x: nx, y: ny, z, terrain, walkable });
    }
    newTiles.push(row);
  }

  // 2. Shift props, lights, actors, and spawn
  const shiftedProps: WorldPropEntity[] = oldMap.props.map((p) => ({
    ...p,
    x: p.x + padLeft,
    y: p.y + padTop
  }));

  const shiftedLights: PointLightSource[] = oldMap.lights.map((l) => ({
    ...l,
    x: l.x + padLeft,
    y: l.y + padTop
  }));

  const shiftedActors: ActorEntity[] | undefined = scene.actors?.map((a) => ({
    ...a,
    x: a.x + padLeft,
    y: a.y + padTop,
    tileX: a.tileX + padLeft,
    tileY: a.tileY + padTop,
    patrolPoints: a.patrolPoints?.map((pt) => ({ x: pt.x + padLeft, y: pt.y + padTop })),
    shelterPoint: a.shelterPoint
      ? { x: a.shelterPoint.x + padLeft, y: a.shelterPoint.y + padTop }
      : undefined
  }));

  const newSpawnX = scene.spawnX + padLeft;
  const newSpawnY = scene.spawnY + padTop;

  // 3. Collect forbidden tiles for safe perimeter dressing
  const forbidden = new Set<string>();
  const markRadius = (cx: number, cy: number, r: number): void => {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        forbidden.add(`${cx + dx},${cy + dy}`);
      }
    }
  };

  markRadius(newSpawnX, newSpawnY, 2);
  for (const p of shiftedProps) {
    const pad = p.kind === 'exit_path' || p.kind === 'travel_signpost' ? 2 : 1;
    for (let dy = -pad; dy < p.sizeY + pad; dy++) {
      for (let dx = -pad; dx < p.sizeX + pad; dx++) {
        forbidden.add(`${p.x + dx},${p.y + dy}`);
      }
    }
  }
  for (const a of shiftedActors ?? []) {
    markRadius(a.tileX, a.tileY, 1);
    for (const pt of a.patrolPoints ?? []) {
      markRadius(pt.x, pt.y, 1);
    }
    if (a.shelterPoint) {
      markRadius(a.shelterPoint.x, a.shelterPoint.y, 1);
    }
  }

  // 4. Enrich the newly expanded perimeter ring with curated biome props + warm lights
  let addedProps = 0;
  let addedLights = 0;
  const maxNewProps = opts.biome === 'village_hub' ? 24 : 18;
  const maxNewLights = opts.biome === 'village_hub' || opts.biome === 'mine_dungeon' ? 3 : 1;

  for (let ny = 1; ny < newH - 1 && addedProps < maxNewProps; ny++) {
    for (let nx = 1; nx < newW - 1 && addedProps < maxNewProps; nx++) {
      const ox = nx - padLeft;
      const oy = ny - padTop;
      // Only dress the newly expanded outer ring & former border strip
      const inOriginalInterior = ox > 0 && ox < oldW - 1 && oy > 0 && oy < oldH - 1;
      if (inOriginalInterior) continue;

      const cell = newTiles[ny][nx];
      if (!cell.walkable || cell.terrain === 'dirt_path' || cell.terrain === 'abyss_water') {
        continue;
      }
      if (forbidden.has(`${nx},${ny}`)) continue;

      const densityRoll = hash2D(nx, ny, opts.seed + 17);
      if (densityRoll > 0.24) continue;

      const kindRoll = hash2D(nx, ny, opts.seed + 53);
      const spec = pickBiomeDressing(opts.biome, kindRoll);
      if (!spec) continue;

      const isLight = Boolean(spec.addWarmLight);
      if (isLight && addedLights >= maxNewLights) continue;

      const propId = `${scene.id}_exp_${addedProps + 1}`;
      shiftedProps.push({
        id: propId,
        name: spec.name,
        kind: spec.kind,
        variant: Math.floor(hash2D(nx, ny, opts.seed + 97) * 3),
        x: nx,
        y: ny,
        z: cell.z,
        sizeX: 1,
        sizeY: 1,
        heightZ: spec.heightZ,
        blocksMovement: spec.blocksMovement,
        blocksSight: spec.blocksSight,
        interactive: false
      });

      if (isLight) {
        shiftedLights.push({
          id: `${propId}_light`,
          x: nx + 0.5,
          y: ny + 0.5,
          z: cell.z + 1.4,
          color: { r: 255, g: 184, b: 96 },
          intensity: 0.78,
          radius: 4.5,
          flickerSpeed: 3.2,
          enabled: true
        });
        addedLights++;
      }

      // Reserve spacing so perimeter props stay airy and navigable
      markRadius(nx, ny, spec.blocksMovement ? 1 : 0);
      addedProps++;
    }
  }

  const expandedMap: IsometricWorldMap = {
    ...oldMap,
    width: newW,
    height: newH,
    tiles: newTiles,
    props: shiftedProps,
    lights: shiftedLights
  };

  return {
    ...scene,
    map: expandedMap,
    spawnX: newSpawnX,
    spawnY: newSpawnY,
    actors: shiftedActors
  };
}
