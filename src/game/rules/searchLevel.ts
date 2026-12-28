import type { OriginGameData, OstrzeGameState } from '../data/originTypes';

export type SearchLevelId = 'spokoj' | 'czujnosc' | 'poscig' | 'oblawa';

const clampSearch = (val: number): number => Math.max(0, Math.min(100, Math.round(val)));

function getSearchRules(data: OriginGameData): {
  decayPerDay: number;
  levels: { czujnosc: number; poscig: number; oblawa: number };
} {
  const raw = (data.rules as unknown as {
    search?: {
      decayPerDay?: number;
      levels?: { czujnosc?: number; poscig?: number; oblawa?: number };
    };
  }).search;
  return {
    decayPerDay: raw?.decayPerDay ?? 5,
    levels: {
      czujnosc: raw?.levels?.czujnosc ?? 25,
      poscig: raw?.levels?.poscig ?? 50,
      oblawa: raw?.levels?.oblawa ?? 75
    }
  };
}

/**
 * Adds `delta` (positive or negative) to `state.vars.search` clamped to 0..100.
 */
export function addSearch(state: OstrzeGameState, delta: number): number {
  const next = clampSearch((state.vars.search ?? 0) + delta);
  state.vars.search = next;
  return next;
}

/**
 * Classifies current imperial pursuit intensity according to `origin/data/rules.json`.
 */
export function getSearchLevel(state: OstrzeGameState, data: OriginGameData): SearchLevelId {
  const value = state.vars.search ?? 0;
  const { levels } = getSearchRules(data);
  if (value >= levels.oblawa) return 'oblawa';
  if (value >= levels.poscig) return 'poscig';
  if (value >= levels.czujnosc) return 'czujnosc';
  return 'spokoj';
}

/**
 * Returns a compact HUD badge when pursuit is active (`czujnosc` or higher), or `null` when calm.
 */
export function getSearchLevelBadge(state: OstrzeGameState, data: OriginGameData): string | null {
  const value = Math.round(state.vars.search ?? 0);
  const level = getSearchLevel(state, data);
  if (level === 'oblawa') return `🔥 Obława (${value})`;
  if (level === 'poscig') return `🚨 Pościg (${value})`;
  if (level === 'czujnosc') return `👁️ Czujność (${value})`;
  return null;
}

/**
 * Decays imperial pursuit by `rules.search.decayPerDay` per elapsed day.
 */
export function decaySearch(state: OstrzeGameState, data: OriginGameData, days = 1): number {
  if (days <= 0 || (state.vars.search ?? 0) <= 0) return state.vars.search ?? 0;
  const { decayPerDay } = getSearchRules(data);
  return addSearch(state, -decayPerDay * days);
}
