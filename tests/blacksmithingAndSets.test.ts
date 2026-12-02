import { describe, expect, it } from 'vitest';
import { ORIGIN_DATA } from '../src/game/data/originData';
import {
  canSalvageGearItem,
  canUpgradeGear,
  formatUpgradedItemName,
  getGearUpgradeRequirement,
  getGearUpgradeTier,
  isSmithShop,
  salvageGearItem,
  STEEL_SCRAP_ITEM_ID,
  upgradeGearItem
} from '../src/game/rules/blacksmithing';
import { performCampRecipe } from '../src/game/rules/campCrafting';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import {
  findEquipmentSetForItem,
  getActiveEquipmentSets
} from '../src/game/rules/equipmentSets';
import {
  canSellItemToShop,
  summarizeSellableTrophies
} from '../src/game/rules/shopEconomy';
import { getStats } from '../src/game/rules/stats';

function makeHeroState() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 42);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId: 'miecz',
      attributes: {
        sila: 8,
        zrecznosc: 6,
        krzepa: 6,
        bystrosc: 6,
        rozum: 5,
        oglada: 5,
        fart: 5
      },
      tagged: ['sieczna', 'handel', 'medycyna']
    },
    ORIGIN_DATA
  );
  state.character!.money = 1200;
  return state;
}

describe('Blacksmithing, Equipment Sets & Crafting Economy', () => {
  it('upgrades weapons and armor cleanly through +1 / +2 / +3 and reflects bonuses in getStats', () => {
    const state = makeHeroState();
    expect(isSmithShop('kowal_zbych')).toBe(true);
    expect(isSmithShop('rusznikarz_szkarad')).toBe(true);
    expect(isSmithShop('kram_ostromir')).toBe(false);

    state.inventory.items.push(
      { id: 'miecz_straznika', qty: 1 },
      { id: 'kolczuga_straznicza', qty: 1 },
      { id: STEEL_SCRAP_ITEM_ID, qty: 12 },
      { id: 'skora_dzika', qty: 2 },
      { id: 'zolc_zmij', qty: 2 },
      { id: 'bursztyn_blednika', qty: 2 }
    );
    state.inventory.equipped.bron_glowna = 'miecz_straznika';
    state.inventory.equipped.tulow = 'kolczuga_straznicza';

    const beforeStats = getStats(state, ORIGIN_DATA);

    // Weapon +1 -> +2 -> +3
    expect(upgradeGearItem('miecz_straznika', state, ORIGIN_DATA, 'smith').ok).toBe(true);
    expect(getGearUpgradeTier(state, 'miecz_straznika')).toBe(1);
    expect(formatUpgradedItemName('Miecz strażnika', 1)).toBe('Miecz strażnika +1 (Hartowany)');

    expect(upgradeGearItem('miecz_straznika', state, ORIGIN_DATA, 'smith').ok).toBe(true);
    expect(upgradeGearItem('miecz_straznika', state, ORIGIN_DATA, 'smith').ok).toBe(true);
    expect(getGearUpgradeTier(state, 'miecz_straznika')).toBe(3);
    expect(canUpgradeGear('miecz_straznika', state, ORIGIN_DATA, 'smith').ok).toBe(false);

    // Armor +1 -> +2 -> +3
    expect(upgradeGearItem('kolczuga_straznicza', state, ORIGIN_DATA, 'smith').ok).toBe(true);
    expect(upgradeGearItem('kolczuga_straznicza', state, ORIGIN_DATA, 'smith').ok).toBe(true);
    expect(upgradeGearItem('kolczuga_straznicza', state, ORIGIN_DATA, 'smith').ok).toBe(true);

    const afterStats = getStats(state, ORIGIN_DATA);
    expect(afterStats.derived.bonusDamage).toBe(beforeStats.derived.bonusDamage + 6);
    expect(afterStats.derived.critChance).toBe(beforeStats.derived.critChance + 8);
    expect(afterStats.derived.armor).toBe(beforeStats.derived.armor + 3);
    expect(afterStats.derived.hpMax).toBe(beforeStats.derived.hpMax + 10);
    expect(afterStats.derived.resistOgluszenie).toBe(beforeStats.derived.resistOgluszenie + 10);
  });

  it('salvages unequipped gear into steel scrap, protects equipped gear, and honors lowca_trofeow perk', () => {
    const state = makeHeroState();
    state.inventory.items.push(
      { id: 'miecz_zolnierski', qty: 1 },
      { id: 'topor_zbojecki', qty: 1 },
      { id: 'skora_dzika', qty: 1 }
    );
    state.inventory.equipped.bron_glowna = 'miecz_zolnierski';

    // Cannot salvage sole equipped copy
    expect(canSalvageGearItem('miecz_zolnierski', state, ORIGIN_DATA).ok).toBe(false);

    const baseScrapYield = canSalvageGearItem('topor_zbojecki', state, ORIGIN_DATA).scrapYield;
    const baseTrophySell = canSellItemToShop('skora_dzika', 'kram_szkolny', state, ORIGIN_DATA).price;

    // With lowca_trofeow perk: +1 scrap yield and +15% trophy sell price
    state.character!.perks.push('lowca_trofeow');
    const boostedScrapYield = canSalvageGearItem('topor_zbojecki', state, ORIGIN_DATA).scrapYield;
    const boostedTrophySell = canSellItemToShop('skora_dzika', 'kram_szkolny', state, ORIGIN_DATA).price;
    expect(boostedScrapYield).toBe(baseScrapYield + 1);
    expect(boostedTrophySell).toBeGreaterThanOrEqual(baseTrophySell);

    const salvageRes = salvageGearItem('topor_zbojecki', state, ORIGIN_DATA);
    expect(salvageRes.ok).toBe(true);
    expect(salvageRes.scrapGained).toBe(boostedScrapYield);

    // Steel scrap must NEVER be swept by bulk trophy auto-sell
    const bulk = summarizeSellableTrophies('kram_szkolny', state, ORIGIN_DATA);
    expect(bulk.itemIds).not.toContain(STEEL_SCRAP_ITEM_ID);
  });

  it('supports camp field tempering (+1) with kowal_polowy discount & alchemik_pogorza double brew', () => {
    const state = makeHeroState();
    state.inventory.items.push(
      { id: 'miecz_krotki', qty: 1 },
      { id: STEEL_SCRAP_ITEM_ID, qty: 2 },
      { id: 'ziola_lesne', qty: 10 }
    );
    state.inventory.equipped.bron_glowna = 'miecz_krotki';

    const sword = ORIGIN_DATA.items.find((i) => i.id === 'miecz_krotki')!;
    const normalGold = getGearUpgradeRequirement(sword, 2, state, 'smith').goldCost;

    // Without kowal_polowy, camp temper requires trophy in addition to scrap
    expect(canUpgradeGear('miecz_krotki', state, ORIGIN_DATA, 'camp').ok).toBe(false);

    // With kowal_polowy: 25% smith discount AND camp +1 works with scrap alone
    state.character!.perks.push('kowal_polowy');
    const discountedGold = getGearUpgradeRequirement(sword, 2, state, 'smith').goldCost;
    expect(discountedGold).toBeLessThan(normalGold);

    const temperRes = performCampRecipe({
      state,
      data: ORIGIN_DATA,
      rng: createRng(1),
      recipeId: 'camp_field_temper'
    });
    expect(temperRes.ok).toBe(true);
    expect(getGearUpgradeTier(state, 'miecz_krotki')).toBe(1);

    // Alchemik Pogorza proc yields double potions across multiple brews
    state.character!.perks.push('alchemik_pogorza');
    const rng = createRng(7);
    let sawDouble = false;
    for (let i = 0; i < 5; i++) {
      const res = performCampRecipe({
        state,
        data: ORIGIN_DATA,
        rng,
        recipeId: 'brew_napar_ziol'
      });
      if (res.message.includes('×2')) sawDouble = true;
    }
    expect(sawDouble).toBe(true);
  });

  it('activates Slavic equipment set bonuses (2/3, 3/3, _u1 variants) and mistrz_rynsztunku synergy', () => {
    const state = makeHeroState();
    expect(findEquipmentSetForItem('kolczuga_straznicza_u1')?.id).toBe('straz_wilczego_brodu');

    state.inventory.equipped = {
      tulow: 'kolczuga_straznicza_u1',
      glowa: 'helm_straznika'
    };

    const twoPieceSets = getActiveEquipmentSets(state, ORIGIN_DATA);
    expect(twoPieceSets).toHaveLength(1);
    expect(twoPieceSets[0].equippedCount).toBe(2);
    expect(twoPieceSets[0].unlockedTiers).toHaveLength(1);

    const stats2 = getStats(state, ORIGIN_DATA);

    // Equip 3rd piece -> unlocks 3/3 tier (+2 armor, +10 defense, +15 resist_ogluszenie)
    state.inventory.equipped.nogi = 'buty_straznika';
    const stats3 = getStats(state, ORIGIN_DATA);
    expect(stats3.derived.defense).toBe(stats2.derived.defense + 10);
    expect(stats3.derived.resistOgluszenie).toBe(stats2.derived.resistOgluszenie + 15);

    // Add mistrz_rynsztunku perk -> +1 armor, +6 hpMax extra synergy
    state.character!.perks.push('mistrz_rynsztunku');
    const statsMaster = getStats(state, ORIGIN_DATA);
    expect(statsMaster.derived.armor).toBe(stats3.derived.armor + 1);
    expect(statsMaster.derived.hpMax).toBe(stats3.derived.hpMax + 6);
  });
});
