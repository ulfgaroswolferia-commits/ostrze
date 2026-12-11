import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { resolvePainterlyPortraitUrl } from '../src/game/assets/painterlyPortraits';
import {
  CHAPTER3_BONUS_ITEMS,
  CHAPTER3_DIALOGUES,
  CHAPTER3_SIDE_QUESTS,
  registerChapter3Data
} from '../src/game/data/chapter3Data';
import { ORIGIN_DATA } from '../src/game/data/originData';
import {
  getRegionForLocation,
  WORLD_MAP_NODES,
  WORLD_MAP_REGION_IDS
} from '../src/game/data/worldMapData';
import {
  createKraterGwiazdyScene,
  createKryptaAstrolabiumScene,
  createMenhiryScene,
  createObserwatoriumScene,
  createOstatniaStraznicaScene,
  createPoleSzklaScene,
  createRozbitaLodzScene,
  createRuinyStacjiScene,
  createSzczelinaOdlamkowScene,
  createWrakMaszynyScene,
  createZapadliskoCiszyScene
} from '../src/game/maps/chapter3Maps';
import { resolveBossArchetypeId, shouldTriggerBossPhase2 } from '../src/game/rules/bossEncounters';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { getActiveEquipmentSets } from '../src/game/rules/equipmentSets';
import { Chapter3Director } from '../src/game/scenes/Chapter3Director';
import { isRegionChronicleOnly, resolveChapterFromQuery } from '../src/game/scenes/chapterRegistry';

function makeAct3Hero() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 3030);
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

describe('Milestone 1 — Akt III: Gwiazdy (11 spacious maps, Observer Set, Pełnomocnik Rdzenia)', () => {
  it('registers all 16 canonical Act III dialogues, 5 bonus items, and 2 side quests', () => {
    registerChapter3Data(ORIGIN_DATA);
    expect(Object.keys(CHAPTER3_DIALOGUES)).toHaveLength(16);
    for (const id of Object.keys(CHAPTER3_DIALOGUES)) {
      expect(ORIGIN_DATA.prologueDialogues[id]).toBeDefined();
    }
    for (const item of CHAPTER3_BONUS_ITEMS) {
      expect(ORIGIN_DATA.items.some((i) => i.id === item.id)).toBe(true);
    }
    for (const q of CHAPTER3_SIDE_QUESTS) {
      expect(ORIGIN_DATA.quests.some((existing) => existing.id === q.id)).toBe(true);
    }
  });

  it('builds spacious richly-dressed maps (42×36 hub, 34×30..38×32 satellites, 30×26 side-quest mini-maps)', () => {
    const hub = createObserwatoriumScene();
    expect(hub.map.width).toBe(42);
    expect(hub.map.height).toBe(36);
    expect(hub.map.props.some((p) => p.kind === 'slavic_well')).toBe(true);
    expect(hub.map.props.some((p) => p.kind === 'perched_crow')).toBe(true);
    expect(hub.map.props.some((p) => p.kind === 'watchtower')).toBe(true);

    const satellites = [
      createPoleSzklaScene(),
      createKraterGwiazdyScene(),
      createMenhiryScene(),
      createWrakMaszynyScene(),
      createZapadliskoCiszyScene(),
      createOstatniaStraznicaScene(),
      createRozbitaLodzScene(),
      createRuinyStacjiScene()
    ];
    for (const sc of satellites) {
      expect(sc.map.width).toBeGreaterThanOrEqual(34);
      expect(sc.map.height).toBeGreaterThanOrEqual(30);
    }

    const sideMaps = [createSzczelinaOdlamkowScene(), createKryptaAstrolabiumScene()];
    for (const sm of sideMaps) {
      expect(sm.map.width).toBe(30);
      expect(sm.map.height).toBe(26);
      expect(sm.actors?.some((a) => a.combat?.isHostile)).toBe(true);
    }
  });

  it('unlocks Rynsztunek Gwiezdnego Obserwatora 2-piece & 3-piece set bonuses', () => {
    registerChapter3Data(ORIGIN_DATA);
    const state = makeAct3Hero();
    state.inventory.equipped.plaszcz = 'plaszcz_obserwatora';
    state.inventory.equipped.rekawice = 'rekawice_szklane';
    state.inventory.equipped.glowa = 'helm_astrolabium';

    const sets = getActiveEquipmentSets(state, ORIGIN_DATA);
    const obsSet = sets.find((s) => s.set.id === 'gwiezdny_obserwator');
    expect(obsSet).toBeDefined();
    expect(obsSet!.equippedCount).toBe(3);
    expect(obsSet!.unlockedTiers).toHaveLength(2);
    expect(obsSet!.combinedModifiers.ap).toBe(1);
    expect(obsSet!.combinedModifiers.critChance).toBe(12);
  });

  it('resolves Boss #6 Pełnomocnik Rdzenia with Phase II threshold and finishes Act III cleanly', () => {
    expect(resolveBossArchetypeId('boss_pelnomocnik_rdzenia', 'Pełnomocnik Rdzenia')).toBe(
      'pelnomocnik_rdzenia'
    );
    expect(
      shouldTriggerBossPhase2({
        bossId: 'pelnomocnik_rdzenia',
        hp: 45,
        maxHp: 92,
        alreadyTriggered: false
      })
    ).toBe(true);

    const engine = new OstrzeEngineState();
    const state = makeAct3Hero();
    const ch3 = new Chapter3Director({
      engine,
      state,
      rng: createRng(77),
      data: ORIGIN_DATA
    });
    ch3.enterObserwatorium(false);
    expect(state.world.location).toBe('obserwatorium');

    // Star-metal forging after investigating crater
    state.flags.krater_zbadany = true;
    ch3.forgeStarWeapon();
    expect(state.flags.bron_gwiazd_wykuta).toBe(true);
    expect(state.inventory.items.some((i) => i.id === 'ostrze_gwiazd_bogdana')).toBe(true);

    // Boss victory completes Act III
    ch3.enterLocation('ruiny_stacji', true);
    ch3.activeCombatStage = 'ruiny_stacji_boss';
    ch3.handleCombatEnded('victory');
    expect(ch3.chapter3Completed).toBe(true);
    expect(state.flags.akt3b_koniec).toBe(true);
  });

  it('registers Gwiazdy on the world map and marks Pogórze & Głusz as Chronicle regions in Akt III', () => {
    expect(WORLD_MAP_REGION_IDS).toEqual(['pogorze', 'glusz', 'gwiazdy']);
    expect(WORLD_MAP_NODES.filter((n) => n.region === 'gwiazdy')).toHaveLength(11);
    expect(getRegionForLocation('obserwatorium')).toBe('gwiazdy');
    expect(getRegionForLocation('szczelina_odlamkow')).toBe('gwiazdy');
    expect(resolveChapterFromQuery('3')).toBe('chapter3');
    expect(isRegionChronicleOnly('pogorze', 'chapter3')).toBe(true);
    expect(isRegionChronicleOnly('glusz', 'chapter3')).toBe(true);
    expect(isRegionChronicleOnly('gwiazdy', 'chapter3')).toBe(false);
  });

  it('resolves all 4 new Act III oil-painted WebP portraits cleanly', () => {
    expect(resolvePainterlyPortraitUrl('Hieronim (Astrolog)')).not.toBeNull();
    expect(resolvePainterlyPortraitUrl('Brygida (Rzemieślniczka)')).not.toBeNull();
    expect(resolvePainterlyPortraitUrl('Stary Żołnierz')).not.toBeNull();
    expect(resolvePainterlyPortraitUrl('Pełnomocnik Rdzenia')).not.toBeNull();
  });
});
