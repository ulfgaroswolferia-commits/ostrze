import type {
  AttributeId,
  OriginGameData,
  OstrzeGameState,
  SkillId
} from '../data/originTypes';
import { timeOfDay } from './time';
import { getShrineBlessingByEffectId } from './slavicShrines';
import { getGearUpgradeModifiers, getGearUpgradeTier } from './blacksmithing';
import { getEquipmentSetSummaryModifiers } from './equipmentSets';
import { getActiveWeaponMasteryBonuses } from './weaponMastery';
import { getEncumbranceState, type EncumbranceStatus } from './encumbrance';

export interface ModifierSource {
  kind: 'class' | 'perk' | 'timeOfDay' | 'item' | 'upgrade' | 'set' | 'effect' | 'phenomenon';
  id: string;
  modifiers: Record<string, number>;
  permanent: boolean;
}

export interface ComputedStats {
  attributes: Record<AttributeId, number>;
  permanentAttributes: Record<AttributeId, number>;
  skills: Record<SkillId, number>;
  derived: {
    hpMax: number;
    ap: number;
    carry: number;
    carryWeight: number;
    hardCarryLimit: number;
    encumbranceStatus: EncumbranceStatus;
    defense: number;
    rangedHitChance: number;
    meleeHitChance: number;
    masteryDamagePercent: number;
    masteryHitBonus: number;
    masteryDefenseBonus: number;
    critChance: number;
    fleeChance: number;
    initiative: number;
    armor: number;
    reduction: Record<string, number>;
    bonusDamage: number;
    resistStrach: number;
    resistOgluszenie: number;
    resistRozkojarzenie: number;
    resistKrwawienie: number;
    resistZamroczenie: number;
    resistOslepienie: number;
    effectDurationStrach: number;
  };
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value));

function withBystroscPenalty(
  data: OriginGameData,
  modifiers: Record<string, number> | undefined,
  penalty: number | undefined,
  exemptSkillIds?: ReadonlySet<string>
): Record<string, number> {
  const out: Record<string, number> = { ...(modifiers ?? {}) };
  if (typeof penalty === 'number' && penalty !== 0) {
    for (const skill of data.skills) {
      if (exemptSkillIds?.has(skill.id)) continue;
      if (skill.primary === 'bystrosc' || skill.secondary === 'bystrosc') {
        out[skill.id] = (out[skill.id] ?? 0) + penalty;
      }
    }
  }
  return out;
}

function collectSources(state: OstrzeGameState, data: OriginGameData): ModifierSource[] {
  const ch = state.character;
  if (!ch) return [];

  const sources: ModifierSource[] = [];

  const cls = data.classes.find((c) => c.id === ch.classId);
  if (cls?.modifiers) {
    sources.push({ kind: 'class', id: cls.id, modifiers: cls.modifiers, permanent: true });
  }

  for (const perkId of ch.perks) {
    const perk = data.perks.find((p) => p.id === perkId);
    if (perk?.modifiers) {
      sources.push({ kind: 'perk', id: perk.id, modifiers: perk.modifiers, permanent: true });
    }
  }

  const todId = timeOfDay(state.time.minutes, data.rules);
  const todEntry = data.rules.timeOfDay.find((e) => e.id === todId);
  if (todEntry) {
    const nightExempt = todId === 'noc' ? new Set<string>(['skradanie']) : undefined;
    sources.push({
      kind: 'timeOfDay',
      id: todId,
      modifiers: withBystroscPenalty(data, todEntry.modifiers, todEntry.bystroscSkillPenalty, nightExempt),
      permanent: false
    });
  }

  const equipped = state.inventory?.equipped ?? {};
  for (const [slot, itemId] of Object.entries(equipped)) {
    if (!itemId || slot === 'bron_zapas' || slot === 'bron_druga') continue;
    const item = data.items.find((it) => it.id === itemId);
    if (item?.modifiers) {
      sources.push({ kind: 'item', id: item.id, modifiers: item.modifiers, permanent: false });
    }
    if (item?.passive) {
      if (Array.isArray(item.passive)) {
        const curCharge = state.artifactCharges?.[item.id] ?? item.charge?.start ?? 0;
        item.passive.forEach((entry, idx) => {
          if (typeof entry?.minCharge === 'number' && curCharge < entry.minCharge) {
            return;
          }
          if (entry?.modifiers && Object.keys(entry.modifiers).length > 0) {
            sources.push({
              kind: 'item',
              id: `${item.id}_passive_${idx}`,
              modifiers: entry.modifiers,
              permanent: false
            });
          }
        });
      } else if (Object.keys(item.passive).length > 0) {
        sources.push({
          kind: 'item',
          id: `${item.id}_passive`,
          modifiers: item.passive,
          permanent: false
        });
      }
    }
    if (item) {
      const upgradeTier = getGearUpgradeTier(state, item.id);
      if (upgradeTier > 0) {
        const upMods = getGearUpgradeModifiers(item, upgradeTier);
        if (Object.keys(upMods).length > 0) {
          sources.push({
            kind: 'upgrade',
            id: `${item.id}_t${upgradeTier}`,
            modifiers: upMods,
            permanent: false
          });
        }
      }
    }
  }

  const setMods = getEquipmentSetSummaryModifiers(state, data);
  if (Object.keys(setMods).length > 0) {
    sources.push({ kind: 'set', id: 'equipment_sets', modifiers: setMods, permanent: false });
  }

  for (const eff of ch.effects) {
    const def = data.effects.find((e) => e.id === eff.id);
    const shrine = def ? null : getShrineBlessingByEffectId(eff.id);
    const rawMods = def?.modifiers ?? shrine?.modifiers;
    if (!rawMods) continue;
    const scaled: Record<string, number> = {};
    for (const [k, v] of Object.entries(rawMods)) {
      if (typeof v === 'number') {
        scaled[k] = v * eff.stacks;
      }
    }
    sources.push({ kind: 'effect', id: eff.id, modifiers: scaled, permanent: false });
  }

  if (state.world.activePhenomenon) {
    const phen = data.phenomena.find((p) => p.id === state.world.activePhenomenon);
    if (phen) {
      sources.push({
        kind: 'phenomenon',
        id: phen.id,
        modifiers: withBystroscPenalty(data, phen.modifiers, phen.bystroscSkillPenalty),
        permanent: false
      });
    }
  }

  return sources;
}

function sumKey(sources: ModifierSource[], key: string): number {
  let total = 0;
  for (const s of sources) {
    const v = s.modifiers[key];
    if (typeof v === 'number') total += v;
  }
  return total;
}

/**
 * Pure computation of Ostrze attributes, skills, and derived values.
 * Mirrors origin/src/systems/stats.js without mutating base character values.
 */
export function getStats(
  state: OstrzeGameState,
  data: OriginGameData,
  opts: { permanentOnly?: boolean } = {}
): ComputedStats {
  const ch = state.character;
  if (!ch) {
    throw new Error('getStats: brak postaci w stanie gry');
  }

  const allSources = collectSources(state, data).filter(
    (s) => !(opts.permanentOnly && !s.permanent)
  );
  const permSources = allSources.filter((s) => s.permanent);

  const permanentAttributes = {} as Record<AttributeId, number>;
  const attributes = {} as Record<AttributeId, number>;

  for (const attr of data.attributes) {
    const base = ch.attributes[attr.id];
    permanentAttributes[attr.id] = base + sumKey(permSources, attr.id);
    attributes[attr.id] = Math.max(0, base + sumKey(allSources, attr.id));
  }

  const skRules = data.rules.skills;
  const skills = {} as Record<SkillId, number>;
  for (const skill of data.skills) {
    const tagged = ch.tagged.includes(skill.id);
    const base =
      skRules.primaryMult * permanentAttributes[skill.primary] +
      skRules.secondaryMult * permanentAttributes[skill.secondary] +
      (tagged ? data.rules.creator.taggedBonus : 0) +
      (ch.skillPoints[skill.id] ?? 0) * (tagged ? skRules.taggedPointValue : 1);

    skills[skill.id] = clamp(base + sumKey(allSources, skill.id), 0, skRules.max);
  }

  const d = data.rules.derived;
  const hpMax =
    d.hpBase +
    d.hpPerKrzepa * attributes.krzepa +
    (ch.level - 1) * (d.hpPerLevelBase + Math.floor(attributes.krzepa / d.hpPerLevelKrzepaDiv)) +
    sumKey(allSources, 'hpMax');

  const carry = d.carryBase + d.carryPerSila * attributes.sila + sumKey(allSources, 'carry');
  const encumbrance = opts.permanentOnly
    ? {
        currentWeight: 0,
        maxCarry: carry,
        hardLimit: Math.round(carry * 1.5 * 10) / 10,
        pct: 0,
        status: 'normal' as EncumbranceStatus,
        apPenalty: 0,
        defensePenalty: 0
      }
    : getEncumbranceState(state, data, carry);
  const mastery = opts.permanentOnly
    ? { type: null, level: 0, maxLevel: 100, hitBonus: 0, damagePercent: 0, defenseBonus: 0 }
    : getActiveWeaponMasteryBonuses(state, data);

  const ap =
    d.apBase +
    Math.floor(attributes.zrecznosc / d.apZrecznoscDiv) +
    sumKey(allSources, 'ap') -
    encumbrance.apPenalty;
  const defense = Math.max(
    0,
    d.defensePerZrecznosc * attributes.zrecznosc +
      sumKey(allSources, 'defense') +
      mastery.defenseBonus -
      encumbrance.defensePenalty
  );

  const equipped = opts.permanentOnly ? {} : (state.inventory?.equipped ?? {});
  let wornArmor = 0;
  const rawReduction: Record<string, number> = {};
  for (const [slot, itemId] of Object.entries(equipped)) {
    if (!itemId || slot === 'bron_zapas' || slot === 'bron_druga') continue;
    const item = data.items.find((it) => it.id === itemId);
    if (typeof item?.armor === 'number') {
      wornArmor += item.armor;
    }
    if (item?.reduction) {
      for (const [dmgType, pct] of Object.entries(item.reduction)) {
        if (typeof pct === 'number' && pct > 0) {
          rawReduction[dmgType] = (rawReduction[dmgType] ?? 0) + pct;
        }
      }
    }
  }
  const softCap = data.rules.inventory?.softCap;
  const maxReductionPct = data.rules.inventory?.maxReductionPercent ?? 75;
  const reduction: Record<string, number> = {};
  for (const [dmgType, totalPct] of Object.entries(rawReduction)) {
    const softCapped =
      !softCap || totalPct <= softCap.reductionFrom
        ? totalPct
        : Math.floor(softCap.reductionFrom + (totalPct - softCap.reductionFrom) * softCap.rate);
    reduction[dmgType] = clamp(softCapped, 0, maxReductionPct);
  }
  const cappedWornArmor =
    !softCap || wornArmor <= softCap.armorFrom
      ? wornArmor
      : Math.floor(softCap.armorFrom + (wornArmor - softCap.armorFrom) * softCap.rate);
  const armor = cappedWornArmor + sumKey(allSources, 'armor');

  const hasOiledBlade = !opts.permanentOnly && ch.effects.some((e) => e.id === 'natluszczone_ostrze');
  const oilDefHasDamage = Boolean(
    data.effects.find((e) => e.id === 'natluszczone_ostrze')?.modifiers?.damage
  );
  const hasFireBlade = !opts.permanentOnly && ch.effects.some((e) => e.id === 'ostrze_ognia');
  const fireDefHasDamage = Boolean(
    data.effects.find((e) => e.id === 'ostrze_ognia')?.modifiers?.damage
  );
  const bonusDamage =
    sumKey(allSources, 'damage') +
    (hasOiledBlade && !oilDefHasDamage ? 2 : 0) +
    (hasFireBlade && !fireDefHasDamage ? 3 : 0);

  const universalHit = sumKey(allSources, 'hitChance');

  return {
    attributes,
    permanentAttributes,
    skills,
    derived: {
      hpMax: Math.max(1, hpMax),
      ap: Math.max(1, ap),
      carry,
      carryWeight: encumbrance.currentWeight,
      hardCarryLimit: encumbrance.hardLimit,
      encumbranceStatus: encumbrance.status,
      defense,
      rangedHitChance: sumKey(allSources, 'rangedHitChance') + universalHit + mastery.hitBonus,
      meleeHitChance: sumKey(allSources, 'meleeHitChance') + universalHit + mastery.hitBonus,
      masteryDamagePercent: mastery.damagePercent,
      masteryHitBonus: mastery.hitBonus,
      masteryDefenseBonus: mastery.defenseBonus,
      critChance: attributes.fart + sumKey(allSources, 'critChance'),
      fleeChance: sumKey(allSources, 'fleeChance'),
      initiative: attributes.bystrosc + attributes.zrecznosc + sumKey(allSources, 'initiative'),
      armor,
      reduction,
      bonusDamage,
      resistStrach: sumKey(allSources, 'resist_strach'),
      resistOgluszenie: sumKey(allSources, 'resist_ogluszenie'),
      resistRozkojarzenie: sumKey(allSources, 'resist_rozkojarzenie'),
      resistKrwawienie: sumKey(allSources, 'resist_krwawienie'),
      resistZamroczenie: sumKey(allSources, 'resist_zamroczenie'),
      resistOslepienie: sumKey(allSources, 'resist_oslepienie'),
      effectDurationStrach: sumKey(allSources, 'effectDuration_strach')
    }
  };
}
