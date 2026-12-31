import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { isIronWillIntact } from '../rules/difficulty';
import type { ChapterPreloader } from '../scenes/chapterPreloader';
import { getChapterDescriptor, type IChapterDirector } from '../scenes/chapterRegistry';
import type { PrologueDirector, ProloguePhase } from '../scenes/PrologueDirector';
import {
  exportSaveKey,
  hasOstrzeSave,
  hasOstrzeSaveForKey,
  importSaveKey,
  loadOstrzeGame,
  OSTRZE_DEV_SAVE_KEY,
  saveOstrzeGame,
  type ChapterId,
  type OstrzeSavePayload
} from '../state/saveManager';
import type { LoadingCurtainView } from '../ui/loadingCurtainView';
import type { OstrzeModalUi } from '../ui/OstrzeModalUi';

export interface SaveLoadControllerDeps {
  engine: OstrzeEngineState;
  prologue: PrologueDirector;
  modalUi: OstrzeModalUi;
  loadingCurtain: LoadingCurtainView;
  chapterPreloader: ChapterPreloader;
  directorCache: Partial<Record<ChapterId, IChapterDirector>>;
  isDevMode: boolean;
  getActiveChapter: () => ChapterId;
  setActiveChapter: (chapter: ChapterId) => void;
  ensureChapterDirector: (chapterId: ChapterId) => Promise<IChapterDirector>;
  refreshUi: () => void;
  refreshActiveChapterUi: () => void;
  onResetSessionCaches?: () => void;
}

/**
 * Encapsulates save/load snapshots, save-key import/export, and atomic chapter restoration.
 */
export class SaveLoadController {
  private readonly deps: SaveLoadControllerDeps;
  private readonly activeSaveKey: string | undefined;
  private isApplyingLoad = false;

  constructor(deps: SaveLoadControllerDeps) {
    this.deps = deps;
    this.activeSaveKey = deps.isDevMode ? OSTRZE_DEV_SAVE_KEY : undefined;
  }

  public hasAvailableSave(): boolean {
    return hasOstrzeSave() || (this.deps.isDevMode && hasOstrzeSaveForKey(OSTRZE_DEV_SAVE_KEY));
  }

  public buildCurrentSaveSnapshot() {
    const { prologue, engine, getActiveChapter } = this.deps;
    const activeChapter = getActiveChapter();
    prologue.state.rngState = prologue.rng.getState();
    const fallbackScene = getChapterDescriptor(activeChapter).defaultSceneId;
    return {
      chapter: activeChapter,
      sceneId: engine.activeCustomSceneId ?? fallbackScene,
      prologueStep: activeChapter === 'prologue' ? prologue.phase : undefined,
      state: prologue.state
    };
  }

  public performSave(silent = false): void {
    const { engine, prologue, modalUi } = this.deps;
    if (engine.combatState?.active) {
      if (!silent) {
        modalUi.showToast('Nie można zapisać gry w trakcie walki.', 'info');
      }
      return;
    }
    if (modalUi.hasBlockingModalForSave?.()) {
      if (!silent) {
        modalUi.showToast('Dokończ najpierw bieżącą rozmowę lub wydarzenie, aby zapisać grę.', 'info');
      }
      return;
    }
    if (!prologue.state.character || prologue.state.character.hp <= 0) {
      if (!silent) {
        modalUi.showToast('Nie można zapisać gry, gdy bohater jest nieprzytomny.', 'info');
      }
      return;
    }
    const ok = saveOstrzeGame(this.buildCurrentSaveSnapshot(), this.activeSaveKey);
    if (!silent) {
      modalUi.showToast(
        ok ? 'Gra zapisana.' : 'Nie udało się zapisać gry.',
        ok ? 'success' : 'info'
      );
    }
    this.deps.refreshActiveChapterUi();
  }

  public async applyLoadedPayload(loaded: OstrzeSavePayload): Promise<boolean> {
    if (this.isApplyingLoad) {
      return false;
    }
    this.isApplyingLoad = true;
    const {
      loadingCurtain,
      ensureChapterDirector,
      prologue,
      modalUi,
      directorCache,
      setActiveChapter,
      refreshUi,
      isDevMode,
      chapterPreloader
    } = this.deps;

    try {
      return await loadingCurtain.runWithTransition(
        {
          title: getChapterDescriptor(loaded.chapter).devLabel,
          subtitle: 'Wczytywanie zapisu kroniki…',
          progress: 34,
          mode: 'chapter'
        },
        async (updateProgress) => {
          // Load lazy chapter module BEFORE mutating live game state so failures stay atomic.
          const targetDirector = await ensureChapterDirector(loaded.chapter);
          updateProgress(80, 'Odtwarzanie stanu świata…');
          const clonedState = JSON.parse(JSON.stringify(loaded.state)) as typeof prologue.state;
          const liveStateRecord = prologue.state as unknown as Record<string, unknown>;
          const clonedRecord = clonedState as unknown as Record<string, unknown>;
          for (const key of Object.keys(liveStateRecord)) {
            if (!(key in clonedRecord)) {
              delete liveStateRecord[key];
            }
          }
          Object.assign(prologue.state, clonedState);
          prologue.rng.setState(clonedState.rngState);
          modalUi.closeAll?.();
          this.deps.engine.resetSessionLogs?.();
          this.deps.onResetSessionCaches?.();
          if (typeof this.deps.engine.resetRuntimeForStateLoad === 'function') {
            this.deps.engine.resetRuntimeForStateLoad();
          } else {
            this.deps.engine.isStealthActive = false;
            this.deps.engine.isSequentialEnemyTurnActive = false;
            this.deps.engine.isEnemyTurnFastForwardHeld = false;
            if (this.deps.engine.combatState) {
              this.deps.engine.combatState.active = false;
            }
          }
          // Preserve loaded state.world.shopBoughtCounts (do NOT wipe via modalUi.resetShopStock()).
          for (const dir of Object.values(directorCache)) {
            dir?.resetRuntimeState?.();
          }
          setActiveChapter(loaded.chapter);
          if (loaded.chapter === 'prologue') {
            prologue.restoreFromSave(
              (loaded.prologueStep as ProloguePhase) ?? 'brzezina_gnieworad',
              loaded.sceneId
            );
          } else {
            targetDirector.restoreFromSave(loaded.sceneId);
            refreshUi();
          }
          if (!isDevMode) chapterPreloader.scheduleNextAfter(loaded.chapter);
          return true;
        }
      );
    } catch (error) {
      console.error('Failed to restore loaded save payload:', error);
      modalUi.showToast('Nie udało się wczytać zapisu gry.', 'info');
      return false;
    } finally {
      this.isApplyingLoad = false;
    }
  }

  /**
   * Immediately patches the persisted save in localStorage with `iron_will_broken = true`
   * when the player falls in combat, preventing F5 reload from restoring an intact Iron Will seal
   * without overwriting the saved HP/position with a dead character on the arena.
   */
  public persistIronWillBrokenInStorage(): boolean {
    const loaded = loadOstrzeGame(this.activeSaveKey);
    if (!loaded || !loaded.state?.flags) return false;
    loaded.state.flags.iron_will_broken = true;
    return saveOstrzeGame(
      {
        chapter: loaded.chapter,
        sceneId: loaded.sceneId,
        prologueStep: loaded.prologueStep,
        state: loaded.state
      },
      this.activeSaveKey
    );
  }

  public performLoad(): void {
    if (!this.deps.isDevMode && isIronWillIntact(this.deps.prologue.state)) {
      this.deps.modalUi.showToast('Żelazna Wola: ręczne wczytywanie zapisu jest zablokowane.', 'info');
      return;
    }
    const loaded = this.deps.isDevMode
      ? loadOstrzeGame(OSTRZE_DEV_SAVE_KEY) ?? loadOstrzeGame()
      : loadOstrzeGame();
    if (!loaded) {
      this.deps.modalUi.showToast('Brak prawidłowego zapisu gry.', 'info');
      return;
    }
    void this.applyLoadedPayload(loaded).then((ok) => {
      if (ok) {
        this.deps.modalUi.showToast('Wczytano zapis gry.', 'success');
      }
    });
  }

  public openSaveKeyModal(onClosed?: () => void): void {
    const ch = this.deps.prologue.state.character;
    const canExportSnapshot =
      Boolean(ch) &&
      (ch?.hp ?? 0) > 0 &&
      !this.deps.engine.combatState?.active &&
      !this.deps.modalUi.hasBlockingModalForSave?.();
    const currentKey = canExportSnapshot
      ? exportSaveKey(this.buildCurrentSaveSnapshot())
      : '';
    this.deps.modalUi.showSaveKeyModal(
      currentKey,
      (rawKey) => {
        if (!this.deps.isDevMode && isIronWillIntact(this.deps.prologue.state)) {
          const msg = 'Żelazna Wola: import klucza zapisu jest zablokowany w Trybie Honorowym.';
          this.deps.modalUi.showToast(msg, 'info');
          return msg;
        }
        const parsed = importSaveKey(rawKey);
        if (!parsed) return false;
        return this.applyLoadedPayload(parsed).then((ok) => {
          if (ok) {
            saveOstrzeGame(
              {
                chapter: parsed.chapter,
                sceneId: parsed.sceneId,
                prologueStep: parsed.prologueStep,
                state: parsed.state
              },
              this.activeSaveKey
            );
            this.deps.modalUi.showToast('Wczytano grę z klucza rozgrywki.', 'success');
            return true;
          }
          return 'Nie udało się wczytać rozdziału z klucza rozgrywki.';
        });
      },
      onClosed
    );
  }
}
