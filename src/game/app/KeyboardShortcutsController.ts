import type { IsoSceneView } from '@ulf/renderer/isoSceneView';
import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import { isTimedStrikeEnabled } from '../rules/combatMomentum';
import type { OstrzeGameState } from '../data/originTypes';
import { MODEL_SHOWCASE_SCENE_ID } from '../maps/modelShowcaseMap';
import type { ShowcaseHeroModelKey } from './DevShowcaseController';
import type { CombatFeelOverlay } from '../ui/combatFeelOverlay';
import type { CombatTargetOverlay } from '../ui/combatTargetOverlay';
import type { OstrzeModalUi } from '../ui/OstrzeModalUi';

export interface KeyboardShortcutsControllerDeps {
  engine: OstrzeEngineState;
  sceneView: IsoSceneView;
  modalUi: OstrzeModalUi;
  combatFeelOverlay: CombatFeelOverlay;
  combatTargetOverlay: CombatTargetOverlay;
  state: OstrzeGameState;
  hudRoot: HTMLElement;
  isDevMode: boolean;
  isShowcase3DMode: boolean;
  isDrawerOpen?: () => boolean;
  onRefreshUi: () => void;
  onOpenCharacterSheet: (tab: 'stats' | 'gear' | 'bestiary' | 'journal') => void;
  onOpenWorldMap: () => void;
  onSetShowcaseHeroModel: (model: ShowcaseHeroModelKey) => void;
}

/**
 * Centralizes global keyboard hotkeys, Timed Strike ([2] / [R]) capture hooks,
 * and Space / RMB enemy-turn fast-forward hold controls with clean AbortController teardown.
 */
export class KeyboardShortcutsController {
  private readonly deps: KeyboardShortcutsControllerDeps;
  private readonly abortController = new AbortController();
  private disposed = false;

  constructor(deps: KeyboardShortcutsControllerDeps) {
    this.deps = deps;
    this.bindListeners();
  }

  public launchTimedPowerStrike(): boolean {
    const { engine, modalUi, combatFeelOverlay, onRefreshUi } = this.deps;
    if (
      !engine.combatState.active ||
      modalUi.hasOpenModal() ||
      combatFeelOverlay.isTimedStrikeActive() ||
      engine.isSequentialEnemyTurnActive ||
      engine.isCombatAnimationLocked() ||
      engine.combatState.activeTurnActorId !== engine.player.id
    ) {
      return false;
    }
    const livingEnemies = engine.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
    const targetId = engine.combatState.selectedTargetId ?? livingEnemies[0]?.id ?? null;
    const target = livingEnemies.find((e) => e.id === targetId) ?? null;
    if (!target || !engine.player.combat) return false;
    const snap = engine.getActorCombatant(engine.player);
    const powerApCost = snap.derived.weaponProfile.baseApCost + 1;
    const dist = Math.hypot(target.tileX - engine.player.tileX, target.tileY - engine.player.tileY);
    if (engine.player.combat.ap < powerApCost || dist > snap.derived.weaponProfile.maxRange + 0.45) {
      return false;
    }
    engine.combatState.selectedTargetId = target.id;
    engine.combatState.selectedAttackMode = 'power';
    const executePower = (grade: 'none' | 'miss' | 'good' | 'perfect'): void => {
      if (!engine.combatState.active) {
        engine.setPendingTimedStrikeGrade('none');
        return;
      }
      engine.setPendingTimedStrikeGrade(grade);
      engine.combatState.selectedAttackMode = 'power';
      try {
        engine.commandAttackEnemy(target.id);
      } finally {
        engine.setPendingTimedStrikeGrade('none');
      }
      onRefreshUi();
    };
    if (!isTimedStrikeEnabled(engine.getActiveOstrzeState())) {
      executePower('none');
      return true;
    }
    return combatFeelOverlay.startTimedStrike('Silny Cios', executePower);
  }

  public launchTimedManeuver(targetId?: string): void {
    const { engine, modalUi, combatFeelOverlay, onRefreshUi } = this.deps;
    if (
      !engine.combatState.active ||
      modalUi.hasOpenModal() ||
      combatFeelOverlay.isTimedStrikeActive() ||
      engine.isSequentialEnemyTurnActive ||
      engine.isCombatAnimationLocked() ||
      engine.combatState.activeTurnActorId !== engine.player.id
    ) {
      return;
    }
    const st = engine.getWeaponManeuverState(targetId);
    if (!st.canUse) {
      modalUi.showToast(st.reason ?? 'Manewr niedostępny', 'info');
      return;
    }
    const executeManeuver = (grade: 'none' | 'miss' | 'good' | 'perfect'): void => {
      if (!engine.combatState.active) {
        engine.setPendingTimedStrikeGrade('none');
        return;
      }
      engine.setPendingTimedStrikeGrade(grade);
      let res: { ok: boolean; message: string };
      try {
        res = engine.performPlayerWeaponManeuver(targetId);
      } finally {
        engine.setPendingTimedStrikeGrade('none');
      }
      if (res.ok) {
        ostrzeAudio.playManeuverSfx();
        onRefreshUi();
      } else {
        modalUi.showToast(res.message, 'info');
      }
    };
    if (!isTimedStrikeEnabled(engine.getActiveOstrzeState())) {
      executeManeuver('none');
      return;
    }
    combatFeelOverlay.startTimedStrike(st.maneuver.name, executeManeuver);
  }

  private bindListeners(): void {
    const {
      engine,
      sceneView,
      modalUi,
      combatFeelOverlay,
      combatTargetOverlay,
      state,
      hudRoot,
      isDevMode,
      isShowcase3DMode,
      onRefreshUi,
      onOpenCharacterSheet,
      onOpenWorldMap,
      onSetShowcaseHeroModel
    } = this.deps;
    const { signal } = this.abortController;

    // Enemy-turn fast-forward hold (Space / RMB)
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code === 'Space' && !e.repeat && engine.combatState.active) {
          const tag = (e.target as HTMLElement | null)?.tagName;
          if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
          if (
            engine.isSequentialEnemyTurnActive &&
            !modalUi.hasOpenModal() &&
            !combatFeelOverlay.isTimedStrikeActive()
          ) {
            e.preventDefault();
            engine.isEnemyTurnFastForwardHeld = true;
            combatFeelOverlay.setFastForwardHint(engine.getAliveHostileCount() >= 3, true);
          }
        }
      },
      { signal }
    );

    window.addEventListener(
      'keyup',
      (e) => {
        if (e.code === 'Space' && engine.isEnemyTurnFastForwardHeld) {
          engine.isEnemyTurnFastForwardHeld = false;
          combatFeelOverlay.setFastForwardHint(
            engine.combatState.active &&
              engine.isSequentialEnemyTurnActive &&
              engine.getAliveHostileCount() >= 3,
            false
          );
        }
      },
      { signal }
    );

    window.addEventListener(
      'pointerdown',
      (e) => {
        if (
          e.button === 2 &&
          engine.combatState.active &&
          engine.isSequentialEnemyTurnActive &&
          !modalUi.hasOpenModal() &&
          !combatFeelOverlay.isTimedStrikeActive()
        ) {
          engine.isEnemyTurnFastForwardHeld = true;
          combatFeelOverlay.setFastForwardHint(engine.getAliveHostileCount() >= 3, true);
        }
      },
      { signal }
    );

    window.addEventListener(
      'pointerup',
      (e) => {
        if (e.button === 2 && engine.isEnemyTurnFastForwardHeld) {
          engine.isEnemyTurnFastForwardHeld = false;
          combatFeelOverlay.setFastForwardHint(
            engine.combatState.active &&
              engine.isSequentialEnemyTurnActive &&
              engine.getAliveHostileCount() >= 3,
            false
          );
        }
      },
      { signal }
    );

    window.addEventListener(
      'blur',
      () => {
        if (engine.isEnemyTurnFastForwardHeld) {
          engine.isEnemyTurnFastForwardHeld = false;
          combatFeelOverlay.setFastForwardHint(false, false);
        }
      },
      { signal }
    );

    // Capture-phase hook for [2] Silny Cios & HUD power-strike button -> Timed Strike bar
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        if (combatFeelOverlay.isTimedStrikeActive()) return;
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.key === '2' && engine.combatState.active && !modalUi.hasOpenModal()) {
          if (this.launchTimedPowerStrike()) {
            e.preventDefault();
            e.stopImmediatePropagation();
          }
        }
      },
      { capture: true, signal }
    );

    hudRoot.addEventListener(
      'click',
      (e) => {
        const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>(
          '.quick-strike-card.strike-power'
        );
        if (!btn || btn.classList.contains('disabled')) return;
        if (this.launchTimedPowerStrike()) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      { capture: true, signal }
    );

    // Standard global game hotkeys
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (this.deps.isDrawerOpen?.()) return;
        const key = e.key.toLowerCase();

        if (engine.activeCustomSceneId === MODEL_SHOWCASE_SCENE_ID && !modalUi.hasOpenModal()) {
          if (key === '1') {
            e.preventDefault();
            onSetShowcaseHeroModel('sword');
            return;
          }
          if (key === '2') {
            e.preventDefault();
            onSetShowcaseHeroModel('spear');
            return;
          }
          if (isShowcase3DMode) {
            return;
          }
        }

        if (combatFeelOverlay.isTimedStrikeActive()) return;

        if (e.key === 'F1' || e.key === '?') {
          e.preventDefault();
          if (modalUi.isHelpModalOpen()) {
            modalUi.closeHelpModal();
          } else if (!modalUi.hasOpenModal()) {
            modalUi.showHelpModal('controls', () => onRefreshUi());
          }
          onRefreshUi();
          return;
        }

        if (e.key === 'Tab' && engine.combatState.active && !modalUi.hasOpenModal()) {
          e.preventDefault();
          combatTargetOverlay.cycleTarget();
          onRefreshUi();
          return;
        }

        if (key === 'r' && engine.combatState.active && !modalUi.hasOpenModal()) {
          e.preventDefault();
          this.launchTimedManeuver();
          return;
        }

        if ((key === '8' || key === '9') && engine.combatState.active && !modalUi.hasOpenModal()) {
          const idx = key === '8' ? 0 : 1;
          const targetId = engine.combatState.selectedTargetId;
          const artifactStates = engine.getArtifactAbilitiesState(targetId);
          const chosen = artifactStates[idx];
          if (chosen) {
            e.preventDefault();
            if (!chosen.canUse) {
              modalUi.showToast(chosen.reason ?? 'Moc artefaktu niedostępna.', 'info');
              return;
            }
            const res = engine.performPlayerArtifactAbility(chosen.ability.id, targetId);
            if (res.ok) {
              ostrzeAudio.playManeuverSfx();
              onRefreshUi();
            } else {
              modalUi.showToast(res.message, 'info');
            }
            return;
          }
        }

        if (key === 'a') {
          if (e.repeat) return;
          if (engine.combatState.active || modalUi.hasOpenModal()) return;
          const hasLivingHostile = engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive);
          if (!hasLivingHostile) return;
          e.preventDefault();
          sceneView.explorationAttackMode = !sceneView.explorationAttackMode;
          onRefreshUi();
          return;
        }

        const charSheetHotkeyTabs: Record<string, 'stats' | 'gear' | 'bestiary' | 'journal'> = {
          k: 'stats',
          i: 'gear',
          b: 'bestiary',
          j: 'journal'
        };
        if (key in charSheetHotkeyTabs) {
          if (!state.character || (modalUi.hasOpenModal() && !modalUi.isCharacterSheetOpen())) {
            return;
          }
          e.preventDefault();
          onOpenCharacterSheet(charSheetHotkeyTabs[key]);
          return;
        }

        if (key === 'm') {
          if (modalUi.isTravelModalOpen()) {
            e.preventDefault();
            modalUi.closeTravelModal();
            onRefreshUi();
            return;
          }
          if (engine.combatState.active || modalUi.hasOpenModal()) return;
          if (!state.character && !isDevMode) return;
          e.preventDefault();
          onOpenWorldMap();
        }
      },
      { signal }
    );
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.deps.engine.isEnemyTurnFastForwardHeld = false;
    this.abortController.abort();
  }
}
