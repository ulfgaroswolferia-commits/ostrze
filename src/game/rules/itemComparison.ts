import type { ItemDef, OriginGameData, OstrzeGameState } from '../data/originTypes';
import { getGearUpgradeModifiers, getGearUpgradeTier } from './blacksmithing';
import { getEffectiveItemWeight } from './encumbrance';
import { escapeHtml } from '../ui/escapeHtml';

export interface ItemComparisonBadge {
  text: string;
  kind: 'up' | 'down';
}

export interface ItemComparisonSummary {
  equipSlot: string | null;
  statBadges: string[];
  diffBadges: ItemComparisonBadge[];
}

const MODIFIER_LABELS: Readonly<Record<string, string>> = {
  sila: 'Siła',
  zrecznosc: 'Zręczność',
  krzepa: 'Krzepa',
  bystrosc: 'Bystrość',
  rozum: 'Rozum',
  oglada: 'Ogłada',
  fart: 'Fart',
  hpMax: 'HP',
  ap: 'AP',
  carry: 'Udźwig',
  defense: 'Obrona',
  armor: 'Pancerz',
  damage: 'Obrażenia',
  critChance: '% Krytyk',
  fleeChance: '% Ucieczka',
  initiative: 'Inicjatywa',
  meleeHitChance: '% Trafienie wręcz',
  rangedHitChance: '% Trafienie dyst.',
  sieczna: '% Sieczna',
  drzewcowa: '% Drzewcowa',
  strzelecka: '% Strzelecka',
  proch: '% Broń palna',
  wrecz: '% Walka wręcz',
  miotanie: '% Miotanie',
  medycyna: '% Medycyna',
  skradanie: '% Skradanie',
  wymowa: '% Wymowa',
  handel: '% Handel',
  wiedza_tajemna: '% Wiedza tajemna',
  resist_strach: '% Odp. Strach',
  resist_ogluszenie: '% Odp. Ogłuszenie',
  resist_rozkojarzenie: '% Odp. Rozkojarzenie',
  resist_krwawienie: '% Odp. Krwawienie',
  resist_oslepienie: '% Odp. Oślepienie',
  resist_zamroczenie: '% Odp. Zamroczenie',
  effectDuration_strach: ' tur Strachu'
};

export function resolveItemEquipSlot(item: ItemDef | undefined): string | null {
  if (!item) return null;
  if (item.slot) return item.slot;
  if (item.type === 'weapon') return 'bron';
  return null;
}

export function describeItemStatsAndComparison(
  item: ItemDef | undefined,
  state: OstrzeGameState | null | undefined,
  data: OriginGameData
): ItemComparisonSummary {
  if (!item) {
    return { equipSlot: null, statBadges: [], diffBadges: [] };
  }

  const equipSlot = resolveItemEquipSlot(item);
  const statBadges: string[] = [];
  const itemUpgradeTier = state ? getGearUpgradeTier(state, item.id) : 0;
  const itemUpgradeMods = getGearUpgradeModifiers(item, itemUpgradeTier);
  const itemUpgradeDmg = itemUpgradeMods.damage ?? 0;
  const itemUpgradeArmor = itemUpgradeMods.armor ?? 0;

  if (Array.isArray(item.damage) && item.damage.length >= 2) {
    statBadges.push(
      `⚔️ ${item.damage[0] + itemUpgradeDmg}–${item.damage[1] + itemUpgradeDmg} obr.`
    );
  }
  if ((typeof item.armor === 'number' && item.armor > 0) || itemUpgradeArmor > 0) {
    statBadges.push(`🛡️ Pancerz ${(item.armor ?? 0) + itemUpgradeArmor}`);
  }
  if (itemUpgradeMods.critChance) {
    statBadges.push(`+${itemUpgradeMods.critChance}% Krytyk (Kuźnia)`);
  }
  if (Array.isArray(item.heal) && item.heal.length >= 2) {
    statBadges.push(
      item.heal[0] === item.heal[1]
        ? `❤️ +${item.heal[0]} HP`
        : `❤️ +${item.heal[0]}–${item.heal[1]} HP`
    );
  } else if (typeof item.healHp === 'number' && item.healHp > 0) {
    statBadges.push(`❤️ +${item.healHp} HP`);
  }
  if (item.modifiers) {
    for (const [k, val] of Object.entries(item.modifiers)) {
      if (typeof val !== 'number' || val === 0) continue;
      const label = MODIFIER_LABELS[k] ?? k;
      const sign = val > 0 ? '+' : '';
      statBadges.push(`${sign}${val}${label.startsWith('%') ? label : ' ' + label}`);
    }
  }

  const diffBadges: ItemComparisonBadge[] = [];
  if (equipSlot && state?.inventory?.equipped) {
    const equippedId = state.inventory.equipped[equipSlot];
    if (equippedId && equippedId !== item.id) {
      const equippedItem = data.items.find((i) => i.id === equippedId);
      const eqUpgradeTier = getGearUpgradeTier(state, equippedId);
      const eqUpgradeMods = equippedItem ? getGearUpgradeModifiers(equippedItem, eqUpgradeTier) : {};
      const eqUpgradeDmg = eqUpgradeMods.damage ?? 0;
      const eqUpgradeArmor = eqUpgradeMods.armor ?? 0;
      if (Array.isArray(item.damage) && item.damage.length >= 2) {
        const curAvg = (item.damage[0] + item.damage[1]) / 2 + itemUpgradeDmg;
        const eqAvg =
          equippedItem && Array.isArray(equippedItem.damage)
            ? (equippedItem.damage[0] + equippedItem.damage[1]) / 2 + eqUpgradeDmg
            : 0;
        const delta = Math.round((curAvg - eqAvg) * 10) / 10;
        if (delta > 0) {
          diffBadges.push({ text: `▲ +${delta} śr. obr.`, kind: 'up' });
        } else if (delta < 0) {
          diffBadges.push({ text: `▼ ${delta} śr. obr.`, kind: 'down' });
        }
      }
      if (
        typeof item.armor === 'number' ||
        typeof equippedItem?.armor === 'number' ||
        itemUpgradeArmor > 0 ||
        eqUpgradeArmor > 0
      ) {
        const curArmor = (item.armor ?? 0) + itemUpgradeArmor;
        const eqArmor = (equippedItem?.armor ?? 0) + eqUpgradeArmor;
        const delta = curArmor - eqArmor;
        if (delta > 0) {
          diffBadges.push({ text: `▲ +${delta} Pancerz`, kind: 'up' });
        } else if (delta < 0) {
          diffBadges.push({ text: `▼ ${delta} Pancerz`, kind: 'down' });
        }
      }
    }
  }

  const effectiveWeight = getEffectiveItemWeight(item);
  if ((item as { unburdened?: boolean }).unburdened === true) {
    statBadges.push('✨ 0 kg');
  } else if (effectiveWeight > 0) {
    const formattedW = Number.isInteger(effectiveWeight)
      ? `${effectiveWeight}`
      : effectiveWeight.toFixed(1);
    statBadges.push(`⚖️ ${formattedW} kg`);
  }

  return { equipSlot, statBadges, diffBadges };
}

export function isItemUpgradeForState(
  item: ItemDef | undefined,
  state: OstrzeGameState | null | undefined,
  data: OriginGameData
): boolean {
  if (!item || !state) return false;
  const { equipSlot, diffBadges } = describeItemStatsAndComparison(item, state, data);
  if (!equipSlot) return false;
  if (state.inventory.equipped[equipSlot] === item.id) return false;
  const hasUp = diffBadges.some((b) => b.kind === 'up');
  const hasDown = diffBadges.some((b) => b.kind === 'down');
  if (hasUp && !hasDown) return true;
  // Empty slot with any non-trivial gear stats is also an upgrade
  if (!state.inventory.equipped[equipSlot] && (item.type === 'weapon' || item.type === 'armor')) {
    return true;
  }
  return false;
}

export function computeItemPowerScore(
  item: ItemDef | undefined,
  state: OstrzeGameState | null | undefined
): number {
  if (!item) return 0;
  const level = state ? getGearUpgradeTier(state, item.id) : 0;
  const mods = item.modifiers ?? {};
  const modBonus =
    (typeof mods.damage === 'number' ? mods.damage : 0) +
    (typeof mods.armor === 'number' ? mods.armor * 2 : 0) +
    (typeof mods.hpMax === 'number' ? mods.hpMax * 0.25 : 0) +
    (typeof mods.critChance === 'number' ? mods.critChance * 0.25 : 0);

  if (item.type === 'weapon' || item.slot === 'bron') {
    const baseDmg = Array.isArray(item.damage) && item.damage.length >= 2
      ? (item.damage[0] + item.damage[1]) / 2
      : 0;
    return Number((baseDmg + level * 2 + modBonus).toFixed(2));
  }
  if (
    item.type === 'armor' ||
    item.slot === 'tulow' ||
    item.slot === 'glowa' ||
    item.slot === 'pancerz' ||
    item.slot === 'tarcza' ||
    item.slot === 'helm' ||
    item.slot === 'talizman'
  ) {
    const armor = (typeof item.armor === 'number' ? item.armor : 0) + level;
    return Number((armor * 2 + modBonus).toFixed(2));
  }
  if (Array.isArray(item.heal) && item.heal.length >= 2) {
    return (item.heal[0] + item.heal[1]) / 2;
  }
  if (typeof item.healHp === 'number') {
    return item.healHp;
  }
  return Number(modBonus.toFixed(2));
}

export function countBackpackUpgrades(
  entries: ReadonlyArray<{ id: string; qty: number }>,
  state: OstrzeGameState | null | undefined,
  data: OriginGameData
): number {
  if (!state) return 0;
  let count = 0;
  for (const entry of entries) {
    if (entry.qty <= 0) continue;
    const item = data.items.find((i) => i.id === entry.id);
    if (isItemUpgradeForState(item, state, data)) {
      count += 1;
    }
  }
  return count;
}

export function renderItemStatPillsHtml(
  item: ItemDef | undefined,
  state: OstrzeGameState | null | undefined,
  data: OriginGameData,
  showDiff = true
): string {
  const { statBadges, diffBadges } = describeItemStatsAndComparison(item, state, data);
  const visibleDiffs = showDiff ? diffBadges : [];
  if (statBadges.length === 0 && visibleDiffs.length === 0) return '';

  const statHtml = statBadges
    .map((b) => `<span class="ostrze-item-pill">${escapeHtml(b)}</span>`)
    .join('');
  const diffHtml = visibleDiffs
    .map(
      (d) =>
        `<span class="ostrze-item-pill ${d.kind === 'up' ? 'is-up' : 'is-down'}">${escapeHtml(d.text)}</span>`
    )
    .join('');

  return `<div class="ostrze-item-pills">${statHtml}${diffHtml}</div>`;
}
