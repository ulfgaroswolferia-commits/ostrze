import type { ItemDef, OriginGameData, OstrzeGameState } from '../data/originTypes';

export type GearUpgradeTier = 0 | 1 | 2 | 3;

export const MAX_GEAR_UPGRADE_TIER = 3;
export const STEEL_SCRAP_ITEM_ID = 'zlom_stalowy';

export const FORGE_TROPHY_MATERIAL_IDS = new Set<string>([
  STEEL_SCRAP_ITEM_ID,
  'skora_dzika',
  'kly_wilcze',
  'futro_lisa',
  'zolc_zmij',
  'rog_utopca',
  'bursztyn_blednika',
  'rdzen_szklany',
  'stal_cesarska',
  'odlamek_czarnego_szkla'
]);

const TIER1_TROPHIES = new Set(['skora_dzika', 'kly_wilcze', 'futro_lisa']);
const TIER2_TROPHIES = new Set(['zolc_zmij', 'rog_utopca']);
const TIER3_TROPHIES = new Set([
  'bursztyn_blednika',
  'rdzen_szklany',
  'stal_cesarska',
  'odlamek_czarnego_szkla'
]);

export const GEAR_UPGRADE_TIER_LABELS: Record<Exclude<GearUpgradeTier, 0>, string> = {
  1: 'Hartowany',
  2: 'Mistrzowski',
  3: 'Runiczny'
};

export interface GearUpgradeRequirement {
  nextTier: 1 | 2 | 3;
  tierLabel: string;
  goldCost: number;
  scrapQty: number;
  /** Any one of these trophy/material IDs satisfies the trophy requirement (empty = none required). */
  acceptedTrophyIds: readonly string[];
  trophyQty: number;
}

export interface GearUpgradeCheck {
  ok: boolean;
  reason?: string;
  requirement?: GearUpgradeRequirement;
  matchedTrophyId?: string;
}

export interface GearUpgradeResult {
  ok: boolean;
  message: string;
  newTier?: GearUpgradeTier;
}

export interface GearSalvageCheck {
  ok: boolean;
  reason?: string;
  scrapYield: number;
}

export interface GearSalvageResult {
  ok: boolean;
  scrapGained: number;
  itemName: string;
  message: string;
}

export function isSmithShop(shopId: string): boolean {
  return /(kowal|zbych|szkarad|rusznikarz|kuznia|kuźnia|warsztat_brygidy|szklarz|sklep_stoczni|wedrowny_pogorze)/i.test(
    shopId
  );
}

export function isForgeMaterialItem(itemId: string): boolean {
  return FORGE_TROPHY_MATERIAL_IDS.has(itemId);
}

export function getForgeMaterialTierHint(itemId: string): 'złom' | '+1' | '+2' | '+3' | null {
  if (itemId === STEEL_SCRAP_ITEM_ID) return 'złom';
  if (TIER1_TROPHIES.has(itemId)) return '+1';
  if (TIER2_TROPHIES.has(itemId)) return '+2';
  if (TIER3_TROPHIES.has(itemId)) return '+3';
  return null;
}

export function isUpgradeableGear(item: ItemDef | undefined): boolean {
  if (!item) return false;
  if (item.id === 'piesci') return false;
  if (item.type === 'weapon') return true;
  if (item.type === 'artifact' && item.slot === 'bron') return true;
  if (item.type === 'armor' && item.slot !== 'talizman') return true;
  return false;
}

export function getGearUpgradeTier(state: OstrzeGameState, itemId: string): GearUpgradeTier {
  const raw = state.inventory?.gearUpgrades?.[itemId] ?? 0;
  if (raw >= 3) return 3;
  if (raw === 2) return 2;
  if (raw === 1) return 1;
  return 0;
}

export function formatUpgradedItemName(baseName: string, tier: GearUpgradeTier): string {
  if (tier === 0) return baseName;
  return `${baseName} +${tier} (${GEAR_UPGRADE_TIER_LABELS[tier]})`;
}

export function getGearUpgradeModifiers(
  item: ItemDef,
  tier: GearUpgradeTier
): Record<string, number> {
  if (tier <= 0) return {};
  if (item.type === 'weapon' || (item.type === 'artifact' && item.slot === 'bron')) {
    if (tier === 1) return { damage: 2 };
    if (tier === 2) return { damage: 4, critChance: 4 };
    return { damage: 6, critChance: 8 };
  }
  if (item.type === 'armor') {
    if (tier === 1) return { armor: 1 };
    if (tier === 2) return { armor: 2, hpMax: 5 };
    return { armor: 3, hpMax: 10, resist_ogluszenie: 10, resist_strach: 10 };
  }
  return {};
}

export function getGearUpgradeRequirement(
  item: ItemDef,
  nextTier: 1 | 2 | 3,
  state: OstrzeGameState,
  mode: 'smith' | 'camp' = 'smith'
): GearUpgradeRequirement {
  const hasFieldSmith = Boolean(state.character?.perks.includes('kowal_polowy'));
  const baseValue = Math.max(10, item.value ?? 20);
  const baseGold =
    nextTier === 1
      ? Math.min(120, Math.max(20, Math.round(baseValue * 0.45)))
      : nextTier === 2
        ? Math.min(220, Math.max(45, Math.round(baseValue * 0.85)))
        : Math.min(360, Math.max(95, Math.round(baseValue * 1.4)));

  const goldCost =
    mode === 'camp' ? 0 : hasFieldSmith ? Math.max(10, Math.round(baseGold * 0.75)) : baseGold;

  if (nextTier === 1) {
    return {
      nextTier,
      tierLabel: GEAR_UPGRADE_TIER_LABELS[1],
      goldCost,
      scrapQty: mode === 'camp' ? 2 : 1,
      acceptedTrophyIds:
        mode === 'camp' && hasFieldSmith
          ? []
          : [
              'skora_dzika',
              'kly_wilcze',
              'futro_lisa',
              'stal_cesarska',
              'rdzen_szklany',
              'odlamek_czarnego_szkla'
            ],
      trophyQty: mode === 'camp' && hasFieldSmith ? 0 : 1
    };
  }
  if (nextTier === 2) {
    return {
      nextTier,
      tierLabel: GEAR_UPGRADE_TIER_LABELS[2],
      goldCost,
      scrapQty: 2,
      acceptedTrophyIds: [
        'zolc_zmij',
        'rog_utopca',
        'stal_cesarska',
        'rdzen_szklany',
        'odlamek_czarnego_szkla'
      ],
      trophyQty: 1
    };
  }
  return {
    nextTier,
    tierLabel: GEAR_UPGRADE_TIER_LABELS[3],
    goldCost,
    scrapQty: 3,
    acceptedTrophyIds: [
      'bursztyn_blednika',
      'rdzen_szklany',
      'stal_cesarska',
      'odlamek_czarnego_szkla'
    ],
    trophyQty: 1
  };
}

function getInvQty(state: OstrzeGameState, itemId: string): number {
  return state.inventory.items.find((i) => i.id === itemId)?.qty ?? 0;
}

function addInvQty(state: OstrzeGameState, itemId: string, qty: number): void {
  const existing = state.inventory.items.find((i) => i.id === itemId);
  if (existing) existing.qty += qty;
  else state.inventory.items.push({ id: itemId, qty });
}

function consumeInvQty(state: OstrzeGameState, itemId: string, qty: number): void {
  const existing = state.inventory.items.find((i) => i.id === itemId);
  if (!existing) return;
  existing.qty -= qty;
  if (existing.qty <= 0) {
    state.inventory.items = state.inventory.items.filter((i) => i.id !== itemId);
  }
}

export function canUpgradeGear(
  itemId: string,
  state: OstrzeGameState,
  data: OriginGameData,
  mode: 'smith' | 'camp' = 'smith'
): GearUpgradeCheck {
  if (!state.character) return { ok: false, reason: 'Brak postaci' };
  const item = data.items.find((i) => i.id === itemId);
  if (!isUpgradeableGear(item) || !item) {
    return { ok: false, reason: 'Tego przedmiotu nie można przekuć' };
  }
  const hasItem =
    getInvQty(state, itemId) > 0 || Object.values(state.inventory.equipped).includes(itemId);
  if (!hasItem) return { ok: false, reason: 'Brak przedmiotu w ekwipunku' };

  const currentTier = getGearUpgradeTier(state, itemId);
  if (currentTier >= MAX_GEAR_UPGRADE_TIER) {
    return { ok: false, reason: 'Maksymalny poziom (+3 Runiczny)' };
  }
  if (mode === 'camp' && currentTier >= 1) {
    return { ok: false, reason: 'W Obozie wyhartujesz sprzęt tylko do +1 (dalej u Kowala)' };
  }

  const nextTier = (currentTier + 1) as 1 | 2 | 3;
  const req = getGearUpgradeRequirement(item, nextTier, state, mode);

  if (state.character.money < req.goldCost) {
    return { ok: false, reason: `Brak groszy (${req.goldCost} gr)`, requirement: req };
  }
  if (getInvQty(state, STEEL_SCRAP_ITEM_ID) < req.scrapQty) {
    return {
      ok: false,
      reason: `Brak: Złom stalowy (×${req.scrapQty})`,
      requirement: req
    };
  }

  let matchedTrophyId: string | undefined;
  if (req.trophyQty > 0 && req.acceptedTrophyIds.length > 0) {
    matchedTrophyId = req.acceptedTrophyIds.find((tid) => getInvQty(state, tid) >= req.trophyQty);
    if (!matchedTrophyId) {
      const names = req.acceptedTrophyIds
        .map((tid) => data.items.find((i) => i.id === tid)?.name ?? tid)
        .join(' lub ');
      return {
        ok: false,
        reason: `Brak: ${names}`,
        requirement: req
      };
    }
  }

  return { ok: true, requirement: req, matchedTrophyId };
}

export function upgradeGearItem(
  itemId: string,
  state: OstrzeGameState,
  data: OriginGameData,
  mode: 'smith' | 'camp' = 'smith'
): GearUpgradeResult {
  const check = canUpgradeGear(itemId, state, data, mode);
  if (!check.ok || !check.requirement || !state.character) {
    return { ok: false, message: check.reason ?? 'Nie można ulepszyć przedmiotu.' };
  }
  const item = data.items.find((i) => i.id === itemId)!;
  const req = check.requirement;

  state.character.money = Math.max(0, state.character.money - req.goldCost);
  consumeInvQty(state, STEEL_SCRAP_ITEM_ID, req.scrapQty);
  if (check.matchedTrophyId && req.trophyQty > 0) {
    consumeInvQty(state, check.matchedTrophyId, req.trophyQty);
  }

  if (!state.inventory.gearUpgrades) {
    state.inventory.gearUpgrades = {};
  }
  state.inventory.gearUpgrades[itemId] = req.nextTier;

  const upgradedName = formatUpgradedItemName(item.name, req.nextTier);
  return {
    ok: true,
    newTier: req.nextTier,
    message: `Przekuto: ${upgradedName}!`
  };
}

export function canSalvageGearItem(
  itemId: string,
  state: OstrzeGameState,
  data: OriginGameData
): GearSalvageCheck {
  const item = data.items.find((i) => i.id === itemId);
  if (!isUpgradeableGear(item) || !item) {
    return { ok: false, reason: 'Nie można rozłożyć na złom', scrapYield: 0 };
  }
  if (item.type === 'artifact' || (item.value ?? 0) <= 0) {
    return { ok: false, reason: 'Nie można rozłożyć artefaktu ani przedmiotu fabularnego', scrapYield: 0 };
  }
  const qty = getInvQty(state, itemId);
  if (qty <= 0) {
    return { ok: false, reason: 'Brak w plecaku', scrapYield: 0 };
  }
  const isEquipped = Object.values(state.inventory.equipped).includes(itemId);
  if (isEquipped && qty <= 1) {
    return { ok: false, reason: 'Najpierw zdejmij założony przedmiot', scrapYield: 0 };
  }

  const baseVal = item.value ?? 15;
  // Only grant upgrade-tier scrap when salvaging the last unequipped copy (matches shop sell guard).
  const upgradeTier = isEquipped || qty > 1 ? 0 : getGearUpgradeTier(state, itemId);
  const baseYield = baseVal >= 90 ? 3 : baseVal >= 40 ? 2 : 1;
  const perkBonus = state.character?.perks.includes('lowca_trofeow') ? 1 : 0;
  return { ok: true, scrapYield: baseYield + upgradeTier + perkBonus };
}

export function salvageGearItem(
  itemId: string,
  state: OstrzeGameState,
  data: OriginGameData
): GearSalvageResult {
  const item = data.items.find((i) => i.id === itemId);
  const check = canSalvageGearItem(itemId, state, data);
  if (!check.ok || !item) {
    return {
      ok: false,
      scrapGained: 0,
      itemName: item?.name ?? itemId,
      message: check.reason ?? 'Nie można rozłożyć przedmiotu.'
    };
  }

  consumeInvQty(state, itemId, 1);
  const remainingQty = getInvQty(state, itemId);
  const stillEquipped = Object.values(state.inventory.equipped).includes(itemId);
  if (remainingQty <= 0 && !stillEquipped && state.inventory.gearUpgrades?.[itemId]) {
    delete state.inventory.gearUpgrades[itemId];
  }
  addInvQty(state, STEEL_SCRAP_ITEM_ID, check.scrapYield);

  return {
    ok: true,
    scrapGained: check.scrapYield,
    itemName: item.name,
    message: `Rozłożono ${item.name} → Złom stalowy ×${check.scrapYield}.`
  };
}
