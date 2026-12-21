import { describe, expect, it } from 'vitest';
import { ORIGIN_DATA } from '../src/game/data/originData';
import {
  ROAD_ENCOUNTER_DIALOGUES,
  ROAD_ENCOUNTER_TRAVEL_EVENTS
} from '../src/game/data/roadEncounters';
import { createEmptyOstrzeState } from '../src/game/rules/character';
import {
  evaluateBestiaryEntries,
  getHunterLoreBonusDamage,
  getHunterLoreCritBonusPct,
  HUNTER_LORE_BONUS_DAMAGE,
  HUNTER_LORE_KILL_THRESHOLD,
  HUNTER_MASTER_BONUS_DAMAGE,
  HUNTER_MASTER_CRIT_BONUS_PCT,
  HUNTER_MASTER_KILL_THRESHOLD,
  recordBestiaryKill,
  summarizeBestiaryProgress
} from '../src/game/rules/bestiary';

describe('Bestiary Tier II Mastery, Habitats, Loot & Progress', () => {
  it('provides habitat and loot drops for every bestiary creature', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA);
    const entries = evaluateBestiaryEntries(state, ORIGIN_DATA);
    expect(entries.length).toBeGreaterThanOrEqual(32);
    for (const entry of entries) {
      expect(entry.habitat.length).toBeGreaterThan(3);
      expect(entry.lootDrops.length).toBeGreaterThan(0);
    }
  });

  it('unlocks Tier I at 3 kills (+1 dmg) and Tier II Master Tracker at 6 kills (+2 dmg, +5% crit)', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA);
    expect(getHunterLoreBonusDamage(state, 'wilk')).toBe(0);
    expect(getHunterLoreCritBonusPct(state, 'wilk')).toBe(0);

    for (let i = 0; i < HUNTER_LORE_KILL_THRESHOLD - 1; i++) {
      const r = recordBestiaryKill(state, 'wilk');
      expect(r.justUnlockedHunterLore).toBe(false);
    }
    const tier1 = recordBestiaryKill(state, 'wilk');
    expect(tier1.justUnlockedHunterLore).toBe(true);
    expect(tier1.justUnlockedMasterTier).toBe(false);
    expect(getHunterLoreBonusDamage(state, 'wilk')).toBe(HUNTER_LORE_BONUS_DAMAGE);
    expect(getHunterLoreCritBonusPct(state, 'wilk')).toBe(0);

    for (let i = HUNTER_LORE_KILL_THRESHOLD; i < HUNTER_MASTER_KILL_THRESHOLD - 1; i++) {
      recordBestiaryKill(state, 'wilk');
    }
    const tier2 = recordBestiaryKill(state, 'wilk');
    expect(tier2.justUnlockedMasterTier).toBe(true);
    expect(getHunterLoreBonusDamage(state, 'wilk')).toBe(HUNTER_MASTER_BONUS_DAMAGE);
    expect(getHunterLoreCritBonusPct(state, 'wilk')).toBe(HUNTER_MASTER_CRIT_BONUS_PCT);

    const entries = evaluateBestiaryEntries(state, ORIGIN_DATA);
    const summary = summarizeBestiaryProgress(entries);
    expect(summary.unlocked).toBe(1);
    expect(summary.tier1Count).toBe(1);
    expect(summary.tier2Count).toBe(1);
    expect(summary.pctUnlocked).toBe(Math.round((1 / entries.length) * 100));
  });
});

describe('Expanded Slavic Road Encounters', () => {
  it('registers all 33 road encounters with valid linked dialogue definitions and skill checks', () => {
    expect(ROAD_ENCOUNTER_TRAVEL_EVENTS.length).toBe(33);
    const newIds = [
      'road_wedrowny_guslarz',
      'road_zawalony_most',
      'road_nocny_krzyk',
      'road_kurhan_straznika'
    ];
    for (const dlgId of newIds) {
      const dlg = ROAD_ENCOUNTER_DIALOGUES[dlgId];
      expect(dlg).toBeDefined();
      expect(dlg.nodes[dlg.start]).toBeDefined();
      expect(ORIGIN_DATA.prologueDialogues[dlgId]).toBeDefined();
      const hasSkillCheck = (dlg.nodes[dlg.start].options ?? []).some((opt) =>
        Boolean(opt.check?.skill)
      );
      expect(hasSkillCheck).toBe(true);
    }
  });
});
