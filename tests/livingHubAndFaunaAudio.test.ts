import { describe, expect, it } from 'vitest';
import {
  updateAmbientFauna,
  velocityToDir8,
  type AmbientFaunaEntity
} from '@ulf/renderer/ambientFaunaSystem';
import type { WorldPropEntity } from '@ulf/core/worldMap';
import type { ActorEntity } from '@ulf/rpg/gameLoop';
import { ostrzeAudio } from '../src/game/audio/ostrzeAudio';
import {
  createHubRoutineState,
  pickHubSpatialAccent,
  tickHubNpcRoutines
} from '../src/game/rules/hubRoutines';

function makeNpc(id: string, x: number, y: number, hostile = false): ActorEntity {
  return {
    id,
    x,
    y,
    z: 0,
    tileX: x,
    tileY: y,
    direction: 4,
    path: [],
    combat: hostile ? { isHostile: true, isAlive: true, hp: 20, maxHp: 20 } : undefined
  } as unknown as ActorEntity;
}

function makeFauna(kind: 'chicken' | 'rat' | 'deer', x: number, y: number): AmbientFaunaEntity {
  return {
    id: `fauna_${kind}`,
    kind,
    x,
    y,
    z: 0,
    homeX: x,
    homeY: y,
    vx: 0,
    vy: 0,
    dir3D: 2,
    state: 'idle',
    stateTimer: 5,
    nextDecisionSec: 1,
    scale: 1,
    alpha: 1
  };
}

describe('Living Hub NPC Routines, Fauna Reactions & Spatial Audio', () => {
  it('moves hub NPCs on daytime micro-patrols and halts them immediately when player approaches', () => {
    const state = createHubRoutineState();
    const npc = makeNpc('npc_kowal_zbych', 8, 8);
    let moved = false;

    for (let tick = 1; tick <= 6; tick += 1) {
      const res = tickHubNpcRoutines(state, {
        sceneId: 'wilczy_brod',
        playerX: 2,
        playerY: 2,
        npcs: [npc],
        mapWidth: 20,
        mapHeight: 20,
        props: [],
        isTileWalkable: () => true,
        getElevation: () => 0,
        combatActive: false,
        modalOpen: false,
        timeOfDayId: 'dzien',
        phenomenonId: null,
        tickIndex: tick
      });
      if (res.movedNpcIds.includes('npc_kowal_zbych')) {
        moved = true;
        break;
      }
    }

    expect(moved).toBe(true);
    expect(npc.path.length).toBeGreaterThan(0);

    // Player walks up to NPC -> NPC immediately stops moving
    const haltRes = tickHubNpcRoutines(state, {
      sceneId: 'wilczy_brod',
      playerX: 9,
      playerY: 8,
      npcs: [npc],
      mapWidth: 20,
      mapHeight: 20,
      props: [],
      isTileWalkable: () => true,
      getElevation: () => 0,
      combatActive: false,
      modalOpen: false,
      timeOfDayId: 'dzien',
      phenomenonId: null,
      tickIndex: 10
    });
    expect(haltRes.haltedNpcIds).toContain('npc_kowal_zbych');
    expect(npc.path.length).toBe(0);
  });

  it('gathers hub NPCs toward lit campfires during night/storms and stays inert in combat', () => {
    const state = createHubRoutineState();
    const npc = makeNpc('npc_ostromir', 10, 10);
    const campfire = {
      id: 'prop_fire',
      name: 'Ognisko',
      kind: 'campfire',
      x: 13,
      y: 10,
      z: 0,
      sizeX: 1,
      sizeY: 1,
      heightZ: 1,
      blocksMovement: true,
      blocksSight: false,
      interactive: true,
      isOpen: true
    } as WorldPropEntity;

    // Inert during combat
    const combatRes = tickHubNpcRoutines(state, {
      sceneId: 'wilczy_brod',
      playerX: 2,
      playerY: 2,
      npcs: [npc],
      mapWidth: 20,
      mapHeight: 20,
      props: [campfire],
      isTileWalkable: () => true,
      getElevation: () => 0,
      combatActive: true,
      modalOpen: false,
      timeOfDayId: 'noc',
      phenomenonId: 'ulewa',
      tickIndex: 1
    });
    expect(combatRes.movedNpcIds).toEqual([]);

    // Moves closer to campfire at night
    let destX = 0;
    for (let tick = 1; tick <= 6; tick += 1) {
      const res = tickHubNpcRoutines(state, {
        sceneId: 'wilczy_brod',
        playerX: 2,
        playerY: 2,
        npcs: [npc],
        mapWidth: 20,
        mapHeight: 20,
        props: [campfire],
        isTileWalkable: (x, y) => !(x === 13 && y === 10),
        getElevation: () => 0,
        combatActive: false,
        modalOpen: false,
        timeOfDayId: 'noc',
        phenomenonId: 'ulewa',
        tickIndex: tick
      });
      if (res.movedNpcIds.length > 0) {
        destX = npc.path[npc.path.length - 1].x;
        break;
      }
    }
    expect(destX).toBeGreaterThanOrEqual(11);
  });

  it('picks distance-scaled spatial hub accents respecting day/night work schedules', () => {
    const zbych = makeNpc('npc_kowal_zbych', 10, 10);
    const wrzosek = makeNpc('npc_wrzosek', 15, 10);

    const dayAccent = pickHubSpatialAccent({
      sceneId: 'wilczy_brod',
      playerX: 11,
      playerY: 10,
      npcs: [zbych, wrzosek],
      timeOfDayId: 'dzien'
    });
    expect(dayAccent?.kind).toBe('anvil');
    expect(dayAccent?.proximity01 ?? 0).toBeGreaterThan(0.7);

    // Blacksmith does not hammer at night; tavern remains audible
    const nightAccent = pickHubSpatialAccent({
      sceneId: 'wilczy_brod',
      playerX: 11,
      playerY: 10,
      npcs: [zbych, wrzosek],
      timeOfDayId: 'noc'
    });
    expect(nightAccent?.kind).toBe('tavern');
  });

  it('emits fauna spook events and adapts chicken/deer behavior to night and storms', () => {
    const chicken = makeFauna('chicken', 10, 10);
    // At night, chicken stays settled (idle) instead of wandering when player is far
    const nightSpooks = updateAmbientFauna([chicken], 0.05, 2, 2, false, undefined, {
      timeOfDay: 'noc',
      isStormy: false
    });
    expect(nightSpooks).toEqual([]);
    expect(chicken.state).toBe('idle');

    // When player steps close, chicken bolts and emits spook event
    const closeSpooks = updateAmbientFauna([chicken], 0.05, 11, 10, false, undefined, {
      timeOfDay: 'dzien',
      isStormy: false
    });
    expect(closeSpooks.map((e) => e.kind)).toEqual(['chicken']);
    expect(chicken.state).toBe('flee');

    // Deer is more skittish in storms (distance 5.0 triggers flee in storm, but only alert in calm)
    const calmDeer = makeFauna('deer', 15, 10);
    updateAmbientFauna([calmDeer], 0.05, 10, 10, false, undefined, {
      timeOfDay: 'dzien',
      isStormy: false
    });
    expect(calmDeer.state).toBe('alert');

    const stormDeer = makeFauna('deer', 15, 10);
    const stormSpooks = updateAmbientFauna([stormDeer], 0.05, 10, 10, false, undefined, {
      timeOfDay: 'dzien',
      isStormy: true
    });
    expect(stormDeer.state).toBe('flee');
    expect(stormSpooks.map((e) => e.kind)).toEqual(['deer']);

    // Audio methods are safe no-ops in headless/Node environments
    expect(() => ostrzeAudio.playFaunaSpooked('chicken')).not.toThrow();
    expect(() => ostrzeAudio.playFaunaSpooked('rat')).not.toThrow();
    expect(() => ostrzeAudio.playFaunaSpooked('deer')).not.toThrow();
    expect(() => ostrzeAudio.playHubAmbientAccent('anvil', 0.8)).not.toThrow();
    expect(() => ostrzeAudio.playHubAmbientAccent('tavern', 0.6)).not.toThrow();
    expect(() => ostrzeAudio.playHubAmbientAccent('whetstone', 0.5)).not.toThrow();
  });

  it('aligns fauna velocityToDir8 with engine Direction8 (0=N, 2=E, 4=S, 6=W) and blocks NPCs from doors/stacking', () => {
    expect(velocityToDir8(0, -1)).toBe(0);
    expect(velocityToDir8(1, 0)).toBe(2);
    expect(velocityToDir8(0, 1)).toBe(4);
    expect(velocityToDir8(-1, 0)).toBe(6);

    // Two NPCs in the same hub tick must never reserve the same destination tile or stand on a door
    const state = createHubRoutineState();
    const npcA = makeNpc('npc_a', 10, 10);
    const npcB = makeNpc('npc_b', 10, 11);
    const doorProp = {
      id: 'door_1',
      name: 'Drzwi',
      kind: 'door',
      x: 11,
      y: 10,
      z: 0,
      sizeX: 1,
      sizeY: 1,
      heightZ: 2,
      blocksMovement: false,
      blocksSight: false,
      interactive: true,
      isOpen: true
    } as WorldPropEntity;

    for (let tick = 1; tick <= 12; tick += 1) {
      npcA.path = [];
      npcB.path = [];
      tickHubNpcRoutines(state, {
        sceneId: 'wilczy_brod',
        playerX: 2,
        playerY: 2,
        npcs: [npcA, npcB],
        mapWidth: 20,
        mapHeight: 20,
        props: [doorProp],
        isTileWalkable: () => true,
        getElevation: () => 0,
        combatActive: false,
        modalOpen: false,
        timeOfDayId: 'dzien',
        phenomenonId: null,
        tickIndex: tick
      });
      const destA = npcA.path[npcA.path.length - 1];
      const destB = npcB.path[npcB.path.length - 1];
      if (destA) expect(`${destA.x},${destA.y}`).not.toBe('11,10');
      if (destB) expect(`${destB.x},${destB.y}`).not.toBe('11,10');
      if (destA && destB) {
        expect(`${destA.x},${destA.y}`).not.toBe(`${destB.x},${destB.y}`);
      }
    }
  });
});
