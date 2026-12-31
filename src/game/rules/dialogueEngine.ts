import lootTablesJson from '../../../origin/data/loot.json';
import type {
  DialogueActionSpec,
  DialogueFileDef,
  DialogueNodeDef,
  DialogueOptionDef,
  OriginGameData,
  OstrzeGameState
} from '../data/originTypes';
import {
  computeDialogueCheckChance,
  grantXp,
  rollDialogueCheck
} from './character';
import { evaluateCondition } from './conditions';
import { getEffectiveItemWeight } from './encumbrance';
import type { SeededRng } from './dice';
import { getStats } from './stats';
import { advanceMinutes } from './time';

export interface DialogueTranscriptEntry {
  speaker: string;
  text: string;
  playerChoiceText: string;
  checkFeedback?: string;
  checkOutcome?: 'success' | 'failure';
}

export interface ActiveOstrzeDialogue {
  dialogueId: string;
  nodeId: string;
  lastCheckFeedback?: string;
  lastCheckOutcome?: 'success' | 'failure';
  lastCheckSkillLabel?: string;
  pendingShopId?: string;
  history?: DialogueTranscriptEntry[];
  visitedOptionKeys?: string[];
}

export interface VisibleDialogueOption {
  index: number;
  option: DialogueOptionDef;
  checkLabel?: string;
  checkChance?: number;
  alreadyFailed: boolean;
  alreadyVisited: boolean;
  isFarewell: boolean;
  locked?: boolean;
}

export interface DialogueView {
  dialogueId: string;
  nodeId: string;
  speaker: string;
  portrait?: string;
  text: string;
  options: VisibleDialogueOption[];
  lastCheckFeedback?: string;
  lastCheckOutcome?: 'success' | 'failure';
  lastCheckSkillLabel?: string;
  history: DialogueTranscriptEntry[];
  turnNumber: number;
}

function getDialogueDef(dialogueId: string, data: OriginGameData): DialogueFileDef {
  const def = data.prologueDialogues[dialogueId];
  if (!def) {
    throw new Error(`Nieznany dialog Prologu: ${dialogueId}`);
  }
  return def;
}

function addInventoryItem(state: OstrzeGameState, itemId: string, qty: number): void {
  const existing = state.inventory.items.find((entry) => entry.id === itemId);
  if (existing) {
    existing.qty += qty;
  } else {
    state.inventory.items.push({ id: itemId, qty });
  }
}

function applyEffectToState(
  state: OstrzeGameState,
  spec: string | { id: string; stacks?: number },
  data: OriginGameData
): void {
  if (!state.character) return;
  const id = typeof spec === 'string' ? spec : spec.id;
  const addStacks = typeof spec === 'string' ? 1 : (spec.stacks ?? 1);
  const def = data.effects.find((e) => e.id === id);
  const stackMode = def?.stack ?? 'stack';
  const maxStacks = stackMode === 'refresh' ? 1 : (def?.maxStacks ?? 3);
  const durationHours =
    typeof def?.duration === 'number' && def.duration > 0 && def.unit !== 'turn'
      ? def.duration
      : undefined;

  const existing = state.character.effects.find((e) => e.id === id);
  if (existing) {
    if (stackMode === 'refresh') {
      existing.stacks = 1;
      if (durationHours !== undefined) {
        existing.remainingHours = durationHours;
      }
    } else if (stackMode === 'extend') {
      existing.stacks = Math.min(maxStacks, existing.stacks + addStacks);
      if (durationHours !== undefined) {
        existing.remainingHours = (existing.remainingHours ?? 0) + durationHours;
      }
    } else {
      existing.stacks = Math.min(maxStacks, existing.stacks + addStacks);
      if (durationHours !== undefined) {
        existing.remainingHours = Math.max(existing.remainingHours ?? 0, durationHours);
      }
    }
  } else {
    state.character.effects.push(
      durationHours !== undefined
        ? { id, stacks: Math.min(maxStacks, addStacks), remainingHours: durationHours }
        : { id, stacks: Math.min(maxStacks, addStacks) }
    );
  }
}

export function executeDialogueActions(
  actions: DialogueActionSpec[] | undefined,
  state: OstrzeGameState,
  data: OriginGameData
): { pendingShopId?: string } {
  if (!actions || actions.length === 0) return {};
  let pendingShopId: string | undefined;
  const takenItemIds: string[] = [];
  const unequippedByItem = new Map<string, string>();
  const stripUpgradeSuffix = (id: string): string => id.replace(/_u[12]$/, '');

  for (const act of actions) {
    if (act.setFlag) {
      state.flags[act.setFlag] = true;
    }
    if (act.clearFlag) {
      delete state.flags[act.clearFlag];
    }
    if (act.addVar) {
      for (const [k, delta] of Object.entries(act.addVar)) {
        state.vars[k] = (state.vars[k] ?? 0) + delta;
      }
    }
    if (act.giveItem) {
      const spec =
        typeof act.giveItem === 'string'
          ? { id: act.giveItem, qty: 1 }
          : { id: act.giveItem.id, qty: act.giveItem.qty ?? 1 };
      addInventoryItem(state, spec.id, spec.qty);

      // Migrate Forge (+1/+2/+3) gearUpgrades & equipped slot when Zbych/Szkarad upgrades an item to _u1/_u2
      const givenStem = stripUpgradeSuffix(spec.id);
      if (/_u[12]$/.test(spec.id)) {
        const matchedSource = takenItemIds.find(
          (srcId) => srcId !== spec.id && stripUpgradeSuffix(srcId) === givenStem
        );
        if (matchedSource) {
          const upgrades = state.inventory.gearUpgrades;
          const prevTier = upgrades?.[matchedSource] ?? 0;
          if (prevTier > 0) {
            if (!state.inventory.gearUpgrades) {
              state.inventory.gearUpgrades = {};
            }
            const curTier = state.inventory.gearUpgrades[spec.id] ?? 0;
            state.inventory.gearUpgrades[spec.id] = Math.max(curTier, prevTier) as 1 | 2 | 3;
            delete state.inventory.gearUpgrades[matchedSource];
          }
          const prevSlot = unequippedByItem.get(matchedSource);
          if (prevSlot && !state.inventory.equipped[prevSlot]) {
            state.inventory.equipped[prevSlot] = spec.id;
          }
        }
      }
    }
    if ((act as { takeItem?: string | { id: string; qty?: number } }).takeItem) {
      const rawTake = (act as { takeItem: string | { id: string; qty?: number } }).takeItem;
      const spec =
        typeof rawTake === 'string'
          ? { id: rawTake, qty: 1 }
          : { id: rawTake.id, qty: rawTake.qty ?? 1 };
      takenItemIds.push(spec.id);
      const existing = state.inventory.items.find((i) => i.id === spec.id);
      if (existing) {
        existing.qty -= spec.qty;
        if (existing.qty <= 0) {
          state.inventory.items = state.inventory.items.filter((i) => i.id !== spec.id);
          for (const [slot, eqId] of Object.entries(state.inventory.equipped)) {
            if (eqId === spec.id) {
              unequippedByItem.set(spec.id, slot);
              delete state.inventory.equipped[slot];
            }
          }
        }
      }
    }
    if (act.unequipItem) {
      for (const [slot, eqId] of Object.entries(state.inventory.equipped)) {
        if (eqId === act.unequipItem) {
          unequippedByItem.set(act.unequipItem, slot);
          delete state.inventory.equipped[slot];
        }
      }
    }
    if (act.takeMoney && state.character) {
      state.character.money = Math.max(0, state.character.money - act.takeMoney);
    }
    if (act.giveMoney && state.character) {
      state.character.money += act.giveMoney;
    }
    const xpReward = act.giveXp ?? act.xp;
    if (typeof xpReward === 'number' && xpReward > 0 && state.character) {
      grantXp(state, xpReward, data);
    }
    const randomLootId = act.giveRandom;
    if (typeof randomLootId === 'string' && randomLootId.length > 0) {
      const tables = (
        lootTablesJson as {
          tables?: Array<{
            id: string;
            entries: Array<{ item: string; qty: number | number[]; weight?: number }>;
          }>;
        }
      ).tables ?? [];
      const table = tables.find((t) => t.id === randomLootId);
      if (table && table.entries.length > 0) {
        const totalWeight = table.entries.reduce((sum, e) => sum + Math.max(1, e.weight ?? 1), 0);
        let roll = Math.random() * totalWeight;
        let picked = table.entries[0];
        for (const entry of table.entries) {
          roll -= Math.max(1, entry.weight ?? 1);
          if (roll <= 0) {
            picked = entry;
            break;
          }
        }
        const qty = Array.isArray(picked.qty)
          ? picked.qty[0] + Math.floor(Math.random() * ((picked.qty[1] ?? picked.qty[0]) - picked.qty[0] + 1))
          : picked.qty;
        addInventoryItem(state, picked.item, Math.max(1, qty));
      }
    }
    if (act.applyEffect) {
      applyEffectToState(state, act.applyEffect, data);
    }
    if (act.addEffect) {
      applyEffectToState(state, act.addEffect, data);
    }
    if (act.removeEffect && state.character) {
      const toRemove = new Set(Array.isArray(act.removeEffect) ? act.removeEffect : [act.removeEffect]);
      state.character.effects = state.character.effects.filter((e) => !toRemove.has(e.id));
    }
    if (act.healFull && state.character) {
      state.character.hp = getStats(state, data).derived.hpMax;
    }
    if (act.meal && state.character) {
      const hpMax = getStats(state, data).derived.hpMax;
      const healAmt = typeof act.meal === 'number' && act.meal > 0 ? act.meal : 0;
      if (healAmt > 0) {
        state.character.hp = Math.min(hpMax, state.character.hp + healAmt);
      }
      state.character.effects = state.character.effects.filter(
        (e) => e.id !== 'glod_lekki' && e.id !== 'glod' && e.id !== 'glod_konanie'
      );
      state.vars.hours_without_food = 0;
      applyEffectToState(state, 'najedzony', data);
    }
    if (act.openShop) {
      pendingShopId = act.openShop;
    }
    if (act.startQuest) {
      const prevStatus = state.quests[act.startQuest];
      if (prevStatus !== 'active' && prevStatus !== 'completed') {
        state.quests[act.startQuest] = 'active';
        const qDef = data.quests.find((q) => q.id === act.startQuest);
        if (qDef?.onStart && qDef.onStart.length > 0) {
          const safeStartActions = qDef.onStart.filter((a) => !a.startQuest);
          if (safeStartActions.length > 0) {
            executeDialogueActions(safeStartActions, state, data);
          }
        }
      }
    }
    if (act.completeQuest) {
      if (state.quests[act.completeQuest] !== 'completed') {
        state.quests[act.completeQuest] = 'completed';
        const qDef = data.quests.find((q) => q.id === act.completeQuest);
        if (qDef?.onComplete && qDef.onComplete.length > 0 && state.character) {
          const safeRewards = qDef.onComplete.filter((rew) => !rew.completeQuest);
          const rewardRes = executeDialogueActions(safeRewards, state, data);
          if (rewardRes.pendingShopId) {
            pendingShopId = rewardRes.pendingShopId;
          }
        }
      }
    }
    if (act.failQuest) {
      state.quests[act.failQuest] = 'failed';
    }
    const revealPlace = act.reveal ?? act.hint;
    if (revealPlace) {
      if (!state.world.knownPlaces.includes(revealPlace)) {
        state.world.knownPlaces.push(revealPlace);
      }
      const basePlace = revealPlace.split('.')[0];
      if (basePlace && !state.world.knownPlaces.includes(basePlace)) {
        state.world.knownPlaces.push(basePlace);
      }
    }
    if (typeof act.search === 'number' && Number.isFinite(act.search)) {
      state.vars.search = Math.max(0, Math.min(100, (state.vars.search ?? 0) + act.search));
    }
    if (typeof act.time === 'number' && act.time > 0) {
      advanceMinutes(state, act.time, data);
    }
  }

  // Auto-complete active errands (all acts), board quests, and Act III–VI side quests whose objectives are all met
  for (const qDef of data.quests) {
    const isBoardQuest = Boolean((qDef as { board?: boolean }).board);
    const status = state.quests[qDef.id];
    if (status === 'completed' || status === 'failed') continue;
    if (status !== 'active' && !isBoardQuest) continue;
    if (!qDef.objectives || qDef.objectives.length === 0) continue;
    const isClassicManualQuest =
      qDef.kind !== 'errand' && !isBoardQuest && (qDef.hub === 'wilczy_brod' || qDef.hub === 'gluszec');
    if (isClassicManualQuest) continue;
    const lastObj = qDef.objectives[qDef.objectives.length - 1];
    const allDirectDone = qDef.objectives.every((obj) =>
      obj.done ? evaluateCondition(obj.done, state, data) : false
    );
    // Support turn-in dialogues that execute takeItem + setFlag in the same node (e.g. szklo_z_krateru, wrak_maszyny):
    // once the final turn-in flag objective is met, prior item-collection objectives are satisfied.
    const turnedInByFinalFlag =
      qDef.objectives.length >= 2 &&
      Boolean(lastObj?.done?.flag) &&
      evaluateCondition(lastObj.done!, state, data) &&
      qDef.objectives
        .slice(0, -1)
        .every((obj) => Boolean(obj.done?.item) || (obj.done ? evaluateCondition(obj.done, state, data) : true));
    if (allDirectDone || turnedInByFinalFlag) {
      state.quests[qDef.id] = 'completed';
      if (qDef.onComplete && qDef.onComplete.length > 0 && state.character) {
        const safeRewards = qDef.onComplete.filter((rew) => !rew.completeQuest);
        const rewardRes = executeDialogueActions(safeRewards, state, data);
        if (rewardRes.pendingShopId) {
          pendingShopId = rewardRes.pendingShopId;
        }
      }
    }
  }

  return { pendingShopId };
}

export function startOstrzeDialogue(
  dialogueId: string,
  state: OstrzeGameState,
  data: OriginGameData
): ActiveOstrzeDialogue {
  const def = getDialogueDef(dialogueId, data);
  const returnStartId = (def as { returnStart?: string }).returnStart;
  const effectiveStartId =
    state.flags[`dialog_met_${dialogueId}`] && returnStartId && def.nodes[returnStartId]
      ? returnStartId
      : def.start;
  const startNode = def.nodes[effectiveStartId];
  if (!startNode) {
    throw new Error(`Brak węzła startowego "${effectiveStartId}" w dialogu "${dialogueId}"`);
  }
  state.flags[`dialog_met_${dialogueId}`] = true;
  const { pendingShopId } = executeDialogueActions(startNode.actions, state, data);
  return {
    dialogueId,
    nodeId: effectiveStartId,
    pendingShopId,
    history: [],
    visitedOptionKeys: []
  };
}

const UNIMPLEMENTED_DEMO_QUESTS = new Set<string>();
const MAX_TRANSCRIPT_ENTRIES = 12;

function isFarewellOption(opt: DialogueOptionDef): boolean {
  if (opt.check) return false;
  const target = opt.goto ?? 'end';
  if (target !== 'end') return false;
  const actions = opt.actions ?? [];
  const hasSignificantAction = actions.some((a) =>
    Boolean(a.openShop || a.startQuest || a.completeQuest || a.giveItem || a.takeMoney)
  );
  return !hasSignificantAction;
}

export function getOstrzeDialogueView(
  session: ActiveOstrzeDialogue,
  state: OstrzeGameState,
  data: OriginGameData
): DialogueView {
  const def = getDialogueDef(session.dialogueId, data);
  const node: DialogueNodeDef | undefined = def.nodes[session.nodeId];
  if (!node) {
    throw new Error(`Brak węzła "${session.nodeId}" w dialogu "${session.dialogueId}"`);
  }

  const visitedSet = new Set(session.visitedOptionKeys ?? []);
  const options: VisibleDialogueOption[] = [];
  const rawOptions = node.options ?? [];

  rawOptions.forEach((opt, index) => {
    const failsRequires = Boolean(opt.requires && !evaluateCondition(opt.requires, state, data));
    if (failsRequires && !opt.showLocked) {
      return;
    }
    if (opt.actions?.some((a) => a.startQuest && UNIMPLEMENTED_DEMO_QUESTS.has(a.startQuest))) {
      return;
    }

    let checkLabel: string | undefined;
    let checkChance: number | undefined;
    let alreadyFailed = false;

    if (opt.check) {
      const checkId = opt.check.skill ?? opt.check.attribute ?? '';
      const skillDef = data.skills.find((s) => s.id === checkId);
      const attrDef = data.attributes.find((a) => a.id === checkId);
      const name = skillDef?.name ?? attrDef?.name ?? checkId;
      checkLabel = `${name} ${opt.check.difficulty}`;
      checkChance = state.character
        ? computeDialogueCheckChance(state, checkId, opt.check.difficulty, data)
        : 50;

      const checkKey = `${session.dialogueId}:${session.nodeId}:${opt.id ?? index}`;
      const canRetry = Boolean((opt as { retry?: boolean }).retry ?? opt.check.retry);
      alreadyFailed = !canRetry && state.world.failedChecks.includes(checkKey);
    }

    const visitKey = `${session.nodeId}:${opt.id ?? index}`;

    options.push({
      index,
      option: opt,
      checkLabel,
      checkChance,
      alreadyFailed,
      alreadyVisited: visitedSet.has(visitKey),
      isFarewell: isFarewellOption(opt),
      locked: failsRequires
    });
  });

  const history = session.history ?? [];

  return {
    dialogueId: session.dialogueId,
    nodeId: session.nodeId,
    speaker: node.speaker ?? 'Rozmówca',
    portrait: node.portrait ?? def.portrait,
    text: node.text,
    options,
    lastCheckFeedback: session.lastCheckFeedback,
    lastCheckOutcome: session.lastCheckOutcome,
    lastCheckSkillLabel: session.lastCheckSkillLabel,
    history,
    turnNumber: history.length + 1
  };
}

export function chooseOstrzeDialogueOption(
  session: ActiveOstrzeDialogue,
  optionIndex: number,
  state: OstrzeGameState,
  data: OriginGameData,
  rng: SeededRng
): ActiveOstrzeDialogue | null {
  const def = getDialogueDef(session.dialogueId, data);
  const node = def.nodes[session.nodeId];
  const opt = node?.options?.[optionIndex];
  if (!opt) return session;
  if (opt.requires && !evaluateCondition(opt.requires, state, data)) {
    return session;
  }

  let nextNodeId = opt.goto ?? 'end';
  let feedback: string | undefined;
  let outcome: 'success' | 'failure' | undefined;
  let checkSkillLabel: string | undefined;

  if (opt.tooHeavy && state.character) {
    const itemWeight = (id: string): number =>
      getEffectiveItemWeight(data.items.find((it) => it.id === id));
    const currentWeight = state.inventory.items.reduce(
      (sum, entry) => sum + itemWeight(entry.id) * entry.qty,
      0
    );
    let deltaWeight = 0;
    for (const act of opt.actions ?? []) {
      if (act.giveItem) {
        const spec = typeof act.giveItem === 'string' ? { id: act.giveItem, qty: 1 } : act.giveItem;
        deltaWeight += itemWeight(spec.id) * (spec.qty ?? 1);
      }
      if (act.takeItem) {
        const spec = typeof act.takeItem === 'string' ? { id: act.takeItem, qty: 1 } : act.takeItem;
        deltaWeight -= itemWeight(spec.id) * (spec.qty ?? 1);
      }
    }
    const maxCarry = getStats(state, data).derived.carry;
    if (currentWeight + deltaWeight > maxCarry && def.nodes[opt.tooHeavy]) {
      const heavyNode = def.nodes[opt.tooHeavy];
      const heavyRes = executeDialogueActions(heavyNode.actions, state, data);
      return {
        ...session,
        nodeId: opt.tooHeavy,
        lastCheckFeedback: undefined,
        lastCheckOutcome: undefined,
        lastCheckSkillLabel: undefined,
        pendingShopId: heavyRes.pendingShopId ?? session.pendingShopId
      };
    }
  }

  if (opt.check) {
    const checkId = opt.check.skill ?? opt.check.attribute ?? '';
    const skillDef = data.skills.find((s) => s.id === checkId);
    const attrDef = data.attributes.find((a) => a.id === checkId);
    const checkName = skillDef?.name ?? attrDef?.name ?? checkId;
    checkSkillLabel = `${checkName} ${opt.check.difficulty}`;

    const checkKey = `${session.dialogueId}:${session.nodeId}:${opt.id ?? optionIndex}`;
    const canRetry = Boolean((opt as { retry?: boolean }).retry ?? opt.check.retry);
    const res = rollDialogueCheck(
      state,
      checkKey,
      checkId,
      opt.check.difficulty,
      canRetry,
      data,
      rng
    );

    if (res.alreadyFailed) {
      feedback = 'Ten test był już wcześniej nieudany.';
      outcome = 'failure';
      nextNodeId = opt.failure ?? session.nodeId;
    } else if (res.success) {
      feedback = `Test udany (${res.roll} ≤ ${res.chance}%).`;
      outcome = 'success';
      nextNodeId = opt.success ?? opt.goto ?? 'end';
    } else {
      feedback = `Test nieudany (${res.roll} > ${res.chance}%).`;
      outcome = 'failure';
      nextNodeId = opt.failure ?? opt.goto ?? 'end';
    }
  }

  const shouldRunOptActions = !opt.check || outcome === 'success';
  const optResult = shouldRunOptActions
    ? executeDialogueActions(opt.actions, state, data)
    : {};

  if (nextNodeId === 'end') {
    if (optResult.pendingShopId) {
      session.pendingShopId = optResult.pendingShopId;
    }
    return null;
  }

  const targetNode = def.nodes[nextNodeId];
  if (!targetNode) {
    if (optResult.pendingShopId) {
      session.pendingShopId = optResult.pendingShopId;
    }
    return null;
  }

  const nodeResult = executeDialogueActions(targetNode.actions, state, data);

  const nextHistory: DialogueTranscriptEntry[] = [
    ...(session.history ?? []),
    {
      speaker: node.speaker ?? 'Rozmówca',
      text: node.text,
      playerChoiceText: opt.text,
      checkFeedback: feedback,
      checkOutcome: outcome
    }
  ].slice(-MAX_TRANSCRIPT_ENTRIES);

  const visitKey = `${session.nodeId}:${opt.id ?? optionIndex}`;
  const prevVisited = session.visitedOptionKeys ?? [];
  const nextVisited = prevVisited.includes(visitKey)
    ? prevVisited
    : [...prevVisited, visitKey];

  return {
    dialogueId: session.dialogueId,
    nodeId: nextNodeId,
    lastCheckFeedback: feedback,
    lastCheckOutcome: outcome,
    lastCheckSkillLabel: checkSkillLabel,
    pendingShopId: nodeResult.pendingShopId ?? optResult.pendingShopId,
    history: nextHistory,
    visitedOptionKeys: nextVisited
  };
}
