import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import {
  CHAPTER4A_BONUS_ITEMS,
  CHAPTER4A_DIALOGUES,
  CHAPTER4A_SIDE_QUESTS,
  registerChapter4aData
} from '../src/game/data/chapter4aData';
import { ORIGIN_DATA } from '../src/game/data/originData';
import {
  getRegionForLocation,
  WORLD_MAP_NODES,
  WORLD_MAP_REGION_IDS
} from '../src/game/data/worldMapData';
import {
  createJarDezerterowScene,
  createKurhanChorazegoScene,
  createObozCesarskiPrzedniScene,
  createObozJarnowianPrzedniScene,
  createObozWroniaScene,
  createOkopySaperowScene,
  createPoleBitwyScene,
  createPrzeprawaSzarejScene,
  createRuinyFortuScene,
  createSpalonaWiesScene,
  createWzgorzeWisielcowScene
} from '../src/game/maps/chapter4aMaps';
import { resolveBossArchetypeId, shouldTriggerBossPhase2 } from '../src/game/rules/bossEncounters';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { getActiveEquipmentSets } from '../src/game/rules/equipmentSets';
import { Chapter4aDirector } from '../src/game/scenes/Chapter4aDirector';
import { isRegionChronicleOnly, resolveChapterFromQuery } from '../src/game/scenes/chapterRegistry';

function makeAct4aHero() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 4040);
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

describe('Milestone 2 — Akt IVa: Front (11 spacious warfront maps, Veteran Set, Setnik Hauk)', () => {
  it('registers all 19 canonical Front dialogues, 5 bonus items, and 2 side quests', () => {
    registerChapter4aData(ORIGIN_DATA);
    expect(Object.keys(CHAPTER4A_DIALOGUES)).toHaveLength(19);
    for (const id of Object.keys(CHAPTER4A_DIALOGUES)) {
      expect(ORIGIN_DATA.prologueDialogues[id]).toBeDefined();
    }
    for (const item of CHAPTER4A_BONUS_ITEMS) {
      expect(ORIGIN_DATA.items.some((i) => i.id === item.id)).toBe(true);
    }
    for (const q of CHAPTER4A_SIDE_QUESTS) {
      expect(ORIGIN_DATA.quests.some((existing) => existing.id === q.id)).toBe(true);
    }
  });

  it('builds spacious richly-dressed warfront maps (42×36 hub, 34×30..38×32 satellites, 30×26 side-quest mini-maps)', () => {
    const hub = createObozWroniaScene();
    expect(hub.map.width).toBe(42);
    expect(hub.map.height).toBe(36);
    expect(hub.map.props.some((p) => p.kind === 'slavic_well')).toBe(true);
    expect(hub.map.props.some((p) => p.kind === 'perched_crow')).toBe(true);
    expect(hub.map.props.some((p) => p.kind === 'watchtower')).toBe(true);

    const satellites = [
      createPrzeprawaSzarejScene(),
      createPoleBitwyScene(),
      createSpalonaWiesScene(),
      createRuinyFortuScene(),
      createObozCesarskiPrzedniScene(),
      createObozJarnowianPrzedniScene(),
      createWzgorzeWisielcowScene(),
      createJarDezerterowScene()
    ];
    for (const sc of satellites) {
      expect(sc.map.width).toBeGreaterThanOrEqual(34);
      expect(sc.map.height).toBeGreaterThanOrEqual(30);
    }

    const sideMaps = [createOkopySaperowScene(), createKurhanChorazegoScene()];
    for (const sm of sideMaps) {
      expect(sm.map.width).toBe(30);
      expect(sm.map.height).toBe(26);
      expect(sm.actors?.some((a) => a.combat?.isHostile)).toBe(true);
    }
  });

  it('unlocks Rynsztunek Weterana Frontu 2-piece & 3-piece set bonuses', () => {
    registerChapter4aData(ORIGIN_DATA);
    const state = makeAct4aHero();
    state.inventory.equipped.glowa = 'helm_pikiniera';
    state.inventory.equipped.plaszcz = 'plaszcz_sapera';
    state.inventory.equipped.zbroja = 'napiersnik_chorazego';

    const sets = getActiveEquipmentSets(state, ORIGIN_DATA);
    const frontSet = sets.find((s) => s.set.id === 'weteran_frontu');
    expect(frontSet).toBeDefined();
    expect(frontSet!.equippedCount).toBe(3);
    expect(frontSet!.unlockedTiers).toHaveLength(2);
    expect(frontSet!.combinedModifiers.ap).toBe(1);
    expect(frontSet!.combinedModifiers.armor).toBe(2);
  });

  it('resolves Boss #7 Setnik Hauk with Phase II, triggers powder smoke cover, and completes Act IVa', () => {
    expect(resolveBossArchetypeId('boss_setnik_hauk', 'Setnik Hauk')).toBe('setnik_hauk');
    expect(
      shouldTriggerBossPhase2({
        bossId: 'setnik_hauk',
        hp: 50,
        maxHp: 104,
        alreadyTriggered: false
      })
    ).toBe(true);

    const engine = new OstrzeEngineState();
    const state = makeAct4aHero();
    const ch4a = new Chapter4aDirector({
      engine,
      state,
      rng: createRng(88),
      data: ORIGIN_DATA
    });
    ch4a.enterObozWronia(false);
    expect(state.world.location).toBe('oboz_wronia');

    ch4a.triggerPowderSmokeCover();
    expect(ch4a.powderSmokeActive).toBe(true);

    ch4a.enterLocation('oboz_jarnowian_przedni', true);
    ch4a.activeCombatStage = 'oboz_jarnowian_boss';
    ch4a.handleCombatEnded('victory');
    expect(ch4a.chapter4aCompleted).toBe(true);
    expect(state.flags.akt4a_koniec).toBe(true);
  });

  it('registers Front on the world map and marks Pogórze, Głusz & Gwiazdy as Chronicle regions in Akt IVa', () => {
    expect(WORLD_MAP_REGION_IDS).toEqual(['pogorze', 'glusz', 'gwiazdy', 'front']);
    expect(WORLD_MAP_NODES.filter((n) => n.region === 'front')).toHaveLength(11);
    expect(getRegionForLocation('oboz_wronia')).toBe('front');
    expect(getRegionForLocation('okopy_saperow')).toBe('front');
    expect(resolveChapterFromQuery('4a')).toBe('chapter4a');
    expect(isRegionChronicleOnly('pogorze', 'chapter4a')).toBe(true);
    expect(isRegionChronicleOnly('glusz', 'chapter4a')).toBe(true);
    expect(isRegionChronicleOnly('gwiazdy', 'chapter4a')).toBe(true);
    expect(isRegionChronicleOnly('front', 'chapter4a')).toBe(false);
  });
});
