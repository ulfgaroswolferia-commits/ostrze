import { describe, expect, it } from 'vitest';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { getStats } from '../src/game/rules/stats';
import {
  getActiveWeaponMasteryBonuses,
  grantWeaponMasteryOnCrit,
  grantWeaponMasteryOnKill
} from '../src/game/rules/weaponMastery';
import {
  canDropInventoryItem,
  computeCarryWeight,
  dropInventoryItem,
  getEffectiveItemWeight,
  wouldExceedHardCarryLimit
} from '../src/game/rules/encumbrance';
import { resolveEquippedArtifactAbilities } from '../src/game/rules/artifactAbilities';
import { executeDialogueActions } from '../src/game/rules/dialogueEngine';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { createBrzezinaYardScene } from '../src/game/maps/prologueMaps';

function makeHero(classId: 'miecz' | 'wlocznia' = 'miecz', seed = 202) {
  const state = createEmptyOstrzeState(ORIGIN_DATA, seed);
  createCharacter(
    state,
    {
      name: 'Wędrowiec',
      classId,
      attributes: {
        sila: 6,
        zrecznosc: 7,
        krzepa: 6,
        bystrosc: 6,
        rozum: 6,
        oglada: 5,
        fart: 5
      },
      tagged: ['sieczna', 'medycyna', 'skradanie']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Pass 12 RPG Mechanics (Weapon Mastery, Artifact Abilities, Encumbrance & Zbych Migration)', () => {
  it('progresses weapon mastery on kills and crits and applies linear hit/dmg/def bonuses from rules.json', () => {
    const state = makeHero('miecz', 1);
    // Class start mastery for miecz is 15
    expect(state.character!.mastery.miecz).toBe(15);

    const baseStats = getStats(state, ORIGIN_DATA);
    const killGain = grantWeaponMasteryOnKill(state, 100, ORIGIN_DATA);
    expect(killGain?.type).toBe('miecz');
    expect(killGain?.gained).toBe(5); // floor(100 / 20)
    expect(state.character!.mastery.miecz).toBe(20);

    const critGain = grantWeaponMasteryOnCrit(state, ORIGIN_DATA);
    expect(critGain?.gained).toBe(1);
    expect(state.character!.mastery.miecz).toBe(21);

    // Push to 100 mastery and verify exact rules.json caps (+15 hit, +20% dmg, +10 def)
    state.character!.mastery.miecz = 100;
    const maxBonuses = getActiveWeaponMasteryBonuses(state, ORIGIN_DATA);
    expect(maxBonuses.hitBonus).toBe(15);
    expect(maxBonuses.damagePercent).toBe(20);
    expect(maxBonuses.defenseBonus).toBe(10);

    const maxStats = getStats(state, ORIGIN_DATA);
    expect(maxStats.derived.defense).toBeGreaterThan(baseStats.derived.defense);
    expect(maxStats.derived.meleeHitChance).toBeGreaterThan(baseStats.derived.meleeHitChance);
    expect(maxStats.derived.masteryDamagePercent).toBe(20);
  });

  it('enforces carry weight thresholds (100% overburdened penalties, >150% hard limit), zero-weight quests/unburdened, and safe drop', () => {
    const state = makeHero('miecz', 2);
    // Base carry for sila=6 is 25 + 6*10 = 85 kg, hard limit = 127.5 kg
    const cleanStats = getStats(state, ORIGIN_DATA);
    expect(cleanStats.derived.carry).toBeGreaterThanOrEqual(85);
    expect(cleanStats.derived.encumbranceStatus).toBe('normal');

    // Star-iron artifacts have unburdened: true -> 0 effective weight
    const ostrzeGwiazd = ORIGIN_DATA.items.find((i) => i.id === 'ostrze_gwiazd_bogdana');
    expect(getEffectiveItemWeight(ostrzeGwiazd)).toBe(0);

    // Add heavy armor until overburdened (100-150%)
    const heavyArmor = ORIGIN_DATA.items.find((i) => (i.weight ?? 0) >= 8 && i.type === 'armor')!;
    const qtyForOverburdened = Math.ceil((cleanStats.derived.carry + 5) / (heavyArmor.weight ?? 8));
    state.inventory.items.push({ id: heavyArmor.id, qty: qtyForOverburdened });

    const heavyStats = getStats(state, ORIGIN_DATA);
    expect(heavyStats.derived.encumbranceStatus).toBe('overburdened');
    expect(heavyStats.derived.ap).toBe(cleanStats.derived.ap - 1);
    expect(heavyStats.derived.defense).toBe(cleanStats.derived.defense - 10);

    // Exceed 150% hard limit
    const moreQty = Math.ceil((cleanStats.derived.carry * 0.6) / (heavyArmor.weight ?? 8));
    expect(
      wouldExceedHardCarryLimit(state, ORIGIN_DATA, cleanStats.derived.carry, heavyArmor.id, moreQty)
    ).toBe(true);
    state.inventory.items.find((i) => i.id === heavyArmor.id)!.qty += moreQty;
    expect(getStats(state, ORIGIN_DATA).derived.encumbranceStatus).toBe('immobile');

    // Drop reduces weight; quest items cannot be dropped
    const wBefore = computeCarryWeight(state, ORIGIN_DATA);
    const dropRes = dropInventoryItem(state, ORIGIN_DATA, heavyArmor.id, 1);
    expect(dropRes.ok).toBe(true);
    expect(computeCarryWeight(state, ORIGIN_DATA)).toBeLessThan(wBefore);

    const questItem = ORIGIN_DATA.items.find((i) => i.type === 'quest');
    if (questItem) {
      state.inventory.items.push({ id: questItem.id, qty: 1 });
      expect(canDropInventoryItem(state, ORIGIN_DATA, questItem.id).ok).toBe(false);
    }
  });

  it('resolves and executes equipped artifact abilities (Ostrze Gwiazd, Para Gwiazd, Kamień Zmierzchu) with cooldown and Zasłona -40% DR', () => {
    const state = makeHero('miecz', 3);
    state.inventory.items.push(
      { id: 'ostrze_gwiazd_bogdana', qty: 1 },
      { id: 'kamien_zmierzchu', qty: 1 }
    );
    state.inventory.equipped.bron = 'ostrze_gwiazd_bogdana';
    state.inventory.equipped.talizman = 'kamien_zmierzchu';

    const abilities = resolveEquippedArtifactAbilities(state);
    expect(abilities.map((a) => a.id)).toEqual(['rozblysk_gwiazd', 'zaslona_zmierzchu']);

    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createBrzezinaYardScene({ sparingHostile: true }));
    engine.loadCustomScene('brzezina_dziedziniec');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const enemy = engine.npcs.find((n) => n.combat?.isHostile)!;
    engine.startCombatWithEnemy(enemy.id);
    engine.player.combat!.ap = 8;

    const drBefore = engine.getActorCombatant(engine.player).derived.damageResistancePct;
    const shieldRes = engine.performPlayerArtifactAbility('zaslona_zmierzchu', enemy.id, () => 0.5);
    expect(shieldRes.ok).toBe(true);
    expect(state.character!.effects.some((e) => e.id === 'zaslona')).toBe(true);
    const drAfter = engine.getActorCombatant(engine.player).derived.damageResistancePct;
    expect(drAfter).toBeGreaterThan(drBefore);

    // Cooldown prevents immediate reuse
    const retryRes = engine.performPlayerArtifactAbility('zaslona_zmierzchu', enemy.id, () => 0.5);
    expect(retryRes.ok).toBe(false);

    // Place enemy adjacent and trigger Rozbłysk Gwiazd (guaranteed hit, ignores armor)
    enemy.tileX = engine.player.tileX + 1;
    enemy.tileY = engine.player.tileY;
    const hpBefore = enemy.combat!.hp;
    const blastRes = engine.performPlayerArtifactAbility('rozblysk_gwiazd', enemy.id, () => 0.2);
    expect(blastRes.ok).toBe(true);
    expect(blastRes.damage).toBeGreaterThanOrEqual(7);
    expect(enemy.combat!.hp).toBeLessThan(hpBefore);
  });

  it('normalizes Zbych upgrade prices to 130 gr and migrates Forge +1/+2/+3 gearUpgrades onto _u1 variants', () => {
    const zbych = ORIGIN_DATA.prologueDialogues.ulepszenia_zbych;
    const allOpts = Object.values(zbych.nodes).flatMap((n) => n.options ?? []);
    const mieczOpt = allOpts.find((o) => o.id === 'u_miecz_mistrza_u1');
    const spearOpt = allOpts.find((o) => o.id === 'u_para_wloczni_kutych_u1');
    expect(mieczOpt?.requires?.money).toBe(130);
    expect(spearOpt?.requires?.money).toBe(130);

    const state = makeHero('miecz', 4);
    state.character!.money = 200;
    state.inventory.items.push({ id: 'miecz_mistrza', qty: 1 });
    state.inventory.equipped.bron = 'miecz_mistrza';
    state.inventory.gearUpgrades = { miecz_mistrza: 2 };

    executeDialogueActions(mieczOpt!.actions, state, ORIGIN_DATA);

    expect(state.character!.money).toBe(70);
    expect(state.inventory.items.some((i) => i.id === 'miecz_mistrza_u1')).toBe(true);
    expect(state.inventory.gearUpgrades?.miecz_mistrza_u1).toBe(2);
    expect(state.inventory.gearUpgrades?.miecz_mistrza).toBeUndefined();
    expect(state.inventory.equipped.bron).toBe('miecz_mistrza_u1');
  });
});
