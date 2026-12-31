import '@ulf/styles/main.css';
import './game/styles/ostrze.css';
import { CombatAudioEngine } from '@ulf/audio/combatAudio';
import { isDungeonLocation } from '@ulf/core/worldMap';
import { IsoSceneView, isOutdoorMap, resolveCombatAttackVfxKind } from '@ulf/renderer/isoSceneView';
import { classifyCombatImpact } from '@ulf/renderer/sceneMotion';
import { HudOverlay } from '@ulf/ui/hudOverlay';
import { OstrzeEngineState } from './engine-bridge/OstrzeEngineState';
import { escapeHtml } from './game/ui/escapeHtml';
import { createModelShowcase3DScene, MODEL_SHOWCASE_SCENE_ID } from './game/maps/modelShowcaseMap';
import { ostrzeAudio, resolveAcousticSpaceProfile } from './game/audio/ostrzeAudio';
import { ORIGIN_DATA } from './game/data/originData';
import {
  applyLanguageToOriginData,
  getActiveLanguage,
  getLanguageDisplayLabel
} from './game/i18n/originOverlay';
import { tryOpenSecretCache } from './game/data/secretCachesAndRelics';
import { tryInspectLoreTrace } from './game/data/worldLoreTraces';
import { createEmptyOstrzeState, xpRequiredForLevel } from './game/rules/character';
import { checkNewAchievementUnlocks } from './game/rules/achievements';
import {
  cycleOstrzeDifficulty,
  getDifficultyProfile,
  getIronWillStatus,
  getOstrzeDifficulty,
  isDifficultyChangeBlockedByIronWill,
  isIronWillIntact,
  setOstrzeDifficulty
} from './game/rules/difficulty';
import {
  isTimedStrikeEnabled,
  setTimedStrikeEnabled
} from './game/rules/combatMomentum';
import { forageWorldProp, performCampRecipe } from './game/rules/campCrafting';
import { applyShrineBlessing } from './game/rules/slavicShrines';
import { getStats } from './game/rules/stats';
import { resolveQuickBeltSlots, useCombatBeltItem } from './game/rules/combatConsumables';
import { rollStealthCheck } from './game/rules/stealth';
import { clockOf } from './game/rules/time';
import {
  advanceWorldTimeAndPhenomena,
  getWorldAtmosphere,
  isUndergroundMapId,
  syncWorldLighting
} from './game/rules/worldCycle';
import { OSTRZE_LOCATIONS } from './game/rules/travel';
import {
  getChapterDescriptor,
  resolveChapterFromQuery,
  type IChapterDirector
} from './game/scenes/chapterRegistry';
import { ChapterPreloader } from './game/scenes/chapterPreloader';
import { PrologueDirector } from './game/scenes/PrologueDirector';
import {
  clearOstrzeSave,
  loadOstrzeGame,
  type ChapterId
} from './game/state/saveManager';
import { AmbientWorldLoop } from './game/app/AmbientWorldLoop';
import { DevShowcaseController } from './game/app/DevShowcaseController';
import { FloatingControlsController } from './game/app/FloatingControlsController';
import { KeyboardShortcutsController } from './game/app/KeyboardShortcutsController';
import { SaveLoadController } from './game/app/SaveLoadController';
import { OstrzeModalUi } from './game/ui/OstrzeModalUi';
import { LoadingCurtainView } from './game/ui/loadingCurtainView';
import { hasValidAuthSession, isServerAuthGateRequired } from './game/auth/authService';
import { ChronicleUxController } from './game/ui/chronicleUxController';
import { CombatFeelOverlay } from './game/ui/combatFeelOverlay';
import { CombatTargetOverlay } from './game/ui/combatTargetOverlay';
import { OnboardingController } from './game/ui/onboardingController';
import { PhenomenonOverlay } from './game/ui/phenomenonOverlay';

async function bootstrapOstrze(): Promise<void> {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // Ignore SW registration errors on non-HTTPS or restricted contexts.
    });
  }

  const lifecycleAbort = new AbortController();

  window.addEventListener(
    'contextmenu',
    (e) => {
      e.preventDefault();
    },
    { signal: lifecycleAbort.signal }
  );

  const audioUnlockAbort = new AbortController();
  const unlockAudioOnGesture = (): void => {
    ostrzeAudio.unlock();
    CombatAudioEngine.getInstance().ensureContextRunning();
    audioUnlockAbort.abort();
  };
  lifecycleAbort.signal.addEventListener('abort', () => audioUnlockAbort.abort(), { once: true });
  window.addEventListener('pointerdown', unlockAudioOnGesture, { passive: true, signal: audioUnlockAbort.signal });
  window.addEventListener('touchstart', unlockAudioOnGesture, { passive: true, signal: audioUnlockAbort.signal });
  window.addEventListener('keydown', unlockAudioOnGesture, { passive: true, signal: audioUnlockAbort.signal });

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
  const onboarding = new OnboardingController(document.body);
  window.addEventListener(
    'keydown',
    (e) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        Boolean(target) &&
        (target!.tagName === 'INPUT' ||
          target!.tagName === 'TEXTAREA' ||
          target!.tagName === 'SELECT' ||
          target!.isContentEditable);
      if (isTyping) return;
      if (e.key === 'Alt') {
        onboarding.completeTip('yard_controls');
      } else if (e.code === 'KeyK') {
        if (document.querySelector('.ostrze-overlay')) return;
        onboarding.completeTip('first_loot');
        onboarding.completeTip('first_levelup');
      } else if (e.code === 'Space' && engine.combatState.active) {
        onboarding.completeTip('first_combat');
      }
    },
    { signal: lifecycleAbort.signal }
  );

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
    sceneView?.profiler.recordUiRefresh();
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
    document.body.classList.toggle(
      'hud-elevated',
      Boolean(
        hudRoot.querySelector(
          '.combat-report-modal-backdrop, .combat-confirm-backdrop, .chronicle-log.expanded'
        )
      )
    );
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
  sceneView.doesTelegraphBreakGuard = (actorId) => engine.doesEnemyTelegraphBreakGuard(actorId);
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
    hoverActionPill.innerHTML = `<span class="ostrze-hover-pill-name">${escapeHtml(info.name)}</span><span class="ostrze-hover-pill-sep">·</span><span class="ostrze-hover-pill-act">${escapeHtml(info.action)}</span>`;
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
    ostrzeAudio.setBossCombatPhase(2);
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
  engine.onGroundDecal = (x, y, z, kind, scale) => {
    sceneView.spawnGroundDecal(x, y, z, kind, scale);
  };
  engine.onCombatShockwave = (x, y, z, kind) => {
    sceneView.spawnCombatShockwave(x, y, z, kind);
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

  window.addEventListener(
    'mousemove',
    (e) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest(uiPanBlockSelector)) {
        sceneView.updateEdgePanPointerState(e.clientX, e.clientY, true, true);
      }
    },
    { signal: lifecycleAbort.signal }
  );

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
  const ACT_COMPLETE_FLAGS = [
    'prolog_ukonczony',
    'akt2_koniec',
    'akt3a_koniec',
    'akt3b_koniec',
    'akt4a_koniec',
    'akt4b_koniec',
    'akt4c_koniec',
    'akt5_koniec',
    'akt6_koniec'
  ] as const;
  let audioDiscoveryInitialized = false;
  const seenDiscoveryScenes = new Set<string>();
  const seenCompletedActFlags = new Set<string>();
  const resetAudioDiscoveryCaches = (): void => {
    audioDiscoveryInitialized = false;
    seenDiscoveryScenes.clear();
    seenCompletedActFlags.clear();
    combatTargetOverlay?.resetForStateLoad();
  };

  syncPhenomenonUi = () => {
    const atmosphere = getWorldAtmosphere(prologue.state, prologue.data);
    const sceneKey = engine.activeCustomSceneId ?? engine.map?.id;
    const outdoor = isOutdoorMap(engine.map) && !isUndergroundMapId(sceneKey);
    const effectiveAtmosphere = outdoor
      ? atmosphere
      : { ...atmosphere, phenomenonId: null, phenomenonName: null, phenomenonSummary: null };
    sceneView.timeOfDay = atmosphere.timeOfDay;
    viewportContainer.dataset.tod = atmosphere.timeOfDay;
    viewportContainer.dataset.outdoor = outdoor ? 'true' : 'false';
    viewportContainer.dataset.phenomenonActive = effectiveAtmosphere.phenomenonId ? 'true' : 'false';
    phenomenonOverlay.sync(effectiveAtmosphere);
    ostrzeAudio.setPhenomenonAudio(effectiveAtmosphere.phenomenonId);
    ostrzeAudio.setAcousticProfile(
      resolveAcousticSpaceProfile(sceneKey, ostrzeAudio.getActiveAmbience(), outdoor)
    );
    if (!isDevMode && prologue.state.character) {
      if (!audioDiscoveryInitialized) {
        audioDiscoveryInitialized = true;
        if (sceneKey) seenDiscoveryScenes.add(sceneKey);
        for (const p of prologue.state.world.knownPlaces) {
          seenDiscoveryScenes.add(p);
        }
        for (const flag of ACT_COMPLETE_FLAGS) {
          if (prologue.state.flags[flag]) seenCompletedActFlags.add(flag);
        }
      } else {
        let playedActComplete = false;
        for (const flag of ACT_COMPLETE_FLAGS) {
          if (prologue.state.flags[flag] && !seenCompletedActFlags.has(flag)) {
            seenCompletedActFlags.add(flag);
            if (!playedActComplete) {
              playedActComplete = true;
              ostrzeAudio.playStoryStinger('act_complete');
            }
          }
        }
        if (
          !playedActComplete &&
          sceneKey &&
          !seenDiscoveryScenes.has(sceneKey) &&
          !engine.combatState.active
        ) {
          seenDiscoveryScenes.add(sceneKey);
          ostrzeAudio.playStoryStinger('area_discovery');
        }
      }
    }
    if (devPhenomenonSelect) {
      devPhenomenonSelect.value = atmosphere.phenomenonId ?? '';
    }
  };
  const modalUi = new OstrzeModalUi(prologue.data, prologue.state, prologue.rng);
  modalUi.setCombatChecker(() => engine.combatState.active);
  engine.isExternalModalOpen = () => modalUi.hasOpenModal();
  modalUi.setDialogueFocusHandler((speakerOrId) => {
    sceneView.setDialogueCameraFocus(speakerOrId);
    ostrzeAudio.setDialogueDucking(Boolean(speakerOrId));
  });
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
    if (check.detected && activeChapter === 'chapter4b' && !prologue.state.flags.ukryte_insygnia) {
      const ch4b = directorCache.chapter4b as
        | { adjustPatrolAlert?: (delta: number) => void; refreshUiPanel?: () => void }
        | undefined;
      ch4b?.adjustPatrolAlert?.(1);
      ch4b?.refreshUiPanel?.();
      engine.addLog(
        `🚨 Wykrycie w skradaniu podniosło alarm patroli w Ulfgrodzie (${prologue.state.vars.ulfgrod_patrol_alert ?? 1}/3)!`,
        'combat'
      );
    }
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
        const cur = clockOf(prologue.state.time.minutes);
        const curDayMin = cur.hour * 60 + cur.minute;
        const targetDayMin = hour * 60;
        const deltaMinutes =
          targetDayMin > curDayMin ? targetDayMin - curDayMin : 1440 - curDayMin + targetDayMin;
        advanceWorldTimeAndPhenomena({
          state: prologue.state,
          data: prologue.data,
          rng: prologue.rng,
          deltaMinutes,
          engine
        });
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

  engine.onIronWillBroken = () => {
    saveLoadController.persistIronWillBrokenInStorage();
  };

  engine.onFallbackPropInteract = (propId) => {
    const cacheRes = tryOpenSecretCache(propId, prologue.state, prologue.data);
    if (cacheRes.handled) {
      engine.addLog(cacheRes.message, cacheRes.opened ? 'important' : 'info');
      modalUi.showToast(cacheRes.message, cacheRes.opened ? 'gold' : 'info');
      if (cacheRes.opened) {
        ostrzeAudio.playStoryStinger('secret_found');
        engine.syncFromOstrzeState(prologue.state, prologue.data);
        performSave(true);
      }
      refreshUi();
      return true;
    }
    const loreRes = tryInspectLoreTrace(propId, prologue.state, prologue.data);
    if (loreRes.handled) {
      engine.addLog(loreRes.message, loreRes.discoveredNew ? 'important' : 'info');
      modalUi.showToast(loreRes.message, loreRes.discoveredNew ? 'gold' : 'info');
      if (loreRes.discoveredNew) {
        ostrzeAudio.playStoryStinger('secret_found');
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
  let scenePreloadSeq = 0;
  engine.onSceneLoaded = (sceneId) => {
    const isMapChange = lastLoadedSceneId !== null && lastLoadedSceneId !== sceneId;
    lastLoadedSceneId = sceneId;
    baseOnSceneLoaded?.(sceneId);
    sceneView.prepareForMapTransition();
    syncWorldLighting(prologue.state, prologue.data, engine);
    const mySeq = ++scenePreloadSeq;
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
            if (mySeq !== scenePreloadSeq) return;
            const pct = 35 + Math.round((loaded / Math.max(1, total)) * 60);
            loadingCurtain.setProgress(pct, 'Wczytywanie modeli 3D lokacji…');
          }
        })
        .finally(() => {
          if (mySeq !== scenePreloadSeq) return;
          loadingCurtain.hide(false);
          sceneView.scheduleCombat3DWarmup();
        });
    } else if (isMapChange) {
      void sceneView.preloadMapEssential3DClips({ timeoutMs: 2500 }).then(() => {
        if (mySeq !== scenePreloadSeq) return;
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
  type Chapter3DirectorType = import('./game/scenes/Chapter3Director').Chapter3Director;
  type Chapter4aDirectorType = import('./game/scenes/Chapter4aDirector').Chapter4aDirector;
  type Chapter4bDirectorType = import('./game/scenes/Chapter4bDirector').Chapter4bDirector;
  type Chapter4cDirectorType = import('./game/scenes/Chapter4cDirector').Chapter4cDirector;
  type Chapter5DirectorType = import('./game/scenes/Chapter5Director').Chapter5Director;
  type Chapter6DirectorType = import('./game/scenes/Chapter6Director').Chapter6Director;

  const chapterInFlight: Partial<Record<ChapterId, Promise<IChapterDirector>>> = {};

  const runChapterTransition = (
    opts: Parameters<typeof loadingCurtain.runWithTransition>[0],
    task: Parameters<typeof loadingCurtain.runWithTransition>[1]
  ): void => {
    void loadingCurtain.runWithTransition(opts, task).catch((error) => {
      console.error('Chapter transition failed:', error);
      modalUi.showToast('Nie udało się załadować kolejnego aktu. Spróbuj ponownie.', 'info');
      refreshUi();
    });
  };

  const ensureOnce = <T extends IChapterDirector>(
    chapterId: ChapterId,
    build: () => Promise<T>
  ): Promise<T> => {
    const existing = directorCache[chapterId] as T | undefined;
    if (existing) return Promise.resolve(existing);
    const inFlight = chapterInFlight[chapterId] as Promise<T> | undefined;
    if (inFlight) return inFlight;
    const promise = build()
      .then(async (dir) => {
        if (getActiveLanguage() === 'en') {
          await applyLanguageToOriginData(ORIGIN_DATA, 'en');
        }
        return dir;
      })
      .finally(() => {
        delete chapterInFlight[chapterId];
      });
    chapterInFlight[chapterId] = promise;
    return promise;
  };

  const ensureChapter1 = (): Promise<Chapter1DirectorType> =>
    ensureOnce('chapter1', async () => {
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
        runChapterTransition(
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
    });

  const ensureChapter2 = (): Promise<Chapter2DirectorType> =>
    ensureOnce('chapter2', async () => {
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
      ch2.onChapter2Completed = () => {
        runChapterTransition(
          {
            title: 'Akt III — Obserwatorium na Szklanym Wzgórzu',
            subtitle: 'Droga ku Szklanym Wzgórzom…',
            progress: 32,
            mode: 'chapter'
          },
          async (updateProgress) => {
            const ch3 = await ensureChapter3();
            updateProgress(84, 'Przygotowanie Obserwatorium…');
            activeChapter = 'chapter3';
            ch3.enterObserwatorium(true);
            performSave(true);
            refreshUi();
            if (!isDevMode) chapterPreloader.scheduleNextAfter('chapter3');
          }
        );
      };
      ch2.onExportHeroKey = () => openSaveKeyModal();
      ch2.onNewGame = () => startNewGame();
      directorCache.chapter2 = ch2;
      return ch2;
    });

  const ensureChapter3 = (): Promise<Chapter3DirectorType> =>
    ensureOnce('chapter3', async () => {
      const { Chapter3Director } = await import('./game/scenes/Chapter3Director');
      const ch3 = new Chapter3Director({
        engine,
        state: prologue.state,
        rng: prologue.rng,
        ui: modalUi,
        data: prologue.data,
        onUiRefresh: refreshUi
      });
      wireCommonDirectorCallbacks(ch3);
      ch3.onChapter3Completed = () => {
        runChapterTransition(
          {
            title: 'Akt IVa — Obóz na Wroniej Górze (Front)',
            subtitle: 'Wymarsz ku linii frontu nad rzeką Szarą…',
            progress: 32,
            mode: 'chapter'
          },
          async (updateProgress) => {
            const ch4a = await ensureChapter4a();
            updateProgress(84, 'Przygotowanie Obozu na Wroniej Górze…');
            activeChapter = 'chapter4a';
            ch4a.enterObozWronia(true);
            performSave(true);
            refreshUi();
            if (!isDevMode) chapterPreloader.scheduleNextAfter('chapter4a');
          }
        );
      };
      ch3.onExportHeroKey = () => openSaveKeyModal();
      ch3.onNewGame = () => startNewGame();
      directorCache.chapter3 = ch3;
      return ch3;
    });

  const ensureChapter4a = (): Promise<Chapter4aDirectorType> =>
    ensureOnce('chapter4a', async () => {
      const { Chapter4aDirector } = await import('./game/scenes/Chapter4aDirector');
      const ch4a = new Chapter4aDirector({
        engine,
        state: prologue.state,
        rng: prologue.rng,
        ui: modalUi,
        data: prologue.data,
        onUiRefresh: refreshUi
      });
      wireCommonDirectorCallbacks(ch4a);
      ch4a.onChapter4aCompleted = () => {
        runChapterTransition(
          {
            title: 'Akt IVb — Ulfgród (Cesarska Stolica)',
            subtitle: 'Droga do bram stolicy…',
            progress: 32,
            mode: 'chapter'
          },
          async (updateProgress) => {
            const ch4b = await ensureChapter4b();
            updateProgress(84, 'Przygotowanie Ulfgrodu…');
            activeChapter = 'chapter4b';
            ch4b.enterUlfgrod(true);
            performSave(true);
            refreshUi();
            if (!isDevMode) chapterPreloader.scheduleNextAfter('chapter4b');
          }
        );
      };
      ch4a.onExportHeroKey = () => openSaveKeyModal();
      ch4a.onNewGame = () => startNewGame();
      directorCache.chapter4a = ch4a;
      return ch4a;
    });

  const ensureChapter4b = (): Promise<Chapter4bDirectorType> =>
    ensureOnce('chapter4b', async () => {
      const { Chapter4bDirector } = await import('./game/scenes/Chapter4bDirector');
      const ch4b = new Chapter4bDirector({
        engine,
        state: prologue.state,
        rng: prologue.rng,
        ui: modalUi,
        data: prologue.data,
        onUiRefresh: refreshUi
      });
      wireCommonDirectorCallbacks(ch4b);
      ch4b.onChapter4bCompleted = () => {
        runChapterTransition(
          {
            title: 'Akt IVc — Loch pod pałacem',
            subtitle: 'Zejście do Komory Ciszy…',
            progress: 32,
            mode: 'chapter'
          },
          async (updateProgress) => {
            const ch4c = await ensureChapter4c();
            updateProgress(84, 'Otwieranie podziemi Pałacu…');
            activeChapter = 'chapter4c';
            ch4c.enterLoch(true);
            performSave(true);
            refreshUi();
            if (!isDevMode) chapterPreloader.scheduleNextAfter('chapter4c');
          }
        );
      };
      ch4b.onExportHeroKey = () => openSaveKeyModal();
      ch4b.onNewGame = () => startNewGame();
      directorCache.chapter4b = ch4b;
      return ch4b;
    });

  const ensureChapter4c = (): Promise<Chapter4cDirectorType> =>
    ensureOnce('chapter4c', async () => {
      const { Chapter4cDirector } = await import('./game/scenes/Chapter4cDirector');
      const ch4c = new Chapter4cDirector({
        engine,
        state: prologue.state,
        rng: prologue.rng,
        ui: modalUi,
        data: prologue.data,
        onUiRefresh: refreshUi
      });
      wireCommonDirectorCallbacks(ch4c);
      ch4c.onChapter4cCompleted = () => {
        runChapterTransition(
          {
            title: 'Akt V — Przystań Jarnowo',
            subtitle: 'Przeprawa morska na wyspę Jarnowian…',
            progress: 32,
            mode: 'chapter'
          },
          async (updateProgress) => {
            const ch5 = await ensureChapter5();
            updateProgress(84, 'Dobijanie do Przystani Jarnowo…');
            activeChapter = 'chapter5';
            ch5.enterPrzystanJarnowo(true);
            performSave(true);
            refreshUi();
            if (!isDevMode) chapterPreloader.scheduleNextAfter('chapter5');
          }
        );
      };
      ch4c.onExportHeroKey = () => openSaveKeyModal();
      ch4c.onNewGame = () => startNewGame();
      directorCache.chapter4c = ch4c;
      return ch4c;
    });

  const ensureChapter5 = (): Promise<Chapter5DirectorType> =>
    ensureOnce('chapter5', async () => {
      const { Chapter5Director } = await import('./game/scenes/Chapter5Director');
      const ch5 = new Chapter5Director({
        engine,
        state: prologue.state,
        rng: prologue.rng,
        ui: modalUi,
        data: prologue.data,
        onUiRefresh: refreshUi
      });
      wireCommonDirectorCallbacks(ch5);
      ch5.onChapter5Completed = () => {
        runChapterTransition(
          {
            title: 'Akt VI — Wir na Łysej Skale',
            subtitle: 'Przekraczanie progu Bramy Wiru…',
            progress: 32,
            mode: 'chapter'
          },
          async (updateProgress) => {
            const ch6 = await ensureChapter6();
            updateProgress(84, 'Otwieranie kręgu Łysej Skały…');
            activeChapter = 'chapter6';
            ch6.enterWirLysaSkala(true);
            performSave(true);
            refreshUi();
          }
        );
      };
      ch5.onExportHeroKey = () => openSaveKeyModal();
      ch5.onNewGame = () => startNewGame();
      directorCache.chapter5 = ch5;
      return ch5;
    });

  const ensureChapter6 = (): Promise<Chapter6DirectorType> =>
    ensureOnce('chapter6', async () => {
      const { Chapter6Director } = await import('./game/scenes/Chapter6Director');
      const ch6 = new Chapter6Director({
        engine,
        state: prologue.state,
        rng: prologue.rng,
        ui: modalUi,
        data: prologue.data,
        onUiRefresh: refreshUi
      });
      wireCommonDirectorCallbacks(ch6);
      ch6.onExportHeroKey = () => openSaveKeyModal();
      ch6.onNewGame = () => startNewGame();
      directorCache.chapter6 = ch6;
      return ch6;
    });

  const chapterFactories: Partial<Record<ChapterId, () => Promise<IChapterDirector>>> = {
    chapter1: ensureChapter1,
    chapter2: ensureChapter2,
    chapter3: ensureChapter3,
    chapter4a: ensureChapter4a,
    chapter4b: ensureChapter4b,
    chapter4c: ensureChapter4c,
    chapter5: ensureChapter5,
    chapter6: ensureChapter6
  };

  const ensureChapterDirector = async (chapterId: ChapterId): Promise<IChapterDirector> => {
    const existing = directorCache[chapterId];
    if (existing) return existing;
    const factory = chapterFactories[chapterId];
    if (factory) {
      const dir = await factory();
      if (getActiveLanguage() === 'en') {
        await applyLanguageToOriginData(ORIGIN_DATA, 'en');
      }
      return dir;
    }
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

  const saveLoadController = new SaveLoadController({
    engine,
    prologue,
    modalUi,
    loadingCurtain,
    chapterPreloader,
    directorCache,
    isDevMode,
    getActiveChapter: () => activeChapter,
    setActiveChapter: (ch) => {
      activeChapter = ch;
    },
    ensureChapterDirector,
    refreshUi,
    refreshActiveChapterUi,
    onResetSessionCaches: () => {
      ambientWorldLoop?.resetCaches();
      resetAudioDiscoveryCaches();
    }
  });
  const hasAvailableSave = (): boolean => saveLoadController.hasAvailableSave();
  const performSave = (silent = false): void => saveLoadController.performSave(silent);
  const applyLoadedPayload = (loaded: Parameters<SaveLoadController['applyLoadedPayload']>[0]) =>
    saveLoadController.applyLoadedPayload(loaded);
  const performLoad = (): void => saveLoadController.performLoad();
  const openSaveKeyModal = (onClosed?: () => void): void => saveLoadController.openSaveKeyModal(onClosed);

  const returnToPrologueStart = (): void => {
    const prevName = prologue.state.character?.name ?? 'Mściwój';
    const fresh = createEmptyOstrzeState(prologue.data, Date.now() & 0xfffffff);
    const liveStateRecord = prologue.state as unknown as Record<string, unknown>;
    const freshRecord = fresh as unknown as Record<string, unknown>;
    for (const key of Object.keys(liveStateRecord)) {
      if (!(key in freshRecord)) {
        delete liveStateRecord[key];
      }
    }
    Object.assign(prologue.state, fresh);
    prologue.rng.setState(fresh.rngState);
    modalUi.closeAll();
    modalUi.resetShopStock();
    engine.resetSessionLogs();
    engine.resetRuntimeForStateLoad();
    ambientWorldLoop?.resetCaches();
    resetAudioDiscoveryCaches();
    for (const dir of Object.values(directorCache)) {
      dir?.resetRuntimeState?.();
    }
    activeChapter = 'prologue';
    modalUi.resetCreatorDraft();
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

  const devShowcaseController = new DevShowcaseController({
    engine,
    sceneView,
    modalUi,
    state: prologue.state,
    data: prologue.data,
    hudRoot,
    inspectorRoot,
    isDevMode,
    isShowcase3DMode,
    ensureChapterDirector,
    setActiveChapter: (ch) => {
      activeChapter = ch;
    },
    setDevTeleportInFlight: (inFlight) => {
      isDevTeleportInFlight = inFlight;
    },
    onRefreshUi: refreshUi
  });
  const devLocations = devShowcaseController.devLocations;
  const ensureDevTestCharacter = (): void => devShowcaseController.ensureDevTestCharacter();
  const setShowcaseHeroModel = (model: 'sword' | 'spear'): void =>
    devShowcaseController.setShowcaseHeroModel(model);
  const syncShowcase3DBar = (): void => devShowcaseController.syncShowcase3DBar();
  const switchToDevLocation = (locationId: string): void =>
    devShowcaseController.switchToDevLocation(locationId);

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
    if (modalUi.hasOpenModal() || modalUi.wasEscapeJustConsumed() || floatingControls.isDrawerOpen()) return;
    modalUi.showPauseMenu({
      hasSave: hasAvailableSave(),
      devMode: isDevMode,
      isMuted: CombatAudioEngine.getInstance().getMuted(),
      difficultyLabel: getDifficultyProfile(getOstrzeDifficulty(prologue.state)).label,
      ironWillStatus: getIronWillStatus(prologue.state),
      onCycleDifficulty: () => {
        const current = getOstrzeDifficulty(prologue.state);
        const next = cycleOstrzeDifficulty(current);
        if (isDifficultyChangeBlockedByIronWill(prologue.state, current, next)) {
          const curProfile = getDifficultyProfile(current);
          modalUi.showToast(
            '🛡️ Żelazna Wola: nie można obniżyć poziomu trudności przy nienaruszonej pieczęci!',
            'info'
          );
          return curProfile.label;
        }
        setOstrzeDifficulty(prologue.state, next);
        engine.applyDifficultyScalingToLoadedEnemies();
        performSave(true);
        const profile = getDifficultyProfile(next);
        modalUi.showToast(`⚔️ Poziom trudności: ${profile.label} (${profile.shortDesc}).`, 'info');
        refreshUi();
        return profile.label;
      },
      timedStrikeEnabled: isTimedStrikeEnabled(prologue.state),
      languageLabel: getLanguageDisplayLabel(getActiveLanguage()),
      onToggleLanguage: async () => {
        const next = getActiveLanguage() === 'pl' ? 'en' : 'pl';
        await applyLanguageToOriginData(ORIGIN_DATA, next);
        const label = getLanguageDisplayLabel(next);
        modalUi.showToast(
          next === 'en'
            ? '🌐 Language switched to English (origin/data/lang/en).'
            : '🌐 Język przełączony na Polski (PL).',
          'info'
        );
        engine.syncFromOstrzeState(prologue.state, prologue.data);
        refreshActiveChapterUi();
        refreshUi();
        return label;
      },
      onToggleTimedStrike: () => {
        const next = !isTimedStrikeEnabled(prologue.state);
        setTimedStrikeEnabled(prologue.state, next);
        performSave(true);
        modalUi.showToast(
          next
            ? '⚡ Aktywny Cios (QTE): Włączony — pasek rytmu przy [2] i [R].'
            : '⚡ Aktywny Cios (QTE): Wyłączony — czysto turowe wykonanie [2] i [R].',
          'info'
        );
        refreshUi();
        return next;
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
      onLoad: () => {
        if (isIronWillIntact(prologue.state)) {
          modalUi.showToast(
            '🛡️ Żelazna Wola: ręczne wczytywanie zapisu jest zablokowane w Trybie Honorowym.',
            'info'
          );
          return;
        }
        performLoad();
      },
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
    onStealthToggled: () => {
      refreshUi();
    },
    onCombatTargetSelected: () => {
      refreshUi();
    },
    onEscapeNoModal: openPauseMenu,
    isExternalModalOpen: () => modalUi.hasOpenModal() || floatingControls.isDrawerOpen(),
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

  const floatingControls = new FloatingControlsController({
    engine,
    sceneView,
    modalUi,
    state: prologue.state,
    hudRoot,
    isShowcase3DMode,
    onRefreshUi: refreshUi,
    onOpenCharacterSheet: (tab) => openCharacterSheetModal(tab),
    onOpenWorldMap: openWorldMapOrTravel,
    onOpenCampfire: openCampfirePanel,
    onOpenPauseMenu: openPauseMenu,
    onToggleChronicle: () => hud.toggleChronicleExpanded()
  });

  let lastStealthActiveState = Boolean(engine.isStealthActive);
  syncHelpFabAndTips = () => {
    const { pendingLvlPts, isPureShowcase } = floatingControls.sync();

    if (engine.isStealthActive !== lastStealthActiveState) {
      lastStealthActiveState = engine.isStealthActive;
      ostrzeAudio.playStealthToggleSfx(engine.isStealthActive);
    }
    if (engine.isStealthActive) {
      onboarding.completeTip('first_stealth_zone');
    }
    if (sceneView.isHighlightPinned) {
      onboarding.completeTip('yard_controls');
    }

    const hasLootedItems = prologue.state.inventory.items.some((item) => item.qty > 0);
    const isStealthZone =
      isDungeonLocation(engine.map) &&
      engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive);
    onboarding.sync({
      visible: !isPureShowcase && !modalUi.hasOpenModal() && !isDevMode,
      inCombat: engine.combatState.active,
      hasCharacter: Boolean(prologue.state.character),
      hasPendingLevelUp: pendingLvlPts > 0,
      hasLootedItems,
      isFirstYard: engine.activeCustomSceneId === 'brzezina_dziedziniec',
      isStealthZone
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

  const keyboardShortcuts = new KeyboardShortcutsController({
    engine,
    sceneView,
    modalUi,
    combatFeelOverlay,
    combatTargetOverlay,
    state: prologue.state,
    hudRoot,
    isDevMode,
    isShowcase3DMode,
    isDrawerOpen: () => floatingControls.isDrawerOpen(),
    onRefreshUi: refreshUi,
    onOpenCharacterSheet: (tab) => openCharacterSheetModal(tab),
    onOpenWorldMap: openWorldMapOrTravel,
    onSetShowcaseHeroModel: setShowcaseHeroModel
  });

  combatTargetOverlay.onRequestManeuver = (targetId) => {
    keyboardShortcuts.launchTimedManeuver(targetId);
  };
  combatTargetOverlay.onUiMutated = () => {
    refreshUi();
  };

  if (getActiveLanguage() === 'en') {
    await applyLanguageToOriginData(ORIGIN_DATA, 'en');
  }

  if (isDevMode) {
    devShowcaseController.mountDevPhenomenonBar();
    devPhenomenonSelect = devShowcaseController.getDevPhenomenonSelect();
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
          ? () =>
              applyLoadedPayload(existingSave).then((ok) => {
                if (ok) {
                  modalUi.showToast('Wczytano zapis gry.', 'success');
                }
                return ok;
              })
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

  const ambientWorldLoop = new AmbientWorldLoop({
    engine,
    state: prologue.state,
    data: prologue.data,
    isDevMode,
    hasOpenModal: () => modalUi.hasOpenModal(),
    onCraftSpark: (x, y, z) => {
      if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
      sceneView.spawnParrySparks(x, y, z + 0.85);
    },
    onExplorerSenseHint: (sense) => {
      if (typeof window !== 'undefined' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        sceneView.spawnParrySparks(sense.x, sense.y, sense.z + 0.65);
      }
      ostrzeAudio.playUiClick();
    }
  });
  ambientWorldLoop.start();

  const tryBackgroundAutosave = (): void => {
    if (
      isDevMode ||
      !prologue.state.character ||
      engine.combatState.active ||
      modalUi.hasBlockingModalForSave()
    ) {
      return;
    }
    performSave(true);
  };
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.visibilityState === 'hidden') {
        tryBackgroundAutosave();
        ostrzeAudio.suspendForBackground();
        CombatAudioEngine.getInstance().suspend();
      } else if (document.visibilityState === 'visible') {
        ostrzeAudio.resumeFromBackground();
        CombatAudioEngine.getInstance().resume();
      }
    },
    { signal: lifecycleAbort.signal }
  );
  window.addEventListener('pagehide', tryBackgroundAutosave, { signal: lifecycleAbort.signal });
  window.addEventListener(
    'offline',
    () => {
      modalUi.showToast('Tryb offline — gra i zapisy działają lokalnie w przeglądarce.', 'info');
    },
    { signal: lifecycleAbort.signal }
  );
  window.addEventListener(
    'online',
    () => {
      modalUi.showToast('Połączenie sieciowe zostało przywrócone.', 'success');
    },
    { signal: lifecycleAbort.signal }
  );

  const viteHot = (import.meta as ImportMeta & { hot?: { dispose: (cb: () => void) => void } }).hot;
  viteHot?.dispose(() => {
    lifecycleAbort.abort();
    ambientWorldLoop.dispose();
    floatingControls.dispose();
    keyboardShortcuts.dispose();
    devShowcaseController.dispose();
    chronicleUx.dispose();
    phenomenonOverlay.destroy();
    combatFeelOverlay.destroy();
    combatTargetOverlay.destroy();
    onboarding.destroy();
    loadingCurtain.destroy();
    modalUi.destroy();
    hud?.destroy();
    sceneView.destroy();
    hoverActionPill.remove();
    statusVignette.remove();
    document.body.classList.remove('hud-elevated');
  });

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
