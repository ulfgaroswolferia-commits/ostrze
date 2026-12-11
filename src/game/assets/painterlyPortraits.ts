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
  { id: 'portret_wszebor', label: 'Komendant Wszebor', pattern: /wszebor|komendant/i },
  { id: 'portret_wrzosek', label: 'Karczmarz Wrzosek', pattern: /wrzosek/i },
  { id: 'portret_szkarad', label: 'Rusznikarz Szkarad', pattern: /szkarad|rusznikarz/i },
  { id: 'portret_ostromir', label: 'Kupiec Ostromir', pattern: /ostromir/i },
  { id: 'portret_kowal', label: 'Kowal Zbych', pattern: /zbych/i },
  { id: 'portret_zona_borka', label: 'Żona Borka', pattern: /żona borka|borkowa/i },
  { id: 'portret_corka', label: 'Córka Borka', pattern: /córka/i },
  { id: 'portret_lesniczy', label: 'Leśniczy', pattern: /leśnicz/i },
  { id: 'portret_zwiadowcy', label: 'Zwiadowca', pattern: /zwiadowc/i },
  { id: 'portret_wedrowiec', label: 'Wędrowiec', pattern: /wędrowiec/i },
  { id: 'portret_pielgrzym', label: 'Pielgrzym', pattern: /pielgrzym/i },

  // Act III (Gwiazdy) cast
  { id: 'portret_hieronim', label: 'Hieronim (Astrolog z Obserwatorium)', pattern: /hieronim/i },
  { id: 'portret_brygida', label: 'Brygida (Rzemieślniczka)', pattern: /brygid/i },
  { id: 'portret_stary_zolnierz', label: 'Stary Żołnierz (Ostatnia Strażnica)', pattern: /stary.*żołnierz|stary_zolnierz/i },
  { id: 'portret_pelnomocnik', label: 'Pełnomocnik Rdzenia (Boss Aktu III)', pattern: /pełnomocnik|pelnomocnik/i }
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

export function getPainterlyPortraitById(id: string | undefined): string | null {
  if (!id) return null;
  return runtimePortraits.get(id) ?? BUNDLED_PORTRAITS_BY_ID[id] ?? null;
}

export function listLoadedPainterlyPortraitIds(): string[] {
  const ids = new Set<string>([
    ...Object.keys(BUNDLED_PORTRAITS_BY_ID),
    ...runtimePortraits.keys()
  ]);
  return [...ids].sort();
}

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
