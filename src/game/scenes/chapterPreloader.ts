import { CHAPTER_CHUNK_LOADERS, CHAPTER_MANIFEST } from './chapterRegistry';
import type { ChapterId } from '../state/saveManager';

export interface NetworkConnectionLike {
  saveData?: boolean;
  effectiveType?: string;
}

/**
 * Resolves the next playable (implemented) campaign chapter from CHAPTER_MANIFEST
 * (prologue -> chapter1 -> chapter2 -> ...). Returns null if the next chapter is not yet implemented.
 */
export function getNextChapterId(current: ChapterId): ChapterId | null {
  const idx = CHAPTER_MANIFEST.findIndex((c) => c.id === current);
  if (idx < 0 || idx + 1 >= CHAPTER_MANIFEST.length) {
    return null;
  }
  const next = CHAPTER_MANIFEST[idx + 1];
  return next.implemented ? next.id : null;
}

/**
 * Resolves the canonical next campaign chapter regardless of whether its milestone is implemented yet.
 */
export function getNextCampaignChapterId(current: ChapterId): ChapterId | null {
  const idx = CHAPTER_MANIFEST.findIndex((c) => c.id === current);
  if (idx < 0 || idx + 1 >= CHAPTER_MANIFEST.length) {
    return null;
  }
  return CHAPTER_MANIFEST[idx + 1].id;
}

/**
 * Respects Save-Data and constrained 2G mobile links before issuing any background prefetch.
 */
export function shouldSkipBackgroundPreload(
  connection?: NetworkConnectionLike | null
): boolean {
  if (!connection) return false;
  if (connection.saveData) return true;
  if (connection.effectiveType === '2g' || connection.effectiveType === 'slow-2g') {
    return true;
  }
  return false;
}

function getNavigatorConnection(): NetworkConnectionLike | null {
  if (typeof navigator === 'undefined') return null;
  const nav = navigator as Navigator & { connection?: NetworkConnectionLike };
  return nav.connection ?? null;
}

export interface ChapterPreloaderOptions {
  /** Custom JS chunk loader per chapter (defaults to dynamic Vite imports). */
  loadChapterChunk?: (chapterId: ChapterId) => Promise<unknown>;
  /** Optional asset URLs to warm in browser cache for a chapter's hub. */
  getHubAssetUrls?: (chapterId: ChapterId) => readonly string[];
  /** Optional override for network connection inspection (useful in tests). */
  getConnection?: () => NetworkConnectionLike | null;
  /** Delay before scheduling idle prefetch after entering a chapter (default 3200 ms). */
  delayMs?: number;
}

const DEFAULT_LOADERS: Partial<Record<ChapterId, () => Promise<unknown>>> = CHAPTER_CHUNK_LOADERS;

function warmImageUrls(urls: readonly string[]): void {
  if (typeof Image === 'undefined') return;
  for (const url of urls) {
    if (!url) continue;
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  }
}

export class ChapterPreloader {
  private readonly preloaded = new Set<ChapterId>();
  private readonly inFlight = new Set<ChapterId>();
  private readonly loadChunk: (chapterId: ChapterId) => Promise<unknown>;
  private readonly getHubAssetUrls?: (chapterId: ChapterId) => readonly string[];
  private readonly getConnection: () => NetworkConnectionLike | null;
  private readonly delayMs: number;
  private delayTimer: number | null = null;
  private idleHandle: number | null = null;

  constructor(options?: ChapterPreloaderOptions) {
    this.loadChunk =
      options?.loadChapterChunk ??
      ((chapterId) => {
        const loader = DEFAULT_LOADERS[chapterId];
        return loader ? loader() : Promise.resolve();
      });
    this.getHubAssetUrls = options?.getHubAssetUrls;
    this.getConnection = options?.getConnection ?? getNavigatorConnection;
    this.delayMs = options?.delayMs ?? 3200;
  }

  public isPreloaded(chapterId: ChapterId): boolean {
    return this.preloaded.has(chapterId);
  }

  public cancelPending(): void {
    if (this.delayTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.delayTimer);
      this.delayTimer = null;
    }
    if (
      this.idleHandle !== null &&
      typeof window !== 'undefined' &&
      'cancelIdleCallback' in window
    ) {
      (window as Window & { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(
        this.idleHandle
      );
      this.idleHandle = null;
    }
  }

  public async preloadChapterNow(chapterId: ChapterId): Promise<boolean> {
    if (this.preloaded.has(chapterId) || this.inFlight.has(chapterId)) {
      return false;
    }
    if (shouldSkipBackgroundPreload(this.getConnection())) {
      return false;
    }

    this.inFlight.add(chapterId);
    try {
      await this.loadChunk(chapterId);
      const urls = this.getHubAssetUrls?.(chapterId);
      if (urls && urls.length > 0) {
        warmImageUrls(urls);
      }
      this.preloaded.add(chapterId);
      return true;
    } catch {
      // Background prefetch must never disrupt live gameplay or pollute console errors
      return false;
    } finally {
      this.inFlight.delete(chapterId);
    }
  }

  /**
   * Schedules an idle-time prefetch of the next chapter after `currentChapter`.
   * Returns the targeted next ChapterId, or null if skipped / no next chapter exists.
   */
  public scheduleNextAfter(currentChapter: ChapterId): ChapterId | null {
    this.cancelPending();
    const nextChapter = getNextChapterId(currentChapter);
    if (!nextChapter || this.preloaded.has(nextChapter)) {
      return null;
    }
    if (shouldSkipBackgroundPreload(this.getConnection())) {
      return null;
    }
    if (typeof window === 'undefined') {
      return nextChapter;
    }

    this.delayTimer = window.setTimeout(() => {
      this.delayTimer = null;
      const run = (): void => {
        this.idleHandle = null;
        void this.preloadChapterNow(nextChapter);
      };
      const idleWindow = window as unknown as {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      };
      if (typeof idleWindow.requestIdleCallback === 'function') {
        this.idleHandle = idleWindow.requestIdleCallback(run, { timeout: 4000 });
      } else {
        this.delayTimer = window.setTimeout(run, 120);
      }
    }, this.delayMs);

    return nextChapter;
  }
}
