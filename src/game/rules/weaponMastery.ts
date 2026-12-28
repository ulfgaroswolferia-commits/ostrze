import type { ClassId, ItemDef, OriginGameData, OstrzeGameState } from '../data/originTypes';

export type WeaponMasteryType = 'miecz' | 'wlocznie' | 'luk' | 'kusza' | 'palna';

export const WEAPON_MASTERY_ORDER: readonly WeaponMasteryType[] = [
  'miecz',
  'wlocznie',
  'luk',
  'kusza',
  'palna'
];

export const WEAPON_MASTERY_LABELS: Readonly<Record<WeaponMasteryType, { name: string; icon: string }>> = {
  miecz: { name: 'Miecze', icon: '⚔️' },
  wlocznie: { name: 'Włócznie', icon: '🔱' },
  luk: { name: 'Łuki', icon: '🏹' },
  kusza: { name: 'Kusze', icon: '🎯' },
  palna: { name: 'Broń palna', icon: '💥' }
};

export interface WeaponMasteryBonuses {
  type: WeaponMasteryType | null;
  level: number;
  maxLevel: number;
  hitBonus: number;
  damagePercent: number;
  defenseBonus: number;
}

interface MasteryRulesShape {
  xpDiv?: number;
  max?: number;
  hitAt100?: number;
  damagePercentAt100?: number;
  defenseAt100?: number;
}

function getMasteryRules(data: OriginGameData): Required<MasteryRulesShape> {
  const raw = (data.rules.combat as { mastery?: MasteryRulesShape } | undefined)?.mastery;
  return {
    xpDiv: raw?.xpDiv ?? 20,
    max: raw?.max ?? 100,
    hitAt100: raw?.hitAt100 ?? 15,
    damagePercentAt100: raw?.damagePercentAt100 ?? 20,
    defenseAt100: raw?.defenseAt100 ?? 10
  };
}

export function resolveWeaponMasteryType(
  item: ItemDef | undefined,
  classId?: ClassId
): WeaponMasteryType | null {
  const explicit = item?.masteryType ?? item?.mastery;
  if (
    explicit === 'miecz' ||
    explicit === 'wlocznie' ||
    explicit === 'luk' ||
    explicit === 'kusza' ||
    explicit === 'palna'
  ) {
    return explicit;
  }
  if (item?.skill === 'sieczna') return 'miecz';
  if (item?.skill === 'drzewcowa') return 'wlocznie';
  if (item?.skill === 'proch') return 'palna';
  if (item?.skill === 'strzelecka') {
    return item.id.includes('kusza') ? 'kusza' : 'luk';
  }
  if (!item) {
    if (classId === 'miecz') return 'miecz';
    if (classId === 'wlocznia') return 'wlocznie';
  }
  return null;
}

export function getActiveWeaponMasteryBonuses(
  state: OstrzeGameState | null,
  data: OriginGameData
): WeaponMasteryBonuses {
  const rules = getMasteryRules(data);
  const ch = state?.character;
  if (!ch) {
    return {
      type: null,
      level: 0,
      maxLevel: rules.max,
      hitBonus: 0,
      damagePercent: 0,
      defenseBonus: 0
    };
  }
  const bronId = state.inventory?.equipped?.bron;
  const item = bronId ? data.items.find((it) => it.id === bronId) : undefined;
  const type = resolveWeaponMasteryType(item, ch.classId);
  if (!type) {
    return {
      type: null,
      level: 0,
      maxLevel: rules.max,
      hitBonus: 0,
      damagePercent: 0,
      defenseBonus: 0
    };
  }
  const rawLevel = ch.mastery?.[type] ?? 0;
  const level = Math.max(0, Math.min(rules.max, Math.floor(rawLevel)));
  const ratio = rules.max > 0 ? level / rules.max : 0;
  return {
    type,
    level,
    maxLevel: rules.max,
    hitBonus: Math.floor(ratio * rules.hitAt100),
    damagePercent: Math.floor(ratio * rules.damagePercentAt100),
    defenseBonus: Math.floor(ratio * rules.defenseAt100)
  };
}

export function grantWeaponMasteryPoints(
  state: OstrzeGameState | null,
  points: number,
  data: OriginGameData
): { type: WeaponMasteryType; gained: number; nextLevel: number } | null {
  const ch = state?.character;
  if (!ch || points <= 0) return null;
  const bronId = state.inventory?.equipped?.bron;
  const item = bronId ? data.items.find((it) => it.id === bronId) : undefined;
  const type = resolveWeaponMasteryType(item, ch.classId);
  if (!type) return null;

  const rules = getMasteryRules(data);
  if (!ch.mastery) {
    ch.mastery = {};
  }
  const prev = Math.max(0, Math.min(rules.max, Math.floor(ch.mastery[type] ?? 0)));
  if (prev >= rules.max) return null;
  const next = Math.min(rules.max, prev + Math.max(1, Math.floor(points)));
  ch.mastery[type] = next;
  return { type, gained: next - prev, nextLevel: next };
}

export function grantWeaponMasteryOnKill(
  state: OstrzeGameState | null,
  xpGained: number,
  data: OriginGameData
): { type: WeaponMasteryType; gained: number; nextLevel: number } | null {
  const rules = getMasteryRules(data);
  const pts = Math.max(1, Math.floor(Math.max(0, xpGained) / Math.max(1, rules.xpDiv)));
  return grantWeaponMasteryPoints(state, pts, data);
}

export function grantWeaponMasteryOnCrit(
  state: OstrzeGameState | null,
  data: OriginGameData
): { type: WeaponMasteryType; gained: number; nextLevel: number } | null {
  return grantWeaponMasteryPoints(state, 1, data);
}
