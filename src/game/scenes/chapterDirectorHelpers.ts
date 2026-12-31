import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import type { OriginGameData, OriginTravelEventDef, OstrzeGameState } from '../data/originTypes';
import { evaluateCondition } from '../rules/conditions';
import type { SeededRng } from '../rules/dice';
import { executeDialogueActions, startOstrzeDialogue } from '../rules/dialogueEngine';
import { getSearchLevelBadge } from '../rules/searchLevel';
import { getStats } from '../rules/stats';
import { clockOf, timeOfDay } from '../rules/time';
import { extractVisitorLeadScene, rollLocationVisitor } from '../rules/visitors';
import { advanceWorldTimeAndPhenomena, syncWorldLighting } from '../rules/worldCycle';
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
  const searchBadge = getSearchLevelBadge(state, data);
  const segments = [extraSegment, searchBadge].filter((s): s is string => Boolean(s));
  const extra = segments.length > 0 ? ` · ${segments.join(' · ')}` : '';
  return `${ch.name} · Poz. ${ch.level} · HP ${ch.hp}/${hpMax} · ${ch.money} gr${extra} · ${clockText}`;
}

/**
 * Rolls and triggers a canonical `origin/data/travel.json` hub visitor (if any passes conditions & chance).
 */
export function tryTriggerHubVisitor(opts: {
  locationId: string;
  state: OstrzeGameState;
  data: OriginGameData;
  rng: SeededRng;
  ui: OstrzeModalUi | null;
  engine: OstrzeEngineState;
  onOpenShop?: (shopId: string) => void;
  onAfterVisitor?: () => void;
}): boolean {
  const { locationId, state, data, rng, ui, engine, onOpenShop, onAfterVisitor } = opts;
  if (!ui || typeof ui.showDialogue !== 'function' || typeof ui.showNarrative !== 'function') {
    return false;
  }
  const visitor = rollLocationVisitor(state, data, locationId, rng);
  if (!visitor) return false;

  const scenes = visitor.scenes ?? [];
  const hasPlayableScene = scenes.some((sc) => {
    if (sc.if && !evaluateCondition(sc.if, state, data)) return false;
    if (sc.type === 'dialogue' && sc.dialogue && data.prologueDialogues[sc.dialogue]) return true;
    if (sc.type === 'narration' && sc.text) return true;
    if (sc.type === 'shop' && sc.shop && onOpenShop) return true;
    return false;
  });
  if (!hasPlayableScene) return false;

  let idx = 0;
  let triggeredAny = false;

  const runNext = (): void => {
    while (idx < scenes.length) {
      const sc = scenes[idx++];
      if (sc.if && !evaluateCondition(sc.if, state, data)) continue;

      if (sc.type === 'flag' && sc.set) {
        for (const [k, v] of Object.entries(sc.set)) {
          state.flags[k] = v;
        }
        continue;
      }

      if (sc.type === 'dialogue' && sc.dialogue && data.prologueDialogues[sc.dialogue]) {
        triggeredAny = true;
        const session = startOstrzeDialogue(sc.dialogue, state, data);
        engine.addLog(`🧭 Spotkanie w osadzie: ${visitor.name ?? visitor.id}.`, 'important');
        ui.showDialogue(session, {
          onOpenShop: onOpenShop ? (shopId) => onOpenShop(shopId) : undefined,
          onClosed: () => runNext()
        });
        return;
      }

      if (sc.type === 'narration' && sc.text) {
        triggeredAny = true;
        const title = sc.title ?? visitor.name ?? 'Gość w osadzie';
        engine.addLog(`🧭 ${title}: ${sc.text}`, 'important');
        ui.showNarrative({
          title,
          subtitle: 'Gość w osadzie',
          artId: sc.art,
          text: sc.text,
          buttonLabel: 'Dalej',
          onContinue: () => runNext()
        });
        return;
      }

      if (sc.type === 'shop' && sc.shop && onOpenShop) {
        triggeredAny = true;
        engine.addLog(`🧭 Gość w osadzie: ${visitor.name ?? visitor.id} rozkłada kram.`, 'important');
        // Apply any trailing flag scenes before handing off to the shop modal
        while (idx < scenes.length) {
          const tail = scenes[idx++];
          if (tail.if && !evaluateCondition(tail.if, state, data)) continue;
          if (tail.type === 'flag' && tail.set) {
            for (const [k, v] of Object.entries(tail.set)) {
              state.flags[k] = v;
            }
          }
        }
        onOpenShop(sc.shop);
        onAfterVisitor?.();
        return;
      }
    }

    if (triggeredAny) {
      onAfterVisitor?.();
    }
  };

  runNext();
  return triggeredAny;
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

  const resolveEncounter = (destId: string): OriginTravelEventDef | null => {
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
    return preRolledEncounters.get(destId) ?? null;
  };

  ui.showTravelModal(
    destinations,
    (destId) => {
      const preRolled = resolveEncounter(destId);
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
        const ev = resolveEncounter(destId);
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
/**
 * Rests until 06:00 in a chapter hub (inn, observatory, camp, harbor), advancing timed
 * effects/phenomena, clearing fatigue & bleeding, refilling HP to post-sleep hpMax,
 * and refreshing 2.5D ambient lighting.
 */
export function restUntilMorningInHub(params: {
  state: OstrzeGameState;
  data: OriginGameData;
  rng: SeededRng;
  engine?: OstrzeEngineState;
  targetHour?: number;
}): void {
  const { state, data, rng, engine, targetHour = 6 } = params;
  const curMinutesOfDay = ((state.time.minutes % 1440) + 1440) % 1440;
  const targetMinutesOfDay = targetHour * 60;
  let deltaMinutes = targetMinutesOfDay - curMinutesOfDay;
  if (deltaMinutes <= 0) {
    deltaMinutes += 1440;
  }
  advanceWorldTimeAndPhenomena({
    state,
    data,
    rng,
    deltaMinutes,
    engine,
    isSleeping: true
  });
  if (state.character) {
    state.character.effects = state.character.effects.filter(
      (e) => e.id !== 'zmeczenie' && e.id !== 'krwawienie'
    );
    state.character.hp = getStats(state, data).derived.hpMax;
  }
  if (engine) {
    syncWorldLighting(state, data, engine);
  }
}

export function archiveActiveQuestsForPointOfNoReturn(
  state: OstrzeGameState,
  excludeQuestIds?: readonly string[]
): string[] {
  const excluded = excludeQuestIds ? new Set(excludeQuestIds) : null;
  const archived: string[] = [];
  for (const [questId, status] of Object.entries(state.quests)) {
    if (status === 'active' && !excluded?.has(questId)) {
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
  excludeQuestIds?: readonly string[];
  onConfirmed: () => void;
  onCancelled: () => void;
}): void {
  const ponr = getChapterDescriptor(opts.chapterId).pointOfNoReturn;
  if (!opts.ui || !ponr) {
    archiveActiveQuestsForPointOfNoReturn(opts.state, opts.excludeQuestIds);
    opts.onConfirmed();
    return;
  }
  const excluded = opts.excludeQuestIds ? new Set(opts.excludeQuestIds) : null;
  const activeQuestTitles = Object.entries(opts.state.quests)
    .filter(([questId, status]) => status === 'active' && !excluded?.has(questId))
    .map(([questId]) => opts.data.quests.find((q) => q.id === questId)?.name ?? questId);

  opts.ui.showPointOfNoReturn({
    title: ponr.title,
    destinationLabel: ponr.destinationLabel,
    warningText: ponr.warningText,
    confirmLabel: ponr.confirmLabel,
    activeQuestTitles,
    onConfirm: () => {
      archiveActiveQuestsForPointOfNoReturn(opts.state, opts.excludeQuestIds);
      opts.onConfirmed();
    },
    onCancel: opts.onCancelled
  });
}

export interface NoticeBoardQuestItem {
  id: string;
  title: string;
  author: string;
  reward: string;
  body: string;
  actionLabel: string;
  actionDisabled: boolean;
  onAction: () => void;
}

/**
 * Builds Notice Board entries for all `board: true` quests in `origin/data/quests.json`
 * belonging to the given hub (`oboz_wronia`, `ulfgrod`, `przystan_jarnowo`).
 */
export function buildOriginBoardNoticeEntries(opts: {
  hubId: string;
  author: string;
  state: OstrzeGameState;
  data: OriginGameData;
  onAccepted: (questName: string) => void;
}): NoticeBoardQuestItem[] {
  const boardQuests = opts.data.quests.filter(
    (q) => q.hub === opts.hubId && Boolean((q as { board?: boolean }).board)
  );
  return boardQuests.map((q) => {
    const status = opts.state.quests[q.id];
    const rewardParts: string[] = [];
    for (const act of q.onComplete ?? []) {
      if (typeof act.giveMoney === 'number' && act.giveMoney > 0) rewardParts.push(`${act.giveMoney} gr`);
      if (typeof act.xp === 'number' && act.xp > 0) rewardParts.push(`${act.xp} XP`);
    }
    return {
      id: `notice_origin_${q.id}`,
      title: `📜 ${q.name}`,
      author: opts.author,
      reward: rewardParts.join(' · ') || 'Nagroda za meldunek',
      body: q.description,
      actionLabel:
        status === 'completed'
          ? '✓ Ukończono'
          : status === 'active'
            ? 'Przyjęte (Dziennik)'
            : 'Przyjmij zlecenie',
      actionDisabled: status === 'active' || status === 'completed',
      onAction: () => {
        executeDialogueActions([{ startQuest: q.id }], opts.state, opts.data);
        opts.onAccepted(q.name);
      }
    };
  });
}
