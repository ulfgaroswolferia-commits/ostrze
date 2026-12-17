import { describe, expect, it } from 'vitest';
import {
  REQUIRED_EPILOGUE_ILLUSTRATIONS,
  resolveEpilogueIllustration
} from '../src/game/assets/epilogueIllustrations';
import {
  getPainterlyPortraitById,
  resolvePainterlyPortraitUrl
} from '../src/game/assets/painterlyPortraits';
import {
  renderStoryVistaBannerHtml,
  resolveStoryVistaTheme
} from '../src/game/ui/storyVistaBanner';

describe('Stage 5A & 6A — Act IV–VI StoryVistaBanner, Epilogue Art Loader & Portrait Coverage', () => {
  it('resolves and renders dedicated painterly SVG vistas for all Act IV–VI regions', () => {
    const expected: Array<[string, string]> = [
      ['oboz_wronia', 'war_front'],
      ['pole_bitwy', 'war_front'],
      ['ulfgrod', 'imperial_capital'],
      ['palac', 'imperial_capital'],
      ['loch_pod_palacem', 'palace_dungeon'],
      ['stare_wodociagi', 'palace_dungeon'],
      ['przystan_jarnowo', 'sea_harbor'],
      ['stocznia', 'sea_harbor'],
      ['wir_lysa_skala', 'void_vortex'],
      ['dom_czarnego_szkla', 'void_vortex']
    ];

    for (const [artId, theme] of expected) {
      expect(resolveStoryVistaTheme(artId)).toBe(theme);
      const html = renderStoryVistaBannerHtml(artId, `Vista ${artId}`);
      expect(html).toContain(`data-vista-theme="${theme}"`);
      expect(html).toContain('<svg class="ostrze-vista-svg"');
    }
  });

  it('maps all 6 epilogue slide combinations to canonical illustration IDs and valid vista fallbacks', () => {
    expect(REQUIRED_EPILOGUE_ILLUSTRATIONS).toHaveLength(6);

    const war = resolveEpilogueIllustration('slide_wojna', 'swiety_spokoj');
    const emperor = resolveEpilogueIllustration('slide_cesarz', 'swiety_spokoj');
    const allies = resolveEpilogueIllustration('slide_listy', 'swiety_spokoj');
    const blade = resolveEpilogueIllustration('slide_ostrze', 'swiety_spokoj');
    const peace = resolveEpilogueIllustration('slide_final', 'swiety_spokoj');
    const silence = resolveEpilogueIllustration('slide_final', 'cisza_po_wirze');

    expect(war.id).toBe('epilog_wojna');
    expect(emperor.id).toBe('epilog_cesarz');
    expect(allies.id).toBe('epilog_towarzysze');
    expect(blade.id).toBe('epilog_ostrze');
    expect(peace.id).toBe('epilog_swiety_spokoj');
    expect(silence.id).toBe('epilog_cisza_po_wirze');

    expect(resolveStoryVistaTheme(war.fallbackArtId)).toBe('war_front');
    expect(resolveStoryVistaTheme(emperor.fallbackArtId)).toBe('imperial_capital');
    expect(resolveStoryVistaTheme(silence.fallbackArtId)).toBe('void_vortex');
  });

  it('provides painterly oil portrait coverage for Act I–VI secondary speakers without overriding named bosses/NPCs', () => {
    // Primary named portraits must keep exact priority
    expect(resolvePainterlyPortraitUrl('Strażnik Czarnego Szkła')).toBe(
      getPainterlyPortraitById('portret_straznik_szkla')
    );
    expect(resolvePainterlyPortraitUrl('Kowal Ragnar')).toBe(
      getPainterlyPortraitById('portret_kowal_wyspy')
    );

    // Secondary speakers now resolve to fitting oil portraits instead of null
    const secondarySpeakers = [
      'Kapitan Bratosław',
      'Pisarz Atrament',
      'Szyper Bjarn',
      'Siostra Halina',
      'Grabarz Łopata',
      'Szuler Mszczuj',
      'Astronom Gwidon',
      'Sołtys Wawrzyn',
      'Cieśla Stoczniowy',
      'Młynarka Dobrosława'
    ];
    for (const speaker of secondarySpeakers) {
      expect(
        resolvePainterlyPortraitUrl(speaker),
        `Expected oil portrait fallback for ${speaker}`
      ).toBeTruthy();
    }
  });
});
