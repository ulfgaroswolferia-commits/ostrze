import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { WORLD_MAP_NODES, WORLD_MAP_ROADS } from '../src/game/data/worldMapData';
import {
  createOstojaZbojcowScene,
  createTwierdzaGranicznaScene
} from '../src/game/maps/chapter1Maps';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { getOstrzeLocationMeta } from '../src/game/rules/travel';
import { Chapter1Director } from '../src/game/scenes/Chapter1Director';

function makeHeroState() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
  createCharacter(
    state,
    {
      name: 'Wędrowiec',
      classId: 'miecz',
      attributes: {
        sila: 8,
        zrecznosc: 7,
        krzepa: 5,
        bystrosc: 5,
        rozum: 6,
        oglada: 5,
        fart: 5
      },
      tagged: ['sieczna', 'wymowa', 'skradanie']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Pass 16 — Pogórze missing canonical locations (ostoja_zbojcow & twierdza_graniczna)', () => {
  it('registers both locations in OSTRZE_LOCATIONS and WORLD_MAP_NODES/ROADS', () => {
    expect(getOstrzeLocationMeta('ostoja_zbojcow')?.chapter).toBe('chapter1');
    expect(getOstrzeLocationMeta('twierdza_graniczna')?.chapter).toBe('chapter1');

    expect(WORLD_MAP_NODES.some((n) => n.id === 'ostoja_zbojcow' && n.region === 'pogorze')).toBe(true);
    expect(WORLD_MAP_NODES.some((n) => n.id === 'twierdza_graniczna' && n.region === 'pogorze')).toBe(true);
    expect(
      WORLD_MAP_ROADS.some(
        (r) =>
          (r.from === 'wilczy_brod' && r.to === 'ostoja_zbojcow') ||
          (r.from === 'ostoja_zbojcow' && r.to === 'twierdza_graniczna')
      )
    ).toBe(true);
  });

  it('builds valid 2.5D scenes for both locations with canonical NPCs and hunt enemies', () => {
    const ostoja = createOstojaZbojcowScene({ withHunt: true });
    expect(ostoja.id).toBe('ostoja_zbojcow');
    expect(ostoja.actors?.some((a) => a.id === 'npc_gnat')).toBe(true);
    expect(ostoja.actors?.some((a) => a.id === 'enemy_ostoja_herszt')).toBe(true);

    const twierdza = createTwierdzaGranicznaScene({ withHunt: true });
    expect(twierdza.id).toBe('twierdza_graniczna');
    expect(twierdza.actors?.some((a) => a.id === 'npc_mirosz')).toBe(true);
    expect(twierdza.actors?.some((a) => a.id === 'enemy_twierdza_maruder_1')).toBe(true);
  });

  it('grants canonical loot in ostoja_spizarnia and twierdza_zbrojownia and progresses Gnat/Mirosz', () => {
    const state = makeHeroState();
    const engine = new OstrzeEngineState();
    const ch1 = new Chapter1Director({ engine, state, data: ORIGIN_DATA, rng: createRng(16), ui: null });

    ch1.enterOstojaZbojcow(false);
    const startMoney = state.character!.money;
    expect(ch1.handlePropInteract('ostoja_spizarnia')).toBe(true);
    expect(state.flags.ostoja_bylo).toBe(true);
    expect(state.character!.money).toBe(startMoney + 40);
    expect(state.inventory.items.some((i) => i.id === 'helm_zelazny')).toBe(true);
    expect(state.inventory.items.some((i) => i.id === 'srebrny_kubek')).toBe(true);

    expect(ch1.handleNpcInteract('npc_gnat')).toBe(true);
    expect(state.flags.ostoja_gnat_0).toBe(true);

    ch1.enterTwierdzaGraniczna(false);
    expect(ch1.handlePropInteract('twierdza_zbrojownia')).toBe(true);
    expect(state.flags.twierdza_bylo).toBe(true);
    expect(state.inventory.items.some((i) => i.id === 'miecz_straznika')).toBe(true);
    expect(state.inventory.items.some((i) => i.id === 'pas_zolnierski')).toBe(true);

    expect(ch1.handleNpcInteract('npc_mirosz')).toBe(true);
    expect(state.flags.twierdza_mirosz_0).toBe(true);
  });
});
