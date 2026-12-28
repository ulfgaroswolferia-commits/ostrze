import { describe, expect, it } from 'vitest';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { createBrzezinaYardScene } from '../src/game/maps/prologueMaps';
import {
  getEnemyDamageMultiplier,
  resolveEnemyOriginId,
  resolvePlayerWeaponDamageType
} from '../src/game/rules/combatEnemyMeta';
import { getGearUpgradeModifiers, isUpgradeableGear } from '../src/game/rules/blacksmithing';
import { resolveQuickBeltSlots, useCombatBeltItem } from '../src/game/rules/combatConsumables';
import { createRng } from '../src/game/rules/dice';
import {
  clearCustomActorSprites,
  registerCustomActorSprite,
  resolveCustomActorSprite
} from '../engine/src/assets/customActorSpriteRegistry';
import { computeReachableTilesBfs } from '../engine/src/assets/terrainBlending';

function makeTestHero(seed = 111) {
  const state = createEmptyOstrzeState(ORIGIN_DATA, seed);
  createCharacter(
    state,
    {
      name: 'Wędrowiec',
      classId: 'miecz',
      attributes: {
        sila: 7,
        zrecznosc: 7,
        krzepa: 6,
        bystrosc: 5,
        rozum: 6,
        oglada: 5,
        fart: 5
      },
      tagged: ['sieczna', 'medycyna', 'skradanie']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Deep Audit Pass 11 Fixes (Balance, Progression, Economy & Engine/Renderer)', () => {
  it('maps Act II boss Zmora z Kopalni to dedicated zmora_kopalni with fair resistances and boss loot', () => {
    const originId = resolveEnemyOriginId('enemy_kopalnia_zmora_boss', 'Zmora z Kopalni');
    expect(originId).toBe('zmora_kopalni');

    const def = ORIGIN_DATA.enemies.find((e) => e.id === 'zmora_kopalni');
    expect(def).toBeDefined();
    expect(def?.armor).toBeLessThanOrEqual(4);
    expect(def?.xp).toBeGreaterThan(0);
    expect(def?.loot && def.loot.length).toBeGreaterThan(0);

    // Must not inherit Prologue upior_nocy's 0.1 physical immunity
    const slashMult = getEnemyDamageMultiplier('zmora_kopalni', 'sieczne', ORIGIN_DATA);
    const pierceMult = getEnemyDamageMultiplier('zmora_kopalni', 'klute', ORIGIN_DATA);
    expect(slashMult).toBeGreaterThanOrEqual(0.5);
    expect(pierceMult).toBeGreaterThanOrEqual(0.5);
  });

  it('restores canonical on-hit status effects on Act III–VI enemies/bosses and sets Setnik Hauk AP to 8', () => {
    const expectedStatusEnemies = [
      'straz_szklanna',
      'kustosz_kabli',
      'szeptacz',
      'pelnomocnik',
      'jarnowski_kowal',
      'cesarski_weszyciel',
      'upior_schodow',
      'niespiacy',
      'sluga_wiru',
      'straznik_wiru',
      'istota_szklanna'
    ];
    for (const id of expectedStatusEnemies) {
      const enemy = ORIGIN_DATA.enemies.find((e) => e.id === id);
      expect(enemy, `Missing enemy ${id}`).toBeDefined();
      const effects = enemy?.attacks?.[0]?.effects ?? [];
      expect(effects.length, `${id} should have on-hit status effects`).toBeGreaterThan(0);
    }

    const hauk = ORIGIN_DATA.enemies.find((e) => e.id === 'setnik_hauk');
    expect(hauk?.ap).toBe(8);
  });

  it('applies reload AP penalty to firearms and crossbows so they cannot fire twice for 3 AP', () => {
    const state = makeTestHero(111);
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createBrzezinaYardScene({ sparingHostile: true }));
    engine.loadCustomScene('brzezina_dziedziniec');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    state.inventory.equipped.bron = 'pistolet_wojskowy';
    const pistolCombatant = engine.getActorCombatant(engine.player);
    expect(pistolCombatant.derived.weaponProfile.baseApCost).toBe(5);

    state.inventory.equipped.bron = 'rusznica';
    const arquebusCombatant = engine.getActorCombatant(engine.player);
    expect(arquebusCombatant.derived.weaponProfile.baseApCost).toBe(6);

    state.inventory.equipped.bron = 'kusza_cesarska';
    const crossbowCombatant = engine.getActorCombatant(engine.player);
    expect(crossbowCombatant.derived.weaponProfile.baseApCost).toBe(5);
  });

  it('allows upgrading Star-Iron artifact weapons, gives spear parity, and scopes Bogdan flag to melee', () => {
    const ostrzeGwiazd = ORIGIN_DATA.items.find((i) => i.id === 'ostrze_gwiazd_bogdana');
    const paraGwiazd = ORIGIN_DATA.items.find((i) => i.id === 'para_gwiazd_bogdana');
    expect(isUpgradeableGear(ostrzeGwiazd)).toBe(true);
    expect(isUpgradeableGear(paraGwiazd)).toBe(true);
    expect(getGearUpgradeModifiers(ostrzeGwiazd!, 3).damage).toBe(6);
    expect(getGearUpgradeModifiers(paraGwiazd!, 3).critChance).toBe(8);
    expect(paraGwiazd?.damage).toEqual([9, 14]);

    const state = makeTestHero(112);
    state.flags.bogdan_gwiezdne_ostrze = true;

    // Melee weapon gets 'gwiezdne' damage type
    state.inventory.equipped.bron = 'miecz_mistrza';
    expect(resolvePlayerWeaponDamageType(state, ORIGIN_DATA)).toBe('gwiezdne');

    // Firearms must NOT receive melee Star-Iron damage type or +3 melee bonus
    state.inventory.equipped.bron = 'rusznica';
    expect(resolvePlayerWeaponDamageType(state, ORIGIN_DATA)).not.toBe('gwiezdne');

    const engine = new OstrzeEngineState();
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    const rangedBonus = engine.player.combat?.customDamageBonus ?? 0;

    state.inventory.equipped.bron = 'miecz_mistrza';
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    const meleeBonus = engine.player.combat?.customDamageBonus ?? 0;
    expect(meleeBonus - rangedBonus).toBe(3);
  });

  it('scales late-game healing consumables with maxHp so high-level heroes recover meaningful HP', () => {
    const state = makeTestHero(113);
    state.inventory.items = [{ id: 'oklad_ziolowy', qty: 1 }];
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createBrzezinaYardScene({ sparingHostile: true }));
    engine.loadCustomScene('brzezina_dziedziniec');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const enemy = engine.npcs.find((n) => n.combat?.isHostile)!;
    engine.startCombatWithEnemy(enemy.id);
    engine.player.combat!.maxHp = 100;
    engine.player.combat!.hp = 40;
    engine.player.combat!.ap = 8;
    state.character!.hp = 40;

    const slots = resolveQuickBeltSlots(state, ORIGIN_DATA, 8, {
      playerHp: 40,
      playerMaxHp: 100,
      hasLivingEnemy: true
    });
    const healSlot = slots.find((s) => s?.itemId === 'oklad_ziolowy');
    expect(healSlot).toBeDefined();

    const result = useCombatBeltItem({
      state,
      data: ORIGIN_DATA,
      rng: createRng(113),
      engine,
      slotIndex: healSlot!.slotIndex
    });
    expect(result.used).toBe(true);
    // Base [8, 14] + 14% of 100 (+14) = at least +22 HP
    expect(engine.player.combat!.hp - 40).toBeGreaterThanOrEqual(22);
  });

  it('normalizes late-weapon _u1/_u2 and kusza_cesarska values to prevent inverted upgrade pricing', () => {
    const mBase = ORIGIN_DATA.items.find((i) => i.id === 'miecz_mistrza');
    const mU1 = ORIGIN_DATA.items.find((i) => i.id === 'miecz_mistrza_u1');
    const mU2 = ORIGIN_DATA.items.find((i) => i.id === 'miecz_mistrza_u2');
    const kusza = ORIGIN_DATA.items.find((i) => i.id === 'kusza_cesarska');
    expect(mBase?.value).toBe(260);
    expect(mU1?.value).toBe(390);
    expect(mU2?.value).toBe(650);
    expect(kusza?.value).toBe(280);
  });

  it('memoizes custom actor sprite resolution and invalidates on register/clear', () => {
    clearCustomActorSprites();
    let matcherCalls = 0;
    registerCustomActorSprite({
      frontUrl: 'test_wolf.webp',
      matcher: (a) => {
        matcherCalls += 1;
        return a.id.includes('wilk');
      }
    });

    const lookup = { id: 'enemy_wilk_1', name: 'Wilk' };
    const first = resolveCustomActorSprite(lookup);
    const second = resolveCustomActorSprite(lookup);
    expect(first?.frontUrl).toBe('test_wolf.webp');
    expect(second).toBe(first);
    expect(matcherCalls).toBe(1);

    clearCustomActorSprites();
    expect(resolveCustomActorSprite(lookup)).toBeNull();
  });

  it('reuses scratch buffers cleanly across repeated computeReachableTilesBfs calls', () => {
    const out = new Set<number>();
    const r1 = computeReachableTilesBfs(
      6,
      6,
      2,
      2,
      2,
      () => true,
      () => 0,
      1,
      out
    );
    expect(r1.size).toBeGreaterThan(8);
    expect(r1.has(2 * 6 + 3)).toBe(true);

    // Second call with smaller grid and blocked center should not leak previous state
    const r2 = computeReachableTilesBfs(
      4,
      4,
      0,
      0,
      1,
      (x, y) => x === 0 && y <= 1,
      () => 0,
      1,
      out
    );
    expect(Array.from(r2)).toEqual([4]);
  });
});
