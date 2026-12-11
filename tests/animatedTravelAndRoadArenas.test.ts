import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import {
  ROAD_ENCOUNTER_DIALOGUES,
  ROAD_ENCOUNTER_TRAVEL_EVENTS
} from '../src/game/data/roadEncounters';
import {
  createRoadEncounterArenaScene,
  resolveRoadArenaKind
} from '../src/game/maps/randomEncounterMaps';
import { describeTravelEncounterPreview } from '../src/game/rules/travel';
import { launchRoadEncounterCombatArena } from '../src/game/scenes/roadEncounterRunner';
import { computeWorldMapTravelCurve } from '../src/game/ui/views/WorldMapView';

describe('Animated World-Map Travel & Spacious 2.5D Random Encounter Arenas', () => {
  it('computes smooth quadratic Bezier travel curves between world map pins', () => {
    const curve = computeWorldMapTravelCurve({ x: 100, y: 200 }, { x: 300, y: 240 });
    expect(curve.pathD).toContain('M 100 200 Q');
    expect(curve.sample(0)).toEqual({ x: 100, y: 200 });
    expect(curve.sample(1)).toEqual({ x: 300, y: 240 });
    const mid = curve.sample(0.5);
    expect(mid.x).toBeCloseTo(200, 1);
    expect(mid.y).toBeLessThan(220); // arched upward
  });

  it('builds spacious 30×26 to 32×26 2.5D arenas for wolf packs, viper nests, and merchant caravan ambushes', () => {
    expect(resolveRoadArenaKind('ev_road_wataha_wilkow', ['wilk'])).toBe('wolf_pack');
    expect(resolveRoadArenaKind('ev_road_gniazdo_zmij', ['zmija_lesna'])).toBe('viper_nest');
    expect(resolveRoadArenaKind('ev_road_bandyci_karawana', ['bandyta'])).toBe('caravan_ambush');

    const wolfArena = createRoadEncounterArenaScene('ev_road_wataha_wilkow', ['wilk']);
    expect(wolfArena.map.width).toBe(30);
    expect(wolfArena.map.height).toBe(26);

    const viperArena = createRoadEncounterArenaScene('ev_road_gniazdo_zmij', ['zmija_lesna']);
    expect(viperArena.map.width).toBe(30);
    expect(viperArena.map.height).toBe(26);

    const caravanArena = createRoadEncounterArenaScene('ev_road_bandyci_karawana', ['bandyta']);
    expect(caravanArena.map.width).toBe(32);
    expect(caravanArena.map.height).toBe(26);
    expect(caravanArena.map.props.some((p) => p.kind === 'market_stall')).toBe(true);
    expect(caravanArena.map.props.some((p) => p.kind === 'dungeon_barrel')).toBe(true);
  });

  it('describes travel encounter preview banners accurately for animated map stops', () => {
    const caravanEv = ROAD_ENCOUNTER_TRAVEL_EVENTS.find(
      (e) => e.id === 'ev_road_bandyci_karawana'
    )!;
    const wolfEv = ROAD_ENCOUNTER_TRAVEL_EVENTS.find((e) => e.id === 'ev_road_wataha_wilkow')!;
    const viperEv = ROAD_ENCOUNTER_TRAVEL_EVENTS.find((e) => e.id === 'ev_road_gniazdo_zmij')!;
    const merchantEv = ROAD_ENCOUNTER_TRAVEL_EVENTS.find(
      (e) => e.id === 'ev_road_kupiec_wedrowny'
    )!;

    expect(caravanEv).toBeDefined();
    expect(ROAD_ENCOUNTER_DIALOGUES.road_karawana_nagroda).toBeDefined();
    expect(ROAD_ENCOUNTER_DIALOGUES.road_kupiec_wedrowny).toBeDefined();

    expect(describeTravelEncounterPreview(caravanEv)).toEqual({
      title: 'Napad na karawanę na trakcie',
      icon: '⚔️',
      kind: 'combat'
    });
    expect(describeTravelEncounterPreview(wolfEv).kind).toBe('combat');
    expect(describeTravelEncounterPreview(viperEv).icon).toBe('🐍');
    expect(describeTravelEncounterPreview(merchantEv)).toEqual({
      title: 'Wędrowny kupiec na trakcie',
      icon: '💰',
      kind: 'merchant'
    });
  });

  it('spawns spaced hostile 3D AA actors inside the spacious road combat arena', () => {
    const engine = new OstrzeEngineState();
    const spawned = launchRoadEncounterCombatArena(
      engine,
      ORIGIN_DATA,
      'ev_road_bandyci_karawana',
      {
        id: 'sc_test',
        type: 'combat',
        enemies: [
          { id: 'bandyta', count: 2 },
          { id: 'rabus_lucznik', count: 1 }
        ]
      }
    );

    expect(spawned).toHaveLength(3);
    expect(engine.map.width).toBe(32);
    expect(engine.map.height).toBe(26);
    expect(engine.npcs).toHaveLength(3);
    expect(spawned.every((a) => a.tileX >= 16 && a.tileX < 30)).toBe(true);
  });
});
