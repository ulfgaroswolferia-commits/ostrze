import { describe, expect, it } from 'vitest';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createObserwatoriumScene, createSzczelinaOdlamkowScene } from '../src/game/maps/chapter3Maps';
import { createKurhanChorazegoScene, createObozWroniaScene } from '../src/game/maps/chapter4aMaps';
import {
  createLochPodPalacemScene,
  createOpuszczonyKlasztorScene,
  createStareWodociagiScene,
  createUlfgrodScene
} from '../src/game/maps/chapter4bcMaps';
import { createObozHetmanaScene, createPrzystanJarnowoScene } from '../src/game/maps/chapter5Maps';
import { createWirLysaSkalaScene } from '../src/game/maps/chapter6Maps';
import { createEmptyOstrzeState } from '../src/game/rules/character';
import { evaluateCondition, resolveWorldRegion } from '../src/game/rules/conditions';

describe('Act III–VI Unlock Pack A (Regions, Ruins Dressing, 8 Shops, Shrines, Foraging & Campfires)', () => {
  it('evaluates region conditions dynamically across all campaign regions including sea locations', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
    const cases: Array<[string, string]> = [
      ['wilczy_brod', 'pogorze'],
      ['gluszec', 'glusz'],
      ['obserwatorium', 'gwiazdy'],
      ['oboz_wronia', 'front'],
      ['ulfgrod', 'stolica'],
      ['loch_pod_palacem', 'stolica'],
      ['przystan_jarnowo', 'jarnowo'],
      ['wir_lysa_skala', 'jarnowo']
    ];
    for (const [loc, expectedRegion] of cases) {
      state.world.location = loc;
      expect(resolveWorldRegion(state)).toBe(expectedRegion);
      expect(evaluateCondition({ region: expectedRegion }, state, ORIGIN_DATA)).toBe(true);
      if (expectedRegion !== 'pogorze') {
        expect(evaluateCondition({ region: 'pogorze' }, state, ORIGIN_DATA)).toBe(false);
      }
    }
    state.world.location = 'przystan_jarnowo';
    expect(evaluateCondition({ region: 'morze' }, state, ORIGIN_DATA)).toBe(true);
  });

  it('populates perimeter urban/ruin dressing props on Act IVb capital districts and Act IVc Loch', () => {
    const ulfgrod = createUlfgrodScene();
    const wodociagi = createStareWodociagiScene();
    const loch = createLochPodPalacemScene({ bossDefeated: false });

    expect(ulfgrod.map.props.some((p) => p.id.startsWith('bg_urban_'))).toBe(true);
    expect(wodociagi.map.props.some((p) => p.id.startsWith('bg_urban_'))).toBe(true);
    expect(loch.map.props.some((p) => p.id.startsWith('bg_urban_'))).toBe(true);
  });

  it('exposes all 8 Act III–V shops in ORIGIN_DATA and marks their map stalls/workshops interactive', () => {
    const shopIds = [
      'zapasy_obserwatorium',
      'warsztat_brygidy',
      'kantyna_frontowa',
      'kuznia_polowa',
      'sklep_hurtownika',
      'szklarz',
      'kantor_portowy',
      'sklep_stoczni'
    ];
    for (const id of shopIds) {
      expect(ORIGIN_DATA.shops.some((s) => s.id === id), `Missing shop ${id}`).toBe(true);
    }

    const obs = createObserwatoriumScene();
    expect(obs.map.props.find((p) => p.id === 'obs_kram')?.interactive).toBe(true);
    expect(obs.map.props.find((p) => p.id === 'obs_kuznia_brygidy')?.interactive).toBe(true);

    const wronia = createObozWroniaScene();
    expect(wronia.map.props.find((p) => p.id === 'wr_kantyna')?.interactive).toBe(true);
    expect(wronia.map.props.find((p) => p.id === 'wr_kuznia_polowa')?.interactive).toBe(true);

    const ulf = createUlfgrodScene();
    expect(ulf.map.props.find((p) => p.id === 'ulf_stragan_1')?.interactive).toBe(true);
    expect(ulf.map.props.find((p) => p.id === 'ulf_stragan_2')?.interactive).toBe(true);

    const jar = createPrzystanJarnowoScene();
    expect(jar.map.props.find((p) => p.id === 'jar_kram')?.interactive).toBe(true);
  });

  it('enables interactive shrines, foraging wildflowers and satellite campfires in Acts III–VI', () => {
    const obs = createObserwatoriumScene();
    expect(obs.map.props.find((p) => p.id === 'obs_kwiaty_1')?.interactive).toBe(true);

    const szczelina = createSzczelinaOdlamkowScene();
    expect(szczelina.map.props.find((p) => p.id === 'szo_shrine')?.interactive).toBe(true);

    const kurhan = createKurhanChorazegoScene();
    expect(kurhan.map.props.find((p) => p.id === 'kch_shrine')?.interactive).toBe(true);

    const klasztor = createOpuszczonyKlasztorScene();
    expect(klasztor.map.props.find((p) => p.id === 'okl_shrine')?.interactive).toBe(true);

    const jar = createPrzystanJarnowoScene();
    expect(jar.map.props.find((p) => p.id === 'jar_kapliczka')?.interactive).toBe(true);

    const obozHetmana = createObozHetmanaScene();
    expect(obozHetmana.map.props.find((p) => p.id === 'oh_camp')?.interactive).toBe(true);

    const wir = createWirLysaSkalaScene({ bossDefeated: false });
    expect(wir.map.props.find((p) => p.id === 'wir_shrine')?.interactive).toBe(true);
  });
});
