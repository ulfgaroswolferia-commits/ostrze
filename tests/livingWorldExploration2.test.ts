import { describe, expect, it } from 'vitest';
import type { IsometricWorldMap, PointLightSource } from '@ulf/core/worldMap';
import type { ActorEntity } from '@ulf/rpg/gameLoop';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { ROAD_ENCOUNTER_DIALOGUES, ROAD_ENCOUNTER_TRAVEL_EVENTS } from '../src/game/data/roadEncounters';
import {
  WORLD_LORE_TRACES,
  injectLoreTracesForScene,
  listDiscoveredLoreTraces,
  tryInspectLoreTrace
} from '../src/game/data/worldLoreTraces';
import { tryTriggerAmbientBark } from '../src/game/rules/ambientBarks';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { evaluateExplorerSense, getExplorerSenseRadius } from '../src/game/rules/explorerSense';
import { syncNocturnalGuardTorches } from '../src/game/rules/hubRoutines';
import { getShopBuyPrice, hasWolaShopDiscount } from '../src/game/rules/shopEconomy';
import { getStats } from '../src/game/rules/stats';

function makeTestState() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 77);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId: 'miecz',
      attributes: { sila: 6, zrecznosc: 6, krzepa: 6, bystrosc: 6, rozum: 6, oglada: 6, fart: 5 },
      tagged: ['sieczna', 'skradanie', 'wiedza_tajemna']
    },
    ORIGIN_DATA
  );
  return state;
}

function makeDummyMap(id = 'wilczy_brod', width = 16, height = 16): IsometricWorldMap {
  return {
    id: id as IsometricWorldMap['id'],
    name: id,
    subtitle: '',
    maxElevation: 0,
    width,
    height,
    tiles: Array.from({ length: height }, (_, y) =>
      Array.from({ length: width }, (_, x) => ({
        x,
        y,
        terrain: 'forest_grass' as const,
        z: 0,
        walkable: true
      }))
    ),
    props: [],
    lights: []
  };
}

function makeDummyNpc(id: string, x: number, y: number, name = id): ActorEntity {
  return {
    id,
    tileX: x,
    tileY: y,
    x: x + 0.5,
    y: y + 0.5,
    z: 0,
    direction: 4,
    path: [],
    isMoving: false,
    moveProgress: 0,
    speed: 2,
    recipe: {
      name,
      skinTone: { r: 210, g: 170, b: 140 },
      hairColor: { r: 60, g: 45, b: 30 },
      equipment: {},
      attributes: {}
    }
  } as unknown as ActorEntity;
}

describe('Living World & Exploration 2.0', () => {
  it('applies -5% Wola respect discount in shops without penalizing high Dług', () => {
    const state = makeTestState();
    const shopId = ORIGIN_DATA.shops[0].id;
    const basePrice = getShopBuyPrice(100, shopId, state, ORIGIN_DATA);
    expect(hasWolaShopDiscount(state)).toBe(false);

    state.vars.wola = 3;
    state.vars.dlug = 1;
    expect(hasWolaShopDiscount(state)).toBe(true);
    const discounted = getShopBuyPrice(100, shopId, state, ORIGIN_DATA);
    expect(discounted).toBeLessThan(basePrice);

    // High Dług should NOT increase shop prices above baseline
    state.vars.wola = 0;
    state.vars.dlug = 5;
    expect(hasWolaShopDiscount(state)).toBe(false);
    expect(getShopBuyPrice(100, shopId, state, ORIGIN_DATA)).toBe(basePrice);
  });

  it('triggers reactive NPC barks for hero wounds, Wola/Dług reputation, and titles', () => {
    const npc = makeDummyNpc('npc_wszebor', 5, 5, 'Komendant Wszebor');
    const res = tryTriggerAmbientBark({
      sceneId: 'wilczy_brod',
      playerX: 6,
      playerY: 5,
      npcs: [npc],
      combatActive: false,
      modalOpen: false,
      heroContext: {
        wola: 4,
        dlug: 0,
        hpRatio: 0.3,
        hasBestiaryMastery: true,
        ironWillIntact: true
      },
      randomFn: () => 0.1
    });
    expect(res).not.toBeNull();
    expect(res?.reactive).toBe(true);
    expect(npc.speechBubbleText).toBeTruthy();
  });

  it('includes 8 new Act III-V story road encounters (2 per late region)', () => {
    const expectedIds = [
      'ev_road_gwiazdy_obelisk',
      'ev_road_gwiazdy_zbieracz',
      'ev_road_front_zwiadowca',
      'ev_road_front_woz_amunicyjny',
      'ev_road_stolica_przemytnik',
      'ev_road_stolica_celnicy',
      'ev_road_jarnowo_rafa_skarb',
      'ev_road_jarnowo_kapliczka_sztormu'
    ];
    for (const id of expectedIds) {
      const ev = ROAD_ENCOUNTER_TRAVEL_EVENTS.find((e) => e.id === id);
      expect(ev, `Missing travel event ${id}`).toBeDefined();
      expect(ev?.once).toBe(true);
      const dlgId = ev?.scenes?.[0]?.dialogue;
      expect(dlgId && ROAD_ENCOUNTER_DIALOGUES[dlgId], `Missing dialogue for ${id}`).toBeTruthy();
    }
  });

  it('injects 12 interactive lore traces and awards XP + Chronicle entry once', () => {
    expect(WORLD_LORE_TRACES.length).toBe(12);
    const state = makeTestState();
    const map = makeDummyMap('wilczy_brod');
    const injected = injectLoreTracesForScene('wilczy_brod', map, 6, 6, []);
    expect(injected).toBe(1);
    const traceProp = map.props.find((p) => p.id === 'lore_trace_trakt_kamien_milowy');
    expect(traceProp).toBeDefined();

    const xpBefore = state.character!.xp;
    const first = tryInspectLoreTrace(traceProp!.id, state, ORIGIN_DATA);
    expect(first.handled).toBe(true);
    expect(first.discoveredNew).toBe(true);
    expect(first.xpAwarded).toBe(15);
    expect(state.character!.xp).toBe(xpBefore + 15);
    expect(listDiscoveredLoreTraces(state).some((entry) => entry.id === 'trakt_kamien_milowy')).toBe(true);

    const second = tryInspectLoreTrace(traceProp!.id, state, ORIGIN_DATA);
    expect(second.discoveredNew).toBe(false);
    expect(second.xpAwarded).toBe(0);
  });

  it('detects nearby unopened secret caches once via Explorer Sense', () => {
    const state = makeTestState();
    const map = makeDummyMap('wilcza_nora');
    map.props.push({
      id: 'skrytka_wilcza_nora',
      name: 'Ukryta skrytka',
      kind: 'chest',
      x: 8,
      y: 8,
      z: 0,
      sizeX: 1,
      sizeY: 1,
      heightZ: 1,
      blocksMovement: false,
      blocksSight: false,
      interactive: true
    });
    const notified = new Set<string>();
    // Hero has tagged wiedza_tajemna (>= 25), so explorer sense radius gets the keen +0.5 bonus
    expect(getExplorerSenseRadius(state, ORIGIN_DATA)).toBe(5);

    const hint = evaluateExplorerSense({
      map,
      playerX: 6,
      playerY: 8,
      state,
      data: ORIGIN_DATA,
      notifiedPropIds: notified,
      combatActive: false,
      modalOpen: false
    });
    expect(hint).not.toBeNull();
    expect(hint?.kind).toBe('cache');
    expect(hint?.propId).toBe('skrytka_wilcza_nora');

    // Second evaluation in the same visit must not spam
    const repeat = evaluateExplorerSense({
      map,
      playerX: 6,
      playerY: 8,
      state,
      data: ORIGIN_DATA,
      notifiedPropIds: notified,
      combatActive: false,
      modalOpen: false
    });
    expect(repeat).toBeNull();
  });

  it('grants full +10% nocturnal stealth bonus and syncs guard torches in hubs at night', () => {
    const state = makeTestState();
    state.time.minutes = 12 * 60; // midday
    const dayStealth = getStats(state, ORIGIN_DATA).skills.skradanie;
    state.time.minutes = 22 * 60; // night
    const nightStealth = getStats(state, ORIGIN_DATA).skills.skradanie;
    expect(nightStealth - dayStealth).toBe(10);

    const guard = makeDummyNpc('npc_wartownik', 7, 7, 'Wartownik');
    const lights: PointLightSource[] = [];
    const litNight = syncNocturnalGuardTorches({
      sceneId: 'wilczy_brod',
      timeOfDayId: 'noc',
      npcs: [guard],
      lights
    });
    expect(litNight).toBe(1);
    expect(lights.some((l) => l.id === 'guard_torch_npc_wartownik' && l.enabled)).toBe(true);

    const litDay = syncNocturnalGuardTorches({
      sceneId: 'wilczy_brod',
      timeOfDayId: 'dzien',
      npcs: [guard],
      lights
    });
    expect(litDay).toBe(0);
    expect(lights.length).toBe(0);
  });
});
