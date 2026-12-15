import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import {
  CHAPTER5_BONUS_ITEMS,
  CHAPTER5_DIALOGUES,
  CHAPTER5_SIDE_QUESTS,
  registerChapter5Data
} from '../src/game/data/chapter5Data';
import { ORIGIN_DATA } from '../src/game/data/originData';
import {
  getRegionForLocation,
  WORLD_MAP_NODES,
  WORLD_MAP_REGION_IDS
} from '../src/game/data/worldMapData';
import {
  createCmentarzLodziScene,
  createDomCzarnegoSzklaScene,
  createJaskiniaSzypraScene,
  createKuznieScene,
  createLysaSkalaScene,
  createObozHetmanaScene,
  createPrzystanJarnowoScene,
  createRafyWrakowScene,
  createStoczniaScene,
  createWrakiFlotyScene
} from '../src/game/maps/chapter5Maps';
import { resolveBossArchetypeId, shouldTriggerBossPhase2 } from '../src/game/rules/bossEncounters';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { getActiveEquipmentSets } from '../src/game/rules/equipmentSets';
import { Chapter5Director } from '../src/game/scenes/Chapter5Director';
import { isRegionChronicleOnly, resolveChapterFromQuery } from '../src/game/scenes/chapterRegistry';

function makeHero() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 5050);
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
      tagged: ['sieczna', 'wymowa', 'skradanie']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Milestone 4 — Akt V: Jarnowo (10 spacious island maps, Sailor Set, Strażnik Czarnego Szkła)', () => {
  it('registers all Jarnowo dialogues, 5 bonus items, and side quests', () => {
    registerChapter5Data(ORIGIN_DATA);
    expect(Object.keys(CHAPTER5_DIALOGUES).length).toBeGreaterThanOrEqual(19);
    for (const id of Object.keys(CHAPTER5_DIALOGUES)) {
      expect(ORIGIN_DATA.prologueDialogues[id]).toBeDefined();
    }
    for (const item of CHAPTER5_BONUS_ITEMS) {
      expect(ORIGIN_DATA.items.some((i) => i.id === item.id)).toBe(true);
    }
    for (const q of CHAPTER5_SIDE_QUESTS) {
      expect(ORIGIN_DATA.quests.some((existing) => existing.id === q.id)).toBe(true);
    }
  });

  it('builds 10 spacious island maps (44×36 harbor hub, 36×30..38×32 satellites, 30×26 side mini-maps)', () => {
    const hub = createPrzystanJarnowoScene();
    expect(hub.map.width).toBe(44);
    expect(hub.map.height).toBe(36);
    expect(hub.map.props.some((p) => p.kind === 'slavic_well')).toBe(true);
    expect(hub.map.props.some((p) => p.kind === 'perched_crow')).toBe(true);

    const islandLocs = [
      createStoczniaScene(),
      createKuznieScene(),
      createCmentarzLodziScene(),
      createObozHetmanaScene(),
      createDomCzarnegoSzklaScene(),
      createWrakiFlotyScene(),
      createLysaSkalaScene()
    ];
    for (const loc of islandLocs) {
      expect(loc.map.width).toBeGreaterThanOrEqual(36);
      expect(loc.map.height).toBeGreaterThanOrEqual(30);
    }

    const sideMaps = [createJaskiniaSzypraScene(), createRafyWrakowScene()];
    for (const sm of sideMaps) {
      expect(sm.map.width).toBe(30);
      expect(sm.map.height).toBe(26);
    }
  });

  it('unlocks Rynsztunek Żeglarza z Jarnowa 2-piece & 3-piece set bonuses', () => {
    registerChapter5Data(ORIGIN_DATA);
    const state = makeHero();
    state.inventory.equipped.zbroja = 'kurtka_szypra';
    state.inventory.equipped.buty = 'buty_morskie_jarnowa';
    state.inventory.equipped.pas = 'pas_kapitana_floty';

    const sets = getActiveEquipmentSets(state, ORIGIN_DATA);
    const sailorSet = sets.find((s) => s.set.id === 'zeglarz_jarnowa');
    expect(sailorSet).toBeDefined();
    expect(sailorSet!.equippedCount).toBe(3);
    expect(sailorSet!.unlockedTiers).toHaveLength(2);
    expect(sailorSet!.combinedModifiers.ap).toBe(1);
    expect(sailorSet!.combinedModifiers.damage).toBe(4);
  });

  it('resolves Boss #9 Strażnik Czarnego Szkła and records war logistics flags for Act VI Epilogues', () => {
    expect(
      resolveBossArchetypeId('boss_straznik_czarnego_szkla', 'Strażnik Czarnego Szkła')
    ).toBe('straznik_czarnego_szkla');
    expect(
      shouldTriggerBossPhase2({
        bossId: 'straznik_czarnego_szkla',
        hp: 60,
        maxHp: 126,
        alreadyTriggered: false
      })
    ).toBe(true);

    const engine = new OstrzeEngineState();
    const state = makeHero();
    const ch5 = new Chapter5Director({ engine, state, rng: createRng(55), data: ORIGIN_DATA });
    ch5.enterPrzystanJarnowo(false);

    ch5.decidePowderArsenal('ukryty');
    ch5.decideIslandForges('spokoj');
    expect(state.flags.epilog_proch_u).toBe(true);
    expect(state.flags.epilog_kuznia_s).toBe(true);

    ch5.enterLocation('dom_czarnego_szkla', true);
    ch5.activeCombatStage = 'dom_czarnego_szkla_boss';
    ch5.handleCombatEnded('victory');
    expect(state.flags.straznik_szkla_pokonany).toBe(true);
  });

  it('registers Jarnowo on world map and marks Stolica as Chronicle in Akt V', () => {
    expect(WORLD_MAP_REGION_IDS).toContain('jarnowo');
    expect(WORLD_MAP_NODES.filter((n) => n.region === 'jarnowo')).toHaveLength(10);
    expect(getRegionForLocation('przystan_jarnowo')).toBe('jarnowo');
    expect(getRegionForLocation('lysa_skala')).toBe('jarnowo');
    expect(resolveChapterFromQuery('5')).toBe('chapter5');
    expect(isRegionChronicleOnly('stolica', 'chapter5')).toBe(true);
    expect(isRegionChronicleOnly('jarnowo', 'chapter5')).toBe(false);
  });
});
