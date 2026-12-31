import { escapeHtml } from './escapeHtml';

export type OnboardingTipId =
  | 'yard_controls'
  | 'first_combat'
  | 'first_loot'
  | 'first_levelup'
  | 'first_stealth_zone';

export interface OnboardingPrefs {
  enabled: boolean;
  legendCollapsed: boolean;
  completedTips: OnboardingTipId[];
}

export interface OnboardingTipSpec {
  id: OnboardingTipId;
  badge: string;
  title: string;
  body: string;
  actionHint: string;
  touchBody?: string;
  touchActionHint?: string;
}

export const ONBOARDING_STORAGE_KEY = 'ostrze_onboarding_v1';

export const ONBOARDING_TIPS: Readonly<Record<OnboardingTipId, OnboardingTipSpec>> = {
  yard_controls: {
    id: 'yard_controls',
    badge: 'Sterowanie',
    title: 'Pierwsze kroki w Brzezinie',
    body: 'Kliknij LPM na ziemię lub NPC, aby chodzić i rozmawiać. Przytrzymaj [Alt], aby podświetlić skrzynie, zioła i kapliczki.',
    actionHint: 'Naciśnij [Alt], aby zaliczyć wskazówkę',
    touchBody: 'Stuknij w ziemię lub NPC, aby chodzić i rozmawiać. Stuknij [✦] w prawym dolnym rogu, aby podświetlić skrzynie, zioła i kapliczki.',
    touchActionHint: 'Stuknij [✦] w prawym dolnym rogu, aby zaliczyć'
  },
  first_combat: {
    id: 'first_combat',
    badge: 'Walka turowa',
    title: 'Punkty Akcji (PA) i Manewry',
    body: 'Kliknij wroga, aby zaatakować, lub wybierz manewr z paska [1–3] i przedmioty z pasa [4–7]. Gdy skończą się PA, wciśnij [Spacja].',
    actionHint: 'Zakończ pierwszą turę [Spacja], aby zamknąć',
    touchBody: 'Stuknij wroga, aby zaatakować, lub wybierz manewr i przedmioty z dolnego paska. Gdy skończą się PA, stuknij „Koniec tury”.',
    touchActionHint: 'Zakończ pierwszą turę, aby zamknąć'
  },
  first_loot: {
    id: 'first_loot',
    badge: 'Ekwipunek',
    title: 'Nowy łup w torbie',
    body: 'Naciśnij [K], aby otworzyć Kartę Postaci i Ekwipunek — założysz tam broń, pancerz i sprawdzisz pas taktyczny [4–7].',
    actionHint: 'Otwórz Kartę Postaci [K], aby zamknąć',
    touchBody: 'Stuknij pigułkę HP w lewym górnym rogu (lub [☰] → Ekwipunek), aby założyć nową broń, pancerz i uzupełnić pas taktyczny.',
    touchActionHint: 'Otwórz Kartę Postaci, aby zamknąć'
  },
  first_levelup: {
    id: 'first_levelup',
    badge: 'Awans',
    title: 'Wolne punkty rozwoju',
    body: 'Twój adept zdobył nowy poziom! Otwórz Kartę Postaci [K] i rozdaj punkty atrybutów, umiejętności lub wybierz talent.',
    actionHint: 'Otwórz Kartę Postaci [K], aby zamknąć',
    touchBody: 'Twój adept zdobył nowy poziom! Stuknij pigułkę HP w lewym górnym rogu (lub [☰] → Postać), aby rozdać punkty i wybrać talent.',
    touchActionHint: 'Otwórz Kartę Postaci, aby zamknąć'
  },
  first_stealth_zone: {
    id: 'first_stealth_zone',
    badge: 'Skradanie',
    title: 'Strefa patroli i skradanie',
    body: 'Wchodzisz na wrogi teren — strażnicy patrolują obszar i reagują na ruch w swoim stożku wzroku. Włącz skradanie [C], aby przemknąć bokiem lub zadać cios z zaskoczenia.',
    actionHint: 'Włącz skradanie [C], aby zaliczyć wskazówkę',
    touchBody: 'Wchodzisz na wrogi teren — strażnicy patrolują obszar i reagują na ruch przed sobą. Stuknij [👁️] w prawym dolnym rogu, aby włączyć skradanie i ominąć patrol lub zaatakować z zaskoczenia.',
    touchActionHint: 'Stuknij [👁️] w prawym dolnym rogu, aby zaliczyć'
  }
};

export interface OnboardingSyncContext {
  visible: boolean;
  inCombat: boolean;
  hasCharacter: boolean;
  hasPendingLevelUp: boolean;
  hasLootedItems: boolean;
  isFirstYard?: boolean;
  isStealthZone?: boolean;
  isTouchDevice?: boolean;
}

export function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
}

export function createDefaultOnboardingPrefs(): OnboardingPrefs {
  return {
    enabled: true,
    legendCollapsed: false,
    completedTips: []
  };
}

export function loadOnboardingPrefs(storage?: Pick<Storage, 'getItem'> | null): OnboardingPrefs {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return createDefaultOnboardingPrefs();
  try {
    const raw = store.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) return createDefaultOnboardingPrefs();
    const parsed = JSON.parse(raw) as Partial<OnboardingPrefs>;
    const validIds = new Set<string>(Object.keys(ONBOARDING_TIPS));
    const completed = Array.isArray(parsed.completedTips)
      ? parsed.completedTips.filter((id): id is OnboardingTipId => typeof id === 'string' && validIds.has(id))
      : [];
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : true,
      legendCollapsed: typeof parsed.legendCollapsed === 'boolean' ? parsed.legendCollapsed : false,
      completedTips: [...new Set(completed)]
    };
  } catch {
    return createDefaultOnboardingPrefs();
  }
}

export function saveOnboardingPrefs(
  prefs: OnboardingPrefs,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return;
  try {
    store.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function formatKbdText(raw: string): string {
  return escapeHtml(raw).replace(
    /\[([^\]]+)\]/g,
    '<kbd class="ostrze-kbd">$1</kbd>'
  );
}

/**
 * Manages the collapsible keybind mini-legend and Just-in-Time contextual micro-tips
 * for the first 15 minutes of Ostrze, with global localStorage persistence.
 */
export class OnboardingController {
  private readonly host: HTMLElement;
  private readonly tipEl: HTMLDivElement;
  private readonly legendEl: HTMLDivElement;
  private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null;
  private prefs: OnboardingPrefs;
  private activeTipId: OnboardingTipId | null = null;
  private lastTipHtml = '';
  private lastLegendHtml = '';
  private lastContext: OnboardingSyncContext = {
    visible: false,
    inCombat: false,
    hasCharacter: false,
    hasPendingLevelUp: false,
    hasLootedItems: false,
    isFirstYard: false
  };

  constructor(
    host: HTMLElement,
    storage?: Pick<Storage, 'getItem' | 'setItem'> | null
  ) {
    this.host = host;
    this.storage =
      storage !== undefined
        ? storage
        : typeof window !== 'undefined'
          ? window.localStorage
          : null;
    this.prefs = loadOnboardingPrefs(this.storage);

    this.tipEl = document.createElement('div');
    this.tipEl.className = 'ostrze-onboarding-tip-slot';
    this.tipEl.setAttribute('aria-live', 'polite');

    this.legendEl = document.createElement('div');
    this.legendEl.className = 'ostrze-keybind-legend-slot';

    this.host.appendChild(this.tipEl);
    this.host.appendChild(this.legendEl);
  }

  public destroy(): void {
    this.tipEl.remove();
    this.legendEl.remove();
  }

  public isEnabled(): boolean {
    return this.prefs.enabled;
  }

  public isLegendCollapsed(): boolean {
    return this.prefs.legendCollapsed;
  }

  public getCompletedTips(): readonly OnboardingTipId[] {
    return this.prefs.completedTips;
  }

  public getActiveTipId(): OnboardingTipId | null {
    return this.activeTipId;
  }

  public setEnabled(enabled: boolean): boolean {
    this.prefs.enabled = enabled;
    if (!enabled) {
      this.activeTipId = null;
    }
    this.persist();
    this.render();
    return this.prefs.enabled;
  }

  public toggleEnabled(): boolean {
    return this.setEnabled(!this.prefs.enabled);
  }

  public toggleLegendCollapsed(): boolean {
    this.prefs.legendCollapsed = !this.prefs.legendCollapsed;
    this.persist();
    this.render();
    return this.prefs.legendCollapsed;
  }

  public resetTips(): void {
    this.prefs.enabled = true;
    this.prefs.completedTips = [];
    this.activeTipId = null;
    this.persist();
    this.sync(this.lastContext);
  }

  public completeTip(tipId: OnboardingTipId): void {
    if (!this.prefs.completedTips.includes(tipId)) {
      this.prefs.completedTips = [...this.prefs.completedTips, tipId];
      this.persist();
    }
    if (this.activeTipId === tipId) {
      this.activeTipId = null;
      this.sync(this.lastContext);
    }
  }

  public sync(ctx: OnboardingSyncContext): void {
    this.lastContext = { ...ctx };
    if (!ctx.visible || !ctx.hasCharacter) {
      this.activeTipId = null;
      this.render();
      return;
    }

    if (!this.prefs.enabled) {
      this.activeTipId = null;
      this.render();
      return;
    }

    const done = new Set(this.prefs.completedTips);
    let nextTip: OnboardingTipId | null = null;
    if (ctx.inCombat) {
      if (!done.has('first_combat')) {
        nextTip = 'first_combat';
      }
    } else if (ctx.hasPendingLevelUp && !done.has('first_levelup')) {
      nextTip = 'first_levelup';
    } else if (ctx.isStealthZone && !done.has('first_stealth_zone')) {
      nextTip = 'first_stealth_zone';
    } else if (ctx.hasLootedItems && !done.has('first_loot')) {
      nextTip = 'first_loot';
    } else if (ctx.isFirstYard && !done.has('yard_controls')) {
      nextTip = 'yard_controls';
    }

    this.activeTipId = nextTip;
    this.render();
  }

  private persist(): void {
    saveOnboardingPrefs(this.prefs, this.storage);
  }

  private render(): void {
    const visible = this.lastContext.visible && this.lastContext.hasCharacter;

    // 1. Contextual Just-in-Time micro-tip
    const isTouch =
      typeof this.lastContext.isTouchDevice === 'boolean'
        ? this.lastContext.isTouchDevice
        : detectTouchDevice();
    let nextTipHtml = '';
    if (visible && this.prefs.enabled && this.activeTipId) {
      const tip = ONBOARDING_TIPS[this.activeTipId];
      const bodyText = isTouch ? (tip.touchBody ?? tip.body) : tip.body;
      const hintText = isTouch ? (tip.touchActionHint ?? tip.actionHint) : tip.actionHint;
      nextTipHtml = `
        <aside class="ostrze-onboarding-tip" data-onboarding-tip="${tip.id}" role="status">
          <div class="ostrze-onboarding-tip-head">
            <span class="ostrze-onboarding-badge">${escapeHtml(tip.badge)}</span>
            <strong>${escapeHtml(tip.title)}</strong>
            <button type="button" class="ostrze-onboarding-close" data-onboarding-dismiss="${tip.id}" aria-label="Zamknij wskazówkę" title="Zamknij wskazówkę">×</button>
          </div>
          <p class="ostrze-onboarding-tip-body">${formatKbdText(bodyText)}</p>
          <div class="ostrze-onboarding-tip-foot">
            <span class="ostrze-onboarding-hint">${formatKbdText(hintText)}</span>
            <button type="button" class="ostrze-onboarding-mute-link" data-onboarding-disable="true">Wyłącz podpowiedzi</button>
          </div>
        </aside>
      `;
    }
    if (nextTipHtml !== this.lastTipHtml) {
      this.lastTipHtml = nextTipHtml;
      this.tipEl.innerHTML = nextTipHtml;
      if (nextTipHtml) {
        this.tipEl
          .querySelector<HTMLElement>('[data-onboarding-dismiss]')
          ?.addEventListener('click', (e) => {
            const id = (e.currentTarget as HTMLElement).dataset.onboardingDismiss as OnboardingTipId;
            if (id) this.completeTip(id);
          });
        this.tipEl
          .querySelector<HTMLElement>('[data-onboarding-disable]')
          ?.addEventListener('click', () => {
            this.setEnabled(false);
          });
      }
    }

    // 2. Collapsible keybind mini-legend
    let nextLegendHtml = '';
    if (visible) {
      const items = this.lastContext.inCombat
        ? [
            ['LPM', 'Atak / Ruch'],
            ['1–3', 'Manewry'],
            ['4–7', 'Pas'],
            ['Spacja', 'Koniec tury']
          ]
        : [
            ['LPM', 'Ruch / Rozmowa'],
            ['Alt', 'Obiekty'],
            ['K', 'Postać'],
            ['C', 'Skradanie'],
            ['Esc', 'Menu']
          ];
      const collapsed = this.prefs.legendCollapsed;
      nextLegendHtml = `
        <div class="ostrze-keybind-legend ${collapsed ? 'is-collapsed' : ''}" data-keybind-legend="true">
          ${
            collapsed
              ? ''
              : `<div class="ostrze-keybind-legend-items">${items
                  .map(
                    ([k, label]) =>
                      `<span class="ostrze-keybind-item"><kbd class="ostrze-kbd">${escapeHtml(k)}</kbd><span>${escapeHtml(label)}</span></span>`
                  )
                  .join('')}</div>`
          }
          <button
            type="button"
            class="ostrze-keybind-toggle"
            data-keybind-toggle="true"
            aria-expanded="${!collapsed}"
            title="${collapsed ? 'Pokaż legendę klawiszy' : 'Zwiń legendę klawiszy'}"
          >
            ${collapsed ? '⌨ Skróty' : '×'}
          </button>
        </div>
      `;
    }
    if (nextLegendHtml !== this.lastLegendHtml) {
      this.lastLegendHtml = nextLegendHtml;
      this.legendEl.innerHTML = nextLegendHtml;
      if (nextLegendHtml) {
        this.legendEl
          .querySelector<HTMLElement>('[data-keybind-toggle]')
          ?.addEventListener('click', () => {
            this.toggleLegendCollapsed();
          });
      }
    }
  }
}
