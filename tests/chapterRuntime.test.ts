import { describe, expect, it, vi } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createLochPodPalacemScene } from '../src/game/maps/chapter4bcMaps';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { ChapterRuntime } from '../src/game/scenes/ChapterRuntime';

describe('ChapterRuntime (Etap 5 composable director runtime)', () => {
  it('registers declarative locations, enters them with fresh flags, and syncs hero to 2.5D', () => {
    const engine = new OstrzeEngineState();
    const state = createEmptyOstrzeState(ORIGIN_DATA, 42);
    createCharacter(
      state,
      {
        name: 'Aiel',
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
    const onUiRefresh = vi.fn();

    const runtime = new ChapterRuntime({
      engine,
      state,
      data: ORIGIN_DATA,
      getUi: () => null,
      onUiRefresh
    });

    runtime.defineLocations([
      {
        id: 'loch_pod_palacem',
        createScene: () => createLochPodPalacemScene({ bossDefeated: Boolean(state.flags.niespiacy_pokonany) }),
        ambience: 'dungeon',
        musicTheme: 'creepy'
      }
    ]);
    runtime.registerAllScenes();

    expect(runtime.enterLocation('unknown_loc')).toBe(false);
    expect(runtime.enterLocation('loch_pod_palacem')).toBe(true);
    expect(state.world.location).toBe('loch_pod_palacem');
    expect(engine.activeCustomSceneId).toBe('loch_pod_palacem');
    expect(onUiRefresh).toHaveBeenCalledTimes(1);
  });

  it('handles defeat-to-prologue and victory HP sync cleanly', () => {
    const engine = new OstrzeEngineState();
    const state = createEmptyOstrzeState(ORIGIN_DATA, 42);
    createCharacter(
      state,
      {
        name: 'Aiel',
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
    const onDefeat = vi.fn();

    const runtime = new ChapterRuntime({
      engine,
      state,
      data: ORIGIN_DATA,
      getUi: () => null,
      onDefeatToPrologue: onDefeat
    });

    expect(runtime.handleCombatExitHousekeeping('defeat')).toBe(true);
    expect(onDefeat).toHaveBeenCalledTimes(1);

    if (engine.player.combat) engine.player.combat.hp = 19;
    expect(runtime.handleCombatExitHousekeeping('victory')).toBe(false);
    expect(state.character?.hp).toBe(19);
  });
});
