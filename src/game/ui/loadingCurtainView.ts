export interface LoadingCurtainOptions {
  title: string;
  subtitle?: string;
  progress?: number;
  tip?: string;
  mode?: 'boot' | 'chapter' | 'travel';
}

export const LOADING_CURTAIN_TIPS: readonly string[] = [
  'Naciśnij [Alt], aby podświetlić wszystkie interaktywne obiekty, skrzynie i przejścia na mapie.',
  'Klawisz [K] otwiera Kartę Postaci, [M] Mapę Świata, a [C] uruchamia Skradanie przed zasadzką.',
  'W walce turowej pozycja za plecami wroga daje premię flankowania, a [R] odpala Mierzony Cios.',
  'Ogniska na szlaku pozwalają odpocząć, przewinąć porę doby i przygotować mikstury przed nocą.',
  'Szkoła Ostrzy uczyła jednego: stal nie wybacza pośpiechu, a cień w borze rzadko bywa pusty.',
  'Zjawiska pogodowe jak Mgła Ciszy czy Krwawy Księżyc zmieniają widoczność i zachowanie wrogów.',
  'Przed rozmową z nieufnym strażnikiem sprawdź stan ekwipunku i reputację — słowo bywa ostrzejsze niż miecz.'
];

export function pickLoadingTip(seed?: number): string {
  const idx =
    seed !== undefined
      ? Math.abs(Math.floor(seed)) % LOADING_CURTAIN_TIPS.length
      : Math.floor(Math.random() * LOADING_CURTAIN_TIPS.length);
  return LOADING_CURTAIN_TIPS[idx] ?? LOADING_CURTAIN_TIPS[0];
}

export class LoadingCurtainView {
  private readonly root: HTMLDivElement;
  private readonly titleEl: HTMLElement;
  private readonly subtitleEl: HTMLElement;
  private readonly barFillEl: HTMLDivElement;
  private readonly tipEl: HTMLElement;
  private readonly isDevFast: boolean;
  private hideTimer: number | null = null;
  private pulseTimer: number | null = null;
  private visible = false;
  private tipCounter = 0;

  constructor(options?: { isDevFast?: boolean; mountTo?: HTMLElement }) {
    this.isDevFast = Boolean(options?.isDevFast);

    this.root = document.createElement('div');
    this.root.className = 'ostrze-loading-curtain is-hidden';
    this.root.setAttribute('data-loading-curtain', 'hidden');
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-live', 'polite');

    this.root.innerHTML = `
      <div class="ostrze-loading-card">
        <div class="ostrze-loading-sigil" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="44" height="44" fill="none">
            <path d="M32 6L38 22L54 32L38 42L32 58L26 42L10 32L26 22L32 6Z" stroke="currentColor" stroke-width="2" opacity="0.85"/>
            <path d="M32 13V51M22 32H42" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
            <circle cx="32" cy="32" r="4.5" fill="currentColor"/>
          </svg>
        </div>
        <div class="ostrze-loading-kicker">VOIDED · OSTRZE</div>
        <h2 class="ostrze-loading-title"></h2>
        <p class="ostrze-loading-subtitle"></p>
        <div class="ostrze-loading-bar" aria-hidden="true">
          <div class="ostrze-loading-bar-fill"></div>
        </div>
        <p class="ostrze-loading-tip"></p>
      </div>
    `;

    this.titleEl = this.root.querySelector('.ostrze-loading-title') as HTMLElement;
    this.subtitleEl = this.root.querySelector('.ostrze-loading-subtitle') as HTMLElement;
    this.barFillEl = this.root.querySelector('.ostrze-loading-bar-fill') as HTMLDivElement;
    this.tipEl = this.root.querySelector('.ostrze-loading-tip') as HTMLElement;

    const mountTarget = options?.mountTo ?? document.body;
    mountTarget.appendChild(this.root);
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  private clearTimers(): void {
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
    if (this.pulseTimer !== null) {
      window.clearTimeout(this.pulseTimer);
      this.pulseTimer = null;
    }
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public show(opts: LoadingCurtainOptions): void {
    this.clearTimers();
    this.visible = true;
    this.titleEl.textContent = opts.title;
    this.subtitleEl.textContent = opts.subtitle ?? 'Wczytywanie krainy…';
    const pct = Math.max(8, Math.min(100, Math.round(opts.progress ?? 24)));
    this.barFillEl.style.width = `${pct}%`;
    this.tipEl.textContent = opts.tip ?? pickLoadingTip(this.tipCounter++);
    this.root.dataset.loadingMode = opts.mode ?? 'chapter';
    this.root.classList.remove('is-hidden', 'is-fading');
    this.root.setAttribute('data-loading-curtain', 'visible');
  }

  public setProgress(percent: number, subtitle?: string): void {
    const pct = Math.max(8, Math.min(100, Math.round(percent)));
    this.barFillEl.style.width = `${pct}%`;
    if (subtitle !== undefined) {
      this.subtitleEl.textContent = subtitle;
    }
  }

  public hide(instant = false): void {
    this.clearTimers();
    if (!this.visible && this.root.classList.contains('is-hidden')) {
      return;
    }
    this.visible = false;
    this.barFillEl.style.width = '100%';

    if (instant || this.isDevFast || this.prefersReducedMotion()) {
      this.root.classList.remove('is-fading');
      this.root.classList.add('is-hidden');
      this.root.setAttribute('data-loading-curtain', 'hidden');
      return;
    }

    this.root.classList.add('is-fading');
    this.root.setAttribute('data-loading-curtain', 'hiding');
    this.hideTimer = window.setTimeout(() => {
      this.hideTimer = null;
      this.root.classList.remove('is-fading');
      this.root.classList.add('is-hidden');
      this.root.setAttribute('data-loading-curtain', 'hidden');
    }, 220);
  }

  /**
   * Brief, smooth curtain pulse (~200 ms) masking in-act map swaps.
   * Automatically skipped in DEV teleport mode and under prefers-reduced-motion.
   */
  public pulseMapTransition(title: string, subtitle?: string): void {
    if (this.isDevFast || this.prefersReducedMotion() || this.visible) {
      return;
    }
    this.show({
      title,
      subtitle: subtitle ?? 'Podróż szlakiem…',
      progress: 82,
      mode: 'travel'
    });
    this.pulseTimer = window.setTimeout(() => {
      this.pulseTimer = null;
      this.hide(false);
    }, 190);
  }

  /**
   * Wraps an async chapter/save transition with guaranteed cleanup so the curtain
   * can never stay stuck on screen even if an import or scene load throws.
   */
  public async runWithTransition<T>(
    opts: LoadingCurtainOptions,
    task: (updateProgress: (percent: number, subtitle?: string) => void) => Promise<T>
  ): Promise<T> {
    this.show(opts);
    try {
      return await task((pct, sub) => this.setProgress(pct, sub));
    } finally {
      this.hide(this.isDevFast);
    }
  }

  public destroy(): void {
    this.clearTimers();
    this.root.remove();
  }
}
