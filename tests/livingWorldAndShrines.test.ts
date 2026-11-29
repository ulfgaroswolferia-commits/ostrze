import { describe, expect, it } from 'vitest';
import {
  isSmokeEmittingProp,
  shouldSpawnAmbientRavens,
  shouldSpawnNocturnalMoths
} from '@ulf/renderer/isoSceneView';
import { computeNpcPatrolRoutine } from '@ulf/rpg/gameLoop';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import {
  applyShrineBlessing,
  getShrineAvailability,
  SHRINE_COOLDOWN_MINUTES
} from '../src/game/rules/slavicShrines';
import { getStats } from '../src/game/rules/stats';
import { createBrzezinaYardScene } from '../src/game/maps/prologueMaps';
import { createWilczyBrodScene } from '../src/game/maps/chapter1Maps';

describe('Living World 2.5D — Ambient Life & Patrol Routines', () => {
  it('emits chimney/hearth smoke only from cottages and lit campfires', () => {
    expect(isSmokeEmittingProp({ kind: 'slavic_cottage' })).toBe(true);
    expect(isSmokeEmittingProp({ kind: 'campfire', isOpen: true })).toBe(true);
    expect(isSmokeEmittingProp({ kind: 'campfire', isOpen: false })).toBe(false);
    expect(isSmokeEmittingProp({ kind: 'pine_tree' })).toBe(false);
  });

  it('spawns ravens only outdoors during non-stormy dawn/day/dusk and moths at dusk/night without rain', () => {
    expect(shouldSpawnAmbientRavens(true, 'dzien', 'clear')).toBe(true);
    expect(shouldSpawnAmbientRavens(true, 'zmierzch', 'fog')).toBe(true);
    expect(shouldSpawnAmbientRavens(true, 'noc', 'clear')).toBe(false);
    expect(shouldSpawnAmbientRavens(false, 'dzien', 'clear')).toBe(false);
    expect(shouldSpawnAmbientRavens(true, 'dzien', 'rain')).toBe(false);

    expect(shouldSpawnNocturnalMoths('noc', 'clear')).toBe(true);
    expect(shouldSpawnNocturnalMoths('zmierzch', 'fog')).toBe(true);
    expect(shouldSpawnNocturnalMoths('dzien', 'clear')).toBe(false);
    expect(shouldSpawnNocturnalMoths('noc', 'rain')).toBe(false);
  });

  it('slows NPC patrols and prefers shelter points at night or during storms', () => {
    const dayClear = computeNpcPatrolRoutine(0.85, 'clear');
    expect(dayClear.preferShelter).toBe(false);
    expect(dayClear.moveSpeed).toBeGreaterThan(2.0);

    const nightClear = computeNpcPatrolRoutine(0.32, 'clear');
    expect(nightClear.preferShelter).toBe(true);
    expect(nightClear.moveSpeed).toBeLessThan(dayClear.moveSpeed);
    expect(nightClear.waitSeconds).toBeGreaterThan(dayClear.waitSeconds);

    const dayRain = computeNpcPatrolRoutine(0.75, 'rain');
    expect(dayRain.preferShelter).toBe(true);
    expect(dayRain.waitSeconds).toBeGreaterThan(nightClear.waitSeconds);
  });

  it('gives Brzezina and Wilczy Brod hub NPCs natural patrol routes and shelter points', () => {
    const brzezina = createBrzezinaYardScene();
    const skarimir = (brzezina.actors ?? []).find((a) => a.id === 'npc_skarimir');
    expect(skarimir?.patrolPoints?.length).toBeGreaterThanOrEqual(3);
    expect(skarimir?.shelterPoint).toBeDefined();

    const brod = createWilczyBrodScene();
    const wartownik = (brod.actors ?? []).find((a) => a.id === 'npc_wartownik');
    expect(wartownik?.patrolPoints?.length).toBeGreaterThanOrEqual(3);
    expect(wartownik?.shelterPoint).toBeDefined();
  });
});

describe('Interactive Slavic Shrines — Blessings & Cooldown', () => {
  function makeHeroState() {
    const state = createEmptyOstrzeState(ORIGIN_DATA);
    createCharacter(
      state,
      {
        name: 'Mściwój',
        classId: 'miecz',
        attributes: { sila: 7, zrecznosc: 6, krzepa: 6, bystrosc: 6, rozum: 6, oglada: 5, fart: 5 },
        tagged: ['sieczna', 'wymowa', 'skradanie']
      },
      ORIGIN_DATA
    );
    return state;
  }

  it('grants Perun blessing, boosts real combat stats, and enforces 24h daily cooldown', () => {
    const state = makeHeroState();
    const baseStats = getStats(state, ORIGIN_DATA);

    expect(getShrineAvailability(state).ready).toBe(true);
    const res = applyShrineBlessing(state, 'perun', baseStats.derived.hpMax);
    expect(res.applied).toBe(true);

    const buffedStats = getStats(state, ORIGIN_DATA);
    expect(buffedStats.derived.bonusDamage).toBe(baseStats.derived.bonusDamage + 2);
    expect(buffedStats.derived.meleeHitChance).toBe(baseStats.derived.meleeHitChance + 6);

    // Second invocation on same day is blocked
    const second = applyShrineBlessing(state, 'weles', buffedStats.derived.hpMax);
    expect(second.applied).toBe(false);
    expect(getShrineAvailability(state).ready).toBe(false);

    // After 24h, shrine is available again and replaces old blessing with Weles
    state.time.minutes += SHRINE_COOLDOWN_MINUTES;
    expect(getShrineAvailability(state).ready).toBe(true);
    const nextDay = applyShrineBlessing(state, 'weles', buffedStats.derived.hpMax);
    expect(nextDay.applied).toBe(true);
    const welesStats = getStats(state, ORIGIN_DATA);
    expect(welesStats.derived.defense).toBe(baseStats.derived.defense + 6);
    expect(welesStats.derived.resistStrach).toBe(baseStats.derived.resistStrach + 15);
  });

  it('heals HP, removes fatigue, and adds +1 armor with Mokosz blessing', () => {
    const state = makeHeroState();
    const baseStats = getStats(state, ORIGIN_DATA);
    state.character!.hp = Math.max(1, baseStats.derived.hpMax - 10);
    state.character!.effects.push({ id: 'zmeczenie', stacks: 1, remainingHours: 6 });

    const res = applyShrineBlessing(state, 'mokosz', baseStats.derived.hpMax);
    expect(res.applied).toBe(true);
    expect(res.healedHp).toBe(8);
    expect(state.character!.effects.some((e) => e.id === 'zmeczenie')).toBe(false);
    expect(getStats(state, ORIGIN_DATA).derived.armor).toBe(baseStats.derived.armor + 1);
  });
});
