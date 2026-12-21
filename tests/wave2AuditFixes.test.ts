import { describe, expect, it, vi } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { salvageGearItem } from '../src/game/rules/blacksmithing';
import { getReinforcementSpawnCount } from '../src/game/rules/bossEncounters';
import { performCampRecipe } from '../src/game/rules/campCrafting';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import {
  createCombatStatusSessionState,
  tickPlayerCombatStatuses
} from '../src/game/rules/combatStatuses';
import { chooseOstrzeDialogueOption } from '../src/game/rules/dialogueEngine';
import { createRng } from '../src/game/rules/dice';
import { resolveCampaignEpilogue } from '../src/game/rules/epilogueResolver';
import { canSellItemToShop, sellInventoryItemToShop } from '../src/game/rules/shopEconomy';
import { markOstrzeLocationVisited } from '../src/game/rules/travel';
import { Chapter1Director } from '../src/game/scenes/Chapter1Director';
import { Chapter2Director } from '../src/game/scenes/Chapter2Director';
import { runRoadTravelEncounter } from '../src/game/scenes/roadEncounterRunner';

function makeHero(seed = 2026) {
  const state = createEmptyOstrzeState(ORIGIN_DATA, seed);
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
      tagged: ['sieczna', 'skradanie', 'wymowa']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Wave 2 Audit Regression Fixes (Combat, Campfire, Economy, Acts I-II, Epilogues)', () => {
  it('prevents combat full-heal exploit when syncFromOstrzeState is called mid-combat', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(101);
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    engine.combatState.active = true;
    engine.player.combat!.hp = 12; // wounded in combat while state.character.hp is still full
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    expect(engine.player.combat!.hp).toBe(12);
  });

  it('spawns 2 boss reinforcements on Challenge difficulty', () => {
    expect(getReinforcementSpawnCount('challenge')).toBe(2);
    expect(getReinforcementSpawnCount('classic')).toBe(1);
    expect(getReinforcementSpawnCount('story')).toBe(1);
  });

  it('preserves zamroczenie -10% hit penalty for the turn it ticks and expires', () => {
    const state = makeHero(102);
    const session = createCombatStatusSessionState();
    session.activeTurns.zamroczenie = 1;
    state.character!.effects.push({ id: 'zamroczenie', stacks: 1 });

    const summary = tickPlayerCombatStatuses({ state, session, currentRound: 2 });
    expect(summary.apPenalty).toBe(1);
    expect(summary.expiredStatuses).toContain('zamroczenie');
    expect(summary.expiredTurnHitPenaltyPct).toBe(10);
  });

  it('values gearUpgrades on sell/salvage and clears gearUpgrades when last copy is removed', () => {
    const state = makeHero(103);
    state.inventory.items.push({ id: 'miecz_krotki', qty: 1 });
    delete state.inventory.equipped.bron;

    const basePrice = canSellItemToShop('miecz_krotki', 'sklep_borka', state, ORIGIN_DATA).price;
    state.inventory.gearUpgrades = { miecz_krotki: 3 };
    const upgradedPrice = canSellItemToShop('miecz_krotki', 'sklep_borka', state, ORIGIN_DATA).price;
    expect(upgradedPrice).toBeGreaterThan(basePrice);

    const sold = sellInventoryItemToShop('miecz_krotki', 'sklep_borka', state, ORIGIN_DATA);
    expect(sold.sold).toBe(true);
    expect(state.inventory.gearUpgrades.miecz_krotki).toBeUndefined();

    // Salvage also clears gearUpgrades
    state.inventory.items.push({ id: 'miecz_zolnierski', qty: 1 });
    state.inventory.gearUpgrades = { miecz_zolnierski: 2 };
    const salvaged = salvageGearItem('miecz_zolnierski', state, ORIGIN_DATA);
    expect(salvaged.ok).toBe(true);
    expect(state.inventory.gearUpgrades.miecz_zolnierski).toBeUndefined();
  });

  it('applies 50% sleep heal penalty when glod_lekki is active at campfire', () => {
    const state = makeHero(104);
    state.character!.hp = 10;
    state.character!.effects.push({ id: 'glod_lekki', stacks: 1 });

    const res = performCampRecipe({
      state,
      data: ORIGIN_DATA,
      rng: createRng(104),
      recipeId: 'camp_sleep_6h'
    });
    expect(res.ok).toBe(true);
    expect(state.character!.hp).toBeLessThan(35);
  });

  it('preserves pendingShopId on terminal dialogue options (goto: end) and skips actions on failed checks', () => {
    const state = makeHero(105);
    const customData = {
      ...ORIGIN_DATA,
      prologueDialogues: {
        ...ORIGIN_DATA.prologueDialogues,
        test_dlg: {
          id: 'test_dlg',
          start: 'n1',
          nodes: {
            n1: {
              speaker: 'Kupiec',
              text: 'Witaj',
              options: [
                {
                  id: 'open_end_shop',
                  text: 'Pokaż towar',
                  goto: 'end',
                  actions: [{ openShop: 'sklep_borka' }]
                },
                {
                  id: 'hard_check',
                  text: 'Niemożliwy test',
                  check: { skill: 'wymowa' as const, difficulty: 999, retry: false },
                  failure: 'n1',
                  actions: [{ giveMoney: 500 }]
                }
              ]
            }
          }
        }
      }
    };

    const session1 = { dialogueId: 'test_dlg', nodeId: 'n1' } as {
      dialogueId: string;
      nodeId: string;
      pendingShopId?: string;
    };
    const next1 = chooseOstrzeDialogueOption(session1, 0, state, customData, createRng(105));
    expect(next1).toBeNull();
    expect(session1.pendingShopId).toBe('sklep_borka');

    const moneyBefore = state.character!.money;
    const session2 = { dialogueId: 'test_dlg', nodeId: 'n1' };
    chooseOstrzeDialogueOption(session2, 1, state, customData, createRng(105));
    expect(state.character!.money).toBe(moneyBefore);
  });

  it('fixes Act II echo_slyszal, PONR exit in travel modal, and notice board completed-quest guard', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(201);
    let capturedTravelIds: string[] = [];
    let capturedBoardActions: Array<{ id: string; disabled?: boolean }> = [];
    const mockUi = {
      setHubPanel: vi.fn(),
      showNarrative: vi.fn(),
      showToast: vi.fn(),
      showCampaignSummary: vi.fn(),
      showPointOfNoReturn: vi.fn(),
      showTravelModal: (dests: Array<{ id: string }>) => {
        capturedTravelIds = dests.map((d) => d.id);
      },
      showNoticeBoard: (entries: Array<{ id: string; actionDisabled?: boolean }>) => {
        capturedBoardActions = entries.map((e) => ({ id: e.id, disabled: e.actionDisabled }));
      },
      closeAll: vi.fn()
    } as never;

    const ch2 = new Chapter2Director({
      engine,
      state,
      rng: createRng(201),
      data: ORIGIN_DATA,
      ui: mockUi
    });
    ch2.onChapter2Completed = vi.fn();
    ch2.enterGluszec({ skipIntro: true });

    // Cemetery shrine sets both cmentarz_echo_ragnoslawa and echo_slyszal
    ch2.handlePropInteract('gluszec_kapliczka_cmentarz');
    expect(state.flags.cmentarz_echo_ragnoslawa).toBe(true);
    expect(state.flags.echo_slyszal).toBe(true);

    // Completed peaceful quests disable notice board buttons
    state.quests.klusownik_i_gajowy = 'completed';
    ch2.openNoticeBoard();
    expect(capturedBoardActions.find((b) => b.id === 'nb_gluszec_bor')?.disabled).toBe(true);

    // finishChapter2 does not lock out Act III travel entry before PONR confirmation
    ch2.finishChapter2(false);
    ch2.openTravelModal();
    expect(capturedTravelIds).toContain('expedition:enter_ch3');
  });

  it('filters dead Prologue and combat-arena maps out of Act I travel modal', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(202);
    markOstrzeLocationVisited(state, 'trakt_zasadzka');
    markOstrzeLocationVisited(state, 'uroczysko_noc');
    markOstrzeLocationVisited(state, 'wilcza_nora');
    markOstrzeLocationVisited(state, 'kamienna_przelecz');
    markOstrzeLocationVisited(state, 'wilczy_las');

    let capturedTravelIds: string[] = [];
    const mockUi = {
      setHubPanel: vi.fn(),
      showToast: vi.fn(),
      showTravelModal: (dests: Array<{ id: string }>) => {
        capturedTravelIds = dests.map((d) => d.id);
      }
    } as never;

    const ch1 = new Chapter1Director({
      engine,
      state,
      rng: createRng(202),
      data: ORIGIN_DATA,
      ui: mockUi
    });
    ch1.openTravelModal();
    expect(capturedTravelIds).toContain('wilczy_las');
    expect(capturedTravelIds).not.toContain('trakt_zasadzka');
    expect(capturedTravelIds).not.toContain('uroczysko_noc');
    expect(capturedTravelIds).not.toContain('wilcza_nora');
    expect(capturedTravelIds).not.toContain('kamienna_przelecz');
  });

  it('applies weather travel events in runRoadTravelEncounter and counts all 10 bosses in epilogueResolver', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(203);
    const onArrive = vi.fn();
    runRoadTravelEncounter(
      {
        id: 'ulewa_nadciaga',
        weight: 10,
        kind: 'weather',
        phenomenon: 'ulewa',
        scenes: []
      },
      'wilczy_las',
      {
        engine,
        state,
        data: ORIGIN_DATA,
        onSyncHero: vi.fn(),
        onArrive,
        onStartCombat: vi.fn()
      }
    );
    expect(state.world.activePhenomenon).toBe('ulewa');
    expect(onArrive).toHaveBeenCalledWith('wilczy_las');

    // Epilogue resolver counts actual Act II boss flags for 10/10
    state.flags.stary_trakt_wilki_pokonane = true;
    state.flags.bor_maruderzy_pokonani = true;
    state.flags.bagna_utopce_pokonane = true;
    state.flags.oblawa_pokonana = true;
    state.flags.stara_kopalnia_oczyszczona = true;
    state.flags.akt3b_koniec = true;
    state.flags.akt4a_koniec = true;
    state.flags.niespiacy_pokonany = true;
    state.flags.straznik_szkla_pokonany = true;
    state.flags.istota_zginela = true;

    const summary = resolveCampaignEpilogue(state, ORIGIN_DATA);
    expect(summary.stats.defeatedBosses).toBe(10);
    expect(summary.stats.totalBosses).toBe(10);
  });
});
