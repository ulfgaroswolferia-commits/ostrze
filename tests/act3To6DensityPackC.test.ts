import { describe, expect, it } from 'vitest';
import { REQUIRED_PAINTERLY_ACTORS } from '../src/game/assets/painterlyActors';
import { createObserwatoriumScene } from '../src/game/maps/chapter3Maps';
import { createObozWroniaScene, createPrzeprawaSzarejScene } from '../src/game/maps/chapter4aMaps';
import {
  createDomCiszyScene,
  createPalacScene,
  createPortRzecznyScene,
  createUlfgrodScene
} from '../src/game/maps/chapter4bcMaps';
import {
  createDomCzarnegoSzklaScene,
  createJaskiniaSzypraScene,
  createLysaSkalaScene,
  createObozHetmanaScene,
  createPrzystanJarnowoScene,
  createRafyWrakowScene
} from '../src/game/maps/chapter5Maps';

describe('Act III–V Pack C (Hub Population, Emptiest Maps Overhaul & Water Terrain)', () => {
  it('populates all Act III–V hubs with dense NPCs, lights and 3D AA coverage', () => {
    const obs = createObserwatoriumScene();
    const wronia = createObozWroniaScene();
    const ulf = createUlfgrodScene();
    const jar = createPrzystanJarnowoScene();

    expect((obs.actors ?? []).length).toBeGreaterThanOrEqual(7);
    expect((wronia.actors ?? []).length).toBeGreaterThanOrEqual(9);
    expect(wronia.map.lights.length).toBeGreaterThanOrEqual(3);
    expect((ulf.actors ?? []).length).toBeGreaterThanOrEqual(8);
    expect(ulf.map.lights.length).toBeGreaterThanOrEqual(4);
    expect(ulf.map.props.find((p) => p.id === 'ulf_kapliczka')?.interactive).toBe(true);
    expect((jar.actors ?? []).length).toBeGreaterThanOrEqual(8);
    expect(jar.map.lights.length).toBeGreaterThanOrEqual(3);

    for (const actor of [
      ...(obs.actors ?? []),
      ...(wronia.actors ?? []),
      ...(ulf.actors ?? []),
      ...(jar.actors ?? [])
    ]) {
      const match = REQUIRED_PAINTERLY_ACTORS.find((spec) =>
        spec.matcher?.({ id: actor.id, name: actor.recipe.name })
      );
      expect(match, `Expected 3D AA match for hub NPC ${actor.id} (${actor.recipe.name})`).toBeDefined();
    }
  });

  it('fills previously empty Act IVb–V landmark scenes (Lysa Skala, Dom Ciszy, Palac, Oboz Hetmana, Dom Czarnego Szkla)', () => {
    const lysa = createLysaSkalaScene();
    expect((lysa.actors ?? []).length).toBeGreaterThanOrEqual(1);
    expect(lysa.map.props.find((p) => p.id === 'ls_ognisko')?.interactive).toBe(true);
    expect(lysa.map.props.find((p) => p.id === 'ls_kapliczka')?.interactive).toBe(true);
    expect(lysa.map.props.find((p) => p.id === 'ls_skrzynia')?.interactive).toBe(true);

    const domCiszy = createDomCiszyScene();
    expect((domCiszy.actors ?? []).length).toBeGreaterThanOrEqual(3);
    expect(domCiszy.map.props.find((p) => p.id === 'dc_shrine')?.interactive).toBe(true);
    expect(domCiszy.map.props.find((p) => p.id === 'dc_ziola_1')?.interactive).toBe(true);

    const palac = createPalacScene();
    expect((palac.actors ?? []).length).toBeGreaterThanOrEqual(5);
    expect(palac.map.props.find((p) => p.id === 'pal_chest')?.interactive).toBe(true);

    const hetman = createObozHetmanaScene();
    expect((hetman.actors ?? []).length).toBeGreaterThanOrEqual(4);

    const bossArena = createDomCzarnegoSzklaScene();
    expect(bossArena.map.props.some((p) => p.id === 'oil_barrel_dcs_1')).toBe(true);
    expect(bossArena.map.props.find((p) => p.id === 'dcs_shrine')?.interactive).toBe(true);

    const grota = createJaskiniaSzypraScene();
    expect(grota.map.props.find((p) => p.id === 'jsz_camp')?.interactive).toBe(true);
    expect(grota.map.lights.length).toBeGreaterThanOrEqual(2);
  });

  it('adds real abyss_water terrain to river crossing, river port and coastal reefs', () => {
    const countWater = (tiles: { terrain: string }[][]): number =>
      tiles.reduce((acc, row) => acc + row.filter((t) => t.terrain === 'abyss_water').length, 0);

    expect(countWater(createPrzeprawaSzarejScene().map.tiles)).toBeGreaterThan(30);
    expect(countWater(createPortRzecznyScene().map.tiles)).toBeGreaterThan(30);
    expect(countWater(createRafyWrakowScene().map.tiles)).toBeGreaterThan(30);
  });
});
