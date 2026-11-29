import { ostrzeAudio } from '../../audio/ostrzeAudio';
import { escapeHtml } from '../escapeHtml';
import { mountModalCard } from '../mountModalCard';
import { renderSlavicIcon, SLAVIC_ORNAMENT_SVG } from '../slavicIcons';

export type CreditsLicenseTab = 'credits' | 'license';

export interface CreditsLicenseViewParams {
  root: HTMLElement;
  initialTab?: CreditsLicenseTab;
  onClose: () => void;
}

const CREDIT_ROLES: ReadonlyArray<{ role: string; author: string; note: string }> = [
  {
    role: 'Pomysł świata i gry',
    author: 'Twiist',
    note: 'Koncepcja uniwersum Voided, frakcji Pogórza i Głuszu oraz reguł przygody.'
  },
  {
    role: 'Fabuła i dialogi',
    author: 'Twiist',
    note: 'Scenariusz Prologu, Aktu I i Aktu II, postacie oraz wybory narracyjne.'
  },
  {
    role: 'Port 2,5D, silnik i wykonanie',
    author: 'Ulfgaros',
    note: 'Silnik izometryczny 2.5D, walka turowa, oświetlenie, audio i interfejs.'
  }
];

const LICENSE_SECTIONS: ReadonlyArray<{ title: string; body: string }> = [
  {
    title: 'Voided: na przekór gwiazdom (Ostrze 2.5D)',
    body: 'Wszelkie prawa do fabuły, dialogów, projektów świata, ilustracji oraz kodu gry zastrzeżone przez ich autorów. Niniejsza wersja serwerowa jest udostępniana wyłącznie do testów i podglądu grywalnego.'
  },
  {
    title: 'PixiJS v8 — Licencja MIT',
    body: 'Renderowanie 2.5D WebGL/Canvas oparte na bibliotece PixiJS (Copyright © Mathew Groves, Chad Engler — MIT License).'
  },
  {
    title: 'Typografia — SIL Open Font License 1.1',
    body: 'Kroje pisma Cinzel, Lora, MedievalSharp, Uncial Antiqua, Inter oraz JetBrains Mono udostępniane na licencji SIL OFL 1.1.'
  }
];

export function renderCreditsLicenseView(params: CreditsLicenseViewParams): void {
  const { root, onClose } = params;
  let activeTab: CreditsLicenseTab = params.initialTab ?? 'credits';

  const draw = (): void => {
    const isCredits = activeTab === 'credits';
    const bodyHtml = isCredits
      ? `
        <div class="ostrze-credits-list">
          ${CREDIT_ROLES.map(
            (item) => `
              <article class="ostrze-panel ostrze-credits-item">
                <div class="ostrze-credits-item-head">
                  <span class="ostrze-credits-role">${escapeHtml(item.role)}</span>
                  <strong class="ostrze-credits-author">${escapeHtml(item.author)}</strong>
                </div>
                <p class="ostrze-lore-copy ostrze-credits-note">${escapeHtml(item.note)}</p>
              </article>
            `
          ).join('')}
        </div>
      `
      : `
        <div class="ostrze-credits-list">
          ${LICENSE_SECTIONS.map(
            (sec) => `
              <article class="ostrze-panel ostrze-credits-item">
                <h3 class="ostrze-credits-license-title">${escapeHtml(sec.title)}</h3>
                <p class="ostrze-lore-copy ostrze-credits-note">${escapeHtml(sec.body)}</p>
              </article>
            `
          ).join('')}
        </div>
      `;

    mountModalCard(
      root,
      'ostrze-card ostrze-credits-card',
      `
        <div class="ostrze-worldmap-header ostrze-modal-head">
          <div>
            <h2 class="ostrze-title ostrze-ico-title" style="margin-bottom:4px;">
              ${renderSlavicIcon('book')}<span>Licencja &amp; Credits</span>
            </h2>
            <div class="ostrze-subtitle" style="margin-bottom:0;">
              Voided: na przekór gwiazdom — wydanie 2.5D
            </div>
          </div>
          <div class="ostrze-worldmap-tabs" role="tablist">
            <button
              type="button"
              class="ostrze-cs-tab ${isCredits ? 'is-active' : ''}"
              data-credits-tab="credits"
              role="tab"
              aria-selected="${isCredits ? 'true' : 'false'}"
            >
              ${renderSlavicIcon('star')}<span>Twórcy</span>
            </button>
            <button
              type="button"
              class="ostrze-cs-tab ${!isCredits ? 'is-active' : ''}"
              data-credits-tab="license"
              role="tab"
              aria-selected="${!isCredits ? 'true' : 'false'}"
            >
              ${renderSlavicIcon('scroll')}<span>Licencja</span>
            </button>
            <button type="button" class="ostrze-modal-close-x" id="ostrze-credits-close-top" aria-label="Zamknij" title="Zamknij [ESC]">×</button>
          </div>
        </div>

        <div class="ostrze-welcome-ornament" style="margin:6px auto 12px;" aria-hidden="true">${SLAVIC_ORNAMENT_SVG}</div>

        <div class="ostrze-help-body" data-preserve-scroll="true">
          ${bodyHtml}
        </div>

        <div class="ostrze-worldmap-footer">
          <span class="ostrze-worldmap-region-caption">Ostrze 2.5D · Edycja testowa</span>
          <button type="button" class="ostrze-hub-btn" id="ostrze-credits-close">Zamknij <kbd class="ostrze-kbd">ESC</kbd></button>
        </div>
      `,
      {
        dataset: { creditsModal: 'true' },
        onOverlayBackdropClick: onClose
      }
    );

    root.querySelectorAll<HTMLButtonElement>('[data-credits-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.creditsTab as CreditsLicenseTab | undefined;
        if (next && next !== activeTab) {
          ostrzeAudio.playUiClick();
          activeTab = next;
          draw();
        }
      });
    });

    const handleClose = (): void => {
      ostrzeAudio.playUiClick();
      onClose();
    };
    root.querySelector('#ostrze-credits-close')?.addEventListener('click', handleClose);
    root.querySelector('#ostrze-credits-close-top')?.addEventListener('click', handleClose);
  };

  draw();
}
