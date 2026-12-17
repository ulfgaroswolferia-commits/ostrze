import type { OstrzeGameState } from '../data/originTypes';

export type ShrineDeityId = 'perun' | 'weles' | 'mokosz';

export interface SlavicShrineBlessingDef {
  deityId: ShrineDeityId;
  effectId: 'blogoslawienstwo_peruna' | 'blogoslawienstwo_welesa' | 'blogoslawienstwo_mokoszy';
  name: string;
  title: string;
  shortBonus: string;
  invocation: string;
  durationHours: number;
  modifiers: Record<string, number>;
  instantHealHp?: number;
}

export const SHRINE_COOLDOWN_MINUTES = 24 * 60;

export const SLAVIC_SHRINE_BLESSINGS: Record<ShrineDeityId, SlavicShrineBlessingDef> = {
  perun: {
    deityId: 'perun',
    effectId: 'blogoslawienstwo_peruna',
    name: 'Łaska Peruna',
    title: 'Perun Gromowładny',
    shortBonus: '+2 obrażeń · +6% trafienia w zwarciu (12 godz.)',
    invocation: 'Niech grom prowadzi ramię, a stal nie zadrży w dłoni.',
    durationHours: 12,
    modifiers: {
      damage: 2,
      meleeHitChance: 6
    }
  },
  weles: {
    deityId: 'weles',
    effectId: 'blogoslawienstwo_welesa',
    name: 'Opieka Welesa',
    title: 'Weles, Pan Nawi i Zmysłów',
    shortBonus: '+6 Obrony · +15% odp. na strach (12 godz.)',
    invocation: 'Niech mgła osłoni ścieżkę, a oko dojrzy cios zanim padnie.',
    durationHours: 12,
    modifiers: {
      defense: 6,
      resist_strach: 15
    }
  },
  mokosz: {
    deityId: 'mokosz',
    effectId: 'blogoslawienstwo_mokoszy',
    name: 'Dar Mokoszy',
    title: 'Mokosz, Matka Ziemia',
    shortBonus: 'Leczy +8 HP · zdejmuje zmęczenie · +1 pancerza (12 godz.)',
    invocation: 'Niech wilgotna ziemia ukoi rany i przywróci oddech wędrowcowi.',
    durationHours: 12,
    modifiers: {
      armor: 1
    },
    instantHealHp: 8
  }
};

export const ALL_SHRINE_EFFECT_IDS: ReadonlySet<string> = new Set(
  Object.values(SLAVIC_SHRINE_BLESSINGS).map((b) => b.effectId)
);

export function getShrineBlessingByEffectId(effectId: string): SlavicShrineBlessingDef | null {
  for (const blessing of Object.values(SLAVIC_SHRINE_BLESSINGS)) {
    if (blessing.effectId === effectId) return blessing;
  }
  return null;
}

export interface ShrineAvailability {
  ready: boolean;
  remainingHours: number;
  activeBlessing: SlavicShrineBlessingDef | null;
}

export function getShrineAvailability(state: OstrzeGameState): ShrineAvailability {
  const activeEff = state.character?.effects.find((e) => ALL_SHRINE_EFFECT_IDS.has(e.id));
  const activeBlessing = activeEff ? getShrineBlessingByEffectId(activeEff.id) : null;
  const lastRaw = state.vars.last_shrine_blessing_minute;
  if (typeof lastRaw !== 'number' || !Number.isFinite(lastRaw)) {
    return { ready: true, remainingHours: 0, activeBlessing };
  }
  const elapsed = Math.max(0, state.time.minutes - lastRaw);
  if (elapsed >= SHRINE_COOLDOWN_MINUTES) {
    return { ready: true, remainingHours: 0, activeBlessing };
  }
  const remainingHours = Math.max(1, Math.ceil((SHRINE_COOLDOWN_MINUTES - elapsed) / 60));
  return { ready: false, remainingHours, activeBlessing };
}

export interface ApplyShrineBlessingResult {
  applied: boolean;
  blessing: SlavicShrineBlessingDef;
  healedHp: number;
  message: string;
}

export function applyShrineBlessing(
  state: OstrzeGameState,
  deityId: ShrineDeityId,
  hpMax?: number
): ApplyShrineBlessingResult {
  const blessing = SLAVIC_SHRINE_BLESSINGS[deityId];
  const ch = state.character;
  if (!ch) {
    return {
      applied: false,
      blessing,
      healedHp: 0,
      message: 'Brak aktywnej postaci.'
    };
  }
  const avail = getShrineAvailability(state);
  if (!avail.ready) {
    return {
      applied: false,
      blessing,
      healedHp: 0,
      message: `Kapliczka przyjęła już dziś twoją modlitwę. Kolejne błogosławieństwo za ok. ${avail.remainingHours} godz.`
    };
  }

  // Replace any previous shrine blessing
  ch.effects = ch.effects.filter((e) => !ALL_SHRINE_EFFECT_IDS.has(e.id));
  ch.effects.push({
    id: blessing.effectId,
    stacks: 1,
    remainingHours: blessing.durationHours
  });

  let healedHp = 0;
  if (blessing.instantHealHp && blessing.instantHealHp > 0) {
    const cap = typeof hpMax === 'number' && hpMax > 0 ? hpMax : ch.hp + blessing.instantHealHp;
    const before = ch.hp;
    ch.hp = Math.min(cap, ch.hp + blessing.instantHealHp);
    healedHp = Math.max(0, ch.hp - before);
    // Mokosz soothes mild fatigue and resets sleep-deprivation counter so fatigue does not immediately return
    ch.effects = ch.effects.filter((e) => e.id !== 'zmeczenie');
    state.vars.hours_without_sleep = 0;
  }

  state.vars.last_shrine_blessing_minute = state.time.minutes;

  return {
    applied: true,
    blessing,
    healedHp,
    message: `${blessing.name}: ${blessing.shortBonus}`
  };
}
