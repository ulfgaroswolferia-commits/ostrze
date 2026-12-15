import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { CHAPTER3_DIALOGUES, registerChapter3Data } from '../src/game/data/chapter3Data';
import { CHAPTER4A_DIALOGUES, registerChapter4aData } from '../src/game/data/chapter4aData';
import { CHAPTER4BC_DIALOGUES, registerChapter4bcData } from '../src/game/data/chapter4bcData';
import { registerChapter5Data } from '../src/game/data/chapter5Data';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { SECRET_CACHES } from '../src/game/data/secretCachesAndRelics';
import {
  createJarDezerterowScene,
  createKurhanChorazegoScene,
  createObozCesarskiPrzedniScene,
  createObozJarnowianPrzedniScene,
  createOkopySaperowScene,
  createPoleBitwyScene,
  createPrzeprawaSzarejScene,
  createRuinyFortuScene,
  createSpalonaWiesScene,
  createWzgorzeWisielcowScene
} from '../src/game/maps/chapter4aMaps';
import { BOSS_PROFILES, resolveBossArchetypeId } from '../src/game/rules/bossEncounters';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { resolveCampaignEpilogue } from '../src/game/rules/epilogueResolver';
import { Chapter4aDirector } from '../src/game/scenes/Chapter4aDirector';
import { Chapter4bDirector } from '../src/game/scenes/Chapter4bDirector';
import { Chapter6Director } from '../src/game/scenes/Chapter6Director';

function makeHeroState(seed = 909) {
  const state = createEmptyOstrzeState(ORIGIN_DATA, seed);
  createCharacter(
    state,
    {
      name: 'Recenzent',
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
      tagged: ['sieczna', 'wiedza_tajemna', 'skradanie']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Act III–VI Overhaul Review Fixes (anti-farm, AP persistence, smoke, mini-bosses)', () => {
  it('guards all 11 newly added inline reward dialogues against infinite reward farming', () => {
    const inlineRewardIds = [
      { id: 'wartownik_obs', dlg: CHAPTER3_DIALOGUES.wartownik_obs },
      { id: 'pomocnik_latarnia', dlg: CHAPTER3_DIALOGUES.pomocnik_latarnia },
      { id: 'stara_kamieniarka', dlg: CHAPTER3_DIALOGUES.stara_kamieniarka },
      { id: 'zlomiarz_wrak', dlg: CHAPTER3_DIALOGUES.zlomiarz_wrak },
      { id: 'niemowa_zapadlisko', dlg: CHAPTER3_DIALOGUES.niemowa_zapadlisko },
      { id: 'astronom_gwidon', dlg: CHAPTER3_DIALOGUES.astronom_gwidon },
      { id: 'kustosz_jaromir', dlg: CHAPTER3_DIALOGUES.kustosz_jaromir },
      { id: 'tomasz_na_froncie', dlg: CHAPTER4A_DIALOGUES.tomasz_na_froncie },
      { id: 'stary_zolnierz_na_froncie', dlg: CHAPTER4A_DIALOGUES.stary_zolnierz_na_froncie },
      { id: 'stary_dozorca', dlg: CHAPTER4A_DIALOGUES.stary_dozorca },
      { id: 'siostra_zielarka_ciszy', dlg: CHAPTER4BC_DIALOGUES.siostra_zielarka_ciszy }
    ];

    for (const { id, dlg } of inlineRewardIds) {
      expect(dlg, `Missing dialogue ${id}`).toBeDefined();
      const startNode = dlg.nodes[dlg.start];
      const rewardOpts = (startNode.options ?? []).filter((o) => o.id !== 'bye' && o.id !== 'ok');
      expect(rewardOpts.length, `Expected guarded reward option in ${id}`).toBeGreaterThan(0);
      for (const opt of rewardOpts) {
        expect(opt.requires?.notFlag, `Option ${id}.${opt.id} must have requires.notFlag`).toBeTruthy();
      }
      for (const [nodeId, node] of Object.entries(dlg.nodes)) {
        const hasReward = (node.actions ?? []).some(
          (a) => 'giveXp' in a || 'giveMoney' in a || 'giveItem' in a || 'addVar' in a
        );
        if (hasReward) {
          const setsFlag = (node.actions ?? []).some((a) => 'setFlag' in a);
          expect(setsFlag, `Reward node ${id}:${nodeId} must set a one-time guard flag`).toBe(true);
        }
      }
    }
  });

  it('applies Act IVb Patrol Alert level 2 and 3 AP bonuses AFTER startCombatWithEnemy', () => {
    registerChapter4bcData(ORIGIN_DATA);
    const engine = new OstrzeEngineState();
    const state = makeHeroState(402);
    const dir = new Chapter4bDirector({ engine, data: ORIGIN_DATA, state, rng: createRng(402), ui: null });
    dir.enterLocation('zaulek_szklarzy', true);
    dir.adjustPatrolAlert(2); // Next non-stealthed combat hits level 3

    const hostile = engine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive);
    expect(hostile).toBeDefined();

    // Baseline: stealthed combat at alert 0 gives derived maxAp
    const baseEngine = new OstrzeEngineState();
    const baseState = makeHeroState(402);
    const baseDir = new Chapter4bDirector({ engine: baseEngine, data: ORIGIN_DATA, state: baseState, rng: createRng(402), ui: null });
    baseDir.enterLocation('zaulek_szklarzy', true);
    baseEngine.isStealthActive = true;
    const baseHostile = baseEngine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive)!;
    baseEngine.onNpcInteract?.(baseHostile.id);
    const derivedMaxAp = baseHostile.combat!.maxAp;

    // Alert level 3 applies +1 maxAp AFTER startCombatWithEnemy
    engine.onNpcInteract?.(hostile!.id);
    expect(dir.patrolAlertLevel).toBe(3);
    expect(hostile!.combat!.maxAp).toBe(Math.min(10, derivedMaxAp + 1));
    expect(hostile!.combat!.ap).toBe(hostile!.combat!.maxAp);
  });

  it('carries Act VI Hala Cewek +2 AP bonus into final boss combat and completes watek_wir on victory', () => {
    const engine = new OstrzeEngineState();
    const state = makeHeroState(606);
    const dir = new Chapter6Director({ engine, data: ORIGIN_DATA, state, rng: createRng(606), ui: null });
    dir.enterWirLysaSkala(true);
    expect(state.quests.watek_wir).toBe('active');

    engine.onPropInteract?.('wir_hala_cewek');
    expect(dir.vortexCoilBoostActive).toBe(true);

    dir.startFinalBossBattle();
    expect(dir.vortexCoilBoostActive).toBe(false);
    expect(engine.player.combat!.ap).toBe(engine.player.combat!.maxAp + 2);

    dir.handleCombatEnded('victory');
    expect(state.quests.watek_wir).toBe('completed');
    expect(state.flags.akt6_koniec).toBe(true);
  });

  it('resets Act IVa powder smoke on location change and places interactive _oil barrels on all 10 Front combat arenas', () => {
    registerChapter4aData(ORIGIN_DATA);
    const arenas = [
      createPrzeprawaSzarejScene(),
      createPoleBitwyScene(),
      createSpalonaWiesScene(),
      createRuinyFortuScene(),
      createObozCesarskiPrzedniScene(),
      createObozJarnowianPrzedniScene(),
      createWzgorzeWisielcowScene(),
      createJarDezerterowScene(),
      createOkopySaperowScene(),
      createKurhanChorazegoScene()
    ];
    for (const arena of arenas) {
      const barrel = arena.map.props.find((p) => p.id.includes('_oil') && p.interactive);
      expect(barrel, `Expected interactive _oil barrel on ${arena.id}`).toBeDefined();
    }

    const engine = new OstrzeEngineState();
    const state = makeHeroState(404);
    const dir = new Chapter4aDirector({ engine, data: ORIGIN_DATA, state, rng: createRng(404), ui: null });
    dir.enterLocation('pole_bitwy', true);
    dir.triggerPowderSmokeCover('pb_oil');
    expect(dir.powderSmokeActive).toBe(true);
    dir.enterLocation('ruiny_fortu', true);
    expect(dir.powderSmokeActive).toBe(false);
    expect(dir.powderSmokeTurns).toBe(0);
  });

  it('registers all 4 new optional 2-phase mini-bosses, kuznia_ragnara shop, 8 new secret caches, and Act V epilogue flag mapping', () => {
    registerChapter3Data(ORIGIN_DATA);
    registerChapter5Data(ORIGIN_DATA);

    for (const [actorId, expected] of [
      ['boss_kustosz_krypty', 'kustosz_krypty'],
      ['boss_kapitan_fortu', 'kapitan_fortu'],
      ['boss_kapitan_weszycieli', 'kapitan_weszycieli'],
      ['boss_korsarz_wrakow', 'korsarz_wrakow']
    ] as const) {
      expect(resolveBossArchetypeId(actorId, actorId)).toBe(expected);
      expect(BOSS_PROFILES[expected]).toBeDefined();
    }

    expect(ORIGIN_DATA.shops.some((s) => s.id === 'kuznia_ragnara')).toBe(true);
    expect(Object.keys(SECRET_CACHES).length).toBe(22);

    const state = makeHeroState(505);
    state.flags.jarnowo_proch_ukryty = true;
    state.flags.jarnowo_kuznia_sabotaz = true;
    const summary = resolveCampaignEpilogue(state, ORIGIN_DATA, 'swiety_spokoj');
    const warSlide = summary.slides[0];
    expect(warSlide.paragraphs.some((p) => p.toLowerCase().includes('becz'))).toBe(true);
    expect(warSlide.paragraphs.some((p) => p.toLowerCase().includes('rozerwa'))).toBe(true);
  });
});
