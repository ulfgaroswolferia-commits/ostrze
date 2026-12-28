import { describe, expect, it } from 'vitest';
import engineSrc from '../src/engine-bridge/OstrzeEngineState.ts?raw';
import modalUiSrc from '../src/game/ui/OstrzeModalUi.ts?raw';
import mainSrc from '../src/main.ts?raw';
import ch3Src from '../src/game/scenes/Chapter3Director.ts?raw';
import ch4aSrc from '../src/game/scenes/Chapter4aDirector.ts?raw';
import ch4bSrc from '../src/game/scenes/Chapter4bDirector.ts?raw';
import ch5Src from '../src/game/scenes/Chapter5Director.ts?raw';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { resolveQuickBeltSlots } from '../src/game/rules/combatConsumables';

describe('Pass 20 — Runtime wiring audit fixes (buyback, quickSlots, firearm, i18n startup/lazy, hub visitors)', () => {
  it('wires getMergedShopStock into the [data-buy] click handler in OstrzeModalUi', () => {
    const buyIdx = modalUiSrc.indexOf("querySelectorAll<HTMLElement>('[data-buy]')");
    expect(buyIdx).toBeGreaterThan(-1);
    const slice = modalUiSrc.slice(buyIdx, buyIdx + 420);
    expect(slice).toContain('getMergedShopStock(shopId, this.state, this.data)');
  });

  it('wires firearm misfire and fear/smoke rules into OstrzeEngineState combat', () => {
    expect(engineSrc).toContain('computeFirearmMisfireChance');
    expect(engineSrc).toContain('getFirearmTacticalProps');
    expect(engineSrc).toContain('isOriginFirearm');
  });

  it('resolves dynamic quick-belt length from equipped belt quickSlots', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 20);
    createCharacter(
      state,
      {
        name: 'Wędrowiec',
        classId: 'miecz',
        attributes: { sila: 8, zrecznosc: 7, krzepa: 6, bystrosc: 5, rozum: 5, oglada: 5, fart: 5 },
        tagged: ['sieczna', 'wymowa', 'skradanie']
      },
      ORIGIN_DATA
    );
    expect(resolveQuickBeltSlots(state, ORIGIN_DATA, 6).length).toBe(4);
    const bigBelt = ORIGIN_DATA.items.find(
      (i) => i.slot === 'pas' && ((i as unknown as { quickSlots?: number }).quickSlots ?? 0) > 4
    );
    if (bigBelt) {
      state.inventory.equipped.pas = bigBelt.id;
      expect(resolveQuickBeltSlots(state, ORIGIN_DATA, 6).length).toBeGreaterThan(4);
    }
  });

  it('auto-applies saved EN language on startup & lazy chapter loads, and wires hub visitors across Acts III–V', () => {
    expect(mainSrc).toContain("if (getActiveLanguage() === 'en')");
    expect(ch3Src).toContain("locationId: 'obserwatorium'");
    expect(ch4aSrc).toContain("locationId: 'oboz_wronia'");
    expect(ch4bSrc).toContain("locationId: 'ulfgrod'");
    expect(ch5Src).toContain("locationId: 'przystan_jarnowo'");
  });
});
