/// <reference types="vite/client" />
import { getSlavicPortrait } from '@ulf/assets/slavicPortraits';

/**
 * Manifest of all planned oil-painted dark Slavic fantasy portraits (Stage C).
 * Drop pre-baked 384x384 WebP files into `src/game/assets/portraits/<id>.webp`
 * and they will automatically override 48x48 `.pix` pixel art across dialogues,
 * character sheet, and character creator.
 */
export interface PainterlyPortraitSpec {
  id: string;
  label: string;
  pattern?: RegExp;
}

export const REQUIRED_PAINTERLY_PORTRAITS: readonly PainterlyPortraitSpec[] = [
  // Hero classes (Character Creator + Character Sheet)
  { id: 'hero_miecz', label: 'Adept Szkoły Ostrzy — Miecz' },
  { id: 'hero_wlocznia', label: 'Adept Szkoły Ostrzy — Włócznia' },

  // Prologue cast
  { id: 'portret_skarimir', label: 'Skarimir (Adept · Miecz)', pattern: /skarimir/i },
  { id: 'portret_ragnoslawa', label: 'Ragnosława (Adeptka · Włócznia)', pattern: /ragnosław/i },
  { id: 'portret_wojmir', label: 'Wojmir (Adept · Pisarczyk)', pattern: /wojmir/i },
  { id: 'portret_gnieworad', label: 'Mistrz Gnieworad', pattern: /gnieworad/i },
  { id: 'portret_instruktor', label: 'Instruktor Radogost', pattern: /instruktor|radogost/i },
  { id: 'portret_kurier', label: 'Kurier w Czerwonym Płaszczu', pattern: /kurier|goniec/i },
  { id: 'portret_kwatermistrz', label: 'Kwatermistrz Dobrogost', pattern: /dobrogost|kwatermistrz/i },
  { id: 'portret_istota', label: 'Istota zza Spadających Gwiazd', pattern: /istot/i },

  // Act I & Act II cast
  { id: 'portret_wszebor', label: 'Komendant Wszebor', pattern: /wszebor|komendant|wartownik|dezerter/i },
  { id: 'portret_wrzosek', label: 'Karczmarz Wrzosek', pattern: /wrzosek/i },
  { id: 'portret_szkarad', label: 'Rusznikarz Szkarad', pattern: /szkarad|rusznikarz/i },
  { id: 'portret_tomasz', label: 'Tomasz (Wędrowiec ze Szklanego Wzgórza)', pattern: /tomasz/i },
  { id: 'portret_wedrowiec', label: 'Wędrowiec', pattern: /wędrowiec|wędrowny/i },
  { id: 'portret_ostromir', label: 'Kupiec Ostromir', pattern: /ostromir|kupiec|kramarz/i },
  { id: 'portret_kowal', label: 'Kowal Zbych', pattern: /zbych/i },
  { id: 'portret_zona_borka', label: 'Żona Borka', pattern: /żona borka|borkowa/i },
  { id: 'portret_corka', label: 'Córka Borka', pattern: /córka/i },
  { id: 'portret_lesniczy', label: 'Leśniczy', pattern: /leśnicz/i },
  { id: 'portret_zwiadowcy', label: 'Zwiadowca', pattern: /zwiadowc/i },
  { id: 'portret_pielgrzym', label: 'Pielgrzym', pattern: /pielgrzym/i },

  // Act III (Gwiazdy) cast
  { id: 'portret_hieronim', label: 'Hieronim (Astrolog z Obserwatorium)', pattern: /hieronim/i },
  { id: 'portret_brygida', label: 'Brygida (Rzemieślniczka)', pattern: /brygid/i },
  { id: 'portret_stary_zolnierz', label: 'Stary Żołnierz (Ostatnia Strażnica)', pattern: /stary.*żołnierz|stary_zolnierz/i },
  { id: 'portret_pelnomocnik', label: 'Pełnomocnik Rdzenia (Boss Aktu III)', pattern: /pełnomocnik|pelnomocnik/i },

  // Act IVa–IVc (Front, Stolica Ulfgród & Loch) cast
  { id: 'portret_kapitan_bratoslaw', label: 'Kapitan Bratosław (Dowódca Frontu)', pattern: /bratosław|bratoslaw/i },
  { id: 'portret_dobromila', label: 'Medyczka Dobromiła', pattern: /dobromi|medyczk/i },
  { id: 'portret_setnik_hauk', label: 'Setnik Hauk', pattern: /hauk/i },
  { id: 'portret_hjalmar', label: 'Hjalmar (Karczmarz w Ulfgrodzie)', pattern: /hjalmar/i },
  { id: 'portret_smyk', label: 'Smyk (Uliczny Informator)', pattern: /smyk/i },
  { id: 'portret_cesarz', label: 'Cesarz Ragnomir', pattern: /cesarz|ragnomir/i },
  { id: 'portret_niespiacy', label: 'Nieśpiący (Strażnik Lochu)', pattern: /nieśpiąc|niespiac/i },

  // Act V–VI (Jarnowo & Wir na Łysej Skale) cast
  { id: 'portret_hetman', label: 'Hetman Skjeldomir', pattern: /hetman|skjeldomir/i },
  { id: 'portret_kowal_wyspy', label: 'Kowal Ragnar (Jarnowo)', pattern: /ragnar|kowal.*wysp/i },
  { id: 'portret_kapitan_przystani', label: 'Kapitan Wars (Przystań)', pattern: /kapitan.*wars|kapitan.*przystan/i },
  { id: 'portret_straznik_szkla', label: 'Strażnik Czarnego Szkła', pattern: /strażnik.*szkł|straznik.*szkl/i },

  // Stage 6B — Secondary NPC portraits (Acts I–V)
  { id: 'portret_pisarz', label: 'Pisarz / Skarbnik / Kustosz', pattern: /pisarz|skarbnik|kustosz|astronom|uczony|alchemik/i },
  { id: 'portret_szyper', label: 'Szyper / Bosman / Przewoźnik', pattern: /szyper|bosman|marynarz|rybak|przewoźnik|przewoznik/i },
  { id: 'portret_siostra_ciszy', label: 'Siostra Ciszy / Zielarka', pattern: /siostra|zielark|znachork/i },
  { id: 'portret_soltys', label: 'Sołtys (Starosta Osady Głuszec)', pattern: /sołtys|soltys/i },
  { id: 'portret_grabarz', label: 'Grabarz / Guślarz / Dozorca', pattern: /grabarz|guślarz|guslarz|dozorca/i },
  { id: 'portret_szuler', label: 'Szuler / Kieszonkowiec / Rzezimieszek', pattern: /szuler|kieszonkowiec|rzezimieszek|szpieg|dłużnik|dluznik/i }
];

// Auto-discover any baked WebP portraits placed in src/game/assets/portraits/*.webp
const PORTRAIT_WEBP_MODULES = import.meta.glob<string>('./portraits/*.webp', {
  eager: true,
  import: 'default'
});

const BUNDLED_PORTRAITS_BY_ID: Record<string, string> = {};
for (const [filePath, url] of Object.entries(PORTRAIT_WEBP_MODULES)) {
  const fileName = filePath.split(/[\\/]/).pop() ?? '';
  const id = fileName.replace(/\.webp$/i, '');
  if (id) {
    BUNDLED_PORTRAITS_BY_ID[id] = url;
  }
}

const runtimePortraits = new Map<string, string>();

export function registerRuntimePainterlyPortrait(id: string, url: string): void {
  runtimePortraits.set(id, url);
}

export function clearRuntimePainterlyPortraits(): void {
  runtimePortraits.clear();
}

const PORTRAIT_ID_ALIASES: Readonly<Record<string, string>> = {
  portret_medyczka: 'portret_dobromila',
  portret_hauk: 'portret_setnik_hauk'
};

export function getPainterlyPortraitById(id: string | undefined): string | null {
  if (!id) return null;
  const canonicalId = PORTRAIT_ID_ALIASES[id] ?? id;
  return runtimePortraits.get(canonicalId) ?? BUNDLED_PORTRAITS_BY_ID[canonicalId] ?? null;
}

export function listLoadedPainterlyPortraitIds(): string[] {
  const ids = new Set<string>([
    ...Object.keys(BUNDLED_PORTRAITS_BY_ID),
    ...runtimePortraits.keys()
  ]);
  return [...ids].sort();
}

/**
 * Secondary archetype fallback patterns checked only when no primary named portrait matched.
 * Ensures secondary NPCs across Acts I–VI display fitting oil-painted portraits instead of 48x48 `.pix` fallbacks
 * until dedicated Stage 6 portraits are generated.
 */
const ARCHETYPE_PORTRAIT_FALLBACKS: ReadonlyArray<{ id: string; pattern: RegExp }> = [
  { id: 'portret_wszebor', pattern: /strażnik|straznik|gwardzist|kapral|sierżant|sierzant|porucznik|kapitan bratosław|dowódca patrolu/i },
  { id: 'portret_stary_zolnierz', pattern: /żołnierz|zolnierz|najemnik|maruder/i },
  { id: 'portret_kowal', pattern: /cieśla|ciesla|kowal polowy/i },
  { id: 'portret_wrzosek', pattern: /kantynier/i },
  { id: 'portret_dobromila', pattern: /siostra|zielark|znachork/i },
  { id: 'portret_hieronim', pattern: /astronom|uczony|alchemik|kustosz|pisarz|skarbnik/i },
  { id: 'portret_kapitan_przystani', pattern: /szyper|bosman|marynarz|rybak|przewoźnik|przewoznik/i },
  { id: 'portret_kurier', pattern: /posłaniec|poslaniec|herold/i },
  { id: 'portret_smyk', pattern: /kieszonkowiec|szuler|szpieg|rzezimieszek|chłopak|chlopak|dłużnik|dluznik/i },
  { id: 'portret_ostromir', pattern: /furman|rymarz|szewc|druciarz|świecarz|swiecarz|przekupk|piekark|młynarz|mlynarz|sołtys|soltys/i },
  { id: 'portret_zona_borka', pattern: /młynark|mlynark|wdowa|mieszkank|stara (rojka|kamieniarka)/i },
  { id: 'portret_pielgrzym', pattern: /guślarz|guslarz|zielarz|grabarz|dozorca|pasterz|kopacz|górnik|gornik|kłusownik|klusownik|gajowy|zbieracz|złomiarz|zlomiarz|uczeń|uczen/i }
];

/**
 * Resolves a painterly oil-painted WebP portrait URL for a dialogue speaker or explicit portrait ID.
 * Returns null if no painterly portrait has been generated yet (caller falls back to `.pix` or engine SVG).
 */
export function resolvePainterlyPortraitUrl(
  speaker: string,
  explicitPortrait?: string
): string | null {
  if (explicitPortrait) {
    const exact = getPainterlyPortraitById(explicitPortrait);
    if (exact) return exact;
  }
  for (const spec of REQUIRED_PAINTERLY_PORTRAITS) {
    if (spec.pattern && spec.pattern.test(speaker)) {
      const url = getPainterlyPortraitById(spec.id);
      if (url) return url;
    }
  }
  for (const fallback of ARCHETYPE_PORTRAIT_FALLBACKS) {
    if (fallback.pattern.test(speaker)) {
      const url = getPainterlyPortraitById(fallback.id);
      if (url) return url;
    }
  }
  return null;
}

/**
 * Resolves the hero portrait URL for a given class (`miecz`, `wlocznia`, `luk`),
 * falling back to `hero_miecz` or the engine's procedural Slavic portrait.
 */
export function resolveHeroPortraitUrl(classId?: string): string {
  if (classId) {
    const byClass = getPainterlyPortraitById(`hero_${classId.toLowerCase()}`);
    if (byClass) return byClass;
  }
  return getPainterlyPortraitById('hero_miecz') ?? getSlavicPortrait('player');
}
