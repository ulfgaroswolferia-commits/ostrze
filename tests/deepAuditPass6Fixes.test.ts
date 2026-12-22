import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { getStats } from '../src/game/rules/stats';
import {
  chooseOstrzeDialogueOption,
  getOstrzeDialogueView,
  startOstrzeDialogue
} from '../src/game/rules/dialogueEngine';
import { Chapter1Director } from '../src/game/scenes/Chapter1Director';
import { Chapter2Director } from '../src/game/scenes/Chapter2Director';
import { Chapter3Director } from '../src/game/scenes/Chapter3Director';
import { Chapter4bDirector } from '../src/game/scenes/Chapter4bDirector';
import { Chapter4cDirector } from '../src/game/scenes/Chapter4cDirector';
import { Chapter5Director } from '../src/game/scenes/Chapter5Director';
import { createGluszecScene } from '../src/game/maps/chapter2Maps';
import { registerChapter2Dialogues } from '../src/game/data/chapter2Data';
import { registerChapter3Data } from '../src/game/data/chapter3Data';
import { registerChapter4aData } from '../src/game/data/chapter4aData';

function makeTestState(classId: 'miecz' | 'wlocznia' = 'miecz') {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 12345);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId,
      attributes: {
        sila: 7,
        zrecznosc: 7,
        krzepa: 6,
        bystrosc: 6,
        rozum: 5,
        oglada: 5,
        fart: 5
      },
      tagged: [classId === 'wlocznia' ? 'drzewcowa' : 'sieczna', 'skradanie', 'wymowa']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Deep Audit Pass 6 Fixes', () => {
  it('honors Ostrze derived.ap (zrecznosc, perks, armor penalty) in combat getActorCombatant instead of hardcoded 11 AP', () => {
    const state = makeTestState('miecz');
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createGluszecScene());
    engine.loadCustomScene('gluszec');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const expectedAp = getStats(state, ORIGIN_DATA).derived.ap;
    const snap = engine.getActorCombatant(engine.player);
    expect(snap.derived.maxAp).toBe(Math.max(4, expectedAp));
    expect(snap.derived.maxAp).not.toBe(11);

    // Equipping heavy armor (polpancerz: -2 AP) must reduce combat maxAp
    state.inventory.equipped.zbroja = 'polpancerz';
    engine.syncFromOstrzeState(state, ORIGIN_DATA);
    const heavySnap = engine.getActorCombatant(engine.player);
    expect(heavySnap.derived.maxAp).toBeLessThan(snap.derived.maxAp);
  });

  it('deduplicates setnik_hauk in ORIGIN_DATA.enemies keeping bleed attack and sieczne resistance', () => {
    const matches = ORIGIN_DATA.enemies.filter((e) => e.id === 'setnik_hauk');
    expect(matches.length).toBe(1);
    const hauk = matches[0];
    expect(hauk.attacks?.[0]?.effects?.some((eff) => eff.id === 'krwawienie')).toBe(true);
    expect(hauk.damageTaken?.sieczne).toBe(0.9);
  });

  it('aggregates resist_oslepienie and effectDuration_strach in getStats()', () => {
    const state = makeTestState('miecz');
    state.inventory.equipped.glowa = 'kaptur_mysliwego';
    state.inventory.equipped.talizman = 'talizman_z_odlamka';
    const stats = getStats(state, ORIGIN_DATA);
    expect(stats.derived.resistOslepienie).toBe(20);
    expect(stats.derived.effectDurationStrach).toBe(-30);
  });

  it('prevents duplicate star-metal weapon forging in Chapter3Director when ostrze_odebrane is already set', () => {
    const state = makeTestState('miecz');
    state.flags.krater_zbadany = true;
    state.flags.ostrze_odebrane = true;
    const engine = new OstrzeEngineState();
    const dir = new Chapter3Director({
      engine,
      state,
      rng: createRng(42),
      data: ORIGIN_DATA
    });
    const xpBefore = state.character!.xp;
    const weaponsBefore = state.inventory.items.filter((i) => i.id.includes('gwiazd')).length;

    dir.forgeStarWeapon('bogdana');
    expect(state.flags.bron_gwiazd_wykuta).toBe(true);
    expect(state.character!.xp).toBe(xpBefore);
    expect(state.inventory.items.filter((i) => i.id.includes('gwiazd')).length).toBe(weaponsBefore);
  });

  it('exposes showLocked options as disabled and prevents choosing them in dialogueEngine', () => {
    registerChapter4aData(ORIGIN_DATA);
    const state = makeTestState('miecz');
    const session = startOstrzeDialogue('kwatermistrz', state, ORIGIN_DATA);
    const view = getOstrzeDialogueView(session, state, ORIGIN_DATA);
    const lockedOpt = view.options.find((o) => o.option.id === 'kaptur');
    expect(lockedOpt).toBeDefined();
    expect(lockedOpt?.locked).toBe(true);

    const next = chooseOstrzeDialogueOption(
      session,
      lockedOpt!.index,
      state,
      ORIGIN_DATA,
      createRng(7)
    );
    expect(next?.nodeId).toBe(session.nodeId);
  });

  it('redirects to tooHeavy node when dialogue action exceeds carry capacity', () => {
    registerChapter3Data(ORIGIN_DATA);
    const state = makeTestState('miecz');
    state.character!.money = 500;
    state.inventory.items.push({ id: 'belt', qty: 10 });
    // Fill inventory beyond carry capacity
    state.inventory.items.push({ id: 'polpancerz', qty: 10 });

    const def = ORIGIN_DATA.prologueDialogues.ulepszenia_brygida;
    const heavyNodeEntry = Object.entries(def.nodes).find(([, n]) =>
      n.options?.some((o) => Boolean(o.tooHeavy))
    );
    expect(heavyNodeEntry).toBeDefined();
    const [nodeId, node] = heavyNodeEntry!;
    const optIdx = node.options!.findIndex((o) => Boolean(o.tooHeavy));
    const expectedTarget = node.options![optIdx].tooHeavy!;

    const next = chooseOstrzeDialogueOption(
      { dialogueId: 'ulepszenia_brygida', nodeId },
      optIdx,
      state,
      ORIGIN_DATA,
      createRng(9)
    );
    expect(next?.nodeId).toBe(expectedTarget);
  });

  it('wires pielgrzym_falszywy in Act II Głuszec and starts/completes all 5 missing main-thread quests', () => {
    registerChapter2Dialogues(ORIGIN_DATA);
    expect(ORIGIN_DATA.prologueDialogues.pielgrzym_falszywy).toBeDefined();
    const gluszec = createGluszecScene();
    expect(gluszec.actors?.some((a) => a.id === 'npc_pielgrzym_falszywy')).toBe(true);

    const state = makeTestState('miecz');
    const engine = new OstrzeEngineState();
    const rng = createRng(100);

    const ch1 = new Chapter1Director({ engine, state, rng, data: ORIGIN_DATA });
    ch1.enterWilczyBrod({ skipIntro: true });
    expect(state.quests.watek_wilczy_brod).toBe('active');
    ch1.finishChapter1();
    expect(state.quests.watek_wilczy_brod).toBe('completed');

    const ch2 = new Chapter2Director({ engine, state, rng, data: ORIGIN_DATA });
    ch2.enterGluszec({ skipIntro: true });
    expect(state.quests.watek_gluszec).toBe('active');
    expect(state.quests.przyjecie_w_osadzie).toBe('active');
    ch2.finishChapter2(false);
    expect(state.quests.watek_gluszec).toBe('completed');

    const ch4b = new Chapter4bDirector({ engine, state, rng, data: ORIGIN_DATA });
    ch4b.enterUlfgrod(false);
    expect(state.quests.watek_ulfgrod).toBe('active');
    ch4b.requestEnterLoch();
    expect(state.quests.watek_ulfgrod).toBe('completed');

    const ch4c = new Chapter4cDirector({ engine, state, rng, data: ORIGIN_DATA });
    ch4c.enterLoch(true);
    expect(state.quests.watek_loch).toBe('active');
    ch4c.resolveEmperorFate('bunt');
    expect(state.quests.watek_loch).toBe('completed');

    const ch5 = new Chapter5Director({ engine, state, rng, data: ORIGIN_DATA });
    ch5.enterPrzystanJarnowo(false);
    expect(state.quests.watek_jarnowo).toBe('active');
    ch5.requestEnterWir();
    expect(state.quests.watek_jarnowo).toBe('completed');
  });

  it('clears engine session logs, chronicle entries, and combat reports via resetSessionLogs()', () => {
    const engine = new OstrzeEngineState();
    engine.addLog('Stary wpis', 'info');
    engine.combatReports['rep_1'] = {
      id: 'rep_1',
      timestamp: Date.now(),
      outcome: 'victory',
      entries: ['a']
    } as typeof engine.combatReports[string];
    engine.activeCombatReportId = 'rep_1';

    engine.resetSessionLogs();
    expect(engine.logs.length).toBe(0);
    expect(engine.chronicleEntries.length).toBe(0);
    expect(Object.keys(engine.combatReports).length).toBe(0);
    expect(engine.activeCombatReportId).toBeNull();
  });
});
