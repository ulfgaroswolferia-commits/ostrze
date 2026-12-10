import '@ulf/styles/main.css';
import './game/styles/ostrze.css';
import { CombatAudioEngine } from '@ulf/audio/combatAudio';
import { IsoSceneView, isOutdoorMap, resolveCombatAttackVfxKind } from '@ulf/renderer/isoSceneView';
import { classifyCombatImpact } from '@ulf/renderer/sceneMotion';
import { HudOverlay } from '@ulf/ui/hudOverlay';
import { OstrzeEngineState } from './engine-bridge/OstrzeEngineState';
import {
  createModelShowcase3DScene,
  createShowcaseChoreographyState,
  MODEL_SHOWCASE_SCENE_ID,
  stepModelShowcaseChoreography
} from './game/maps/modelShowcaseMap';
import { ostrzeAudio } from './game/audio/ostrzeAudio';
import { ORIGIN_DATA } from './game/data/originData';
import { tryOpenSecretCache } from './game/data/secretCachesAndRelics';
import { createCharacter, createEmptyOstrzeState, grantXp, xpRequiredForLevel } from './game/rules/character';
import { checkNewAchievementUnlocks } from './game/rules/achievements';
import { tryTriggerAmbientBark } from './game/rules/ambientBarks';
import {
  createHubRoutineState,
  pickHubSpatialAccent,
  tickHubNpcRoutines
} from './game/rules/hubRoutines';
import {
  cycleOstrzeDifficulty,
  getDifficultyProfile,
  getOstrzeDifficulty,
  setOstrzeDifficulty
} from './game/rules/difficulty';
import { forageWorldProp, performCampRecipe } from './game/rules/campCrafting';
import { applyShrineBlessing } from './game/rules/slavicShrines';
import { getStats } from './game/rules/stats';
import { resolveQuickBeltSlots, useCombatBeltItem } from './game/rules/combatConsumables';
import { rollStealthCheck } from './game/rules/stealth';
import { waitUntilHour } from './game/rules/time';
import { getWorldAtmosphere, syncWorldLighting } from './game/rules/worldCycle';
import { OSTRZE_LOCATIONS } from './game/rules/travel';
import {
  getChapterDescriptor,
  resolveChapterFromQuery,
  type IChapterDirector
} from './game/scenes/chapterRegistry';
import { ChapterPreloader } from './game/scenes/chapterPreloader';
import { PrologueDirector, type ProloguePhase } from './game/scenes/PrologueDirector';
import {
  clearOstrzeSave,
  exportSaveKey,
  hasOstrzeSave,
  hasOstrzeSaveForKey,
  importSaveKey,
  loadOstrzeGame,
  saveOstrzeGame,
  OSTRZE_DEV_SAVE_KEY,
  type ChapterId,
  type OstrzeSavePayload
} from './game/state/saveManager';
import { OstrzeModalUi } from './game/ui/OstrzeModalUi';
import { LoadingCurtainView } from './game/ui/loadingCurtainView';
import { hasValidAuthSession, isServerAuthGateRequired } from './game/auth/authService';
import { ChronicleUxController } from './game/ui/chronicleUxController';
import { CombatFeelOverlay } from './game/ui/combatFeelOverlay';
import { CombatTargetOverlay } from './game/ui/combatTargetOverlay';
import { OnboardingController } from './game/ui/onboardingController';
import { PhenomenonOverlay } from './game/ui/phenomenonOverlay';

async function bootstrapOstrze(): Promise<void> {
  window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  const unlockAudioOnce = (): void => {
    ostrzeAudio.unlock();
    window.removeEventListener('pointerdown', unlockAudioOnce);
    window.removeEventListener('keydown', unlockAudioOnce);
  };
  window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
  window.addEventListener('keydown', unlockAudioOnce, { passive: true });

  const viewportContainer = document.getElementById('viewport-container');
  const hudRoot = document.getElementById('hud-root');
  const inspectorRoot = document.getElementById('inspector-root');

  if (!viewportContainer || !hudRoot || !inspectorRoot) {
    throw new Error('Brak kontenerów DOM (#viewport-container, #hud-root, #inspector-root).');
  }

  const params = new URLSearchParams(window.location.search);
  const isShowcase3DMode =
    params.get('showcase3d') === '1' || params.get('scene') === MODEL_SHOWCASE_SCENE_ID;
  const isDevMode = params.get('dev') === '1';
  const isDevTeleportEnabled =
    isDevMode || params.get('devTeleport') === '1' || params.get('teleport') === '1';
  const startChapter = params.get('chapter');
  const startPhenomenon = params.get('phenomenon');
  const initialBootChapter = resolveChapterFromQuery(startChapter);

  const loadingCurtain = new LoadingCurtainView({ isDevFast: isDevMode || isShowcase3DMode });
  const chapterPreloader = new ChapterPreloader();
  let isDevTeleportInFlight = false;
  let lastLoadedSceneId: string | null = null;

  if (!isDevMode && !isShowcase3DMode) {
    const bootDesc = getChapterDescriptor(initialBootChapter);
    loadingCurtain.show({
      title: bootDesc.devLabel,
      subtitle: 'Przygotowanie świata 2.5D…',
      progress: 20,
      mode: 'boot'
    });
  }

  try {
  const engine = new OstrzeEngineState();
  engine.registerCustomScene(createModelShowcase3DScene());

  let hud: HudOverlay | null = null;
  let inspector: { render(): void } | null = null;
  let syncPhenomenonUi: (() => void) | null = null;
  let syncHelpFabAndTips: (() => void) | null = null;
  const chronicleUx = new ChronicleUxController(hudRoot, engine);
  const combatTargetOverlay = new CombatTargetOverlay(engine, ORIGIN_DATA);
  const combatFeelOverlay = new CombatFeelOverlay();
  const phenomenonOverlay = new PhenomenonOverlay();
  const onboarding = new OnboardingController(hudRoot);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Alt') {
      onboarding.completeTip('yard_controls');
    } else if (e.code === 'KeyK') {
      onboarding.completeTip('first_loot');
      onboarding.completeTip('first_levelup');
    } else if (e.code === 'Space' && engine.combatState.active) {
      onboarding.completeTip('first_combat');
      if (engine.isSequentialEnemyTurnActive && !modalUi.hasOpenModal() && !combatFeelOverlay.isTimedStrikeActive()) {
        engine.isEnemyTurnFastForwardHeld = true;
        combatFeelOverlay.setFastForwardHint(engine.getAliveHostileCount() >= 3, true);
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && engine.isEnemyTurnFastForwardHeld) {
      engine.isEnemyTurnFastForwardHeld = false;
      combatFeelOverlay.setFastForwardHint(
        engine.combatState.active &&
          engine.isSequentialEnemyTurnActive &&
          engine.getAliveHostileCount() >= 3,
        false
      );
    }
  });
  window.addEventListener('pointerdown', (e) => {
    if (
      e.button === 2 &&
      engine.combatState.active &&
      engine.isSequentialEnemyTurnActive &&
      !modalUi.hasOpenModal()
    ) {
      engine.isEnemyTurnFastForwardHeld = true;
      combatFeelOverlay.setFastForwardHint(engine.getAliveHostileCount() >= 3, true);
    }
  });
  window.addEventListener('pointerup', (e) => {
    if (e.button === 2 && engine.isEnemyTurnFastForwardHeld) {
      engine.isEnemyTurnFastForwardHeld = false;
      combatFeelOverlay.setFastForwardHint(
        engine.combatState.active &&
          engine.isSequentialEnemyTurnActive &&
          engine.getAliveHostileCount() >= 3,
        false
      );
    }
  });
  window.addEventListener('blur', () => {
    if (engine.isEnemyTurnFastForwardHeld) {
      engine.isEnemyTurnFastForwardHeld = false;
      combatFeelOverlay.setFastForwardHint(false, false);
    }
  });

  const hoverActionPill = document.createElement('div');
  hoverActionPill.className = 'ostrze-hover-pill';
  hoverActionPill.setAttribute('aria-hidden', 'true');
  document.body.appendChild(hoverActionPill);

  const statusVignette = document.createElement('div');
  statusVignette.className = 'ostrze-status-vignette';
  statusVignette.setAttribute('aria-hidden', 'true');

  const syncStatusVignette = (): void => {
    const hideForModal = modalUi.hasOpenModal();
    const pCombat = engine.player.combat;
    const isLowHp = Boolean(
      !hideForModal &&
        pCombat &&
        pCombat.isAlive &&
        pCombat.maxHp > 0 &&
        pCombat.hp / pCombat.maxHp <= 0.3
    );
    const isStealth = Boolean(!hideForModal && engine.isStealthActive);
    viewportContainer.dataset.lowHp = isLowHp ? 'true' : 'false';
    viewportContainer.dataset.stealth = isStealth ? 'true' : 'false';
  };

  const refreshUi = (): void => {
    if (!engine.combatState.active && combatFeelOverlay.isTimedStrikeActive()) {
      combatFeelOverlay.cancelTimedStrike();
    }
    if (!engine.isSequentialEnemyTurnActive && engine.isEnemyTurnFastForwardHeld) {
      engine.isEnemyTurnFastForwardHeld = false;
    }
    const animLocked = engine.combatState.active && engine.isCombatAnimationLocked();
    document.body.classList.toggle('ostrze-combat-anim-locked', animLocked);
    combatFeelOverlay.setFastForwardHint(
      engine.combatState.active &&
        engine.isSequentialEnemyTurnActive &&
        engine.getAliveHostileCount() >= 3,
      engine.isEnemyTurnFastForwardHeld
    );
    hud?.render();
    inspector?.render();
    chronicleUx.sync();
    combatTargetOverlay.sync();
    syncPhenomenonUi?.();
    syncHelpFabAndTips?.();
    syncStatusVignette();
  };

  const sceneView = new IsoSceneView(engine, refreshUi);
  combatFeelOverlay.onFastForwardToggle = () => {
    if (!engine.combatState.active || !engine.isSequentialEnemyTurnActive) return;
    engine.isEnemyTurnFastForwardHeld = !engine.isEnemyTurnFastForwardHeld;
    combatFeelOverlay.setFastForwardHint(
      engine.getAliveHostileCount() >= 3,
      engine.isEnemyTurnFastForwardHeld
    );
  };

  sceneView.getTelegraphedIntent = (actorId) => engine.getTelegraphedIntent(actorId);
  sceneView.getActorStatusIcons = (actorId) => {
    const icons: string[] = [];
    if (actorId === engine.player.id) {
      const st = engine.getPlayerActiveStatusTurns();
      if ((st.krwawienie ?? 0) > 0) icons.push('🩸');
      if ((st.zatrucie ?? 0) > 0) icons.push('☠️');
      if ((st.strach ?? 0) > 0) icons.push('😱');
      return icons;
    }
    if (engine.getEnemyBleedTurns(actorId) > 0) icons.push('🩸');
    if (engine.getEnemyBurnTurns(actorId) > 0) icons.push('🔥');
    if (engine.getEnemyPanicTurns(actorId) > 0) icons.push('😱');
    return icons;
  };
  sceneView.getActorStatuses = (actorId) => engine.getActorVisualStatuses(actorId);
  sceneView.getCombatMoveTilePreview = (destX, destY, moveApCost) =>
    engine.getCombatMoveTilePreview(destX, destY, moveApCost);
  sceneView.getCombatEnemyHoverPreview = (enemyId, modeOverride) =>
    engine.getCombatEnemyHoverPreview(enemyId, modeOverride);
  sceneView.onCombatEnemyHoverChange = (enemyId) => {
    combatTargetOverlay.setHoveredEnemyId(enemyId);
  };
  combatTargetOverlay.onHudActionHover = (action) => {
    sceneView.setCombatHudActionPreview(engine.buildCombatHudActionPreview(action));
  };
  let lastHudQuickStrikeHover: 'quick' | 'power' | null = null;
  hudRoot.addEventListener('pointerover', (e) => {
    if (!engine.combatState.active) {
      if (lastHudQuickStrikeHover !== null) {
        lastHudQuickStrikeHover = null;
        sceneView.setCombatHudActionPreview(null);
      }
      return;
    }
    const el = e.target as HTMLElement | null;
    const btn = el?.closest<HTMLElement>('[data-quick-strike]');
    const rawMode = btn?.dataset.quickStrike;
    const mode: 'quick' | 'power' | null =
      rawMode === 'quick' || rawMode === 'power' ? rawMode : null;
    if (mode !== lastHudQuickStrikeHover) {
      lastHudQuickStrikeHover = mode;
      sceneView.setCombatHudActionPreview(
        mode ? engine.buildCombatHudActionPreview({ kind: 'attack_mode', mode }) : null
      );
    }
  });
  hudRoot.addEventListener('pointerleave', () => {
    if (lastHudQuickStrikeHover !== null) {
      lastHudQuickStrikeHover = null;
      sceneView.setCombatHudActionPreview(null);
    }
  });
  sceneView.onWeatherFlash = (kind) => ostrzeAudio.playWeatherFlashSfx(kind);
  sceneView.onHoverActionChange = (info) => {
    if (!info || modalUi.hasOpenModal()) {
      hoverActionPill.classList.remove('is-visible');
      return;
    }
    hoverActionPill.innerHTML = `<span class="ostrze-hover-pill-name">${info.name.replace(/[<>&"]/g, '')}</span><span class="ostrze-hover-pill-sep">·</span><span class="ostrze-hover-pill-act">${info.action}</span>`;
    const left = Math.min(window.innerWidth - 220, Math.max(12, info.clientX + 16));
    const top = Math.min(window.innerHeight - 44, Math.max(12, info.clientY - 34));
    hoverActionPill.style.left = `${left}px`;
    hoverActionPill.style.top = `${top}px`;
    hoverActionPill.classList.add('is-visible');
  };
  sceneView.onCrowSpooked = () => ostrzeAudio.playCrowTakeoff();
  sceneView.onFaunaSpooked = (kind) => ostrzeAudio.playFaunaSpooked(kind);
  engine.addCombatAttackListener((evt) => {
    const vfxKind = resolveCombatAttackVfxKind(
      {
        id: evt.attacker.id,
        name: evt.attacker.recipe?.name,
        mainHand: evt.attacker.recipe?.equipment?.mainHand,
        x: evt.attacker.x,
        y: evt.attacker.y
      },
      { x: evt.target.x, y: evt.target.y }
    );
    ostrzeAudio.playWeaponAttackSfx(vfxKind, classifyCombatImpact(evt.outcome));
  });
  engine.onPropReaction = (propId, kind) => sceneView.triggerPropReaction(propId, kind);
  engine.onBossPhase2Triggered = (info) => {
    ostrzeAudio.playCombatSfx('start');
    combatFeelOverlay.triggerFlash('fire');
    combatFeelOverlay.showCallout(
      `🔥 FAZA II: ${info.phase2Name}`,
      `${info.bossName} — ${info.summary}`,
      'fire'
    );
    sceneView.hitStopTimer = Math.max(sceneView.hitStopTimer, 0.08);
    sceneView.triggerScreenShake(280, 6.2);
    triggerCameraZoomPunch(0.06);
  };
  sceneView.organicTerrainBlending = true;
  sceneView.showGridInExploration = isDevMode;
  sceneView.zoom = 0.88;
  sceneView.targetZoom = 0.88;
  let zoomPunchRestoreTimer: ReturnType<typeof setTimeout> | null = null;
  let zoomPunchBaseline: number | null = null;
  const triggerCameraZoomPunch = (deltaZoom: number): void => {
    if (deltaZoom <= 0) return;
    if (zoomPunchBaseline === null) {
      zoomPunchBaseline = sceneView.targetZoom;
    }
    sceneView.targetZoom = Math.min(1.65, Math.max(sceneView.targetZoom, zoomPunchBaseline + deltaZoom));
    if (zoomPunchRestoreTimer) clearTimeout(zoomPunchRestoreTimer);
    zoomPunchRestoreTimer = setTimeout(() => {
      if (zoomPunchBaseline !== null) {
        sceneView.targetZoom = zoomPunchBaseline;
        zoomPunchBaseline = null;
      }
      zoomPunchRestoreTimer = null;
    }, 190);
  };

  engine.onJuicyImpact = (isBigImpact) => {
    sceneView.hitStopTimer = Math.max(sceneView.hitStopTimer, isBigImpact ? 0.055 : 0.03);
    sceneView.triggerScreenShake(isBigImpact ? 190 : 115, isBigImpact ? 4.6 : 2.7);
  };
  engine.onCombatFeedback = (ev) => {
    if (ev.hitStopSec) {
      sceneView.hitStopTimer = Math.max(sceneView.hitStopTimer, ev.hitStopSec);
    }
    if (ev.shakeMs && ev.shakeIntensity) {
      sceneView.triggerScreenShake(ev.shakeMs, ev.shakeIntensity);
    }
    if (ev.zoomPunch) {
      triggerCameraZoomPunch(ev.zoomPunch);
    }
    if (ev.screenFlash) {
      combatFeelOverlay.triggerFlash(ev.screenFlash);
    }
    if (ev.headline) {
      combatFeelOverlay.showCallout(ev.headline, ev.subtext, ev.screenFlash ?? 'gold');
    }
  };
  if (isDevMode) {
    engine.fogOfWarEnabled = false;
    engine.ambientLightIntensity = 0.85;
    sceneView.activeTool = 'paint_terrain';
    document.body.classList.add('editor-workspace-mode');
  }

  await sceneView.mount(viewportContainer);
  viewportContainer.appendChild(statusVignette);
  engine.onSceneLoaded = () => {
    sceneView.centerCameraOnPlayer();
  };

  // Prevent edge-panning when hovering over Ostrze UI windows (top-right hub/description panel,
  // modals, journal/chronicle, combat log, top bar) — matching engine HUD behavior.
  const uiPanBlockSelector = [
    '.ostrze-hub-bar',
    '.ostrze-combat-target-card',
    '.ostrze-phenomenon-badge',
    '.ostrze-dev-phenomenon-bar',
    '.ostrze-showcase3d-bar',
    '.ostrze-help-fab',
    '.ostrze-highlight-fab',
    '.ostrze-recenter-fab',
    '.ostrze-fullscreen-fab',
    '.ostrze-attack-fab',
    '.ostrze-mobile-shell',
    '.ostrze-mobile-thumb-cluster',
    '.ostrze-mobile-drawer-backdrop',
    '.ostrze-overlay',
    '.ostrze-toast',
    '.top-bar',
    '.hero-card',
    '.chronicle-log.expanded',
    '.chronicle-log .chronicle-toggle-btn',
    '.chronicle-log .combat-tab-btn',
    '.chronicle-log .combat-report-tag-btn',
    '.combat-top-banner',
    '.combat-log-dock',
    '.combat-live-log',
    '.combat-tactical-bar',
    '.inventory-drawer',
    '.inspector-card',
    '.inspector-expand-btn',
    '.dialogue-modal',
    '[data-ui-block-pan]'
  ].join(', ');

  window.addEventListener('mousemove', (e) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest(uiPanBlockSelector)) {
      sceneView.updateEdgePanPointerState(e.clientX, e.clientY, true, true);
    }
  });

  if (isDevMode) {
    const { InspectorPanel } = await import('@ulf/ui/inspectorPanel');
    inspector = new InspectorPanel(inspectorRoot, engine, sceneView, refreshUi);
  } else {
    inspectorRoot.innerHTML = '';
  }

  const prologue = new PrologueDirector({
    engine,
    onUiRefresh: refreshUi
  });
  let devPhenomenonSelect: HTMLSelectElement | null = null;
  syncPhenomenonUi = () => {
    const atmosphere = getWorldAtmosphere(prologue.state, prologue.data);
    sceneView.timeOfDay = atmosphere.timeOfDay;
    viewportContainer.dataset.tod = atmosphere.timeOfDay;
    viewportContainer.dataset.outdoor = isOutdoorMap(engine.map) ? 'true' : 'false';
    viewportContainer.dataset.phenomenonActive = atmosphere.phenomenonId ? 'true' : 'false';
    phenomenonOverlay.sync(atmosphere);
    ostrzeAudio.setPhenomenonAudio(atmosphere.phenomenonId);
    if (devPhenomenonSelect) {
      devPhenomenonSelect.value = atmosphere.phenomenonId ?? '';
    }
  };
  const modalUi = new OstrzeModalUi(prologue.data, prologue.state, prologue.rng);
  modalUi.setCombatChecker(() => engine.combatState.active);
  modalUi.setDialogueFocusHandler((speakerOrId) => sceneView.setDialogueCameraFocus(speakerOrId));
  prologue.attachUi(modalUi);

  engine.getCombatQuickBeltSlots = () => {
    const pCombat = engine.player.combat;
    const livingEnemies = engine.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
    return resolveQuickBeltSlots(prologue.state, prologue.data, pCombat?.ap ?? 0, {
      playerHp: pCombat?.hp,
      playerMaxHp: pCombat?.maxHp,
      hasLivingEnemy: livingEnemies.length > 0
    });
  };
  engine.onUseCombatQuickBeltSlot = (slotIndex) => {
    const res = useCombatBeltItem({
      state: prologue.state,
      data: prologue.data,
      rng: prologue.rng,
      engine,
      slotIndex
    });
    if (res.used) {
      refreshUi();
    }
    return res.used;
  };
  engine.onStealthDetectionCheck = (_enemy, distance) => {
    const check = rollStealthCheck(prologue.state, prologue.data, prologue.rng, distance);
    return check.detected;
  };

  const openCampfirePanel = (): void => {
    if (engine.combatState.active || !prologue.state.character) return;
    modalUi.showCampfireModal({
      onPerform: (recipeId) => {
        const res = performCampRecipe({
          state: prologue.state,
          data: prologue.data,
          rng: prologue.rng,
          recipeId,
          engine
        });
        if (res.ok) {
          refreshUi();
        }
        return res;
      },
      onWaitHour: (hour) => {
        waitUntilHour(prologue.state, hour, prologue.data);
        syncWorldLighting(prologue.state, prologue.data, engine);
        if (activeChapter === 'chapter1' && prologue.state.world.location === 'stary_mlyn') {
          (directorCache.chapter1 as Chapter1DirectorType | undefined)?.enterStaryMlyn();
        } else {
          refreshActiveChapterUi();
        }
        const label = hour === 6 ? 'świtu (06:00)' : hour === 19 ? 'zmierzchu (19:00)' : 'nocy (21:00)';
        modalUi.showToast(`Przeczekano przy ognisku do ${label}.`, 'info');
        refreshUi();
      },
      onClosed: () => refreshUi()
    });
  };
  modalUi.onOpenCampfire = openCampfirePanel;
  modalUi.onOpenLevelUp = () => {
    onboarding.completeTip('first_levelup');
    onboarding.completeTip('first_loot');
    openCharacterSheetModal('stats');
  };
  modalUi.onFocusObjectiveTarget = (targetId) => {
    if (!sceneView.focusCameraOnTarget(targetId)) {
      sceneView.centerCameraOnPlayer();
    }
  };

  engine.onFallbackPropInteract = (propId) => {
    const cacheRes = tryOpenSecretCache(propId, prologue.state, prologue.data);
    if (cacheRes.handled) {
      engine.addLog(cacheRes.message, cacheRes.opened ? 'important' : 'info');
      modalUi.showToast(cacheRes.message, cacheRes.opened ? 'gold' : 'info');
      if (cacheRes.opened) {
        ostrzeAudio.playQuestEvent('complete');
        engine.syncFromOstrzeState(prologue.state, prologue.data);
        performSave(true);
      }
      refreshUi();
      return true;
    }
    const prop = engine.map.props.find((p) => p.id === propId);
    if (!prop) return false;
    if (prop.kind === 'campfire') {
      openCampfirePanel();
      return true;
    }
    if (prop.kind === 'slavic_shrine') {
      // Light the shrine brazier on approach & play a gentle Slavic bronze chime
      prop.isOpen = true;
      if (prop.linkedLightId) {
        const shrineLight = engine.map.lights.find((l) => l.id === prop.linkedLightId);
        if (shrineLight) shrineLight.enabled = true;
      }
      ostrzeAudio.playShrineBlessingSfx();
      modalUi.showShrineModal({
        shrineName: prop.name || 'Przydrożny Światowid',
        onSelectDeity: (deityId) => {
          const hpMax = getStats(prologue.state, prologue.data)?.derived.hpMax;
          const res = applyShrineBlessing(prologue.state, deityId, hpMax);
          if (res.applied) {
            ostrzeAudio.playShrineBlessingSfx();
            engine.addLog(`🔥 ${prop.name}: ${res.message}`, 'important');
            engine.sayPlayerBark(res.blessing.invocation, 4.2);
            modalUi.showToast(`✨ ${res.message}`, 'gold');
            engine.syncFromOstrzeState(prologue.state, prologue.data);
            performSave(true);
          } else {
            modalUi.showToast(res.message, 'info');
          }
          refreshUi();
        }
      });
      return true;
    }
    if (prop.kind === 'wildflower_patch' || prop.kind === 'berry_bush') {
      const res = forageWorldProp({
        prop,
        state: prologue.state,
        data: prologue.data,
        rng: prologue.rng,
        engine
      });
      if (res.message) {
        modalUi.showToast(res.message, res.harvested ? 'success' : 'info');
      }
      refreshUi();
      return true;
    }
    return false;
  };

  const baseOnSceneLoaded = engine.onSceneLoaded;
  engine.onSceneLoaded = (sceneId) => {
    const isMapChange = lastLoadedSceneId !== null && lastLoadedSceneId !== sceneId;
    lastLoadedSceneId = sceneId;
    baseOnSceneLoaded?.(sceneId);
    syncWorldLighting(prologue.state, prologue.data, engine);
    if (isMapChange && !isDevMode && !isDevTeleportInFlight && !loadingCurtain.isVisible()) {
      const locMeta = OSTRZE_LOCATIONS.find((l) => l.id === sceneId);
      loadingCurtain.show({
        title: locMeta?.name ?? 'Szlak Ostrza',
        subtitle: 'Wczytywanie modeli 3D lokacji…',
        progress: 35,
        mode: 'travel'
      });
      void sceneView
        .preloadMapEssential3DClips({
          timeoutMs: 2500,
          onProgress: (loaded, total) => {
            const pct = 35 + Math.round((loaded / Math.max(1, total)) * 60);
            loadingCurtain.setProgress(pct, 'Wczytywanie modeli 3D lokacji…');
          }
        })
        .finally(() => {
          loadingCurtain.hide(false);
          sceneView.scheduleCombat3DWarmup();
        });
    } else if (isMapChange) {
      void sceneView.preloadMapEssential3DClips({ timeoutMs: 2500 }).then(() => {
        sceneView.scheduleCombat3DWarmup();
      });
    }
  };

  const directorCache: Partial<Record<ChapterId, IChapterDirector>> = {
    prologue
  };

  const wireCommonDirectorCallbacks = (dir: IChapterDirector): void => {
    dir.hasSave = hasAvailableSave;
    dir.onSaveRequested = () => performSave(false);
    dir.onAutoSave = () => performSave(true);
    dir.onLoadRequested = performLoad;
    dir.onKeyRequested = () => openSaveKeyModal();
    dir.onDefeatToPrologue = returnToPrologueStart;
  };

  type Chapter1DirectorType = import('./game/scenes/Chapter1Director').Chapter1Director;
  type Chapter2DirectorType = import('./game/scenes/Chapter2Director').Chapter2Director;

  const ensureChapter1 = async (): Promise<Chapter1DirectorType> => {
    const existing = directorCache.chapter1 as Chapter1DirectorType | undefined;
    if (existing) return existing;
    const { Chapter1Director } = await import('./game/scenes/Chapter1Director');
    const ch1 = new Chapter1Director({
      engine,
      state: prologue.state,
      rng: prologue.rng,
      ui: modalUi,
      data: prologue.data,
      onUiRefresh: refreshUi
    });
    wireCommonDirectorCallbacks(ch1);
    ch1.onChapter1Completed = () => {
      void loadingCurtain.runWithTransition(
        {
          title: 'Akt II — Osada Głuszec',
          subtitle: 'Przekraczanie Kamiennej Przełęczy…',
          progress: 32,
          mode: 'chapter'
        },
        async (updateProgress) => {
          const ch2 = await ensureChapter2();
          updateProgress(84, 'Przygotowanie Osady Głuszec…');
          activeChapter = 'chapter2';
          ch2.enterGluszec();
          performSave(true);
          refreshUi();
          if (!isDevMode) chapterPreloader.scheduleNextAfter('chapter2');
        }
      );
    };
    directorCache.chapter1 = ch1;
    return ch1;
  };

  const ensureChapter2 = async (): Promise<Chapter2DirectorType> => {
    const existing = directorCache.chapter2 as Chapter2DirectorType | undefined;
    if (existing) return existing;
    const { Chapter2Director } = await import('./game/scenes/Chapter2Director');
    const ch2 = new Chapter2Director({
      engine,
      state: prologue.state,
      rng: prologue.rng,
      ui: modalUi,
      data: prologue.data,
      onUiRefresh: refreshUi
    });
    wireCommonDirectorCallbacks(ch2);
    ch2.onExportHeroKey = () => openSaveKeyModal();
    ch2.onNewGame = () => startNewGame();
    directorCache.chapter2 = ch2;
    return ch2;
  };

  const ensureChapterDirector = async (chapterId: ChapterId): Promise<IChapterDirector> => {
    const existing = directorCache[chapterId];
    if (existing) return existing;
    if (chapterId === 'chapter1') return ensureChapter1();
    if (chapterId === 'chapter2') return ensureChapter2();
    return prologue;
  };

  let activeChapter: ChapterId = initialBootChapter;

  const getActiveDirector = (): IChapterDirector | undefined => directorCache[activeChapter];
  const refreshActiveChapterUi = (): void => {
    getActiveDirector()?.refreshUiPanel();
  };

  const openCharacterSheetModal = (
    initialTab?: 'stats' | 'gear' | 'bestiary' | 'journal'
  ): void => {
    if (!prologue.state.character) return;
    modalUi.showCharacterSheet(() => {
      engine.syncFromOstrzeState(prologue.state, prologue.data);
      refreshActiveChapterUi();
      performSave(true);
      refreshUi();
    }, initialTab);
  };

  const openWorldMapOrTravel = (): void => {
    const activeDir = getActiveDirector();
    if (activeDir?.openTravelModal) {
      activeDir.openTravelModal();
    } else {
      modalUi.showWorldMapPreview(
        engine.activeCustomSceneId ?? getChapterDescriptor(activeChapter).defaultSceneId,
        () => refreshUi()
      );
    }
  };

  const activeSaveKey = isDevMode ? OSTRZE_DEV_SAVE_KEY : undefined;
  const hasAvailableSave = (): boolean =>
    hasOstrzeSave() || (isDevMode && hasOstrzeSaveForKey(OSTRZE_DEV_SAVE_KEY));

  const buildCurrentSaveSnapshot = () => {
    prologue.state.rngState = prologue.rng.getState();
    const fallbackScene = getChapterDescriptor(activeChapter).defaultSceneId;
    return {
      chapter: activeChapter,
      sceneId: engine.activeCustomSceneId ?? fallbackScene,
      prologueStep: activeChapter === 'prologue' ? prologue.phase : undefined,
      state: prologue.state
    };
  };

  const performSave = (silent = false): void => {
    const ok = saveOstrzeGame(buildCurrentSaveSnapshot(), activeSaveKey);
    if (!silent) {
      modalUi.showToast(ok ? 'Gra zapisana.' : 'Nie udało się zapisać gry.', ok ? 'success' : 'info');
    }
    refreshActiveChapterUi();
  };

  const applyLoadedPayload = async (loaded: OstrzeSavePayload): Promise<boolean> => {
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
          Object.assign(prologue.state, clonedState);
          prologue.rng.setState(clonedState.rngState);
          modalUi.resetShopStock();
          for (const dir of Object.values(directorCache)) {
            dir?.resetRuntimeState?.();
          }
          activeChapter = loaded.chapter;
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
    }
  };

  const performLoad = (): void => {
    const loaded = isDevMode
      ? loadOstrzeGame(OSTRZE_DEV_SAVE_KEY) ?? loadOstrzeGame()
      : loadOstrzeGame();
    if (!loaded) {
      modalUi.showToast('Brak prawidłowego zapisu gry.', 'info');
      return;
    }
    void applyLoadedPayload(loaded).then((ok) => {
      if (ok) {
        modalUi.showToast('Wczytano zapis gry.', 'success');
      }
    });
  };

  const openSaveKeyModal = (onClosed?: () => void): void => {
    const currentKey = exportSaveKey(buildCurrentSaveSnapshot());
    modalUi.showSaveKeyModal(
      currentKey,
      (rawKey) => {
        const parsed = importSaveKey(rawKey);
        if (!parsed) return false;
        saveOstrzeGame({
          chapter: parsed.chapter,
          sceneId: parsed.sceneId,
          prologueStep: parsed.prologueStep,
          state: parsed.state
        }, activeSaveKey);
        void applyLoadedPayload(parsed).then((ok) => {
          if (ok) {
            modalUi.showToast('Wczytano grę z klucza rozgrywki.', 'success');
          }
        });
        return true;
      },
      onClosed
    );
  };

  const returnToPrologueStart = (): void => {
    const prevName = prologue.state.character?.name ?? 'Mściwój';
    const fresh = createEmptyOstrzeState(prologue.data, Date.now() & 0xfffffff);
    Object.assign(prologue.state, fresh);
    prologue.rng.setState(fresh.rngState);
    modalUi.resetShopStock();
    for (const dir of Object.values(directorCache)) {
      dir?.resetRuntimeState?.();
    }
    activeChapter = 'prologue';
    modalUi.setDraftName(prevName);
    prologue.startPrologue();
  };

  const startNewGame = (): void => {
    if (!isDevMode) {
      clearOstrzeSave();
    }
    returnToPrologueStart();
  };

  wireCommonDirectorCallbacks(prologue);

  const ensureDevTestCharacter = (): void => {
    if (prologue.state.character) return;
    createCharacter(
      prologue.state,
      {
        name: 'Mściwój',
        classId: 'miecz',
        attributes: {
          sila: 8,
          zrecznosc: 7,
          krzepa: 5,
          bystrosc: 5,
          rozum: 6,
          oglada: 5,
          fart: 5
        },
        tagged: ['sieczna', 'wymowa', 'skradanie']
      },
      prologue.data
    );
    grantXp(prologue.state, 160, prologue.data);
    prologue.state.character!.money += 15;
    prologue.state.flags.ukryte_insygnia = true;
  };

  const devLocations = [
    {
      id: MODEL_SHOWCASE_SCENE_ID,
      label: '🐺 Pokazówka 3D (Miecznik / Włóczniczka + Wilki)'
    },
    ...OSTRZE_LOCATIONS.map((location) => ({
      id: location.id,
      label: `${getChapterDescriptor(location.chapter).shortLabel} — ${location.name}`
    }))
  ];

  type ShowcaseHeroModelKey = 'sword' | 'spear';
  let showcaseHeroModel: ShowcaseHeroModelKey = 'sword';
  let showcaseBarEl: HTMLElement | null = null;
  let showcaseSwordBtn: HTMLButtonElement | null = null;
  let showcaseSpearBtn: HTMLButtonElement | null = null;
  const showcaseChoreography = createShowcaseChoreographyState();
  let showcaseRafId: number | null = null;
  let showcaseLastTs = 0;

  const updateShowcaseModelButtons = (): void => {
    const applyBtnStyle = (btn: HTMLButtonElement | null, active: boolean): void => {
      if (!btn) return;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.style.background = active
        ? 'linear-gradient(180deg, rgba(140, 96, 42, 0.95), rgba(96, 62, 24, 0.95))'
        : 'rgba(34, 38, 46, 0.92)';
      btn.style.borderColor = active ? '#ebc97f' : 'rgba(198, 162, 100, 0.32)';
      btn.style.color = active ? '#fff8e6' : '#f1ead8';
      btn.style.fontWeight = active ? '600' : '400';
    };
    applyBtnStyle(showcaseSwordBtn, showcaseHeroModel === 'sword');
    applyBtnStyle(showcaseSpearBtn, showcaseHeroModel === 'spear');
  };

  const setShowcaseHeroModel = (model: ShowcaseHeroModelKey): void => {
    showcaseHeroModel = model;
    if (prologue.state.character) {
      prologue.state.character.classId = model === 'sword' ? 'miecz' : 'wlocznia';
      delete prologue.state.inventory.equipped.bron;
      delete prologue.state.inventory.equipped.bron_druga;
      delete prologue.state.inventory.equipped.tarcza;
      engine.syncFromOstrzeState(prologue.state, prologue.data);
    } else {
      engine.player.recipe.equipment.mainHand =
        model === 'sword' ? 'weapon_sunblade_longsword' : 'weapon_astral_staff';
      engine.player.recipe.equipment.offHand = null;
      engine.player.recipe.title =
        model === 'sword' ? 'Szermierz · Miecz 3D' : 'Włóczniczka · Włócznia 3D';
    }
    updateShowcaseModelButtons();
  };

  const stopShowcaseChoreographyLoop = (): void => {
    if (showcaseRafId !== null) {
      cancelAnimationFrame(showcaseRafId);
      showcaseRafId = null;
    }
  };

  const startShowcaseChoreographyLoop = (): void => {
    if (showcaseRafId !== null) return;
    showcaseLastTs = performance.now();
    const tick = (now: number): void => {
      if (engine.activeCustomSceneId !== MODEL_SHOWCASE_SCENE_ID) {
        showcaseRafId = null;
        return;
      }
      const dtSec = Math.min(0.1, Math.max(0, (now - showcaseLastTs) / 1000));
      showcaseLastTs = now;
      stepModelShowcaseChoreography(engine.npcs, dtSec, showcaseChoreography, (attacker, defender) => {
        sceneView.spawnCombatHitVfx(
          defender.x,
          defender.y,
          defender.z + 0.72,
          false,
          false,
          defender.x - attacker.x,
          defender.y - attacker.y
        );
        sceneView.spawnSlashArc(
          attacker.x,
          attacker.y,
          defender.x,
          defender.y,
          0xd6c7b2,
          attacker.z + 0.55,
          defender.z + 0.55,
          0.85,
          'claw'
        );
        sceneView.spawnGroundDecal(defender.x, defender.y, defender.z, 'blood', 0.65);
      });
      showcaseRafId = requestAnimationFrame(tick);
    };
    showcaseRafId = requestAnimationFrame(tick);
  };

  const syncShowcase3DBar = (): void => {
    const isActive = engine.activeCustomSceneId === MODEL_SHOWCASE_SCENE_ID;
    if (!isActive) {
      stopShowcaseChoreographyLoop();
      if (showcaseBarEl) showcaseBarEl.style.display = 'none';
      inspectorRoot.style.display = '';
      hudRoot.style.display = '';
      return;
    }
    startShowcaseChoreographyLoop();
    inspectorRoot.style.display = 'none';
    if (isShowcase3DMode) {
      hudRoot.style.display = 'none';
    }
    if (!showcaseBarEl) {
      const bar = document.createElement('div');
      bar.className = 'ostrze-showcase3d-bar';
      bar.setAttribute('data-testid', 'showcase3d-bar');
      bar.style.cssText =
        'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:1200;display:flex;align-items:center;gap:6px;flex-wrap:nowrap;padding:6px 10px;border-radius:10px;background:rgba(15,17,22,0.88);border:1px solid rgba(198,162,100,0.45);color:#ece5d5;font:12px/1.2 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.55);backdrop-filter:blur(8px);';

      const makeModelBtn = (label: string, title: string, onClick: () => void): HTMLButtonElement => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.title = title;
        b.style.cssText =
          'padding:5px 10px;border-radius:6px;border:1px solid rgba(198,162,100,0.32);background:rgba(34,38,46,0.92);color:#f1ead8;cursor:pointer;font:12px/1.2 system-ui,sans-serif;white-space:nowrap;';
        b.addEventListener('click', onClick);
        return b;
      };

      showcaseSwordBtn = makeModelBtn(
        '⚔️ Miecznik [1]',
        'Przełącz model 3D postaci: Miecznik',
        () => setShowcaseHeroModel('sword')
      );
      showcaseSpearBtn = makeModelBtn(
        '🔱 Włóczniczka [2]',
        'Przełącz model 3D postaci: Włóczniczka',
        () => setShowcaseHeroModel('spear')
      );

      bar.appendChild(showcaseSwordBtn);
      bar.appendChild(showcaseSpearBtn);
      document.body.appendChild(bar);
      showcaseBarEl = bar;
    }
    updateShowcaseModelButtons();
    showcaseBarEl.style.display = 'flex';
  };

  const switchToDevLocation = (locationId: string): void => {
    if (locationId === MODEL_SHOWCASE_SCENE_ID) {
      modalUi.closeAll();
      if (!prologue.state.character) ensureDevTestCharacter();
      setShowcaseHeroModel(showcaseHeroModel);
      engine.registerCustomScene(createModelShowcase3DScene());
      if (!engine.loadCustomScene(MODEL_SHOWCASE_SCENE_ID)) return;
      sceneView.targetZoom = 1.35;
      sceneView.centerCameraOnPlayer();
      syncShowcase3DBar();
      refreshUi();
      return;
    }
    const location = OSTRZE_LOCATIONS.find((candidate) => candidate.id === locationId);
    if (!location) return;
    modalUi.closeAll();
    if (!prologue.state.character) ensureDevTestCharacter();

    isDevTeleportInFlight = true;
    void ensureChapterDirector(location.chapter)
      .then((targetDir) => {
        engine.syncFromOstrzeState(prologue.state, prologue.data);
        if (!engine.loadCustomScene(location.id)) return;
        syncShowcase3DBar();
        activeChapter = location.chapter;
        prologue.state.world.location = location.id;
        targetDir.activateForDevTeleport();
        ostrzeAudio.setAmbience(location.ambience);
        syncWorldLighting(prologue.state, prologue.data, engine);
        targetDir.refreshUiPanel();
        modalUi.showToast(`DEV: teleport do ${location.name}; postać i stan świata zachowane.`, 'info');
        refreshUi();
      })
      .catch((error) => {
        console.error(`Failed to load ${location.chapter} for DEV teleport:`, error);
        modalUi.showToast(
          `Nie udało się załadować ${getChapterDescriptor(location.chapter).shortLabel}.`,
          'info'
        );
      })
      .finally(() => {
        isDevTeleportInFlight = false;
      });
  };

  if (isDevTeleportEnabled) {
    (window as unknown as Record<string, unknown>).__ostrzeDev = {
      engine,
      combatFeelOverlay,
      combatTargetOverlay,
      refreshUi,
      switchToDevLocation
    };
  }

  const toggleUnifiedAudio = (): boolean => {
    const engineAudio = CombatAudioEngine.getInstance();
    const nextMuted = !engineAudio.getMuted();
    engineAudio.setMuted(nextMuted);
    ostrzeAudio.setMuted(nextMuted);
    refreshUi();
    return nextMuted;
  };

  const openPauseMenu = (): void => {
    if (modalUi.hasOpenModal() || modalUi.wasEscapeJustConsumed()) return;
    modalUi.showPauseMenu({
      hasSave: hasAvailableSave(),
      devMode: isDevMode,
      isMuted: CombatAudioEngine.getInstance().getMuted(),
      difficultyLabel: getDifficultyProfile(getOstrzeDifficulty(prologue.state)).label,
      onCycleDifficulty: () => {
        const next = cycleOstrzeDifficulty(getOstrzeDifficulty(prologue.state));
        setOstrzeDifficulty(prologue.state, next);
        engine.applyDifficultyScalingToLoadedEnemies();
        performSave(true);
        const profile = getDifficultyProfile(next);
        modalUi.showToast(`⚔️ Poziom trudności: ${profile.label} (${profile.shortDesc}).`, 'info');
        refreshUi();
        return profile.label;
      },
      enemyTurnSpeedLabel:
        engine.getEnemyTurnSpeedMode() === 'fast' ? 'Szybkie 1.5x' : 'Filmowe 1x',
      onToggleEnemyTurnSpeed: () => {
        const nextMode = engine.toggleEnemyTurnSpeedMode();
        const label = nextMode === 'fast' ? 'Szybkie 1.5x' : 'Filmowe 1x';
        modalUi.showToast(`⏩ Tempo tury wrogów: ${label}.`, 'info');
        refreshUi();
        return label;
      },
      onSave: () => performSave(false),
      onLoad: performLoad,
      onOpenKey: () => openSaveKeyModal(),
      onOpenHelp: () => modalUi.showHelpModal('controls', () => refreshUi()),
      onOpenCredits: () => modalUi.showCreditsModal('credits', () => refreshUi()),
      onboardingTipsEnabled: onboarding.isEnabled(),
      onToggleOnboardingTips: () => {
        const next = onboarding.toggleEnabled();
        modalUi.showToast(
          next ? 'Podpowiedzi dla początkujących włączone.' : 'Podpowiedzi dla początkujących wyłączone.',
          'info'
        );
        refreshUi();
        return next;
      },
      onResetOnboardingTips: () => {
        onboarding.resetTips();
        modalUi.showToast('Zresetowano podpowiedzi dla początkujących.', 'info');
        refreshUi();
      },
      onToggleMute: toggleUnifiedAudio,
      onNewGame: startNewGame,
      onClosed: () => refreshUi()
    });
  };

  hud = new HudOverlay(hudRoot, engine, sceneView, {
    devMode: isDevMode,
    showDevSelector: isDevTeleportEnabled,
    devScenes: devLocations,
    getActiveDevSceneId: () => engine.activeCustomSceneId ?? activeChapter,
    onSelectDevScene: switchToDevLocation,
    getHeroMeta: () => {
      const ch = prologue.state.character;
      if (!ch) return null;
      const curFloorXp = xpRequiredForLevel(ch.level, prologue.data.rules.leveling.xpStep);
      const nextLvXp = xpRequiredForLevel(ch.level + 1, prologue.data.rules.leveling.xpStep);
      const xpPct = Math.min(
        100,
        Math.max(0, Math.round(((ch.xp - curFloorXp) / Math.max(1, nextLvXp - curFloorXp)) * 100))
      );
      return {
        level: ch.level,
        xpPct,
        xpTooltip: `Doświadczenie: ${ch.xp} / ${nextLvXp} XP`,
        currencyText: `${ch.money} gr`,
        pendingLevelUpPts: ch.freeAttributePoints + ch.freeSkillPoints + ch.freePerkPicks
      };
    },
    unifiedCharacterSheet: true,
    onOpenCharacterSheet: (initialTab) => openCharacterSheetModal(initialTab),
    onOpenCamp: openCampfirePanel,
    onSaveGame: () => performSave(false),
    onLoadGame: performLoad,
    hasSave: hasAvailableSave,
    onOpenSaveKey: () => openSaveKeyModal(),
    onNewGame: startNewGame,
    onToggleAudio: (muted) => {
      ostrzeAudio.setMuted(muted);
    },
    onEscapeNoModal: openPauseMenu,
    isExternalModalOpen: () => modalUi.hasOpenModal(),
    disableMuteHotkey: true,
    disableCharacterSheetHotkeys: true
  });

  prologue.onPrologueCompleted = () => {
    void loadingCurtain.runWithTransition(
      {
        title: 'Akt I — Wilczy Bród',
        subtitle: 'Wkraczanie na Pogórze…',
        progress: 34,
        mode: 'chapter'
      },
      async (updateProgress) => {
        const ch1 = await ensureChapter1();
        updateProgress(84, 'Otwieranie Strażnicy Wilczy Bród…');
        activeChapter = 'chapter1';
        ch1.enterWilczyBrod();
        performSave(true);
        refreshUi();
        if (!isDevMode) chapterPreloader.scheduleNextAfter('chapter1');
      }
    );
  };

  const helpFab = document.createElement('button');
  helpFab.type = 'button';
  helpFab.className = 'ostrze-help-fab';
  helpFab.setAttribute('data-action', 'open-help-modal');
  helpFab.setAttribute('aria-label', 'Pomoc i sterowanie [F1]');
  helpFab.title = 'Pomoc i sterowanie [F1 / ?]';
  helpFab.textContent = '?';
  helpFab.addEventListener('click', () => {
    if (modalUi.isHelpModalOpen()) {
      modalUi.closeHelpModal();
    } else if (!modalUi.hasOpenModal()) {
      modalUi.showHelpModal('controls', () => refreshUi());
    }
    refreshUi();
  });
  document.body.appendChild(helpFab);

  const highlightFab = document.createElement('button');
  highlightFab.type = 'button';
  highlightFab.className = 'ostrze-highlight-fab';
  highlightFab.setAttribute('data-action', 'toggle-highlight-interactives');
  highlightFab.setAttribute('aria-label', 'Podświetl obiekty i NPC [Alt]');
  highlightFab.setAttribute('aria-pressed', 'false');
  highlightFab.title = 'Podświetl interaktywne obiekty, skrzynie, zioła i NPC [Alt]';
  highlightFab.textContent = '✦';
  highlightFab.addEventListener('click', () => {
    if (engine.combatState.active || modalUi.hasOpenModal()) return;
    ostrzeAudio.playUiClick();
    sceneView.isHighlightPinned = !sceneView.isHighlightPinned;
    refreshUi();
  });
  document.body.appendChild(highlightFab);

  const recenterFab = document.createElement('button');
  recenterFab.type = 'button';
  recenterFab.className = 'ostrze-recenter-fab';
  recenterFab.setAttribute('data-action', 'recenter-camera');
  recenterFab.setAttribute('aria-label', 'Wycentruj kamerę na bohaterze [F]');
  recenterFab.title = 'Wycentruj kamerę na bohaterze [F / Home]';
  recenterFab.textContent = '⌖';
  recenterFab.addEventListener('click', () => {
    if (modalUi.hasOpenModal()) return;
    ostrzeAudio.playUiClick();
    sceneView.centerCameraOnPlayer();
  });
  document.body.appendChild(recenterFab);

  const fullscreenFab = document.createElement('button');
  fullscreenFab.type = 'button';
  fullscreenFab.className = 'ostrze-fullscreen-fab';
  fullscreenFab.setAttribute('data-action', 'toggle-fullscreen');
  fullscreenFab.setAttribute('aria-label', 'Pełny ekran');
  fullscreenFab.setAttribute('aria-pressed', 'false');
  fullscreenFab.title = 'Przełącz pełny ekran (ukrywa pasek przeglądarki na telefonie)';
  fullscreenFab.textContent = '⛶';
  fullscreenFab.addEventListener('click', () => {
    ostrzeAudio.playUiClick();
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const isFs = Boolean(document.fullscreenElement);
    fullscreenFab.classList.toggle('is-active', isFs);
    fullscreenFab.setAttribute('aria-pressed', isFs ? 'true' : 'false');
  });
  document.body.appendChild(fullscreenFab);

  const attackFab = document.createElement('button');
  attackFab.type = 'button';
  attackFab.className = 'ostrze-attack-fab';
  attackFab.setAttribute('data-action', 'toggle-attack-mode');
  attackFab.setAttribute('aria-label', 'Tryb ataku z eksploracji [A]');
  attackFab.title = 'Inicjuj walkę z zaskoczenia [A] lub kliknij PPM na wroga';
  attackFab.textContent = '⚔️ Atakuj [A]';
  attackFab.addEventListener('click', () => {
    if (engine.combatState.active || modalUi.hasOpenModal()) return;
    sceneView.explorationAttackMode = !sceneView.explorationAttackMode;
    refreshUi();
  });
  document.body.appendChild(attackFab);

  // Dedicated Mobile Touch Shell (clean 2-corner exploration HUD + slide-over ☰ Menu Drawer)
  let isMobileDrawerOpen = false;
  const mobileShell = document.createElement('div');
  mobileShell.className = 'ostrze-mobile-shell';
  mobileShell.innerHTML = `
    <button type="button" class="ostrze-mobile-status-pill" data-action="mobile-open-char" aria-label="Karta postaci">
      <span class="ostrze-mobile-hp-bar"><span class="ostrze-mobile-hp-fill"></span><span class="ostrze-mobile-hp-text"></span></span>
      <span class="ostrze-mobile-loc-name"></span>
    </button>
    <div class="ostrze-mobile-top-right">
      <button type="button" class="ostrze-mobile-menu-btn" data-action="toggle-mobile-drawer" aria-expanded="false" aria-label="Menu gry">☰</button>
    </div>
  `;
  document.body.appendChild(mobileShell);

  const mobileThumbCluster = document.createElement('div');
  mobileThumbCluster.className = 'ostrze-mobile-thumb-cluster';
  mobileThumbCluster.setAttribute('role', 'toolbar');
  mobileThumbCluster.setAttribute('aria-label', 'Szybkie akcje dotykowe');
  mobileThumbCluster.innerHTML = `
    <button type="button" class="ostrze-mobile-thumb-btn" data-mobile-thumb-action="highlight" aria-label="Podświetl etykiety" aria-pressed="false" title="Podświetl etykiety [Alt]">✦</button>
    <button type="button" class="ostrze-mobile-thumb-btn" data-mobile-thumb-action="stealth" aria-label="Skradanie" aria-pressed="false" title="Skradanie [C]">👁️</button>
    <button type="button" class="ostrze-mobile-thumb-btn" data-mobile-thumb-action="recenter" aria-label="Wycentruj kamerę" title="Wycentruj kamerę">⌖</button>
  `;
  document.body.appendChild(mobileThumbCluster);

  mobileThumbCluster.querySelectorAll<HTMLButtonElement>('[data-mobile-thumb-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (modalUi.hasOpenModal() || engine.combatState.active) return;
      const act = btn.dataset.mobileThumbAction;
      ostrzeAudio.playUiClick();
      if (act === 'highlight') {
        sceneView.isHighlightPinned = !sceneView.isHighlightPinned;
      } else if (act === 'stealth') {
        engine.isStealthActive = !engine.isStealthActive;
      } else if (act === 'recenter') {
        sceneView.centerCameraOnPlayer();
      }
      refreshUi();
    });
  });

  const mobileDrawerBackdrop = document.createElement('div');
  mobileDrawerBackdrop.className = 'ostrze-mobile-drawer-backdrop';
  mobileDrawerBackdrop.style.display = 'none';
  mobileDrawerBackdrop.innerHTML = `
    <aside class="ostrze-mobile-drawer" role="dialog" aria-label="Menu mobilne">
      <div class="ostrze-mobile-drawer-head">
        <span class="ostrze-mobile-drawer-title">Menu Ostrza</span>
        <button type="button" class="ostrze-mobile-drawer-close" data-mobile-drawer-action="close" aria-label="Zamknij menu">✕</button>
      </div>
      <div class="ostrze-mobile-drawer-section-label">Rozgrywka</div>
      <div class="ostrze-mobile-drawer-grid">
        <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="char">📜 Postać</button>
        <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="gear">🎒 Ekwipunek</button>
        <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="map">🗺️ Mapa</button>
        <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="camp">🔥 Obóz</button>
        <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="stealth">👁️ Skradanie</button>
        <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="chronicle">▤ Kronika</button>
      </div>
      <div class="ostrze-mobile-drawer-section-label">Kamera i Widok</div>
      <div class="ostrze-mobile-drawer-grid">
        <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="highlight">✦ Etykiety</button>
        <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="recenter">⌖ Centruj</button>
        <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="rot-ccw">⟲ Obróć -90°</button>
        <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="rot-cw">⟳ Obróć +90°</button>
        <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="fullscreen">⛶ Pełny ekran</button>
      </div>
      <div class="ostrze-mobile-drawer-section-label">System</div>
      <div class="ostrze-mobile-drawer-grid">
        <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="pause">⏸️ Pauza / Zapis</button>
        <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="help">❓ Pomoc</button>
      </div>
    </aside>
  `;
  document.body.appendChild(mobileDrawerBackdrop);

  const openMobileCharSheet = (initialTab?: 'stats' | 'gear'): void => {
    openCharacterSheetModal(initialTab);
  };

  const setMobileDrawerOpen = (open: boolean): void => {
    isMobileDrawerOpen = open;
    mobileDrawerBackdrop.style.display = open ? 'flex' : 'none';
    const menuBtn = mobileShell.querySelector<HTMLButtonElement>('[data-action="toggle-mobile-drawer"]');
    if (menuBtn) {
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
  };

  mobileShell.querySelector('[data-action="mobile-open-char"]')?.addEventListener('click', () => {
    if (modalUi.hasOpenModal()) return;
    ostrzeAudio.playUiClick();
    setMobileDrawerOpen(false);
    openMobileCharSheet('stats');
  });

  mobileShell.querySelector('[data-action="toggle-mobile-drawer"]')?.addEventListener('click', () => {
    if (modalUi.hasOpenModal()) return;
    ostrzeAudio.playUiClick();
    setMobileDrawerOpen(!isMobileDrawerOpen);
    refreshUi();
  });

  mobileDrawerBackdrop.addEventListener('click', (e) => {
    if (e.target === mobileDrawerBackdrop) {
      setMobileDrawerOpen(false);
    }
  });

  mobileDrawerBackdrop.querySelectorAll<HTMLButtonElement>('[data-mobile-drawer-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.mobileDrawerAction;
      ostrzeAudio.playUiClick();
      if (act === 'close') {
        setMobileDrawerOpen(false);
      } else if (act === 'char') {
        setMobileDrawerOpen(false);
        openMobileCharSheet('stats');
      } else if (act === 'gear') {
        setMobileDrawerOpen(false);
        openMobileCharSheet('gear');
      } else if (act === 'map') {
        setMobileDrawerOpen(false);
        openWorldMapOrTravel();
      } else if (act === 'camp') {
        setMobileDrawerOpen(false);
        openCampfirePanel();
      } else if (act === 'stealth') {
        engine.isStealthActive = !engine.isStealthActive;
        setMobileDrawerOpen(false);
        refreshUi();
      } else if (act === 'chronicle') {
        setMobileDrawerOpen(false);
        hud.toggleChronicleExpanded();
      } else if (act === 'highlight') {
        sceneView.isHighlightPinned = !sceneView.isHighlightPinned;
        refreshUi();
      } else if (act === 'recenter') {
        sceneView.centerCameraOnPlayer();
        setMobileDrawerOpen(false);
      } else if (act === 'rot-ccw') {
        sceneView.rotateCamera(-1);
        refreshUi();
      } else if (act === 'rot-cw') {
        sceneView.rotateCamera(1);
        refreshUi();
      } else if (act === 'fullscreen') {
        if (document.fullscreenElement) {
          void document.exitFullscreen?.().catch(() => {});
        } else {
          void document.documentElement.requestFullscreen?.().catch(() => {});
        }
        setMobileDrawerOpen(false);
      } else if (act === 'pause') {
        setMobileDrawerOpen(false);
        openPauseMenu();
      } else if (act === 'help') {
        setMobileDrawerOpen(false);
        modalUi.showHelpModal('controls', () => refreshUi());
      }
    });
  });

  syncHelpFabAndTips = () => {
    // Keep hero-card character sheet shortcut label consistent with Ostrze [K] tips
    hudRoot.querySelectorAll<HTMLButtonElement>('.hero-card button').forEach((btn) => {
      if (btn.textContent && btn.textContent.includes('Postać [I]')) {
        btn.textContent = btn.textContent.replace('Postać [I]', 'Postać [K]');
      }
    });

    const isPureShowcase = isShowcase3DMode && engine.activeCustomSceneId === MODEL_SHOWCASE_SCENE_ID;
    const hideFab = isPureShowcase || engine.combatState.active || modalUi.hasOpenModal();
    helpFab.style.display = hideFab ? 'none' : 'inline-flex';
    highlightFab.style.display = hideFab ? 'none' : 'inline-flex';
    highlightFab.classList.toggle('is-active', sceneView.isHighlightPinned);
    highlightFab.setAttribute('aria-pressed', sceneView.isHighlightPinned ? 'true' : 'false');
    recenterFab.style.display = isPureShowcase || modalUi.hasOpenModal() ? 'none' : 'inline-flex';
    const canFullscreen = Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);
    fullscreenFab.style.display = !hideFab && canFullscreen ? 'inline-flex' : 'none';
    const isFs = Boolean(document.fullscreenElement);
    fullscreenFab.classList.toggle('is-active', isFs);
    fullscreenFab.setAttribute('aria-pressed', isFs ? 'true' : 'false');
    const hasLivingHostile = engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive);
    if (hideFab || !hasLivingHostile) {
      sceneView.explorationAttackMode = false;
    }
    attackFab.style.display = !hideFab && hasLivingHostile ? 'inline-flex' : 'none';
    attackFab.classList.toggle('is-active', sceneView.explorationAttackMode);
    document.body.classList.toggle('ostrze-attack-cursor', sceneView.explorationAttackMode);

    // Sync dedicated Mobile Touch Shell status pill & drawer button active states
    if (modalUi.hasOpenModal() && isMobileDrawerOpen) {
      setMobileDrawerOpen(false);
    }
    mobileShell.classList.toggle('is-hidden', hideFab);
    mobileThumbCluster.classList.toggle('is-hidden', hideFab);
    const thumbHighlightBtn = mobileThumbCluster.querySelector<HTMLButtonElement>('[data-mobile-thumb-action="highlight"]');
    if (thumbHighlightBtn) {
      thumbHighlightBtn.classList.toggle('is-active', sceneView.isHighlightPinned);
      thumbHighlightBtn.setAttribute('aria-pressed', sceneView.isHighlightPinned ? 'true' : 'false');
    }
    const thumbStealthBtn = mobileThumbCluster.querySelector<HTMLButtonElement>('[data-mobile-thumb-action="stealth"]');
    if (thumbStealthBtn) {
      thumbStealthBtn.classList.toggle('is-active', engine.isStealthActive);
      thumbStealthBtn.setAttribute('aria-pressed', engine.isStealthActive ? 'true' : 'false');
    }
    const hpCur = engine.player.combat?.hp ?? 0;
    const hpMax = Math.max(1, engine.player.combat?.maxHp ?? 1);
    const hpPct = Math.max(0, Math.min(100, Math.round((hpCur / hpMax) * 100)));
    const hpFillEl = mobileShell.querySelector<HTMLElement>('.ostrze-mobile-hp-fill');
    const hpTextEl = mobileShell.querySelector<HTMLElement>('.ostrze-mobile-hp-text');
    const locNameEl = mobileShell.querySelector<HTMLElement>('.ostrze-mobile-loc-name');
    const menuBtnEl = mobileShell.querySelector<HTMLButtonElement>('[data-action="toggle-mobile-drawer"]');
    if (hpFillEl) hpFillEl.style.width = `${hpPct}%`;
    if (hpTextEl) hpTextEl.textContent = `${hpCur}/${hpMax}`;
    if (locNameEl) locNameEl.textContent = engine.map.name;
    const chMeta = prologue.state.character;
    const pendingLvlPts = chMeta
      ? chMeta.freeAttributePoints + chMeta.freeSkillPoints + chMeta.freePerkPicks
      : 0;
    if (menuBtnEl) {
      menuBtnEl.classList.toggle('has-badge', pendingLvlPts > 0);
      menuBtnEl.dataset.badge = pendingLvlPts > 0 ? `+${pendingLvlPts}` : '';
    }
    mobileDrawerBackdrop
      .querySelector<HTMLButtonElement>('[data-mobile-drawer-action="highlight"]')
      ?.classList.toggle('is-active', sceneView.isHighlightPinned);
    mobileDrawerBackdrop
      .querySelector<HTMLButtonElement>('[data-mobile-drawer-action="stealth"]')
      ?.classList.toggle('is-active', engine.isStealthActive);
    mobileDrawerBackdrop
      .querySelector<HTMLButtonElement>('[data-mobile-drawer-action="fullscreen"]')
      ?.classList.toggle('is-active', Boolean(document.fullscreenElement));

    const hasLootedItems = prologue.state.inventory.items.some((item) => item.qty > 0);
    onboarding.sync({
      visible: !isPureShowcase && !modalUi.hasOpenModal() && !isDevMode,
      inCombat: engine.combatState.active,
      hasCharacter: Boolean(prologue.state.character),
      hasPendingLevelUp: pendingLvlPts > 0,
      hasLootedItems,
      isFirstYard: engine.activeCustomSceneId === 'brzezina_dziedziniec'
    });
    if (modalUi.hasOpenModal()) {
      hoverActionPill.classList.remove('is-visible');
    }

    if (
      engine.combatState.active &&
      prologue.state.character &&
      !prologue.state.flags.tip_first_combat_shown &&
      !isDevMode
    ) {
      prologue.state.flags.tip_first_combat_shown = true;
      modalUi.showToast(
        'Wskazówka: Garda [3] chroni przed ciosami bossów, Pas [4]–[7] leczy i rzuca bomby. Pomoc: [F1].',
        'gold'
      );
    }
    if (
      activeChapter === 'chapter1' &&
      engine.activeCustomSceneId === 'wilczy_brod' &&
      !modalUi.hasOpenModal() &&
      !prologue.state.flags.tip_act1_map_shown &&
      !isDevMode
    ) {
      prologue.state.flags.tip_act1_map_shown = true;
      modalUi.showToast(
        'Wskazówka: naciśnij [M] dla mapy świata, [J] dla Dziennika lub [F1] dla Pomocy.',
        'info'
      );
    }

    if (prologue.state.character && !isDevMode && !modalUi.hasOpenModal()) {
      const unlocked = checkNewAchievementUnlocks(prologue.state, prologue.data);
      for (const ach of unlocked) {
        modalUi.showToast(`🏆 Dokonanie: ${ach.title}!`, 'gold');
        ostrzeAudio.playQuestEvent('complete');
      }
    }
  };

  const launchTimedPowerStrike = (): boolean => {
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
    return combatFeelOverlay.startTimedStrike('Silny Cios', (grade) => {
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
      refreshUi();
    });
  };

  const launchTimedManeuver = (targetId?: string): void => {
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
    combatFeelOverlay.startTimedStrike(st.maneuver.name, (grade) => {
      if (!engine.combatState.active) return;
      engine.setPendingTimedStrikeGrade(grade);
      const res = engine.performPlayerWeaponManeuver(targetId);
      if (res.ok) {
        ostrzeAudio.playManeuverSfx();
        refreshUi();
      } else {
        modalUi.showToast(res.message, 'info');
      }
    });
  };

  combatTargetOverlay.onRequestManeuver = (targetId) => {
    launchTimedManeuver(targetId);
  };
  combatTargetOverlay.onUiMutated = () => {
    refreshUi();
  };

  // Capture-phase hook for [2] Silny Cios & HUD power-strike button -> Timed Strike bar
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === '2' && engine.combatState.active && !modalUi.hasOpenModal()) {
        if (launchTimedPowerStrike()) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      }
    },
    { capture: true }
  );

  hudRoot.addEventListener(
    'click',
    (e) => {
      const btn = (e.target as HTMLElement | null)?.closest<HTMLElement>('.quick-strike-card.strike-power');
      if (!btn || btn.classList.contains('disabled')) return;
      if (launchTimedPowerStrike()) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    { capture: true }
  );

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    const key = e.key.toLowerCase();

    if (engine.activeCustomSceneId === MODEL_SHOWCASE_SCENE_ID && !modalUi.hasOpenModal()) {
      if (key === '1') {
        e.preventDefault();
        setShowcaseHeroModel('sword');
        return;
      }
      if (key === '2') {
        e.preventDefault();
        setShowcaseHeroModel('spear');
        return;
      }
      if (isShowcase3DMode) {
        return;
      }
    }

    if (e.key === 'F1' || e.key === '?') {
      e.preventDefault();
      if (modalUi.isHelpModalOpen()) {
        modalUi.closeHelpModal();
      } else if (!modalUi.hasOpenModal()) {
        modalUi.showHelpModal('controls', () => refreshUi());
      }
      refreshUi();
      return;
    }

    if (e.key === 'Tab' && engine.combatState.active && !modalUi.hasOpenModal()) {
      e.preventDefault();
      combatTargetOverlay.cycleTarget();
      refreshUi();
      return;
    }

    if (key === 'r' && engine.combatState.active && !modalUi.hasOpenModal()) {
      e.preventDefault();
      launchTimedManeuver();
      return;
    }

    if (key === 'a') {
      if (engine.combatState.active || modalUi.hasOpenModal()) return;
      const hasLivingHostile = engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive);
      if (!hasLivingHostile) return;
      e.preventDefault();
      sceneView.explorationAttackMode = !sceneView.explorationAttackMode;
      refreshUi();
      return;
    }

    const charSheetHotkeyTabs: Record<string, 'stats' | 'gear' | 'bestiary' | 'journal'> = {
      k: 'stats',
      i: 'gear',
      b: 'bestiary',
      j: 'journal'
    };
    if (key in charSheetHotkeyTabs) {
      if (!prologue.state.character || (modalUi.hasOpenModal() && !modalUi.isCharacterSheetOpen())) return;
      e.preventDefault();
      openCharacterSheetModal(charSheetHotkeyTabs[key]);
      return;
    }

    if (key === 'm') {
      if (modalUi.isTravelModalOpen()) {
        e.preventDefault();
        modalUi.closeTravelModal();
        refreshUi();
        return;
      }
      if (engine.combatState.active || modalUi.hasOpenModal()) return;
      if (!prologue.state.character && !isDevMode) return;
      e.preventDefault();
      openWorldMapOrTravel();
    }
  });

  if (isDevMode) {
    const devPhBar = document.createElement('div');
    devPhBar.className = 'ostrze-dev-phenomenon-bar';
    const label = document.createElement('span');
    label.className = 'ostrze-dev-phenomenon-label';
    label.textContent = 'DEV Zjawisko:';
    const select = document.createElement('select');
    select.className = 'ostrze-dev-phenomenon-select';
    select.setAttribute('data-action', 'dev-phenomenon-select');
    const noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = 'Brak (czysta pogoda)';
    select.appendChild(noneOpt);
    for (const ph of ORIGIN_DATA.phenomena) {
      const opt = document.createElement('option');
      opt.value = ph.id;
      opt.textContent = ph.name;
      select.appendChild(opt);
    }
    select.addEventListener('change', () => {
      const val = select.value || null;
      prologue.state.world.activePhenomenon = val;
      prologue.state.vars.phenomenon_hours_left = val ? 4 : 0;
      syncWorldLighting(prologue.state, prologue.data, engine);
      refreshUi();
    });
    devPhBar.appendChild(label);
    devPhBar.appendChild(select);
    document.body.appendChild(devPhBar);
    devPhenomenonSelect = select;
  }

  if (startPhenomenon && ORIGIN_DATA.phenomena.some((p) => p.id === startPhenomenon)) {
    prologue.state.world.activePhenomenon = startPhenomenon;
    prologue.state.vars.phenomenon_hours_left = 4;
  }

  if (isShowcase3DMode) {
    ensureDevTestCharacter();
    setShowcaseHeroModel('sword');
    engine.loadCustomScene(MODEL_SHOWCASE_SCENE_ID);
    sceneView.targetZoom = 1.35;
    sceneView.centerCameraOnPlayer();
    syncShowcase3DBar();
    refreshUi();
  } else if (isDevMode) {
    engine.loadCustomScene('brzezina_dziedziniec');
    engine.addLog('Tryb deweloperski (?dev=1): załadowano scenę Brzezina — Dziedziniec.', 'info');
  } else if (activeChapter !== 'prologue') {
    loadingCurtain.setProgress(62, 'Wczytywanie rozdziału…');
    ensureDevTestCharacter();
    const targetDir = await ensureChapterDirector(activeChapter);
    loadingCurtain.setProgress(90, 'Inicjalizacja sceny…');
    targetDir.enterDefaultScene?.();
  } else {
    const showWelcome = (): void => {
      const existingSave = loadOstrzeGame();
      const savedChar = existingSave?.state.character;
      const savedSummary = savedChar
        ? `${savedChar.name} · Poz. ${savedChar.level}`
        : undefined;

      modalUi.showWelcome({
        initialName: savedChar?.name ?? 'Mściwój',
        hasSave: Boolean(existingSave),
        savedSummary,
        onStartNew: (playerName) => {
          clearOstrzeSave();
          modalUi.setDraftName(playerName);
          prologue.startPrologue();
        },
        onContinue: existingSave
          ? () => {
              applyLoadedPayload(existingSave);
              modalUi.showToast('Wczytano zapis gry.', 'success');
            }
          : undefined,
        onOpenImportKey: () => openSaveKeyModal(showWelcome),
        onOpenCredits: () => modalUi.showCreditsModal('credits')
      });
    };

    engine.loadCustomScene('brzezina_dziedziniec');

    // Subtle live 2.5D diorama breathing/drift behind Login Gate, Welcome Screen, and Prologue Intro
    let cinematicDriftActive = true;
    const baseCamX = sceneView.cameraOffsetX;
    const baseCamY = sceneView.cameraOffsetY;
    const driftStartTs = performance.now();
    const tickCinematicBackdrop = (now: number): void => {
      if (!cinematicDriftActive) return;
      if (!modalUi.isCinematicBackdropActive()) {
        cinematicDriftActive = false;
        sceneView.targetZoom = 0.88;
        sceneView.centerCameraOnPlayer();
        return;
      }
      const elapsedSec = (now - driftStartTs) / 1000;
      sceneView.cameraOffsetX = baseCamX + Math.sin(elapsedSec * 0.24) * 34;
      sceneView.cameraOffsetY = baseCamY + Math.cos(elapsedSec * 0.18) * 16 - 10;
      sceneView.targetZoom = 0.94 + Math.sin(elapsedSec * 0.22) * 0.04;
      window.requestAnimationFrame(tickCinematicBackdrop);
    };

    if (isServerAuthGateRequired() && !hasValidAuthSession()) {
      modalUi.showLoginGate({
        onAuthenticated: () => {
          showWelcome();
        },
        onOpenCredits: () => modalUi.showCreditsModal('credits')
      });
    } else {
      showWelcome();
    }
    window.requestAnimationFrame(tickCinematicBackdrop);
  }

  // Surface-aware footsteps & proximity environmental audio (campfire crackle, nocturnal accents)
  let lastFootstepTileX = engine.player.tileX;
  let lastFootstepTileY = engine.player.tileY;
  let lastFootstepMapId = engine.map.id;
  window.setInterval(() => {
    if ((typeof document !== 'undefined' && document.hidden) || modalUi.hasOpenModal()) return;
    if (engine.map.id !== lastFootstepMapId) {
      lastFootstepMapId = engine.map.id;
      lastFootstepTileX = engine.player.tileX;
      lastFootstepTileY = engine.player.tileY;
      return;
    }
    if (engine.player.tileX !== lastFootstepTileX || engine.player.tileY !== lastFootstepTileY) {
      lastFootstepTileX = engine.player.tileX;
      lastFootstepTileY = engine.player.tileY;
      const tile = engine.map.tiles[engine.player.tileY]?.[engine.player.tileX];
      if (tile) {
        ostrzeAudio.playFootstep(tile.terrain, engine.isStealthActive);
      }
    }
  }, 240);

  window.setInterval(() => {
    if (
      (typeof document !== 'undefined' && document.hidden) ||
      modalUi.hasOpenModal() ||
      ostrzeAudio.getMuted()
    ) {
      return;
    }
    // Proximity campfire crackle (<= 4.5 tiles from an active campfire)
    let bestCampfireDist = Infinity;
    for (const p of engine.map.props) {
      if (p.kind === 'campfire' && p.isOpen) {
        const d = Math.hypot(engine.player.x - (p.x + 0.5), engine.player.y - (p.y + 0.5));
        if (d < bestCampfireDist) bestCampfireDist = d;
      }
    }
    if (bestCampfireDist <= 4.5) {
      ostrzeAudio.playCampfireCrackle(1 - bestCampfireDist / 4.8);
    }

    // Subtle nocturnal outdoor accents (owl / crickets) during dusk & night outside combat
    if (!engine.combatState.active && isOutdoorMap(engine.map)) {
      const tod = getWorldAtmosphere(prologue.state, prologue.data).timeOfDay;
      if ((tod === 'noc' || tod === 'zmierzch') && Math.random() < 0.16) {
        ostrzeAudio.playNocturnalAccent(Math.random() < 0.35 ? 'owl' : 'crickets');
      }
      // Spatial hub life & craft accents (blacksmith anvil, tavern warmth, whetstone)
      if (Math.random() < 0.28) {
        const accent = pickHubSpatialAccent({
          sceneId: engine.activeCustomSceneId,
          playerX: engine.player.x,
          playerY: engine.player.y,
          npcs: engine.npcs,
          timeOfDayId: tod
        });
        if (accent) {
          ostrzeAudio.playHubAmbientAccent(accent.kind, accent.proximity01);
        }
      }
    }
  }, 1900);

  // Day/night & weather-aware living routines for non-hostile NPCs in safe hubs
  const hubRoutineState = createHubRoutineState();
  let hubRoutineTickIndex = 0;
  window.setInterval(() => {
    if (
      isDevMode ||
      !prologue.state.character ||
      (typeof document !== 'undefined' && document.hidden)
    ) {
      return;
    }
    hubRoutineTickIndex += 1;
    const atmosphere = getWorldAtmosphere(prologue.state, prologue.data);
    tickHubNpcRoutines(hubRoutineState, {
      sceneId: engine.activeCustomSceneId,
      playerX: engine.player.x,
      playerY: engine.player.y,
      npcs: engine.npcs,
      mapWidth: engine.map.width,
      mapHeight: engine.map.height,
      props: engine.map.props,
      isTileWalkable: (x, y, actorId) => engine.isTileWalkable(x, y, actorId),
      getElevation: (x, y) => engine.map.tiles[y]?.[x]?.z ?? 0,
      combatActive: engine.combatState.active,
      modalOpen: modalUi.hasOpenModal(),
      timeOfDayId: atmosphere.timeOfDay,
      phenomenonId: atmosphere.phenomenonId,
      tickIndex: hubRoutineTickIndex
    });
  }, 3400);

  // Drakensang-style ambient hub barks (Brzezina, Wilczy Bród, Osada Głuszec)
  let lastAmbientNpcId: string | null = null;
  let lastAmbientLine: string | null = null;
  window.setInterval(() => {
    if (isDevMode || !prologue.state.character) return;
    const atmosphere = getWorldAtmosphere(prologue.state, prologue.data);
    const triggered = tryTriggerAmbientBark({
      sceneId: engine.activeCustomSceneId,
      playerX: engine.player.tileX,
      playerY: engine.player.tileY,
      npcs: engine.npcs,
      combatActive: engine.combatState.active,
      modalOpen: modalUi.hasOpenModal(),
      timeOfDayId: atmosphere.timeOfDay,
      phenomenonId: atmosphere.phenomenonId,
      lastNpcId: lastAmbientNpcId,
      lastLine: lastAmbientLine
    });
    if (triggered) {
      lastAmbientNpcId = triggered.npcId;
      lastAmbientLine = triggered.text;
    }
  }, 7800);

  refreshUi();
  if (!isDevMode) {
    await sceneView.preloadMapEssential3DClips({
      timeoutMs: 2500,
      onProgress: (loaded, total) => {
        const pct = 84 + Math.round((loaded / Math.max(1, total)) * 14);
        loadingCurtain.setProgress(pct, 'Wczytywanie modeli 3D…');
      }
    });
    chapterPreloader.scheduleNextAfter(activeChapter);
  }
  sceneView.scheduleCombat3DWarmup();
  } finally {
    loadingCurtain.hide(isDevMode);
  }
}

bootstrapOstrze().catch((err) => {
  console.error('Błąd inicjalizacji gry Ostrze 2.5D:', err);
  const viewportContainer = document.getElementById('viewport-container');
  if (viewportContainer) {
    const errBox = document.createElement('div');
    errBox.style.cssText = 'color:#ff6b6b;padding:24px;font-family:monospace;';
    errBox.textContent = `Błąd inicjalizacji Ostrze 2.5D: ${String(err)}`;
    viewportContainer.replaceChildren(errBox);
  }
});
