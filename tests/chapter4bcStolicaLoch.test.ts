import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import {
  CHAPTER4BC_BONUS_ITEMS,
  CHAPTER4BC_DIALOGUES,
  CHAPTER4BC_SIDE_QUESTS,
  registerChapter4bcData
} from '../src/game/data/chapter4bcData';
import { ORIGIN_DATA } from '../src/game/data/originData';
import {
  getRegionForLocation,
  WORLD_MAP_NODES,
  WORLD_MAP_REGION_IDS
} from '../src/game/data/worldMapData';
import {
  createCmentarzZbiorowyScene,
  createDomCiszyScene,
  createKomoraSluzScene,
  createKoszaryScene,
  createLochPodPalacemScene,
  createOpuszczonyKlasztorScene,
  createPalacScene,
  createPiwniceSzklarzyScene,
  createPortRzecznyScene,
  createStareWodociagiScene,
  createTargPodMuremScene,
  createUlfgrodScene,
  createZaulekSzklarzyScene
} from '../src/game/maps/chapter4bcMaps';
import { resolveBossArchetypeId, shouldTriggerBossPhase2 } from '../src/game/rules/bossEncounters';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { getActiveEquipmentSets } from '../src/game/rules/equipmentSets';
import { Chapter4bDirector } from '../src/game/scenes/Chapter4bDirector';
import { Chapter4cDirector } from '../src/game/scenes/Chapter4cDirector';
import { isRegionChronicleOnly, resolveChapterFromQuery } from '../src/game/scenes/chapterRegistry';

function makeHero() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 4545);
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

describe('Milestone 3 — Akt IVb (Stolica: Ulfgród) & Akt IVc (Loch pod pałacem)', () => {
  it('registers all Stolica & Loch dialogues, 5 bonus items, and side quests', () => {
    registerChapter4bcData(ORIGIN_DATA);
    expect(Object.keys(CHAPTER4BC_DIALOGUES).length).toBeGreaterThanOrEqual(29);
    for (const id of Object.keys(CHAPTER4BC_DIALOGUES)) {
      expect(ORIGIN_DATA.prologueDialogues[id]).toBeDefined();
    }
    for (const item of CHAPTER4BC_BONUS_ITEMS) {
      expect(ORIGIN_DATA.items.some((i) => i.id === item.id)).toBe(true);
    }
    for (const q of CHAPTER4BC_SIDE_QUESTS) {
      expect(ORIGIN_DATA.quests.some((existing) => existing.id === q.id)).toBe(true);
    }
  });

  it('builds 12 spacious Ulfgród maps + 42×34 Loch pod pałacem dungeon', () => {
    const hub = createUlfgrodScene();
    expect(hub.map.width).toBe(44);
    expect(hub.map.height).toBe(36);
    expect(hub.map.props.some((p) => p.kind === 'slavic_well')).toBe(true);
    expect(hub.map.props.some((p) => p.kind === 'perched_crow')).toBe(true);

    const districts = [
      createTargPodMuremScene(),
      createZaulekSzklarzyScene(),
      createDomCiszyScene(),
      createPortRzecznyScene(),
      createKoszaryScene(),
      createCmentarzZbiorowyScene(),
      createPalacScene(),
      createStareWodociagiScene(),
      createOpuszczonyKlasztorScene()
    ];
    for (const d of districts) {
      expect(d.map.width).toBeGreaterThanOrEqual(34);
      expect(d.map.height).toBeGreaterThanOrEqual(30);
    }

    const sideMaps = [createPiwniceSzklarzyScene(), createKomoraSluzScene()];
    for (const s of sideMaps) {
      expect(s.map.width).toBe(30);
      expect(s.map.height).toBe(26);
    }

    const loch = createLochPodPalacemScene();
    expect(loch.map.width).toBe(42);
    expect(loch.map.height).toBe(34);
    expect(loch.actors?.some((a) => a.id === 'boss_niespiacy_straznik')).toBe(true);
  });

  it('unlocks Rynsztunek Cienia Ulfgrodu 2-piece & 3-piece set bonuses', () => {
    registerChapter4bcData(ORIGIN_DATA);
    const state = makeHero();
    state.inventory.equipped.glowa = 'kaptur_cienia_ulfgrodu';
    state.inventory.equipped.rekawice = 'rekawice_szklarza';
    state.inventory.equipped.plaszcz = 'plaszcz_wodociagow';

    const sets = getActiveEquipmentSets(state, ORIGIN_DATA);
    const shadowSet = sets.find((s) => s.set.id === 'cien_ulfgrodu');
    expect(shadowSet).toBeDefined();
    expect(shadowSet!.equippedCount).toBe(3);
    expect(shadowSet!.unlockedTiers).toHaveLength(2);
    expect(shadowSet!.combinedModifiers.skradanie).toBe(15);
    expect(shadowSet!.combinedModifiers.ap).toBe(1);
  });

  it('handles Ulfgród patrol alert, Boss #8 Nieśpiący, and canonical Emperor fate choice in Loch', () => {
    expect(resolveBossArchetypeId('boss_niespiacy_straznik', 'Nieśpiący')).toBe('niespiacy_straznik');
    expect(
      shouldTriggerBossPhase2({
        bossId: 'niespiacy_straznik',
        hp: 52,
        maxHp: 116,
        alreadyTriggered: false
      })
    ).toBe(true);

    const engine = new OstrzeEngineState();
    const state = makeHero();
    const ch4b = new Chapter4bDirector({ engine, state, rng: createRng(12), data: ORIGIN_DATA });
    ch4b.enterUlfgrod(false);
    ch4b.adjustPatrolAlert(2);
    expect(ch4b.patrolAlertLevel).toBe(2);

    const ch4c = new Chapter4cDirector({ engine, state, rng: createRng(12), data: ORIGIN_DATA });
    ch4c.enterLoch(false);
    ch4c.handleCombatEnded('victory');
    expect(state.flags.niespiacy_pokonany).toBe(true);

    ch4c.resolveEmperorFate('zamach');
    expect(state.flags.cesarz_zamach).toBe(true);
    expect(state.flags.cesarz_bunt).toBe(false);
    expect(state.flags.akt4c_koniec).toBe(true);
    expect(ch4c.chapter4cCompleted).toBe(true);
  });

  it('registers Stolica on world map and marks Front as Chronicle in Akt IVb', () => {
    expect(WORLD_MAP_REGION_IDS).toContain('stolica');
    expect(WORLD_MAP_NODES.filter((n) => n.region === 'stolica')).toHaveLength(13);
    expect(getRegionForLocation('ulfgrod')).toBe('stolica');
    expect(getRegionForLocation('loch_pod_palacem')).toBe('stolica');
    expect(resolveChapterFromQuery('4b')).toBe('chapter4b');
    expect(resolveChapterFromQuery('4c')).toBe('chapter4c');
    expect(isRegionChronicleOnly('front', 'chapter4b')).toBe(true);
    expect(isRegionChronicleOnly('stolica', 'chapter4b')).toBe(false);
  });
});
