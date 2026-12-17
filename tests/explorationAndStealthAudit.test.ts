import { describe, expect, it } from 'vitest';
import { isDungeonLocation } from '@ulf/core/worldMap';
import type { CustomSceneConfig } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import * as ch1 from '../src/game/maps/chapter1Maps';
import * as ch2 from '../src/game/maps/chapter2Maps';
import * as ch3 from '../src/game/maps/chapter3Maps';
import * as ch4a from '../src/game/maps/chapter4aMaps';
import * as ch4bc from '../src/game/maps/chapter4bcMaps';
import * as ch5 from '../src/game/maps/chapter5Maps';
import * as ch6 from '../src/game/maps/chapter6Maps';
import * as pro from '../src/game/maps/prologueMaps';
import { tryTriggerAmbientBark } from '../src/game/rules/ambientBarks';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { isOilBarrelProp } from '../src/game/rules/combatArenaTactics';
import { isSafeHubScene, pickHubSpatialAccent } from '../src/game/rules/hubRoutines';
import { computeStealthEvadeChance } from '../src/game/rules/stealth';

function collectCampaignScenes(): Array<{ chapter: string; scene: CustomSceneConfig }> {
  const groups: Array<[string, Record<string, unknown>, Record<string, unknown>?]> = [
    ['prologue', pro],
    ['chapter1', ch1],
    ['chapter2', ch2, { withHunt: true }],
    ['chapter3', ch3],
    ['chapter4a', ch4a],
    ['chapter4bc', ch4bc],
    ['chapter5', ch5],
    ['chapter6', ch6]
  ];
  const out: Array<{ chapter: string; scene: CustomSceneConfig }> = [];
  for (const [chapter, mod, opts] of groups) {
    for (const [name, fn] of Object.entries(mod)) {
      if (typeof fn === 'function' && /^create.*Scene$/.test(name)) {
        const scene = (fn as (o?: Record<string, unknown>) => CustomSceneConfig)(opts);
        if (scene && scene.map && scene.id) {
          out.push({ chapter, scene });
        }
      }
    }
  }
  return out;
}

describe('Exploration, Stealth, Patrols & Living World Audit (Acts I–VI)', () => {
  const allScenes = collectCampaignScenes();

  it('has valid walkable spawns and walkable patrol waypoints across all 67 campaign scenes', () => {
    expect(allScenes.length).toBeGreaterThanOrEqual(65);
    for (const { scene } of allScenes) {
      const { map, spawnX, spawnY } = scene;
      const spawnTile = map.tiles[spawnY]?.[spawnX];
      expect(spawnTile?.walkable, `spawn walkable on ${scene.id}`).toBe(true);

      for (const actor of scene.actors ?? []) {
        if (!actor.patrolPoints || actor.patrolPoints.length === 0) continue;
        for (const wp of actor.patrolPoints) {
          const tile = map.tiles[wp.y]?.[wp.x];
          expect(tile?.walkable, `patrol (${wp.x},${wp.y}) walkable for ${actor.id} on ${scene.id}`).toBe(true);
          const blockedByProp = map.props.some(
            (p) =>
              p.blocksMovement &&
              wp.x >= p.x &&
              wp.x < p.x + p.sizeX &&
              wp.y >= p.y &&
              wp.y < p.y + p.sizeY
          );
          expect(
            blockedByProp,
            `patrol (${wp.x},${wp.y}) unblocked for ${actor.id} on ${scene.id}`
          ).toBe(false);
        }
      }
    }
  });

  it('enables active stealth/detection (dungeon locationType) on hostile combat zones and keeps safe hubs peaceful', () => {
    const safeHubIds = [
      'brzezina_dziedziniec',
      'wilczy_brod',
      'gluszec',
      'obserwatorium',
      'oboz_wronia',
      'ulfgrod',
      'przystan_jarnowo'
    ];
    for (const hubId of safeHubIds) {
      const entry = allScenes.find((s) => s.scene.id === hubId);
      expect(entry, `hub ${hubId} exists`).toBeDefined();
      expect(isDungeonLocation(entry!.scene.map), `hub ${hubId} is NOT dungeon`).toBe(false);
      expect(isSafeHubScene(hubId), `hub ${hubId} has living routines`).toBe(true);
    }

    const activeCombatZones = allScenes.filter(
      ({ scene }) =>
        scene.actors?.some((a) => a.combat?.isHostile) && isDungeonLocation(scene.map)
    );
    expect(activeCombatZones.length).toBeGreaterThanOrEqual(28);
  });

  it('provides enemy patrols across Acts II, III, IVa, IVb and V with fair aggroRadius (<= 8)', () => {
    const chaptersWithPatrols = new Set<string>();
    for (const { chapter, scene } of allScenes) {
      for (const actor of scene.actors ?? []) {
        if (actor.patrolPoints && actor.patrolPoints.length > 1) {
          chaptersWithPatrols.add(chapter);
        }
        if (chapter !== 'prologue' && actor.combat?.isHostile) {
          expect(
            actor.combat.aggroRadius,
            `fair aggroRadius for ${actor.id} on ${scene.id}`
          ).toBeLessThanOrEqual(8);
        }
      }
    }
    for (const ch of ['chapter2', 'chapter3', 'chapter4a', 'chapter4bc', 'chapter5']) {
      expect(chaptersWithPatrols.has(ch), `${ch} has at least one patrolling enemy`).toBe(true);
    }
  });

  it('applies Ulfgrod patrol alert penalty (-10% per alert level) to stealth evade chance', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
    createCharacter(
      state,
      {
        name: 'Test',
        classId: 'miecz',
        attributes: { sila: 6, zrecznosc: 8, krzepa: 6, bystrosc: 6, rozum: 5, oglada: 5, fart: 5 },
        tagged: ['skradanie', 'sieczna', 'wymowa']
      },
      ORIGIN_DATA
    );
    state.time.minutes = 12 * 60; // midday
    state.world.location = 'ulfgrod';
    state.vars.ulfgrod_patrol_alert = 0;
    const base = computeStealthEvadeChance(state, ORIGIN_DATA, 5);

    state.vars.ulfgrod_patrol_alert = 2;
    const alert2 = computeStealthEvadeChance(state, ORIGIN_DATA, 5);
    expect(alert2).toBe(Math.max(10, base - 20));

    state.vars.ulfgrod_patrol_alert = 3;
    const alert3 = computeStealthEvadeChance(state, ORIGIN_DATA, 5);
    expect(alert3).toBe(Math.max(10, base - 30));

    // Outside Act IVb (e.g. Jarnowo in Act V), Ulfgrod patrol alert must not penalize stealth
    state.world.location = 'przystan_jarnowo';
    const outsideAlert = computeStealthEvadeChance(state, ORIGIN_DATA, 5);
    expect(outsideAlert).toBe(base);
  });

  it('enables Fog of War selectively on exactly the 7 closed underground dungeons', () => {
    const expectedFow = new Set([
      'stara_kopalnia',
      'krypta_astrolabium',
      'stare_wodociagi',
      'piwnice_szklarzy',
      'komora_sluz',
      'loch_pod_palacem',
      'jaskinia_szypra'
    ]);
    const actualFow = new Set(
      allScenes.filter(({ scene }) => scene.fogOfWarEnabled === true).map(({ scene }) => scene.id)
    );
    expect(actualFow).toEqual(expectedFow);
  });

  it('places detonatable oil barrels across Acts I–V and provides a campfire in Ulfgrod', () => {
    const chaptersWithOilBarrels = new Set<string>();
    let totalBarrels = 0;
    for (const { chapter, scene } of allScenes) {
      const barrels = scene.map.props.filter((p) => isOilBarrelProp(p));
      if (barrels.length > 0) {
        chaptersWithOilBarrels.add(chapter);
        totalBarrels += barrels.length;
      }
    }
    expect(totalBarrels).toBeGreaterThanOrEqual(12);
    for (const ch of ['chapter1', 'chapter2', 'chapter3', 'chapter4a', 'chapter4bc', 'chapter5']) {
      expect(chaptersWithOilBarrels.has(ch), `${ch} has detonatable oil barrel`).toBe(true);
    }

    const ulfgrod = ch4bc.createUlfgrodScene();
    const campfire = ulfgrod.map.props.find((p) => p.kind === 'campfire');
    expect(campfire, 'Ulfgrod has a campfire').toBeDefined();
    expect(campfire?.interactive).toBe(true);
  });

  it('triggers ambient barks and spatial accents in Act III–V hubs', () => {
    const hubScenes = [
      ch3.createObserwatoriumScene(),
      ch4a.createObozWroniaScene(),
      ch4bc.createUlfgrodScene(),
      ch5.createPrzystanJarnowoScene()
    ];
    for (const scene of hubScenes) {
      const npc = (scene.actors ?? [])[0];
      expect(npc, `${scene.id} has hub NPCs`).toBeDefined();
      const bark = tryTriggerAmbientBark({
        sceneId: scene.id,
        playerX: npc.tileX,
        playerY: npc.tileY,
        npcs: scene.actors ?? [],
        combatActive: false,
        modalOpen: false,
        timeOfDayId: 'dzien',
        randomFn: () => 0.1
      });
      expect(bark, `ambient bark triggers in ${scene.id}`).not.toBeNull();

      const accent = pickHubSpatialAccent({
        sceneId: scene.id,
        playerX: (scene.actors ?? []).find((a) =>
          ['npc_brygida', 'npc_kowal_polowy', 'npc_hjalmar', 'npc_brygida_wyspa'].includes(a.id)
        )!.x,
        playerY: (scene.actors ?? []).find((a) =>
          ['npc_brygida', 'npc_kowal_polowy', 'npc_hjalmar', 'npc_brygida_wyspa'].includes(a.id)
        )!.y,
        npcs: scene.actors ?? [],
        timeOfDayId: 'dzien'
      });
      expect(accent, `spatial hub audio accent works in ${scene.id}`).not.toBeNull();
    }
  });
});
