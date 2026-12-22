import { describe, expect, it, vi } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { createWilczyBrodScene } from '../src/game/maps/chapter1Maps';
import { SaveLoadController } from '../src/game/app/SaveLoadController';
import { CHAPTER2_DIALOGUES } from '../src/game/data/chapter2Data';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { canSalvageGearItem } from '../src/game/rules/blacksmithing';
import { forageWorldProp, performCampRecipe } from '../src/game/rules/campCrafting';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { getEnemyDamageMultiplier } from '../src/game/rules/combatEnemyMeta';
import { createRng } from '../src/game/rules/dice';
import { executeDialogueActions } from '../src/game/rules/dialogueEngine';
import { enableIronWillMode, isIronWillBroken, isIronWillIntact } from '../src/game/rules/difficulty';
import { resolveCampaignEpilogue } from '../src/game/rules/epilogueResolver';
import { getStats } from '../src/game/rules/stats';
import { advanceWorldTimeAndPhenomena } from '../src/game/rules/worldCycle';
import { Chapter5Director } from '../src/game/scenes/Chapter5Director';
import { Chapter6Director } from '../src/game/scenes/Chapter6Director';
import {
  archiveActiveQuestsForPointOfNoReturn,
  restUntilMorningInHub
} from '../src/game/scenes/chapterDirectorHelpers';
import { loadOstrzeGame, saveOstrzeGame } from '../src/game/state/saveManager';
import { buildCampaignSummaryData } from '../src/game/ui/views/CampaignSummaryView';

function makeHeroState() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 1337);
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
      tagged: ['sieczna', 'wymowa', 'skradanie']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Deep Audit Pass 8 regressions', () => {
  it('computes armor damage-type reduction with softCap and maxReductionPercent', () => {
    const state = makeHeroState();
    state.inventory.equipped = { pancerz: 'kolczuga' }; // sieczne: 30, klute: 10
    const stats = getStats(state, ORIGIN_DATA);
    expect(stats.derived.reduction.sieczne).toBe(30);
    expect(stats.derived.reduction.klute).toBe(10);

    // Adding a second armor piece pushes sieczne to 45 -> soft-capped to floor(40 + (45-40)*0.5) = 42
    state.inventory.equipped.zbroja = 'kaftan_przeszywany'; // +15 sieczne
    const cappedStats = getStats(state, ORIGIN_DATA);
    expect(cappedStats.derived.reduction.sieczne).toBe(42);
  });

  it('applies enemy reduction in getEnemyDamageMultiplier (zolnierz_pogranicza)', () => {
    const zolnierzMult = getEnemyDamageMultiplier('zolnierz_pogranicza', 'sieczne', ORIGIN_DATA);
    expect(zolnierzMult).toBeCloseTo(0.9, 5);
  });

  it('enforces artifact minCharge and recharges chargeable artifacts over time', () => {
    const state = makeHeroState();
    state.inventory.items.push({ id: 'kamien_zmierzchu', qty: 1 });
    state.inventory.equipped.artefakt = 'kamien_zmierzchu';

    const before = getStats(state, ORIGIN_DATA);
    // kamien_zmierzchu starts at charge 40 < minCharge 75 -> +1 bystrosc NOT active yet
    expect(before.attributes.bystrosc).toBe(6);

    state.artifactCharges = { kamien_zmierzchu: 75 };
    const after = getStats(state, ORIGIN_DATA);
    expect(after.attributes.bystrosc).toBe(7);

    const def = ORIGIN_DATA.items.find((i) => i.id === 'kamien_zmierzchu');
    if (def?.charge?.regen?.perHour) {
      const rng = createRng(42);
      state.artifactCharges = { kamien_zmierzchu: 40 };
      advanceWorldTimeAndPhenomena({
        state,
        data: ORIGIN_DATA,
        rng,
        deltaMinutes: 600
      });
      expect(state.artifactCharges.kamien_zmierzchu).toBeGreaterThan(40);
    }
  });

  it('applies minStrength hit penalty in OstrzeEngineState.getActorCombatant', () => {
    const state = makeHeroState();
    state.character!.attributes.sila = 2;
    const heavyWeapon = ORIGIN_DATA.items.find(
      (i) => i.type === 'weapon' && typeof i.minStrength === 'number' && i.minStrength >= 4
    );
    expect(heavyWeapon).toBeDefined();

    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createWilczyBrodScene());
    engine.loadCustomScene('wilczy_brod');
    state.inventory.equipped.bron = heavyWeapon!.id;
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    const weakSnap = engine.getActorCombatant(engine.player);

    state.character!.attributes.sila = 8;
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    const strongSnap = engine.getActorCombatant(engine.player);

    expect(strongSnap.derived.activeProficiency).toBeGreaterThan(weakSnap.derived.activeProficiency);
  });

  it('registers Act I and Act II upgrade workshop dialogues and removes orphaned Act III-VI enemy duplicates', () => {
    expect(ORIGIN_DATA.prologueDialogues.ulepszenia_zbych).toBeDefined();
    expect(ORIGIN_DATA.prologueDialogues.ulepszenia_szkarad).toBeDefined();
    expect(CHAPTER2_DIALOGUES.ulepszenia_bogdan).toBeDefined();

    const enemyIds = new Set(ORIGIN_DATA.enemies.map((e) => e.id));
    expect(enemyIds.has('pelnomocnik_rdzenia')).toBe(false);
    expect(enemyIds.has('rzezimieszek_port')).toBe(false);
    expect(enemyIds.has('niespiacy_straznik')).toBe(false);
    expect(enemyIds.has('straznik_czarnego_szkla')).toBe(false);
    expect(enemyIds.has('istota_wir')).toBe(false);
    expect(enemyIds.has('pelnomocnik')).toBe(true);
    expect(enemyIds.has('niespiacy')).toBe(true);
    expect(enemyIds.has('straznik_wiru')).toBe(true);
    expect(enemyIds.has('istota_szklanna')).toBe(true);
  });

  it('sets remainingHours and respects stack:refresh for dialogue meal/effect actions', () => {
    const state = makeHeroState();
    executeDialogueActions([{ meal: 15 }, { meal: 15 }, { meal: 15 }], state, ORIGIN_DATA);
    const najedzony = state.character!.effects.find((e) => e.id === 'najedzony');
    expect(najedzony).toBeDefined();
    expect(najedzony!.stacks).toBe(1);
    expect(typeof najedzony!.remainingHours).toBe('number');
    expect(najedzony!.remainingHours!).toBeGreaterThan(0);

    const rng = createRng(99);
    advanceWorldTimeAndPhenomena({
      state,
      data: ORIGIN_DATA,
      rng,
      deltaMinutes: (najedzony!.remainingHours! + 2) * 60
    });
    expect(state.character!.effects.some((e) => e.id === 'najedzony')).toBe(false);
  });

  it('restUntilMorningInHub clears fatigue/bleeding, ticks timed effects, and refills HP', () => {
    const state = makeHeroState();
    state.time.minutes = 22 * 60;
    state.vars.hours_without_sleep = 20;
    state.character!.hp = 5;
    state.character!.effects.push(
      { id: 'zmeczenie', stacks: 1, remainingHours: 12 },
      { id: 'krwawienie', stacks: 1 },
      { id: 'najedzony', stacks: 1, remainingHours: 4 }
    );
    const rng = createRng(7);
    restUntilMorningInHub({ state, data: ORIGIN_DATA, rng });

    expect(state.vars.hours_without_sleep).toBe(0);
    expect(state.character!.effects.some((e) => e.id === 'zmeczenie')).toBe(false);
    expect(state.character!.effects.some((e) => e.id === 'krwawienie')).toBe(false);
    expect(state.character!.effects.some((e) => e.id === 'najedzony')).toBe(false);
    expect(state.character!.hp).toBe(getStats(state, ORIGIN_DATA).derived.hpMax);
  });

  it('camp_sleep_6h clamps HP to post-sleep hpMax after timed krzepa buffs expire', () => {
    const state = makeHeroState();
    state.character!.effects.push({ id: 'najedzony', stacks: 1, remainingHours: 2 });
    const boostedMax = getStats(state, ORIGIN_DATA).derived.hpMax;
    state.character!.hp = boostedMax;
    const rng = createRng(11);
    performCampRecipe({ recipeId: 'camp_sleep_6h', state, data: ORIGIN_DATA, rng });
    const postMax = getStats(state, ORIGIN_DATA).derived.hpMax;
    expect(state.character!.hp).toBeLessThanOrEqual(postMax);
  });

  it('persists forageWorldProp state in flags so reloading a map does not allow infinite foraging', () => {
    const state = makeHeroState();
    state.world.location = 'wilczy_las';
    const rng = createRng(5);
    const prop = { id: 'herb_1', kind: 'berry_bush', isOpen: false } as any;
    const first = forageWorldProp({ prop, state, data: ORIGIN_DATA, rng });
    expect(first.harvested).toBe(true);
    expect(state.flags['foraged_wilczy_las_herb_1']).toBe(true);

    const reloadedProp = { id: 'herb_1', kind: 'berry_bush', isOpen: false } as any;
    const second = forageWorldProp({ prop: reloadedProp, state, data: ORIGIN_DATA, rng });
    expect(second.harvested).toBe(false);
  });

  it('blocks duplicate salvage upgradeTier exploit in blacksmithing', () => {
    const state = makeHeroState();
    state.inventory.items = [{ id: 'miecz_krotki', qty: 2 }];
    state.inventory.equipped.bron = 'miecz_krotki';
    state.inventory.gearUpgrades = { miecz_krotki: 3 };

    const dupCheck = canSalvageGearItem('miecz_krotki', state, ORIGIN_DATA);
    expect(dupCheck.ok).toBe(true);

    state.inventory.items = [{ id: 'miecz_krotki', qty: 1 }];
    state.inventory.equipped.bron = null;
    const lastCopyCheck = canSalvageGearItem('miecz_krotki', state, ORIGIN_DATA);
    expect(lastCopyCheck.scrapYield).toBe(dupCheck.scrapYield + 3);
  });

  it('detects canonical Brzezina keepsake IDs in CampaignSummaryView', () => {
    const state = makeHeroState();
    state.inventory.items.push(
      { id: 'kosc_skarimira', qty: 1 },
      { id: 'list_wojmira', qty: 1 },
      { id: 'miedziak_ragnoslawy', qty: 1 }
    );
    const summary = buildCampaignSummaryData(state, ORIGIN_DATA, false);
    expect(summary.keepsakes.length).toBe(3);
  });

  it('clears legacy dialogue flags in Act V war choices and sets akt6_wybor_cisza in Act VI peaceful ending', () => {
    const state = makeHeroState();
    const engine = new OstrzeEngineState();
    const rng = createRng(3);

    const ch5 = new Chapter5Director({ engine, state, data: ORIGIN_DATA, rng, ui: null });
    state.flags.jarnowo_proch_ukryty = true;
    state.flags.jarnowo_kuznia_sabotaz = true;
    ch5.decidePowderArsenal('zabrany');
    ch5.decideIslandForges('spokoj');
    expect(state.flags.jarnowo_proch_ukryty).toBe(false);
    expect(state.flags.jarnowo_kuznia_sabotaz).toBe(false);

    const ch6 = new Chapter6Director({ engine, state, data: ORIGIN_DATA, rng, ui: null });
    state.vars.wola = 10;
    state.vars.dlug = 0;
    ch6.releaseEntityPeacefully();
    expect(state.flags.akt6_wybor_cisza).toBe(true);
    const epilogue = resolveCampaignEpilogue(state, ORIGIN_DATA);
    expect(epilogue.endingKind).toBe('cisza_po_wirze');
  });

  it('excludes main-thread quest from archiveActiveQuestsForPointOfNoReturn when specified', () => {
    const state = makeHeroState();
    state.quests.watek_wilczy_brod = 'active';
    state.quests.wilcza_nora = 'active';
    const archived = archiveActiveQuestsForPointOfNoReturn(state, ['watek_wilczy_brod']);
    expect(archived).toEqual(['wilcza_nora']);
    expect(state.quests.watek_wilczy_brod).toBe('active');
    expect(state.quests.wilcza_nora).toBe('archived');
  });

  it('blocks saving during blocking story modals and persists iron_will_broken in storage', () => {
    const state = makeHeroState();
    enableIronWillMode(state, true);
    expect(isIronWillIntact(state)).toBe(true);

    const storage = new Map<string, string>();
    const mockStorage = {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        storage.set(k, v);
      },
      removeItem: (k: string) => {
        storage.delete(k);
      }
    };
    vi.stubGlobal('localStorage', mockStorage);
    vi.stubGlobal('window', { localStorage: mockStorage });

    try {
      saveOstrzeGame({ chapter: 'chapter1', sceneId: 'wilczy_brod', state });
      const showToast = vi.fn();
      const ctrl = new SaveLoadController({
        engine: { combatState: { active: false }, activeCustomSceneId: 'wilczy_brod' } as any,
        prologue: { state, rng: createRng(1), phase: 'completed' } as any,
        modalUi: {
          showToast,
          hasBlockingModalForSave: () => true
        } as any,
        loadingCurtain: {} as any,
        chapterPreloader: {} as any,
        directorCache: {},
        isDevMode: false,
        getActiveChapter: () => 'chapter1',
        setActiveChapter: () => undefined,
        ensureChapterDirector: async () => ({}) as any,
        refreshUi: () => undefined,
        refreshActiveChapterUi: () => undefined
      });

      ctrl.performSave(false);
      expect(showToast).toHaveBeenCalledWith(
        expect.stringContaining('Dokończ najpierw'),
        'info'
      );

      expect(ctrl.persistIronWillBrokenInStorage()).toBe(true);
      const reloaded = loadOstrzeGame();
      expect(reloaded).not.toBeNull();
      expect(isIronWillBroken(reloaded!.state)).toBe(true);
      expect(reloaded!.state.character!.hp).toBeGreaterThan(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
