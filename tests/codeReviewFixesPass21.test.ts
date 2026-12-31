import { describe, expect, it, vi } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { SaveLoadController } from '../src/game/app/SaveLoadController';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { Chapter4aDirector } from '../src/game/scenes/Chapter4aDirector';
import { PrologueDirector } from '../src/game/scenes/PrologueDirector';
import { normalizeSavePayload } from '../src/game/state/saveManager';

function makeHero(seed = 2121) {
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

describe('Code Review Pass 21 — Act IVa quest/dialogue fixes & runtime/save hardening', () => {
  it('keeps gniewosz dialogue open for jar_bez_wyjscia turn-in until jar_rozstrzygniety is set', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2101);
    const openedDialogues: string[] = [];
    const fakeUi = {
      setHubPanel: vi.fn(),
      showToast: vi.fn(),
      showNarrative: vi.fn(),
      showDialogue: vi.fn((session: { dialogueId: string }, opts?: { onClosed?: () => void }) => {
        openedDialogues.push(session.dialogueId);
        opts?.onClosed?.();
      })
    };

    const ch4a = new Chapter4aDirector({
      engine,
      state,
      rng: createRng(11),
      ui: fakeUi as never,
      data: ORIGIN_DATA
    });
    ch4a.enterLocation('jar_dezerterow', true);

    // 1st click: accept quest / talk to Gniewosz
    expect(engine.onNpcInteract?.('npc_gniewosz_jar')).toBe(true);
    // 2nd click (returning with pardon letter): must STILL open 'gniewosz', not 'gniewosz_po'
    expect(engine.onNpcInteract?.('npc_gniewosz_jar')).toBe(true);
    expect(openedDialogues).toEqual(['gniewosz', 'gniewosz']);

    // Once resolved, switches to 'gniewosz_po'
    state.flags.jar_rozstrzygniety = true;
    expect(engine.onNpcInteract?.('npc_gniewosz_jar')).toBe(true);
    expect(openedDialogues).toEqual(['gniewosz', 'gniewosz', 'gniewosz_po']);
  });

  it('triggers woz_szulera_po once after woz_szulera_walka without duplicating mieszek_zoldu', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2102);
    const openedDialogues: string[] = [];
    const fakeUi = {
      setHubPanel: vi.fn(),
      showToast: vi.fn(),
      showNarrative: vi.fn(),
      showDialogue: vi.fn((session: { dialogueId: string }, opts?: { onClosed?: () => void }) => {
        openedDialogues.push(session.dialogueId);
        if (session.dialogueId === 'woz_szulera') {
          state.flags.woz_szulera_walka = true;
        }
        opts?.onClosed?.();
      })
    };

    const ch4a = new Chapter4aDirector({
      engine,
      state,
      rng: createRng(12),
      ui: fakeUi as never,
      data: ORIGIN_DATA
    });
    ch4a.enterLocation('pole_bitwy', true);

    expect(engine.onNpcInteract?.('npc_szuler_woz')).toBe(true);
    expect(openedDialogues).toEqual(['woz_szulera', 'woz_szulera_po']);
    expect(state.flags.zold_odzyskany).toBe(true);
    expect(state.flags.woz_szulera_walka).toBeUndefined();
    const qtyAfterFirst = state.inventory.items.find((i) => i.id === 'mieszek_zoldu')?.qty ?? 0;
    expect(qtyAfterFirst).toBe(1);

    // Subsequent clicks must NOT re-grant mieszek_zoldu
    expect(engine.onNpcInteract?.('npc_szuler_woz')).toBe(true);
    expect(openedDialogues).toEqual(['woz_szulera', 'woz_szulera_po']);
    const qtyAfterSecond = state.inventory.items.find((i) => i.id === 'mieszek_zoldu')?.qty ?? 0;
    expect(qtyAfterSecond).toBe(1);
  });

  it('triggers setnik_hauk_po when a spy outcome flag is set during setnik_hauk before combat', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2103);
    const openedDialogues: string[] = [];
    const fakeUi = {
      setHubPanel: vi.fn(),
      showToast: vi.fn(),
      showNarrative: vi.fn(),
      showDialogue: vi.fn((session: { dialogueId: string }, opts?: { onClosed?: () => void }) => {
        openedDialogues.push(session.dialogueId);
        if (session.dialogueId === 'setnik_hauk') {
          state.flags.wojna_wywiad_prawda = true;
        }
        opts?.onClosed?.();
      })
    };

    const ch4a = new Chapter4aDirector({
      engine,
      state,
      rng: createRng(13),
      ui: fakeUi as never,
      data: ORIGIN_DATA
    });
    ch4a.enterLocation('oboz_jarnowian_przedni', true);

    expect(engine.onNpcInteract?.('boss_setnik_hauk')).toBe(true);
    expect(openedDialogues).toEqual(['setnik_hauk', 'setnik_hauk_po']);
    expect(ch4a.activeCombatStage).toBe('oboz_jarnowian_boss');
  });

  it('activates watek_front on entering Act IVa and completes it on Setnik Hauk defeat', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2104);
    const ch4a = new Chapter4aDirector({
      engine,
      state,
      rng: createRng(14),
      data: ORIGIN_DATA
    });

    ch4a.enterObozWronia(false);
    expect(state.quests.watek_front).toBe('active');

    ch4a.enterLocation('oboz_jarnowian_przedni', true);
    ch4a.activeCombatStage = 'oboz_jarnowian_boss';
    ch4a.handleCombatEnded('victory');
    expect(state.quests.watek_front).toBe('completed');
  });

  it('resets wasCombatActive & stealth via resetRuntimeForStateLoad so update() does not emit spurious victory', () => {
    const engine = new OstrzeEngineState();
    const combatEndedSpy = vi.fn();
    engine.onCombatEnded = combatEndedSpy;

    engine.isStealthActive = true;
    engine.combatState.active = true;
    engine.update(0.016); // latches wasCombatActive = true

    engine.resetRuntimeForStateLoad();
    expect(engine.isStealthActive).toBe(false);
    expect(engine.combatState.active).toBe(false);

    engine.update(0.016);
    expect(combatEndedSpy).not.toHaveBeenCalled();
  });

  it('prevents concurrent re-entrant applyLoadedPayload calls in SaveLoadController', async () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2105);
    const prologue = new PrologueDirector({ engine, data: ORIGIN_DATA, seed: 15 });
    Object.assign(prologue.state, state);
    let resolveChapter!: (dir: unknown) => void;
    const ensureChapterDirector = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveChapter = resolve;
        })
    );
    const controller = new SaveLoadController({
      engine,
      prologue,
      modalUi: { closeAll: vi.fn(), showToast: vi.fn() } as never,
      loadingCurtain: {
        runWithTransition: async (_opts: unknown, task: (p: (v: number, s?: string) => void) => Promise<boolean>) =>
          task(() => {})
      } as never,
      chapterPreloader: { scheduleNextAfter: vi.fn() } as never,
      directorCache: {},
      isDevMode: false,
      getActiveChapter: () => 'prologue',
      setActiveChapter: vi.fn(),
      ensureChapterDirector: ensureChapterDirector as never,
      refreshUi: vi.fn(),
      refreshActiveChapterUi: vi.fn()
    });

    const payload = {
      version: 1 as const,
      savedAt: new Date().toISOString(),
      chapter: 'prologue' as const,
      sceneId: 'brzezina_dziedziniec',
      prologueStep: 'brzezina_gnieworad',
      state
    };

    const first = controller.applyLoadedPayload(payload);
    const second = await controller.applyLoadedPayload(payload);
    expect(second).toBe(false);
    expect(ensureChapterDirector).toHaveBeenCalledTimes(1);

    resolveChapter(prologue);
    expect(await first).toBe(true);
  });

  it('falls back to brzezina_dziedziniec in PrologueDirector.restoreFromSave for invalid sceneId', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2106);
    const prologue = new PrologueDirector({ engine, data: ORIGIN_DATA, seed: 16 });
    Object.assign(prologue.state, state);

    prologue.restoreFromSave('brzezina_gnieworad', 'nieistniejaca_scena_xyz');
    expect(engine.activeCustomSceneId).toBe('brzezina_dziedziniec');
  });

  it('sanitizes malformed world.shopSoldStock and world.pendingPhenomenon in normalizeSavePayload', () => {
    const state = makeHero(2107);
    const raw = {
      version: 1,
      savedAt: new Date().toISOString(),
      chapter: 'chapter1',
      sceneId: 'wilczy_brod',
      state: {
        ...state,
        world: {
          ...state.world,
          shopSoldStock: {
            kram_brodu: { chleb: 2.9, badQty: -3, nanQty: Number.NaN },
            brokenShop: 'not-an-object'
          },
          pendingPhenomenon: { id: 'burza_gwiazd', hoursLeft: Number.NaN }
        }
      }
    };

    const normalized = normalizeSavePayload(raw);
    expect(normalized).not.toBeNull();
    expect(normalized!.state.world.shopSoldStock).toEqual({ kram_brodu: { chleb: 2 } });
    expect(normalized!.state.world.pendingPhenomenon).toBeNull();
  });
});
