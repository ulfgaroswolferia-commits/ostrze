import { resolveEpilogueIllustration } from '../../assets/epilogueIllustrations';
import { getPainterlyPortraitById } from '../../assets/painterlyPortraits';
import type { CampaignFinaleSummary } from '../../rules/epilogueResolver';
import { escapeHtml } from '../escapeHtml';
import { mountModalCard } from '../mountModalCard';
import { renderStoryVistaBannerHtml } from '../storyVistaBanner';

export interface EpilogueSlidesOptions {
  summary: CampaignFinaleSummary;
  onExportHeroKey?: () => void;
  onNewGame?: () => void;
  onClose?: () => void;
  /** Preserves slide index across modal re-renders (e.g. returning from Export Key modal). */
  slideIndex?: number;
}

/**
 * Classic CRPG Fallout / Pillars-style illustrated Epilogue Slideshow modal
 * with slide progression, portrait art, final campaign statistics, and New Game / Export controls.
 */
export function renderEpilogueSlidesView(params: {
  root: HTMLElement;
  options: EpilogueSlidesOptions;
  onClose: () => void;
}): void {
  const { root, options, onClose } = params;
  const { summary } = options;
  let slideIdx = Math.max(0, Math.min(summary.slides.length - 1, options.slideIndex ?? 0));

  const draw = (): void => {
    options.slideIndex = slideIdx;
    const slide = summary.slides[slideIdx] ?? summary.slides[0];
    const isFirst = slideIdx === 0;
    const isLast = slideIdx >= summary.slides.length - 1;
    const portraitUrl = slide.portraitId ? getPainterlyPortraitById(slide.portraitId) : null;
    const epilogueArt = resolveEpilogueIllustration(slide.id, summary.endingKind);
    const bannerHtml = epilogueArt.url
      ? `<div class="ostrze-narrative-art-frame ostrze-epilogue-art-frame" data-epilogue-art="${escapeHtml(epilogueArt.id)}" style="margin-bottom:14px;border-radius:10px;overflow:hidden;border:1px solid rgba(229,184,105,0.35);"><img src="${escapeHtml(epilogueArt.url)}" alt="${escapeHtml(slide.title)}" style="display:block;width:100%;max-height:190px;object-fit:cover;" /></div>`
      : `<div data-epilogue-art="${escapeHtml(epilogueArt.id)}" style="margin-bottom:14px;">${renderStoryVistaBannerHtml(epilogueArt.fallbackArtId, slide.title, 'ostrze-narrative-art-frame')}</div>`;

    const portraitHtml = portraitUrl
      ? `<img src="${escapeHtml(portraitUrl)}" alt="${escapeHtml(slide.title)}" style="width:92px;height:92px;border-radius:10px;object-fit:cover;border:1px solid rgba(229,184,105,0.45);flex-shrink:0;" />`
      : `<div style="width:68px;height:68px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:2rem;background:rgba(229,184,105,0.12);border:1px solid rgba(229,184,105,0.35);flex-shrink:0;" aria-hidden="true">${slide.icon}</div>`;

    const paragraphsHtml = slide.paragraphs
      .map(
        (p) =>
          `<p class="ostrze-text" style="margin:0 0 12px;line-height:1.62;color:#efe3cb;">${escapeHtml(p)}</p>`
      )
      .join('');

    const statsHtml = isLast
      ? `
        <div data-epilogue-stats="true" style="margin:14px 0;padding:12px 14px;border-radius:10px;background:rgba(255,255,255,0.04);border:1px solid rgba(229,184,105,0.3);display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;font-size:0.88rem;color:#dfd2b8;">
          <div><strong>Bohater:</strong> ${escapeHtml(summary.stats.heroName)} (${escapeHtml(summary.stats.classLabel)})</div>
          <div><strong>Poziom:</strong> ${summary.stats.level} (${summary.stats.xp} XP)</div>
          <div><strong>Dni w drodze:</strong> ${summary.stats.days}</div>
          <div><strong>Majątek:</strong> ${summary.stats.money} gr</div>
          <div><strong>Wola / Dług:</strong> ${summary.stats.wola} / ${summary.stats.dlug}</div>
          <div><strong>Odkryte lokacje:</strong> ${summary.stats.visitedLocations}</div>
          <div><strong>Pokonani bossowie:</strong> ${summary.stats.defeatedBosses}/${summary.stats.totalBosses}</div>
          <div><strong>Osiągnięcia:</strong> ${summary.stats.unlockedAchievements}/${summary.stats.totalAchievements}</div>
        </div>
      `
      : '';

    const progressDots = summary.slides
      .map(
        (_s, idx) =>
          `<span style="display:inline-block;width:${idx === slideIdx ? 22 : 8}px;height:8px;border-radius:999px;background:${idx === slideIdx ? '#f2c97d' : 'rgba(242,201,125,0.28)'};transition:width 180ms ease;"></span>`
      )
      .join('');

    mountModalCard(
      root,
      'ostrze-card ostrze-epilogue-card',
      `
        ${bannerHtml}
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
          ${portraitHtml}
          <div>
            <div style="font-size:0.78rem;letter-spacing:0.12em;text-transform:uppercase;color:#e5b869;font-weight:700;">
              ${escapeHtml(slide.eyebrow)} (${slideIdx + 1}/${summary.slides.length})
            </div>
            <h2 class="ostrze-title" style="margin:3px 0 0;">${escapeHtml(slide.title)}</h2>
          </div>
        </div>

        <div data-epilogue-slide="${escapeHtml(slide.id)}" style="margin:8px 0 12px;">
          ${paragraphsHtml}
        </div>

        ${statsHtml}

        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:16px;padding-top:12px;border-top:1px solid rgba(229,184,105,0.22);">
          <div style="display:flex;align-items:center;gap:6px;" aria-hidden="true">${progressDots}</div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${
              !isFirst
                ? `<button type="button" class="ostrze-btn" data-epilogue-prev="true">← Poprzedni</button>`
                : ''
            }
            ${
              !isLast
                ? `<button type="button" class="ostrze-btn ostrze-btn-primary" data-epilogue-next="true">Następny slajd →</button>`
                : `
                  ${options.onExportHeroKey ? `<button type="button" class="ostrze-btn" data-epilogue-export="true">🔑 Eksportuj klucz</button>` : ''}
                  ${options.onNewGame ? `<button type="button" class="ostrze-btn" data-epilogue-newgame="true">⚔️ Nowa Gra</button>` : ''}
                  <button type="button" class="ostrze-btn ostrze-btn-primary" data-epilogue-finish="true">Zakończ kronikę</button>
                `
            }
          </div>
        </div>
      `,
      { dataset: { epilogueModal: 'true' } }
    );

    root.querySelector<HTMLButtonElement>('[data-epilogue-prev]')?.addEventListener('click', () => {
      if (slideIdx > 0) {
        slideIdx -= 1;
        draw();
      }
    });
    root.querySelector<HTMLButtonElement>('[data-epilogue-next]')?.addEventListener('click', () => {
      if (slideIdx < summary.slides.length - 1) {
        slideIdx += 1;
        draw();
      }
    });
    root.querySelector<HTMLButtonElement>('[data-epilogue-export]')?.addEventListener('click', () => {
      options.onExportHeroKey?.();
    });
    root.querySelector<HTMLButtonElement>('[data-epilogue-newgame]')?.addEventListener('click', () => {
      onClose();
      options.onNewGame?.();
    });
    root.querySelector<HTMLButtonElement>('[data-epilogue-finish]')?.addEventListener('click', () => {
      onClose();
      options.onClose?.();
    });
  };

  draw();
}
