import { describe, expect, it, vi } from 'vitest';
import { SaveLoadController } from '../src/game/app/SaveLoadController';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import {
  clearOstrzeSave,
  getBackupSaveKey,
  hasOstrzeSaveForKey,
  loadOstrzeGame,
  normalizeSavePayload,
  saveOstrzeGame
} from '../src/game/state/saveManager';

function installMockLocalStorage(): { store: Map<string, string>; restore: () => void } {
  const store = new Map<string, string>();
  const prevWin = (globalThis as { window?: unknown }).window;
  (globalThis as { window: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => store.clear()
    },
    addEventListener: () => {}
  };
  return {
    store,
    restore: () => {
      (globalThis as { window?: unknown }).window = prevWin;
    }
  };
}

function makeTestState(name = 'Mściwój') {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
  createCharacter(
    state,
    {
      name,
      classId: 'miecz',
      attributes: { sila: 7, zrecznosc: 7, krzepa: 6, bystrosc: 6, rozum: 5, oglada: 5, fart: 5 },
      tagged: ['sieczna', 'skradanie', 'wymowa']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Save/Load Stability, Rolling Backup & Defensive Normalization Audit', () => {
  it('writes a rolling backup slot and auto-recovers if the primary save slot becomes corrupted', () => {
    const mock = installMockLocalStorage();
    const key = 'ostrze_test_rolling_slot';
    try {
      const s1 = makeTestState('Pierwszy');
      const s2 = makeTestState('Drugi');

      expect(
        saveOstrzeGame({ chapter: 'chapter1', sceneId: 'wilczy_brod', state: s1 }, key)
      ).toBe(true);
      expect(
        saveOstrzeGame({ chapter: 'chapter2', sceneId: 'gluszec', state: s2 }, key)
      ).toBe(true);

      // Backup now holds s1, primary holds s2
      expect(mock.store.has(getBackupSaveKey(key))).toBe(true);
      expect(loadOstrzeGame(key)?.state.character?.name).toBe('Drugi');

      // Corrupt primary slot
      mock.store.set(key, '{corrupted json');
      expect(hasOstrzeSaveForKey(key)).toBe(true);

      // Auto-recovery seamlessly loads s1 from rolling backup
      const recovered = loadOstrzeGame(key);
      expect(recovered).not.toBeNull();
      expect(recovered?.state.character?.name).toBe('Pierwszy');
      expect(recovered?.sceneId).toBe('wilczy_brod');

      clearOstrzeSave(key);
      expect(hasOstrzeSaveForKey(key)).toBe(false);
      expect(mock.store.has(getBackupSaveKey(key))).toBe(false);
    } finally {
      mock.restore();
    }
  });

  it('normalizes legacy/edge-case saves (upgrades clamped 1..3, alert clamped 0..3, hp >= 1)', () => {
    const st = makeTestState('Weteran');
    st.character!.hp = 0;
    st.vars.ulfgrod_patrol_alert = 9;
    st.inventory.gearUpgrades = {
      miecz_stalowy: 5,
      zbroja_skorzana: 0,
      topor_zboja: -2,
      wlocznia_jesionowa: 2.7
    } as Record<string, number>;

    const normalized = normalizeSavePayload({
      version: 1,
      savedAt: '2026-12-14T00:00:00.000Z',
      chapter: 'chapter4b',
      sceneId: 'ulfgrod',
      state: st
    });

    expect(normalized).not.toBeNull();
    expect(normalized?.state.character?.hp).toBe(1);
    expect(normalized?.state.vars.ulfgrod_patrol_alert).toBe(3);
    expect(normalized?.state.inventory.gearUpgrades).toEqual({
      miecz_stalowy: 3,
      wlocznia_jesionowa: 2
    });
  });

  it('blocks saving during active combat or when hero HP <= 0, and resets stealth/combat on load', async () => {
    const mock = installMockLocalStorage();
    try {
      const state = makeTestState('Strażnik');
      const showToast = vi.fn();
      const engine = {
        activeCustomSceneId: 'ulfgrod',
        isStealthActive: true,
        combatState: { active: true }
      };
      const targetDirector = {
        restoreFromSave: vi.fn(),
        resetRuntimeState: vi.fn()
      };
      const ctrl = new SaveLoadController({
        engine: engine as unknown as ConstructorParameters<typeof SaveLoadController>[0]['engine'],
        prologue: {
          state,
          rng: createRng(123),
          phase: 'done',
          restoreFromSave: vi.fn()
        } as unknown as ConstructorParameters<typeof SaveLoadController>[0]['prologue'],
        modalUi: {
          showToast,
          resetShopStock: vi.fn()
        } as unknown as ConstructorParameters<typeof SaveLoadController>[0]['modalUi'],
        loadingCurtain: {
          runWithTransition: async (_cfg: unknown, fn: (p: (n: number, s: string) => void) => Promise<boolean>) =>
            fn(() => {})
        } as unknown as ConstructorParameters<typeof SaveLoadController>[0]['loadingCurtain'],
        chapterPreloader: {
          scheduleNextAfter: vi.fn()
        } as unknown as ConstructorParameters<typeof SaveLoadController>[0]['chapterPreloader'],
        directorCache: { chapter4b: targetDirector as never },
        isDevMode: false,
        getActiveChapter: () => 'chapter4b',
        setActiveChapter: vi.fn(),
        ensureChapterDirector: async () => targetDirector as never,
        refreshUi: vi.fn(),
        refreshActiveChapterUi: vi.fn()
      });

      // 1. Blocked during combat
      ctrl.performSave(false);
      expect(showToast).toHaveBeenCalledWith('Nie można zapisać gry w trakcie walki.', 'info');
      expect(hasOstrzeSaveForKey('ostrze_25d_save_v1')).toBe(false);

      // 2. Blocked when HP <= 0
      engine.combatState.active = false;
      state.character!.hp = 0;
      ctrl.performSave(false);
      expect(showToast).toHaveBeenCalledWith(
        'Nie można zapisać gry, gdy bohater jest nieprzytomny.',
        'info'
      );
      expect(hasOstrzeSaveForKey('ostrze_25d_save_v1')).toBe(false);

      // 3. Succeeds when healthy & out of combat
      state.character!.hp = 20;
      ctrl.performSave(false);
      expect(hasOstrzeSaveForKey('ostrze_25d_save_v1')).toBe(true);

      // 4. Loading resets stealth & combat cleanly
      engine.isStealthActive = true;
      engine.combatState.active = true;
      const loaded = loadOstrzeGame()!;
      const ok = await ctrl.applyLoadedPayload(loaded);
      expect(ok).toBe(true);
      expect(engine.isStealthActive).toBe(false);
      expect(engine.combatState.active).toBe(false);
    } finally {
      mock.restore();
    }
  });
});
