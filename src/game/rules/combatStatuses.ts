import type { OstrzeGameState } from '../data/originTypes';

export type SupportedCombatStatusId =
  | 'krwawienie'
  | 'zatrucie'
  | 'strach'
  | 'zamroczenie'
  | 'oslepienie'
  | 'rozkojarzenie'
  | 'podpalenie'
  | 'spowolnienie';

export interface ActiveCombatStatusTracker {
  remainingTurns: number;
}

export interface CombatStatusSessionState {
  activeTurns: Partial<Record<SupportedCombatStatusId, number>>;
  immuneUntilRound: Partial<Record<SupportedCombatStatusId, number>>;
}

export function createCombatStatusSessionState(): CombatStatusSessionState {
  return {
    activeTurns: {},
    immuneUntilRound: {}
  };
}

export function isSupportedCombatStatus(id: string): id is SupportedCombatStatusId {
  return (
    id === 'krwawienie' ||
    id === 'zatrucie' ||
    id === 'strach' ||
    id === 'zamroczenie' ||
    id === 'oslepienie' ||
    id === 'rozkojarzenie' ||
    id === 'podpalenie' ||
    id === 'spowolnienie'
  );
}

/**
 * Maps canonical `origin/data/effects.json` status IDs (e.g. `trucizna`, `ogluszenie`) to their
 * combat status counterpart (`zatrucie`, `zamroczenie`) so cures and status ticks stay unified.
 */
export function normalizeCombatStatusId(id: string): SupportedCombatStatusId | null {
  if (id === 'trucizna' || id === 'zatrucie') return 'zatrucie';
  if (id === 'ogluszenie' || id === 'zamroczenie') return 'zamroczenie';
  if (
    id === 'krwawienie' ||
    id === 'strach' ||
    id === 'oslepienie' ||
    id === 'rozkojarzenie' ||
    id === 'podpalenie' ||
    id === 'spowolnienie'
  ) {
    return id;
  }
  return null;
}

/**
 * Returns all equivalent effect IDs for a given status ID (e.g. `trucizna` <-> `zatrucie`).
 */
export function getStatusEffectAliases(effId: string): readonly string[] {
  if (effId === 'trucizna' || effId === 'zatrucie') {
    return ['trucizna', 'zatrucie'];
  }
  if (effId === 'ogluszenie' || effId === 'zamroczenie') {
    return ['ogluszenie', 'zamroczenie'];
  }
  return [effId];
}

const STATUS_DEFAULT_TURNS: Record<SupportedCombatStatusId, number> = {
  krwawienie: 2,
  zatrucie: 2,
  strach: 1,
  zamroczenie: 1,
  oslepienie: 1,
  rozkojarzenie: 1,
  podpalenie: 2,
  spowolnienie: 1
};

const STATUS_LABELS: Record<SupportedCombatStatusId, string> = {
  krwawienie: 'Krwawienie',
  zatrucie: 'Zatrucie',
  strach: 'Strach',
  zamroczenie: 'Zamroczenie',
  oslepienie: 'Oślepienie',
  rozkojarzenie: 'Rozkojarzenie',
  podpalenie: 'Podpalenie',
  spowolnienie: 'Spowolnienie'
};

export const ANTI_STUNLOCK_IMMUNITY_TURNS = 2;

export interface ApplyStatusResult {
  applied: boolean;
  reason?: 'unsupported' | 'blocked_tier' | 'immune' | 'already_active' | 'resisted';
  statusId?: SupportedCombatStatusId;
  logMessage?: string;
  floatingText?: string;
  floatingColorHex?: number;
}

/**
 * Attempts to apply an Ostrze combat status (`krwawienie`, `zatrucie`, `strach`)
 * to the player, enforcing anti-stunlock immunity and syncing with `state.character.effects`.
 */
export function tryApplyPlayerCombatStatus(params: {
  state: OstrzeGameState | null;
  session: CombatStatusSessionState;
  statusId: string;
  chancePct: number;
  currentRound: number;
  allowStatusEffects: boolean;
  sourceName: string;
  rng?: () => number;
}): ApplyStatusResult {
  const {
    state,
    session,
    statusId,
    chancePct,
    currentRound,
    allowStatusEffects,
    sourceName,
    rng = Math.random
  } = params;

  if (!allowStatusEffects) {
    return { applied: false, reason: 'blocked_tier' };
  }
  const normalizedId = normalizeCombatStatusId(statusId);
  if (!normalizedId) {
    return { applied: false, reason: 'unsupported' };
  }

  const immuneUntil = session.immuneUntilRound[normalizedId] ?? 0;
  if (currentRound <= immuneUntil) {
    return { applied: false, reason: 'immune' };
  }

  if ((session.activeTurns[normalizedId] ?? 0) > 0) {
    return { applied: false, reason: 'already_active' };
  }

  const roll = rng() * 100;
  if (roll >= Math.max(0, Math.min(100, chancePct))) {
    return { applied: false, reason: 'resisted' };
  }

  const duration = STATUS_DEFAULT_TURNS[normalizedId];
  session.activeTurns[normalizedId] = duration;

  if (state?.character) {
    const aliases = getStatusEffectAliases(normalizedId);
    const existing = state.character.effects.find((e) => aliases.includes(e.id));
    if (!existing) {
      state.character.effects.push({ id: normalizedId, stacks: 1, remainingHours: 1 });
    }
  }

  const label = STATUS_LABELS[normalizedId];
  const colorMap: Record<SupportedCombatStatusId, number> = {
    krwawienie: 0xff453a,
    zatrucie: 0x76ff03,
    strach: 0xce93d8,
    zamroczenie: 0xffca28,
    oslepienie: 0xfff176,
    rozkojarzenie: 0xb39ddb,
    podpalenie: 0xff7043,
    spowolnienie: 0x64b5f6
  };
  const descMap: Record<SupportedCombatStatusId, string> = {
    krwawienie: `2–3 obr./turę (${duration} tury)`,
    zatrucie: `2 obr./turę i -10% trafienia (${duration} tury)`,
    strach: `-1 AP w następnej turze`,
    zamroczenie: `-1 AP i -10% trafienia w następnej turze`,
    oslepienie: `-15% trafienia w następnej turze`,
    rozkojarzenie: `-10% trafienia w następnej turze`,
    podpalenie: `2–3 obr. od ognia/turę (${duration} tury)`,
    spowolnienie: `-1 AP w następnej turze`
  };

  return {
    applied: true,
    statusId: normalizedId,
    floatingText: `⚠️ ${label.toUpperCase()}!`,
    floatingColorHex: colorMap[normalizedId],
    logMessage: `⚠️ ${sourceName} nakłada status [${label}]: ${descMap[normalizedId]}.`
  };
}

/**
 * Grants 2-turn anti-stunlock immunity when a status is cured via the Quick-Use Belt.
 */
export function markPlayerStatusCured(
  session: CombatStatusSessionState,
  statusId: string,
  currentRound: number
): void {
  const normalized = normalizeCombatStatusId(statusId);
  if (!normalized) return;
  delete session.activeTurns[normalized];
  session.immuneUntilRound[normalized] = currentRound + ANTI_STUNLOCK_IMMUNITY_TURNS;
}

export interface PlayerStatusTickSummary {
  totalDamage: number;
  apPenalty: number;
  expiredTurnHitPenaltyPct: number;
  logs: string[];
  floatingTexts: Array<{ text: string; colorHex: number }>;
  expiredStatuses: SupportedCombatStatusId[];
}

/**
 * Ticks active Ostrze combat statuses at the start of the player's turn.
 * Keeps `state.character.effects` synchronized and grants 2-turn immunity on expiry.
 */
export function tickPlayerCombatStatuses(params: {
  state: OstrzeGameState | null;
  session: CombatStatusSessionState;
  currentRound: number;
  rng?: () => number;
}): PlayerStatusTickSummary {
  const { state, session, currentRound, rng = Math.random } = params;
  const summary: PlayerStatusTickSummary = {
    totalDamage: 0,
    apPenalty: 0,
    expiredTurnHitPenaltyPct: 0,
    logs: [],
    floatingTexts: [],
    expiredStatuses: []
  };

  const trackedIds: SupportedCombatStatusId[] = [
    'krwawienie',
    'zatrucie',
    'podpalenie',
    'strach',
    'zamroczenie',
    'spowolnienie',
    'oslepienie',
    'rozkojarzenie'
  ];
  for (const statusId of trackedIds) {
    const remaining = session.activeTurns[statusId] ?? 0;
    if (remaining <= 0) continue;

    // If cured externally from state.character.effects, respect the cure
    const aliases = getStatusEffectAliases(statusId);
    if (state?.character && !state.character.effects.some((e) => aliases.includes(e.id))) {
      markPlayerStatusCured(session, statusId, currentRound);
      continue;
    }

    if (statusId === 'krwawienie') {
      const dmg = rng() < 0.5 ? 2 : 3;
      summary.totalDamage += dmg;
      summary.logs.push(`🩸 Krwawienie zadaje Ci ${dmg} obr.`);
      summary.floatingTexts.push({ text: `🩸 -${dmg} HP (Krwawienie)`, colorHex: 0xff453a });
    } else if (statusId === 'zatrucie') {
      const dmg = 2;
      summary.totalDamage += dmg;
      summary.logs.push(`☠️ Zatrucie zadaje Ci ${dmg} obr. (-10% do celności).`);
      summary.floatingTexts.push({ text: `☠️ -${dmg} HP (Zatrucie)`, colorHex: 0x76ff03 });
    } else if (statusId === 'strach') {
      summary.apPenalty += 1;
      summary.logs.push('😨 Strach odbiera Ci 1 AP w tej turze.');
      summary.floatingTexts.push({ text: '😨 -1 AP (Strach)', colorHex: 0xce93d8 });
    } else if (statusId === 'zamroczenie') {
      summary.apPenalty += 1;
      summary.logs.push('💫 Zamroczenie odbiera Ci 1 AP i -10% celności w tej turze.');
      summary.floatingTexts.push({ text: '💫 -1 AP (Zamroczenie)', colorHex: 0xffca28 });
    } else if (statusId === 'podpalenie') {
      const dmg = rng() < 0.5 ? 2 : 3;
      summary.totalDamage += dmg;
      summary.logs.push(`🔥 Podpalenie zadaje Ci ${dmg} obr. od ognia.`);
      summary.floatingTexts.push({ text: `🔥 -${dmg} HP (Podpalenie)`, colorHex: 0xff7043 });
    } else if (statusId === 'spowolnienie') {
      summary.apPenalty += 1;
      summary.logs.push('🧊 Spowolnienie odbiera Ci 1 AP w tej turze.');
      summary.floatingTexts.push({ text: '🧊 -1 AP (Spowolnienie)', colorHex: 0x64b5f6 });
    } else if (statusId === 'oslepienie') {
      summary.expiredTurnHitPenaltyPct += 15;
      summary.logs.push('☀️ Oślepienie obniża Twoją celność o 15% w tej turze.');
      summary.floatingTexts.push({ text: '☀️ -15% trafienia (Oślepienie)', colorHex: 0xfff176 });
    } else if (statusId === 'rozkojarzenie') {
      summary.expiredTurnHitPenaltyPct += 10;
      summary.logs.push('🌀 Rozkojarzenie obniża Twoją celność o 10% w tej turze.');
      summary.floatingTexts.push({ text: '🌀 -10% trafienia (Rozkojarzenie)', colorHex: 0xb39ddb });
    }

    const nextRemaining = remaining - 1;
    if (nextRemaining <= 0) {
      delete session.activeTurns[statusId];
      session.immuneUntilRound[statusId] = currentRound + ANTI_STUNLOCK_IMMUNITY_TURNS;
      summary.expiredStatuses.push(statusId);
      if (statusId === 'zamroczenie' || statusId === 'zatrucie') {
        summary.expiredTurnHitPenaltyPct += 10;
      }
      if (state?.character) {
        const aliasesToRemove = getStatusEffectAliases(statusId);
        state.character.effects = state.character.effects.filter((e) => !aliasesToRemove.includes(e.id));
      }
      summary.logs.push(
        `✨ Status [${STATUS_LABELS[statusId]}] ustępuje (2 tury odporności).`
      );
    } else {
      session.activeTurns[statusId] = nextRemaining;
    }
  }

  return summary;
}

export function getPlayerStatusHitPenaltyPct(
  state: OstrzeGameState | null,
  session: CombatStatusSessionState
): number {
  const poisonedInSession = (session.activeTurns.zatrucie ?? 0) > 0;
  const poisonedInState = Boolean(
    state?.character?.effects.some((e) => e.id === 'zatrucie' || e.id === 'trucizna')
  );
  const dazedInSession = (session.activeTurns.zamroczenie ?? 0) > 0;
  const dazedInState = Boolean(
    state?.character?.effects.some((e) => e.id === 'zamroczenie' || e.id === 'ogluszenie')
  );
  return (poisonedInSession || poisonedInState ? 10 : 0) + (dazedInSession || dazedInState ? 10 : 0);
}
