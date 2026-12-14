import { describe, expect, it } from 'vitest';
import {
  CROW_SPOOK_RADIUS_NORMAL,
  CROW_SPOOK_RADIUS_STEALTH,
  CROW_TAKEOFF_DURATION_SEC,
  getAmbientCrow3DSpec,
  registerAmbientCrow3DSpec,
  spawnPerchedCrowsForMap,
  updatePerchedCrows,
  type CrowPerchPropLike
} from '@ulf/renderer/ambientCrowSystem';
import { isOutdoorMap } from '@ulf/renderer/isoSceneView';
import { createWilczyBrodScene } from '../src/game/maps/chapter1Maps';
import { createGluszecScene } from '../src/game/maps/chapter2Maps';
import { createObserwatoriumScene, createPoleSzklaScene } from '../src/game/maps/chapter3Maps';
import { createObozWroniaScene, createPoleBitwyScene } from '../src/game/maps/chapter4aMaps';
import { createCmentarzZbiorowyScene, createUlfgrodScene } from '../src/game/maps/chapter4bcMaps';
import { createLysaSkalaScene, createPrzystanJarnowoScene } from '../src/game/maps/chapter5Maps';
import { createWirLysaSkalaScene } from '../src/game/maps/chapter6Maps';

const SAMPLE_PROPS: CrowPerchPropLike[] = [
  { id: 'f1', kind: 'wood_fence', x: 2, y: 2, heightZ: 0 },
  { id: 'f2', kind: 'wood_fence', x: 3, y: 2, heightZ: 0 }, // adjacent — should be spaced out
  { id: 'f3', kind: 'graveyard_fence', x: 10, y: 4, heightZ: 0 },
  { id: 'f4', kind: 'signpost', x: 16, y: 10, heightZ: 0 },
  { id: 'story_crow', kind: 'perched_crow', x: 8, y: 8, interactive: true } // story prop — must NOT be replaced
];

describe('Ambient Perched Crow System (fences -> takeoff -> fly away)', () => {
  it('spawns spaced-out crows on outdoor fences/signposts and skips indoor maps and interactive story crows', () => {
    expect(spawnPerchedCrowsForMap(SAMPLE_PROPS, false, 42)).toEqual([]);

    const crows = spawnPerchedCrowsForMap(SAMPLE_PROPS, true, 42);
    expect(crows.length).toBeGreaterThanOrEqual(2);
    expect(crows.some((c) => c.propId === 'story_crow')).toBe(false);

    for (let i = 0; i < crows.length; i++) {
      for (let j = i + 1; j < crows.length; j++) {
        const d = Math.hypot(crows[i].x - crows[j].x, crows[i].y - crows[j].y);
        expect(d).toBeGreaterThanOrEqual(3.2);
      }
    }
  });

  it('respects stealth spook radius and flies away from the player through takeoff -> flying -> gone', () => {
    const crows = spawnPerchedCrowsForMap(
      [{ id: 'fence_a', kind: 'wood_fence', x: 10, y: 10, heightZ: 0 }],
      true,
      7
    );
    expect(crows).toHaveLength(1);
    const crow = crows[0];
    const startX = crow.x;
    const startY = crow.y;

    // Outside normal radius -> stays perched
    const evFar = updatePerchedCrows(crows, startX - (CROW_SPOOK_RADIUS_NORMAL + 1.0), startY, false, 0.1, 24, 24);
    expect(evFar).toHaveLength(0);
    expect(crow.state).toBe('perched');

    // Inside normal radius but outside stealth radius while sneaking -> stays perched
    const midDist = (CROW_SPOOK_RADIUS_STEALTH + CROW_SPOOK_RADIUS_NORMAL) * 0.5;
    const evStealth = updatePerchedCrows(crows, startX - midDist, startY, true, 0.1, 24, 24);
    expect(evStealth).toHaveLength(0);
    expect(crow.state).toBe('perched');

    // Normal walk inside radius -> spooks immediately and flees away (+X) and upward (+Z)
    const evSpook = updatePerchedCrows(crows, startX - 1.2, startY, false, 0.05, 24, 24);
    expect(evSpook).toHaveLength(1);
    expect(evSpook[0].type).toBe('spooked');
    expect(crow.state).toBe('takeoff');
    expect(crow.vx).toBeGreaterThan(0);

    // Advance past takeoff into flying
    updatePerchedCrows(crows, startX - 1.2, startY, false, CROW_TAKEOFF_DURATION_SEC + 0.05, 24, 24);
    expect(crow.state).toBe('flying');
    expect(crow.z).toBeGreaterThan(crow.baseZ);

    // Advance flight until crow leaves map / finishes flight and is removed
    for (let step = 0; step < 30; step++) {
      updatePerchedCrows(crows, startX - 1.2, startY, false, 0.25, 24, 24);
    }
    expect(crows).toHaveLength(0);
  });

  it('stores and returns an optional 3D kruk_ostrze sprite pack spec', () => {
    const prev = getAmbientCrow3DSpec();
    try {
      registerAmbientCrow3DSpec(null);
      expect(getAmbientCrow3DSpec()).toBeNull();
      const dummySpec = {
        frameScale: 0.4,
        anchorX: 0.5,
        anchorY: 0.8,
        clips: {}
      };
      registerAmbientCrow3DSpec(dummySpec);
      expect(getAmbientCrow3DSpec()).toBe(dummySpec);
    } finally {
      registerAmbientCrow3DSpec(prev);
    }
  });

  it('spawns living spookable crows across every Act I–VI outdoor map (fences, signposts, pillars, wrecks, Vortex)', () => {
    const scenes = [
      createWilczyBrodScene(),
      createGluszecScene(),
      createObserwatoriumScene(),
      createPoleSzklaScene(),
      createObozWroniaScene(),
      createPoleBitwyScene(),
      createUlfgrodScene(),
      createCmentarzZbiorowyScene(),
      createPrzystanJarnowoScene(),
      createLysaSkalaScene(),
      createWirLysaSkalaScene({ bossDefeated: false })
    ];

    for (const scene of scenes) {
      const outdoor = isOutdoorMap(scene.map);
      expect(outdoor, `Expected outdoor classification for ${scene.id}`).toBe(true);
      const maxCrows = scene.map.width >= 34 ? 7 : 5;
      const crows = spawnPerchedCrowsForMap(scene.map.props, outdoor, 1337, maxCrows);
      expect(crows.length, `Expected living spookable crows on ${scene.id}`).toBeGreaterThanOrEqual(2);
    }
  });
});
