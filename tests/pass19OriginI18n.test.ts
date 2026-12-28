import { describe, expect, it } from 'vitest';
import { ORIGIN_DATA } from '../src/game/data/originData';
import {
  applyLanguageToOriginData,
  applyOriginOverlay,
  getActiveLanguage,
  getLanguageDisplayLabel
} from '../src/game/i18n/originOverlay';

describe('Pass 19 — Canonical origin/data/lang/en i18n overlay', () => {
  it('applies overlay entries cleanly without mutating the source object', () => {
    const src = [{ id: 'miecz_krotki', name: 'Krótki miecz', description: 'Prosta broń.' }];
    const out = applyOriginOverlay('items.json', src, {
      '[miecz_krotki].name': { t: 'Short Sword' },
      '[miecz_krotki].description': { t: 'A simple blade.' }
    });
    expect(src[0].name).toBe('Krótki miecz');
    expect(out[0].name).toBe('Short Sword');
    expect(out[0].description).toBe('A simple blade.');
  });

  it('switches ORIGIN_DATA live to English and restores Polish losslessly', async () => {
    const originalItemName = ORIGIN_DATA.items.find((i) => i.id === 'miecz_krotki')?.name;
    const originalQuestName = ORIGIN_DATA.quests[0]?.name;
    const kurierStart = ORIGIN_DATA.prologueDialogues.kurier.start;
    const originalKurierText = ORIGIN_DATA.prologueDialogues.kurier.nodes[kurierStart]?.text;

    await applyLanguageToOriginData(ORIGIN_DATA, 'en');
    expect(getActiveLanguage()).toBe('en');
    expect(getLanguageDisplayLabel('en')).toBe('English (EN)');

    const enItemName = ORIGIN_DATA.items.find((i) => i.id === 'miecz_krotki')?.name;
    const enQuestName = ORIGIN_DATA.quests[0]?.name;
    const enKurierText = ORIGIN_DATA.prologueDialogues.kurier.nodes[kurierStart]?.text;

    expect(enItemName).toBeDefined();
    expect(enItemName).not.toBe(originalItemName);
    expect(enQuestName).not.toBe(originalQuestName);
    expect(enKurierText).toBeDefined();
    expect(enKurierText).not.toBe(originalKurierText);

    await applyLanguageToOriginData(ORIGIN_DATA, 'pl');
    expect(getActiveLanguage()).toBe('pl');
    expect(ORIGIN_DATA.items.find((i) => i.id === 'miecz_krotki')?.name).toBe(originalItemName);
    expect(ORIGIN_DATA.quests[0]?.name).toBe(originalQuestName);
    expect(ORIGIN_DATA.prologueDialogues.kurier.nodes[kurierStart]?.text).toBe(originalKurierText);
  });
});
