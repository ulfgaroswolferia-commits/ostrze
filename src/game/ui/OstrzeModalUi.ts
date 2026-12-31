import { getPixArtMeta, onPixArtLoaded } from '../assets/pixArt';
import { resolvePainterlyPortraitUrl } from '../assets/painterlyPortraits';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import type {
  AttributeId,
  ClassId,
  OriginGameData,
  OstrzeGameState,
  SkillId
} from '../data/originTypes';
import type { SeededRng } from '../rules/dice';
import {
  type ActiveOstrzeDialogue,
  getOstrzeDialogueView
} from '../rules/dialogueEngine';
import {
  canSellItemToShop,
  getMergedShopStock,
  getShopBuyPrice,
  hasWolaShopDiscount,
  getShopMerchantPortraitId,
  sellAllTrophiesToShop,
  sellInventoryItemToShop,
  summarizeSellableTrophies
} from '../rules/shopEconomy';
import {
  canSalvageGearItem,
  canUpgradeGear,
  formatUpgradedItemName,
  getGearUpgradeTier,
  isSmithShop,
  isUpgradeableGear,
  salvageGearItem,
  STEEL_SCRAP_ITEM_ID,
  upgradeGearItem
} from '../rules/blacksmithing';
import {
  classifyInventoryItem,
  filterAndSortInventoryEntries,
  INVENTORY_SORT_META,
  type InventoryCategoryFilter,
  type InventorySortMode
} from '../rules/inventoryFilter';
import { isItemUpgradeForState, renderItemStatPillsHtml } from '../rules/itemComparison';
import { getStats } from '../rules/stats';
import { wouldExceedHardCarryLimit } from '../rules/encumbrance';
import {
  ALL_SHRINE_EFFECT_IDS,
  SLAVIC_SHRINE_BLESSINGS,
  getShrineAvailability,
  getShrineBlessingByEffectId,
  type ShrineDeityId
} from '../rules/slavicShrines';
import { getWorldAtmosphere } from '../rules/worldCycle';
import { escapeHtml } from './escapeHtml';
import { mountModalCard } from './mountModalCard';
import {
  INVENTORY_FILTER_META,
  renderSlavicIcon,
  SLAVIC_ORNAMENT_SVG,
  type SlavicIconId
} from './slavicIcons';
import { renderStoryVistaBannerHtml } from './storyVistaBanner';
import type { CampfireModalOptions } from './views/CampfireView';
import type { OstrzeDifficultyId } from '../rules/difficulty';
import {
  buildInitialCreatorAttrs,
  renderCharacterCreatorView
} from './views/CharacterCreatorView';
import {
  type CharacterSheetTab,
  hasUnspentPickablePerk,
  renderCharacterSheetView,
  resetCharacterSheetUiState
} from './views/CharacterSheetView';
import {
  formatDialogueProseHtml,
  renderDialogueView
} from './views/DialogueView';
import type { HelpModalTab } from './views/HelpModalView';
import type { CampaignSummaryOptions } from './views/CampaignSummaryView';
import type { PauseMenuOptions } from './views/PauseMenuView';
import type { CreditsLicenseTab } from './views/CreditsLicenseView';
import { renderHubPanelView, type HubPanelViewHost } from './views/HubPanelView';
import { renderLoginGateView } from './views/LoginGateView';
import { renderShopView, type ShopViewHost } from './views/ShopView';
import {
  renderPointOfNoReturnView,
  type PointOfNoReturnOptions
} from './views/PointOfNoReturnView';
import {
  renderEpilogueSlidesView,
  type EpilogueSlidesOptions
} from './views/EpilogueSlidesView';
import type { WorldMapEncounterPreview } from './views/WorldMapView';
import type { AuthSession } from '../auth/authService';

const LAZY_VIEW_IN_FLIGHT = new Map<string, Promise<unknown>>();
let cachedCampfireView: typeof import('./views/CampfireView') | null = null;
let cachedHelpModalView: typeof import('./views/HelpModalView') | null = null;
let cachedCampaignSummaryView: typeof import('./views/CampaignSummaryView') | null = null;
let cachedPauseMenuView: typeof import('./views/PauseMenuView') | null = null;
let cachedCreditsLicenseView: typeof import('./views/CreditsLicenseView') | null = null;
let cachedWorldMapView: typeof import('./views/WorldMapView') | null = null;

export interface ShrineModalOptions {
  shrineName: string;
  onSelectDeity: (deityId: ShrineDeityId) => void;
  onClosed?: () => void;
}

export interface NarrativeCardData {
  title: string;
  subtitle?: string;
  stepLabel?: string;
  artId?: string;
  text: string;
  buttonLabel?: string;
  onContinue: () => void;
  skipLabel?: string;
  onSkip?: () => void;
}

export interface TravelDestinationEntry {
  id: string;
  name: string;
  subtitle: string;
  travelMinutes: number;
  isCurrent: boolean;
}

export interface HubPanelData {
  title: string;
  statusLine: string;
  questsLine: string;
  focusTargetId?: string;
  actions: Array<{ id: string; label: string; disabled?: boolean; alert?: boolean; onClick: () => void }>;
}

export interface NoticeBoardEntry {
  id: string;
  title: string;
  author: string;
  reward: string;
  body: string;
  actionLabel?: string;
  actionDisabled?: boolean;
  onAction?: () => void;
}

export interface WelcomeScreenData {
  initialName?: string;
  hasSave: boolean;
  savedSummary?: string;
  onStartNew: (playerName: string) => void;
  onContinue?: () => void | boolean | Promise<boolean | void>;
  onOpenImportKey?: () => void;
  onOpenCredits?: () => void;
}

let activeModalUi: OstrzeModalUi | null = null;

const TOAST_TONE_ICON: Readonly<Record<'info' | 'gold' | 'success', SlavicIconId>> = {
  info: 'info',
  gold: 'star',
  success: 'check'
};

const TIME_OF_DAY_ICON: Readonly<Record<'swit' | 'dzien' | 'zmierzch' | 'noc', SlavicIconId>> = {
  swit: 'dawn',
  dzien: 'day',
  zmierzch: 'dusk',
  noc: 'night'
};

export class OstrzeModalUi {
  private readonly root: HTMLElement;
  private readonly hubRoot: HTMLElement;
  private readonly toastRoot: HTMLElement;
  private readonly abortController = new AbortController();
  private disposed = false;
  private readonly data: OriginGameData;
  private readonly state: OstrzeGameState;
  private readonly rng: SeededRng;

  private activeLoginGate: {
    onAuthenticated: (session: AuthSession) => void;
    onOpenCredits?: () => void;
  } | null = null;
  private activeCredits: { initialTab?: CreditsLicenseTab; onClosed?: () => void } | null = null;
  private activeWelcome: WelcomeScreenData | null = null;
  private activeSaveKey: {
    currentKey: string | null;
    onImport: (key: string) => boolean | string | Promise<boolean | string>;
    onClosed?: () => void;
  } | null = null;
  private activeNarrative: NarrativeCardData | null = null;
  private activeDialogue: ActiveOstrzeDialogue | null = null;
  private activeShop: { shopId: string; onClosed?: () => void } | null = null;
  private activeShopCategoryFilter: InventoryCategoryFilter = 'all';
  private activeShopSortMode: InventorySortMode = 'name';
  private activeShopTab: 'trade' | 'forge' = 'trade';
  private activeCharacterSheet: { onUpdated?: () => void } | null = null;
  private activeCharacterTab: CharacterSheetTab = 'stats';
  private characterSheetCloseGuard = false;
  private activeNoticeBoard: { entries: NoticeBoardEntry[]; onClosed?: () => void } | null = null;
  private activeTravel: {
    destinations: TravelDestinationEntry[];
    onSelect: (id: string) => void;
    onClosed?: () => void;
    readOnly?: boolean;
    currentLocationId?: string;
    onPreviewTravelEncounter?: (destId: string) => WorldMapEncounterPreview | null;
    cancelAnimation?: () => void;
  } | null = null;
  private hubPanel: HubPanelData | null = null;
  private hubCollapsed = false;
  private lastHubHtml = '';
  private isCombatActiveFn: (() => boolean) | null = null;
  private activeCampfire: CampfireModalOptions | null = null;
  private activeShrine: ShrineModalOptions | null = null;
  private activePointOfNoReturn: PointOfNoReturnOptions | null = null;
  private activeEpilogueSlides: EpilogueSlidesOptions | null = null;
  private activePauseMenu: PauseMenuOptions | null = null;
  private activeCampaignSummary: CampaignSummaryOptions | null = null;
  private activeHelp: { initialTab?: HelpModalTab; onClosed?: () => void } | null = null;
  private lastEscapeClosedAt = 0;
  public onOpenCampfire?: () => void;
  public onOpenLevelUp?: () => void;
  public onFocusObjectiveTarget?: (targetId: string) => void;
  private onDialogueClosed: (() => void) | null = null;
  private onDialogueFocusChange: ((speakerOrId: string | null) => void) | null = null;
  private onOpenShop: ((shopId: string) => void) | null = null;
  private creatorOpen = false;
  private onCreatorComplete: (() => void) | null = null;

  // Draft state for character creator
  private draftName = 'Mściwój';
  private draftClass: ClassId = 'miecz';
  private draftAttrs: Record<AttributeId, number>;
  private draftTagged: SkillId[] = ['sieczna', 'wymowa', 'skradanie'];
  private draftDifficulty: OstrzeDifficultyId | undefined = undefined;
  private draftIronWill = false;
  private creatorError: string | null = null;

  constructor(data: OriginGameData, state: OstrzeGameState, rng: SeededRng) {
    activeModalUi?.destroy();
    this.data = data;
    this.state = state;
    this.rng = rng;

    this.root = this.createOrReuseRoot('ostrze-overlay-root');
    this.hubRoot = this.createOrReuseRoot('ostrze-hub-root');
    this.toastRoot = this.createOrReuseRoot('ostrze-toast-root', 'ostrze-toast-stack');
    this.toastRoot.setAttribute?.('aria-live', 'polite');

    // Isolate pointer, mouse, and wheel events while any Ostrze modal overlay is open
    // (leave pointermove/mousemove bubbling so IsoSceneView's window handler immediately
    // clears hoveredWorldTile, edge-pan, and canvas cursor under BLOCKING_MODAL_SELECTOR)
    if (typeof this.root.addEventListener === 'function') {
      const { signal } = this.abortController;
      const isolateIfOverlayOpen = (e: Event): void => {
        if (this.root.querySelector('.ostrze-overlay')) {
          e.stopPropagation();
        }
      };
      this.root.addEventListener('pointerdown', isolateIfOverlayOpen, { signal });
      this.root.addEventListener('mousedown', isolateIfOverlayOpen, { signal });
      this.root.addEventListener(
        'wheel',
        (e) => {
          const overlay = this.root.querySelector<HTMLElement>('.ostrze-overlay');
          if (!overlay) return;
          e.stopPropagation();
          const candidates = [
            overlay.querySelector<HTMLElement>('.ostrze-help-body'),
            overlay.querySelector<HTMLElement>('.ostrze-cs-body'),
            overlay.querySelector<HTMLElement>('.ostrze-camp-grid'),
            overlay.querySelector<HTMLElement>('.ostrze-dialogue-speech-pane'),
            overlay.querySelector<HTMLElement>('.ostrze-dialogue-choices-pane'),
            overlay.querySelector<HTMLElement>('.ostrze-dialogue-body'),
            overlay.querySelector<HTMLElement>('.ostrze-card'),
            overlay
          ];
          const scrollTarget =
            candidates.find((el): el is HTMLElement => Boolean(el && el.scrollHeight > el.clientHeight)) ??
            overlay;
          if (scrollTarget && !scrollTarget.contains(e.target as Node)) {
            e.preventDefault();
            scrollTarget.scrollTop += e.deltaY;
          }
        },
        { passive: false, signal }
      );
    }

    this.draftAttrs = buildInitialCreatorAttrs(this.data);
    activeModalUi = this;

    const unsubPixArt = onPixArtLoaded(() => {
      if (!this.disposed && this.hasOpenModal()) {
        this.render();
      }
    });
    this.abortController.signal.addEventListener('abort', unsubPixArt);

    window.addEventListener(
      'keydown',
      (e) => {
        if (this.disposed) return;
        const target = e.target as HTMLElement | null;
        const isTyping =
          target &&
          (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

        if (!isTyping && this.activePauseMenu && e.ctrlKey && e.key.toLowerCase() === 's') {
          e.preventDefault();
          e.stopImmediatePropagation();
          this.activePauseMenu.onSave();
          return;
        }

        if (!isTyping && this.activeDialogue && /^[1-9]$/.test(e.key)) {
          const btn = this.root.querySelector<HTMLButtonElement>(
            `[data-shortcut="${e.key}"]:not(:disabled)`
          );
          if (btn) {
            e.preventDefault();
            btn.click();
            return;
          }
        }

        if (!isTyping && this.activeDialogue && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
          const enabledBtns = Array.from(
            this.root.querySelectorAll<HTMLButtonElement>('.ostrze-dialogue-opt:not(:disabled)')
          );
          if (enabledBtns.length > 0) {
            e.preventDefault();
            const currentIdx = enabledBtns.indexOf(document.activeElement as HTMLButtonElement);
            const delta = e.key === 'ArrowDown' ? 1 : -1;
            const nextIdx =
              currentIdx < 0
                ? delta > 0
                  ? 0
                  : enabledBtns.length - 1
                : (currentIdx + delta + enabledBtns.length) % enabledBtns.length;
            enabledBtns[nextIdx]?.focus();
            return;
          }
        }

        // Trap Tab/Shift+Tab focus inside open modal overlays so keyboard focus never escapes to background HUD
        if (e.key === 'Tab' && this.hasOpenModal()) {
          const overlay = this.root.querySelector<HTMLElement>('.ostrze-overlay');
          if (overlay) {
            const focusables = Array.from(
              overlay.querySelectorAll<HTMLElement>(
                'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
              )
            ).filter((el) => el.offsetParent !== null);
            if (focusables.length > 0) {
              const first = focusables[0];
              const last = focusables[focusables.length - 1];
              const active = document.activeElement as HTMLElement | null;
              if (e.shiftKey && (!active || active === first || !overlay.contains(active))) {
                e.preventDefault();
                last.focus();
                return;
              }
              if (!e.shiftKey && (!active || active === last || !overlay.contains(active))) {
                e.preventDefault();
                first.focus();
                return;
              }
            }
          }
        }

        if (
          !isTyping &&
          this.activeNarrative &&
          (e.key === 'Enter' || e.key === ' ') &&
          !target?.closest('button, a, [role="button"]')
        ) {
          const nextBtn = this.root.querySelector<HTMLButtonElement>('[data-action="narrative-next"]');
          if (nextBtn) {
            e.preventDefault();
            nextBtn.click();
            return;
          }
        }

        if (e.key !== 'Escape') return;
        if (this.activeCredits) {
          e.stopImmediatePropagation();
          const cb = this.activeCredits.onClosed;
          this.activeCredits = null;
          this.lastEscapeClosedAt = performance.now();
          this.render();
          cb?.();
          return;
        }
        if (this.activeLoginGate) {
          e.stopImmediatePropagation();
          return;
        }
        if (this.activeHelp) {
          e.stopImmediatePropagation();
          const cb = this.activeHelp.onClosed;
          this.activeHelp = null;
          this.lastEscapeClosedAt = performance.now();
          this.render();
          cb?.();
          return;
        }
        if (this.activeSaveKey) {
          e.stopImmediatePropagation();
          const cb = this.activeSaveKey.onClosed;
          this.activeSaveKey = null;
          this.lastEscapeClosedAt = performance.now();
          this.render();
          cb?.();
          return;
        }
        if (this.activeEpilogueSlides || this.activeCampaignSummary) {
          e.stopImmediatePropagation();
          return;
        }
        if (this.activePointOfNoReturn) {
          e.stopImmediatePropagation();
          const cb = this.activePointOfNoReturn.onCancel;
          this.activePointOfNoReturn = null;
          this.lastEscapeClosedAt = performance.now();
          this.render();
          cb?.();
          return;
        }
        if (this.activePauseMenu) {
          e.stopImmediatePropagation();
          const cb = this.activePauseMenu.onClosed;
          this.activePauseMenu = null;
          this.lastEscapeClosedAt = performance.now();
          this.render();
          cb?.();
          return;
        }
        if (this.activeWelcome || this.activeNarrative || this.creatorOpen) {
          e.stopImmediatePropagation();
          return;
        }
        if (this.activeCharacterSheet) {
          e.stopImmediatePropagation();
          this.lastEscapeClosedAt = performance.now();
          this.attemptCloseCharacterSheet();
        } else if (this.activeNoticeBoard) {
          e.stopImmediatePropagation();
          const cb = this.activeNoticeBoard.onClosed;
          this.activeNoticeBoard = null;
          this.lastEscapeClosedAt = performance.now();
          this.render();
          cb?.();
        } else if (this.activeCampfire) {
          e.stopImmediatePropagation();
          const cb = this.activeCampfire.onClosed;
          this.activeCampfire = null;
          this.lastEscapeClosedAt = performance.now();
          this.render();
          cb?.();
        } else if (this.activeShrine) {
          e.stopImmediatePropagation();
          const cb = this.activeShrine.onClosed;
          this.activeShrine = null;
          this.lastEscapeClosedAt = performance.now();
          this.render();
          cb?.();
        } else if (this.activeTravel) {
          e.stopImmediatePropagation();
          this.activeTravel.cancelAnimation?.();
          const cb = this.activeTravel.onClosed;
          this.activeTravel = null;
          this.lastEscapeClosedAt = performance.now();
          this.render();
          cb?.();
        } else if (this.activeShop) {
          e.stopImmediatePropagation();
          const cb = this.activeShop.onClosed;
          this.activeShop = null;
          this.lastEscapeClosedAt = performance.now();
          this.render();
          cb?.();
        } else if (this.activeDialogue) {
          e.stopImmediatePropagation();
          return;
        }
      },
      { signal: this.abortController.signal }
    );
  }

  private createOrReuseRoot(id: string, className?: string): HTMLElement {
    document.getElementById(id)?.remove();
    const el = document.createElement('div');
    el.id = id;
    if (className) {
      el.className = className;
    }
    document.body.appendChild(el);
    return el;
  }

  public destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.abortController.abort();
    this.root.remove();
    this.hubRoot.remove();
    this.toastRoot.remove();
    if (activeModalUi === this) {
      activeModalUi = null;
    }
  }

  public showLoginGate(opts: {
    onAuthenticated: (session: AuthSession) => void;
    onOpenCredits?: () => void;
  }): void {
    this.activeLoginGate = opts;
    this.render();
  }

  public showCreditsModal(initialTab: CreditsLicenseTab = 'credits', onClosed?: () => void): void {
    this.activeCredits = { initialTab, onClosed };
    this.render();
  }

  public isCreditsModalOpen(): boolean {
    return this.activeCredits !== null;
  }

  public isCinematicBackdropActive(): boolean {
    return Boolean(this.activeLoginGate || this.activeWelcome || this.activeNarrative);
  }

  /**
   * Returns true when a story/dialogue/transition modal is active and saving mid-sequence
   * would lose pending continuation callbacks (e.g. pre-combat narrative or road encounters).
   */
  public hasBlockingModalForSave(): boolean {
    return Boolean(
      this.activeLoginGate ||
        this.activeWelcome ||
        this.creatorOpen ||
        this.activeNarrative ||
        this.activeDialogue ||
        this.activePointOfNoReturn ||
        this.activeEpilogueSlides
    );
  }

  public showWelcome(welcome: WelcomeScreenData): void {
    this.activeWelcome = welcome;
    if (welcome.initialName) {
      this.draftName = welcome.initialName;
    }
    this.render();
  }

  public showSaveKeyModal(
    currentKey: string | null,
    onImport: (key: string) => boolean | string | Promise<boolean | string>,
    onClosed?: () => void
  ): void {
    this.activeSaveKey = { currentKey, onImport, onClosed };
    this.render();
  }

  public setCombatChecker(fn: () => boolean): void {
    this.isCombatActiveFn = fn;
  }

  public setDialogueFocusHandler(fn: ((speakerOrId: string | null) => void) | null): void {
    this.onDialogueFocusChange = fn;
  }

  private getShopBoughtCount(boughtKey: string): number {
    return this.state.world.shopBoughtCounts?.[boughtKey] ?? 0;
  }

  private incrementShopBoughtCount(boughtKey: string): void {
    if (!this.state.world.shopBoughtCounts) {
      this.state.world.shopBoughtCounts = {};
    }
    this.state.world.shopBoughtCounts[boughtKey] =
      (this.state.world.shopBoughtCounts[boughtKey] ?? 0) + 1;
  }

  public resetShopStock(): void {
    this.state.world.shopBoughtCounts = {};
  }

  public resetCreatorDraft(): void {
    this.draftClass = 'miecz';
    this.draftAttrs = buildInitialCreatorAttrs(this.data);
    this.draftTagged = ['sieczna', 'wymowa', 'skradanie'];
    this.draftDifficulty = undefined;
    this.draftIronWill = false;
    this.creatorError = null;
    this.activeCharacterTab = 'stats';
  }

  public setDraftName(name: string): void {
    const trimmed = name.trim();
    if (trimmed.length > 0) {
      this.draftName = trimmed;
    }
  }

  public showNarrative(card: NarrativeCardData): void {
    this.activeNarrative = card;
    this.render();
  }

  public showCharacterCreator(onComplete: () => void): void {
    this.creatorOpen = true;
    this.onCreatorComplete = onComplete;
    this.creatorError = null;
    this.render();
  }

  public showDialogue(
    session: ActiveOstrzeDialogue,
    opts?: {
      onClosed?: () => void;
      onOpenShop?: (shopId: string) => void;
    }
  ): void {
    this.activeDialogue = session;
    this.onDialogueClosed = opts?.onClosed ?? null;
    this.onOpenShop = opts?.onOpenShop ?? null;
    const dlgView = getOstrzeDialogueView(session, this.state, this.data);
    this.onDialogueFocusChange?.(dlgView?.speaker ?? session.dialogueId);
    this.render();
  }

  public showShop(shopId: string, onClosed?: () => void): void {
    this.activeShopTab = 'trade';
    this.activeShopCategoryFilter = 'all';
    this.activeShop = { shopId, onClosed };
    this.render();
  }

  public showCharacterSheet(
    onUpdated?: () => void,
    initialTab?: CharacterSheetTab
  ): void {
    if (this.activeCharacterSheet && initialTab && this.activeCharacterTab === initialTab) {
      this.attemptCloseCharacterSheet();
      return;
    }
    if (initialTab) {
      this.activeCharacterTab = initialTab;
    }
    this.characterSheetCloseGuard = false;
    this.activeCharacterSheet = { onUpdated };
    this.render();
  }

  private attemptCloseCharacterSheet(): void {
    if (!this.activeCharacterSheet) return;
    if (hasUnspentPickablePerk(this.state, this.data) && !this.characterSheetCloseGuard) {
      this.characterSheetCloseGuard = true;
      this.render();
      const perksPanel = this.root.querySelector<HTMLElement>('[data-cs-perks-panel]');
      perksPanel?.classList?.add('is-pulse-highlight');
      window.setTimeout(() => perksPanel?.classList?.remove('is-pulse-highlight'), 900);
      return;
    }
    this.forceCloseCharacterSheet();
  }

  private forceCloseCharacterSheet(): void {
    if (!this.activeCharacterSheet) return;
    const cb = this.activeCharacterSheet.onUpdated;
    this.characterSheetCloseGuard = false;
    this.activeCharacterSheet = null;
    resetCharacterSheetUiState();
    this.render();
    cb?.();
  }

  public isCharacterSheetOpen(): boolean {
    return Boolean(this.activeCharacterSheet);
  }

  public hasOpenModal(): boolean {
    return Boolean(
      this.activeLoginGate ||
        this.activeCredits ||
        this.activeHelp ||
        this.activePauseMenu ||
        this.activeCampaignSummary ||
        this.activeSaveKey ||
        this.activeWelcome ||
        this.activeNarrative ||
        this.activeDialogue ||
        this.activeShop ||
        this.activeCharacterSheet ||
        this.activeNoticeBoard ||
        this.activeTravel ||
        this.activeCampfire ||
        this.activeShrine ||
        this.activePointOfNoReturn ||
        this.activeEpilogueSlides ||
        this.creatorOpen
    );
  }

  public wasEscapeJustConsumed(): boolean {
    return performance.now() - this.lastEscapeClosedAt < 80;
  }

  public showPauseMenu(opts: PauseMenuOptions): void {
    this.activePauseMenu = opts;
    this.render();
  }

  public showCampaignSummary(opts: CampaignSummaryOptions): void {
    this.activeCampaignSummary = opts;
    this.render();
  }

  public showPointOfNoReturn(opts: PointOfNoReturnOptions): void {
    this.activePointOfNoReturn = opts;
    this.render();
  }

  public showEpilogueSlides(opts: EpilogueSlidesOptions): void {
    this.activeEpilogueSlides = opts;
    this.render();
  }

  public showHelpModal(initialTab: HelpModalTab = 'controls', onClosed?: () => void): void {
    this.activeHelp = { initialTab, onClosed };
    this.render();
  }

  public isHelpModalOpen(): boolean {
    return this.activeHelp !== null;
  }

  public closeHelpModal(): void {
    if (!this.activeHelp) return;
    const cb = this.activeHelp.onClosed;
    this.activeHelp = null;
    this.render();
    cb?.();
  }

  public showNoticeBoard(entries: NoticeBoardEntry[], onClosed?: () => void): void {
    this.activeNoticeBoard = { entries, onClosed };
    this.render();
  }

  public showTravelModal(
    destinations: TravelDestinationEntry[],
    onSelect: (id: string) => void,
    onClosed?: () => void,
    options?: {
      readOnly?: boolean;
      currentLocationId?: string;
      onPreviewTravelEncounter?: (destId: string) => WorldMapEncounterPreview | null;
    }
  ): void {
    this.activeTravel = {
      destinations,
      onSelect: (destId: string) => {
        if (
          !options?.readOnly &&
          this.state.character &&
          getStats(this.state, this.data).derived.encumbranceStatus === 'immobile'
        ) {
          this.showToast(
            'Jesteś zbyt przeciążony (>150% udźwigu) — nie możesz wyruszyć w podróż! Otwórz Ekwipunek [I] i odłóż lub porzuć część sprzętu.',
            'info'
          );
          return;
        }
        onSelect(destId);
      },
      onClosed,
      readOnly: options?.readOnly,
      currentLocationId: options?.currentLocationId,
      onPreviewTravelEncounter: options?.onPreviewTravelEncounter
    };
    this.render();
  }

  public showWorldMapPreview(currentLocationId: string, onClosed?: () => void): void {
    this.showTravelModal([], () => undefined, onClosed, {
      readOnly: true,
      currentLocationId
    });
  }

  public isTravelModalOpen(): boolean {
    return this.activeTravel !== null;
  }

  public closeTravelModal(): void {
    if (!this.activeTravel) return;
    this.activeTravel.cancelAnimation?.();
    const cb = this.activeTravel.onClosed;
    this.activeTravel = null;
    this.render();
    cb?.();
  }

  public showToast(text: string, tone: 'info' | 'gold' | 'success' = 'info'): void {
    if (tone === 'gold' && /awans/i.test(text)) {
      ostrzeAudio.playLevelUpFanfare();
    }
    const el = document.createElement('div');
    el.className = `ostrze-toast ${tone === 'gold' ? 'is-gold' : tone === 'success' ? 'is-success' : ''}`;
    el.setAttribute('role', 'status');
    const iconId = TOAST_TONE_ICON[tone];
    el.innerHTML = `<span class="ostrze-toast-seal">${renderSlavicIcon(iconId)}</span><span class="ostrze-toast-text">${this.escape(text)}</span>`;
    this.toastRoot.appendChild(el);
    window.setTimeout(() => {
      el.classList?.add('is-leaving');
    }, 2940);
    window.setTimeout(() => {
      el.remove();
    }, 3220);
  }

  public setHubPanel(panel: HubPanelData | null): void {
    this.hubPanel = panel;
    this.renderHubPanel();
  }

  public closeAll(): void {
    this.activeLoginGate = null;
    this.activeCredits = null;
    this.activeHelp = null;
    this.activePauseMenu = null;
    this.activeCampaignSummary = null;
    this.activeWelcome = null;
    this.activeSaveKey = null;
    this.activeNarrative = null;
    if (this.activeDialogue) {
      this.activeDialogue = null;
      this.onDialogueFocusChange?.(null);
    }
    this.activeShop = null;
    this.activeCharacterSheet = null;
    resetCharacterSheetUiState();
    this.activeNoticeBoard = null;
    this.activeTravel?.cancelAnimation?.();
    this.activeTravel = null;
    this.activeCampfire = null;
    this.activeShrine = null;
    this.activePointOfNoReturn = null;
    this.activeEpilogueSlides = null;
    this.creatorOpen = false;
    this.render();
  }

  public render(): void {
    this.renderHubPanel();
    if (this.activeCredits) {
      const credits = this.activeCredits;
      if (!cachedCreditsLicenseView) {
        this.loadLazyModalView(
          'CreditsLicenseView',
          () => import('./views/CreditsLicenseView'),
          (mod) => {
            cachedCreditsLicenseView = mod;
          },
          () => this.activeCredits === credits,
          () => {
            this.activeCredits = null;
          }
        );
        return;
      }
      cachedCreditsLicenseView.renderCreditsLicenseView({
        root: this.root,
        initialTab: credits.initialTab,
        onClose: () => {
          const cb = credits.onClosed;
          this.activeCredits = null;
          this.render();
          cb?.();
        }
      });
      return;
    }
    if (this.activeLoginGate) {
      const gate = this.activeLoginGate;
      renderLoginGateView({
        root: this.root,
        onAuthenticated: (session) => {
          this.activeLoginGate = null;
          this.render();
          gate.onAuthenticated(session);
        },
        onOpenCredits: gate.onOpenCredits ?? (() => this.showCreditsModal('credits'))
      });
      return;
    }
    if (this.activeHelp) {
      this.renderHelpModal();
      return;
    }
    if (this.activeSaveKey) {
      this.renderSaveKeyModal();
      return;
    }
    if (this.activeEpilogueSlides) {
      const opts = this.activeEpilogueSlides;
      renderEpilogueSlidesView({
        root: this.root,
        options: opts,
        onClose: () => {
          this.activeEpilogueSlides = null;
          this.render();
        }
      });
      return;
    }
    if (this.activePointOfNoReturn) {
      const opts = this.activePointOfNoReturn;
      renderPointOfNoReturnView({
        root: this.root,
        options: opts,
        onConfirm: () => {
          this.activePointOfNoReturn = null;
          this.render();
          opts.onConfirm();
        },
        onCancel: () => {
          this.activePointOfNoReturn = null;
          this.render();
          opts.onCancel?.();
        }
      });
      return;
    }
    if (this.activePauseMenu) {
      this.renderPauseMenu();
      return;
    }
    if (this.activeCampaignSummary) {
      const opts = this.activeCampaignSummary;
      if (!cachedCampaignSummaryView) {
        this.loadLazyModalView(
          'CampaignSummaryView',
          () => import('./views/CampaignSummaryView'),
          (mod) => {
            cachedCampaignSummaryView = mod;
          },
          () => this.activeCampaignSummary === opts,
          () => {
            this.activeCampaignSummary = null;
          }
        );
        return;
      }
      cachedCampaignSummaryView.renderCampaignSummaryView({
        root: this.root,
        state: this.state,
        data: this.data,
        opts,
        onClose: () => {
          this.activeCampaignSummary = null;
          this.render();
        }
      });
      return;
    }
    if (this.activeWelcome) {
      this.renderWelcome(this.activeWelcome);
      return;
    }
    if (this.activeNarrative) {
      this.renderNarrative(this.activeNarrative);
      return;
    }
    if (this.creatorOpen) {
      this.renderCreator();
      return;
    }
    if (this.activeCharacterSheet) {
      this.renderCharacterSheet();
      return;
    }
    if (this.activeNoticeBoard) {
      this.renderNoticeBoard();
      return;
    }
    if (this.activeCampfire) {
      this.renderCampfireModal();
      return;
    }
    if (this.activeShrine) {
      this.renderShrineModal();
      return;
    }
    if (this.activeTravel) {
      this.renderTravelModal();
      return;
    }
    if (this.activeShop) {
      this.renderShop(this.activeShop.shopId);
      return;
    }
    if (this.activeDialogue) {
      this.renderDialogue(this.activeDialogue);
      return;
    }
    this.root.innerHTML = '';
  }

  private renderHubPanel(): void {
    renderHubPanelView(this as unknown as HubPanelViewHost);
  }

  private getShopPrice(baseValue: number, shopId: string): number {
    return getShopBuyPrice(baseValue, shopId, this.state, this.data);
  }

  private renderShop(shopId: string): void {
    renderShopView(this as unknown as ShopViewHost, shopId);
  }

  private renderNarrative(card: NarrativeCardData): void {
    const artHtml = card.artId
      ? renderStoryVistaBannerHtml(card.artId, card.title, 'ostrze-narrative-art-frame')
      : '';

    mountModalCard(
      this.root,
      `ostrze-card ostrze-narrative-card is-cinematic ${card.artId ? 'has-vista' : ''}`,
      `
          ${artHtml}
          <div class="ostrze-narrative-body">
            <div class="ostrze-narrative-head">
              ${card.stepLabel ? `<div class="ostrze-narrative-step-pill">${this.escape(card.stepLabel)}</div>` : ''}
              <h2 class="ostrze-title ostrze-narrative-title">${this.escape(card.title)}</h2>
              ${card.subtitle ? `<p class="ostrze-subtitle ostrze-narrative-subtitle">${this.escape(card.subtitle)}</p>` : ''}
            </div>
            <div class="ostrze-prose ostrze-narrative-prose">${formatDialogueProseHtml(card.text)}</div>
            <div class="ostrze-narrative-ornament" aria-hidden="true">${SLAVIC_ORNAMENT_SVG}</div>
            <div class="ostrze-narrative-footer">
              <button type="button" class="ostrze-btn ostrze-narrative-btn" data-action="narrative-next">
                ${this.escape(card.buttonLabel ?? 'Dalej')}
              </button>
              ${
                card.onSkip
                  ? `<button type="button" class="ostrze-hub-btn ostrze-narrative-skip-btn" data-action="narrative-skip">${this.escape(card.skipLabel ?? 'Pomiń wstęp')}</button>`
                  : ''
              }
              <span class="ostrze-shortcut-hint"><kbd class="ostrze-kbd">Enter</kbd> / <kbd class="ostrze-kbd">Spacja</kbd></span>
            </div>
          </div>
      `,
      { overlayClassName: 'ostrze-overlay ostrze-overlay--cinematic' }
    );
    this.root
      .querySelector('[data-action="narrative-next"]')
      ?.addEventListener('click', () => {
        const cb = card.onContinue;
        this.activeNarrative = null;
        cb();
        if (!this.hasOpenModal()) {
          this.render();
        }
      });
    if (card.onSkip) {
      this.root
        .querySelector('[data-action="narrative-skip"]')
        ?.addEventListener('click', () => {
          const skipCb = card.onSkip;
          this.activeNarrative = null;
          skipCb?.();
          if (!this.hasOpenModal()) {
            this.render();
          }
        });
    }
  }

  private renderCreator(): void {
    const draft = {
      name: this.draftName,
      classId: this.draftClass,
      attrs: this.draftAttrs,
      tagged: this.draftTagged,
      difficulty: this.draftDifficulty,
      ironWill: this.draftIronWill,
      error: this.creatorError
    };
    renderCharacterCreatorView({
      root: this.root,
      data: this.data,
      state: this.state,
      draft,
      onRerender: () => {
        this.draftName = draft.name;
        this.draftClass = draft.classId;
        this.draftAttrs = draft.attrs;
        this.draftTagged = draft.tagged;
        this.draftDifficulty = draft.difficulty;
        this.draftIronWill = Boolean(draft.ironWill);
        this.creatorError = draft.error;
        this.render();
      },
      onComplete: () => {
        this.draftName = draft.name;
        this.draftClass = draft.classId;
        this.draftAttrs = draft.attrs;
        this.draftTagged = draft.tagged;
        this.draftDifficulty = draft.difficulty;
        this.draftIronWill = Boolean(draft.ironWill);
        this.creatorError = null;
        const cb = this.onCreatorComplete;
        this.creatorOpen = false;
        this.render();
        cb?.();
      }
    });
  }

  private renderDialogue(session: ActiveOstrzeDialogue): void {
    renderDialogueView({
      root: this.root,
      session,
      state: this.state,
      data: this.data,
      rng: this.rng,
      onOpenShop: this.onOpenShop,
      onAdvance: (next) => {
        if (!next) {
          const cb = this.onDialogueClosed;
          this.activeDialogue = null;
          this.onDialogueFocusChange?.(null);
          this.render();
          cb?.();
        } else {
          this.activeDialogue = next;
          const nextView = getOstrzeDialogueView(next, this.state, this.data);
          this.onDialogueFocusChange?.(nextView?.speaker ?? next.dialogueId);
          this.render();
        }
      }
    });
  }

  private renderCharacterSheet(): void {
    renderCharacterSheetView({
      root: this.root,
      state: this.state,
      data: this.data,
      rng: this.rng,
      activeTab: this.activeCharacterTab,
      closeGuardActive: this.characterSheetCloseGuard,
      isCombatActive: Boolean(this.isCombatActiveFn?.()),
      onSelectTab: (tab) => {
        this.activeCharacterTab = tab;
        this.render();
      },
      onUpdated: () => {
        if (!hasUnspentPickablePerk(this.state, this.data)) {
          this.characterSheetCloseGuard = false;
        }
        this.activeCharacterSheet?.onUpdated?.();
      },
      onShowToast: (text, tone) => this.showToast(text, tone),
      onRerender: () => this.render(),
      onAttemptClose: () => this.attemptCloseCharacterSheet(),
      onCancelCloseGuard: () => {
        this.characterSheetCloseGuard = false;
        this.render();
      },
      onClose: () => this.forceCloseCharacterSheet()
    });
  }

  private renderNoticeBoard(): void {
    const board = this.activeNoticeBoard;
    if (!board) return;

    const cardsHtml = board.entries
      .map(
        (entry) => `
          <div class="ostrze-notice-card">
            <div class="ostrze-notice-head">
              <span class="ostrze-notice-title ostrze-ico-title">${renderSlavicIcon('scroll')}<span>${this.escape(entry.title)}</span></span>
              <span class="ostrze-seal-tag is-active">${this.escape(entry.reward)}</span>
            </div>
            <div class="ostrze-subtitle ostrze-lore-copy" style="margin-bottom:6px;font-style:italic;">${this.escape(entry.author)}</div>
            <div class="ostrze-prose ostrze-lore-copy" style="font-size:0.9rem;margin-bottom:10px">${this.escape(entry.body)}</div>
            ${
              entry.actionLabel
                ? `<button type="button" class="ostrze-hub-btn" data-nb-act="${this.escape(entry.id)}" ${entry.actionDisabled ? 'disabled' : ''}>${this.escape(entry.actionLabel)}</button>`
                : ''
            }
          </div>
        `
      )
      .join('');

    const closeNoticeBoard = (): void => {
      const cb = board.onClosed;
      this.activeNoticeBoard = null;
      this.activeTravel?.cancelAnimation?.();
      this.activeTravel = null;
      this.render();
      cb?.();
    };

    mountModalCard(
      this.root,
      'ostrze-card ostrze-notice-board-card',
      `
          <div class="ostrze-modal-head">
            <div>
              <h2 class="ostrze-title ostrze-ico-title" style="margin-bottom:3px;">${renderSlavicIcon('scroll')}<span>Tablica Zleceń — Wilczy Bród</span></h2>
              <p class="ostrze-subtitle" style="margin-bottom:0;">Ogłoszenia strażnicy, kontrakty łowieckie i wieści z pogórza.</p>
            </div>
            <button type="button" class="ostrze-modal-close-x" id="ostrze-nb-close-top" aria-label="Zamknij" title="Zamknij [ESC]">×</button>
          </div>
          <div class="ostrze-notice-grid">
            ${cardsHtml}
          </div>
          <div class="ostrze-modal-footer">
            <span class="ostrze-modal-footer-hint">Przyjęte zlecenia trafiają do Dziennika <kbd class="ostrze-kbd">J</kbd>.</span>
            <button type="button" class="ostrze-btn ostrze-modal-close-btn" id="ostrze-nb-close">Odejdź od tablicy <kbd class="ostrze-kbd">ESC</kbd></button>
          </div>
      `,
      { onOverlayBackdropClick: closeNoticeBoard }
    );

    board.entries.forEach((entry) => {
      if (entry.actionLabel && entry.onAction) {
        this.root.querySelector(`[data-nb-act="${entry.id}"]`)?.addEventListener('click', () => {
          entry.onAction?.();
        });
      }
    });

    this.root.querySelector('#ostrze-nb-close')?.addEventListener('click', closeNoticeBoard);
    this.root.querySelector('#ostrze-nb-close-top')?.addEventListener('click', closeNoticeBoard);
  }

  private renderWelcome(welcome: WelcomeScreenData): void {
    const bannerHtml = renderStoryVistaBannerHtml(
      'wstep_gwiazdy',
      'Voided — Na przekór gwiazdom',
      'ostrze-welcome-art-frame'
    );

    mountModalCard(
      this.root,
      'ostrze-card ostrze-welcome-card is-cinematic',
      `
          <div class="ostrze-welcome-embers" aria-hidden="true">
            <span class="ostrze-ember-dot ostrze-ember-dot--1"></span>
            <span class="ostrze-ember-dot ostrze-ember-dot--2"></span>
            <span class="ostrze-ember-dot ostrze-ember-dot--3"></span>
            <span class="ostrze-ember-dot ostrze-ember-dot--4"></span>
            <span class="ostrze-ember-dot ostrze-ember-dot--5"></span>
            <span class="ostrze-ember-dot ostrze-ember-dot--6"></span>
            <span class="ostrze-ember-dot ostrze-ember-dot--7"></span>
            <span class="ostrze-ember-dot ostrze-ember-dot--8"></span>
          </div>
          ${bannerHtml}
          <div class="ostrze-welcome-body">
            <div class="ostrze-welcome-kicker ostrze-stagger-1">Mroczne słowiańskie CRPG 2.5D</div>
            <h1 class="ostrze-welcome-title ostrze-stagger-2">VOIDED</h1>
            <div class="ostrze-welcome-ornament ostrze-stagger-3" aria-hidden="true">${SLAVIC_ORNAMENT_SVG}</div>
            <p class="ostrze-welcome-subtitle ostrze-stagger-3">Na przekór gwiazdom</p>

            <form class="ostrze-welcome-form ostrze-stagger-4" id="ostrze-welcome-form">
              <label class="ostrze-sr-only" for="ostrze-welcome-name">Imię bohatera</label>
              <input
                id="ostrze-welcome-name"
                class="ostrze-welcome-input"
                type="text"
                maxlength="${this.data.rules.creator.nameMax}"
                placeholder="Wpisz imię wędrowca..."
                value="${this.escape(this.draftName)}"
                autocomplete="off"
              />
              <button type="submit" class="ostrze-btn ostrze-welcome-cta">
                <span>Zaczynamy</span>
              </button>
            </form>

            <div class="ostrze-welcome-secondary ostrze-stagger-5">
              ${
                welcome.hasSave && welcome.onContinue
                  ? `<button type="button" class="ostrze-hub-btn is-alert" id="ostrze-welcome-continue">Kontynuuj (${this.escape(welcome.savedSummary ?? 'zapis')})</button>`
                  : ''
              }
              ${
                welcome.onOpenImportKey
                  ? `<button type="button" class="ostrze-hub-btn ostrze-ico-btn" id="ostrze-welcome-key">${renderSlavicIcon('key')}<span>Klucz rozgrywki</span></button>`
                  : ''
              }
              <button type="button" class="ostrze-hub-btn ostrze-ico-btn" id="ostrze-welcome-credits">
                ${renderSlavicIcon('book')}<span>Licencja &amp; Credits</span>
              </button>
            </div>
          </div>
      `,
      {
        dataset: { welcomeModal: 'true' },
        overlayClassName: 'ostrze-overlay ostrze-overlay--cinematic'
      }
    );

    const inputEl = this.root.querySelector<HTMLInputElement>('#ostrze-welcome-name');
    inputEl?.focus();

    this.root.querySelector('#ostrze-welcome-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      ostrzeAudio.unlock();
      ostrzeAudio.playUiClick();
      const rawName = inputEl?.value.trim() ?? '';
      const finalName = rawName.length >= this.data.rules.creator.nameMin ? rawName : 'Mściwój';
      this.draftName = finalName;
      this.activeWelcome = null;
      welcome.onStartNew(finalName);
      if (!this.hasOpenModal()) {
        this.render();
      }
    });

    this.root.querySelector('#ostrze-welcome-continue')?.addEventListener('click', () => {
      ostrzeAudio.unlock();
      ostrzeAudio.playUiClick();
      const res = welcome.onContinue?.();
      if (res && typeof (res as Promise<unknown>).then === 'function') {
        void (res as Promise<boolean | void>).then((ok) => {
          if (ok !== false && this.activeWelcome === welcome) {
            this.activeWelcome = null;
            this.render();
          }
        });
      } else if ((res as unknown) !== false) {
        this.activeWelcome = null;
        this.render();
      }
    });

    this.root.querySelector('#ostrze-welcome-key')?.addEventListener('click', () => {
      ostrzeAudio.unlock();
      ostrzeAudio.playUiClick();
      welcome.onOpenImportKey?.();
    });

    this.root.querySelector('#ostrze-welcome-credits')?.addEventListener('click', () => {
      ostrzeAudio.unlock();
      ostrzeAudio.playUiClick();
      if (welcome.onOpenCredits) {
        welcome.onOpenCredits();
      } else {
        this.showCreditsModal('credits');
      }
    });
  }

  private renderSaveKeyModal(): void {
    const modal = this.activeSaveKey;
    if (!modal) return;

    const closeSaveKey = (): void => {
      const cb = modal.onClosed;
      this.activeSaveKey = null;
      this.render();
      cb?.();
    };

    mountModalCard(
      this.root,
      'ostrze-card',
      `
          <div class="ostrze-modal-head">
            <h2 class="ostrze-title ostrze-ico-title" style="margin-bottom:0;">${renderSlavicIcon('key')}<span>Klucz rozgrywki</span></h2>
            <button type="button" class="ostrze-modal-close-x" id="ostrze-key-close-top" aria-label="Zamknij" title="Zamknij [ESC]">×</button>
          </div>
          <p class="ostrze-subtitle" style="margin-bottom:12px;">
            Zapis lokalny działa w tej przeglądarce. Skopiuj swój klucz, aby przenieść postęp na inne urządzenie, lub wklej otrzymany klucz i kliknij „Wczytaj”.
          </p>
          ${
            modal.currentKey
              ? `
                <div style="margin-bottom:12px;">
                  <div class="ostrze-subtitle" style="margin-bottom:4px;font-size:0.82rem;">Twój aktualny klucz zapisu:</div>
                  <textarea class="ostrze-key-textarea" id="ostrze-key-export" readonly>${this.escape(modal.currentKey)}</textarea>
                  <button type="button" class="ostrze-hub-btn ostrze-ico-btn" id="ostrze-key-copy">${renderSlavicIcon('copy')}<span>Kopiuj klucz</span></button>
                </div>
              `
              : ''
          }
          <div>
            <div class="ostrze-subtitle" style="margin-bottom:4px;font-size:0.82rem;">Wklej klucz rozgrywki do wczytania:</div>
            <textarea class="ostrze-key-textarea" id="ostrze-key-import" placeholder="OSTRZE1:..."></textarea>
            <div id="ostrze-key-err" class="ostrze-error" style="display:none;"></div>
          </div>
          <div class="ostrze-modal-footer">
            <button type="button" class="ostrze-btn ostrze-ico-btn" id="ostrze-key-load">${renderSlavicIcon('load')}<span>Wczytaj z klucza</span></button>
            <button type="button" class="ostrze-hub-btn" id="ostrze-key-close">Zamknij <kbd class="ostrze-kbd">ESC</kbd></button>
          </div>
      `,
      { styleText: 'max-width:560px;', onOverlayBackdropClick: closeSaveKey }
    );

    this.root.querySelector('#ostrze-key-copy')?.addEventListener('click', () => {
      const el = this.root.querySelector<HTMLTextAreaElement>('#ostrze-key-export');
      if (!el) return;
      el.select();
      navigator.clipboard?.writeText(el.value).catch(() => undefined);
      this.showToast('Skopiowano klucz rozgrywki.', 'success');
    });

    this.root.querySelector('#ostrze-key-load')?.addEventListener('click', () => {
      const val = this.root.querySelector<HTMLTextAreaElement>('#ostrze-key-import')?.value ?? '';
      const errEl = this.root.querySelector<HTMLElement>('#ostrze-key-err');
      const result = modal.onImport(val) as boolean | string | Promise<boolean | string>;
      const handleOutcome = (res: boolean | string): void => {
        if (res === true) {
          this.activeSaveKey = null;
          this.activeWelcome = null;
          this.render();
        } else if (errEl) {
          errEl.style.display = 'block';
          errEl.textContent =
            typeof res === 'string' && res.trim().length > 0
              ? res
              : 'Nieprawidłowy klucz rozgrywki.';
        }
      };
      if (result && typeof (result as Promise<unknown>).then === 'function') {
        void (result as Promise<boolean | string>).then(handleOutcome);
      } else {
        handleOutcome(result as boolean | string);
      }
    });

    this.root.querySelector('#ostrze-key-close')?.addEventListener('click', closeSaveKey);
    this.root.querySelector('#ostrze-key-close-top')?.addEventListener('click', closeSaveKey);
  }

  private renderTravelModal(): void {
    const modal = this.activeTravel;
    if (!modal) return;

    const currentLoc =
      modal.currentLocationId ??
      modal.destinations.find((d) => d.isCurrent)?.id ??
      this.state.world.location ??
      'wilczy_brod';

    if (!cachedWorldMapView) {
      this.loadLazyModalView(
        'WorldMapView',
        () => import('./views/WorldMapView'),
        (mod) => {
          cachedWorldMapView = mod;
        },
        () => this.activeTravel === modal,
        () => {
          this.activeTravel = null;
        }
      );
      return;
    }

    modal.cancelAnimation = cachedWorldMapView.renderWorldMapView({
      root: this.root,
      state: this.state,
      data: this.data,
      destinations: modal.destinations,
      currentLocationId: currentLoc,
      readOnly: modal.readOnly,
      onPreviewTravelEncounter: modal.onPreviewTravelEncounter,
      onSelectDestination: (destId) => {
        ostrzeAudio.playUiClick();
        modal.cancelAnimation = undefined;
        this.activeTravel = null;
        this.render();
        modal.onSelect(destId);
      },
      onClose: () => {
        ostrzeAudio.playUiClick();
        modal.cancelAnimation?.();
        const cb = modal.onClosed;
        this.activeTravel = null;
        this.render();
        cb?.();
      }
    });
  }

  public showCampfireModal(opts: CampfireModalOptions): void {
    this.activeCampfire = opts;
    this.render();
  }

  public showShrineModal(opts: ShrineModalOptions): void {
    this.activeShrine = opts;
    this.render();
  }

  private renderShrineModal(): void {
    const shrine = this.activeShrine;
    if (!shrine) return;
    const avail = getShrineAvailability(this.state);
    const deities = Object.values(SLAVIC_SHRINE_BLESSINGS);
    const deityCards = deities
      .map(
        (b) => `
          <button
            type="button"
            class="ostrze-btn ostrze-shrine-choice"
            data-shrine-deity="${this.escape(b.deityId)}"
            ${avail.ready ? '' : 'disabled'}
            style="display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;width:100%;padding:12px 14px;"
          >
            <strong style="color:#f5d08a;font-size:14px;">${this.escape(b.title)} — ${this.escape(b.name)}</strong>
            <span style="font-size:12px;color:#e7e5e4;opacity:0.92;">${this.escape(b.shortBonus)}</span>
            <span style="font-size:11px;color:#a8a29e;font-style:italic;">„${this.escape(b.invocation)}”</span>
          </button>
        `
      )
      .join('');

    const statusBanner = avail.ready
      ? `<p class="ostrze-sub" style="margin:0 0 12px;">Płomień w zniczu zadrżał na wietrze. Wybierz bóstwo, któremu powierzysz swą ścieżkę na najbliższe 12 godzin (raz na dobę):</p>`
      : `<p class="ostrze-sub" style="margin:0 0 12px;color:#fbbf24;">Znicz wciąż tli się po dzisiejszej modlitwie${avail.activeBlessing ? ` (${this.escape(avail.activeBlessing.name)})` : ''}. Kolejne błogosławieństwo będzie dostępne za ok. ${avail.remainingHours} godz.</p>`;

    const closeShrine = (): void => {
      ostrzeAudio.playUiClick();
      const cb = shrine.onClosed;
      this.activeShrine = null;
      this.render();
      cb?.();
    };

    mountModalCard(
      this.root,
      'ostrze-card ostrze-shrine-card',
      `
          <div class="ostrze-modal-head" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <div>
              <div class="ostrze-eyebrow">Święty Gaj · Kapliczka Słowiańska</div>
              <h2 class="ostrze-title" style="margin:2px 0 0;">${this.escape(shrine.shrineName)}</h2>
            </div>
            <button type="button" class="ostrze-modal-close-x" data-shrine-close="true" aria-label="Zamknij" title="Zamknij [ESC]">×</button>
          </div>
          ${statusBanner}
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${deityCards}
          </div>
          <div class="ostrze-modal-footer" style="margin-top:12px;">
            <span class="ostrze-modal-footer-hint">Kliknij poza oknem lub naciśnij <kbd class="ostrze-kbd">ESC</kbd>, aby odejść.</span>
            <button type="button" class="ostrze-btn ostrze-modal-close-btn" data-shrine-close="true">Odejdź <kbd class="ostrze-kbd">ESC</kbd></button>
          </div>
      `,
      { onOverlayBackdropClick: closeShrine }
    );

    this.root.querySelectorAll<HTMLElement>('[data-shrine-close]').forEach((btn) => {
      btn.addEventListener('click', closeShrine);
    });

    this.root.querySelectorAll<HTMLElement>('[data-shrine-deity]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const deityId = btn.dataset.shrineDeity as ShrineDeityId | undefined;
        if (!deityId) return;
        this.activeShrine = null;
        this.render();
        shrine.onSelectDeity(deityId);
      });
    });
  }

  private loadLazyModalView<T>(
    key: string,
    importer: () => Promise<T>,
    onLoaded: (mod: T) => void,
    isStillActive: () => boolean,
    onResetActive: () => void
  ): void {
    const existing = LAZY_VIEW_IN_FLIGHT.get(key);
    if (existing) {
      void existing.then(() => {
        if (isStillActive()) {
          this.render();
        }
      });
      return;
    }
    const promise = importer()
      .then((mod) => {
        onLoaded(mod);
        if (isStillActive()) {
          this.render();
        }
      })
      .catch((err) => {
        console.error(`Failed to load lazy modal view ${key}:`, err);
        if (isStillActive()) {
          onResetActive();
          this.render();
          this.showToast('Nie udało się załadować widoku. Spróbuj ponownie.', 'info');
        }
      })
      .finally(() => {
        LAZY_VIEW_IN_FLIGHT.delete(key);
      });
    LAZY_VIEW_IN_FLIGHT.set(key, promise);
  }

  private renderHelpModal(): void {
    const help = this.activeHelp;
    if (!help) return;
    if (!cachedHelpModalView) {
      this.loadLazyModalView(
        'HelpModalView',
        () => import('./views/HelpModalView'),
        (mod) => {
          cachedHelpModalView = mod;
        },
        () => this.activeHelp === help,
        () => {
          this.activeHelp = null;
        }
      );
      return;
    }
    cachedHelpModalView.renderHelpModalView({
      root: this.root,
      initialTab: help.initialTab,
      onClose: () => {
        ostrzeAudio.playUiClick();
        const cb = help.onClosed;
        this.activeHelp = null;
        this.render();
        cb?.();
      }
    });
  }

  private renderPauseMenu(): void {
    const pm = this.activePauseMenu;
    if (!pm) return;
    if (!cachedPauseMenuView) {
      this.loadLazyModalView(
        'PauseMenuView',
        () => import('./views/PauseMenuView'),
        (mod) => {
          cachedPauseMenuView = mod;
        },
        () => this.activePauseMenu === pm,
        () => {
          this.activePauseMenu = null;
        }
      );
      return;
    }
    cachedPauseMenuView.renderPauseMenuView({
      root: this.root,
      pm,
      onRerender: () => this.render(),
      onClose: () => {
        const cb = pm.onClosed;
        this.activePauseMenu = null;
        this.render();
        cb?.();
      },
      onDismissForAction: () => {
        this.activePauseMenu = null;
        this.render();
      }
    });
  }

  private renderCampfireModal(): void {
    const modal = this.activeCampfire;
    if (!modal) return;
    if (!cachedCampfireView) {
      this.loadLazyModalView(
        'CampfireView',
        () => import('./views/CampfireView'),
        (mod) => {
          cachedCampfireView = mod;
        },
        () => this.activeCampfire === modal,
        () => {
          this.activeCampfire = null;
        }
      );
      return;
    }
    cachedCampfireView.renderCampfireView({
      root: this.root,
      state: this.state,
      data: this.data,
      modal,
      onShowToast: (text, tone) => this.showToast(text, tone),
      onRerender: () => this.render(),
      onClose: () => {
        const cb = modal.onClosed;
        this.activeCampfire = null;
        this.render();
        cb?.();
      }
    });
  }

  private escape(str: string): string {
    return escapeHtml(str);
  }

  private formatActionLabelWithKbd(label: string): string {
    const escaped = this.escape(label);
    return escaped.replace(/\[([A-Za-z0-9–\-]{1,4})\]/g, '<kbd class="ostrze-kbd">$1</kbd>');
  }
}
