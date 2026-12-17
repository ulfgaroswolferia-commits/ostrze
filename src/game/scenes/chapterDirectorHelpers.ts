import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import type { OriginGameData, OriginTravelEventDef, OstrzeGameState } from '../data/originTypes';
import type { SeededRng } from '../rules/dice';
import { getStats } from '../rules/stats';
import { clockOf, timeOfDay } from '../rules/time';
import {
  describeTravelEncounterPreview,
  getEffectiveTravelMinutes,
  getOstrzeLocationMeta,
  rollOriginTravelEncounter
} from '../rules/travel';
import type { ChapterId } from '../state/saveManager';
import type { OstrzeModalUi } from '../ui/OstrzeModalUi';
import { getChapterDescriptor } from './chapterRegistry';
import { runRoadTravelEncounter, type RoadEncounterCombatLaunch } from './roadEncounterRunner';

export interface PendingTravelResolution {
  destId: string;
  afterVictoryText?: string;
  afterFleeText?: string;
  onContinueSteps?: () => void;
}

export function addInventoryItem(state: OstrzeGameState, itemId: string, qty = 1): void {
  const existing = state.inventory.items.find((i) => i.id === itemId);
  if (existing) existing.qty += qty;
  else state.inventory.items.push({ id: itemId, qty });
}

export function removeHostileNpcs(engine: OstrzeEngineState): void {
  for (let i = engine.npcs.length - 1; i >= 0; i--) {
    if (engine.npcs[i].combat?.isHostile) {
      engine.npcs.splice(i, 1);
    }
  }
}

export function formatChapterHudStatus(
  state: OstrzeGameState,
  data: OriginGameData,
  extraSegment?: string
): string {
  const ch = state.character;
  const hpMax = ch ? getStats(state, data).derived.hpMax : 0;
  const c = clockOf(state.time.minutes);
  const tod = timeOfDay(state.time.minutes, data.rules);
  const clockText = `Dzień ${c.day}, ${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')} (${tod})`;
  if (!ch) return clockText;
  const extra = extraSegment ? ` · ${extraSegment}` : '';
  return `${ch.name} · Poz. ${ch.level} · HP ${ch.hp}/${hpMax} · ${ch.money} gr${extra} · ${clockText}`;
}

export function openChapterTravelModal(opts: {
  sceneIds: Iterable<string>;
  engine: OstrzeEngineState;
  state: OstrzeGameState;
  data: OriginGameData;
  rng: SeededRng;
  ui: OstrzeModalUi | null;
  onSyncHero: () => void;
  onEnterLocation: (destId: string) => void;
  onStartTravelCombat: (launch: RoadEncounterCombatLaunch) => void;
}): void {
  const { ui, engine, state, data, rng } = opts;
  if (!ui) return;

  const currentLoc = engine.activeCustomSceneId ?? state.world.location;
  const preRolledEncounters = new Map<string, OriginTravelEventDef | null>();
  const destinations = [...opts.sceneIds]
    .map((id) => getOstrzeLocationMeta(id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m))
    .map((m) => ({
      id: m.id,
      name: m.name,
      subtitle: m.subtitle,
      travelMinutes: getEffectiveTravelMinutes(m.travelMinutes, state, data),
      isCurrent: currentLoc === m.id
    }));

  ui.showTravelModal(
    destinations,
    (destId) => {
      const preRolled = preRolledEncounters.get(destId) ?? null;
      if (preRolled) {
        runRoadTravelEncounter(preRolled, destId, {
          engine,
          state,
          data,
          ui,
          onSyncHero: opts.onSyncHero,
          onArrive: (targetId) => opts.onEnterLocation(targetId),
          onStartCombat: (launch) => opts.onStartTravelCombat(launch)
        });
        return;
      }
      opts.onEnterLocation(destId);
    },
    undefined,
    {
      currentLocationId: currentLoc,
      onPreviewTravelEncounter: (destId) => {
        const fromMeta = getOstrzeLocationMeta(currentLoc);
        const destMeta = getOstrzeLocationMeta(destId);
        if (!destMeta || ((fromMeta?.danger ?? 1) <= 1 && destMeta.danger <= 1)) {
          preRolledEncounters.set(destId, null);
          return null;
        }
        if (!preRolledEncounters.has(destId)) {
          const rolled = rollOriginTravelEncounter(state, data, rng, currentLoc, destId);
          preRolledEncounters.set(destId, rolled);
        }
        const ev = preRolledEncounters.get(destId);
        return ev ? describeTravelEncounterPreview(ev) : null;
      }
    }
  );
}

/**
 * Resolves a completed or fled random road encounter, showing `afterVictoryText` / `afterFleeText`
 * when present before arriving at the destination.
 */
export function finishPendingTravelAfterCombat(opts: {
  outcome: 'victory' | 'fled';
  pending: PendingTravelResolution | null;
  state: OstrzeGameState;
  ui: OstrzeModalUi | null;
  onSyncHero: () => void;
  onArrive: (destId: string) => void;
}): boolean {
  const { outcome, pending, state, ui, onSyncHero, onArrive } = opts;
  if (!pending) return false;

  if (outcome === 'victory') {
    state.flags.walka_wygrana = true;
    if (pending.onContinueSteps) {
      onSyncHero();
      pending.onContinueSteps();
      return true;
    }
  }

  const narrativeText = outcome === 'victory' ? pending.afterVictoryText : pending.afterFleeText;
  if (narrativeText && ui) {
    onSyncHero();
    ui.showNarrative({
      title: outcome === 'victory' ? 'Zwycięstwo na szlaku' : 'Odwrót ze szlaku',
      text: narrativeText,
      buttonLabel: 'Ruszaj dalej',
      onContinue: () => {
        onArrive(pending.destId);
      }
    });
    return true;
  }

  if (pending.destId) {
    onArrive(pending.destId);
    return true;
  }
  return false;
}

/**
 * Archives all remaining active quests when crossing a one-way Point of No Return
 * between chapters so they move into the "Pozostawione za sobą" archive in the Journal.
 */
export function archiveActiveQuestsForPointOfNoReturn(state: OstrzeGameState): string[] {
  const archived: string[] = [];
  for (const [questId, status] of Object.entries(state.quests)) {
    if (status === 'active') {
      state.quests[questId] = 'archived';
      archived.push(questId);
    }
  }
  return archived;
}

export function requestChapterPointOfNoReturn(opts: {
  chapterId: ChapterId;
  state: OstrzeGameState;
  data: OriginGameData;
  ui: OstrzeModalUi | null;
  onConfirmed: () => void;
  onCancelled: () => void;
}): void {
  const ponr = getChapterDescriptor(opts.chapterId).pointOfNoReturn;
  if (!opts.ui || !ponr) {
    archiveActiveQuestsForPointOfNoReturn(opts.state);
    opts.onConfirmed();
    return;
  }
  const activeQuestTitles = Object.entries(opts.state.quests)
    .filter(([, status]) => status === 'active')
    .map(([questId]) => opts.data.quests.find((q) => q.id === questId)?.name ?? questId);

  opts.ui.showPointOfNoReturn({
    title: ponr.title,
    destinationLabel: ponr.destinationLabel,
    warningText: ponr.warningText,
    confirmLabel: ponr.confirmLabel,
    activeQuestTitles,
    onConfirm: () => {
      archiveActiveQuestsForPointOfNoReturn(opts.state);
      opts.onConfirmed();
    },
    onCancel: opts.onCancelled
  });
}
