import { getSlavicPortrait } from '@ulf/assets/slavicPortraits';
import { ostrzeAudio } from '../../audio/ostrzeAudio';
import { getPixArtMeta } from '../../assets/pixArt';
import { resolveHeroPortraitUrl } from '../../assets/painterlyPortraits';
import type {
  AttributeId,
  ConditionSpec,
  OriginGameData,
  OstrzeGameState,
  PerkDef,
  SkillId
} from '../../data/originTypes';
import { evaluateCondition } from '../../rules/conditions';
import {
  evaluateAchievements,
  evaluateCampaignProgress
} from '../../rules/achievements';
import {
  evaluateBestiaryEntries,
  HUNTER_LORE_KILL_THRESHOLD,
  HUNTER_MASTER_KILL_THRESHOLD,
  summarizeBestiaryProgress
} from '../../rules/bestiary';
import {
  formatUpgradedItemName,
  getForgeMaterialTierHint,
  getGearUpgradeTier,
  isForgeMaterialItem
} from '../../rules/blacksmithing';
import { findEquipmentSetsForItem, getActiveEquipmentSets } from '../../rules/equipmentSets';
import {
  getActiveWeaponMasteryBonuses,
  WEAPON_MASTERY_LABELS,
  WEAPON_MASTERY_ORDER
} from '../../rules/weaponMastery';
import { canDropInventoryItem, dropInventoryItem } from '../../rules/encumbrance';
import {
  canPickPerk,
  getAvailablePerks,
  pickPerk,
  spendAttributePoint,
  spendSkillPoint,
  xpRequiredForLevel
} from '../../rules/character';
import {
  getQuickBeltCapacity,
  isQuickBeltEligible,
  pinItemToQuickBelt
} from '../../rules/combatConsumables';
import { getStatusEffectAliases } from '../../rules/combatStatuses';
import type { SeededRng } from '../../rules/dice';
import {
  classifyInventoryItem,
  countInventoryByCategory,
  filterAndSortInventoryEntries,
  INVENTORY_SORT_META,
  type InventoryCategoryFilter,
  type InventorySortMode
} from '../../rules/inventoryFilter';
import {
  countBackpackUpgrades,
  isItemUpgradeForState,
  renderItemStatPillsHtml
} from '../../rules/itemComparison';
import { getIronWillStatus } from '../../rules/difficulty';
import { getStats } from '../../rules/stats';
import { getOstrzeLocationMeta } from '../../rules/travel';
import { escapeHtml } from '../escapeHtml';
import { mountModalCard } from '../mountModalCard';
import {
  EQUIPMENT_SLOT_META,
  INVENTORY_FILTER_META,
  renderSlavicIcon,
  type SlavicIconId
} from '../slavicIcons';

export type CharacterSheetTab = 'stats' | 'gear' | 'journal' | 'bestiary' | 'chronicle';

let activeGearCategoryFilter: InventoryCategoryFilter = 'all';
let activeGearSortMode: InventorySortMode = 'name';
let selectedQuickBeltSlot: number | null = null;

export function resetCharacterSheetUiState(): void {
  selectedQuickBeltSlot = null;
}

/**
 * Returns true if the hero has at least one unspent perk pick AND at least one eligible perk.
 */
export function hasUnspentPickablePerk(state: OstrzeGameState, data: OriginGameData): boolean {
  const ch = state.character;
  return Boolean(ch && ch.freePerkPicks > 0 && getAvailablePerks(state, data).length > 0);
}

/**
 * Resolves which Quick-Belt slot (0..3 -> keys [4]..[7]) a one-click "+ Pas" action should target.
 */
export function resolveTargetQuickBeltSlot(
  quickBelt: Array<string | null> | undefined,
  preferredSlot: number | null,
  capacity = 4
): number {
  const maxIdx = Math.max(3, capacity - 1);
  if (preferredSlot !== null && preferredSlot >= 0 && preferredSlot <= maxIdx) {
    return preferredSlot;
  }
  const belt = quickBelt ?? [null, null, null, null];
  for (let i = 0; i <= maxIdx; i++) {
    if (!belt[i]) return i;
  }
  return maxIdx;
}

const MODIFIER_LABELS: Record<string, { label: string; suffix?: string }> = {
  ap: { label: 'AP' },
  hpMax: { label: 'HP' },
  armor: { label: 'Pancerz' },
  damage: { label: 'obr.' },
  defense: { label: 'Obrona' },
  meleeHitChance: { label: 'Traf. wręcz', suffix: '%' },
  rangedHitChance: { label: 'Traf. dyst.', suffix: '%' },
  critChance: { label: 'Krytyk', suffix: '%' },
  initiative: { label: 'Inicjatywa' },
  fleeChance: { label: 'Ucieczka', suffix: '%' },
  carry: { label: 'Udźwig' },
  resist_ogluszenie: { label: 'Odp. ogłuszenie', suffix: '%' },
  resist_strach: { label: 'Odp. strach', suffix: '%' },
  resist_rozkojarzenie: { label: 'Odp. rozkojarzenie', suffix: '%' }
};

/**
 * Formats a perk's mechanical stat modifiers and special unlocks into compact Polish badges.
 */
export function formatPerkModifiers(perk: PerkDef, data: OriginGameData): string[] {
  const pills: string[] = [];
  const mods = perk.modifiers ?? {};
  for (const [key, val] of Object.entries(mods)) {
    if (typeof val !== 'number' || val === 0) continue;
    const sign = val > 0 ? '+' : '';
    const known = MODIFIER_LABELS[key];
    if (known) {
      pills.push(`${sign}${val}${known.suffix ?? ''} ${known.label}`);
      continue;
    }
    const skillDef = data.skills.find((s) => s.id === key);
    if (skillDef) {
      pills.push(`${sign}${val}% ${skillDef.name}`);
      continue;
    }
    const attrDef = data.attributes.find((a) => a.id === key);
    if (attrDef) {
      pills.push(`${sign}${val} ${attrDef.name}`);
      continue;
    }
    pills.push(`${sign}${val} ${key}`);
  }
  if (Array.isArray(perk.unlocks) && perk.unlocks.length > 0) {
    for (const u of perk.unlocks) {
      pills.push(u === 'finta' ? 'Odblokowuje: Finta (przełamuje Gardę)' : `Odblokowuje: ${u}`);
    }
  }
  if (perk.id === 'cyrulik') {
    pills.push('+25% leczenia');
  } else if (perk.id === 'sokole_oko' || perk.id === 'pewna_reka') {
    pills.push('+2 obr. rzutem');
  }
  return pills;
}

export interface PerkRequirementCheck {
  label: string;
  met: boolean;
}

/**
 * Evaluates each prerequisite of a perk against the character's permanent stats.
 */
export function formatPerkRequirements(
  perk: PerkDef,
  state: OstrzeGameState,
  data: OriginGameData
): PerkRequirementCheck[] {
  const ch = state.character;
  if (!ch) return [];
  const req = perk.requires as
    | { level?: number; attributes?: Partial<Record<AttributeId, number>>; skills?: Partial<Record<SkillId, number>> }
    | undefined;
  if (!req) return [];

  const permStats = getStats(state, data, { permanentOnly: true });
  const checks: PerkRequirementCheck[] = [];

  if (typeof req.level === 'number') {
    checks.push({
      label: `Poz. ${req.level}`,
      met: ch.level >= req.level
    });
  }
  if (req.attributes) {
    for (const [attrId, minVal] of Object.entries(req.attributes)) {
      if (typeof minVal !== 'number') continue;
      const attrName = data.attributes.find((a) => a.id === attrId)?.name ?? attrId;
      const cur = permStats.permanentAttributes[attrId as AttributeId] ?? 0;
      checks.push({
        label: `${attrName} ${minVal}`,
        met: cur >= minVal
      });
    }
  }
  if (req.skills) {
    for (const [skillId, minVal] of Object.entries(req.skills)) {
      if (typeof minVal !== 'number') continue;
      const skillName = data.skills.find((s) => s.id === skillId)?.name ?? skillId;
      const cur = permStats.skills[skillId as SkillId] ?? 0;
      checks.push({
        label: `${skillName} ${minVal}%`,
        met: cur >= minVal
      });
    }
  }
  return checks;
}

export function renderCharacterSheetView(params: {
  root: HTMLElement;
  state: OstrzeGameState;
  data: OriginGameData;
  rng: SeededRng;
  activeTab: CharacterSheetTab;
  closeGuardActive?: boolean;
  isCombatActive?: boolean;
  onSelectTab: (tab: CharacterSheetTab) => void;
  onUpdated: () => void;
  onShowToast: (text: string, tone: 'info' | 'gold' | 'success') => void;
  onRerender: () => void;
  onAttemptClose?: () => void;
  onCancelCloseGuard?: () => void;
  onClose: () => void;
}): void {
  const {
    root,
    state,
    data,
    rng,
    activeTab,
    closeGuardActive = false,
    isCombatActive = false,
    onSelectTab,
    onUpdated,
    onShowToast,
    onRerender,
    onAttemptClose,
    onCancelCloseGuard,
    onClose
  } = params;
  const ch = state.character;
  if (!ch) {
    onClose();
    return;
  }

  const stats = getStats(state, data);
  const cls = data.classes.find((c) => c.id === ch.classId);
  const curFloorXp = xpRequiredForLevel(ch.level, data.rules.leveling.xpStep);
  const nextLvXp = xpRequiredForLevel(ch.level + 1, data.rules.leveling.xpStep);
  const xpSpan = Math.max(1, nextLvXp - curFloorXp);
  const xpPct = Math.min(100, Math.max(0, Math.round(((ch.xp - curFloorXp) / xpSpan) * 100)));

  const attrMaxBase = data.rules.creator.attributeMax;
  const attrsHtml = data.attributes
    .map((attr) => {
      const val = stats.permanentAttributes[attr.id];
      const max = attrMaxBase + (data.rules.creator.gifts[attr.id] ?? 0);
      const canAdd = ch.freeAttributePoints > 0 && ch.attributes[attr.id] < max;
      return `
        <div class="ostrze-row ostrze-cs-stat-row" title="${escapeHtml(attr.description)}">
          <span class="ostrze-cs-stat-name">${escapeHtml(attr.name)}</span>
          <span class="ostrze-stepper">
            <strong class="ostrze-num">${val}</strong>
            ${canAdd ? `<button type="button" class="ostrze-step-btn is-upgrade" data-cs-attr="${attr.id}" title="Dodaj +1 do ${escapeHtml(attr.name)}">+</button>` : ''}
          </span>
        </div>
      `;
    })
    .join('');

  const taggedStep = data.rules.skills.taggedPointValue;
  const permStats = getStats(state, data, { permanentOnly: true });
  const skillsHtml = data.skills
    .map((sk) => {
      const val = stats.skills[sk.id];
      const permVal = permStats.skills[sk.id];
      const isTagged = ch.tagged.includes(sk.id);
      const step = isTagged ? taggedStep : 1;
      const canAdd = ch.freeSkillPoints > 0 && permVal < data.rules.skills.max;
      return `
        <div class="ostrze-row ostrze-cs-stat-row ${isTagged ? 'is-tagged' : ''}">
          <span class="ostrze-cs-stat-name">${escapeHtml(sk.name)}${isTagged ? ' <span class="ostrze-cs-star" title="Umiejętność oznaczona (+2% za punkt)">★</span>' : ''}</span>
          <span class="ostrze-stepper">
            <strong class="ostrze-num">${val}%</strong>
            ${canAdd ? `<button type="button" class="ostrze-step-btn is-upgrade is-skill-step" data-cs-skill="${sk.id}" title="Zwiększ ${escapeHtml(sk.name)} o +${Math.min(step, data.rules.skills.max - permVal)}%">+${Math.min(step, data.rules.skills.max - permVal)}</button>` : ''}
          </span>
        </div>
      `;
    })
    .join('');

  const availablePerks = getAvailablePerks(state, data);
  const maxPerks = data.rules.leveling.maxPerks;
  const perkInterval = data.rules.leveling.perkEveryLevels;
  const nextPerkLevel =
    ch.perks.length + ch.freePerkPicks >= maxPerks
      ? null
      : Math.ceil((ch.level + 1) / perkInterval) * perkInterval;

  const pickedPerksHtml =
    ch.perks.length > 0
      ? ch.perks
          .map((id) => {
            const p = data.perks.find((x) => x.id === id);
            const modPills = p ? formatPerkModifiers(p, data) : [];
            return `
              <div class="ostrze-perk-card is-owned">
                <div class="ostrze-perk-head">
                  <strong class="ostrze-perk-name">${escapeHtml(p?.name ?? id)}</strong>
                  <span class="ostrze-perk-owned-mark">✓</span>
                </div>
                ${
                  modPills.length > 0
                    ? `<div class="ostrze-perk-mods">${modPills.map((m) => `<span class="ostrze-perk-mod-pill">${escapeHtml(m)}</span>`).join('')}</div>`
                    : ''
                }
              </div>
            `;
          })
          .join('')
      : '<div class="ostrze-perk-empty">Brak wybranych talentów. Nowy talent odblokujesz co 2 poziomy.</div>';

  const perkChoicesHtml =
    ch.freePerkPicks > 0
      ? availablePerks.length > 0
        ? availablePerks
            .map((p) => {
              const modPills = formatPerkModifiers(p, data);
              return `
                <div class="ostrze-perk-card is-pickable">
                  <div class="ostrze-perk-head">
                    <strong class="ostrze-perk-name">${escapeHtml(p.name)}</strong>
                    <button type="button" class="ostrze-hub-btn is-alert ostrze-perk-pick-btn" data-cs-perk="${escapeHtml(p.id)}">Wybierz</button>
                  </div>
                  ${
                    modPills.length > 0
                      ? `<div class="ostrze-perk-mods">${modPills.map((m) => `<span class="ostrze-perk-mod-pill is-highlight">${escapeHtml(m)}</span>`).join('')}</div>`
                      : ''
                  }
                  <div class="ostrze-perk-desc">${escapeHtml(p.description ?? '')}</div>
                </div>
              `;
            })
            .join('')
        : '<div class="ostrze-perk-empty">Brak talentów spełniających wymagania. Rozdaj najpierw punkty Atrybutów lub Umiejętności.</div>'
      : '';

  const lockedPerks = data.perks.filter(
    (p) => !ch.perks.includes(p.id) && !canPickPerk(state, p, data)
  );
  const upcomingPerksHtml =
    ch.perks.length < maxPerks && lockedPerks.length > 0
      ? `
        <details class="ostrze-perk-preview" ${ch.freePerkPicks === 0 && ch.perks.length === 0 ? 'open' : ''}>
          <summary>Katalog talentów i wymagania (${lockedPerks.length})</summary>
          <div class="ostrze-perk-preview-list">
            ${lockedPerks
              .map((p) => {
                const modPills = formatPerkModifiers(p, data);
                const reqChecks = formatPerkRequirements(p, state, data);
                return `
                  <div class="ostrze-perk-card is-locked">
                    <div class="ostrze-perk-head">
                      <strong class="ostrze-perk-name">${escapeHtml(p.name)}</strong>
                    </div>
                    ${
                      modPills.length > 0
                        ? `<div class="ostrze-perk-mods">${modPills.map((m) => `<span class="ostrze-perk-mod-pill">${escapeHtml(m)}</span>`).join('')}</div>`
                        : ''
                    }
                    ${
                      reqChecks.length > 0
                        ? `<div class="ostrze-perk-reqs">${reqChecks
                            .map(
                              (r) =>
                                `<span class="ostrze-perk-req ${r.met ? 'is-met' : 'is-unmet'}">${r.met ? '✓' : '✕'} ${escapeHtml(r.label)}</span>`
                            )
                            .join('')}</div>`
                        : ''
                    }
                  </div>
                `;
              })
              .join('')}
          </div>
        </details>
      `
      : '';

  const gearCounts = countInventoryByCategory(state.inventory.items, data);
  if (activeGearCategoryFilter !== 'all' && gearCounts[activeGearCategoryFilter] === 0) {
    activeGearCategoryFilter = 'all';
  }
  const visibleInventoryEntries = filterAndSortInventoryEntries(
    state.inventory.items,
    state.inventory.equipped,
    data,
    activeGearCategoryFilter,
    activeGearSortMode,
    state
  );
  const backpackUpgradeCount = countBackpackUpgrades(state.inventory.items, state, data);
  const gearFiltersHtml = `
    <div class="ostrze-gear-filters" role="tablist" aria-label="Filtr kategorii ekwipunku">
      ${INVENTORY_FILTER_META
        .map(
          (f) => `
          <button
            type="button"
            class="ostrze-gear-filter-btn ${activeGearCategoryFilter === f.id ? 'is-active' : ''}"
            data-cs-gear-filter="${f.id}"
            ${f.id !== 'all' && gearCounts[f.id] === 0 ? 'disabled' : ''}
          >
            ${renderSlavicIcon(f.icon)}
            <span>${f.label}</span>
            <span class="ostrze-gear-filter-count">${gearCounts[f.id]}</span>
          </button>
        `
        )
        .join('')}
    </div>
    <div class="ostrze-sort-bar" aria-label="Sortowanie ekwipunku">
      <span class="ostrze-sort-label">Sortuj:</span>
      ${INVENTORY_SORT_META.map(
        (s) => `
        <button
          type="button"
          class="ostrze-sort-btn ${activeGearSortMode === s.id ? 'is-active' : ''}"
          data-cs-gear-sort="${s.id}"
        >${s.label}</button>
      `
      ).join('')}
      ${
        backpackUpgradeCount > 0
          ? `<button type="button" class="ostrze-upgrade-banner" data-cs-gear-sort="upgrades" title="Pokaż najlepsze ulepszenia na górze">▲ Ulepszenia w plecaku: <strong>${backpackUpgradeCount}</strong></button>`
          : ''
      }
    </div>
  `;

  const beltCapacity = getQuickBeltCapacity(state, data);
  const beltIndices = Array.from({ length: beltCapacity }, (_, i) => i);
  const quickBelt = state.inventory.quickBelt ?? Array<string | null>(beltCapacity).fill(null);
  const targetBeltSlot = resolveTargetQuickBeltSlot(quickBelt, selectedQuickBeltSlot, beltCapacity);
  const slotKeyLabel = (slotIdx: number): string => (slotIdx < 4 ? String(slotIdx + 4) : `S${slotIdx + 1}`);

  const quickBeltStripHtml = `
    <div class="ostrze-belt-strip" data-cs-quickbelt-strip="true">
      <div class="ostrze-belt-strip-head">
        <span class="ostrze-belt-strip-title ostrze-ico-title">${renderSlavicIcon('belt')}<span>Pas Szybkiego Użycia</span> <kbd class="ostrze-kbd">4–7</kbd>${beltCapacity > 4 ? ` <span class="ostrze-num">(${beltCapacity} sloty)</span>` : ''}</span>
        <span class="ostrze-belt-strip-hint">
          ${
            selectedQuickBeltSlot !== null
              ? `Wybrano docelowy slot [${slotKeyLabel(selectedQuickBeltSlot)}] — kliknij „+ Pas” przy przedmiocie.`
              : 'Kliknij „+ Pas” przy przedmiocie lub wybierz konkretny slot.'
          }
        </span>
      </div>
      <div class="ostrze-belt-slots-grid">
        ${beltIndices
          .map((slotIdx) => {
            const pinnedId = quickBelt[slotIdx] ?? null;
            const pinnedItem = pinnedId ? data.items.find((i) => i.id === pinnedId) : undefined;
            const pinnedQty = pinnedId
              ? state.inventory.items.find((i) => i.id === pinnedId)?.qty ?? 0
              : 0;
            const isTarget = selectedQuickBeltSlot === slotIdx;
            const kLabel = slotKeyLabel(slotIdx);
            return `
              <div
                class="ostrze-belt-slot ${pinnedId ? 'is-filled' : 'is-empty'} ${isTarget ? 'is-target' : ''}"
                data-cs-belt-slot-select="${slotIdx}"
                role="button"
                tabindex="0"
                title="${pinnedId ? `Slot [${kLabel}]: ${escapeHtml(pinnedItem?.name ?? pinnedId)}` : `Wybierz slot [${kLabel}] jako docelowy`}"
              >
                <kbd class="ostrze-kbd">${kLabel}</kbd>
                <div class="ostrze-belt-slot-info">
                  ${
                    pinnedId
                      ? `<strong class="ostrze-belt-slot-name">${escapeHtml(pinnedItem?.name ?? pinnedId)}</strong>
                         <span class="ostrze-belt-slot-qty ostrze-num">×${pinnedQty}</span>`
                      : `<span class="ostrze-belt-slot-empty">Wolny slot</span>`
                  }
                </div>
                ${
                  pinnedId
                    ? `<button type="button" class="ostrze-belt-slot-clear" data-cs-belt-unpin="${slotIdx}" title="Odepnij slot [${kLabel}]" aria-label="Odepnij">×</button>`
                    : ''
                }
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;

  const itemsHtml =
    visibleInventoryEntries.length > 0
      ? visibleInventoryEntries
          .map((entry) => {
            const item = data.items.find((i) => i.id === entry.id);
            const equipSlot = item?.slot ?? (item?.type === 'weapon' ? 'bron' : undefined);
            const isEquipped = Boolean(equipSlot && state.inventory.equipped[equipSlot] === entry.id);
            const canEquip = Boolean(equipSlot) && !isEquipped;
            const healRange = item?.heal;
            const healFlat = item?.healHp;
            const canRemoveEffect = Boolean(
              item?.removes?.some((effId) => {
                const aliases = getStatusEffectAliases(effId);
                return ch.effects.some((e) => aliases.includes(e.id));
              })
            );
            const hasHeal =
              (Array.isArray(healRange) && healRange[1] > 0) ||
              (typeof healFlat === 'number' && healFlat > 0);
            const hasApplies = Boolean(item?.type === 'consumable' && item.applies && item.applies.length > 0);
            const isFood = Boolean(item?.type === 'consumable' && item.food);
            const canUse =
              (hasHeal && ch.hp < stats.derived.hpMax) || canRemoveEffect || hasApplies || isFood;
            const useLabel = Array.isArray(healRange)
              ? healRange[0] === healRange[1]
                ? `Użyj (+${healRange[0]} HP)`
                : `Użyj (+${healRange[0]}–${healRange[1]} HP)`
              : typeof healFlat === 'number' && healFlat > 0
                ? `Użyj (+${healFlat} HP)`
                : isFood
                  ? 'Zjedz'
                  : 'Użyj';
            const beltEligible = isQuickBeltEligible(item);
            const pinnedSlotIdx = quickBelt.slice(0, beltCapacity).indexOf(entry.id);
            const beltPinHtml = beltEligible
              ? pinnedSlotIdx >= 0
                ? `<button type="button" class="ostrze-hub-btn ostrze-belt-pinned-btn" data-cs-belt-unpin="${pinnedSlotIdx}" title="Odepnij z pasa szybkiego użycia">Pas [${slotKeyLabel(pinnedSlotIdx)}] ✕</button>`
                : `<button type="button" class="ostrze-hub-btn ostrze-belt-pin-btn" data-cs-belt-quickpin="${escapeHtml(entry.id)}" title="Przypnij do slotu pasa [${slotKeyLabel(targetBeltSlot)}]">+ Pas [${slotKeyLabel(targetBeltSlot)}]</button>`
              : '';
            const statPillsHtml = renderItemStatPillsHtml(item, state, data);
            const isUpgrade = !isEquipped && isItemUpgradeForState(item, state, data);
            const upgradeTier = getGearUpgradeTier(state, entry.id);
            const displayName = formatUpgradedItemName(item?.name ?? entry.id, upgradeTier);
            const itemSets = findEquipmentSetsForItem(entry.id);
            const forgeHint = getForgeMaterialTierHint(entry.id);
            const isForgeMat = isForgeMaterialItem(entry.id);
            const isPureSellable =
              !isForgeMat &&
              itemSets.length === 0 &&
              !isEquipped &&
              pinnedSlotIdx < 0 &&
              !entry.id.startsWith('relikt_') &&
              Boolean(
                item &&
                  item.type !== 'quest' &&
                  (item.value ?? 0) > 0 &&
                  classifyInventoryItem(item) === 'other'
              );
            const itemSetBadgesHtml = itemSets
              .map(
                (setDef) =>
                  `<span class="ostrze-gear-set-tag" title="Element zestawu: ${escapeHtml(setDef.name)}">🛡️ ${escapeHtml(setDef.name)}</span>`
              )
              .join('');
            return `
              <div class="ostrze-row ostrze-gear-row${isUpgrade ? ' is-upgrade' : ''}">
                <div style="flex:1;min-width:0;">
                  <div class="ostrze-gear-item-line">
                    <strong>${escapeHtml(displayName)}</strong>
                    <span class="ostrze-shop-qty ostrze-num">×${entry.qty}</span>
                    ${isEquipped ? '<span class="ostrze-gear-equipped-tag">Założono</span>' : ''}
                    ${isUpgrade ? '<span class="ostrze-upgrade-tag">▲ Ulepszenie</span>' : ''}
                    ${pinnedSlotIdx >= 0 ? `<span class="ostrze-gear-belt-tag">Pas ${pinnedSlotIdx + 4}</span>` : ''}
                    ${itemSetBadgesHtml}
                    ${isForgeMat ? `<span class="ostrze-gear-forge-tag" title="Surowiec do Kuźni — chroniony przed masową sprzedażą">⚒️ Kuźnia${forgeHint ? ` (${escapeHtml(forgeHint)})` : ''}</span>` : ''}
                    ${isPureSellable ? '<span class="ostrze-shop-tag" title="Łup wyłącznie na sprzedaż — bezpiecznie sprzedasz jednym kliknięciem u kupca">🪙 Na sprzedaż</span>' : ''}
                  </div>
                  ${statPillsHtml}
                </div>
                <span class="ostrze-stepper">
                  ${beltPinHtml}
                  ${canEquip ? `<button type="button" class="ostrze-hub-btn" data-cs-equip="${escapeHtml(entry.id)}" ${isCombatActive ? 'disabled title="Nie można zmieniać ekwipunku w trakcie walki"' : ''}>Załóż</button>` : ''}
                  ${isEquipped && equipSlot ? `<button type="button" class="ostrze-hub-btn" data-cs-unequip="${escapeHtml(equipSlot)}" ${isCombatActive ? 'disabled title="Nie można zmieniać ekwipunku w trakcie walki"' : ''}>Zdejmij</button>` : ''}
                  ${canUse ? `<button type="button" class="ostrze-hub-btn" data-cs-use="${escapeHtml(entry.id)}" ${isCombatActive ? 'disabled title="W walce używaj Pasa [4–7]"' : ''}>${useLabel}</button>` : ''}
                  ${
                    canDropInventoryItem(state, data, entry.id).ok
                      ? `<button type="button" class="ostrze-hub-btn ostrze-drop-btn" data-cs-drop="${escapeHtml(entry.id)}" ${isCombatActive ? 'disabled title="Nie można porzucać przedmiotów w trakcie walki"' : 'title="Porzuć 1 szt. aby zmniejszyć obciążenie"'}>Porzuć</button>`
                      : ''
                  }
                </span>
              </div>
            `;
          })
          .join('')
      : '<div class="ostrze-subtitle" style="margin-bottom:0">Pusty plecak.</div>';

  const pendingPts = ch.freeAttributePoints + ch.freeSkillPoints + ch.freePerkPicks;
  const hpMax = Math.max(1, stats.derived.hpMax);
  const hpPct = Math.min(100, Math.max(0, Math.round((ch.hp / hpMax) * 100)));
  const wola = state.vars.wola ?? 0;
  const dlug = state.vars.dlug ?? 0;

  const knownSlotSet = new Set<string>(EQUIPMENT_SLOT_META.map((s) => s.slot));
  const extraEquippedSlots = Object.entries(state.inventory.equipped)
    .filter(([slot, itemId]) => !knownSlotSet.has(slot) && typeof itemId === 'string' && itemId.length > 0)
    .map(([slot]) => ({ slot, label: slot, icon: 'pack' as SlavicIconId }));

  const allEquipmentSlots: ReadonlyArray<{ slot: string; label: string; icon: SlavicIconId }> = [
    ...EQUIPMENT_SLOT_META,
    ...extraEquippedSlots
  ];
  const activeSets = getActiveEquipmentSets(state, data);
  const hasMasterGearPerk = ch.perks.includes('mistrz_rynsztunku');
  const activeSetsHtml =
    activeSets.length > 0
      ? `
        <div class="ostrze-sets-box" data-cs-equipment-sets="true">
          <h4>🛡️ Zestawy ekwipunku</h4>
          ${activeSets
            .map((st) => {
              const hasBonus = st.unlockedTiers.length > 0;
              const tiersHtml = st.set.tiers
                .map((tier) => {
                  const unlocked = st.equippedCount >= tier.piecesRequired;
                  return `<div class="ostrze-set-tier ${unlocked ? 'is-unlocked' : 'is-locked'}"><strong>(${tier.piecesRequired}/3)</strong> ${escapeHtml(tier.summary)}</div>`;
                })
                .join('');
              return `
                <div class="ostrze-set-card ${hasBonus ? 'is-active' : ''}">
                  <div class="ostrze-set-head">
                    <strong>${escapeHtml(st.set.name)}</strong>
                    <span class="ostrze-num">${st.equippedCount}/3</span>
                  </div>
                  ${tiersHtml}
                </div>
              `;
            })
            .join('')}
          ${
            hasMasterGearPerk && activeSets.some((s) => s.unlockedTiers.length > 0)
              ? '<div class="ostrze-set-perk-note">★ Mistrz Rynsztunku aktywny: +1 Pancerz, +6 maks. HP</div>'
              : ''
          }
        </div>
      `
      : '';

  const equippedHtml = `
    <div class="ostrze-equip-slots-grid" data-cs-equip-slots="true">
      ${allEquipmentSlots
        .map(({ slot, label, icon }) => {
          const itemId = state.inventory.equipped[slot];
          const hasItem = typeof itemId === 'string' && itemId.length > 0;
          const item = hasItem ? data.items.find((i) => i.id === itemId) : undefined;
          const upgradeTier = hasItem ? getGearUpgradeTier(state, itemId) : 0;
          const equipDisplayName = hasItem ? formatUpgradedItemName(item?.name ?? itemId, upgradeTier) : '';
          const pills = hasItem ? renderItemStatPillsHtml(item, state, data, false) : '';
          return `
            <div class="ostrze-equip-slot-card ${hasItem ? 'is-filled' : 'is-empty'}" data-equip-slot="${escapeHtml(slot)}">
              <div class="ostrze-equip-slot-top">
                <span class="ostrze-equip-slot-badge">${renderSlavicIcon(icon)}<span>${escapeHtml(label)}</span></span>
                ${
                  hasItem
                    ? `<button type="button" class="ostrze-equip-unequip-btn" data-cs-unequip="${escapeHtml(slot)}" ${isCombatActive ? 'disabled title="Nie można zmieniać ekwipunku w trakcie walki"' : `aria-label="Zdejmij ${escapeHtml(equipDisplayName)}" title="Zdejmij ${escapeHtml(equipDisplayName)}"`}>Zdejmij</button>`
                    : ''
                }
              </div>
              <div class="ostrze-equip-slot-body">
                ${
                  hasItem
                    ? `<strong class="ostrze-equip-slot-name">${escapeHtml(equipDisplayName)}</strong>${pills}`
                    : `<span class="ostrze-equip-slot-empty">Pusty slot</span>`
                }
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  const questEntries = Object.entries(state.quests).filter(([, st]) => st && st !== 'none');
  const activeQuests = questEntries.filter(([, st]) => st === 'active');
  const doneQuests = questEntries.filter(([, st]) => st === 'completed');
  const archivedQuests = questEntries.filter(([, st]) => st === 'archived');

  const moralCompass =
    wola >= dlug + 2
      ? {
          label: 'Własna wola',
          desc: 'Idziesz własną drogą i nie pozwalasz, by cudze przysięgi trzymały cię na uwięzi (bliżej „Świętego spokoju”).'
        }
      : dlug >= wola + 2
        ? {
            label: 'Ciężar długu',
            desc: 'Pamiętasz każdy rachunek i każde zobowiązanie ze szlaku — szukasz domknięcia bez zbędnej krwi (bliżej „Ciszy po wirze”).'
          }
        : {
            label: 'Równowaga szlaku',
            desc: 'Wola i Dług pozostają w równowadze — o finale przesądzą twoje ostatnie wybory na Łysej Skale.'
          };

  const formatAtHint = (at?: string): string => {
    if (!at) return '';
    const [locId, spotId] = at.split('.');
    const locName = getOstrzeLocationMeta(locId)?.name ?? locId.replace(/_/g, ' ');
    if (!spotId) return locName;
    return `${locName} · ${spotId.replace(/_/g, ' ')}`;
  };

  const isObjectiveDone = (done?: ConditionSpec): boolean => {
    if (!done) return false;
    return evaluateCondition(done, state, data);
  };

  const renderQuestList = (list: Array<[string, string]>, emptyMsg: string): string => {
    if (list.length === 0) return `<div class="ostrze-subtitle" style="margin-bottom:0">${emptyMsg}</div>`;
    return list
      .map(([qId, status]) => {
        const def = data.quests.find((q) => q.id === qId);
        const objectivesHtml =
          status === 'active' && def?.objectives && def.objectives.length > 0
            ? `<ul class="ostrze-quest-objectives">${def.objectives
                .map((obj) => {
                  const done = isObjectiveDone(obj.done);
                  const hint = obj.locationHint || formatAtHint(obj.at);
                  return `<li class="ostrze-quest-obj ${done ? 'is-done' : ''}">
                    <span class="ostrze-quest-obj-mark">${done ? '✓' : '○'}</span>
                    <span>${escapeHtml(obj.text)}${hint ? ` <em class="ostrze-quest-obj-loc">(${escapeHtml(hint)})</em>` : ''}</span>
                  </li>`;
                })
                .join('')}</ul>`
            : '';
        const statusBadge =
          status === 'completed'
            ? `${renderSlavicIcon('check')}<span>Ukończone</span>`
            : status === 'archived'
              ? `<span>Pozostawione za sobą</span>`
              : `${renderSlavicIcon('quest')}<span>Aktywne</span>`;
        return `
          <div class="ostrze-row ostrze-quest-row ${status === 'completed' || status === 'archived' ? 'is-completed' : ''}">
            <div style="flex:1;min-width:0;">
              <strong class="ostrze-quest-name">${escapeHtml(def?.name ?? qId)}</strong>
              ${def?.description ? `<div class="ostrze-shop-desc ostrze-lore-copy">${escapeHtml(def.description)}</div>` : ''}
              ${objectivesHtml}
            </div>
            <span class="ostrze-seal-tag ${status === 'completed' ? 'is-done' : status === 'archived' ? '' : 'is-active'}">
              ${statusBadge}
            </span>
          </div>
        `;
      })
      .join('');
  };

  const keepsakeDefs: Array<{
    id: string;
    owner: string;
    echoFlag: string;
    honoredText: string;
    pendingText: string;
  }> = [
    {
      id: 'kosc_skarimira',
      owner: 'Skarimir',
      echoFlag: 'echo_skarimir_kosc',
      honoredText: 'Uczczony rzutem kością w karczmie Wilczego Brodu.',
      pendingText: 'Czeka na ostatni rzut w karczmie „Pod Wilczym Kłem”.'
    },
    {
      id: 'miedziak_ragnoslawy',
      owner: 'Ragnosława',
      echoFlag: 'echo_ragnoslawa_toast',
      honoredText: 'Zakład spełniony — piwo postawione w Wilczym Brodzie.',
      pendingText: 'Zastaw za pierwsze piwo w karczmie Wilczego Brodu.'
    },
    {
      id: 'list_wojmira',
      owner: 'Wojmir Cienki',
      echoFlag: 'echo_wojmir_list',
      honoredText: state.flags.echo_wojmir_list_wyslany
        ? 'Przekazany Wrzoskowi dla gońca do Brzeziny.'
        : 'Zachowany przy sercu jako pamiątka.',
      pendingText: 'Zapieczętowany list do matki — do przekazania lub zachowania w karczmie.'
    }
  ];

  const keepsakesHtml = keepsakeDefs
    .filter((k) => {
      const hasItem = state.inventory.items.some((i) => i.id === k.id && i.qty > 0);
      return hasItem || Boolean(state.flags[k.echoFlag]);
    })
    .map((k) => {
      const item = data.items.find((i) => i.id === k.id);
      const honored = Boolean(state.flags[k.echoFlag]);
      return `
        <div class="ostrze-keepsake-card">
          <div class="ostrze-notice-head">
            <span class="ostrze-notice-title ostrze-ico-title">${renderSlavicIcon('candle')}<span>${escapeHtml(item?.name ?? k.owner)}</span></span>
            <span class="ostrze-seal-tag ${honored ? 'is-done' : ''}">${honored ? `${renderSlavicIcon('check')}<span>Uczczono</span>` : 'Pamiątka'}</span>
          </div>
          <div class="ostrze-shop-desc ostrze-lore-copy">${escapeHtml(honored ? k.honoredText : k.pendingText)}</div>
        </div>
      `;
    })
    .join('');

  const progress = evaluateCampaignProgress(state, data);
  const achievements = evaluateAchievements(state, data);
  const readableKnownPlaces = Array.from(
    new Set(
      state.world.knownPlaces.map((id) => {
        const normalized = id === 'brzezina' ? 'brzezina_dziedziniec' : id;
        return getOstrzeLocationMeta(normalized)?.name ?? id;
      })
    )
  );

  const bestiaryEntries = evaluateBestiaryEntries(state, data);
  const bestiarySummary = summarizeBestiaryProgress(bestiaryEntries);
  const unlockedBestiaryCount = bestiarySummary.unlocked;
  const bestiaryCardsHtml = bestiaryEntries
    .map((entry) => {
      if (!entry.unlocked) {
        return `
          <div class="ostrze-bestiary-card is-locked" data-bestiary-unlocked="0" data-bestiary-mastered="0">
            <div class="ostrze-bestiary-head">
              <strong class="ostrze-ico-title">${renderSlavicIcon('beast')}<span>Nieznany przeciwnik</span></strong>
              <span class="ostrze-shop-tag">${escapeHtml(entry.archetypeLabel)}</span>
            </div>
            <div class="ostrze-shop-desc ostrze-lore-copy">Spotkaj lub pokonaj tego wroga na szlaku, aby poznać jego siedlisko, słabości i łupy.</div>
          </div>
        `;
      }
      const pixMeta = entry.pixArtId ? getPixArtMeta(entry.pixArtId) : null;
      const portraitHtml = pixMeta
        ? `<div class="ostrze-bestiary-portrait-wrap"><img class="ostrze-bestiary-portrait ostrze-pix-art" src="${escapeHtml(pixMeta.dataUri)}" width="${pixMeta.width}" height="${pixMeta.height}" alt="${escapeHtml(entry.name)}" /></div>`
        : '';
      const resistHtml = entry.resistances
        .map(
          (r) =>
            `<span class="ostrze-combat-pill ${r.kind === 'resist' ? 'is-resist' : 'is-weak'}">${escapeHtml(r.label)}</span>`
        )
        .join('');
      const hunterBadge = entry.masterTierActive
        ? `<span class="ostrze-combat-pill is-weak ostrze-ico-pill" title="Pokonano co najmniej ${HUNTER_MASTER_KILL_THRESHOLD} szt. — Mistrz Tropu (+2 obr. i +5% kryt.)">${renderSlavicIcon('trophy')}<span>Mistrz Tropu (+2 obr. · +5% kryt.)</span></span>`
        : entry.hunterLoreActive
          ? `<span class="ostrze-combat-pill is-defend ostrze-ico-pill" title="Pokonano co najmniej ${HUNTER_LORE_KILL_THRESHOLD} szt. — stała premia +1 obr. (${entry.killCount}/${HUNTER_MASTER_KILL_THRESHOLD} do Mistrza Tropu)">${renderSlavicIcon('target')}<span>Wiedza Łowiecka (+1 obr.) · ${entry.killCount}/${HUNTER_MASTER_KILL_THRESHOLD}</span></span>`
          : `<span class="ostrze-shop-tag">Pokonano: ${entry.killCount}/${HUNTER_LORE_KILL_THRESHOLD} do premii +1 obr.</span>`;
      const lootTagsHtml = entry.lootDrops
        .map((drop) => `<span class="ostrze-shop-tag">${escapeHtml(drop)}</span>`)
        .join('');
      return `
        <div class="ostrze-bestiary-card is-unlocked" data-bestiary-unlocked="1" data-bestiary-mastered="${entry.hunterLoreActive ? '1' : '0'}">
          <div class="ostrze-bestiary-top">
            ${portraitHtml}
            <div class="ostrze-bestiary-meta">
              <div class="ostrze-bestiary-head">
                <strong class="ostrze-bestiary-name">${escapeHtml(entry.name)}</strong>
                <span class="ostrze-shop-tag">${escapeHtml(entry.archetypeLabel)}</span>
              </div>
              <div class="ostrze-bestiary-stats">
                <span>HP: <strong class="ostrze-num">${entry.hp}</strong></span>
                <span>AP: <strong class="ostrze-num">${entry.ap}</strong></span>
                <span>Obrona: <strong class="ostrze-num">${entry.defense}</strong></span>
                <span>Pokonano: <strong class="ostrze-num">${entry.killCount}</strong></span>
              </div>
              <div class="ostrze-combat-pills" style="margin-top:5px;">
                ${hunterBadge}
                ${resistHtml}
              </div>
            </div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px;font-size:12px;color:#d6d3d1;">
            <span><strong>📍 Siedlisko:</strong> ${escapeHtml(entry.habitat)}</span>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-top:5px;">
            <span style="font-size:11px;color:#a8a29e;margin-right:2px;">🎒 Łupy:</span>
            ${lootTagsHtml}
          </div>
          <div class="ostrze-shop-desc ostrze-lore-copy" style="margin-top:8px;">${escapeHtml(entry.loreText)}</div>
          <div class="ostrze-bestiary-tip">${renderSlavicIcon('tip')}<span><strong>Taktyka:</strong> ${escapeHtml(entry.tacticalTip)}</span></div>
        </div>
      `;
    })
    .join('');

  const achievementsGridHtml = achievements
    .map(
      (ach) => `
        <div class="ostrze-ach-card ${ach.unlocked ? 'is-unlocked' : ''}">
          <div class="ostrze-ach-seal ${ach.unlocked ? 'is-unlocked' : ''}">
            ${renderSlavicIcon(ach.unlocked ? 'trophy' : 'star')}
          </div>
          <div class="ostrze-ach-body">
            <div class="ostrze-ach-title">${escapeHtml(ach.title)}</div>
            <div class="ostrze-ach-desc">${escapeHtml(ach.description)}</div>
          </div>
        </div>
      `
    )
    .join('');

  const levelUpBannerHtml =
    pendingPts > 0
      ? `
        <div class="ostrze-levelup-banner" data-cs-levelup-banner="true">
          <span class="ostrze-levelup-label">Awans — do rozdania:</span>
          <div class="ostrze-levelup-steps">
            ${
              ch.freeAttributePoints > 0
                ? `<span class="ostrze-levelup-pill is-pending">Atrybuty <strong>+${ch.freeAttributePoints}</strong></span>`
                : ''
            }
            ${
              ch.freeSkillPoints > 0
                ? `<span class="ostrze-levelup-pill is-pending">Umiejętności <strong>+${ch.freeSkillPoints}</strong></span>`
                : ''
            }
            ${
              ch.freePerkPicks > 0
                ? `<button type="button" class="ostrze-levelup-pill is-perk-cta" data-cs-focus-perks="true">★ Wybierz Talent <strong>+${ch.freePerkPicks}</strong> →</button>`
                : ''
            }
          </div>
        </div>
      `
      : '';

  const weaponId = state.inventory?.equipped?.bron;
  const weapon = weaponId ? data.items.find((it) => it.id === weaponId) : undefined;
  const wMin = (weapon?.damage?.[0] ?? 2) + stats.derived.bonusDamage;
  const wMax = (weapon?.damage?.[1] ?? 4) + stats.derived.bonusDamage;
  const wLabel = weapon ? weapon.name : 'Walka wręcz';
  const hasResists =
    stats.derived.resistStrach > 0 ||
    stats.derived.resistOgluszenie > 0 ||
    stats.derived.resistRozkojarzenie > 0;

  const tabContentHtml =
    activeTab === 'stats'
      ? `
        ${levelUpBannerHtml}
        <div class="ostrze-cs-stats-grid">
          <div class="ostrze-panel ostrze-cs-col ${ch.freeAttributePoints > 0 ? 'is-action-ready' : ''}" data-preserve-scroll="cs-attrs">
            <h3>
              Atrybuty
              ${ch.freeAttributePoints > 0 ? `<span class="ostrze-panel-badge">+${ch.freeAttributePoints} pkt</span>` : ''}
            </h3>
            ${attrsHtml}
            <h3 class="ostrze-cs-subhead">Pochodne bojowe</h3>
            <div class="ostrze-cs-derived-grid">
              <div class="ostrze-cs-derived-item" title="${escapeHtml(wLabel)}">
                <span>Obrażenia</span>
                <strong class="ostrze-num">${wMin}–${wMax}</strong>
              </div>
              <div class="ostrze-cs-derived-item">
                <span>Pancerz / Obr.</span>
                <strong class="ostrze-num">${stats.derived.armor} / ${stats.derived.defense}</strong>
              </div>
              <div class="ostrze-cs-derived-item">
                <span>Traf. wręcz / dyst.</span>
                <strong class="ostrze-num">+${stats.derived.meleeHitChance}% / +${stats.derived.rangedHitChance}%</strong>
              </div>
              <div class="ostrze-cs-derived-item">
                <span>Krytyk / Inic.</span>
                <strong class="ostrze-num">${stats.derived.critChance}% / ${stats.derived.initiative}</strong>
              </div>
              ${
                stats.derived.bonusDamage !== 0
                  ? `<div class="ostrze-cs-derived-item"><span>Premia obr.</span><strong class="ostrze-num">+${stats.derived.bonusDamage}</strong></div>`
                  : ''
              }
              ${
                hasResists
                  ? `<div class="ostrze-cs-derived-item"><span>Odp. Str/Ogł/Roz</span><strong class="ostrze-num">${stats.derived.resistStrach}/${stats.derived.resistOgluszenie}/${stats.derived.resistRozkojarzenie}%</strong></div>`
                  : ''
              }
            </div>
            ${(() => {
              const activeMastery = getActiveWeaponMasteryBonuses(state, data);
              const masteryRows = WEAPON_MASTERY_ORDER.map((mType) => {
                const lvl = Math.max(0, Math.min(100, Math.floor(ch.mastery?.[mType] ?? 0)));
                const meta = WEAPON_MASTERY_LABELS[mType];
                const isActive = activeMastery.type === mType;
                return `
                  <div class="ostrze-mastery-row ${isActive ? 'is-active' : ''}">
                    <span class="ostrze-mastery-name">${meta.icon} ${escapeHtml(meta.name)}</span>
                    <div class="ostrze-mastery-track"><div class="ostrze-mastery-fill" style="width:${lvl}%"></div></div>
                    <strong class="ostrze-num ostrze-mastery-val">${lvl}/100</strong>
                  </div>
                `;
              }).join('');
              const bonusSummary = activeMastery.type
                ? `Aktywna (${WEAPON_MASTERY_LABELS[activeMastery.type].name}): +${activeMastery.hitBonus}% traf. · +${activeMastery.damagePercent}% obr. · +${activeMastery.defenseBonus} Obr.`
                : 'Brak aktywnej biegłości broni.';
              return `
                <div class="ostrze-mastery-box" data-cs-mastery="true">
                  <div class="ostrze-mastery-head">
                    <span>Biegłość broni</span>
                    <span class="ostrze-mastery-hint">${escapeHtml(bonusSummary)}</span>
                  </div>
                  ${masteryRows}
                </div>
              `;
            })()}
          </div>

          <div class="ostrze-panel ostrze-cs-col ${ch.freeSkillPoints > 0 ? 'is-action-ready' : ''}" data-preserve-scroll="cs-skills">
            <h3>
              Umiejętności
              ${ch.freeSkillPoints > 0 ? `<span class="ostrze-panel-badge">+${ch.freeSkillPoints} pkt</span>` : ''}
            </h3>
            ${skillsHtml}
          </div>

          <div class="ostrze-panel ostrze-cs-col ostrze-cs-perks-col ${ch.freePerkPicks > 0 ? 'is-perk-ready' : ''}" data-cs-perks-panel="true" data-preserve-scroll="cs-perks">
            <h3>
              Talenty (${ch.perks.length}/${maxPerks})
              ${
                ch.freePerkPicks > 0
                  ? `<span class="ostrze-panel-badge is-perk-alert">★ Wybierz: ${ch.freePerkPicks}</span>`
                  : nextPerkLevel
                    ? `<span class="ostrze-panel-badge is-muted">Nast. poz. ${nextPerkLevel}</span>`
                    : ''
              }
            </h3>
            ${
              ch.freePerkPicks > 0
                ? `<div class="ostrze-perk-pick-section" data-cs-perk-picker="true">
                    <div class="ostrze-perk-section-label">Dostępne teraz (${availablePerks.length}):</div>
                    ${perkChoicesHtml}
                  </div>`
                : ''
            }
            ${
              ch.perks.length > 0 || ch.freePerkPicks === 0
                ? `<div class="ostrze-perk-owned-section">
                    ${ch.freePerkPicks > 0 && ch.perks.length > 0 ? '<div class="ostrze-perk-section-label">Posiadane talenty:</div>' : ''}
                    ${pickedPerksHtml}
                  </div>`
                : ''
            }
            ${upcomingPerksHtml}
          </div>
        </div>
      `
      : activeTab === 'gear'
        ? `
          ${quickBeltStripHtml}
          <div class="ostrze-creator-grid ostrze-cs-two-col">
            <div class="ostrze-panel ostrze-cs-col" data-preserve-scroll="cs-equipped">
              <h3>Założony ekwipunek</h3>
              ${equippedHtml}
              ${activeSetsHtml}
            </div>
            <div class="ostrze-panel ostrze-cs-col" data-preserve-scroll="cs-bag">
              <h3>Plecak (${state.inventory.items.length})</h3>
              ${(() => {
                const cw = stats.derived.carryWeight;
                const mc = Math.max(1, stats.derived.carry);
                const hl = stats.derived.hardCarryLimit;
                const pct = Math.min(100, Math.round((cw / mc) * 100));
                const st = stats.derived.encumbranceStatus;
                const statusLabel =
                  st === 'immobile'
                    ? `🚫 Limit twardy (> ${hl} kg) — nie możesz podróżować ani kupować!`
                    : st === 'overburdened'
                      ? '⚠️ Przeciążony (-1 AP/turę, -10 Obrony)'
                      : 'Udźwig w normie';
                return `
                  <div class="ostrze-carry-bar is-${st}" data-cs-carry-bar="true" data-carry-status="${st}">
                    <div class="ostrze-carry-head">
                      <span>⚖️ Udźwig: <strong class="ostrze-num">${cw.toFixed(1)} / ${mc} kg</strong></span>
                      <span class="ostrze-carry-status">${statusLabel}</span>
                    </div>
                    <div class="ostrze-carry-track"><div class="ostrze-carry-fill" style="width:${pct}%"></div></div>
                  </div>
                `;
              })()}
              ${gearFiltersHtml}
              ${itemsHtml}
            </div>
          </div>
        `
        : activeTab === 'journal'
          ? `
          <div class="ostrze-creator-grid ostrze-cs-two-col">
            <div class="ostrze-panel ostrze-cs-col" data-preserve-scroll="cs-quests">
              <h3>Aktywne zadania (${activeQuests.length})</h3>
              ${renderQuestList(activeQuests, 'Brak aktywnych zadań.')}
              <h3 class="ostrze-cs-subhead">Ukończone zadania (${doneQuests.length})</h3>
              ${renderQuestList(doneQuests, 'Brak ukończonych zadań.')}
              ${
                archivedQuests.length > 0
                  ? `<h3 class="ostrze-cs-subhead">Pozostawione za sobą (${archivedQuests.length})</h3>${renderQuestList(archivedQuests, '')}`
                  : ''
              }
            </div>
            <div class="ostrze-panel ostrze-cs-col" data-preserve-scroll="cs-keepsakes">
              <h3>Kompas szlaku · ${escapeHtml(moralCompass.label)}</h3>
              <div class="ostrze-shop-desc ostrze-lore-copy" data-moral-compass="true">
                <strong>Wola: ${wola} · Dług: ${dlug}</strong> — ${escapeHtml(moralCompass.desc)}
              </div>
              <h3 class="ostrze-cs-subhead">Pamiątki z Brzeziny</h3>
              ${
                keepsakesHtml ||
                '<div class="ostrze-subtitle" style="margin-bottom:0">Nie niesiesz jeszcze żadnych osobistych pamiątek po towarzyszach.</div>'
              }
              <h3 class="ostrze-cs-subhead">Poznane lokacje (${readableKnownPlaces.length} / ${progress.totalLocations})</h3>
              <div class="ostrze-shop-desc">${escapeHtml(readableKnownPlaces.join(', ') || 'Brzezina — Dziedziniec')}</div>
            </div>
          </div>
        `
          : activeTab === 'bestiary'
            ? `
          <div class="ostrze-panel ostrze-cs-col" data-cs-bestiary="true" data-preserve-scroll="cs-bestiary">
            <h3>Bestiariusz i Wiedza Łowiecka (${unlockedBestiaryCount} / ${bestiarySummary.total})</h3>
            <p class="ostrze-subtitle" style="margin-bottom:8px;">Pokonanie <strong>${HUNTER_LORE_KILL_THRESHOLD} szt.</strong> daje <strong>Wiedzę Łowiecką (+1 obr.)</strong>, a <strong>${HUNTER_MASTER_KILL_THRESHOLD} szt.</strong> — <strong>Mistrza Tropu (+2 obr. i +5% kryt.)</strong>.</p>
            <div class="ostrze-progress-item" style="margin-bottom:10px;">
              <div class="ostrze-row">
                <span>Odkryte gatunki: <strong class="ostrze-num">${bestiarySummary.unlocked}/${bestiarySummary.total} (${bestiarySummary.pctUnlocked}%)</strong></span>
                <span style="font-size:12px;color:#d6d3d1;">Poziom I: <strong>${bestiarySummary.tier1Count}</strong> · Poziom II: <strong>${bestiarySummary.tier2Count}</strong></span>
              </div>
              <div class="ostrze-progress-track"><div class="ostrze-progress-fill" style="width:${bestiarySummary.pctUnlocked}%"></div></div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;" role="group" aria-label="Filtr bestiariusza">
              <button type="button" class="ostrze-btn is-primary" data-bestiary-filter="all">Wszystkie (${bestiarySummary.total})</button>
              <button type="button" class="ostrze-btn" data-bestiary-filter="unlocked">Odkryte (${bestiarySummary.unlocked})</button>
              <button type="button" class="ostrze-btn" data-bestiary-filter="mastered">Mistrzostwo (${bestiarySummary.tier1Count})</button>
            </div>
            <div class="ostrze-bestiary-grid">
              ${bestiaryCardsHtml}
            </div>
          </div>
        `
            : `
          <div class="ostrze-creator-grid ostrze-cs-two-col" data-cs-chronicle="true">
            <div class="ostrze-panel ostrze-cs-col" data-preserve-scroll="cs-progress">
              <h3>Postęp kampanii</h3>
              <div class="ostrze-chronicle-bars">
                ${progress.chapters
                  .map(
                    (ch) => `
                  <div class="ostrze-progress-item">
                    <div class="ostrze-row"><span>${escapeHtml(ch.label)}</span><strong class="ostrze-num">${ch.pct}%</strong></div>
                    <div class="ostrze-progress-track"><div class="ostrze-progress-fill" style="width:${ch.pct}%"></div></div>
                  </div>
                `
                  )
                  .join('')}
              </div>
              <h3 class="ostrze-cs-subhead">Statystyki wyprawy</h3>
              <div class="ostrze-row"><span>Dzień wyprawy</span><strong>Dzień ${progress.daysElapsed}</strong></div>
              <div class="ostrze-row"><span>Atmosfera i pora</span><strong>${escapeHtml(progress.atmosphereLabel)}</strong></div>
              <div class="ostrze-row"><span>Odkryte lokacje</span><strong class="ostrze-num">${progress.visitedCount} / ${progress.totalLocations}</strong></div>
              <div class="ostrze-row"><span>Zadania (ukończone / aktywne)</span><strong class="ostrze-num">${progress.completedQuests} / ${progress.activeQuests}</strong></div>
              <div class="ostrze-row"><span>Doświadczenie / Talenty</span><strong class="ostrze-num">${progress.totalXp} XP · ${progress.perksCount}</strong></div>
            </div>
            <div class="ostrze-panel ostrze-cs-col" data-preserve-scroll="cs-achievements">
              <h3>Dokonania (${progress.unlockedAchievements} / ${progress.totalAchievements})</h3>
              <div class="ostrze-ach-grid">
                ${achievementsGridHtml}
              </div>
            </div>
          </div>
        `;

  const perkGuardVisible = closeGuardActive && hasUnspentPickablePerk(state, data);
  const requestClose = (): void => {
    if (onAttemptClose) {
      onAttemptClose();
    } else {
      onClose();
    }
  };

  const heroPortraitUrl = resolveHeroPortraitUrl(ch.classId);
  const footerHtml = perkGuardVisible
    ? `
        <div class="ostrze-modal-footer is-perk-guard" data-cs-perk-guard="true">
          <span class="ostrze-perk-guard-text ostrze-ico-title">${renderSlavicIcon('warn')}<span>Masz jeszcze niewybrany Talent (${ch.freePerkPicks})!</span></span>
          <div class="ostrze-perk-guard-actions">
            <button type="button" class="ostrze-hub-btn is-alert" data-cs-guard-go-perks="true">Przejdź do Talentów</button>
            <button type="button" class="ostrze-hub-btn" data-cs-guard-force-close="true">Zamknij mimo to</button>
          </div>
        </div>
      `
    : `
        <div class="ostrze-modal-footer">
          <span class="ostrze-modal-footer-hint">
            ${
              activeTab === 'stats'
                ? '★ Umiejętności oznaczone rosną o +2% za punkt · Talenty odblokowują się co 2 poziomy.'
                : activeTab === 'gear'
                  ? 'Przypnij opatrunki i mikstury do Pasa [4–7], aby używać ich szybko w walce.'
                  : 'Naciśnij ESC, aby wrócić do gry.'
            }
          </span>
          <button type="button" class="ostrze-btn ostrze-modal-close-btn" id="ostrze-cs-close">Zamknij <kbd class="ostrze-kbd">ESC</kbd></button>
        </div>
      `;

  mountModalCard(
    root,
    'ostrze-card ostrze-cs-card',
    `
        <div class="ostrze-cs-header">
          <div class="ostrze-cs-identity-wrap">
            <div class="ostrze-cs-portrait-frame">
              <img class="ostrze-cs-portrait" src="${escapeHtml(heroPortraitUrl)}" alt="${escapeHtml(ch.name)}" />
            </div>
            <div class="ostrze-cs-identity">
              <h2 class="ostrze-title ostrze-cs-hero-name">${escapeHtml(ch.name)} <span class="ostrze-cs-level-pill">Poz. ${ch.level}</span>${
              getIronWillStatus(state) === 'intact'
                ? ' <span class="ostrze-ironwill-pill" title="Tryb Honorowy — Pieczęć Nienaruszona">🛡️ Żelazna Wola</span>'
                : getIronWillStatus(state) === 'broken'
                  ? ' <span class="ostrze-ironwill-pill is-broken" title="Pieczęć Żelaznej Woli złamana w walce">💔 Pieczęć Złamana</span>'
                  : ''
            }</h2>
              <div class="ostrze-shop-meta">
                <span class="ostrze-shop-tag">${escapeHtml(cls?.name ?? ch.classId)}</span>
                <span class="ostrze-shop-tag ostrze-num">AP: ${stats.derived.ap}</span>
                <span class="ostrze-shop-tag ostrze-num">Wola: ${wola} · Dług: ${dlug}</span>
                <span class="ostrze-purse-pill ostrze-ico-pill">${renderSlavicIcon('coin')}<strong class="ostrze-num">${ch.money} gr</strong></span>
              </div>
            </div>
          </div>
          <div class="ostrze-cs-header-right">
            <div class="ostrze-cs-bars">
              <div class="ostrze-hp-bar">
                <div class="ostrze-hp-fill ${hpPct <= 30 ? 'is-low' : ''}" style="width:${hpPct}%"></div>
                <span class="ostrze-hp-label">${ch.hp} / ${hpMax} HP</span>
              </div>
              <div class="ostrze-cs-xp-row" title="XP: ${ch.xp} / ${nextLvXp}">
                <div class="ostrze-xp-bar" style="margin:0;flex:1;">
                  <div class="ostrze-xp-fill" style="width:${xpPct}%"></div>
                </div>
                <span class="ostrze-cs-xp-text ostrze-num">${ch.xp}/${nextLvXp} XP</span>
              </div>
            </div>
            <button type="button" class="ostrze-modal-close-x" data-cs-close-top="true" aria-label="Zamknij" title="Zamknij [ESC]">×</button>
          </div>
        </div>

        <div class="ostrze-cs-tabs" role="tablist" aria-label="Sekcje karty postaci">
          <button type="button" role="tab" aria-selected="${activeTab === 'stats'}" class="ostrze-cs-tab ${activeTab === 'stats' ? 'is-active' : ''}" data-cs-tab="stats">
            ${renderSlavicIcon('star')}<span>Postać i Rozwój</span> <kbd class="ostrze-kbd">K</kbd> ${pendingPts > 0 ? `<span class="ostrze-cs-tab-badge">+${pendingPts}</span>` : ''}
          </button>
          <button type="button" role="tab" aria-selected="${activeTab === 'gear'}" class="ostrze-cs-tab ${activeTab === 'gear' ? 'is-active' : ''}" data-cs-tab="gear">
            ${renderSlavicIcon('weapon')}<span>Ekwipunek (${state.inventory.items.length})</span> <kbd class="ostrze-kbd">I</kbd>
          </button>
          <button type="button" role="tab" aria-selected="${activeTab === 'journal'}" class="ostrze-cs-tab ${activeTab === 'journal' ? 'is-active' : ''}" data-cs-tab="journal">
            ${renderSlavicIcon('quest')}<span>Dziennik</span> <kbd class="ostrze-kbd">J</kbd> ${activeQuests.length > 0 ? `<span class="ostrze-cs-tab-count">${activeQuests.length}</span>` : ''}
          </button>
          <button type="button" role="tab" aria-selected="${activeTab === 'bestiary'}" class="ostrze-cs-tab ${activeTab === 'bestiary' ? 'is-active' : ''}" data-cs-tab="bestiary">
            ${renderSlavicIcon('beast')}<span>Bestiariusz (${unlockedBestiaryCount}/${bestiaryEntries.length})</span> <kbd class="ostrze-kbd">B</kbd>
          </button>
          <button type="button" role="tab" aria-selected="${activeTab === 'chronicle'}" class="ostrze-cs-tab ${activeTab === 'chronicle' ? 'is-active' : ''}" data-cs-tab="chronicle">
            ${renderSlavicIcon('trophy')}<span>Kronika (${progress.unlockedAchievements}/${progress.totalAchievements})</span>
          </button>
        </div>

        <div class="ostrze-cs-body" data-preserve-scroll="cs-body">
          ${tabContentHtml}
        </div>

        ${footerHtml}
    `,
    { onOverlayBackdropClick: requestClose }
  );

  root.querySelectorAll<HTMLElement>('[data-cs-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextTab = btn.dataset.csTab as CharacterSheetTab | undefined;
      if (nextTab && nextTab !== activeTab) {
        ostrzeAudio.playUiClick();
        onSelectTab(nextTab);
      }
    });
  });

  root.querySelector('[data-cs-focus-perks]')?.addEventListener('click', () => {
    const perksPanel = root.querySelector<HTMLElement>('[data-cs-perks-panel]');
    perksPanel?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    perksPanel?.classList?.add('is-pulse-highlight');
    window.setTimeout(() => perksPanel?.classList?.remove('is-pulse-highlight'), 900);
  });

  root.querySelectorAll<HTMLElement>('[data-cs-gear-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextFilter = btn.dataset.csGearFilter as InventoryCategoryFilter | undefined;
      if (nextFilter && nextFilter !== activeGearCategoryFilter) {
        ostrzeAudio.playUiClick();
        activeGearCategoryFilter = nextFilter;
        onRerender();
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-cs-gear-sort]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextSort = btn.dataset.csGearSort as InventorySortMode | undefined;
      if (nextSort && nextSort !== activeGearSortMode) {
        ostrzeAudio.playUiClick();
        activeGearSortMode = nextSort;
        onRerender();
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-cs-attr]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const attrId = btn.dataset.csAttr as AttributeId;
      if (spendAttributePoint(state, attrId, data)) {
        ostrzeAudio.playUiClick();
        onUpdated();
        onRerender();
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-cs-skill]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const skillId = btn.dataset.csSkill as SkillId;
      if (spendSkillPoint(state, skillId, data)) {
        ostrzeAudio.playUiClick();
        onUpdated();
        onRerender();
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-cs-perk]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const perkId = btn.dataset.csPerk ?? '';
      const perkDef = data.perks.find((p) => p.id === perkId);
      if (pickPerk(state, perkId, data)) {
        ostrzeAudio.playPerkPick();
        if (perkDef) {
          onShowToast(`Wybrano talent: ${perkDef.name}`, 'gold');
        }
        onUpdated();
        onRerender();
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-cs-drop]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isCombatActive) {
        onShowToast('W trakcie walki nie możesz porzucać przedmiotów!', 'info');
        return;
      }
      const itemId = btn.dataset.csDrop ?? '';
      const check = canDropInventoryItem(state, data, itemId);
      if (!check.ok) {
        onShowToast(check.reason ?? 'Nie można porzucić tego przedmiotu.', 'info');
        return;
      }
      const item = data.items.find((i) => i.id === itemId);
      if (
        check.needsConfirm &&
        typeof window !== 'undefined' &&
        typeof window.confirm === 'function'
      ) {
        const confirmed = window.confirm(
          `Na pewno chcesz trwale porzucić cenny przedmiot: ${item?.name ?? itemId}?`
        );
        if (!confirmed) return;
      }
      const res = dropInventoryItem(state, data, itemId, 1);
      if (res.ok) {
        if (state.character) {
          const maxHp = getStats(state, data).derived.hpMax;
          state.character.hp = Math.max(1, Math.min(maxHp, state.character.hp));
        }
        onShowToast(res.message, 'info');
        onUpdated();
        onRerender();
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-cs-equip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isCombatActive) {
        onShowToast('W trakcie walki nie możesz zmieniać ekwipunku!', 'info');
        return;
      }
      const itemId = btn.dataset.csEquip ?? '';
      const item = data.items.find((i) => i.id === itemId);
      const equipSlot = item?.slot ?? (item?.type === 'weapon' ? 'bron' : undefined);
      if (item && equipSlot) {
        state.inventory.equipped[equipSlot] = itemId;
        if (state.character) {
          const maxHp = getStats(state, data).derived.hpMax;
          state.character.hp = Math.max(1, Math.min(maxHp, state.character.hp));
        }
        if (item.slot === 'pas') {
          const nextCap = getQuickBeltCapacity(state, data);
          if (state.inventory.quickBelt && state.inventory.quickBelt.length > nextCap) {
            state.inventory.quickBelt = state.inventory.quickBelt.slice(0, nextCap);
          }
          if (selectedQuickBeltSlot !== null && selectedQuickBeltSlot >= nextCap) {
            selectedQuickBeltSlot = null;
          }
        }
        onShowToast(`Założono: ${item.name}`, 'info');
        onUpdated();
        onRerender();
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-cs-unequip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isCombatActive) {
        onShowToast('W trakcie walki nie możesz zmieniać ekwipunku!', 'info');
        return;
      }
      const slot = btn.dataset.csUnequip ?? '';
      const prevId = state.inventory.equipped[slot];
      if (slot && prevId) {
        const prevItem = data.items.find((i) => i.id === prevId);
        delete state.inventory.equipped[slot];
        if (slot === 'pas') {
          const nextCap = getQuickBeltCapacity(state, data);
          if (state.inventory.quickBelt && state.inventory.quickBelt.length > nextCap) {
            state.inventory.quickBelt = state.inventory.quickBelt.slice(0, nextCap);
          }
          if (selectedQuickBeltSlot !== null && selectedQuickBeltSlot >= nextCap) {
            selectedQuickBeltSlot = null;
          }
        }
        if (state.character) {
          const maxHp = getStats(state, data).derived.hpMax;
          state.character.hp = Math.max(1, Math.min(maxHp, state.character.hp));
        }
        onShowToast(`Zdjęto: ${prevItem?.name ?? prevId}`, 'info');
        onUpdated();
        onRerender();
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-cs-use]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (isCombatActive) {
        onShowToast('W walce używaj przedmiotów z Pasa Szybkiego Użycia [4–7]!', 'info');
        return;
      }
      const itemId = btn.dataset.csUse ?? '';
      const item = data.items.find((i) => i.id === itemId);
      const invEntry = state.inventory.items.find((i) => i.id === itemId);
      if (item && invEntry && invEntry.qty > 0 && state.character) {
        const curStats = getStats(state, data);
        const maxHp = curStats.derived.hpMax;
        const hasCyrulik = state.character.perks.includes('cyrulik');
        let healed = 0;
        if (Array.isArray(item.heal)) {
          const [lo, hi] = item.heal;
          const skillBonus = item.healSkill ? (curStats.skills[item.healSkill] ?? 0) : 0;
          let rawHeal = Math.floor(rng.int(lo, hi) * (1 + skillBonus / 100));
          if (hasCyrulik && rawHeal > 0) rawHeal = Math.ceil(rawHeal * 1.25);
          healed = Math.max(0, Math.min(maxHp - state.character.hp, rawHeal));
          state.character.hp += healed;
        } else if (typeof item.healHp === 'number' && item.healHp > 0) {
          const rawHeal = hasCyrulik ? Math.ceil(item.healHp * 1.25) : item.healHp;
          healed = Math.max(0, Math.min(maxHp - state.character.hp, rawHeal));
          state.character.hp += healed;
        }
        if (Array.isArray(item.removes) && item.removes.length > 0) {
          const removeSet = new Set<string>();
          for (const effId of item.removes) {
            for (const alias of getStatusEffectAliases(effId)) {
              removeSet.add(alias);
            }
          }
          state.character.effects = state.character.effects.filter(
            (eff) => !removeSet.has(eff.id)
          );
        }
        if (item.food) {
          state.character.effects = state.character.effects.filter(
            (eff) => eff.id !== 'glod_lekki' && eff.id !== 'glod' && eff.id !== 'glod_konanie'
          );
          state.vars.hours_without_food = 0;
        }
        const appliedNames: string[] = [];
        if (Array.isArray(item.applies) && item.applies.length > 0) {
          for (const effId of item.applies) {
            const def = data.effects.find((d) => d.id === effId);
            const durationHours = def?.unit === 'hour' && typeof def.duration === 'number' ? def.duration : 2;
            const existing = state.character.effects.find((e) => e.id === effId);
            if (existing) {
              if (def?.stack === 'stack') {
                existing.stacks = Math.min(def.maxStacks ?? 3, existing.stacks + 1);
              }
              existing.remainingHours = Math.max(existing.remainingHours ?? 0, durationHours);
            } else {
              state.character.effects.push({ id: effId, stacks: 1, remainingHours: durationHours });
            }
            appliedNames.push(def?.name ?? effId);
          }
        }
        invEntry.qty -= 1;
        if (invEntry.qty <= 0) {
          state.inventory.items = state.inventory.items.filter((i) => i.id !== itemId);
        }
        const toastParts: string[] = [];
        if (healed > 0) toastParts.push(`+${healed} HP`);
        if (item.food) toastParts.push('zaspokojono głód');
        if (appliedNames.length > 0) toastParts.push(appliedNames.join(', '));
        onShowToast(
          toastParts.length > 0 ? `Użyto ${item.name} (${toastParts.join(' · ')})` : `Użyto ${item.name}`,
          'success'
        );
        onUpdated();
        onRerender();
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-cs-belt-slot-select]').forEach((slotEl) => {
    const toggleSlot = (): void => {
      const idx = Number(slotEl.dataset.csBeltSlotSelect);
      if (!Number.isNaN(idx)) {
        ostrzeAudio.playUiClick();
        selectedQuickBeltSlot = selectedQuickBeltSlot === idx ? null : idx;
        onRerender();
      }
    };
    slotEl.addEventListener('click', (ev) => {
      if ((ev.target as HTMLElement | null)?.closest('[data-cs-belt-unpin]')) return;
      toggleSlot();
    });
    slotEl.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        toggleSlot();
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-cs-belt-quickpin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const itemId = btn.dataset.csBeltQuickpin ?? '';
      if (itemId) {
        const slotIdx = resolveTargetQuickBeltSlot(state.inventory.quickBelt, selectedQuickBeltSlot, beltCapacity);
        pinItemToQuickBelt(state, slotIdx, itemId);
        selectedQuickBeltSlot = null;
        ostrzeAudio.playUiClick();
        onShowToast(`Przypięto do pasa szybkiego użycia [Slot ${slotKeyLabel(slotIdx)}].`, 'info');
        onUpdated();
        onRerender();
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-cs-belt-unpin]').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const slotIdx = Number(btn.dataset.csBeltUnpin);
      if (!Number.isNaN(slotIdx)) {
        pinItemToQuickBelt(state, slotIdx, null);
        ostrzeAudio.playUiClick();
        onShowToast(`Odpięto slot [${slotKeyLabel(slotIdx)}] (powrót do auto-doboru).`, 'info');
        onUpdated();
        onRerender();
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-bestiary-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.bestiaryFilter ?? 'all';
      ostrzeAudio.playUiClick();
      root.querySelectorAll<HTMLElement>('[data-bestiary-filter]').forEach((other) => {
        other.classList.toggle('is-primary', other === btn);
      });
      root.querySelectorAll<HTMLElement>('.ostrze-bestiary-card').forEach((card) => {
        const isUnlocked = card.dataset.bestiaryUnlocked === '1';
        const isMastered = card.dataset.bestiaryMastered === '1';
        const show =
          mode === 'all' ||
          (mode === 'unlocked' && isUnlocked) ||
          (mode === 'mastered' && isMastered);
        card.style.display = show ? '' : 'none';
      });
    });
  });

  root.querySelector('#ostrze-cs-close')?.addEventListener('click', requestClose);
  root.querySelector('[data-cs-close-top]')?.addEventListener('click', requestClose);

  root.querySelector('[data-cs-guard-go-perks]')?.addEventListener('click', () => {
    ostrzeAudio.playUiClick();
    onCancelCloseGuard?.();
    if (activeTab !== 'stats') {
      onSelectTab('stats');
    } else {
      const perksPanel = root.querySelector<HTMLElement>('[data-cs-perks-panel]');
      perksPanel?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
      perksPanel?.classList?.add('is-pulse-highlight');
      window.setTimeout(() => perksPanel?.classList?.remove('is-pulse-highlight'), 900);
    }
  });

  root.querySelector('[data-cs-guard-force-close]')?.addEventListener('click', () => {
    ostrzeAudio.playUiClick();
    onClose();
  });
}
