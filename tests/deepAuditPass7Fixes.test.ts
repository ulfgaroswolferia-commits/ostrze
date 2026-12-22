import { describe, expect, it, vi } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { evaluateCondition } from '../src/game/rules/conditions';
import { runRoadTravelEncounter } from '../src/game/scenes/roadEncounterRunner';
import { REQUIRED_PAINTERLY_ACTORS } from '../src/game/assets/painterlyActors';
import { PAINTERLY_PROP_SPECS } from '../src/game/assets/painterlyProps';
import { createGluszecScene } from '../src/game/maps/chapter2Maps';
import { SaveLoadController } from '../src/game/app/SaveLoadController';

function makeHero() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 777);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId: 'miecz',
      attributes: {
        sila: 7,
        zrecznosc: 7,
        krzepa: 6,
        bystrosc: 6,
        rozum: 5,
        oglada: 5,
        fart: 5
      },
      tagged: ['sieczna', 'skradanie', 'wymowa']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Deep Audit Pass 7 Fixes', () => {
  it('supports search: { min, max } in evaluateCondition for Act II kontrola_zwiadowcow & patrol_zwiadowcow', () => {
    const state = makeHero();
    state.vars.search = 24;
    expect(evaluateCondition({ search: { min: 25 } }, state, ORIGIN_DATA)).toBe(false);
    state.vars.search = 25;
    expect(evaluateCondition({ search: { min: 25 } }, state, ORIGIN_DATA)).toBe(true);
    expect(evaluateCondition({ search: { min: 25, max: 40 } }, state, ORIGIN_DATA)).toBe(true);
    state.vars.search = 45;
    expect(evaluateCondition({ search: { min: 25, max: 40 } }, state, ORIGIN_DATA)).toBe(false);
  });

  it('handles type: "reward", type: "quest", and dialogue goto: "koniec" in runRoadTravelEncounter', () => {
    const state = makeHero();
    const engine = new OstrzeEngineState();
    const arrived: string[] = [];

    runRoadTravelEncounter(
      {
        id: 'test_reward_quest',
        scenes: [
          { id: 'r1', type: 'reward', items: ['prowiant'] },
          { id: 'q1', type: 'quest', start: 'eskorta_ostromira' }
        ]
      } as never,
      'gluszec',
      {
        engine,
        state,
        data: ORIGIN_DATA,
        onSyncHero: () => undefined,
        onArrive: (destId) => arrived.push(destId),
        onStartCombat: () => undefined
      }
    );

    expect(state.inventory.items.some((i) => i.id === 'prowiant' && i.qty >= 1)).toBe(true);
    expect(state.quests.eskorta_ostromira).toBe('active');
    expect(arrived).toEqual(['gluszec']);
  });

  it('clears turn-based combat statuses from character.effects when combat ends (resetCombatTacticalSessions)', () => {
    const state = makeHero();
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createGluszecScene());
    engine.loadCustomScene('gluszec');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    state.character!.effects.push(
      { id: 'oslepienie', stacks: 1, remainingHours: 1 },
      { id: 'spowolnienie', stacks: 1, remainingHours: 1 },
      { id: 'strach', stacks: 1, remainingHours: 1 },
      { id: 'najedzony', stacks: 1, remainingHours: 6 }
    );

    engine.resetCombatTacticalSessions();

    expect(state.character!.effects.some((e) => e.id === 'oslepienie')).toBe(false);
    expect(state.character!.effects.some((e) => e.id === 'spowolnienie')).toBe(false);
    expect(state.character!.effects.some((e) => e.id === 'strach')).toBe(false);
    expect(state.character!.effects.some((e) => e.id === 'najedzony')).toBe(true);
  });

  it('maps Act IV-V friendly blacksmiths/innkeepers to kowal_aa / karczmarz_aa without colliding with Act II or hostile enemies', () => {
    const matchKey = (id: string, name: string) =>
      REQUIRED_PAINTERLY_ACTORS.find((e) => e.matcher?.({ id, name, isPlayer: false }))?.key;
    expect(matchKey('npc_kowal_polowy', 'Kowal polowy')).toBe('kowal');
    expect(matchKey('npc_kowal_wyspy', 'Kowal Ragnar')).toBe('kowal');
    expect(matchKey('npc_hjalmar', 'Hjalmar')).toBe('karczmarz');
    // Act II Bogdan & Mruk intentionally keep distinct archetype from Act I Zbych & Wrzosek
    expect(matchKey('npc_kowal_bogdan', 'Kowal Bogdan')).toBe('kupiec');
    expect(matchKey('npc_karczmarz_kogut', 'Karczmarz z Koguta')).toBe('kupiec');
    // Hostile Jarnowski kowal must NOT get non-combat kowal_aa
    expect(matchKey('enemy_hauk_kowal_2', 'Jarnowski kowal')).not.toBe('kowal');
  });

  it('wires re_car_oil to explosive barrel and re_car_wagon to merchant wagon in painterlyProps', () => {
    const oil = PAINTERLY_PROP_SPECS.find((s) => s.id === 're_car_oil');
    const wagon = PAINTERLY_PROP_SPECS.find((s) => s.id === 're_car_wagon');
    expect(oil?.url).toContain('beczka_wybuchowa');
    expect(wagon?.url).toContain('woz_kupiecki');
  });

  it('blocks manual performLoad() when Iron Will (zelazna_wola) is intact in non-dev mode', () => {
    const state = makeHero();
    state.flags.iron_will_mode = true;
    const showToast = vi.fn();
    const ctrl = new SaveLoadController({
      engine: new OstrzeEngineState(),
      prologue: { state } as never,
      modalUi: { showToast } as never,
      loadingCurtain: {} as never,
      chapterPreloader: {} as never,
      directorCache: {},
      isDevMode: false,
      getActiveChapter: () => 'chapter1',
      setActiveChapter: () => undefined,
      ensureChapterDirector: async () => ({}) as never,
      refreshUi: () => undefined,
      refreshActiveChapterUi: () => undefined
    });

    ctrl.performLoad();
    expect(showToast).toHaveBeenCalledWith(
      expect.stringContaining('Żelazna Wola'),
      'info'
    );
  });
});
