import { describe, expect, it } from 'vitest';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { filterAndSortInventoryEntries } from '../src/game/rules/inventoryFilter';
import {
  computeItemPowerScore,
  countBackpackUpgrades,
  isItemUpgradeForState
} from '../src/game/rules/itemComparison';
import { summarizeSellableTrophies } from '../src/game/rules/shopEconomy';

function makeTestState() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 42);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId: 'miecz',
      attributes: {
        sila: 6,
        zrecznosc: 6,
        krzepa: 6,
        bystrosc: 6,
        rozum: 6,
        oglada: 6,
        fart: 5
      },
      tagged: ['sieczna', 'skradanie', 'handel']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Ergonomia & UI/UX 2.0 (Sortowanie, Ulepszenia, Bezpieczne Łupy)', () => {
  it('detects gear upgrades and counts backpack upgrades accurately', () => {
    const state = makeTestState();
    const basicTunic = ORIGIN_DATA.items.find((i) => i.slot === 'tulow' && (i.armor ?? 0) <= 2)!;
    const relicMail = ORIGIN_DATA.items.find((i) => i.id === 'relikt_kolczuga_gwardii')!;
    expect(basicTunic).toBeDefined();
    expect(relicMail).toBeDefined();
    state.inventory.equipped.tulow = basicTunic.id;

    expect(isItemUpgradeForState(basicTunic, state, ORIGIN_DATA)).toBe(false);
    expect(isItemUpgradeForState(relicMail, state, ORIGIN_DATA)).toBe(true);

    const count = countBackpackUpgrades(
      [
        { id: basicTunic.id, qty: 1 },
        { id: relicMail.id, qty: 1 }
      ],
      state,
      ORIGIN_DATA
    );
    expect(count).toBe(1);
  });

  it('sorts inventory entries by upgrades, value, and power while pinning equipped gear first', () => {
    const state = makeTestState();
    const basicTunic = ORIGIN_DATA.items.find((i) => i.slot === 'tulow' && (i.armor ?? 0) <= 2)!;
    const relicMail = ORIGIN_DATA.items.find((i) => i.id === 'relikt_kolczuga_gwardii')!;
    const consumable = ORIGIN_DATA.items.find((i) => i.type === 'consumable')!;
    state.inventory.equipped.tulow = basicTunic.id;
    const entries = [
      { id: consumable.id, qty: 2 },
      { id: basicTunic.id, qty: 1 },
      { id: relicMail.id, qty: 1 }
    ];

    const byUpgrades = filterAndSortInventoryEntries(
      entries,
      state.inventory.equipped,
      ORIGIN_DATA,
      'all',
      'upgrades',
      state
    );
    expect(byUpgrades[0].id).toBe(basicTunic.id);
    expect(byUpgrades[1].id).toBe(relicMail.id);

    const byValue = filterAndSortInventoryEntries(
      entries,
      state.inventory.equipped,
      ORIGIN_DATA,
      'all',
      'value',
      state
    );
    expect(byValue[0].id).toBe(basicTunic.id);
    expect(byValue[1].id).toBe(relicMail.id);

    const byPower = filterAndSortInventoryEntries(
      entries,
      state.inventory.equipped,
      ORIGIN_DATA,
      'all',
      'power',
      state
    );
    expect(byPower[0].id).toBe(basicTunic.id);
    expect(computeItemPowerScore(relicMail, state)).toBeGreaterThan(
      computeItemPowerScore(basicTunic, state)
    );
  });

  it('protects camp crafting ingredients from bulk trophy selling', () => {
    const state = makeTestState();
    state.inventory.items.push({ id: 'ziola_lesne', qty: 3 });
    state.inventory.items.push({ id: 'loj_do_ostrza', qty: 2 });
    const shopId = ORIGIN_DATA.shops[0]?.id ?? 'kram_szkolny';
    const summary = summarizeSellableTrophies(shopId, state, ORIGIN_DATA);

    expect(summary.itemIds).not.toContain('ziola_lesne');
    expect(summary.itemIds).not.toContain('loj_do_ostrza');
  });
});
