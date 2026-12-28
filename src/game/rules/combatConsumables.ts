import type { CombatBeltCategory, CombatQuickBeltSlot } from '@ulf/rpg/gameLoop';
import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import type { ItemDef, OriginGameData, OstrzeGameState } from '../data/originTypes';
import type { SeededRng } from './dice';
import { getDamageTypeLabel, getEnemyDamageMultiplier, resolveEnemyOriginId } from './combatEnemyMeta';
import { getStatusEffectAliases } from './combatStatuses';
import { getStats } from './stats';

export const COMBAT_BELT_AP_COST = 2;

const SLOT_DEFAULT_CATEGORIES: readonly CombatBeltCategory[] = [
  'heal',
  'remedy',
  'buff',
  'throwable'
];

export function classifyBeltCategory(item: ItemDef): CombatBeltCategory | null {
  if (item.type === 'throwable') return 'throwable';
  if (item.type !== 'consumable') return null;
  if (item.removes && item.removes.length > 0) return 'remedy';
  if (
    (Array.isArray(item.heal) && item.heal[1] > 0) ||
    (typeof item.healHp === 'number' && item.healHp > 0)
  ) {
    return 'heal';
  }
  if (item.applies && item.applies.length > 0) return 'buff';
  return null;
}

export function isQuickBeltEligible(item: ItemDef | undefined): boolean {
  return Boolean(item && classifyBeltCategory(item) !== null);
}

/**
 * Returns the quick-belt slot capacity from the equipped belt's `quickSlots` field
 * in `origin/data/items.json` (minimum 4, maximum 6).
 */
export function getQuickBeltCapacity(state: OstrzeGameState, data: OriginGameData): number {
  const beltId = state.inventory.equipped.pas;
  if (!beltId) return 4;
  const beltDef = data.items.find((i) => i.id === beltId) as (ItemDef & { quickSlots?: number }) | undefined;
  const raw = typeof beltDef?.quickSlots === 'number' ? beltDef.quickSlots : 4;
  return Math.max(4, Math.min(6, Math.round(raw)));
}

export function pinItemToQuickBelt(
  state: OstrzeGameState,
  slotIndex: number,
  itemId: string | null
): void {
  if (slotIndex < 0 || slotIndex > 5) return;
  if (!state.inventory.quickBelt) {
    state.inventory.quickBelt = [null, null, null, null];
  }
  while (state.inventory.quickBelt.length <= slotIndex) {
    state.inventory.quickBelt.push(null);
  }
  // Remove any duplicate pin of the same item in another slot
  if (itemId) {
    for (let i = 0; i < state.inventory.quickBelt.length; i++) {
      if (state.inventory.quickBelt[i] === itemId) {
        state.inventory.quickBelt[i] = null;
      }
    }
  }
  state.inventory.quickBelt[slotIndex] = itemId;
}

function summarizeBeltItem(item: ItemDef): string {
  if (item.type === 'throwable') {
    switch (item.id) {
      case 'garnek_huku':
        return 'Ogłusz. (-3 AP)';
      case 'garniec_wapno':
        return 'Oślepienie';
      case 'flasza_oleju':
        return '6–11 ogień';
      case 'swieca_dymna':
        return 'Dym + Garda';
      case 'puszka_szerszeni':
        return '4–8 + Spowoln.';
      default:
        return 'Rzut w cel';
    }
  }
  if (item.removes && item.removes.length > 0) {
    if (Array.isArray(item.heal) && item.heal[1] > 0) {
      return `+${item.heal[0]}–${item.heal[1]} HP · Rany`;
    }
    return `Usuwa: ${item.removes[0]}`;
  }
  if (Array.isArray(item.heal) && item.heal[1] > 0) {
    return item.heal[0] === item.heal[1]
      ? `+${item.heal[0]} HP`
      : `+${item.heal[0]}–${item.heal[1]} HP`;
  }
  if (typeof item.healHp === 'number' && item.healHp > 0) {
    return `+${item.healHp} HP`;
  }
  if (item.applies && item.applies.length > 0) {
    switch (item.applies[0]) {
      case 'natluszczone_ostrze':
        return '+1–3 obr.';
      case 'mocny_napar':
        return '+2 Krzepa';
      case 'najedzony':
        return '+1 Sił/Krz';
      case 'podchmielenie':
        return '+10 Wymowa';
      default:
        return 'Premia';
    }
  }
  return 'Użyj';
}

function scoreAutoCandidate(
  item: ItemDef,
  category: CombatBeltCategory,
  activeEffectIds?: ReadonlySet<string>
): number {
  if (category === 'heal') {
    if (Array.isArray(item.heal)) return item.heal[0] + item.heal[1];
    return (item.healHp ?? 0) * 2;
  }
  if (category === 'remedy') {
    const curesActiveDebuff = Boolean(
      activeEffectIds &&
        item.removes?.some((effId) =>
          getStatusEffectAliases(effId).some((alias) => activeEffectIds.has(alias))
        )
    );
    return (item.id === 'opatrunek' ? 20 : 15) + (curesActiveDebuff ? 25 : 0);
  }
  if (category === 'buff') {
    if (item.id === 'loj_do_ostrza') return 30;
    if (item.id === 'napar_z_korzeni') return 25;
    if (item.id === 'gulasz') return 15;
    return 10;
  }
  // throwable
  if (item.id === 'flasza_oleju') return 30;
  if (item.id === 'garnek_huku') return 28;
  if (item.id === 'puszka_szerszeni') return 24;
  if (item.id === 'garniec_wapno') return 20;
  return 16;
}

/**
 * Resolves the 4 combat quick-use belt slots (`[4]`, `[5]`, `[6]`, `[7]`):
 * honors manual player pins from `state.inventory.quickBelt`, and auto-fills
 * remaining slots with the strongest available item in each category.
 */
export function resolveQuickBeltSlots(
  state: OstrzeGameState,
  data: OriginGameData,
  currentAp: number,
  options?: { playerHp?: number; playerMaxHp?: number; hasLivingEnemy?: boolean }
): Array<CombatQuickBeltSlot | null> {
  const capacity = getQuickBeltCapacity(state, data);
  const ch = state.character;
  if (!ch) return Array.from({ length: capacity }, () => null);

  const stats = getStats(state, data);
  const hp = options?.playerHp ?? ch.hp;
  const maxHp = options?.playerMaxHp ?? stats.derived.hpMax;
  const hasLivingEnemy = options?.hasLivingEnemy ?? true;
  const pins = state.inventory.quickBelt ?? Array.from({ length: capacity }, () => null);

  const inventoryMap = new Map<string, { qty: number; item: ItemDef; cat: CombatBeltCategory }>();
  for (const entry of state.inventory.items) {
    if (entry.qty <= 0) continue;
    const item = data.items.find((i) => i.id === entry.id);
    if (!item) continue;
    const cat = classifyBeltCategory(item);
    if (!cat) continue;
    inventoryMap.set(entry.id, { qty: entry.qty, item, cat });
  }

  const assignedIds = new Set<string>();
  const resolved: Array<CombatQuickBeltSlot | null> = Array.from({ length: capacity }, () => null);

  const buildSlot = (
    slotIndex: number,
    entry: { qty: number; item: ItemDef; cat: CombatBeltCategory }
  ): CombatQuickBeltSlot => {
    const { item, qty, cat } = entry;
    let canUse = currentAp >= COMBAT_BELT_AP_COST;
    let disabledReason: string | undefined =
      currentAp < COMBAT_BELT_AP_COST ? `Wymaga ${COMBAT_BELT_AP_COST} AP` : undefined;

    if (canUse && cat === 'heal' && hp >= maxHp) {
      canUse = false;
      disabledReason = 'Pełne zdrowie';
    } else if (canUse && cat === 'remedy') {
      const hasMatchingDebuff = Boolean(
        item.removes?.some((effId) => {
          const aliases = getStatusEffectAliases(effId);
          return ch.effects.some((e) => aliases.includes(e.id));
        })
      );
      const canHealMissingHp = Boolean(Array.isArray(item.heal) && item.heal[1] > 0 && hp < maxHp);
      if (!hasMatchingDebuff && !canHealMissingHp) {
        canUse = false;
        disabledReason = 'Brak ran lub zatrucia';
      }
    } else if (canUse && cat === 'throwable' && item.id !== 'swieca_dymna' && !hasLivingEnemy) {
      canUse = false;
      disabledReason = 'Brak celu';
    }

    return {
      slotIndex: slotIndex as 0 | 1 | 2 | 3,
      itemId: item.id,
      name: item.name,
      qty,
      apCost: COMBAT_BELT_AP_COST,
      category: cat,
      summary: summarizeBeltItem(item),
      canUse,
      disabledReason
    };
  };

  // Pass 1: apply valid manual pins first
  for (let i = 0; i < capacity; i++) {
    const pinnedId = pins[i];
    if (!pinnedId) continue;
    const inv = inventoryMap.get(pinnedId);
    if (inv && !assignedIds.has(pinnedId)) {
      resolved[i] = buildSlot(i, inv);
      assignedIds.add(pinnedId);
    }
  }

  // Pass 2: auto-fill unpinned slots by preferred category, then fallback to any remaining eligible item
  const activeEffectIds = new Set(ch.effects.map((e) => e.id));
  for (let i = 0; i < capacity; i++) {
    if (resolved[i]) continue;
    const targetCat = SLOT_DEFAULT_CATEGORIES[i] ?? null;
    let best: { qty: number; item: ItemDef; cat: CombatBeltCategory; score: number } | null = null;
    for (const [id, inv] of inventoryMap.entries()) {
      if (assignedIds.has(id)) continue;
      if (targetCat && inv.cat !== targetCat) continue;
      const score = scoreAutoCandidate(inv.item, inv.cat, activeEffectIds);
      if (!best || score > best.score) {
        best = { ...inv, score };
      }
    }
    if (best) {
      resolved[i] = buildSlot(i, best);
      assignedIds.add(best.item.id);
    }
  }

  return resolved;
}

export interface UseBeltItemResult {
  used: boolean;
  message?: string;
}

/**
 * Executes a Quick-Use Belt item during active turn-based combat:
 * spends 2 AP, decrements inventory quantity, applies Ostrze rules (healing,
 * status cure, buff, or throwable attack), syncs hero stats, and logs to combat log.
 */
export function useCombatBeltItem(params: {
  state: OstrzeGameState;
  data: OriginGameData;
  rng: SeededRng;
  engine: OstrzeEngineState;
  slotIndex: number;
}): UseBeltItemResult {
  const { state, data, rng, engine, slotIndex } = params;
  const ch = state.character;
  const pCombat = engine.player.combat;
  if (!ch || !pCombat || !engine.combatState.active) {
    return { used: false };
  }

  const livingEnemies = engine.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
  const slots = resolveQuickBeltSlots(state, data, pCombat.ap, {
    playerHp: pCombat.hp,
    playerMaxHp: pCombat.maxHp,
    hasLivingEnemy: livingEnemies.length > 0
  });
  const slot = slots[slotIndex];
  if (!slot || !slot.canUse || pCombat.ap < slot.apCost) {
    return { used: false };
  }

  const item = data.items.find((i) => i.id === slot.itemId);
  const invEntry = state.inventory.items.find((i) => i.id === slot.itemId);
  if (!item || !invEntry || invEntry.qty <= 0) {
    return { used: false };
  }

  // Validate throwable target, range (<= 9.0 tiles), and line-of-sight BEFORE spending AP or item
  let throwTarget = null;
  if (slot.category === 'throwable' && item.id !== 'swieca_dymna') {
    const MAX_THROW_RANGE = 9.0;
    const isReachableTarget = (e: (typeof livingEnemies)[number]): boolean => {
      const dist = Math.hypot(e.tileX - engine.player.tileX, e.tileY - engine.player.tileY);
      if (dist > MAX_THROW_RANGE) return false;
      return typeof engine.hasTileLineOfSight === 'function'
        ? engine.hasTileLineOfSight(engine.player.tileX, engine.player.tileY, e.tileX, e.tileY)
        : true;
    };
    const selected = engine.combatState.selectedTargetId
      ? livingEnemies.find((e) => e.id === engine.combatState.selectedTargetId) ?? null
      : null;
    if (selected) {
      if (!isReachableTarget(selected)) {
        engine.addCombatLog(`⚠️ ${selected.recipe.name} jest poza zasięgiem rzutu lub za osłoną.`);
        return { used: false, message: 'Cel poza zasięgiem rzutu lub zasłonięty.' };
      }
      throwTarget = selected;
    } else {
      const reachable = livingEnemies.filter(isReachableTarget);
      if (reachable.length === 0) {
        engine.addCombatLog('⚠️ Brak celu w zasięgu rzutu.');
        return { used: false, message: 'Brak celu w zasięgu rzutu.' };
      }
      // Prefer closest reachable enemy only when no explicit target was selected
      reachable.sort(
        (a, b) =>
          Math.hypot(a.tileX - engine.player.tileX, a.tileY - engine.player.tileY) -
          Math.hypot(b.tileX - engine.player.tileX, b.tileY - engine.player.tileY)
      );
      throwTarget = reachable[0];
    }
  }
  if (slot.category === 'throwable' && item.id !== 'swieca_dymna' && (!throwTarget || !throwTarget.combat)) {
    return { used: false };
  }

  // Spend AP and consume 1 item
  pCombat.ap = Math.max(0, pCombat.ap - slot.apCost);
  invEntry.qty -= 1;
  if (invEntry.qty <= 0) {
    state.inventory.items = state.inventory.items.filter((i) => i.id !== slot.itemId);
  }

  let logMessage = '';

  if (slot.category === 'heal' || slot.category === 'remedy') {
    const stats = getStats(state, data);
    const medBonus = Math.floor((stats.skills.medycyna ?? 0) / 20);
    const hasCyrulik = ch.perks.includes('cyrulik');
    const maxHpPctBonusRatio =
      item.id === 'oklad_ziolowy'
        ? 0.14
        : item.id === 'napar_ziol'
          ? 0.1
          : item.id === 'opatrunek' || item.id === 'miod_pitny'
            ? 0.06
            : 0;
    const maxHpScaleBonus = maxHpPctBonusRatio > 0 ? Math.round(pCombat.maxHp * maxHpPctBonusRatio) : 0;
    let healed = 0;
    if (Array.isArray(item.heal)) {
      healed = rng.int(item.heal[0], item.heal[1]) + medBonus + maxHpScaleBonus;
    } else if (typeof item.healHp === 'number') {
      healed = item.healHp + medBonus + maxHpScaleBonus;
    }
    if (healed > 0 && hasCyrulik) {
      healed = Math.ceil(healed * 1.25);
    }
    const prevHp = pCombat.hp;
    if (healed > 0) {
      pCombat.hp = Math.min(pCombat.maxHp, pCombat.hp + healed);
      ch.hp = pCombat.hp;
    }
    const actualHeal = pCombat.hp - prevHp;

    const removedNames: string[] = [];
    if (item.removes && item.removes.length > 0) {
      for (const effId of item.removes) {
        const aliases = getStatusEffectAliases(effId);
        const had = ch.effects.some((e) => aliases.includes(e.id));
        if (had) {
          ch.effects = ch.effects.filter((e) => !aliases.includes(e.id));
          for (const aliasId of aliases) {
            engine.notifyPlayerStatusCured(aliasId);
          }
          const def = data.effects.find((d) => d.id === effId);
          removedNames.push(def?.name ?? effId);
        }
      }
    }

    const parts: string[] = [];
    if (actualHeal > 0) parts.push(`+${actualHeal} HP${hasCyrulik ? ' (Cyrulik)' : ''}`);
    if (removedNames.length > 0) parts.push(`usunięto: ${removedNames.join(', ')}`);
    logMessage = `Użyto [${item.name}] (${parts.join(' · ') || 'zastosowano'}, -${slot.apCost} AP).`;
    engine.addCombatLog(logMessage);
    ostrzeAudio.playBeltItemSfx('heal');
    engine.pushFloatingCombatText(
      engine.player.x,
      engine.player.y,
      engine.player.z + 2.0,
      actualHeal > 0 ? `🩹 +${actualHeal} HP` : '✨ WYLECZONO',
      0x6fd18e
    );
    return { used: true, message: logMessage };
  }

  if (slot.category === 'buff') {
    const appliedNames: string[] = [];
    for (const effId of item.applies ?? []) {
      const def = data.effects.find((d) => d.id === effId);
      const durationHours = def?.unit === 'hour' && typeof def.duration === 'number' ? def.duration : 2;
      const existing = ch.effects.find((e) => e.id === effId);
      const maxStacks = def?.maxStacks ?? 1;
      if (existing) {
        existing.stacks = Math.min(maxStacks, existing.stacks + 1);
        existing.remainingHours = Math.max(existing.remainingHours ?? 0, durationHours);
      } else {
        ch.effects.push({ id: effId, stacks: 1, remainingHours: durationHours });
      }
      appliedNames.push(def?.name ?? effId);
    }

    // Re-sync derived combat bonuses cleanly (prevents infinite stacking of natluszczone_ostrze)
    engine.syncFromOstrzeState(state, data);

    logMessage = `Użyto [${item.name}] → aktywowano: ${appliedNames.join(', ')} (-${slot.apCost} AP).`;
    engine.addCombatLog(logMessage);
    ostrzeAudio.playBeltItemSfx('oil');
    engine.pushFloatingCombatText(
      engine.player.x,
      engine.player.y,
      engine.player.z + 2.0,
      item.applies?.includes('natluszczone_ostrze') ? '✨ OSTRZE +2 OBR.' : `✨ ${item.name.toUpperCase()}`,
      0xf5c66c
    );
    return { used: true, message: logMessage };
  }

  // Throwable category
  if (item.id === 'swieca_dymna') {
    pCombat.defending = true;
    let dazedCount = 0;
    for (const enemy of livingEnemies) {
      if (!enemy.combat) continue;
      const dist = Math.hypot(
        enemy.tileX - engine.player.tileX,
        enemy.tileY - engine.player.tileY
      );
      if (dist <= 2.25) {
        enemy.combat.dazedHeadTurns = Math.max(enemy.combat.dazedHeadTurns, 1);
        dazedCount++;
        engine.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.9, '💨 DYM (-3 AP)', 0xcbd5e1);
      }
    }
    logMessage = `Rzucono [${item.name}] — kłęby dymu osłaniają pole walki (Garda aktywna${dazedCount > 0 ? `, oszołomiono wrogów obok: ${dazedCount}` : ''}, -${slot.apCost} AP).`;
    engine.addCombatLog(logMessage);
    ostrzeAudio.playBeltItemSfx('smoke');
    engine.pushFloatingCombatText(
      engine.player.x,
      engine.player.y,
      engine.player.z + 2.05,
      '💨 ZASŁONA DYMNA!',
      0xcbd5e1
    );
    return { used: true, message: logMessage };
  }

  const target = throwTarget;
  if (!target || !target.combat) {
    return { used: false };
  }

  const targetOriginId = resolveEnemyOriginId(target.id, target.recipe.name);
  const targetEnemyDef = targetOriginId
    ? data.enemies.find((e) => e.id === targetOriginId)
    : undefined;
  const targetImmune = (targetEnemyDef as { immune?: string[] } | undefined)?.immune ?? [];
  const targetEffectResist =
    (targetEnemyDef as { effectResist?: Record<string, number> } | undefined)?.effectResist ?? {};

  let dmg = 0;
  let dmgType: string | null = null;
  let statusNote = '';
  if (item.id === 'flasza_oleju') {
    dmg = rng.int(6, 11);
    dmgType = 'ogien';
    statusNote = ' (ogień)';
  } else if (item.id === 'garnek_huku') {
    dmg = rng.int(3, 6);
    dmgType = 'obuchowe';
    const stunResist = targetEffectResist.ogluszenie ?? 0;
    if (targetImmune.includes('ogluszenie') || stunResist >= 100 || (stunResist > 0 && rng.int(1, 100) <= stunResist)) {
      statusNote = ' (odporny na ogłuszenie)';
    } else {
      target.combat.dazedHeadTurns = Math.max(target.combat.dazedHeadTurns, 1);
      statusNote = ' + OGŁUSZENIE (-3 AP)';
    }
  } else if (item.id === 'garniec_wapno') {
    dmg = rng.int(2, 4);
    const blindResist = targetEffectResist.oslepienie ?? 0;
    if (targetImmune.includes('oslepienie') || blindResist >= 100 || (blindResist > 0 && rng.int(1, 100) <= blindResist)) {
      statusNote = ' (odporny na oślepienie)';
    } else {
      target.combat.dazedHeadTurns = Math.max(target.combat.dazedHeadTurns, 1);
      statusNote = ' + OŚLEPIENIE';
    }
  } else if (item.id === 'puszka_szerszeni') {
    dmg = rng.int(4, 8);
    target.combat.crippledLegsTurns = Math.max(target.combat.crippledLegsTurns, 2);
    statusNote = ' + OKALECZENIE (rój)';
  } else {
    dmg = rng.int(3, 6);
  }

  if (dmg > 0) {
    const stats = getStats(state, data);
    const throwSkillBonus = Math.floor((stats.skills.miotanie ?? 0) / 20);
    if (throwSkillBonus > 0) {
      dmg += throwSkillBonus;
      statusNote += ` (+${throwSkillBonus} Miotanie)`;
    }
    const hasSokoleOko = ch.perks.includes('sokole_oko');
    const hasPewnaReka = ch.perks.includes('pewna_reka');
    if (hasSokoleOko || hasPewnaReka) {
      dmg += 2;
      statusNote += hasSokoleOko ? ' (+2 Sokole oko)' : ' (+2 Pewna ręka)';
    }
  }

  if (dmgType) {
    const originId = resolveEnemyOriginId(target.id, target.recipe.name);
    const mult = getEnemyDamageMultiplier(originId, dmgType, data);
    if (mult !== 1) {
      dmg = Math.max(1, Math.round(dmg * mult));
      const label = getDamageTypeLabel(dmgType);
      statusNote +=
        mult > 1
          ? ` 🔥 Podatność na ${label} (×${mult})`
          : ` 🛡️ Odporność na ${label} (×${mult})`;
    }
  }

  target.combat.hp = Math.max(0, target.combat.hp - dmg);
  target.damageFlashTimer = 0.28;

  if (item.id === 'flasza_oleju' && target.combat.hp > 0) {
    engine.applyEnemyBurn(target.id, 2);
    statusNote += ' + PODPALENIE (2 t.)';
  }
  if (target.combat.hp > 0) {
    engine.checkAndTriggerBossPhase2(target);
  }

  ostrzeAudio.playBeltItemSfx(item.id === 'flasza_oleju' ? 'fire' : 'throw');
  engine.pushFloatingCombatText(
    target.x,
    target.y,
    target.z + 2.05,
    item.id === 'flasza_oleju' ? `🔥 -${dmg} OGIEŃ!` : `💥 -${dmg}!`,
    item.id === 'flasza_oleju' ? 0xff7043 : 0xffca28
  );

  if (target.combat.hp <= 0) {
    logMessage = `Trafienie! [${item.name}] Zadano ${dmg} obr.${statusNote} — Pokonano: ${target.recipe.name}! (-${slot.apCost} AP).`;
    engine.addCombatLog(logMessage);
    engine.handleExternalEnemyKilled(target, `Zwycięstwo w walce! Pokonano: ${target.recipe.name}.`);
  } else {
    logMessage = `Trafienie! [${item.name}] Zadano ${dmg} obr.: ${target.recipe.name}${statusNote} (-${slot.apCost} AP).`;
    engine.addCombatLog(logMessage);
  }

  return { used: true, message: logMessage };
}
