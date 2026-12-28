import type { ItemDef, OriginGameData, OstrzeGameState } from '../data/originTypes';
import { getStats } from './stats';

export interface FirearmItemExt extends ItemDef {
  misfireChance?: number;
  burstChance?: number;
  fear?: number;
  smoke?: number;
  noise?: number;
}

export function isOriginFirearm(weapon: ItemDef | undefined | null): weapon is FirearmItemExt {
  return Boolean(weapon && typeof (weapon as FirearmItemExt).misfireChance === 'number');
}

/**
 * Canonical `origin/src/systems/combat/firearm.js:misfireChance`:
 * `max(1, weapon.misfireChance - attributes.fart - floor((skills.proch ?? 0) / misfirePerProch))`.
 */
export function computeFirearmMisfireChance(
  state: OstrzeGameState,
  data: OriginGameData,
  weapon: FirearmItemExt
): number {
  const base = weapon.misfireChance ?? 0;
  if (base <= 0) return 0;
  const { attributes, skills } = getStats(state, data);
  const perProch =
    (data.rules.combat as unknown as { firearm?: { misfirePerProch?: number } }).firearm
      ?.misfirePerProch ?? 15;
  return Math.max(1, Math.round(base - attributes.fart - Math.floor((skills.proch ?? 0) / perProch)));
}

export function getFirearmTacticalProps(weapon: ItemDef | undefined | null): {
  fear: number;
  smoke: number;
  noise: number;
} {
  const ext = weapon as FirearmItemExt | undefined | null;
  return {
    fear: typeof ext?.fear === 'number' ? ext.fear : 0,
    smoke: typeof ext?.smoke === 'number' ? ext.smoke : 0,
    noise: typeof ext?.noise === 'number' ? ext.noise : 0
  };
}
