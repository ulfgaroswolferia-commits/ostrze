import { describe, expect, it } from 'vitest';
import type { CustomSceneConfig } from '../src/engine-bridge/OstrzeEngineState';
import {
  createKamiennaPrzeleczScene,
  createLesniczowkaScene,
  createRuinyStraznicyScene,
  createStaryMlynScene,
  createTraktKupieckiScene,
  createWilczaNoraScene,
  createWilczyBrodScene,
  createWilczyLasScene
} from '../src/game/maps/chapter1Maps';
import {
  createBagnaSzarejWodyScene,
  createBorKlusownikowScene,
  createGluszecScene,
  createKamieniolomScene,
  createKapliczkaRozstajeScene,
  createSpalonaOsadaScene,
  createStaraKopalniaScene,
  createStaryTraktScene,
  createWzgorzeWartowniczeScene
} from '../src/game/maps/chapter2Maps';
import { createObserwatoriumScene, createPoleSzklaScene } from '../src/game/maps/chapter3Maps';
import { createObozWroniaScene, createPrzeprawaSzarejScene } from '../src/game/maps/chapter4aMaps';
import { createTargPodMuremScene, createUlfgrodScene } from '../src/game/maps/chapter4bcMaps';
import { createPrzystanJarnowoScene, createStoczniaScene } from '../src/game/maps/chapter5Maps';

function areaOf(scene: CustomSceneConfig): number {
  return scene.map.width * scene.map.height;
}

describe('Etap 4 — Powiększenie i zagęszczenie map Aktu I i II (z zachowaniem hierarchii skali)', () => {
  const act1Hub = createWilczyBrodScene();
  const act2Hub = createGluszecScene();

  const act1Satellites: CustomSceneConfig[] = [
    createWilczaNoraScene(),
    createKamiennaPrzeleczScene(),
    createWilczyLasScene({ withHunt: true }),
    createStaryMlynScene(),
    createTraktKupieckiScene({ withHunt: true }),
    createLesniczowkaScene({ withHunt: true }),
    createRuinyStraznicyScene({ withHunt: true })
  ];

  const act2Satellites: CustomSceneConfig[] = [
    createBorKlusownikowScene({ withHunt: true }),
    createStaryTraktScene({ withHunt: true }),
    createKapliczkaRozstajeScene(),
    createKamieniolomScene({ withHunt: true }),
    createBagnaSzarejWodyScene({ withHunt: true }),
    createWzgorzeWartowniczeScene({ withHunt: true }),
    createSpalonaOsadaScene({ withHunt: true }),
    createStaraKopalniaScene({ withHunt: true })
  ];

  it('powiększa wszystkie 17 map Aktu I–II, zachowując mniejszą skalę niż Akty III–V', () => {
    expect(act1Hub.map.width).toBe(34);
    expect(act1Hub.map.height).toBe(30);
    expect(act2Hub.map.width).toBe(34);
    expect(act2Hub.map.height).toBe(30);

    for (const sat of [...act1Satellites, ...act2Satellites]) {
      expect(sat.map.width).toBeGreaterThanOrEqual(28);
      expect(sat.map.width).toBeLessThanOrEqual(30);
      expect(sat.map.height).toBe(26);
    }

    // Later acts (III–V) MUST stay strictly larger than Act I & II
    const laterHubs = [
      createObserwatoriumScene(),
      createObozWroniaScene(),
      createUlfgrodScene(),
      createPrzystanJarnowoScene()
    ];
    for (const laterHub of laterHubs) {
      expect(areaOf(act1Hub)).toBeLessThan(areaOf(laterHub));
      expect(areaOf(act2Hub)).toBeLessThan(areaOf(laterHub));
    }

    const laterSatellites = [
      createPoleSzklaScene(),
      createPrzeprawaSzarejScene(),
      createTargPodMuremScene(),
      createStoczniaScene()
    ];
    for (const sat of [...act1Satellites, ...act2Satellites]) {
      for (const laterSat of laterSatellites) {
        expect(areaOf(sat)).toBeLessThan(areaOf(laterSat));
      }
    }
  });

  it('utrzymuje poprawne, przechodnie pozycje spawnu, aktorów, patroli i nowe zagęszczenie perymetru', () => {
    const allClassic = [act1Hub, act2Hub, ...act1Satellites, ...act2Satellites];
    for (const scene of allClassic) {
      const { width, height, tiles, props } = scene.map;
      expect(tiles.length).toBe(height);
      expect(tiles[0].length).toBe(width);

      const spawnCell = tiles[scene.spawnY]?.[scene.spawnX];
      expect(spawnCell?.walkable, `Unwalkable spawn in ${scene.id}`).toBe(true);

      for (const actor of scene.actors ?? []) {
        expect(actor.tileX).toBeGreaterThan(0);
        expect(actor.tileX).toBeLessThan(width - 1);
        expect(actor.tileY).toBeGreaterThan(0);
        expect(actor.tileY).toBeLessThan(height - 1);
        for (const pt of actor.patrolPoints ?? []) {
          expect(pt.x).toBeGreaterThan(0);
          expect(pt.x).toBeLessThan(width - 1);
          expect(pt.y).toBeGreaterThan(0);
          expect(pt.y).toBeLessThan(height - 1);
        }
        if (actor.shelterPoint) {
          expect(actor.shelterPoint.x).toBeGreaterThan(0);
          expect(actor.shelterPoint.x).toBeLessThan(width - 1);
          expect(actor.shelterPoint.y).toBeGreaterThan(0);
          expect(actor.shelterPoint.y).toBeLessThan(height - 1);
        }
      }

      const expProps = props.filter((p) => p.id.includes('_exp_'));
      expect(expProps.length, `No perimeter enrichment props in ${scene.id}`).toBeGreaterThanOrEqual(4);
      for (const p of expProps) {
        const distToSpawn = Math.max(Math.abs(p.x - scene.spawnX), Math.abs(p.y - scene.spawnY));
        expect(distToSpawn).toBeGreaterThanOrEqual(3);
      }
    }
  });
});
