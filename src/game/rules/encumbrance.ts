import type { ItemDef, OriginGameData, OstrzeGameState } from '../data/originTypes';
import { getGearUpgradeTier } from './blacksmithing';

export type EncumbranceStatus = 'normal' | 'overburdened' | 'immobile';

export interface EncumbranceState {
  currentWeight: number;
  maxCarry: number;
  hardLimit: number;
  pct: number;
  status: EncumbranceStatus;
  apPenalty: number;
  defensePenalty: number;
}

export function getEffectiveItemWeight(item: ItemDef | undefined): number {
  if (!item) return 0;
  if (item.type === 'quest') return 0;
  if ((item as { unburdened?: boolean }).unburdened === true) return 0;
  const w = item.weight ?? 0;
  return Number.isFinite(w) && w > 0 ? w : 0;
}

export function computeCarryWeight(state: OstrzeGameState, data: OriginGameData): number {
  let total = 0;
  for (const entry of state.inventory?.items ?? []) {
    if (entry.qty <= 0) continue;
    const item = data.items.find((it) => it.id === entry.id);
    total += getEffectiveItemWeight(item) * entry.qty;
  }
  return Math.round(total * 10) / 10;
}

export function evaluateEncumbrance(
  currentWeight: number,
  maxCarry: number,
  data: OriginGameData
): EncumbranceState {
  const safeMax = Math.max(1, maxCarry);
  const hardLimitPct =
    (data.rules.inventory as { hardLimitPercent?: number } | undefined)?.hardLimitPercent ?? 150;
  const hardLimit = Math.round(safeMax * (hardLimitPct / 100) * 10) / 10;
  const pct = Math.round((currentWeight / safeMax) * 100);
  const status: EncumbranceStatus =
    currentWeight > hardLimit + 0.001
      ? 'immobile'
      : currentWeight > safeMax + 0.001
        ? 'overburdened'
        : 'normal';

  return {
    currentWeight: Math.round(currentWeight * 10) / 10,
    maxCarry: safeMax,
    hardLimit,
    pct,
    status,
    apPenalty: status !== 'normal' ? 1 : 0,
    defensePenalty: status !== 'normal' ? 10 : 0
  };
}

export function getEncumbranceState(
  state: OstrzeGameState,
  data: OriginGameData,
  maxCarry: number
): EncumbranceState {
  return evaluateEncumbrance(computeCarryWeight(state, data), maxCarry, data);
}

export function wouldExceedHardCarryLimit(
  state: OstrzeGameState,
  data: OriginGameData,
  maxCarry: number,
  addedItemId: string,
  qty = 1
): boolean {
  const item = data.items.find((it) => it.id === addedItemId);
  const addedWeight = getEffectiveItemWeight(item) * Math.max(0, qty);
  if (addedWeight <= 0) return false;
  const current = computeCarryWeight(state, data);
  const next = evaluateEncumbrance(current + addedWeight, maxCarry, data);
  return next.status === 'immobile';
}

export function canDropInventoryItem(
  state: OstrzeGameState,
  data: OriginGameData,
  itemId: string
): { ok: boolean; needsConfirm: boolean; reason?: string } {
  const item = data.items.find((it) => it.id === itemId);
  const entry = state.inventory?.items.find((it) => it.id === itemId);
  if (!item || !entry || entry.qty <= 0) {
    return { ok: false, needsConfirm: false, reason: 'Brak przedmiotu w plecaku.' };
  }
  if (item.type === 'quest' || (item.type === 'misc' && (item.value ?? 0) <= 0)) {
    return { ok: false, needsConfirm: false, reason: 'Nie można porzucić przedmiotu fabularnego.' };
  }
  const upgradeTier = getGearUpgradeTier(state, itemId);
  const isRareOrValuable =
    item.type === 'artifact' || upgradeTier > 0 || (item.value ?? 0) >= 100;
  return { ok: true, needsConfirm: isRareOrValuable };
}

export function dropInventoryItem(
  state: OstrzeGameState,
  data: OriginGameData,
  itemId: string,
  qty = 1
): { ok: boolean; message: string } {
  const check = canDropInventoryItem(state, data, itemId);
  if (!check.ok) {
    return { ok: false, message: check.reason ?? 'Nie można porzucić tego przedmiotu.' };
  }
  const item = data.items.find((it) => it.id === itemId)!;
  const entry = state.inventory.items.find((it) => it.id === itemId)!;
  const dropQty = Math.min(entry.qty, Math.max(1, Math.floor(qty)));
  entry.qty -= dropQty;
  if (entry.qty <= 0) {
    state.inventory.items = state.inventory.items.filter((it) => it.id !== itemId);
    for (const [slot, eqId] of Object.entries(state.inventory.equipped)) {
      if (eqId === itemId) {
        delete state.inventory.equipped[slot];
      }
    }
    if (state.inventory.gearUpgrades && itemId in state.inventory.gearUpgrades) {
      delete state.inventory.gearUpgrades[itemId];
    }
  }
  return {
    ok: true,
    message: `Porzucono: ${item.name}${dropQty > 1 ? ` ×${dropQty}` : ''}.`
  };
}
