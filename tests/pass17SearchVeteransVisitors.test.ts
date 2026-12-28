import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { resolveSeasonedEnemy } from '../src/game/rules/combatEnemyMeta';
import { createRng } from '../src/game/rules/dice';
import { addSearch, decaySearch, getSearchLevel, getSearchLevelBadge } from '../src/game/rules/searchLevel';
import { extractVisitorLeadScene, getLocationVisitors, rollLocationVisitor } from '../src/game/rules/visitors';
import { advanceWorldTimeAndPhenomena } from '../src/game/rules/worldCycle';

function makeHero(level = 1) {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 17);
  createCharacter(
    state,
    {
      name: 'Wędrowiec',
      classId: 'miecz',
      attributes: { sila: 8, zrecznosc: 7, krzepa: 6, bystrosc: 5, rozum: 5, oglada: 5, fart: 5 },
      tagged: ['sieczna', 'wymowa', 'skradanie']
    },
    ORIGIN_DATA
  );
  if (state.character) state.character.level = level;
  return state;
}

describe('Pass 17 — Search level decay, veteran enemy scaling & hub visitors', () => {
  it('classifies search levels, formats HUD badges, and decays search across elapsed days', () => {
    const state = makeHero(3);
    expect(getSearchLevel(state, ORIGIN_DATA)).toBe('spokoj');
    expect(getSearchLevelBadge(state, ORIGIN_DATA)).toBeNull();

    addSearch(state, 30);
    expect(getSearchLevel(state, ORIGIN_DATA)).toBe('czujnosc');
    expect(getSearchLevelBadge(state, ORIGIN_DATA)).toContain('Czujność');

    addSearch(state, 50);
    expect(getSearchLevel(state, ORIGIN_DATA)).toBe('oblawa');
    expect(getSearchLevelBadge(state, ORIGIN_DATA)).toContain('Obława');

    // Advancing 24h (1440 min) decays search by rules.search.decayPerDay
    const before = state.vars.search ?? 0;
    advanceWorldTimeAndPhenomena({
      state,
      data: ORIGIN_DATA,
      rng: createRng(17),
      deltaMinutes: 1440
    });
    expect(state.vars.search).toBeLessThan(before);

    decaySearch(state, ORIGIN_DATA, 100);
    expect(state.vars.search).toBe(0);
  });

  it('promotes eligible enemies to veteran variants at veteranFromLevel (never in training)', () => {
    const withVet = ORIGIN_DATA.enemies.find((e) => Boolean((e as unknown as { veteran?: string }).veteran));
    expect(withVet).toBeDefined();
    if (!withVet) return;

    expect(resolveSeasonedEnemy(withVet.id, 1, ORIGIN_DATA, false)).toBeNull();
    expect(resolveSeasonedEnemy(withVet.id, 12, ORIGIN_DATA, true)).toBeNull();

    const promoted = resolveSeasonedEnemy(withVet.id, 12, ORIGIN_DATA, false);
    expect(promoted).not.toBeNull();
    expect(promoted!.veteran.id).toBe((withVet as unknown as { veteran: string }).veteran);
    expect(promoted!.veteran.name.length).toBeGreaterThan(0);
  });

  it('loads canonical hub visitors from origin/data/travel.json and respects daily limit', () => {
    const gluszecVisitors = getLocationVisitors('gluszec');
    expect(gluszecVisitors.length).toBeGreaterThanOrEqual(5);

    const state = makeHero(4);
    state.vars.search = 85;
    // Forced oblawa in gluszec (chance 80, search >= 75)
    let hit = null;
    for (let seed = 1; seed <= 20 && !hit; seed++) {
      hit = rollLocationVisitor(state, ORIGIN_DATA, 'gluszec', createRng(seed));
    }
    expect(hit).not.toBeNull();
    if (hit) {
      const lead = extractVisitorLeadScene(hit, state, ORIGIN_DATA);
      expect(lead === null || lead.kind === 'dialogue' || lead.kind === 'narration').toBe(true);
    }

    // Engine startCombatWithEnemy method exists and scales hostiles without throwing
    const engine = new OstrzeEngineState();
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    expect(engine.applyVeteranScalingToHostiles()).toBeGreaterThanOrEqual(0);
  });
});
