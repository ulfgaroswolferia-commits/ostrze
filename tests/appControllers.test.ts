import { describe, expect, it, vi } from 'vitest';
import { AmbientWorldLoop } from '../src/game/app/AmbientWorldLoop';
import { DevShowcaseController } from '../src/game/app/DevShowcaseController';
import { SaveLoadController } from '../src/game/app/SaveLoadController';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { MODEL_SHOWCASE_SCENE_ID } from '../src/game/maps/modelShowcaseMap';
import { createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';

describe('Extracted App Controllers (src/game/app/)', () => {
  it('AmbientWorldLoop manages start/stop/dispose interval lifecycle cleanly', () => {
    const timers: number[] = [];
    const cleared: number[] = [];
    let nextId = 100;
    const prevWindow = (globalThis as { window?: unknown }).window;
    (globalThis as { window: unknown }).window = {
      setInterval: vi.fn(() => {
        const id = nextId++;
        timers.push(id);
        return id;
      }),
      clearInterval: vi.fn((id: number) => {
        cleared.push(id);
      })
    };

    try {
      const state = createEmptyOstrzeState(ORIGIN_DATA, 1);
      const fakeEngine = {
        player: { tileX: 5, tileY: 5, x: 5, y: 5 },
        map: { id: 'brzezina', width: 20, height: 20, tiles: [], props: [] },
        npcs: [],
        combatState: { active: false },
        isStealthActive: false,
        activeCustomSceneId: 'brzezina_dziedziniec',
        isTileWalkable: () => true
      } as unknown as ConstructorParameters<typeof AmbientWorldLoop>[0]['engine'];

      const loop = new AmbientWorldLoop({
        engine: fakeEngine,
        state,
        data: ORIGIN_DATA,
        isDevMode: false,
        hasOpenModal: () => false
      });

      expect(loop.isRunning()).toBe(false);
      loop.start();
      expect(loop.isRunning()).toBe(true);
      expect(timers.length).toBe(4);

      // Idempotent second start does not spawn duplicate intervals
      loop.start();
      expect(timers.length).toBe(4);

      loop.dispose();
      expect(loop.isRunning()).toBe(false);
      expect(cleared.sort()).toEqual(timers.sort());
    } finally {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  });

  it('SaveLoadController builds accurate chapter/scene/RNG snapshots', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 77);
    const rng = createRng(77);
    rng.next();
    const expectedRngState = rng.getState();

    const ctrl = new SaveLoadController({
      engine: { activeCustomSceneId: 'wilczy_brod' } as never,
      prologue: { state, rng, phase: 'brzezina_gnieworad' } as never,
      modalUi: { showToast: vi.fn(), resetShopStock: vi.fn(), showSaveKeyModal: vi.fn() } as never,
      loadingCurtain: {} as never,
      chapterPreloader: { scheduleNextAfter: vi.fn() } as never,
      directorCache: {},
      isDevMode: false,
      getActiveChapter: () => 'chapter1',
      setActiveChapter: vi.fn(),
      ensureChapterDirector: vi.fn(),
      refreshUi: vi.fn(),
      refreshActiveChapterUi: vi.fn()
    });

    const snap = ctrl.buildCurrentSaveSnapshot();
    expect(snap.chapter).toBe('chapter1');
    expect(snap.sceneId).toBe('wilczy_brod');
    expect(snap.prologueStep).toBeUndefined();
    expect(snap.state.rngState).toBe(expectedRngState);
  });

  it('DevShowcaseController lists 3D Showcase + all locations and provisions test character idempotently', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 99);
    const ctrl = new DevShowcaseController({
      engine: {} as never,
      sceneView: {} as never,
      modalUi: {} as never,
      state,
      data: ORIGIN_DATA,
      hudRoot: {} as never,
      inspectorRoot: {} as never,
      isDevMode: true,
      isShowcase3DMode: false,
      ensureChapterDirector: vi.fn(),
      setActiveChapter: vi.fn(),
      setDevTeleportInFlight: vi.fn(),
      onRefreshUi: vi.fn()
    });

    expect(ctrl.devLocations[0].id).toBe(MODEL_SHOWCASE_SCENE_ID);
    expect(ctrl.devLocations.length).toBeGreaterThan(5);
    expect(state.character).toBeNull();

    ctrl.ensureDevTestCharacter();
    expect(state.character?.name).toBe('Mściwój');
    const moneyAfterFirst = state.character!.money;

    // Second call is a no-op
    ctrl.ensureDevTestCharacter();
    expect(state.character!.money).toBe(moneyAfterFirst);
  });
});
