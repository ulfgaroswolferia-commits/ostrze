import { describe, expect, it } from 'vitest';
import { ORIGIN_DATA } from '../src/game/data/originData';
import {
  canUpgradeGear,
  FORGE_TROPHY_MATERIAL_IDS,
  getForgeMaterialTierHint,
  getGearUpgradeRequirement,
  isSmithShop,
  STEEL_SCRAP_ITEM_ID
} from '../src/game/rules/blacksmithing';
import { createCharacter, createEmptyOstrzeState, xpRequiredForLevel } from '../src/game/rules/character';
import {
  sellAllTrophiesToShop,
  summarizeSellableTrophies
} from '../src/game/rules/shopEconomy';

function makeHeroState() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId: 'miecz',
      attributes: { sila: 7, zrecznosc: 7, krzepa: 6, bystrosc: 5, rozum: 6, oglada: 5, fart: 5 },
      tagged: ['sieczna', 'wymowa', 'skradanie']
    },
    ORIGIN_DATA
  );
  state.character!.money = 1000;
  return state;
}

describe('Economy, Blacksmithing & Progression Audit (Acts I-VI)', () => {
  it('provides Forge access and Steel Scrap stock in every major Act I-V', () => {
    const smithShopsByAct = [
      'kowal_brod',
      'kowal_gluszec_sklep',
      'warsztat_brygidy',
      'kuznia_polowa',
      'szklarz',
      'sklep_stoczni'
    ];

    for (const shopId of smithShopsByAct) {
      expect(isSmithShop(shopId), `${shopId} must expose Forge UI`).toBe(true);
      const shop = ORIGIN_DATA.shops.find((s) => s.id === shopId);
      expect(shop, `${shopId} must exist in ORIGIN_DATA.shops`).toBeDefined();
      expect(
        shop!.stock.some((entry) => entry.id === STEEL_SCRAP_ITEM_ID && entry.qty >= 4),
        `${shopId} must stock ${STEEL_SCRAP_ITEM_ID}`
      ).toBe(true);
    }
  });

  it('caps Forge gold costs at healthy CRPG ceilings and accepts Act III-V tier-3 materials', () => {
    const state = makeHeroState();
    const masterSword = ORIGIN_DATA.items.find((i) => i.id === 'miecz_mistrza')!;
    expect(masterSword.value).toBeLessThanOrEqual(300);

    const req1 = getGearUpgradeRequirement(masterSword, 1, state, 'smith');
    const req2 = getGearUpgradeRequirement(masterSword, 2, state, 'smith');
    const req3 = getGearUpgradeRequirement(masterSword, 3, state, 'smith');

    expect(req1.goldCost).toBeLessThanOrEqual(120);
    expect(req2.goldCost).toBeLessThanOrEqual(220);
    expect(req3.goldCost).toBeLessThanOrEqual(360);

    const lateTier3Mats = ['rdzen_szklany', 'stal_cesarska', 'odlamek_czarnego_szkla'];
    for (const matId of lateTier3Mats) {
      expect(ORIGIN_DATA.items.some((i) => i.id === matId)).toBe(true);
      expect(FORGE_TROPHY_MATERIAL_IDS.has(matId)).toBe(true);
      expect(getForgeMaterialTierHint(matId)).toBe('+3');
      expect(req3.acceptedTrophyIds).toContain(matId);
    }

    // Verify +3 Runiczny upgrade succeeds with Act III rdzen_szklany
    state.inventory.items.push({ id: 'miecz_mistrza', qty: 1 });
    state.inventory.items.push({ id: STEEL_SCRAP_ITEM_ID, qty: 5 });
    state.inventory.items.push({ id: 'rdzen_szklany', qty: 1 });
    state.inventory.gearUpgrades = { miecz_mistrza: 2 };
    const check = canUpgradeGear('miecz_mistrza', state, ORIGIN_DATA, 'smith');
    expect(check.ok).toBe(true);
    expect(check.matchedTrophyId).toBe('rdzen_szklany');
  });

  it('stocks top-tier Sword and Spear in late-game shops (Act IVa & Act V)', () => {
    for (const shopId of ['kuznia_polowa', 'sklep_stoczni']) {
      const shop = ORIGIN_DATA.shops.find((s) => s.id === shopId)!;
      expect(shop.stock.some((e) => e.id === 'miecz_mistrza')).toBe(true);
      expect(shop.stock.some((e) => e.id === 'para_wloczni_kutych')).toBe(true);
    }
  });

  it('protects all forge trophies, relics, and set items during 1-click bulk sell', () => {
    const state = makeHeroState();
    state.inventory.items.push(
      { id: 'skora_dzika', qty: 2 },
      { id: 'rog_utopca', qty: 1 },
      { id: 'odlamek_krateru', qty: 1 },
      { id: 'rdzen_szklany', qty: 1 },
      { id: STEEL_SCRAP_ITEM_ID, qty: 4 }
    );

    const summary = summarizeSellableTrophies('kramarz_brod', state, ORIGIN_DATA);
    expect(summary.itemIds).not.toContain('skora_dzika');
    expect(summary.itemIds).not.toContain('rog_utopca');
    expect(summary.itemIds).not.toContain('odlamek_krateru');
    expect(summary.itemIds).not.toContain('rdzen_szklany');
    expect(summary.itemIds).not.toContain(STEEL_SCRAP_ITEM_ID);

    const res = sellAllTrophiesToShop('kramarz_brod', state, ORIGIN_DATA);
    expect(res.soldCount).toBe(0);
    expect(state.inventory.items.find((i) => i.id === 'rog_utopca')?.qty).toBe(1);
    expect(state.inventory.items.find((i) => i.id === 'rdzen_szklany')?.qty).toBe(1);
  });

  it('keeps the quadratic XP curve aligned with target Act I-VI levels (Lv 2..11)', () => {
    const xpStep = ORIGIN_DATA.rules.leveling.xpStep;
    expect(xpStep).toBe(150);
    // Target thresholds: Lv 2 = 150, Lv 5 = 1500, Lv 7 = 3150, Lv 11 = 8250, Lv 12 = 9900
    expect(xpRequiredForLevel(2, xpStep)).toBe(150);
    expect(xpRequiredForLevel(5, xpStep)).toBe(1500);
    expect(xpRequiredForLevel(7, xpStep)).toBe(3150);
    expect(xpRequiredForLevel(11, xpStep)).toBe(8250);
    expect(xpRequiredForLevel(12, xpStep)).toBe(9900);
  });
});
