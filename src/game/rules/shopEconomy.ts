import type { OriginGameData, OstrzeGameState } from '../data/originTypes';
import { evaluateCondition } from './conditions';
import { classifyInventoryItem } from './inventoryFilter';
import { getGearUpgradeTier, isForgeMaterialItem, STEEL_SCRAP_ITEM_ID } from './blacksmithing';
import { CAMP_RECIPES } from './campCrafting';
import { findEquipmentSetForItem } from './equipmentSets';

const CAMP_INGREDIENT_ITEM_IDS = new Set<string>(
  CAMP_RECIPES.flatMap((r) => r.ingredients.map((ing) => ing.itemId))
);
import { getStats } from './stats';

interface ShopRulesConfig {
  buyBase?: number;
  sellBase?: number;
  buyHandelDiv?: number;
  sellHandelDiv?: number;
  handelBuyDivisor?: number;
  handelSellDivisor?: number;
}

export interface SellCheckResult {
  ok: boolean;
  price: number;
  reason?: string;
}

export interface SellExecutionResult {
  sold: boolean;
  price: number;
  itemName: string;
}

export const WOLA_SHOP_DISCOUNT_PERCENT = 5;

/**
 * Returns true when the hero's high Wola (honor/willpower) earns a subtle -5% respect discount
 * from merchants (without penalizing high Dług players).
 */
export function hasWolaShopDiscount(state: OstrzeGameState): boolean {
  const wola = typeof state.vars.wola === 'number' ? state.vars.wola : 0;
  const dlug = typeof state.vars.dlug === 'number' ? state.vars.dlug : 0;
  return wola >= 3 && wola > dlug;
}

/**
 * Computes the buy price of an item in a specific shop,
 * honoring Handel skill, high-Wola respect discount (-5%), and declarative shop priceModifiers.
 */
export function getShopBuyPrice(
  baseValue: number,
  shopId: string,
  state: OstrzeGameState,
  data: OriginGameData
): number {
  const shop = data.shops.find((s) => s.id === shopId);
  const handel = state.character ? getStats(state, data).skills.handel : 0;
  const shopRules = (data.rules as { shop?: ShopRulesConfig }).shop;
  const buyBase = shopRules?.buyBase ?? 1.5;
  const handelDiv = shopRules?.buyHandelDiv ?? shopRules?.handelBuyDivisor ?? 200;
  let mult = Math.max(0.5, buyBase - handel / handelDiv);

  if (hasWolaShopDiscount(state)) {
    mult *= 1 - WOLA_SHOP_DISCOUNT_PERCENT / 100;
  }

  const mods = shop?.priceModifiers as
    | Array<{ if?: Record<string, unknown>; buyPercent?: number; sellPercent?: number }>
    | Record<string, number>
    | undefined;

  if (Array.isArray(mods)) {
    for (const m of mods) {
      if (typeof m.buyPercent === 'number' && evaluateCondition(m.if, state, data)) {
        mult *= 1 + m.buyPercent / 100;
      }
    }
  } else if (mods) {
    for (const [flagKey, modVal] of Object.entries(mods)) {
      if (state.flags[flagKey] && typeof modVal === 'number') {
        mult *= modVal;
      }
    }
  }

  return Math.max(1, Math.round(baseValue * mult));
}

/**
 * Computes the sell price of an item in a specific shop,
 * honoring Handel skill and priceModifiers.sellPercent, capped below buy price
 * to prevent infinite buy/sell arbitrage.
 */
export function getShopSellPrice(
  baseValue: number,
  shopId: string,
  state: OstrzeGameState,
  data: OriginGameData
): number {
  const shop = data.shops.find((s) => s.id === shopId);
  const handel = state.character ? getStats(state, data).skills.handel : 0;
  const shopRules = (data.rules as { shop?: ShopRulesConfig }).shop;
  const sellBase = shopRules?.sellBase ?? 0.45;
  const handelDiv = shopRules?.sellHandelDiv ?? shopRules?.handelSellDivisor ?? 400;
  let mult = Math.min(0.85, sellBase + handel / handelDiv);

  const mods = shop?.priceModifiers as
    | Array<{ if?: Record<string, unknown>; buyPercent?: number; sellPercent?: number }>
    | undefined;

  if (Array.isArray(mods)) {
    for (const m of mods) {
      if (typeof m.sellPercent === 'number' && evaluateCondition(m.if, state, data)) {
        mult *= 1 + m.sellPercent / 100;
      }
    }
  }

  const rawSell = Math.max(1, Math.round(baseValue * mult));
  const buyPrice = getShopBuyPrice(baseValue, shopId, state, data);
  if (buyPrice <= 1) return 1;
  return Math.max(1, Math.min(buyPrice - 1, rawSell));
}

/**
 * Checks whether an inventory item can be sold to the given shop.
 * Protects quest items and currently equipped single-copy gear.
 */
export function canSellItemToShop(
  itemId: string,
  shopId: string,
  state: OstrzeGameState,
  data: OriginGameData
): SellCheckResult {
  const item = data.items.find((i) => i.id === itemId);
  const shop = data.shops.find((s) => s.id === shopId);
  const invEntry = state.inventory.items.find((i) => i.id === itemId);

  if (!item || !invEntry || invEntry.qty <= 0) {
    return { ok: false, price: 0, reason: 'Brak w plecaku' };
  }
  if (item.type === 'quest' || (item.value ?? 0) <= 0) {
    return { ok: false, price: 0, reason: 'Przedmiot fabularny' };
  }

  const isEquipped = Object.values(state.inventory.equipped).includes(itemId);
  if (isEquipped && invEntry.qty <= 1) {
    return { ok: false, price: 0, reason: 'Założone' };
  }

  if (shop?.buys && shop.buys.length > 0) {
    const acceptsMiscViaMaterial = item.type === 'misc' && shop.buys.includes('material');
    if (!shop.buys.includes(item.type) && !acceptsMiscViaMaterial) {
      return { ok: false, price: 0, reason: 'Kupiec nie skupuje' };
    }
  }

  // Apply upgrade value only when selling the sole unequipped copy so duplicate un-upgraded copies
  // cannot be farmed at +3 prices while keeping the +3 upgrade on an equipped/duplicate item.
  const upgradeTier = !isEquipped && invEntry.qty <= 1 ? getGearUpgradeTier(state, itemId) : 0;
  const upgradeValMult = 1 + upgradeTier * 0.25;
  const effectiveValue = Math.round((item.value ?? 1) * upgradeValMult);
  const basePrice = getShopSellPrice(effectiveValue, shopId, state, data);
  const trophyBonus =
    item.type === 'material' && state.character?.perks.includes('lowca_trofeow') ? 1.15 : 1;
  const buyPrice = getShopBuyPrice(effectiveValue, shopId, state, data);
  const boosted = Math.max(1, Math.round(basePrice * trophyBonus));
  const price = buyPrice <= 1 ? 1 : Math.min(buyPrice - 1, boosted);
  return { ok: true, price };
}

/**
 * Sells 1 unit of an item from the player's inventory to the shop.
 */
export function sellInventoryItemToShop(
  itemId: string,
  shopId: string,
  state: OstrzeGameState,
  data: OriginGameData
): SellExecutionResult {
  const item = data.items.find((i) => i.id === itemId);
  const check = canSellItemToShop(itemId, shopId, state, data);
  if (!check.ok || !state.character) {
    return { sold: false, price: 0, itemName: item?.name ?? itemId };
  }

  const invEntry = state.inventory.items.find((i) => i.id === itemId);
  if (!invEntry) {
    return { sold: false, price: 0, itemName: item?.name ?? itemId };
  }

  invEntry.qty -= 1;
  if (invEntry.qty <= 0) {
    state.inventory.items = state.inventory.items.filter((i) => i.id !== itemId);
    const stillEquipped = Object.values(state.inventory.equipped).includes(itemId);
    if (!stillEquipped && state.inventory.gearUpgrades?.[itemId]) {
      delete state.inventory.gearUpgrades[itemId];
    }
  }
  state.character.money += check.price;

  // Record sold unit in shop buyback stock so the player can repurchase sold items (origin/src/systems/shop.js)
  if (!state.world.shopSoldStock) {
    state.world.shopSoldStock = {};
  }
  if (!state.world.shopSoldStock[shopId]) {
    state.world.shopSoldStock[shopId] = {};
  }
  state.world.shopSoldStock[shopId][itemId] = (state.world.shopSoldStock[shopId][itemId] ?? 0) + 1;

  return {
    sold: true,
    price: check.price,
    itemName: item?.name ?? itemId
  };
}

/**
 * Merges a shop's canonical stock with items previously sold by the player to that merchant.
 */
export function getMergedShopStock(
  shopId: string,
  state: OstrzeGameState,
  data: OriginGameData
): Array<{ id: string; qty: number }> {
  const shop = data.shops.find((s) => s.id === shopId);
  const merged = new Map<string, number>();
  for (const entry of shop?.stock ?? []) {
    merged.set(entry.id, (merged.get(entry.id) ?? 0) + entry.qty);
  }
  const soldMap = state.world.shopSoldStock?.[shopId];
  if (soldMap) {
    for (const [id, qty] of Object.entries(soldMap)) {
      if (qty > 0) {
        merged.set(id, (merged.get(id) ?? 0) + qty);
      }
    }
  }
  return Array.from(merged.entries()).map(([id, qty]) => ({ id, qty }));
}

export interface TrophyBulkSellSummary {
  totalQty: number;
  totalGold: number;
  itemIds: string[];
}

/**
 * Summarizes all non-equipped, non-quest trophy/loot ('misc') items in inventory
 * that the given shop will buy, so the player can safely sell them in one click.
 */
export function summarizeSellableTrophies(
  shopId: string,
  state: OstrzeGameState,
  data: OriginGameData
): TrophyBulkSellSummary {
  let totalQty = 0;
  let totalGold = 0;
  const itemIds: string[] = [];

  const quickBeltSet = new Set(
    (state.inventory.quickBelt ?? []).filter((id): id is string => Boolean(id))
  );

  for (const entry of state.inventory.items) {
    if (entry.qty <= 0 || entry.id === STEEL_SCRAP_ITEM_ID) continue;
    if (isForgeMaterialItem(entry.id)) continue;
    if (CAMP_INGREDIENT_ITEM_IDS.has(entry.id)) continue;
    if (entry.id.startsWith('relikt_')) continue;
    if (quickBeltSet.has(entry.id)) continue;
    if (findEquipmentSetForItem(entry.id) !== null) continue;
    const item = data.items.find((i) => i.id === entry.id);
    if (!item || item.type === 'quest') continue;
    if (classifyInventoryItem(item) !== 'other') continue;
    const check = canSellItemToShop(entry.id, shopId, state, data);
    if (!check.ok) continue;

    const isEquipped = Object.values(state.inventory.equipped).includes(entry.id);
    const sellableQty = isEquipped ? Math.max(0, entry.qty - 1) : entry.qty;
    if (sellableQty <= 0) continue;

    totalQty += sellableQty;
    totalGold += check.price * sellableQty;
    itemIds.push(entry.id);
  }

  return { totalQty, totalGold, itemIds };
}

/**
 * Safely sells all non-equipped, non-quest trophy/loot ('misc') items to the given shop.
 */
export function sellAllTrophiesToShop(
  shopId: string,
  state: OstrzeGameState,
  data: OriginGameData
): { soldCount: number; totalGold: number } {
  const summary = summarizeSellableTrophies(shopId, state, data);
  if (summary.totalQty <= 0 || !state.character) {
    return { soldCount: 0, totalGold: 0 };
  }

  let soldCount = 0;
  let totalGold = 0;
  for (const itemId of summary.itemIds) {
    while (true) {
      const check = canSellItemToShop(itemId, shopId, state, data);
      if (!check.ok) break;
      const res = sellInventoryItemToShop(itemId, shopId, state, data);
      if (!res.sold) break;
      soldCount += 1;
      totalGold += res.price;
    }
  }
  return { soldCount, totalGold };
}

/**
 * Returns the best `.pix` art ID for a given shop's merchant header.
 */
export function getShopMerchantPortraitId(shopId: string): string {
  const id = shopId.toLowerCase();
  if (id.includes('szkolny') || id.includes('kwatermistrz')) return 'portret_kwatermistrz';
  if (id.includes('szkarad') || id.includes('rusznikarz')) return 'portret_szkarad';
  if (id.includes('ostromir') || id.includes('drogi') || id.includes('hurtownika')) return 'portret_ostromir';
  if (id.includes('brygid')) return 'portret_brygida';
  if (id.includes('obserwatorium')) return 'portret_hieronim';
  if (id.includes('gwiazdy')) return 'portret_wedrowiec';
  if (id.includes('kantyna') || id.includes('wedrowny_front')) return 'portret_wrzosek';
  if (id.includes('ragnar') || id.includes('kowal_wysp')) return 'portret_kowal_wyspy';
  if (id.includes('kowal') || id.includes('zbych') || id.includes('kuznia_polowa')) return 'portret_kowal';
  if (id.includes('szklarz')) return 'portret_smyk';
  if (id.includes('kantor') || id.includes('stoczni')) return 'portret_kapitan_przystani';
  if (id.includes('gluszec')) return 'portret_ostromir';
  return 'kram';
}
