import type { OriginGameData, OstrzeGameState } from '../../data/originTypes';
import { evaluateAchievements, OSTRZE_ACHIEVEMENTS } from '../../rules/achievements';
import { evaluateBestiaryEntries } from '../../rules/bestiary';
import {
  getDifficultyProfile,
  getIronWillStatus,
  getOstrzeDifficulty,
  type IronWillStatus
} from '../../rules/difficulty';
import { getVisitedOstrzeLocations, OSTRZE_LOCATIONS } from '../../rules/travel';
import { escapeHtml } from '../escapeHtml';
import { mountModalCard } from '../mountModalCard';
import { renderSlavicIcon, SLAVIC_ORNAMENT_SVG } from '../slavicIcons';
import { formatDialogueProseHtml } from './DialogueView';

export interface CampaignSummaryOptions {
  viaOblawa: boolean;
  storyText?: string;
  onStayFreeRoam: () => void;
  onExportHeroKey?: () => void;
  onNewGame?: () => void;
}

export interface CampaignSummaryData {
  title: string;
  subtitle: string;
  moralPathTitle: string;
  epilogueText: string;
  heroName: string;
  className: string;
  level: number;
  xp: number;
  money: number;
  difficultyLabel: string;
  ironWillStatus: IronWillStatus;
  bestiaryUnlocked: number;
  bestiaryMastered: number;
  relicsOwned: number;
  completedQuests: number;
  visitedCount: number;
  totalLocations: number;
  unlockedAchievements: number;
  totalAchievements: number;
  wola: number;
  dlug: number;
  keepsakes: string[];
}

export function buildCampaignSummaryData(
  state: OstrzeGameState,
  data: OriginGameData,
  viaOblawa: boolean,
  storyText?: string
): CampaignSummaryData {
  const ch = state.character;
  const cls = data.classes.find((c) => c.id === ch?.classId);
  const wola = state.vars.wola ?? 0;
  const dlug = state.vars.dlug ?? 0;
  const diff = getDifficultyProfile(getOstrzeDifficulty(state));

  let moralPathTitle = 'Równowaga Wędrowca';
  let moralParagraph =
    'Nie dałeś się złamać ani pychą, ani rozpaczą. Na Szklane Wzgórza idziesz z chłodną głową i pewnym chwytem na rękojeści.';
  if (wola >= dlug + 2) {
    moralPathTitle = 'Ścieżka Woli';
    moralParagraph =
      'Twoje wybory na Pogórzu i w Głuszcu niosły ludziom otuchę mimo cesarskiego cienia. W osadach jeszcze długo będą powtarzać twoje imię z szacunkiem.';
  } else if (dlug >= wola + 2) {
    moralPathTitle = 'Ścieżka Długu';
    moralParagraph =
      'Przetrwałeś za każdą cenę, spłacając światu twardą monetą. Nikt na szlaku nie odważy się stanąć ci na drodze — ale cienie Brzeziny idą tuż za tobą.';
  }

  const routeParagraph =
    typeof storyText === 'string' && storyText.trim()
      ? storyText.trim()
      : viaOblawa
        ? 'Na Wzgórzu Wartowniczym przełamałeś cesarską obławę siłą stali. Szlak na Szklane Wzgórza stoi otworem, a echo bitwy niesie się po całej puszczy.'
        : 'Z podrobionymi papierami i wsparciem mieszkańców Głuszca prześlizgnąłeś się obok cesarskiej obławy. Przed tobą Szklane Wzgórza i Obserwatorium.';

  const completedQuests = Object.values(state.quests).filter((s) => s === 'completed').length;
  const visitedCount = getVisitedOstrzeLocations(state).length;
  const unlockedAchievements = evaluateAchievements(state, data).filter((a) => a.unlocked).length;
  const bestiaryEntries = evaluateBestiaryEntries(state, data);
  const bestiaryUnlocked = bestiaryEntries.filter((e) => e.unlocked).length;
  const bestiaryMastered = bestiaryEntries.filter((e) => e.masterTierActive).length;
  const ownedRelics = new Set<string>();
  for (const item of state.inventory.items) {
    if (item.qty > 0 && item.id.startsWith('relikt_')) ownedRelics.add(item.id);
  }
  for (const eqId of Object.values(state.inventory.equipped)) {
    if (eqId && eqId.startsWith('relikt_')) ownedRelics.add(eqId);
  }
  const keepsakeIds = ['pamiatka_skarimira', 'pamiatka_wojmira', 'pamiatka_ragnoslawy'];
  const keepsakes = state.inventory.items
    .filter((i) => keepsakeIds.includes(i.id) && i.qty > 0)
    .map((i) => data.items.find((d) => d.id === i.id)?.name ?? i.id);

  return {
    title: viaOblawa ? 'Przerwanie Obławy — Koniec Aktu II' : 'Za Głuszcem — Koniec Aktu II',
    subtitle: 'Zapowiedź Aktu III: Obserwatorium na Szklanym Wzgórzu',
    moralPathTitle,
    epilogueText: `${routeParagraph}\n\n${moralParagraph}`,
    heroName: ch?.name ?? 'Adept',
    className: cls?.name ?? 'Szkoła Ostrzy',
    level: ch?.level ?? 1,
    xp: ch?.xp ?? 0,
    money: ch?.money ?? 0,
    difficultyLabel: diff.label,
    ironWillStatus: getIronWillStatus(state),
    bestiaryUnlocked,
    bestiaryMastered,
    relicsOwned: ownedRelics.size,
    completedQuests,
    visitedCount,
    totalLocations: OSTRZE_LOCATIONS.length,
    unlockedAchievements,
    totalAchievements: OSTRZE_ACHIEVEMENTS.length,
    wola,
    dlug,
    keepsakes
  };
}

export function renderCampaignSummaryView(params: {
  root: HTMLElement;
  state: OstrzeGameState;
  data: OriginGameData;
  opts: CampaignSummaryOptions;
  onClose: () => void;
}): void {
  const { root, state, data, opts, onClose } = params;
  const s = buildCampaignSummaryData(state, data, opts.viaOblawa, opts.storyText);

  mountModalCard(
    root,
    'ostrze-card ostrze-summary-card',
    `
        <div class="ostrze-summary-badge ostrze-ico-pill">${renderSlavicIcon('trophy')}<span>${escapeHtml(s.moralPathTitle)} · Trudność: ${escapeHtml(s.difficultyLabel)}${s.ironWillStatus === 'intact' ? ' · 🛡️ Żelazna Wola' : s.ironWillStatus === 'broken' ? ' · 💔 Pieczęć Złamana' : ''}</span></div>
        <h2 class="ostrze-title" style="margin-bottom:4px;">${escapeHtml(s.title)}</h2>
        <p class="ostrze-subtitle ostrze-lore-copy" style="margin-bottom:14px;font-style:italic;">${escapeHtml(s.subtitle)}</p>
        <div class="ostrze-prose ostrze-narrative-prose" style="margin-bottom:14px;">${formatDialogueProseHtml(s.epilogueText)}</div>
        <div class="ostrze-narrative-ornament" aria-hidden="true">${SLAVIC_ORNAMENT_SVG}</div>
        <div class="ostrze-summary-grid">
          <div class="ostrze-panel">
            <h3>Bohater</h3>
            <div class="ostrze-row"><span>Imię i klasa</span><strong>${escapeHtml(s.heroName)} · ${escapeHtml(s.className)}</strong></div>
            <div class="ostrze-row"><span>Poziom / XP</span><strong class="ostrze-num">Poz. ${s.level} (${s.xp} XP)</strong></div>
            <div class="ostrze-row"><span>Sakiewka</span><strong class="ostrze-num">${s.money} gr</strong></div>
            <div class="ostrze-row"><span>Osie moralne</span><strong class="ostrze-num">Wola ${s.wola} · Dług ${s.dlug}</strong></div>
          </div>
          <div class="ostrze-panel">
            <h3>Kronika kampanii</h3>
            <div class="ostrze-row"><span>Ukończone zadania</span><strong class="ostrze-num">${s.completedQuests}</strong></div>
            <div class="ostrze-row"><span>Poznane lokacje</span><strong class="ostrze-num">${s.visitedCount} / ${s.totalLocations}</strong></div>
            <div class="ostrze-row"><span>Dokonania</span><strong class="ostrze-num">${s.unlockedAchievements} / ${s.totalAchievements}</strong></div>
            <div class="ostrze-row"><span>Bestiariusz</span><strong class="ostrze-num">${s.bestiaryUnlocked} wpisów (${s.bestiaryMastered} mistrz.)</strong></div>
            <div class="ostrze-row"><span>Relikty ze skrytek</span><strong class="ostrze-num">${s.relicsOwned}</strong></div>
            <div class="ostrze-row"><span>Pamiątki z Brzeziny</span><strong>${s.keepsakes.length > 0 ? escapeHtml(s.keepsakes.join(', ')) : 'Brak'}</strong></div>
          </div>
        </div>
        <div class="ostrze-summary-actions">
          ${opts.onExportHeroKey ? `<button type="button" class="ostrze-btn ostrze-ico-btn" data-summary-action="export-key">${renderSlavicIcon('key')}<span>Eksportuj Klucz Bohatera (Akt III)</span></button>` : ''}
          <button type="button" class="ostrze-hub-btn ostrze-ico-btn" data-summary-action="free-roam">${renderSlavicIcon('map')}<span>Zostań w okolicach Głuszca</span></button>
          ${opts.onNewGame ? `<button type="button" class="ostrze-hub-btn ostrze-ico-btn" data-summary-action="new-game">${renderSlavicIcon('refresh')}<span>Nowa gra</span></button>` : ''}
        </div>
    `
  );

  root.querySelector('[data-summary-action="free-roam"]')?.addEventListener('click', () => {
    onClose();
    opts.onStayFreeRoam();
  });
  root.querySelector('[data-summary-action="export-key"]')?.addEventListener('click', () => {
    onClose();
    opts.onExportHeroKey?.();
  });
  root.querySelector('[data-summary-action="new-game"]')?.addEventListener('click', () => {
    onClose();
    opts.onNewGame?.();
  });
}
