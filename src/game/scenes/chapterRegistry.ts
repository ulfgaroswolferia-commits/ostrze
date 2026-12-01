import type { ChapterId } from '../state/saveManager';

export interface ChapterDescriptor {
  id: ChapterId;
  shortLabel: string;
  devLabel: string;
  defaultSceneId: string;
  urlQueryValue?: string;
}

/**
 * Single source of truth for registered campaign chapters.
 * Adding Akt III+ starts by appending an entry here (and to VALID_CHAPTER_IDS).
 */
export const CHAPTER_MANIFEST: readonly ChapterDescriptor[] = [
  {
    id: 'prologue',
    shortLabel: 'Prolog',
    devLabel: 'Prolog — Brzezina',
    defaultSceneId: 'brzezina_dziedziniec'
  },
  {
    id: 'chapter1',
    shortLabel: 'Akt I',
    devLabel: 'Akt I — Wilczy Bród',
    defaultSceneId: 'wilczy_brod',
    urlQueryValue: '1'
  },
  {
    id: 'chapter2',
    shortLabel: 'Akt II',
    devLabel: 'Akt II — Głuszec',
    defaultSceneId: 'gluszec',
    urlQueryValue: '2'
  }
] as const;

export function getChapterDescriptor(id: ChapterId): ChapterDescriptor {
  return CHAPTER_MANIFEST.find((c) => c.id === id) ?? CHAPTER_MANIFEST[0];
}

export function resolveChapterFromQuery(queryValue: string | null): ChapterId {
  if (!queryValue) return 'prologue';
  const match = CHAPTER_MANIFEST.find(
    (c) => c.urlQueryValue === queryValue || c.id === queryValue
  );
  return match?.id ?? 'prologue';
}

/**
 * Polymorphic contract implemented by all chapter directors (Prologue, Act I, Act II, Act III+).
 * Allows main.ts to orchestrate save/load, UI refreshes, hotkeys, and dev teleports
 * without chapter-specific if/else chains.
 */
export interface IChapterDirector {
  hasSave?: () => boolean;
  onSaveRequested?: () => void;
  onAutoSave?: () => void;
  onLoadRequested?: () => void;
  onKeyRequested?: () => void;
  onDefeatToPrologue?: () => void;
  refreshUiPanel(): void;
  activateForDevTeleport(): void;
  resetRuntimeState?(): void;
  openTravelModal?(): void;
  enterDefaultScene?(): void;
  restoreFromSave(sceneIdOrStep: string, sceneId?: string): void;
}
