import { describe, expect, it } from 'vitest';
import { direction8ToVector, isTileInEnemyVisionCone } from '@ulf/rpg/gameLoop';
import { deltaToDirection8 } from '@ulf/core/pathfinding';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createTraktKupieckiScene } from '../src/game/maps/chapter1Maps';
import { createPobojowiskoSwitScene, createTraktZasadzkaScene } from '../src/game/maps/prologueMaps';
import { isForgeMaterialItem, getGearUpgradeRequirement } from '../src/game/rules/blacksmithing';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { canDropInventoryItem } from '../src/game/rules/encumbrance';
import { createHubRoutineState, tickHubNpcRoutines } from '../src/game/rules/hubRoutines';
import { classifyInventoryItem } from '../src/game/rules/inventoryFilter';
import { summarizeSellableTrophies } from '../src/game/rules/shopEconomy';
import { runRoadTravelEncounter } from '../src/game/scenes/roadEncounterRunner';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { normalizeSavePayload } from '../src/game/state/saveManager';

function makeHero(seed = 2424) {
  const state = createEmptyOstrzeState(ORIGIN_DATA, seed);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId: 'miecz',
      attributes: {
        sila: 6,
        zrecznosc: 6,
        krzepa: 5,
        bystrosc: 5,
        rozum: 6,
        oglada: 8,
        fart: 5
      },
      tagged: ['sieczna', 'wymowa', 'skradanie']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Code Review Pass 24 — Deepest engine, quest, inventory & shrine fixes', () => {
  it('aligns DIR8_VECTORS with deltaToDirection8 so vision cones point in front of facing direction', () => {
    // Facing North (0, -1) -> dir 0 -> vector (0, -1)
    const dirN = deltaToDirection8(0, -1);
    expect(dirN).toBe(0);
    expect(direction8ToVector(dirN)).toEqual({ x: 0, y: -1 });

    // Facing East (+1, 0) -> dir 2 -> vector (+1, 0)
    const dirE = deltaToDirection8(1, 0);
    expect(dirE).toBe(2);
    expect(direction8ToVector(dirE)).toEqual({ x: 1, y: 0 });
    expect(isTileInEnemyVisionCone({ tileX: 10, tileY: 10, direction: dirE }, 14, 10, 5.5)).toBe(true);
    expect(isTileInEnemyVisionCone({ tileX: 10, tileY: 10, direction: dirE }, 6, 10, 5.5)).toBe(false);
  });

  it('protects odlamek_krateru from forge consumption and blocks dropping value-0 misc story quest items', () => {
    expect(isForgeMaterialItem('odlamek_krateru')).toBe(false);
    const state = makeHero(2401);
    state.inventory.items.push({ id: 'odlamek_krateru', qty: 1 }, { id: 'ziola_dla_wrzoska', qty: 1 });
    const sword = ORIGIN_DATA.items.find((i) => i.id === 'miecz_krotki')!;
    expect(getGearUpgradeRequirement(sword, 1, state, 'smith')?.acceptedTrophyIds).not.toContain('odlamek_krateru');
    expect(getGearUpgradeRequirement(sword, 2, state, 'smith')?.acceptedTrophyIds).not.toContain('odlamek_krateru');
    expect(getGearUpgradeRequirement(sword, 3, state, 'smith')?.acceptedTrophyIds).not.toContain('odlamek_krateru');

    expect(canDropInventoryItem(state, ORIGIN_DATA, 'odlamek_krateru').ok).toBe(false);
    expect(canDropInventoryItem(state, ORIGIN_DATA, 'ziola_dla_wrzoska').ok).toBe(false);
  });

  it('classifies throwables as consumable so Sell All Trophies never sells combat bombs/fire flasks', () => {
    const flask = ORIGIN_DATA.items.find((i) => i.id === 'flasza_oleju');
    expect(classifyInventoryItem(flask)).toBe('consumable');

    const state = makeHero(2402);
    state.inventory.items.push({ id: 'flasza_oleju', qty: 3 });
    const shop = ORIGIN_DATA.shops[0];
    const summary = summarizeSellableTrophies(shop.id, state, ORIGIN_DATA);
    expect(summary.itemIds).not.toContain('flasza_oleju');
  });

  it('preserves 5-slot and 6-slot quickBelt arrays in normalizeSavePayload', () => {
    const state = makeHero(2403);
    const raw = {
      version: 1,
      savedAt: new Date().toISOString(),
      chapter: 'chapter1',
      sceneId: 'wilczy_brod',
      state: {
        ...state,
        inventory: {
          ...state.inventory,
          quickBelt: ['opatrunek', 'napar_ziol', 'flasza_oleju', 'odtrutka', 'garnek_huku']
        }
      }
    };
    const normalized = normalizeSavePayload(raw);
    expect(normalized?.state.inventory.quickBelt).toHaveLength(5);
    expect(normalized?.state.inventory.quickBelt?.[4]).toBe('garnek_huku');
  });

  it('sets npc.isMoving = true in tickHubNpcRoutines and skips fallen corpses', () => {
    const routineState = createHubRoutineState();
    const npc = {
      id: 'npc_villager',
      tileX: 5,
      tileY: 5,
      x: 5,
      y: 5,
      z: 0,
      direction: 4 as const,
      path: [],
      isMoving: false
    };
    const corpse = {
      id: 'npc_corpse',
      tileX: 2,
      tileY: 2,
      x: 2,
      y: 2,
      z: 0,
      direction: 0 as const,
      path: [],
      isMoving: false,
      isFallenCorpse: true
    };
    let moved = false;
    for (let tick = 0; tick < 10; tick++) {
      const res = tickHubNpcRoutines(routineState, {
        sceneId: 'wilczy_brod',
        npcs: [npc as never, corpse as never],
        props: [],
        playerX: 1,
        playerY: 1,
        mapWidth: 16,
        mapHeight: 16,
        timeOfDayId: 'dzien',
        phenomenonId: null,
        combatActive: false,
        modalOpen: false,
        isTileWalkable: () => true,
        getElevation: () => 0,
        tickIndex: tick
      });
      if (res.movedNpcIds.includes('npc_villager')) {
        moved = true;
        expect(npc.isMoving).toBe(true);
        expect(npc.path.length).toBeGreaterThan(0);
        break;
      }
    }
    expect(moved).toBe(true);
    expect(corpse.direction).toBe(0);
  });

  it('applies object-shaped set flags cleanly in roadEncounterRunner (no [object Object] key)', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2405);
    let arrived = false;
    runRoadTravelEncounter(
      {
        id: 'test_obj_flag',
        scenes: [
          { id: 'f1', type: 'flag', set: { ukryte_insygnia: true } as never }
        ]
      } as never,
      'wilczy_brod',
      {
        engine,
        state,
        data: ORIGIN_DATA,
        onSyncHero: () => {},
        onArrive: () => {
          arrived = true;
        },
        onStartCombat: () => {}
      }
    );
    expect(arrived).toBe(true);
    expect(state.flags.ukryte_insygnia).toBe(true);
    expect(state.flags['[object Object]']).toBeUndefined();
  });

  it('marks Prologue and Act I slavic_shrine props as interactive: true', () => {
    expect(
      createTraktKupieckiScene().map.props.find((p) => p.id === 'trakt_k_kapliczka')?.interactive
    ).toBe(true);
    expect(
      createTraktZasadzkaScene().map.props.find((p) => p.id === 'trakt_kapliczka_lesna')?.interactive
    ).toBe(true);
    expect(
      createPobojowiskoSwitScene().map.props.find((p) => p.id === 'pobojowisko_kapliczka')?.interactive
    ).toBe(true);
  });
});
