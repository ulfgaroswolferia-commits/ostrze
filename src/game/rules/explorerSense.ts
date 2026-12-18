import type { IsometricWorldMap } from '@ulf/core/worldMap';
import type { OriginGameData, OstrzeGameState } from '../data/originTypes';
import { SECRET_CACHES } from '../data/secretCachesAndRelics';
import { getShrineAvailability } from './slavicShrines';
import { getStats } from './stats';

export interface ExplorerSenseTrigger {
  propId: string;
  kind: 'cache' | 'shrine';
  x: number;
  y: number;
  z: number;
  thoughtText: string;
}

export interface ExplorerSenseParams {
  map: IsometricWorldMap;
  playerX: number;
  playerY: number;
  state: OstrzeGameState;
  data: OriginGameData;
  notifiedPropIds: Set<string>;
  combatActive: boolean;
  modalOpen: boolean;
}

const CACHE_THOUGHTS: readonly string[] = [
  'Coś tu lśni w ukryciu... warto rozejrzeć się uważniej.',
  'Ktoś coś tu schował — widać naruszony kamień i ślady.',
  'W pobliżu kryje się zapomniana skrytka...'
];

const SHRINE_THOUGHTS: readonly string[] = [
  'Stare runy kapliczki wciąż drżą spokojnym ciepłem...',
  'W powietrzu czuć dym kadzidła — dawna kapliczka czeka na podróżnego.'
];

/**
 * Computes the explorer detection radius (4.5 tiles base, +0.5 for high Bystrość or Wiedza tajemna).
 */
export function getExplorerSenseRadius(state: OstrzeGameState, data: OriginGameData): number {
  if (!state.character) return 4.5;
  const stats = getStats(state, data);
  const keen = stats.attributes.bystrosc >= 7 || stats.skills.wiedza_tajemna >= 25;
  return keen ? 5.0 : 4.5;
}

/**
 * Checks if the hero is near an unopened secret cache or ready Slavic shrine
 * that hasn't been subtly hinted yet during this scene visit.
 */
export function evaluateExplorerSense(params: ExplorerSenseParams): ExplorerSenseTrigger | null {
  const { map, playerX, playerY, state, data, notifiedPropIds, combatActive, modalOpen } = params;
  if (combatActive || modalOpen || !state.character) return null;

  const radius = getExplorerSenseRadius(state, data);
  const shrineReady = getShrineAvailability(state).ready;

  let best: ExplorerSenseTrigger | null = null;
  let bestDist = Infinity;

  for (const prop of map.props) {
    if (notifiedPropIds.has(prop.id)) continue;

    const cacheDef = SECRET_CACHES[prop.id];
    const isUnopenedCache = Boolean(cacheDef && !state.flags[cacheDef.flagId]);
    const isReadyShrine = prop.kind === 'slavic_shrine' && shrineReady;
    if (!isUnopenedCache && !isReadyShrine) continue;

    const px = prop.x + Math.max(1, prop.sizeX) * 0.5;
    const py = prop.y + Math.max(1, prop.sizeY) * 0.5;
    const dist = Math.hypot(px - playerX, py - playerY);
    if (dist > radius || dist >= bestDist) continue;

    bestDist = dist;
    const z = map.tiles[prop.y]?.[prop.x]?.z ?? 0;
    const kind: 'cache' | 'shrine' = isUnopenedCache ? 'cache' : 'shrine';
    const pool = kind === 'cache' ? CACHE_THOUGHTS : SHRINE_THOUGHTS;
    const idx = Math.abs(prop.x * 7 + prop.y * 13) % pool.length;
    best = {
      propId: prop.id,
      kind,
      x: px,
      y: py,
      z,
      thoughtText: pool[idx]
    };
  }

  if (best) {
    notifiedPropIds.add(best.propId);
  }
  return best;
}
