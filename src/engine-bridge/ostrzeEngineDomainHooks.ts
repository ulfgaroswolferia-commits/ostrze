import { registerIsoSceneDomainHooks, type GroundDecalKind } from '@ulf/renderer/isoDomainHooks';

export const OSTRZE_BLOCKING_MODAL_SELECTORS = [
  '.ostrze-overlay',
  '.ostrze-mobile-drawer-backdrop.is-open'
] as const;

export const OSTRZE_UI_OVERLAY_SELECTORS = ['.ostrze-overlay'] as const;

export const OSTRZE_OUTDOOR_MAP_HINTS = [
  'wir_lysa_skala',
  'wir na łysej skale',
  'przystan_jarnowo',
  'przystań jarnowo',
  'plac_wiece',
  'brama_wschodnia'
] as const;

let registered = false;

export function registerOstrzeEngineDomainHooks(): void {
  if (registered) return;
  registered = true;
  registerIsoSceneDomainHooks({
    extraBlockingModalSelectors: OSTRZE_BLOCKING_MODAL_SELECTORS,
    extraUiOverlaySelectors: OSTRZE_UI_OVERLAY_SELECTORS,
    extraOutdoorMapHints: OSTRZE_OUTDOOR_MAP_HINTS,
    firearmAttackerMatcher: (attacker) => {
      const text = `${attacker.id ?? ''} ${attacker.name ?? ''} ${attacker.mainHand ?? ''}`.toLowerCase();
      return /setnik_hauk|\bhauk\b/.test(text);
    },
    actorDecalKindResolver: (actor): GroundDecalKind | null => {
      const identity = `${actor.id ?? ''} ${actor.name ?? ''}`.toLowerCase();
      if (/pełnomocnik|pelnomocnik|sługa wiru|sluga wiru|kustosz|szeptacz|istot/.test(identity)) {
        return 'glass_crack';
      }
      return null;
    }
  });
}
