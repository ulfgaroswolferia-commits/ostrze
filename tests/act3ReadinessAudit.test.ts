import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { REQUIRED_PAINTERLY_ACTORS } from '../src/game/assets/painterlyActors';
import { resolvePainterlyPortraitUrl } from '../src/game/assets/painterlyPortraits';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { WORLD_MAP_REGION_IDS, getRegionForLocation } from '../src/game/data/worldMapData';
import { evaluateAchievements, evaluateCampaignProgress } from '../src/game/rules/achievements';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { getShopSellPrice } from '../src/game/rules/shopEconomy';
import { Chapter2Director } from '../src/game/scenes/Chapter2Director';
import {
  CHAPTER_MANIFEST,
  getChapterDescriptor,
  getImplementedChapters,
  resolveChapterFromQuery
} from '../src/game/scenes/chapterRegistry';

function makeHeroState(handelBonus = 0) {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 12345);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId: 'miecz',
      attributes: {
        sila: 6,
        zrecznosc: 6,
        krzepa: 5,
        bystrosc: 5,
        rozum: 6,
        oglada: 8,
        fart: 5
      },
      tagged: ['sieczna', 'wymowa', 'handel']
    },
    ORIGIN_DATA
  );
  if (handelBonus > 0 && state.character) {
    state.character.skillPoints.handel = (state.character.skillPoints.handel ?? 0) + handelBonus;
  }
  return state;
}

describe('Akt III+ Readiness & Code Review Regression Fixes', () => {
  it('resolves chapters from CHAPTER_MANIFEST and query parameters without hardcoded branches', () => {
    expect(getImplementedChapters().map((c) => c.id)).toEqual([
      'prologue',
      'chapter1',
      'chapter2',
      'chapter3',
      'chapter4a',
      'chapter4b',
      'chapter4c',
      'chapter5',
      'chapter6'
    ]);
    expect(CHAPTER_MANIFEST.map((c) => c.id)).toEqual([
      'prologue',
      'chapter1',
      'chapter2',
      'chapter3',
      'chapter4a',
      'chapter4b',
      'chapter4c',
      'chapter5',
      'chapter6'
    ]);
    expect(getChapterDescriptor('chapter2').defaultSceneId).toBe('gluszec');
    expect(resolveChapterFromQuery('2')).toBe('chapter2');
    expect(resolveChapterFromQuery('chapter1')).toBe('chapter1');
    expect(resolveChapterFromQuery(null)).toBe('prologue');
    expect(WORLD_MAP_REGION_IDS).toEqual(['pogorze', 'glusz', 'gwiazdy', 'front', 'stolica', 'jarnowo', 'wir']);
    expect(getRegionForLocation('gluszec')).toBe('glusz');
    expect(getRegionForLocation('wilczy_brod')).toBe('pogorze');
  });

  it('unlocks Act II completion & swamp achievements from canonical director flags and populates progress.chapters', () => {
    const state = makeHeroState();
    state.flags.akt3a_koniec = true;
    state.flags.bagna_utopce_pokonane = true;

    const achievements = evaluateAchievements(state, ORIGIN_DATA);
    const gluszecAch = achievements.find((a) => a.id === 'zwyciezca_gluszec');
    const swampAch = achievements.find((a) => a.id === 'lowca_topielcow');
    expect(gluszecAch?.unlocked).toBe(true);
    expect(swampAch?.unlocked).toBe(true);

    const progress = evaluateCampaignProgress(state, ORIGIN_DATA);
    expect(progress.act2Pct).toBe(100);
    expect(progress.chapters.length).toBeGreaterThanOrEqual(8);
    expect(progress.chapters.find((c) => c.id === 'chapter2')?.pct).toBe(100);
  });

  it('uses rules.json sellHandelDiv (400) rather than stale 250 fallback for shop sell prices', () => {
    const state = makeHeroState(40);
    // With sellBase=0.45 and sellHandelDiv=400, sell mult is ~0.45 + handel/400 (not handel/250)
    const sellPrice = getShopSellPrice(100, 'kram_ostromira', state, ORIGIN_DATA);
    const sellPriceWithExplicit250 = getShopSellPrice(100, 'kram_ostromira', state, {
      ...ORIGIN_DATA,
      rules: {
        ...ORIGIN_DATA.rules,
        shop: { buyBase: 1.5, sellBase: 0.45, sellHandelDiv: 250 }
      } as typeof ORIGIN_DATA.rules
    });
    expect(sellPrice).toBeLessThan(sellPriceWithExplicit250);
  });

  it('prevents Stage E unique NPC matchers and portraits from colliding with Act II smith/innkeeper', () => {
    const matchKey = (id: string, name: string) =>
      REQUIRED_PAINTERLY_ACTORS.find((bp) => bp.matcher?.({ id, name }))?.key;

    expect(matchKey('npc_kowal_zbych', 'Kowal Zbych')).toBe('kowal');
    expect(matchKey('npc_kowal_bogdan', 'Kowal Bogdan')).toBe('kupiec');
    expect(matchKey('npc_wrzosek', 'Karczmarz Wrzosek')).toBe('karczmarz');
    expect(matchKey('npc_karczmarz_kogut', 'Karczmarz z Koguta')).toBe('kupiec');

    expect(resolvePainterlyPortraitUrl('Kowal Zbych')).not.toBeNull();
    expect(resolvePainterlyPortraitUrl('Kowal Bogdan')).toBeNull();
    expect(resolvePainterlyPortraitUrl('Karczmarz Wrzosek')).not.toBeNull();
    expect(resolvePainterlyPortraitUrl('Karczmarz z Koguta')).toBeNull();
  });

  it('restores chapter2Completed from state flags on save load so finished Act II does not re-trigger', () => {
    const state = makeHeroState();
    state.flags.akt3a_koniec = true;
    state.flags.akt2_ukonczony = true;
    const engine = new OstrzeEngineState();
    const ch2 = new Chapter2Director({
      engine,
      state,
      rng: createRng(42),
      data: ORIGIN_DATA
    });
    ch2.restoreFromSave('gluszec');
    expect((ch2 as unknown as { chapter2Completed: boolean }).chapter2Completed).toBe(true);
  });
});
