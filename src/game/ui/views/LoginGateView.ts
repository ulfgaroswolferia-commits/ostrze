import {
  authenticateWithGatePassword,
  type AuthMode,
  type AuthSession
} from '../../auth/authService';
import { ostrzeAudio } from '../../audio/ostrzeAudio';
import { escapeHtml } from '../escapeHtml';
import { mountModalCard } from '../mountModalCard';
import { renderSlavicIcon, SLAVIC_ORNAMENT_SVG } from '../slavicIcons';

export interface LoginGateViewParams {
  root: HTMLElement;
  onAuthenticated: (session: AuthSession) => void;
  onOpenCredits?: () => void;
}

export function renderLoginGateView(params: LoginGateViewParams): void {
  const { root, onAuthenticated, onOpenCredits } = params;
  let activeTab: AuthMode = 'password_gate';
  let errorMsg: string | null = null;
  let rememberDevice = true;
  let showPassword = false;
  let busy = false;

  const draw = (focusSelector?: string): void => {
    const isGate = activeTab === 'password_gate';

    const formHtml = isGate
      ? `
        <form class="ostrze-auth-form" id="ostrze-auth-gate-form" novalidate>
          <div class="ostrze-auth-field">
            <label class="ostrze-auth-label" for="ostrze-auth-password">
              ${renderSlavicIcon('lock')}<span>Hasło dostępu do wersji serwerowej</span>
            </label>
            <div class="ostrze-auth-input-wrap">
              <input
                id="ostrze-auth-password"
                class="ostrze-welcome-input ostrze-auth-input"
                type="${showPassword ? 'text' : 'password'}"
                placeholder="Wpisz hasło dostępu..."
                autocomplete="current-password"
                ${busy ? 'disabled' : ''}
              />
              <button
                type="button"
                class="ostrze-auth-eye-btn"
                id="ostrze-auth-toggle-vis"
                aria-label="${showPassword ? 'Ukryj hasło' : 'Pokaż hasło'}"
                title="${showPassword ? 'Ukryj hasło' : 'Pokaż hasło'}"
              >
                ${showPassword ? 'Ukryj' : 'Pokaż'}
              </button>
            </div>
          </div>

          <label class="ostrze-auth-check">
            <input type="checkbox" id="ostrze-auth-remember" ${rememberDevice ? 'checked' : ''} />
            <span>Zapamiętaj sesję na tym urządzeniu</span>
          </label>

          ${
            errorMsg
              ? `<div class="ostrze-error ostrze-auth-error" role="alert" data-auth-error="true">${escapeHtml(errorMsg)}</div>`
              : ''
          }

          <button
            type="submit"
            class="ostrze-btn ostrze-welcome-cta ostrze-auth-submit"
            id="ostrze-auth-submit"
            ${busy ? 'disabled' : ''}
          >
            ${renderSlavicIcon('key')}<span>${busy ? 'Weryfikacja...' : 'Przekrocz Bramę'}</span>
          </button>
        </form>
      `
      : `
        <div class="ostrze-auth-email-panel" data-auth-email-preview="true">
          <div class="ostrze-auth-soon-banner">
            ${renderSlavicIcon('star')}
            <div>
              <strong>Konta przypisane do adresu e-mail — w przygotowaniu</strong>
              <p>W kolejnym etapie założysz własne konto gracza z synchronizacją zapisów w chmurze. Na ten moment wejdź używając hasła w zakładce obok.</p>
            </div>
          </div>

          <div class="ostrze-auth-field is-disabled">
            <label class="ostrze-auth-label" for="ostrze-auth-email-input">Adres e-mail</label>
            <input
              id="ostrze-auth-email-input"
              class="ostrze-welcome-input ostrze-auth-input"
              type="email"
              placeholder="twoj@adres.pl"
              disabled
            />
          </div>

          <div class="ostrze-auth-field is-disabled">
            <label class="ostrze-auth-label" for="ostrze-auth-email-pass">Hasło konta</label>
            <input
              id="ostrze-auth-email-pass"
              class="ostrze-welcome-input ostrze-auth-input"
              type="password"
              placeholder="Minimum 8 znaków"
              disabled
            />
          </div>

          <button type="button" class="ostrze-hub-btn ostrze-auth-back-gate" id="ostrze-auth-switch-gate">
            ${renderSlavicIcon('key')}<span>Wróć do logowania hasłem</span>
          </button>
        </div>
      `;

    mountModalCard(
      root,
      'ostrze-card ostrze-auth-card',
      `
        <div class="ostrze-auth-embers" aria-hidden="true">
          <span class="ostrze-ember-dot ostrze-ember-dot--1"></span>
          <span class="ostrze-ember-dot ostrze-ember-dot--2"></span>
          <span class="ostrze-ember-dot ostrze-ember-dot--3"></span>
          <span class="ostrze-ember-dot ostrze-ember-dot--4"></span>
          <span class="ostrze-ember-dot ostrze-ember-dot--5"></span>
          <span class="ostrze-ember-dot ostrze-ember-dot--6"></span>
        </div>

        <div class="ostrze-auth-header">
          <div class="ostrze-auth-badge">${renderSlavicIcon('lock')}<span>Wersja serwerowa · Dostęp zamknięty</span></div>
          <h1 class="ostrze-welcome-title ostrze-auth-title">VOIDED</h1>
          <div class="ostrze-welcome-ornament" aria-hidden="true">${SLAVIC_ORNAMENT_SVG}</div>
          <p class="ostrze-welcome-subtitle">Na przekór gwiazdom</p>
        </div>

        <div class="ostrze-auth-tabs" role="tablist" aria-label="Metoda logowania">
          <button
            type="button"
            class="ostrze-cs-tab ${isGate ? 'is-active' : ''}"
            data-auth-tab="password_gate"
            role="tab"
            aria-selected="${isGate ? 'true' : 'false'}"
          >
            ${renderSlavicIcon('key')}<span>Hasło dostępu</span>
          </button>
          <button
            type="button"
            class="ostrze-cs-tab ${!isGate ? 'is-active' : ''}"
            data-auth-tab="email_account"
            role="tab"
            aria-selected="${!isGate ? 'true' : 'false'}"
          >
            ${renderSlavicIcon('scroll')}<span>Konto e-mail <em class="ostrze-auth-pill">Wkrótce</em></span>
          </button>
        </div>

        <div class="ostrze-auth-body">
          ${formHtml}
        </div>

        <div class="ostrze-auth-footer">
          <span class="ostrze-auth-hint">Chroniony dostęp testowy</span>
          ${
            onOpenCredits
              ? `<button type="button" class="ostrze-link-btn" id="ostrze-auth-credits">Licencja &amp; Credits</button>`
              : ''
          }
        </div>
      `,
      {
        dataset: { authGate: 'true' },
        overlayClassName: 'ostrze-overlay ostrze-overlay--cinematic'
      }
    );

    root.querySelectorAll<HTMLButtonElement>('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.authTab as AuthMode | undefined;
        if (next && next !== activeTab) {
          ostrzeAudio.unlock();
          ostrzeAudio.playUiClick();
          activeTab = next;
          errorMsg = null;
          draw(next === 'password_gate' ? '#ostrze-auth-password' : undefined);
        }
      });
    });

    root.querySelector('#ostrze-auth-switch-gate')?.addEventListener('click', () => {
      ostrzeAudio.playUiClick();
      activeTab = 'password_gate';
      errorMsg = null;
      draw('#ostrze-auth-password');
    });

    root.querySelector('#ostrze-auth-toggle-vis')?.addEventListener('click', () => {
      const input = root.querySelector<HTMLInputElement>('#ostrze-auth-password');
      const currentVal = input?.value ?? '';
      showPassword = !showPassword;
      draw('#ostrze-auth-password');
      const nextInput = root.querySelector<HTMLInputElement>('#ostrze-auth-password');
      if (nextInput) {
        nextInput.value = currentVal;
        nextInput.focus();
      }
    });

    root.querySelector<HTMLInputElement>('#ostrze-auth-remember')?.addEventListener('change', (e) => {
      rememberDevice = (e.target as HTMLInputElement).checked;
    });

    root.querySelector('#ostrze-auth-credits')?.addEventListener('click', () => {
      ostrzeAudio.playUiClick();
      onOpenCredits?.();
    });

    root.querySelector('#ostrze-auth-gate-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy) return;
      ostrzeAudio.unlock();
      const input = root.querySelector<HTMLInputElement>('#ostrze-auth-password');
      const val = input?.value ?? '';
      busy = true;
      errorMsg = null;
      const result = await authenticateWithGatePassword(val, rememberDevice);
      busy = false;
      if (result.ok && result.session) {
        ostrzeAudio.playQuestEvent('complete');
        onAuthenticated(result.session);
      } else {
        ostrzeAudio.playUiClick();
        errorMsg = result.error ?? 'Nieprawidłowe hasło dostępu.';
        draw('#ostrze-auth-password');
        const card = root.querySelector<HTMLElement>('.ostrze-auth-card');
        card?.classList.add('is-shake');
      }
    });

    const focusTarget = focusSelector
      ? root.querySelector<HTMLElement>(focusSelector)
      : root.querySelector<HTMLElement>('#ostrze-auth-password');
    focusTarget?.focus?.();
  };

  draw();
}
