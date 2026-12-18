import { findPathAStar3D } from '@ulf/core/pathfinding';
import type { WorldPropEntity } from '@ulf/core/worldMap';
import type { ActorEntity } from '@ulf/rpg/gameLoop';

export type HubAmbientAccentKind = 'anvil' | 'tavern' | 'whetstone';

export interface HubRoutineTickParams {
  sceneId: string | null | undefined;
  playerX: number;
  playerY: number;
  npcs: readonly ActorEntity[];
  mapWidth: number;
  mapHeight: number;
  props: readonly WorldPropEntity[];
  isTileWalkable: (x: number, y: number, actorId: string) => boolean;
  getElevation: (x: number, y: number) => number;
  combatActive: boolean;
  modalOpen: boolean;
  timeOfDayId?: string | null;
  phenomenonId?: string | null;
  tickIndex: number;
}

export interface HubRoutineState {
  homeTiles: Map<string, { x: number; y: number }>;
}

const SAFE_HUB_SCENES = new Set([
  'brzezina_dziedziniec',
  'wilczy_brod',
  'gluszec',
  'obserwatorium',
  'oboz_wronia',
  'ulfgrod',
  'przystan_jarnowo'
]);

export function createHubRoutineState(): HubRoutineState {
  return { homeTiles: new Map() };
}

export function isSafeHubScene(sceneId: string | null | undefined): boolean {
  return Boolean(sceneId && SAFE_HUB_SCENES.has(sceneId));
}

function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
}

function computeFacingToward(dx: number, dy: number): number {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return 4;
  const ang = Math.atan2(dy, dx);
  const octant = Math.round((ang / (Math.PI * 2)) * 8);
  return ((octant + 2) % 8 + 8) % 8;
}

/**
 * Deterministic day/night & weather-aware living routines for non-hostile NPCs in safe hubs.
 * - Daytime: gentle 1–2 tile micro-patrols around home workstation with pauses.
 * - Night / storm / phenomenon: gather closer to the nearest lit campfire or torch.
 * - Player proximity (<= 2.1 tiles): immediately halt and face the player for easy clicking/dialogue.
 */
export function tickHubNpcRoutines(
  state: HubRoutineState,
  params: HubRoutineTickParams
): { movedNpcIds: string[]; haltedNpcIds: string[] } {
  const movedNpcIds: string[] = [];
  const haltedNpcIds: string[] = [];

  if (
    params.combatActive ||
    params.modalOpen ||
    !isSafeHubScene(params.sceneId)
  ) {
    return { movedNpcIds, haltedNpcIds };
  }

  const sceneId = params.sceneId!;
  const isNight = params.timeOfDayId === 'noc';
  const isHarshWeather = Boolean(
    params.phenomenonId &&
      ['ulewa', 'burza_iskier', 'wichura', 'grad', 'noc_bez_gwiazd', 'przymrozek'].includes(
        params.phenomenonId
      )
  );
  const seekWarmth = isNight || isHarshWeather;

  const warmthProps = params.props.filter(
    (p) => (p.kind === 'campfire' || p.kind === 'torch_sconce') && p.isOpen !== false
  );

  // Prevent NPCs from walking onto/through the player, blocking doorways, or stacking on the same tile
  const blockedTiles = new Set<string>();
  blockedTiles.add(`${Math.round(params.playerX)},${Math.round(params.playerY)}`);
  for (const prop of params.props) {
    if (prop.kind === 'door' || prop.kind === 'exit_path') {
      for (let dy = 0; dy < Math.max(1, prop.sizeY); dy += 1) {
        for (let dx = 0; dx < Math.max(1, prop.sizeX); dx += 1) {
          blockedTiles.add(`${Math.round(prop.x + dx)},${Math.round(prop.y + dy)}`);
        }
      }
    }
  }
  const reservedDestTiles = new Set<string>();

  for (const npc of params.npcs) {
    if (npc.combat?.isHostile || (npc.combat && !npc.combat.isAlive)) continue;

    const homeKey = `${sceneId}:${npc.id}`;
    let home = state.homeTiles.get(homeKey);
    if (!home) {
      home = { x: npc.tileX, y: npc.tileY };
      state.homeTiles.set(homeKey, home);
    }

    const distToPlayer = Math.hypot(npc.x - params.playerX, npc.y - params.playerY);
    if (distToPlayer <= 2.15) {
      if (npc.path.length > 0) {
        npc.path = [];
      }
      npc.direction = computeFacingToward(params.playerX - npc.x, params.playerY - npc.y) as ActorEntity['direction'];
      haltedNpcIds.push(npc.id);
      continue;
    }

    if (npc.path.length > 0) {
      const last = npc.path[npc.path.length - 1];
      reservedDestTiles.add(`${last.x},${last.y}`);
      continue;
    }

    // Stagger NPC decisions deterministically so only a subset move on each tick
    const h = hashString(`${homeKey}:${params.tickIndex}`);
    if (h % 3 !== 0) continue;

    let anchorX = home.x;
    let anchorY = home.y;
    let searchRadius = 2;

    if (seekWarmth && warmthProps.length > 0) {
      let bestFire: WorldPropEntity | null = null;
      let bestDist = Infinity;
      for (const fp of warmthProps) {
        const d = Math.hypot(fp.x - home.x, fp.y - home.y);
        if (d <= 7.5 && d < bestDist) {
          bestDist = d;
          bestFire = fp;
        }
      }
      if (bestFire) {
        anchorX = Math.round(bestFire.x);
        anchorY = Math.round(bestFire.y);
        searchRadius = 2;
      }
    }

    // Pick a deterministic walkable candidate near the anchor (and within 5 tiles of home)
    const offsets: Array<[number, number]> = [];
    for (let oy = -searchRadius; oy <= searchRadius; oy += 1) {
      for (let ox = -searchRadius; ox <= searchRadius; ox += 1) {
        if (ox === 0 && oy === 0) continue;
        const tx = anchorX + ox;
        const ty = anchorY + oy;
        if (tx < 1 || ty < 1 || tx >= params.mapWidth - 1 || ty >= params.mapHeight - 1) continue;
        if (Math.hypot(tx - home.x, ty - home.y) > 5.2) continue;
        if (tx === npc.tileX && ty === npc.tileY) continue;
        if (Math.hypot(tx - params.playerX, ty - params.playerY) < 1.5) continue;
        const tileKey = `${tx},${ty}`;
        if (blockedTiles.has(tileKey) || reservedDestTiles.has(tileKey)) continue;
        if (!params.isTileWalkable(tx, ty, npc.id)) continue;
        offsets.push([tx, ty]);
      }
    }

    if (offsets.length === 0) continue;
    const [destX, destY] = offsets[(h >>> 3) % offsets.length];

    const path = findPathAStar3D(
      {
        width: params.mapWidth,
        height: params.mapHeight,
        isWalkable: (x, y) => !blockedTiles.has(`${x},${y}`) && params.isTileWalkable(x, y, npc.id),
        getElevation: params.getElevation
      },
      { x: npc.tileX, y: npc.tileY },
      { x: destX, y: destY }
    ).slice(1);

    if (path.length > 0 && path.length <= 6) {
      npc.path = path;
      reservedDestTiles.add(`${destX},${destY}`);
      movedNpcIds.push(npc.id);
    }
  }

  return { movedNpcIds, haltedNpcIds };
}

export interface HubSpatialAccentMatch {
  kind: HubAmbientAccentKind;
  proximity01: number;
  npcId: string;
  npcX: number;
  npcY: number;
  npcZ: number;
}

/**
 * Selects a distance-scaled spatial hub ambient accent based on nearby active craft/life NPCs
 * (including Kowal Ragnar's forge in Act V `kuznie`).
 */
export function pickHubSpatialAccent(params: {
  sceneId: string | null | undefined;
  playerX: number;
  playerY: number;
  npcs: readonly ActorEntity[];
  timeOfDayId?: string | null;
}): HubSpatialAccentMatch | null {
  if (!isSafeHubScene(params.sceneId) && params.sceneId !== 'kuznie') return null;
  const isNight = params.timeOfDayId === 'noc';

  const candidates: Array<{ npcId: string; kind: HubAmbientAccentKind; allowAtNight: boolean }> = [
    { npcId: 'npc_kowal_zbych', kind: 'anvil', allowAtNight: false },
    { npcId: 'npc_kowal_bogdan', kind: 'anvil', allowAtNight: false },
    { npcId: 'npc_brygida', kind: 'anvil', allowAtNight: false },
    { npcId: 'npc_kowal_polowy', kind: 'anvil', allowAtNight: false },
    { npcId: 'npc_brygida_wyspa', kind: 'anvil', allowAtNight: false },
    { npcId: 'npc_kowal_wyspy', kind: 'anvil', allowAtNight: false },
    { npcId: 'npc_wrzosek', kind: 'tavern', allowAtNight: true },
    { npcId: 'npc_karczmarz_kogut', kind: 'tavern', allowAtNight: true },
    { npcId: 'npc_kantyna_gospodarz', kind: 'tavern', allowAtNight: true },
    { npcId: 'npc_hjalmar', kind: 'tavern', allowAtNight: true },
    { npcId: 'npc_radogost', kind: 'whetstone', allowAtNight: false },
    { npcId: 'npc_kapitan_front', kind: 'whetstone', allowAtNight: false },
    { npcId: 'npc_kapitan_przystani', kind: 'whetstone', allowAtNight: false }
  ];

  let best: HubSpatialAccentMatch | null = null;
  for (const c of candidates) {
    if (isNight && !c.allowAtNight) continue;
    const npc = params.npcs.find((n) => n.id === c.npcId && (!n.combat || n.combat.isAlive));
    if (!npc) continue;
    const dist = Math.hypot(npc.x - params.playerX, npc.y - params.playerY);
    if (dist > 6.5) continue;
    const proximity01 = Math.max(0.15, Math.min(1, 1 - dist / 6.5));
    if (!best || proximity01 > best.proximity01) {
      best = {
        kind: c.kind,
        proximity01,
        npcId: npc.id,
        npcX: npc.x,
        npcY: npc.y,
        npcZ: npc.z ?? 0
      };
    }
  }
  return best;
}
