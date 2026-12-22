import { computeAttackPreview, resolveCombatAttack } from '@ulf/rpg/combatSystem';
import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import * as ch3Maps from '../src/game/maps/chapter3Maps';
import * as ch4aMaps from '../src/game/maps/chapter4aMaps';
import * as ch4bcMaps from '../src/game/maps/chapter4bcMaps';
import * as ch5Maps from '../src/game/maps/chapter5Maps';
import * as ch6Maps from '../src/game/maps/chapter6Maps';
import { doesTelegraphBreakPlayerGuard } from '../src/game/rules/bossEncounters';
import { createCharacter, createEmptyOstrzeState, grantXp } from '../src/game/rules/character';
import { resolveEnemyOriginId } from '../src/game/rules/combatEnemyMeta';
import {
  capCombatDamageMultiplier,
  getTimedStrikeModifiers,
  isTimedStrikeEnabled,
  MAX_COMBAT_TACTICAL_MULT,
  setTimedStrikeEnabled
} from '../src/game/rules/combatMomentum';
import {
  evaluateGuardRiposte,
  MELEE_RIPOSTE_RANGE_TILES,
  SPEAR_RIPOSTE_RANGE_TILES
} from '../src/game/rules/combatSynergies';

function buildHero(
  classId: 'miecz' | 'wlocznia',
  targetLevel: number,
  weaponId: string,
  armorId: string
) {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
  const isSword = classId === 'miecz';
  createCharacter(
    state,
    {
      name: isSword ? 'Mściwój' : 'Włócznik',
      classId,
      attributes: isSword
        ? { sila: 7, zrecznosc: 7, krzepa: 6, bystrosc: 5, rozum: 6, oglada: 5, fart: 5 }
        : { sila: 6, zrecznosc: 7, krzepa: 6, bystrosc: 7, rozum: 5, oglada: 5, fart: 5 },
      tagged: isSword ? ['sieczna', 'wymowa', 'skradanie'] : ['drzewcowa', 'wymowa', 'skradanie']
    },
    ORIGIN_DATA
  );
  for (let i = 0; i < 40 && state.character!.level < targetLevel; i++) {
    grantXp(state, 150, ORIGIN_DATA);
    const mainSkill = isSword ? 'sieczna' : 'drzewcowa';
    state.character!.skillPoints[mainSkill] = (state.character!.skillPoints[mainSkill] ?? 0) + 6;
  }
  state.inventory.equipped.bron = weaponId;
  state.inventory.equipped.tulow = armorId;
  return state;
}

describe('Campaign Combat Balance Audit (Acts I-VI & Core Tactical Rules)', () => {
  it('caps stacked tactical multipliers at 1.65x while applying enemy type vulnerability separately', () => {
    const uncapped = capCombatDamageMultiplier(1.35, 1.0);
    expect(uncapped.capped).toBe(false);
    expect(uncapped.tacticalMult).toBeCloseTo(1.35, 3);
    expect(uncapped.finalMult).toBeCloseTo(1.35, 3);

    const capped = capCombatDamageMultiplier(2.8, 1.25);
    expect(capped.capped).toBe(true);
    expect(capped.tacticalMult).toBe(MAX_COMBAT_TACTICAL_MULT);
    expect(capped.finalMult).toBeCloseTo(MAX_COMBAT_TACTICAL_MULT * 1.25, 3);
  });

  it('uses trimmed Timed Strike rewards and supports disabling QTE in state vars', () => {
    const perf = getTimedStrikeModifiers('perfect');
    expect(perf.damageMultiplier).toBe(1.15);
    expect(perf.critBonusPct).toBe(15);
    expect(perf.hitBonusPct).toBe(8);

    const good = getTimedStrikeModifiers('good');
    expect(good.damageMultiplier).toBe(1.08);
    expect(good.critBonusPct).toBe(6);

    const state = createEmptyOstrzeState(ORIGIN_DATA, 1);
    expect(isTimedStrikeEnabled(state)).toBe(true);
    setTimedStrikeEnabled(state, false);
    expect(isTimedStrikeEnabled(state)).toBe(false);
    setTimedStrikeEnabled(state, true);
    expect(isTimedStrikeEnabled(state)).toBe(true);
  });

  it('allows Spear Guard Riposte at 2 tiles while keeping Sword Riposte at melee range', () => {
    const baseInput = {
      playerDefending: true,
      playerAlive: true,
      playerWeaponIsMelee: true,
      attackerAlive: true,
      distanceTiles: 2.1,
      currentRound: 1,
      riposteUsedRound: 0,
      playerBaseAvgDamage: 10,
      outcome: { hit: false, rawDamage: 0, mitigatedByArmor: 0, damageDealt: 0 }
    };

    expect(
      evaluateGuardRiposte({ ...baseInput, maxRiposteRange: MELEE_RIPOSTE_RANGE_TILES }).triggered
    ).toBe(false);
    expect(
      evaluateGuardRiposte({ ...baseInput, maxRiposteRange: SPEAR_RIPOSTE_RANGE_TILES }).triggered
    ).toBe(true);
  });

  it('enables telegraphed player Guard Break in Phase 2 or Challenge difficulty only', () => {
    expect(doesTelegraphBreakPlayerGuard('heavy_cleave', false, false)).toBe(false);
    expect(doesTelegraphBreakPlayerGuard('heavy_cleave', true, false)).toBe(true);
    expect(doesTelegraphBreakPlayerGuard('astral_rift', true, false)).toBe(true);
    expect(doesTelegraphBreakPlayerGuard('predator_leap', false, true)).toBe(true);
    expect(doesTelegraphBreakPlayerGuard('bog_surge', true, true)).toBe(false);
  });

  it('maps real Ostrze weapon stats into 2.5D combat with Sword vs Spear progression & parity', () => {
    const scene = ch3Maps.createPoleSzklaScene();
    const engineLow = new OstrzeEngineState();
    engineLow.registerCustomScene(scene);
    engineLow.loadCustomScene(scene.id);
    engineLow.syncFromOstrzeState(buildHero('miecz', 3, 'miecz_krotki', 'kurta_skorzana'), ORIGIN_DATA);

    const engineHigh = new OstrzeEngineState();
    engineHigh.registerCustomScene(scene);
    engineHigh.loadCustomScene(scene.id);
    engineHigh.syncFromOstrzeState(buildHero('miecz', 9, 'miecz_mistrza', 'polpancerz'), ORIGIN_DATA);

    const engineSpear = new OstrzeEngineState();
    engineSpear.registerCustomScene(scene);
    engineSpear.loadCustomScene(scene.id);
    engineSpear.syncFromOstrzeState(buildHero('wlocznia', 9, 'para_wloczni_kutych', 'polpancerz'), ORIGIN_DATA);

    const lowSnap = engineLow.getActorCombatant(engineLow.player);
    const highSnap = engineHigh.getActorCombatant(engineHigh.player);
    const spearSnap = engineSpear.getActorCombatant(engineSpear.player);

    expect(highSnap.derived.maxDamage).toBeGreaterThan(lowSnap.derived.maxDamage);
    expect(spearSnap.derived.weaponProfile.maxRange).toBeCloseTo(2.2, 2);
    expect(spearSnap.derived.weaponProfile.armorPenetrationRatio).toBe(0.15);

    const swordAvg = (highSnap.derived.minDamage + highSnap.derived.maxDamage) / 2;
    const spearAvg = (spearSnap.derived.minDamage + spearSnap.derived.maxDamage) / 2;
    expect(Math.abs(swordAvg - spearAvg) / swordAvg).toBeLessThanOrEqual(0.2);
  });

  it('applies -20% point-blank hit penalty for ranged weapons in hover preview', () => {
    const scene = ch3Maps.createPoleSzklaScene();
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(scene);
    engine.loadCustomScene(scene.id);
    const state = buildHero('miecz', 6, 'luk_wojenny', 'kolczuga');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const enemy = engine.npcs.find((n) => n.combat?.isHostile)!;
    engine.combatState.active = true;
    engine.player.tileX = enemy.tileX - 1;
    engine.player.tileY = enemy.tileY;
    const pointBlank = engine.getCombatEnemyHoverPreview(enemy.id, 'quick')!;

    engine.player.tileX = enemy.tileX - 4;
    engine.player.tileY = enemy.tileY;
    const midRange = engine.getCombatEnemyHoverPreview(enemy.id, 'quick')!;

    const pbHit = Number(pointBlank.badgeText.match(/(\d+)%/)?.[1] ?? 0);
    const midHit = Number(midRange.badgeText.match(/(\d+)%/)?.[1] ?? 0);
    expect(pbHit).toBeLessThan(midHit);
    expect(pointBlank.badgeText).toContain('Zwarcie');
  });

  it('calibrates all Act III-VI enemies & bosses (meaningful lethality, no one-shots, balanced TTK)', () => {
    const actSuites = [
      {
        act: 'Akt 3',
        lv: 7,
        sword: 'miecz_mistrza',
        spear: 'para_wloczni_kutych',
        armor: 'kolczuga_straznicza',
        scenes: [ch3Maps.createPoleSzklaScene(), ch3Maps.createRuinyStacjiScene()]
      },
      {
        act: 'Akt 4a',
        lv: 8,
        sword: 'miecz_mistrza_u1',
        spear: 'para_wloczni_kutych_u1',
        armor: 'polpancerz',
        scenes: [ch4aMaps.createObozCesarskiPrzedniScene(), ch4aMaps.createObozJarnowianPrzedniScene()]
      },
      {
        act: 'Akt 4bc',
        lv: 9,
        sword: 'miecz_mistrza_u1',
        spear: 'para_wloczni_kutych_u1',
        armor: 'polpancerz',
        scenes: [ch4bcMaps.createZaulekSzklarzyScene(), ch4bcMaps.createLochPodPalacemScene()]
      },
      {
        act: 'Akt 5',
        lv: 10,
        sword: 'miecz_mistrza_u2',
        spear: 'para_wloczni_kutych_u2',
        armor: 'polpancerz_u2',
        scenes: [ch5Maps.createDomCzarnegoSzklaScene()]
      },
      {
        act: 'Akt 6',
        lv: 11,
        sword: 'miecz_mistrza_u2',
        spear: 'para_wloczni_kutych_u2',
        armor: 'polpancerz_u2',
        scenes: [ch6Maps.createWirLysaSkalaScene()]
      }
    ];

    for (const suite of actSuites) {
      for (const scene of suite.scenes) {
        const engineS = new OstrzeEngineState();
        engineS.registerCustomScene(scene);
        engineS.loadCustomScene(scene.id);
        engineS.syncFromOstrzeState(buildHero('miecz', suite.lv, suite.sword, suite.armor), ORIGIN_DATA);

        const engineP = new OstrzeEngineState();
        engineP.registerCustomScene(scene);
        engineP.loadCustomScene(scene.id);
        engineP.syncFromOstrzeState(buildHero('wlocznia', suite.lv, suite.spear, suite.armor), ORIGIN_DATA);

        const pSnapS = engineS.getActorCombatant(engineS.player);
        const pSnapP = engineP.getActorCombatant(engineP.player);

        for (const enemy of engineS.npcs.filter((n) => n.combat?.isHostile)) {
          const originId = resolveEnemyOriginId(enemy.id, enemy.recipe.name);
          expect(originId, `${suite.act} ${scene.id} ${enemy.id} must resolve originId`).not.toBeNull();
          expect(
            ORIGIN_DATA.enemies.some((e) => e.id === originId),
            `${originId} must exist in ORIGIN_DATA.enemies`
          ).toBe(true);

          const eSnap = engineS.getActorCombatant(enemy);
          const rolls = [0.0, 0.0, 1.0];
          let ri = 0;
          const maxCrit = resolveCombatAttack(
            { ...eSnap, combat: { ...eSnap.combat } },
            { ...pSnapS, combat: { ...pSnapS.combat } },
            1,
            'quick',
            () => rolls[ri++] ?? 0.5
          );
          const critPctHp = (maxCrit.damageDealt / pSnapS.combat.maxHp) * 100;
          const isBoss = enemy.id.startsWith('boss_');

          // Meaningful threat (no 8% wet noodles) and no one-shots
          expect(critPctHp, `${enemy.id} maxCrit % HP`).toBeGreaterThanOrEqual(isBoss ? 22 : 14);
          expect(critPctHp, `${enemy.id} maxCrit % HP`).toBeLessThan(isBoss ? 58 : 48);

          const prevS = computeAttackPreview(pSnapS, eSnap, 1, 'quick');
          const prevP = computeAttackPreview(pSnapP, eSnap, 1.8, 'quick');
          const avgS = ((prevS.estimatedMinDamage + prevS.estimatedMaxDamage) / 2) * (prevS.hitChancePct / 100);
          const avgP = ((prevP.estimatedMinDamage + prevP.estimatedMaxDamage) / 2) * (prevP.hitChancePct / 100);
          const ttkS = enemy.combat!.maxHp / Math.max(1, avgS * 2);
          const ttkP = enemy.combat!.maxHp / Math.max(1, avgP * 2);

          if (isBoss) {
            expect(ttkS, `${enemy.id} Sword TTK`).toBeGreaterThanOrEqual(3.5);
            expect(ttkS, `${enemy.id} Sword TTK`).toBeLessThanOrEqual(10.5);
            expect(ttkP, `${enemy.id} Spear TTK`).toBeGreaterThanOrEqual(3.5);
            expect(ttkP, `${enemy.id} Spear TTK`).toBeLessThanOrEqual(10.5);
          } else {
            expect(ttkS, `${enemy.id} Sword TTK`).toBeGreaterThanOrEqual(1.2);
            expect(ttkS, `${enemy.id} Sword TTK`).toBeLessThanOrEqual(4.5);
            expect(ttkP, `${enemy.id} Spear TTK`).toBeGreaterThanOrEqual(1.2);
            expect(ttkP, `${enemy.id} Spear TTK`).toBeLessThanOrEqual(4.5);
          }
        }
      }
    }
  });
});
