/// <reference types="vite/client" />
import type { CampaignEndingKind } from '../rules/epilogueResolver';

export interface EpilogueIllustrationSpec {
  id: string;
  slideId: string;
  endingKind?: CampaignEndingKind;
  fallbackArtId: string;
  label: string;
}

/**
 * Manifest of the 6 planned oil-painted Epilogue illustrations (Stage 5).
 * Drop pre-baked 512px WebP files (`--no-keyout`) into `src/game/assets/epilogues/<id>.webp`
 * and EpilogueSlidesView will automatically display them instead of the StoryVistaBanner fallback.
 */
export const REQUIRED_EPILOGUE_ILLUSTRATIONS: readonly EpilogueIllustrationSpec[] = [
  {
    id: 'epilog_wojna',
    slideId: 'slide_wojna',
    fallbackArtId: 'oboz_wronia',
    label: 'Epilog I — Koniec Wojny nad Szarą i Przystanią Jarnowo'
  },
  {
    id: 'epilog_cesarz',
    slideId: 'slide_cesarz',
    fallbackArtId: 'ulfgrod',
    label: 'Epilog II — Los Cesarstwa i Ulfgrodu'
  },
  {
    id: 'epilog_towarzysze',
    slideId: 'slide_listy',
    fallbackArtId: 'oboz',
    label: 'Epilog III — Listy ze Szlaku i Towarzysze'
  },
  {
    id: 'epilog_ostrze',
    slideId: 'slide_ostrze',
    fallbackArtId: 'krater_gwiazdy',
    label: 'Epilog IV — Ostrze Gwiazd, Prawda i Dług'
  },
  {
    id: 'epilog_swiety_spokoj',
    slideId: 'slide_final',
    endingKind: 'swiety_spokoj',
    fallbackArtId: 'koniec',
    label: 'Zakończenie — Święty spokój'
  },
  {
    id: 'epilog_cisza_po_wirze',
    slideId: 'slide_final',
    endingKind: 'cisza_po_wirze',
    fallbackArtId: 'wir_lysa_skala',
    label: 'Zakończenie — Cisza po wirze'
  }
];

const EPILOGUE_WEBP_MODULES = import.meta.glob<string>('./epilogues/*.webp', {
  eager: true,
  import: 'default'
});

const BUNDLED_EPILOGUES_BY_ID: Record<string, string> = {};
for (const [filePath, url] of Object.entries(EPILOGUE_WEBP_MODULES)) {
  const fileName = filePath.split(/[\\/]/).pop() ?? '';
  const id = fileName.replace(/\.webp$/i, '');
  if (id) {
    BUNDLED_EPILOGUES_BY_ID[id] = url;
  }
}

export function resolveEpilogueIllustration(
  slideId: string,
  endingKind: CampaignEndingKind
): { id: string; url: string | null; fallbackArtId: string } {
  const spec =
    REQUIRED_EPILOGUE_ILLUSTRATIONS.find(
      (item) => item.slideId === slideId && (!item.endingKind || item.endingKind === endingKind)
    ) ?? REQUIRED_EPILOGUE_ILLUSTRATIONS[0];
  return {
    id: spec.id,
    url: BUNDLED_EPILOGUES_BY_ID[spec.id] ?? null,
    fallbackArtId: spec.fallbackArtId
  };
}
