import { describe, expect, it, vi } from 'vitest';
import { CombatAudioEngine } from '@ulf/audio/combatAudio';
import { getBlockingModalSelector } from '@ulf/renderer/isoSceneView';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { registerOstrzeEngineDomainHooks } from '../src/engine-bridge/ostrzeEngineDomainHooks';
import { ostrzeAudio } from '../src/game/audio/ostrzeAudio';
import { computeFallbackHash, isServerAuthGateRequired } from '../src/game/auth/authService';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createRuinyStacjiScene } from '../src/game/maps/chapter3Maps';
import { evaluateAchievements } from '../src/game/rules/achievements';
import {
  evaluateBestiaryEntries,
  getHunterLoreCritBonusPct,
  recordBestiaryKill
} from '../src/game/rules/bestiary';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { Chapter2Director } from '../src/game/scenes/Chapter2Director';
import { PrologueDirector } from '../src/game/scenes/PrologueDirector';
import { normalizeSavePayload, saveOstrzeGame } from '../src/game/state/saveManager';

function makeHeroState() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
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

describe('Deep Audit Pass 10 — Audio, Save/Auth, Mobile/UI & Act/Rules Fixes', () => {
  it('A: synchronizes CombatAudioEngine mute with ostrzeAudio.setMuted and preserves music theme on resumeFromBackground', () => {
    const combatAudio = CombatAudioEngine.getInstance();
    ostrzeAudio.setMusicTheme('astral');
    ostrzeAudio.setAmbience('dungeon', { preserveMusicTheme: true });

    ostrzeAudio.setMuted(true);
    expect(combatAudio.getMuted()).toBe(true);

    ostrzeAudio.setMuted(false);
    expect(combatAudio.getMuted()).toBe(false);

    ostrzeAudio.suspendForBackground();
    ostrzeAudio.resumeFromBackground();
    expect(ostrzeAudio.getMusicTheme()).toBe('astral');
  });

  it('B5: validates artifactCharges in normalizeSavePayload and strips non-object or invalid values', () => {
    const state = makeHeroState();
    const rawCorrupt = {
      version: 1,
      savedAt: new Date().toISOString(),
      chapter: 'chapter1',
      sceneId: 'wilczy_brod',
      state: {
        ...state,
        artifactCharges: 'invalid-string'
      }
    };
    const normalizedCorrupt = normalizeSavePayload(rawCorrupt);
    expect(normalizedCorrupt).not.toBeNull();
    expect(normalizedCorrupt?.state.artifactCharges).toBeUndefined();

    const rawMixed = {
      ...rawCorrupt,
      state: {
        ...state,
        artifactCharges: {
          valid_item: 2.9,
          negative_item: -1,
          nan_item: Number.NaN,
          str_item: '3'
        }
      }
    };
    const normalizedMixed = normalizeSavePayload(rawMixed);
    expect(normalizedMixed?.state.artifactCharges).toEqual({ valid_item: 2 });
  });

  it('B6: recovers from QuotaExceededError during primary save by clearing rolling backup and retrying', () => {
    const state = makeHeroState();
    const store = new Map<string, string>();
    let failPrimaryOnce = true;

    const fakeStorage: Storage = {
      get length() {
        return store.size;
      },
      clear: () => store.clear(),
      key: (i) => Array.from(store.keys())[i] ?? null,
      getItem: (k) => store.get(k) ?? null,
      removeItem: (k) => {
        store.delete(k);
      },
      setItem: (k, v) => {
        if (k === 'test_quota_slot' && failPrimaryOnce) {
          failPrimaryOnce = false;
          throw new DOMException('Quota exceeded', 'QuotaExceededError');
        }
        store.set(k, v);
      }
    };

    const prevWindow = (globalThis as { window?: unknown }).window;
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: fakeStorage },
      configurable: true
    });
    try {
      store.set('test_quota_slot_backup', '{"stale":true}');
      const ok = saveOstrzeGame(
        { chapter: 'chapter1', sceneId: 'wilczy_brod', state },
        'test_quota_slot'
      );
      expect(ok).toBe(true);
      expect(store.has('test_quota_slot_backup')).toBe(false);
      expect(store.has('test_quota_slot')).toBe(true);
    } finally {
      Object.defineProperty(globalThis, 'window', {
        value: prevWindow,
        configurable: true
      });
    }
  });

  it('B7: blocks ?dev=1 bypass on production builds and matches precomputed FNV-1a gate hash', () => {
    expect(isServerAuthGateRequired({ isProd: true, search: '?dev=1' })).toBe(true);
    expect(isServerAuthGateRequired({ isProd: false, search: '?dev=1' })).toBe(false);
    expect(computeFallbackHash('ostrze')).toBe('6ef5119c');
  });

  it('C10: includes open mobile drawer in active blocking modal selector after Ostrze hooks register', () => {
    registerOstrzeEngineDomainHooks();
    expect(getBlockingModalSelector()).toContain('.ostrze-mobile-drawer-backdrop.is-open');
  });

  it('D1: pauses dungeon auto-aggro when an external DOM modal/dialogue is open', () => {
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createRuinyStacjiScene());
    engine.loadCustomScene('ruiny_stacji');
    const boss = engine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive);
    expect(boss).toBeDefined();
    if (!boss) return;

    // Place player right next to the hostile boss in a dungeon map
    engine.player.tileX = boss.tileX - 1;
    engine.player.tileY = boss.tileY;
    engine.player.x = engine.player.tileX;
    engine.player.y = engine.player.tileY;

    const aggroSpy = vi.fn(() => true);
    engine.onAutoAggroCombatStart = aggroSpy;
    engine.isExternalModalOpen = () => true;

    // Advance 2 seconds while external modal is open — auto-aggro must NOT fire
    for (let i = 0; i < 20; i++) {
      engine.update(0.1);
    }
    expect(aggroSpy).not.toHaveBeenCalled();
    expect(engine.combatState.active).toBe(false);

    // Close external modal — auto-aggro now triggers after reaction delay
    engine.isExternalModalOpen = () => false;
    for (let i = 0; i < 12; i++) {
      engine.update(0.1);
    }
    expect(aggroSpy).toHaveBeenCalled();
  });

  it('D2.1: PrologueDirector.restoreFromSave resumes sparing combat without soft-lock', () => {
    const engine = new OstrzeEngineState();
    const director = new PrologueDirector({ engine, data: ORIGIN_DATA });
    const heroState = makeHeroState();
    director.state.character = heroState.character;
    director.state.flags.brzezina_skrzynia_otwarta = true;

    director.restoreFromSave('brzezina_sparing_fight', 'brzezina_dziedziniec');
    expect(engine.combatState.active).toBe(true);
    const chest = engine.map.props.find((p) => p.id === 'brzezina_skrzynia_adepta');
    expect(chest?.isOpen).toBe(true);
  });

  it('D2.2: Chapter2Director.restoreFromSave does not mark chapter2Completed prematurely before finishChapter2', () => {
    const engine = new OstrzeEngineState();
    const state = makeHeroState();
    state.flags.akt3a_koniec = true;

    const dir = new Chapter2Director({
      engine,
      state,
      rng: createRng(2026),
      data: ORIGIN_DATA
    });
    dir.restoreFromSave('gluszec');
    expect(state.flags.akt2_ukonczony).toBeUndefined();

    // Without fake papers, exiting via gluszec_drogowskaz must route to Wzgórze Wartownicze ambush, not travel modal
    const handled = dir.handlePropInteract('gluszec_drogowskaz');
    expect(handled).toBe(true);
    expect(engine.activeCustomSceneId).toBe('wzgorze_wartownicze');

    // Calling finishChapter2 sets akt2_ukonczony = true
    dir.finishChapter2(true);
    expect(state.flags.akt2_ukonczony).toBe(true);
  });

  it('D3: bestiary resolves aliases in getHunterLoreCritBonusPct and evaluateBestiaryEntries (stats & resistances)', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
    for (let i = 0; i < 6; i++) {
      recordBestiaryKill(state, 'pelnomocnik');
    }
    expect(getHunterLoreCritBonusPct(state, 'pelnomocnik')).toBe(5);
    expect(getHunterLoreCritBonusPct(state, 'pelnomocnik_rdzenia')).toBe(5);

    const entries = evaluateBestiaryEntries(state, ORIGIN_DATA);
    const pelnomocnik = entries.find((e) => e.id === 'pelnomocnik_rdzenia');
    expect(pelnomocnik).toBeDefined();
    expect(pelnomocnik?.killCount).toBe(6);
    expect(pelnomocnik?.resistances.length).toBeGreaterThan(0);

    const istota = entries.find((e) => e.id === 'istota_wir');
    expect(istota).toBeDefined();
    expect(istota?.resistances.length).toBeGreaterThan(0);
  });

  it('D4: achievement przelom_przelecz unlocks on akt2_koniec flag', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
    state.flags.akt2_koniec = true;
    const list = evaluateAchievements(state, ORIGIN_DATA);
    const ach = list.find((a) => a.id === 'przelom_przelecz');
    expect(ach?.unlocked).toBe(true);
  });
});
