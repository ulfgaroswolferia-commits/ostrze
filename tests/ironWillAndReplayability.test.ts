import { describe, expect, it } from 'vitest';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { evaluateAchievements } from '../src/game/rules/achievements';
import { recordBestiaryKill } from '../src/game/rules/bestiary';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import {
  breakIronWillSeal,
  enableIronWillMode,
  getIronWillStatus,
  isDifficultyChangeBlockedByIronWill,
  isIronWillBroken,
  isIronWillIntact,
  setOstrzeDifficulty
} from '../src/game/rules/difficulty';
import { buildCampaignSummaryData } from '../src/game/ui/views/CampaignSummaryView';

function makeHeroState() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 77);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId: 'miecz',
      attributes: {
        sila: 6,
        zrecznosc: 6,
        krzepa: 6,
        bystrosc: 6,
        rozum: 6,
        oglada: 6,
        fart: 5
      },
      tagged: ['sieczna', 'skradanie', 'wiedza_tajemna']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Regrywalność & Deep RPG 2.0 (Tryb Honorowy Żelazna Wola, Osiągnięcia Meta, Podsumowanie)', () => {
  it('tracks Iron Will honor mode lifecycle and blocks lowering difficulty while intact', () => {
    const state = makeHeroState();
    expect(getIronWillStatus(state)).toBe('off');
    expect(isDifficultyChangeBlockedByIronWill(state, 'challenge', 'story')).toBe(false);

    enableIronWillMode(state, true);
    expect(getIronWillStatus(state)).toBe('intact');
    expect(isIronWillIntact(state)).toBe(true);
    expect(isIronWillBroken(state)).toBe(false);

    // Lowering difficulty is blocked while intact, raising is allowed
    expect(isDifficultyChangeBlockedByIronWill(state, 'classic', 'story')).toBe(true);
    expect(isDifficultyChangeBlockedByIronWill(state, 'challenge', 'classic')).toBe(true);
    expect(isDifficultyChangeBlockedByIronWill(state, 'classic', 'challenge')).toBe(false);

    // Breaking the seal revokes honor status without deleting progress
    expect(breakIronWillSeal(state)).toBe(true);
    expect(breakIronWillSeal(state)).toBe(false);
    expect(getIronWillStatus(state)).toBe('broken');
    expect(isIronWillIntact(state)).toBe(false);
    expect(isIronWillBroken(state)).toBe(true);
    expect(isDifficultyChangeBlockedByIronWill(state, 'challenge', 'story')).toBe(false);
  });

  it('unlocks all 4 new meta achievements under their exact conditions', () => {
    const state = makeHeroState();
    enableIronWillMode(state, true);
    setOstrzeDifficulty(state, 'challenge');

    // Master 3 bestiary species (6 kills each)
    for (const species of ['wilk', 'dzik', 'bandyta']) {
      for (let i = 0; i < 6; i++) {
        recordBestiaryKill(state, species);
      }
    }

    // Own 5 unique relics
    const relics = ORIGIN_DATA.items.filter((i) => i.id.startsWith('relikt_')).slice(0, 5);
    expect(relics.length).toBe(5);
    for (const r of relics) {
      state.inventory.items.push({ id: r.id, qty: 1 });
    }

    // Complete Act VI finale with intact Iron Will & Challenge difficulty
    state.flags.akt6_koniec = true;

    const evaluated = evaluateAchievements(state, ORIGIN_DATA);
    const byId = Object.fromEntries(evaluated.map((a) => [a.id, a.unlocked]));
    expect(byId.mistrz_bestiariusza).toBe(true);
    expect(byId.poszukiwacz_reliktow).toBe(true);
    expect(byId.hart_wyzwania).toBe(true);
    expect(byId.zelazna_wola).toBe(true);

    // Breaking seal revokes zelazna_wola if not previously persisted via ach_ flag
    breakIronWillSeal(state);
    const afterBreak = evaluateAchievements(state, ORIGIN_DATA);
    expect(afterBreak.find((a) => a.id === 'zelazna_wola')?.unlocked).toBe(false);
  });

  it('exposes Iron Will status, bestiary mastery, and relic count in Campaign Summary data', () => {
    const state = makeHeroState();
    enableIronWillMode(state, true);
    for (let i = 0; i < 6; i++) recordBestiaryKill(state, 'wilk');
    const relic = ORIGIN_DATA.items.find((i) => i.id.startsWith('relikt_'))!;
    state.inventory.items.push({ id: relic.id, qty: 1 });

    const summary = buildCampaignSummaryData(state, ORIGIN_DATA, false);
    expect(summary.ironWillStatus).toBe('intact');
    expect(summary.bestiaryUnlocked).toBeGreaterThanOrEqual(1);
    expect(summary.bestiaryMastered).toBeGreaterThanOrEqual(1);
    expect(summary.relicsOwned).toBe(1);
  });
});
