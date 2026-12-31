import { describe, expect, it } from 'vitest';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { getQuickBeltCapacity, pinItemToQuickBelt } from '../src/game/rules/combatConsumables';
import { createRng } from '../src/game/rules/dice';
import { executeDialogueActions } from '../src/game/rules/dialogueEngine';
import {
  computeFirearmMisfireChance,
  getFirearmTacticalProps,
  isOriginFirearm
} from '../src/game/rules/firearmRules';
import { getMergedShopStock, sellInventoryItemToShop } from '../src/game/rules/shopEconomy';
import { advanceWorldTimeAndPhenomena } from '../src/game/rules/worldCycle';

function makeHero() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 18);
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
  return state;
}

describe('Pass 18 — Shop buyback, dynamic quickSlots, appetite/sleepClears, removeEffect & firearm rules', () => {
  it('adds player-sold items back into shop buyback stock', () => {
    const state = makeHero();
    state.inventory.items.push({ id: 'srebrny_kubek', qty: 2 });
    const shop = ORIGIN_DATA.shops.find((s) => !s.buys || s.buys.includes('misc')) ?? ORIGIN_DATA.shops[0];
    const shopId = shop.id;
    const beforeQty = getMergedShopStock(shopId, state, ORIGIN_DATA).find((s) => s.id === 'srebrny_kubek')?.qty ?? 0;
    const res = sellInventoryItemToShop('srebrny_kubek', shopId, state, ORIGIN_DATA);
    expect(res.sold).toBe(true);
    const afterQty = getMergedShopStock(shopId, state, ORIGIN_DATA).find((s) => s.id === 'srebrny_kubek')?.qty ?? 0;
    expect(afterQty).toBe(beforeQty + 1);
  });

  it('reads dynamic quick-belt capacity from equipped belt and allows pinning up to 6 slots', () => {
    const state = makeHero();
    expect(getQuickBeltCapacity(state, ORIGIN_DATA)).toBe(4);
    const beltWithMore = ORIGIN_DATA.items.find(
      (i) => i.slot === 'pas' && typeof (i as unknown as { quickSlots?: number }).quickSlots === 'number'
    );
    if (beltWithMore) {
      state.inventory.equipped.pas = beltWithMore.id;
      const cap = getQuickBeltCapacity(state, ORIGIN_DATA);
      expect(cap).toBeGreaterThanOrEqual(4);
      expect(cap).toBeLessThanOrEqual(6);
    }
    pinItemToQuickBelt(state, 4, 'opatrunek');
    expect(state.inventory.quickBelt?.[4]).toBe('opatrunek');
  });

  it('supports removeEffect in dialogue actions and sleepClears + hunger escalation in worldCycle', () => {
    const state = makeHero();
    state.character!.effects.push({ id: 'zatrucie', stacks: 1 });
    executeDialogueActions([{ removeEffect: 'zatrucie' }], state, ORIGIN_DATA);
    expect(state.character!.effects.some((e) => e.id === 'zatrucie')).toBe(false);

    // Clear any food so hunger escalates cleanly past 32h -> glod
    state.inventory.items = state.inventory.items.filter((e) => {
      const def = ORIGIN_DATA.items.find((i) => i.id === e.id);
      return !def?.food && def?.type !== 'food' && !(def as { tags?: string[] } | undefined)?.tags?.includes('jedzenie');
    });
    advanceWorldTimeAndPhenomena({
      state,
      data: ORIGIN_DATA,
      rng: createRng(18),
      deltaMinutes: 34 * 60
    });
    expect(state.character!.effects.some((e) => e.id === 'glod')).toBe(true);
  });

  it('computes canonical firearm misfireChance and tactical fear/smoke properties', () => {
    const state = makeHero();
    const firearm = ORIGIN_DATA.items.find((i) => isOriginFirearm(i));
    expect(firearm).toBeDefined();
    if (!firearm || !isOriginFirearm(firearm)) return;

    const chance = computeFirearmMisfireChance(state, ORIGIN_DATA, firearm);
    expect(chance).toBeGreaterThanOrEqual(1);
    expect(chance).toBeLessThanOrEqual(firearm.misfireChance ?? 100);

    const props = getFirearmTacticalProps(firearm);
    expect(props.fear).toBeGreaterThanOrEqual(0);
    expect(props.smoke).toBeGreaterThanOrEqual(0);
  });
});
