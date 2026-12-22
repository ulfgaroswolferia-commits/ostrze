import { describe, expect, it, vi } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { registerChapter3Data } from '../src/game/data/chapter3Data';
import { registerChapter4aData } from '../src/game/data/chapter4aData';
import { registerChapter4bcData } from '../src/game/data/chapter4bcData';
import { registerChapter5Data } from '../src/game/data/chapter5Data';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { WORLD_LORE_TRACES } from '../src/game/data/worldLoreTraces';
import { BESTIARY_META } from '../src/game/rules/bestiary';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { resolveEnemyOriginId } from '../src/game/rules/combatEnemyMeta';
import { createRng } from '../src/game/rules/dice';
import { findEquipmentSetsForItem } from '../src/game/rules/equipmentSets';
import {
  computeItemPowerScore,
  describeItemStatsAndComparison,
  isItemUpgradeForState
} from '../src/game/rules/itemComparison';
import { canSellItemToShop } from '../src/game/rules/shopEconomy';
import { computeStealthEvadeChance } from '../src/game/rules/stealth';
import { Chapter3Director } from '../src/game/scenes/Chapter3Director';
import { Chapter4aDirector } from '../src/game/scenes/Chapter4aDirector';
import { Chapter4cDirector } from '../src/game/scenes/Chapter4cDirector';
import { Chapter5Director } from '../src/game/scenes/Chapter5Director';
import { Chapter6Director } from '../src/game/scenes/Chapter6Director';
import { normalizeSavePayload } from '../src/game/state/saveManager';

function makeHero(seed = 777) {
  const state = createEmptyOstrzeState(ORIGIN_DATA, seed);
  createCharacter(
    state,
    {
      name: 'Wiesław',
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
      tagged: ['sieczna', 'skradanie', 'wymowa']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Campaign & UI/Systems Audit Regression Fixes', () => {
  it('prevents Act IVa PONR soft-lock by exposing a persistent Ulfgród hub button after Hauk falls', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(401);
    let lastHubActions: string[] = [];
    const mockUi = {
      setHubPanel: (panel: { actions?: Array<{ id: string }> } | null) => {
        lastHubActions = panel?.actions?.map((a) => a.id) ?? [];
      },
      showToast: vi.fn(),
      showNarrative: vi.fn(),
      showPointOfNoReturn: vi.fn()
    } as never;

    const ch4a = new Chapter4aDirector({
      engine,
      state,
      rng: createRng(401),
      data: ORIGIN_DATA,
      ui: mockUi
    });
    ch4a.onChapter4aCompleted = vi.fn();
    ch4a.enterObozWronia(false);
    expect(lastHubActions).not.toContain('ch4a_enter_4b');

    state.flags.akt4a_koniec = true;
    ch4a.refreshUiPanel();
    expect(lastHubActions).toContain('ch4a_enter_4b');
  });

  it('prevents Act IVc infinite +260 XP exploit and fate overwrite after akt4c_koniec', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(402);
    const ch4c = new Chapter4cDirector({
      engine,
      state,
      rng: createRng(402),
      data: ORIGIN_DATA
    });
    ch4c.enterLoch(false);

    const xpBefore = state.character!.xp;
    ch4c.resolveEmperorFate('bunt');
    const xpAfterFirst = state.character!.xp;
    expect(xpAfterFirst).toBe(xpBefore + 260);
    expect(state.flags.cesarz_bunt).toBe(true);
    expect(state.flags.akt4c_koniec).toBe(true);

    // Calling again (e.g., after cancelling PONR) must not grant extra XP or overwrite fate
    ch4c.resolveEmperorFate('zamach');
    expect(state.character!.xp).toBe(xpAfterFirst);
    expect(state.flags.cesarz_bunt).toBe(true);
    expect(state.flags.cesarz_zamach).toBe(false);
  });

  it('blocks Act V sequence break into Wir before defeating Strażnik Czarnego Szkła and Łysa Skała guards', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(501);
    const onEnterWir = vi.fn();
    const ch5 = new Chapter5Director({
      engine,
      state,
      rng: createRng(501),
      data: ORIGIN_DATA
    });
    ch5.onChapter5Completed = onEnterWir;
    ch5.enterLocation('lysa_skala', true);

    // Blocked before defeating Act V boss
    expect(ch5.tryEnterWirFromLysaSkala()).toBe(false);
    expect(onEnterWir).not.toHaveBeenCalled();

    // Still blocked while Łysa Skała guards are alive
    state.flags.straznik_szkla_pokonany = true;
    expect(ch5.tryEnterWirFromLysaSkala()).toBe(false);

    // Allowed once guards are cleared
    state.flags.lysa_skala_oczyszczona = true;
    ch5.enterLocation('lysa_skala', true);
    expect(ch5.tryEnterWirFromLysaSkala()).toBe(true);
  });

  it('allows selling all 8 Act III-V misc relics at merchant shops and fixes Act IVa lore trace sceneId', () => {
    registerChapter3Data(ORIGIN_DATA);
    registerChapter4aData(ORIGIN_DATA);
    registerChapter4bcData(ORIGIN_DATA);
    registerChapter5Data(ORIGIN_DATA);

    const state = makeHero(601);
    const relicIds = [
      'odlamek_rdzenia',
      'soczewka_gwiazd',
      'proch_frontowy',
      'sygnet_pulkowy',
      'pieczec_skarbnika',
      'kielich_klasztoru',
      'bursztynowy_kompas',
      'czarna_perla_wiru'
    ];
    for (const id of relicIds) {
      state.inventory.items.push({ id, qty: 1 });
      const check = canSellItemToShop(id, 'sklep_borka', state, ORIGIN_DATA);
      expect(check.ok, `Relic ${id} should be sellable`).toBe(true);
      expect(check.price).toBeGreaterThan(0);
    }

    const wisielceTrace = WORLD_LORE_TRACES.find((t) => t.id === 'wisielce_kamien');
    expect(wisielceTrace?.sceneId).toBe('wzgorze_wisielcow');
  });

  it('persists Act III glass resonance and Act VI vortex coil buffs across save/reload', () => {
    const engine3 = new OstrzeEngineState();
    const state3 = makeHero(301);
    const ch3 = new Chapter3Director({ engine: engine3, state: state3, rng: createRng(301), data: ORIGIN_DATA });
    ch3.enterLocation('pole_szkla', true);
    ch3.activateGlassResonance();
    expect(state3.flags.ch3_glass_resonance_ready).toBe(true);

    // Simulate fresh director after reload
    const ch3Reloaded = new Chapter3Director({
      engine: new OstrzeEngineState(),
      state: state3,
      rng: createRng(301),
      data: ORIGIN_DATA
    });
    ch3Reloaded.restoreFromSave('pole_szkla');
    expect(ch3Reloaded.glassResonanceActive).toBe(true);

    // Act VI vortex coil boost persistence
    const engine6 = new OstrzeEngineState();
    const state6 = makeHero(606);
    const ch6 = new Chapter6Director({ engine: engine6, state: state6, rng: createRng(606), data: ORIGIN_DATA });
    ch6.enterWirLysaSkala(false);
    state6.flags.wir_prog_cewki = true;
    state6.flags.ch6_vortex_coil_boost_ready = true;

    const ch6Reloaded = new Chapter6Director({
      engine: new OstrzeEngineState(),
      state: state6,
      rng: createRng(606),
      data: ORIGIN_DATA
    });
    ch6Reloaded.restoreFromSave('wir_lysa_skala');
    expect(ch6Reloaded.vortexCoilBoostActive).toBe(true);
  });

  it('resolves Act IV-V mini-boss/patrol enemy origin IDs and includes kieszonkowiec in Bestiary', () => {
    expect(resolveEnemyOriginId('boss_kapitan_fortu', 'Kapitan Garnizonu Fortu')).toBe('cesarski_pikinier');
    expect(resolveEnemyOriginId('boss_korsarz_wrakow', 'Bosman Wraków')).toBe('szabrownik_wrakow');
    expect(resolveEnemyOriginId('enemy_koszary_patrol_1', 'Strażnik miejski')).toBe('cesarski_pikinier');
    expect(resolveEnemyOriginId('enemy_cmentarz_1', 'Włamywacz grobowy')).toBe('rzezimieszek_z_portu');
    expect(BESTIARY_META.some((e) => e.id === 'kieszonkowiec')).toBe(true);
  });

  it('does not double-count mgla_ciszy skradanie modifier in computeStealthEvadeChance', () => {
    const state = makeHero(701);
    state.time.minutes = 12 * 60; // midday
    state.world.activePhenomenon = null;
    const baseChance = computeStealthEvadeChance(state, ORIGIN_DATA, 5);

    state.world.activePhenomenon = 'mgla_ciszy';
    const fogChance = computeStealthEvadeChance(state, ORIGIN_DATA, 5);
    // mgla_ciszy gives +20 skradanie via getStats; must be +20 (capped at 95), not +40
    expect(fogChance).toBe(Math.min(95, baseChance + 20));
  });

  it('accounts for blacksmithing upgrades in item comparison and returns both sets for dual-set items', () => {
    const state = makeHero(801);
    state.inventory.equipped.bron = 'miecz_krotki';
    state.inventory.gearUpgrades = { miecz_krotki: 3 }; // +6 damage, +8% crit

    const mieczKrotki = ORIGIN_DATA.items.find((i) => i.id === 'miecz_krotki')!;
    const mieczZolnierski = ORIGIN_DATA.items.find((i) => i.id === 'miecz_zolnierski')!;
    expect(mieczKrotki).toBeDefined();
    expect(mieczZolnierski).toBeDefined();
    const desc = describeItemStatsAndComparison(mieczKrotki, state, ORIGIN_DATA);
    expect(
      desc.statBadges.some((b) =>
        b.includes(`${mieczKrotki.damage![0] + 6}–${mieczKrotki.damage![1] + 6}`)
      )
    ).toBe(true);
    expect(isItemUpgradeForState(mieczZolnierski, state, ORIGIN_DATA)).toBe(false);
    expect(computeItemPowerScore(mieczKrotki, state)).toBeGreaterThan(
      computeItemPowerScore(mieczKrotki, null) + 5.5
    );

    const dualSets = findEquipmentSetsForItem('rusznica');
    expect(dualSets.length).toBeGreaterThanOrEqual(2);
  });

  it('migrates legacy bandaz to opatrunek and sanitizes malformed effects/passes on save load', () => {
    const state = makeHero(901);
    state.inventory.items.push({ id: 'bandaz', qty: 2 });
    state.character!.effects = [
      { id: 'krwawienie', stacks: Number.NaN as unknown as number },
      { id: '', stacks: 1 } as never
    ];
    (state.world as { passes?: unknown }).passes = { valid_pass: 120, bad_pass: 'nope' };

    const normalized = normalizeSavePayload({
      version: 1,
      savedAt: new Date().toISOString(),
      chapter: 'chapter3',
      sceneId: 'obserwatorium',
      state
    });
    expect(normalized).not.toBeNull();
    expect(normalized!.state.inventory.items.some((i) => i.id === 'bandaz')).toBe(false);
    expect(normalized!.state.inventory.items.find((i) => i.id === 'opatrunek')?.qty).toBeGreaterThanOrEqual(2);
    expect(normalized!.state.character!.effects).toHaveLength(1);
    expect(normalized!.state.character!.effects[0].stacks).toBe(1);
    expect(normalized!.state.world.passes).toEqual({ valid_pass: 120 });
  });
});
