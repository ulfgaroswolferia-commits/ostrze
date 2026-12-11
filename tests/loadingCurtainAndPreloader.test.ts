import { describe, expect, it, vi } from 'vitest';
import {
  ChapterPreloader,
  getNextChapterId,
  shouldSkipBackgroundPreload
} from '../src/game/scenes/chapterPreloader';
import {
  LOADING_CURTAIN_TIPS,
  LoadingCurtainView,
  pickLoadingTip
} from '../src/game/ui/loadingCurtainView';

function createFakeDomMount() {
  const attrs = new Map<string, string>();
  const classes = new Set<string>();
  const titleEl = { textContent: '' };
  const subtitleEl = { textContent: '' };
  const barFillEl = { style: { width: '' } };
  const tipEl = { textContent: '' };

  const rootEl = {
    className: '',
    innerHTML: '',
    dataset: {} as Record<string, string>,
    setAttribute: (k: string, v: string) => attrs.set(k, v),
    getAttribute: (k: string) => attrs.get(k) ?? null,
    classList: {
      add: (...cls: string[]) => cls.forEach((c) => classes.add(c)),
      remove: (...cls: string[]) => cls.forEach((c) => classes.delete(c)),
      contains: (c: string) => classes.has(c)
    },
    querySelector: (sel: string) => {
      if (sel === '.ostrze-loading-title') return titleEl;
      if (sel === '.ostrze-loading-subtitle') return subtitleEl;
      if (sel === '.ostrze-loading-bar-fill') return barFillEl;
      if (sel === '.ostrze-loading-tip') return tipEl;
      return null;
    },
    remove: vi.fn()
  };

  const mountTo = { appendChild: vi.fn() } as unknown as HTMLElement;
  return { rootEl, attrs, titleEl, subtitleEl, barFillEl, tipEl, mountTo };
}

describe('Chapter Preloader & Loading Curtain', () => {
  it('resolves the next chapter sequentially from CHAPTER_MANIFEST', () => {
    expect(getNextChapterId('prologue')).toBe('chapter1');
    expect(getNextChapterId('chapter1')).toBe('chapter2');
    expect(getNextChapterId('chapter2')).toBe('chapter3');
    expect(getNextChapterId('chapter3')).toBe('chapter4a');
    expect(getNextChapterId('chapter4a')).toBe('chapter4b');
    expect(getNextChapterId('chapter4b')).toBe('chapter4c');
    expect(getNextChapterId('chapter4c')).toBe('chapter5');
    expect(getNextChapterId('chapter5')).toBe('chapter6');
    expect(getNextChapterId('chapter6')).toBeNull();
  });

  it('skips background prefetch on Save-Data and slow 2G links', () => {
    expect(shouldSkipBackgroundPreload(null)).toBe(false);
    expect(shouldSkipBackgroundPreload({ saveData: false, effectiveType: '4g' })).toBe(false);
    expect(shouldSkipBackgroundPreload({ saveData: true, effectiveType: '4g' })).toBe(true);
    expect(shouldSkipBackgroundPreload({ saveData: false, effectiveType: '2g' })).toBe(true);
    expect(shouldSkipBackgroundPreload({ saveData: false, effectiveType: 'slow-2g' })).toBe(true);
  });

  it('prefetches next chapter once, respects Save-Data, and swallows chunk failures gracefully', async () => {
    const loader = vi.fn().mockResolvedValue(undefined);
    const preloader = new ChapterPreloader({
      loadChapterChunk: loader,
      getConnection: () => ({ saveData: false, effectiveType: '4g' }),
      delayMs: 10
    });

    expect(await preloader.preloadChapterNow('chapter1')).toBe(true);
    expect(preloader.isPreloaded('chapter1')).toBe(true);
    // Second call is a no-op (already cached)
    expect(await preloader.preloadChapterNow('chapter1')).toBe(false);
    expect(loader).toHaveBeenCalledTimes(1);

    // Save-Data blocks prefetch
    const saveDataLoader = vi.fn().mockResolvedValue(undefined);
    const saveDataPreloader = new ChapterPreloader({
      loadChapterChunk: saveDataLoader,
      getConnection: () => ({ saveData: true, effectiveType: '4g' })
    });
    expect(saveDataPreloader.scheduleNextAfter('prologue')).toBeNull();
    expect(await saveDataPreloader.preloadChapterNow('chapter1')).toBe(false);
    expect(saveDataLoader).not.toHaveBeenCalled();

    // Failing dynamic import never throws unhandled error
    const failingPreloader = new ChapterPreloader({
      loadChapterChunk: vi.fn().mockRejectedValue(new Error('network offline')),
      getConnection: () => null
    });
    expect(await failingPreloader.preloadChapterNow('chapter2')).toBe(false);
    expect(failingPreloader.isPreloaded('chapter2')).toBe(false);
  });

  it('shows, updates progress, and guarantees curtain cleanup even when transition throws', async () => {
    const fake = createFakeDomMount();
    const prevDocument = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = {
      createElement: () => fake.rootEl,
      body: fake.mountTo
    };

    try {
      const curtain = new LoadingCurtainView({ isDevFast: true, mountTo: fake.mountTo });

      expect(LOADING_CURTAIN_TIPS.length).toBeGreaterThanOrEqual(5);
      expect(pickLoadingTip(0)).toBe(LOADING_CURTAIN_TIPS[0]);
      expect(fake.attrs.get('data-loading-curtain')).toBe('hidden');

      const result = await curtain.runWithTransition(
        { title: 'Akt I — Wilczy Bród', subtitle: 'Ładowanie…', progress: 30 },
        async (updateProgress) => {
          expect(curtain.isVisible()).toBe(true);
          expect(fake.attrs.get('data-loading-curtain')).toBe('visible');
          expect(fake.titleEl.textContent).toBe('Akt I — Wilczy Bród');
          updateProgress(85, 'Gotowe');
          expect(fake.barFillEl.style.width).toBe('85%');
          expect(fake.subtitleEl.textContent).toBe('Gotowe');
          return 'ok';
        }
      );
      expect(result).toBe('ok');
      expect(curtain.isVisible()).toBe(false);
      expect(fake.attrs.get('data-loading-curtain')).toBe('hidden');

      // Guaranteed cleanup on error
      await expect(
        curtain.runWithTransition({ title: 'Akt II' }, async () => {
          throw new Error('boom');
        })
      ).rejects.toThrow('boom');
      expect(curtain.isVisible()).toBe(false);
      expect(fake.attrs.get('data-loading-curtain')).toBe('hidden');

      // DEV fast mode skips travel pulse
      curtain.pulseMapTransition('Stary Młyn');
      expect(curtain.isVisible()).toBe(false);

      curtain.destroy();
      expect(fake.rootEl.remove).toHaveBeenCalledTimes(1);
    } finally {
      (globalThis as { document?: unknown }).document = prevDocument;
    }
  });
});
