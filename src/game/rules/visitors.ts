import travelJson from '../../../origin/data/travel.json';
import type { ConditionSpec, OriginGameData, OstrzeGameState } from '../data/originTypes';
import { evaluateCondition } from './conditions';
import type { SeededRng } from './dice';
import { clockOf } from './time';

export interface OriginVisitorSceneDef {
  id: string;
  type: 'dialogue' | 'narration' | 'combat' | 'flag' | 'reward' | 'var' | 'shop' | string;
  dialogue?: string;
  shop?: string;
  title?: string;
  text?: string;
  art?: string;
  if?: ConditionSpec;
  set?: Record<string, boolean>;
}

export interface OriginVisitorDef {
  id: string;
  name?: string;
  chance: number;
  forced?: boolean;
  if?: ConditionSpec;
  scenes?: OriginVisitorSceneDef[];
}

interface RawTravelLocationWithVisitors {
  id: string;
  visitors?: OriginVisitorDef[];
}

const VISITORS_BY_LOCATION: Readonly<Record<string, readonly OriginVisitorDef[]>> = (() => {
  const map: Record<string, OriginVisitorDef[]> = {};
  const locations = (travelJson as unknown as { locations?: RawTravelLocationWithVisitors[] }).locations ?? [];
  for (const loc of locations) {
    if (Array.isArray(loc.visitors) && loc.visitors.length > 0) {
      map[loc.id] = loc.visitors;
    }
  }
  return map;
})();

export function getLocationVisitors(locationId: string): readonly OriginVisitorDef[] {
  return VISITORS_BY_LOCATION[locationId] ?? [];
}

/**
 * Rolls a canonical hub visitor from `origin/data/travel.json` (faithful to `origin/src/systems/spots.js:rollVisitor`).
 * Limits optional visitors to at most once per in-game day per location unless `forced: true`.
 */
export function rollLocationVisitor(
  state: OstrzeGameState,
  data: OriginGameData,
  locationId: string,
  rng: SeededRng
): OriginVisitorDef | null {
  const visitors = getLocationVisitors(locationId);
  if (visitors.length === 0) return null;

  const day = clockOf(state.time.minutes).day;
  const dailyKey = `visitor_rolled_${locationId}_d${day}`;
  const alreadyRolledToday = Boolean(state.flags[dailyKey]);

  for (const visitor of visitors) {
    if (alreadyRolledToday && !visitor.forced) continue;
    if (visitor.if && !evaluateCondition(visitor.if, state, data)) continue;
    if (rng.int(1, 100) <= visitor.chance) {
      state.flags[dailyKey] = true;
      return visitor;
    }
  }
  return null;
}

/**
 * Extracts the first playable dialogue or narration scene from a visitor entry.
 */
export function extractVisitorLeadScene(
  visitor: OriginVisitorDef,
  state: OstrzeGameState,
  data: OriginGameData
): { kind: 'dialogue'; dialogueId: string } | { kind: 'narration'; title: string; text: string; artId?: string } | null {
  for (const sc of visitor.scenes ?? []) {
    if (sc.if && !evaluateCondition(sc.if, state, data)) continue;
    if (sc.type === 'dialogue' && sc.dialogue && data.prologueDialogues[sc.dialogue]) {
      return { kind: 'dialogue', dialogueId: sc.dialogue };
    }
    if (sc.type === 'narration' && sc.text) {
      return {
        kind: 'narration',
        title: sc.title ?? visitor.name ?? 'Gość w osadzie',
        text: sc.text,
        artId: sc.art
      };
    }
  }
  return null;
}
