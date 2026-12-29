import { ostrzeAudio } from '../../audio/ostrzeAudio';
import type { OriginGameData, OstrzeGameState } from '../../data/originTypes';
import {
  ALL_SHRINE_EFFECT_IDS,
  getShrineBlessingByEffectId
} from '../../rules/slavicShrines';
import { getWorldAtmosphere } from '../../rules/worldCycle';
import { escapeHtml } from '../escapeHtml';
import { renderSlavicIcon, type SlavicIconId } from '../slavicIcons';
import type { HubPanelData } from '../OstrzeModalUi';

const TIME_OF_DAY_ICON: Readonly<Record<'swit' | 'dzien' | 'zmierzch' | 'noc', SlavicIconId>> = {
  swit: 'dawn',
  dzien: 'day',
  zmierzch: 'dusk',
  noc: 'night'
};

export interface HubPanelViewHost {
  state: OstrzeGameState;
  data: OriginGameData;
  hubRoot: HTMLElement;
  hubPanel: HubPanelData | null;
  hubCollapsed: boolean;
  lastHubHtml: string;
  isCombatActiveFn: (() => boolean) | null;
  activeLoginGate: unknown;
  activeCredits: unknown;
  activeHelp: unknown;
  activePauseMenu: unknown;
  activeCampaignSummary: unknown;
  activeWelcome: unknown;
  activeSaveKey: unknown;
  activeNarrative: unknown;
  creatorOpen: boolean;
  activeDialogue: unknown;
  activeShop: unknown;
  activeCharacterSheet: unknown;
  activeNoticeBoard: unknown;
  activeTravel: unknown;
  activeCampfire: unknown;
  activeShrine: unknown;
  activePointOfNoReturn: unknown;
  activeEpilogueSlides: unknown;
  onOpenLevelUp: (() => void) | null;
  onFocusObjectiveTarget: ((targetId: string) => void) | null;
  showCharacterSheet: (onClosed?: () => void, initialTab?: 'stats' | 'gear' | 'journal') => void;
  renderHubPanel: () => void;
  escape: (value: string) => string;
  formatActionLabelWithKbd: (label: string) => string;
}

export function renderHubPanelView(host: HubPanelViewHost): void {
  if (
    !host.hubPanel ||
    host.isCombatActiveFn?.() ||
    host.activeLoginGate ||
    host.activeCredits ||
    host.activeHelp ||
    host.activePauseMenu ||
    host.activeCampaignSummary ||
    host.activeWelcome ||
    host.activeSaveKey ||
    host.activeNarrative ||
    host.creatorOpen ||
    host.activeDialogue ||
    host.activeShop ||
    host.activeCharacterSheet ||
    host.activeNoticeBoard ||
    host.activeTravel ||
    host.activeCampfire ||
    host.activeShrine ||
    host.activePointOfNoReturn ||
    host.activeEpilogueSlides
  ) {
    host.lastHubHtml = '';
    host.hubRoot.innerHTML = '';
    return;
  }
  const ch = host.state.character;
  const pendingPts = ch
    ? ch.freeAttributePoints + ch.freeSkillPoints + ch.freePerkPicks
    : 0;
  const hasFreePerk = Boolean(ch && ch.freePerkPicks > 0);
  const levelUpBtnHtml =
    pendingPts > 0
      ? `<button type="button" class="ostrze-hub-btn is-alert ostrze-hub-levelup-btn ostrze-ico-btn" data-hub-levelup="true" title="Otwórz Kartę Postaci [K] i rozdaj punkty rozwoju">${renderSlavicIcon('star')}<span>Awans (+${pendingPts})${hasFreePerk ? ' · Talent!' : ''}</span> <kbd class="ostrze-kbd">K</kbd></button>`
      : '';

  const btns = host.hubPanel.actions
    .map(
      (act) => `
        <button class="ostrze-hub-btn ${act.alert ? 'is-alert' : ''}" data-hub-act="${host.escape(act.id)}" ${act.disabled ? 'disabled' : ''}>
          ${host.formatActionLabelWithKbd(act.label)}
        </button>
      `
    )
    .join('');

  const atmo = getWorldAtmosphere(host.state, host.data);
  const chEffects = ch?.effects ?? [];
  const formatEffectTooltip = (effId: string): string => {
    const def = host.data.effects.find((d) => d.id === effId) as
      | (typeof host.data.effects[number] & {
          description?: string;
          modifiers?: Record<string, number>;
        })
      | undefined;
    const shrine = getShrineBlessingByEffectId(effId);
    if (!def) {
      return shrine ? `${shrine.name}: ${shrine.shortBonus}` : effId;
    }
    const parts: string[] = [];
    if (def.description) parts.push(def.description);
    const mods = def.modifiers;
    if (mods && typeof mods === 'object') {
      const modText = Object.entries(mods)
        .filter(([, v]) => typeof v === 'number' && v !== 0)
        .map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${k}`)
        .join(', ');
      if (modText) parts.push(`(${modText})`);
    }
    return parts.join(' ') || def.name;
  };
  const effectPillsHtml = chEffects
    .slice(0, 4)
    .map((eff) => {
      const def = host.data.effects.find((d) => d.id === eff.id);
      const shrine = def ? null : getShrineBlessingByEffectId(eff.id);
      const isBuff =
        eff.id === 'najedzony' ||
        eff.id === 'mocny_napar' ||
        eff.id === 'natluszczone_ostrze' ||
        ALL_SHRINE_EFFECT_IDS.has(eff.id);
      const tip = formatEffectTooltip(eff.id);
      return `<span class="ostrze-atmo-pill ${isBuff ? 'is-buff' : 'is-debuff'}" title="${host.escape(tip)}">${host.escape(def?.name ?? shrine?.name ?? eff.id)}</span>`;
    })
    .join('');
  const phenomPillHtml = atmo.phenomenonName
    ? `<span class="ostrze-atmo-pill is-phenom" title="${host.escape(atmo.phenomenonSummary ?? '')}">${host.escape(atmo.phenomenonName)}</span>`
    : '';
  const nightStealthPillHtml =
    atmo.timeOfDay === 'noc'
      ? `<span class="ostrze-atmo-pill is-buff" title="Osłona nocy: +10% Skradanie na mapach zewnętrznych">🌙 +10% Skradanie</span>`
      : '';
  const hasAtmoPills = Boolean(phenomPillHtml || nightStealthPillHtml || effectPillsHtml);

  const timeIconId = TIME_OF_DAY_ICON[atmo.timeOfDay] ?? 'night';
  const toggleLabel = host.hubCollapsed ? 'Rozwiń tracker celu' : 'Zwiń tracker celu';

  const nextHubHtml = `
    <div class="ostrze-hub-bar ${host.hubCollapsed ? 'is-collapsed' : ''}">
      <div class="ostrze-hub-header">
        <div class="ostrze-hub-title">${host.escape(host.hubPanel.title)}</div>
        <div class="ostrze-hub-head-right">
          <span class="ostrze-hub-clock ostrze-ico-pill" title="Pora dnia i godzina">${renderSlavicIcon(timeIconId)}<span class="ostrze-num">${host.escape(atmo.timeLabel)} · ${host.escape(atmo.clockText)}</span></span>
          ${
            host.hubCollapsed && pendingPts > 0
              ? `<button type="button" class="ostrze-hub-mini-lvl ostrze-ico-pill" data-hub-levelup="true" title="Awans postaci (+${pendingPts})">${renderSlavicIcon('star')}<span>+${pendingPts}</span></button>`
              : ''
          }
          <button type="button" class="ostrze-hub-toggle" data-hub-toggle aria-expanded="${!host.hubCollapsed}" aria-label="${toggleLabel}" title="${toggleLabel}">
            ${host.hubCollapsed ? '+' : '–'}
          </button>
        </div>
      </div>
      ${
        host.hubCollapsed
          ? ''
          : `
            ${hasAtmoPills ? `<div class="ostrze-atmo-strip">${phenomPillHtml}${nightStealthPillHtml}${effectPillsHtml}</div>` : ''}
            <div class="ostrze-hub-meta">${host.escape(host.hubPanel.statusLine)}</div>
            ${
              host.hubPanel.focusTargetId && host.onFocusObjectiveTarget
                ? `<button type="button" class="ostrze-hub-quests is-focusable" data-hub-focus="${host.escape(host.hubPanel.focusTargetId)}" title="Kliknij, aby wycentrować kamerę na celu"><span>${host.escape(host.hubPanel.questsLine)}</span><span class="ostrze-hub-focus-pill">⌖ Pokaż</span></button>`
                : `<div class="ostrze-hub-quests">${host.escape(host.hubPanel.questsLine)}</div>`
            }
            ${levelUpBtnHtml || btns ? `<div class="ostrze-hub-actions">${levelUpBtnHtml}${btns}</div>` : ''}
          `
      }
    </div>
  `;
  if (nextHubHtml === host.lastHubHtml && host.hubRoot.firstElementChild) {
    return;
  }
  host.lastHubHtml = nextHubHtml;
  host.hubRoot.innerHTML = nextHubHtml;

  host.hubRoot.querySelector('[data-hub-toggle]')?.addEventListener('click', () => {
    host.hubCollapsed = !host.hubCollapsed;
    host.renderHubPanel();
  });

  host.hubRoot.querySelectorAll<HTMLElement>('[data-hub-levelup]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ostrzeAudio.playUiClick();
      if (host.onOpenLevelUp) {
        host.onOpenLevelUp();
      } else {
        host.showCharacterSheet(undefined, 'stats');
      }
    });
  });

  if (!host.hubCollapsed) {
    host.hubRoot.querySelector<HTMLElement>('[data-hub-focus]')?.addEventListener('click', (e) => {
      const targetId = (e.currentTarget as HTMLElement).dataset.hubFocus;
      if (targetId && host.onFocusObjectiveTarget) {
        ostrzeAudio.playUiClick();
        host.onFocusObjectiveTarget(targetId);
      }
    });
    host.hubPanel.actions.forEach((act) => {
      host.hubRoot
        .querySelector(`[data-hub-act="${act.id}"]`)
        ?.addEventListener('click', () => act.onClick());
    });
  }
}

