import { describe, expect, it } from 'vitest';
import swSource from '../public/sw.js?raw';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { ROAD_ENCOUNTER_DIALOGUES, ROAD_ENCOUNTER_TRAVEL_EVENTS } from '../src/game/data/roadEncounters';
import { ostrzeAudio } from '../src/game/audio/ostrzeAudio';
import { createEmptyOstrzeState } from '../src/game/rules/character';
import { evaluateCondition } from '../src/game/rules/conditions';
import { runRoadTravelEncounter } from '../src/game/scenes/roadEncounterRunner';
import type { OstrzeModalUi } from '../src/game/ui/OstrzeModalUi';

function createHeroState() {
  const state = createEmptyOstrzeState(ORIGIN_DATA);
  state.character = {
    name: 'Testowy',
    classId: 'miecz',
    level: 5,
    xp: 2000,
    hp: 40,
    money: 200,
    attributes: {
      sila: 6,
      zrecznosc: 6,
      krzepa: 6,
      rozum: 6,
      bystrosc: 6,
      oglada: 6,
      fart: 5
    },
    tagged: ['sieczna'],
    skillPoints: {},
    freeSkillPoints: 0,
    freeAttributePoints: 0,
    freePerkPicks: 0,
    perks: [],
    mastery: {},
    effects: []
  };
  return state;
}

describe('Wave 4 audit fixes (Dialogues, Quests, Wandering Shops, Audio, PWA & UI)', () => {
  it('wires all 3 wandering shops (handlarz_wedrowny, wedrowny_pogorze, wedrowny_glusz) into road encounters', () => {
    const expectedShops = ['handlarz_wedrowny', 'wedrowny_pogorze', 'wedrowny_glusz'];
    for (const shopId of expectedShops) {
      expect(ORIGIN_DATA.shops.some((s) => s.id === shopId)).toBe(true);
      const ev = ROAD_ENCOUNTER_TRAVEL_EVENTS.find((e) =>
        e.scenes?.some((sc) => sc.type === 'shop' && sc.shop === shopId)
      );
      expect(ev, `Road encounter for shop ${shopId} should exist`).toBeDefined();
      const dlgScene = ev!.scenes?.find((sc) => sc.type === 'dialogue');
      expect(dlgScene?.dialogue && ROAD_ENCOUNTER_DIALOGUES[dlgScene.dialogue]).toBeDefined();
    }
  });

  it('skips road encounter shop step when player declines trade (road_shop_declined)', () => {
    const state = createHeroState();
    const engine = new OstrzeEngineState();
    let shopOpened = false;
    let arrivedAt: string | null = null;
    const ev = ROAD_ENCOUNTER_TRAVEL_EVENTS.find((e) => e.id === 'ev_road_kupiec_wedrowny')!;

    runRoadTravelEncounter(ev, 'wilczy_brod', {
      engine,
      state,
      data: ORIGIN_DATA,
      ui: {
        showDialogue: (_session: unknown, opts?: { onClosed?: () => void }) => {
          // Simulate picking the "leave" option which sets road_shop_declined = true
          state.flags.road_shop_declined = true;
          opts?.onClosed?.();
        },
        showShop: () => {
          shopOpened = true;
        }
      } as unknown as OstrzeModalUi,
      onSyncHero: () => {},
      onArrive: (id: string) => {
        arrivedAt = id;
      },
      onStartCombat: () => {}
    });

    expect(shopOpened).toBe(false);
    expect(arrivedAt).toBe('wilczy_brod');
    expect(state.flags.road_shop_declined).toBe(false);
  });

  it('evaluates search conditions and complex quest objective ConditionSpecs (any/all/item qty)', () => {
    const state = createHeroState();
    state.vars.search = 3;
    expect(evaluateCondition({ search: { gte: 2 } }, state, ORIGIN_DATA)).toBe(true);
    expect(evaluateCondition({ search: { gte: 5 } }, state, ORIGIN_DATA)).toBe(false);

    // Complex item { id, qty } objective (e.g. szklo_z_krateru)
    state.inventory.items.push({ id: 'odlamek_krateru', qty: 2 });
    expect(evaluateCondition({ item: { id: 'odlamek_krateru', qty: 3 } }, state, ORIGIN_DATA)).toBe(false);
    state.inventory.items.find((i) => i.id === 'odlamek_krateru')!.qty = 3;
    expect(evaluateCondition({ item: { id: 'odlamek_krateru', qty: 3 } }, state, ORIGIN_DATA)).toBe(true);
  });

  it('preserves custom regional music themes (astral/capital) across unlock() and mute/unmute', () => {
    ostrzeAudio.setMuted(false);
    ostrzeAudio.setAmbience('dawn');
    ostrzeAudio.setMusicTheme('astral');
    expect(ostrzeAudio.getMusicTheme()).toBe('astral');

    ostrzeAudio.unlock();
    expect(ostrzeAudio.getMusicTheme()).toBe('astral');

    ostrzeAudio.setMuted(true);
    ostrzeAudio.setMuted(false);
    expect(ostrzeAudio.getMusicTheme()).toBe('astral');
  });

  it('hardens public/sw.js with flac caching, status 200 checks, no-cache navigation, and valid offline fallback chain', () => {
    expect(swSource).toContain('flac');
    expect(swSource).toContain("cache: 'no-cache'");
    expect(swSource).toContain('response.status === 200');
    expect(swSource).toContain("then((matched) => matched || caches.match('./index.html'))");
    expect(swSource).toContain("then((matched) => matched || caches.match('./'))");
  });
});
