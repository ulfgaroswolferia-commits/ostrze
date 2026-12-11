import { escapeHtml } from '../escapeHtml';
import { mountModalCard } from '../mountModalCard';

export interface PointOfNoReturnOptions {
  title: string;
  destinationLabel: string;
  warningText: string;
  confirmLabel?: string;
  cancelLabel?: string;
  activeQuestTitles?: readonly string[];
  onConfirm: () => void;
  onCancel?: () => void;
}

/**
 * Renders the canonical Point-of-No-Return confirmation modal shown before crossing
 * a one-way chapter boundary (Akt I -> II -> III -> IV -> V -> VI).
 */
export function renderPointOfNoReturnView(params: {
  root: HTMLElement;
  options: PointOfNoReturnOptions;
  onConfirm: () => void;
  onCancel: () => void;
}): void {
  const { root, options, onConfirm, onCancel } = params;
  const activeQuests = (options.activeQuestTitles ?? []).filter((t) => t.trim().length > 0);
  const questsBlock =
    activeQuests.length > 0
      ? `
        <div class="ostrze-ponr-quests" data-ponr-quests="true" style="margin:12px 0;padding:10px 12px;border:1px solid rgba(212,163,92,0.35);border-radius:8px;background:rgba(212,163,92,0.08);">
          <div style="font-weight:700;color:#f3cf8a;margin-bottom:6px;">
            ❗ Otwarte zadania w bieżącym regionie (${activeQuests.length})
          </div>
          <ul style="margin:0;padding-left:18px;font-size:0.92rem;color:#e7dcc7;">
            ${activeQuests.map((title) => `<li>${escapeHtml(title)}</li>`).join('')}
          </ul>
        </div>
      `
      : '';

  mountModalCard(
    root,
    'ostrze-card ostrze-ponr-card',
    `
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
        <span style="font-size:1.45rem;" aria-hidden="true">⚠️</span>
        <div>
          <div style="font-size:0.78rem;letter-spacing:0.12em;text-transform:uppercase;color:#e5a95e;font-weight:700;">
            Punkt bez powrotu
          </div>
          <h2 class="ostrze-title" style="margin:2px 0 0;">${escapeHtml(options.title)}</h2>
        </div>
      </div>

      <div style="margin:8px 0 10px;font-size:0.95rem;color:#f4e3be;">
        <strong>Cel podróży:</strong> ${escapeHtml(options.destinationLabel)}
      </div>

      <p class="ostrze-text" style="margin:0 0 10px;line-height:1.55;">
        ${escapeHtml(options.warningText)}
      </p>

      ${questsBlock}

      <div style="font-size:0.86rem;color:#c9bca3;margin:10px 0 14px;">
        💾 Przed przekroczeniem granicy gra wykona automatyczny zapis postępu.
      </div>

      <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end;">
        <button type="button" class="ostrze-btn" data-ponr-cancel="true">
          ${escapeHtml(options.cancelLabel ?? 'Zostań jeszcze chwilę')}
        </button>
        <button type="button" class="ostrze-btn ostrze-btn-primary" data-ponr-confirm="true">
          🧭 ${escapeHtml(options.confirmLabel ?? 'Wyrusz dalej')}
        </button>
      </div>
    `
  );

  root.querySelector<HTMLButtonElement>('[data-ponr-cancel]')?.addEventListener('click', onCancel);
  root.querySelector<HTMLButtonElement>('[data-ponr-confirm]')?.addEventListener('click', onConfirm);
}
