import type { IsoSceneView } from '@ulf/renderer/isoSceneView';
import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import type { OstrzeGameState } from '../data/originTypes';
import { MODEL_SHOWCASE_SCENE_ID } from '../maps/modelShowcaseMap';
import { isUlfgrodLocation } from '../rules/travel';
import type { OstrzeModalUi } from '../ui/OstrzeModalUi';

export interface FloatingControlsControllerDeps {
  engine: OstrzeEngineState;
  sceneView: IsoSceneView;
  modalUi: OstrzeModalUi;
  state: OstrzeGameState;
  hudRoot: HTMLElement;
  isShowcase3DMode: boolean;
  onRefreshUi: () => void;
  onOpenCharacterSheet: (initialTab?: 'stats' | 'gear' | 'bestiary' | 'journal') => void;
  onOpenWorldMap: () => void;
  onOpenCampfire: () => void;
  onOpenPauseMenu: () => void;
  onToggleChronicle: () => void;
}

/**
 * Owns the desktop/tablet floating action buttons (?, ✦, ⌖, ⛶, ⚔️) and the dedicated phone
 * touch shell (top-corner HP/location pill, 3-button bottom-right thumb cluster, and ☰ drawer).
 */
export class FloatingControlsController {
  private readonly deps: FloatingControlsControllerDeps;
  private readonly abortController = new AbortController();
  private readonly helpFab: HTMLButtonElement;
  private readonly highlightFab: HTMLButtonElement;
  private readonly recenterFab: HTMLButtonElement;
  private readonly fullscreenFab: HTMLButtonElement;
  private readonly attackFab: HTMLButtonElement;
  private readonly mobileShell: HTMLDivElement;
  private readonly mobileThumbCluster: HTMLDivElement;
  private readonly mobileDrawerBackdrop: HTMLDivElement;
  private isMobileDrawerOpen = false;
  private disposed = false;

  constructor(deps: FloatingControlsControllerDeps) {
    this.deps = deps;
    const { signal } = this.abortController;

    this.helpFab = document.createElement('button');
    this.helpFab.type = 'button';
    this.helpFab.className = 'ostrze-help-fab';
    this.helpFab.setAttribute('data-action', 'open-help-modal');
    this.helpFab.setAttribute('aria-label', 'Pomoc i sterowanie [F1]');
    this.helpFab.title = 'Pomoc i sterowanie [F1 / ?]';
    this.helpFab.textContent = '?';
    this.helpFab.addEventListener(
      'click',
      () => {
        if (this.deps.modalUi.isHelpModalOpen()) {
          this.deps.modalUi.closeHelpModal();
        } else if (!this.deps.modalUi.hasOpenModal()) {
          this.deps.modalUi.showHelpModal('controls', () => this.deps.onRefreshUi());
        }
        this.deps.onRefreshUi();
      },
      { signal }
    );
    document.body.appendChild(this.helpFab);

    this.highlightFab = document.createElement('button');
    this.highlightFab.type = 'button';
    this.highlightFab.className = 'ostrze-highlight-fab';
    this.highlightFab.setAttribute('data-action', 'toggle-highlight-interactives');
    this.highlightFab.setAttribute('aria-label', 'Podświetl obiekty i NPC [Alt]');
    this.highlightFab.setAttribute('aria-pressed', 'false');
    this.highlightFab.title = 'Podświetl interaktywne obiekty, skrzynie, zioła i NPC [Alt]';
    this.highlightFab.textContent = '✦';
    this.highlightFab.addEventListener(
      'click',
      () => {
        if (this.deps.engine.combatState.active || this.deps.modalUi.hasOpenModal()) return;
        ostrzeAudio.playUiClick();
        this.deps.sceneView.isHighlightPinned = !this.deps.sceneView.isHighlightPinned;
        this.deps.onRefreshUi();
      },
      { signal }
    );
    document.body.appendChild(this.highlightFab);

    this.recenterFab = document.createElement('button');
    this.recenterFab.type = 'button';
    this.recenterFab.className = 'ostrze-recenter-fab';
    this.recenterFab.setAttribute('data-action', 'recenter-camera');
    this.recenterFab.setAttribute('aria-label', 'Wycentruj kamerę na bohaterze [F]');
    this.recenterFab.title = 'Wycentruj kamerę na bohaterze [F / Home]';
    this.recenterFab.textContent = '⌖';
    this.recenterFab.addEventListener(
      'click',
      () => {
        if (this.deps.modalUi.hasOpenModal()) return;
        ostrzeAudio.playUiClick();
        this.deps.sceneView.centerCameraOnPlayer();
      },
      { signal }
    );
    document.body.appendChild(this.recenterFab);

    this.fullscreenFab = document.createElement('button');
    this.fullscreenFab.type = 'button';
    this.fullscreenFab.className = 'ostrze-fullscreen-fab';
    this.fullscreenFab.setAttribute('data-action', 'toggle-fullscreen');
    this.fullscreenFab.setAttribute('aria-label', 'Pełny ekran');
    this.fullscreenFab.setAttribute('aria-pressed', 'false');
    this.fullscreenFab.title = 'Przełącz pełny ekran (ukrywa pasek przeglądarki na telefonie)';
    this.fullscreenFab.textContent = '⛶';
    this.fullscreenFab.addEventListener(
      'click',
      () => {
        ostrzeAudio.playUiClick();
        if (document.fullscreenElement) {
          void document.exitFullscreen?.().catch(() => {});
        } else {
          void document.documentElement.requestFullscreen?.().catch(() => {});
        }
      },
      { signal }
    );
    document.addEventListener(
      'fullscreenchange',
      () => {
        const isFs = Boolean(document.fullscreenElement);
        this.fullscreenFab.classList.toggle('is-active', isFs);
        this.fullscreenFab.setAttribute('aria-pressed', isFs ? 'true' : 'false');
      },
      { signal }
    );
    document.body.appendChild(this.fullscreenFab);

    this.attackFab = document.createElement('button');
    this.attackFab.type = 'button';
    this.attackFab.className = 'ostrze-attack-fab';
    this.attackFab.setAttribute('data-action', 'toggle-attack-mode');
    this.attackFab.setAttribute('aria-label', 'Tryb ataku z eksploracji [A]');
    this.attackFab.title = 'Inicjuj walkę z zaskoczenia [A] lub kliknij PPM na wroga';
    this.attackFab.textContent = '⚔️ Atakuj [A]';
    this.attackFab.addEventListener(
      'click',
      () => {
        if (this.deps.engine.combatState.active || this.deps.modalUi.hasOpenModal()) return;
        this.deps.sceneView.explorationAttackMode = !this.deps.sceneView.explorationAttackMode;
        this.deps.onRefreshUi();
      },
      { signal }
    );
    document.body.appendChild(this.attackFab);

    // Dedicated Mobile Touch Shell (clean 2-corner exploration HUD + thumb cluster + slide-over ☰ Menu Drawer)
    this.mobileShell = document.createElement('div');
    this.mobileShell.className = 'ostrze-mobile-shell';
    this.mobileShell.innerHTML = `
      <button type="button" class="ostrze-mobile-status-pill" data-action="mobile-open-char" aria-label="Karta postaci">
        <span class="ostrze-mobile-hp-bar"><span class="ostrze-mobile-hp-fill"></span><span class="ostrze-mobile-hp-text"></span></span>
        <span class="ostrze-mobile-loc-name"></span>
        <span class="ostrze-mobile-status-badges" aria-live="polite"></span>
      </button>
      <div class="ostrze-mobile-top-right">
        <button type="button" class="ostrze-mobile-menu-btn" data-action="toggle-mobile-drawer" aria-expanded="false" aria-label="Menu gry">☰</button>
      </div>
    `;
    document.body.appendChild(this.mobileShell);

    this.mobileThumbCluster = document.createElement('div');
    this.mobileThumbCluster.className = 'ostrze-mobile-thumb-cluster';
    this.mobileThumbCluster.setAttribute('role', 'toolbar');
    this.mobileThumbCluster.setAttribute('aria-label', 'Szybkie akcje dotykowe');
    this.mobileThumbCluster.innerHTML = `
      <button type="button" class="ostrze-mobile-thumb-btn" data-mobile-thumb-action="highlight" aria-label="Podświetl etykiety" aria-pressed="false" title="Podświetl etykiety [Alt]">✦</button>
      <button type="button" class="ostrze-mobile-thumb-btn" data-mobile-thumb-action="stealth" aria-label="Skradanie" aria-pressed="false" title="Skradanie [C]">👁️</button>
      <button type="button" class="ostrze-mobile-thumb-btn" data-mobile-thumb-action="recenter" aria-label="Wycentruj kamerę" title="Wycentruj kamerę">⌖</button>
    `;
    document.body.appendChild(this.mobileThumbCluster);

    this.mobileThumbCluster
      .querySelectorAll<HTMLButtonElement>('[data-mobile-thumb-action]')
      .forEach((btn) => {
        btn.addEventListener(
          'click',
          () => {
            if (this.deps.modalUi.hasOpenModal() || this.deps.engine.combatState.active) return;
            const act = btn.dataset.mobileThumbAction;
            ostrzeAudio.playUiClick();
            if (act === 'highlight') {
              this.deps.sceneView.isHighlightPinned = !this.deps.sceneView.isHighlightPinned;
            } else if (act === 'stealth') {
              this.deps.engine.toggleStealth();
            } else if (act === 'recenter') {
              this.deps.sceneView.centerCameraOnPlayer();
            }
            this.deps.onRefreshUi();
          },
          { signal }
        );
      });

    this.mobileDrawerBackdrop = document.createElement('div');
    this.mobileDrawerBackdrop.className = 'ostrze-mobile-drawer-backdrop';
    this.mobileDrawerBackdrop.style.display = 'none';
    this.mobileDrawerBackdrop.innerHTML = `
      <aside class="ostrze-mobile-drawer" role="dialog" aria-label="Menu mobilne">
        <div class="ostrze-mobile-drawer-head">
          <span class="ostrze-mobile-drawer-title">Menu Ostrza</span>
          <button type="button" class="ostrze-mobile-drawer-close" data-mobile-drawer-action="close" aria-label="Zamknij menu">✕</button>
        </div>
        <div class="ostrze-mobile-drawer-section-label">Rozgrywka</div>
        <div class="ostrze-mobile-drawer-grid">
          <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="char">📜 Postać</button>
          <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="gear">🎒 Ekwipunek</button>
          <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="journal">📖 Dziennik</button>
          <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="bestiary">🐺 Bestiariusz</button>
          <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="map">🗺️ Mapa</button>
          <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="camp">🔥 Obóz</button>
          <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="stealth">👁️ Skradanie</button>
          <button type="button" class="ostrze-mobile-drawer-btn" data-mobile-drawer-action="attack">⚔️ Tryb ataku</button>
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
    document.body.appendChild(this.mobileDrawerBackdrop);

    this.mobileShell.querySelector('[data-action="mobile-open-char"]')?.addEventListener(
      'click',
      () => {
        if (this.deps.modalUi.hasOpenModal()) return;
        ostrzeAudio.playUiClick();
        this.setMobileDrawerOpen(false);
        this.deps.onOpenCharacterSheet('stats');
      },
      { signal }
    );

    this.mobileShell.querySelector('[data-action="toggle-mobile-drawer"]')?.addEventListener(
      'click',
      () => {
        if (this.deps.modalUi.hasOpenModal()) return;
        ostrzeAudio.playUiClick();
        this.setMobileDrawerOpen(!this.isMobileDrawerOpen);
        this.deps.onRefreshUi();
      },
      { signal }
    );

    this.mobileDrawerBackdrop.addEventListener(
      'click',
      (e) => {
        if (e.target === this.mobileDrawerBackdrop) {
          this.setMobileDrawerOpen(false);
        }
      },
      { signal }
    );

    if (typeof window !== 'undefined') {
      window.addEventListener(
        'keydown',
        (e) => {
          if (e.key === 'Escape' && this.isMobileDrawerOpen) {
            e.stopImmediatePropagation();
            this.setMobileDrawerOpen(false);
            this.deps.onRefreshUi();
          }
        },
        { signal }
      );
    }

    this.mobileDrawerBackdrop
      .querySelectorAll<HTMLButtonElement>('[data-mobile-drawer-action]')
      .forEach((btn) => {
        btn.addEventListener(
          'click',
          () => {
            const act = btn.dataset.mobileDrawerAction;
            ostrzeAudio.playUiClick();
            if (act === 'close') {
              this.setMobileDrawerOpen(false);
            } else if (act === 'char') {
              this.setMobileDrawerOpen(false);
              this.deps.onOpenCharacterSheet('stats');
            } else if (act === 'gear') {
              this.setMobileDrawerOpen(false);
              this.deps.onOpenCharacterSheet('gear');
            } else if (act === 'journal') {
              this.setMobileDrawerOpen(false);
              this.deps.onOpenCharacterSheet('journal');
            } else if (act === 'bestiary') {
              this.setMobileDrawerOpen(false);
              this.deps.onOpenCharacterSheet('bestiary');
            } else if (act === 'attack') {
              const hasHostile = this.deps.engine.npcs.some(
                (n) => n.combat?.isHostile && n.combat.isAlive
              );
              if (!this.deps.engine.combatState.active && hasHostile) {
                this.deps.sceneView.explorationAttackMode =
                  !this.deps.sceneView.explorationAttackMode;
              }
              this.setMobileDrawerOpen(false);
              this.deps.onRefreshUi();
            } else if (act === 'map') {
              this.setMobileDrawerOpen(false);
              if (!this.deps.engine.combatState.active) {
                this.deps.onOpenWorldMap();
              }
            } else if (act === 'camp') {
              this.setMobileDrawerOpen(false);
              if (!this.deps.engine.combatState.active) {
                this.deps.onOpenCampfire();
              }
            } else if (act === 'stealth') {
              if (!this.deps.engine.combatState.active) {
                this.deps.engine.toggleStealth();
              }
              this.setMobileDrawerOpen(false);
              this.deps.onRefreshUi();
            } else if (act === 'chronicle') {
              this.setMobileDrawerOpen(false);
              this.deps.onToggleChronicle();
            } else if (act === 'highlight') {
              this.deps.sceneView.isHighlightPinned = !this.deps.sceneView.isHighlightPinned;
              this.deps.onRefreshUi();
            } else if (act === 'recenter') {
              this.deps.sceneView.centerCameraOnPlayer();
              this.setMobileDrawerOpen(false);
            } else if (act === 'rot-ccw') {
              this.deps.sceneView.rotateCamera(-1);
              this.deps.onRefreshUi();
            } else if (act === 'rot-cw') {
              this.deps.sceneView.rotateCamera(1);
              this.deps.onRefreshUi();
            } else if (act === 'fullscreen') {
              if (document.fullscreenElement) {
                void document.exitFullscreen?.().catch(() => {});
              } else {
                void document.documentElement.requestFullscreen?.().catch(() => {});
              }
              this.setMobileDrawerOpen(false);
            } else if (act === 'pause') {
              this.setMobileDrawerOpen(false);
              this.deps.onOpenPauseMenu();
            } else if (act === 'help') {
              this.setMobileDrawerOpen(false);
              this.deps.modalUi.showHelpModal('controls', () => this.deps.onRefreshUi());
              this.deps.onRefreshUi();
            }
          },
          { signal }
        );
      });
  }

  public isDrawerOpen(): boolean {
    return this.isMobileDrawerOpen;
  }

  public setMobileDrawerOpen(open: boolean): void {
    this.isMobileDrawerOpen = open;
    this.mobileDrawerBackdrop.style.display = open ? 'flex' : 'none';
    this.mobileDrawerBackdrop.classList.toggle('is-open', open);
    const menuBtn = this.mobileShell.querySelector<HTMLButtonElement>(
      '[data-action="toggle-mobile-drawer"]'
    );
    if (menuBtn) {
      menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
  }

  public sync(): { pendingLvlPts: number; isPureShowcase: boolean } {
    const { engine, sceneView, modalUi, state, hudRoot, isShowcase3DMode } = this.deps;

    // Keep hero-card character sheet shortcut label consistent with Ostrze [K] tips
    hudRoot.querySelectorAll<HTMLButtonElement>('.hero-card button').forEach((btn) => {
      if (btn.textContent && btn.textContent.includes('Postać [I]')) {
        btn.textContent = btn.textContent.replace('Postać [I]', 'Postać [K]');
      }
    });

    const isPureShowcase = isShowcase3DMode && engine.activeCustomSceneId === MODEL_SHOWCASE_SCENE_ID;
    const hideFab = isPureShowcase || engine.combatState.active || modalUi.hasOpenModal();
    this.helpFab.style.display = hideFab ? 'none' : 'inline-flex';
    this.highlightFab.style.display = hideFab ? 'none' : 'inline-flex';
    this.highlightFab.classList.toggle('is-active', sceneView.isHighlightPinned);
    this.highlightFab.setAttribute('aria-pressed', sceneView.isHighlightPinned ? 'true' : 'false');
    this.recenterFab.style.display = hideFab ? 'none' : 'inline-flex';
    const canFullscreen = Boolean(
      document.fullscreenEnabled && document.documentElement.requestFullscreen
    );
    this.fullscreenFab.style.display = !hideFab && canFullscreen ? 'inline-flex' : 'none';
    const isFs = Boolean(document.fullscreenElement);
    this.fullscreenFab.classList.toggle('is-active', isFs);
    this.fullscreenFab.setAttribute('aria-pressed', isFs ? 'true' : 'false');

    const hasLivingHostile = engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive);
    if (hideFab || !hasLivingHostile) {
      sceneView.explorationAttackMode = false;
    }
    this.attackFab.style.display = !hideFab && hasLivingHostile ? 'inline-flex' : 'none';
    this.attackFab.classList.toggle('is-active', sceneView.explorationAttackMode);
    document.body.classList.toggle('ostrze-attack-cursor', sceneView.explorationAttackMode);

    if ((modalUi.hasOpenModal() || engine.combatState.active) && this.isMobileDrawerOpen) {
      this.setMobileDrawerOpen(false);
    }
    this.mobileShell.classList.toggle('is-hidden', hideFab);
    this.mobileThumbCluster.classList.toggle('is-hidden', hideFab);

    const thumbHighlightBtn = this.mobileThumbCluster.querySelector<HTMLButtonElement>(
      '[data-mobile-thumb-action="highlight"]'
    );
    if (thumbHighlightBtn) {
      thumbHighlightBtn.classList.toggle('is-active', sceneView.isHighlightPinned);
      thumbHighlightBtn.setAttribute('aria-pressed', sceneView.isHighlightPinned ? 'true' : 'false');
    }
    const thumbStealthBtn = this.mobileThumbCluster.querySelector<HTMLButtonElement>(
      '[data-mobile-thumb-action="stealth"]'
    );
    if (thumbStealthBtn) {
      thumbStealthBtn.classList.toggle('is-active', engine.isStealthActive);
      thumbStealthBtn.setAttribute('aria-pressed', engine.isStealthActive ? 'true' : 'false');
    }

    const hpCur = engine.player.combat?.hp ?? 0;
    const hpMax = Math.max(1, engine.player.combat?.maxHp ?? 1);
    const hpPct = Math.max(0, Math.min(100, Math.round((hpCur / hpMax) * 100)));
    const hpFillEl = this.mobileShell.querySelector<HTMLElement>('.ostrze-mobile-hp-fill');
    const hpTextEl = this.mobileShell.querySelector<HTMLElement>('.ostrze-mobile-hp-text');
    const locNameEl = this.mobileShell.querySelector<HTMLElement>('.ostrze-mobile-loc-name');
    const badgesEl = this.mobileShell.querySelector<HTMLElement>('.ostrze-mobile-status-badges');
    const menuBtnEl = this.mobileShell.querySelector<HTMLButtonElement>(
      '[data-action="toggle-mobile-drawer"]'
    );
    if (hpFillEl) hpFillEl.style.width = `${hpPct}%`;
    if (hpTextEl) hpTextEl.textContent = `${hpCur}/${hpMax}`;
    if (locNameEl) locNameEl.textContent = engine.map.name;
    if (badgesEl) {
      const badgeParts: string[] = [];
      if (engine.isStealthActive) {
        badgeParts.push('<span class="ostrze-mobile-badge is-stealth" title="Skradanie aktywne">👁️</span>');
      }
      const activeLocationId = engine.activeCustomSceneId ?? engine.map.id ?? state.world.location;
      const ulfgrodAlert = isUlfgrodLocation(activeLocationId)
        ? Math.max(0, Math.min(3, Math.floor(state.vars.ulfgrod_patrol_alert ?? 0)))
        : 0;
      if (ulfgrodAlert > 0) {
        badgeParts.push(
          `<span class="ostrze-mobile-badge is-alert" title="Alarm patroli w Ulfgrodzie">🚨 ${ulfgrodAlert}/3</span>`
        );
      }
      badgesEl.innerHTML = badgeParts.join('');
    }

    const chMeta = state.character;
    const pendingLvlPts = chMeta
      ? chMeta.freeAttributePoints + chMeta.freeSkillPoints + chMeta.freePerkPicks
      : 0;
    if (menuBtnEl) {
      menuBtnEl.classList.toggle('has-badge', pendingLvlPts > 0);
      menuBtnEl.dataset.badge = pendingLvlPts > 0 ? `+${pendingLvlPts}` : '';
    }
    this.mobileDrawerBackdrop
      .querySelector<HTMLButtonElement>('[data-mobile-drawer-action="highlight"]')
      ?.classList.toggle('is-active', sceneView.isHighlightPinned);
    this.mobileDrawerBackdrop
      .querySelector<HTMLButtonElement>('[data-mobile-drawer-action="stealth"]')
      ?.classList.toggle('is-active', engine.isStealthActive);
    const drawerAttackBtn = this.mobileDrawerBackdrop.querySelector<HTMLButtonElement>(
      '[data-mobile-drawer-action="attack"]'
    );
    if (drawerAttackBtn) {
      drawerAttackBtn.disabled = !hasLivingHostile;
      drawerAttackBtn.classList.toggle('is-active', sceneView.explorationAttackMode);
    }
    const drawerFsBtn = this.mobileDrawerBackdrop.querySelector<HTMLButtonElement>(
      '[data-mobile-drawer-action="fullscreen"]'
    );
    if (drawerFsBtn) {
      drawerFsBtn.style.display = canFullscreen ? '' : 'none';
      drawerFsBtn.classList.toggle('is-active', Boolean(document.fullscreenElement));
    }

    return { pendingLvlPts, isPureShowcase };
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.abortController.abort();
    document.body.classList.toggle('ostrze-attack-cursor', false);
    this.helpFab.remove();
    this.highlightFab.remove();
    this.recenterFab.remove();
    this.fullscreenFab.remove();
    this.attackFab.remove();
    this.mobileShell.remove();
    this.mobileThumbCluster.remove();
    this.mobileDrawerBackdrop.remove();
  }
}
