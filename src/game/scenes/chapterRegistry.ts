import type { ChapterId } from '../state/saveManager';

export type CampaignRegionId =
  | 'pogorze'
  | 'glusz'
  | 'gwiazdy'
  | 'front'
  | 'stolica'
  | 'loch'
  | 'jarnowo'
  | 'wir';

export interface ChapterPointOfNoReturnMeta {
  title: string;
  destinationLabel: string;
  warningText: string;
  confirmLabel: string;
}

export interface ChapterDescriptor {
  id: ChapterId;
  order: number;
  regionId: CampaignRegionId;
  shortLabel: string;
  devLabel: string;
  defaultSceneId: string;
  urlQueryValue?: string;
  /** Whether this chapter's maps, dialogues, and director are playable in the current build. */
  implemented: boolean;
  /** Point-of-no-return prompt shown when leaving this chapter for the next one. */
  pointOfNoReturn?: ChapterPointOfNoReturnMeta;
}

/**
 * Single source of truth for the full Ostrze campaign (Prolog + Akty I–VI).
 * Playable chapters have `implemented: true`; upcoming milestones flip this flag
 * and register their lazy chunk loader in `CHAPTER_CHUNK_LOADERS`.
 */
export const CHAPTER_MANIFEST: readonly ChapterDescriptor[] = [
  {
    id: 'prologue',
    order: 0,
    regionId: 'pogorze',
    shortLabel: 'Prolog',
    devLabel: 'Prolog — Brzezina',
    defaultSceneId: 'brzezina_dziedziniec',
    implemented: true
  },
  {
    id: 'chapter1',
    order: 1,
    regionId: 'pogorze',
    shortLabel: 'Akt I',
    devLabel: 'Akt I — Wilczy Bród',
    defaultSceneId: 'wilczy_brod',
    urlQueryValue: '1',
    implemented: true,
    pointOfNoReturn: {
      title: 'Przekroczenie Kamiennej Przełęczy',
      destinationLabel: 'Akt II — Głusz (Osada Głuszec)',
      warningText:
        'Za Kamienną Przełęczą zostawisz Pogórze i Wilczy Bród za plecami. Nie wrócisz już do niedokończonych spraw w tym regionie — mapa Pogórza pozostanie dostępna wyłącznie jako kronika.',
      confirmLabel: 'Przekrocz przełęcz (Akt II)'
    }
  },
  {
    id: 'chapter2',
    order: 2,
    regionId: 'glusz',
    shortLabel: 'Akt II',
    devLabel: 'Akt II — Głuszec',
    defaultSceneId: 'gluszec',
    urlQueryValue: '2',
    implemented: true,
    pointOfNoReturn: {
      title: 'Droga ku Szklanemu Wzgórzu',
      destinationLabel: 'Akt III — Gwiazdy (Obserwatorium)',
      warningText:
        'Opuszczasz Głuszec i bory pogranicza. Po wyruszeniu w stronę Szklanego Wzgórza nie wrócisz już do Osady Głuszec — region pozostanie dostępny na mapie wyłącznie jako kronika.',
      confirmLabel: 'Ruszaj ku Obserwatorium (Akt III)'
    }
  },
  {
    id: 'chapter3',
    order: 3,
    regionId: 'gwiazdy',
    shortLabel: 'Akt III',
    devLabel: 'Akt III — Obserwatorium (Gwiazdy)',
    defaultSceneId: 'obserwatorium',
    urlQueryValue: '3',
    implemented: true,
    pointOfNoReturn: {
      title: 'Wymarsz na Front',
      destinationLabel: 'Akt IVa — Front (Obóz na Wroniej Górze)',
      warningText:
        'Opuszczasz Szklane Wzgórze i ruszasz w stronę strefy wojny. Po zejściu na trakt wojenny nie wrócisz już do Obserwatorium.',
      confirmLabel: 'Ruszaj na Front (Akt IVa)'
    }
  },
  {
    id: 'chapter4a',
    order: 4,
    regionId: 'front',
    shortLabel: 'Akt IVa',
    devLabel: 'Akt IVa — Front (Wronia Góra)',
    defaultSceneId: 'oboz_wronia',
    urlQueryValue: '4a',
    implemented: true,
    pointOfNoReturn: {
      title: 'Droga do Ulfgrodu',
      destinationLabel: 'Akt IVb — Stolica (Ulfgród)',
      warningText:
        'Zostawiasz linię frontu i zmierzasz do cesarskiej stolicy. Niedokończone sprawy na froncie zamkną się za tobą.',
      confirmLabel: 'Wkrocz do Ulfgrodu (Akt IVb)'
    }
  },
  {
    id: 'chapter4b',
    order: 5,
    regionId: 'stolica',
    shortLabel: 'Akt IVb',
    devLabel: 'Akt IVb — Ulfgród (Stolica)',
    defaultSceneId: 'ulfgrod',
    urlQueryValue: '4b',
    implemented: true,
    pointOfNoReturn: {
      title: 'Zejście pod Pałac',
      destinationLabel: 'Akt IVc — Loch pod pałacem',
      warningText:
        'Wejście pod Pałac cesarski uruchamia finał wątku stolicy. Nie wrócisz już na ulice Ulfgrodu.',
      confirmLabel: 'Zejdź pod Pałac (Akt IVc)'
    }
  },
  {
    id: 'chapter4c',
    order: 6,
    regionId: 'loch',
    shortLabel: 'Akt IVc',
    devLabel: 'Akt IVc — Loch pod pałacem',
    defaultSceneId: 'loch_pod_palacem',
    urlQueryValue: '4c',
    implemented: true,
    pointOfNoReturn: {
      title: 'Przeprawa na Jarnowo',
      destinationLabel: 'Akt V — Jarnowo (Przystań Jarnowo)',
      warningText:
        'Wsiadasz na statek ku wyspie Jarnowian. Kontynent i sprawy stolicy zostają definitywnie za tobą.',
      confirmLabel: 'Wypłyń na Jarnowo (Akt V)'
    }
  },
  {
    id: 'chapter5',
    order: 7,
    regionId: 'jarnowo',
    shortLabel: 'Akt V',
    devLabel: 'Akt V — Przystań Jarnowo',
    defaultSceneId: 'przystan_jarnowo',
    urlQueryValue: '5',
    implemented: true,
    pointOfNoReturn: {
      title: 'Wejście na Łysą Skałę',
      destinationLabel: 'Akt VI — Wir na Łysej Skale (Finał)',
      warningText:
        'Wchodzisz w finał kampanii. Przed przekroczeniem progu gra zapisze stan „Przed Wirem”, a wszystkie wcześniejsze wybory zdecydują o epilogach.',
      confirmLabel: 'Wejdź w Wir (Akt VI — Finał)'
    }
  },
  {
    id: 'chapter6',
    order: 8,
    regionId: 'wir',
    shortLabel: 'Akt VI',
    devLabel: 'Akt VI — Wir na Łysej Skale',
    defaultSceneId: 'wir_lysa_skala',
    urlQueryValue: '6',
    implemented: true
  }
] as const;

export function getChapterDescriptor(id: ChapterId): ChapterDescriptor {
  return CHAPTER_MANIFEST.find((c) => c.id === id) ?? CHAPTER_MANIFEST[0];
}

export function getImplementedChapters(): readonly ChapterDescriptor[] {
  return CHAPTER_MANIFEST.filter((c) => c.implemented);
}

export function isChapterImplemented(id: ChapterId): boolean {
  return Boolean(CHAPTER_MANIFEST.find((c) => c.id === id)?.implemented);
}

export function getChapterOrder(id: ChapterId): number {
  return getChapterDescriptor(id).order;
}

/**
 * Returns true if every chapter belonging to `regionId` has strictly lower order than `activeChapter`.
 * Used by the world map to render past regions in read-only Chronicle mode after a Point of No Return.
 */
export function isRegionChronicleOnly(
  regionId: CampaignRegionId,
  activeChapter: ChapterId
): boolean {
  const regionChapters = CHAPTER_MANIFEST.filter((c) => c.regionId === regionId);
  if (regionChapters.length === 0) return false;
  const maxRegionOrder = Math.max(...regionChapters.map((c) => c.order));
  return maxRegionOrder < getChapterOrder(activeChapter);
}

export function resolveChapterFromQuery(queryValue: string | null): ChapterId {
  if (!queryValue) return 'prologue';
  const match = CHAPTER_MANIFEST.find(
    (c) => c.implemented && (c.urlQueryValue === queryValue || c.id === queryValue)
  );
  return match?.id ?? 'prologue';
}

/**
 * Dynamic JS chunk loaders per chapter used by both ChapterPreloader and runtime chapter bootstrapping.
 */
export const CHAPTER_CHUNK_LOADERS: Partial<Record<ChapterId, () => Promise<unknown>>> = {
  chapter1: () => import('./Chapter1Director'),
  chapter2: () =>
    Promise.all([import('./Chapter2Director'), import('../data/chapter2Data')]),
  chapter3: () =>
    Promise.all([import('./Chapter3Director'), import('../data/chapter3Data')]),
  chapter4a: () =>
    Promise.all([import('./Chapter4aDirector'), import('../data/chapter4aData')]),
  chapter4b: () =>
    Promise.all([import('./Chapter4bDirector'), import('../data/chapter4bcData')]),
  chapter4c: () =>
    Promise.all([import('./Chapter4cDirector'), import('../data/chapter4bcData')]),
  chapter5: () =>
    Promise.all([import('./Chapter5Director'), import('../data/chapter5Data')]),
  chapter6: () => import('./Chapter6Director')
};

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
