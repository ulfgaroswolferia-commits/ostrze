import { describe, expect, it } from 'vitest';
import { CombatAudioEngine } from '@ulf/audio/combatAudio';
import { spawnAmbientFaunaForMap } from '@ulf/renderer/ambientFaunaSystem';
import { clampCameraOffsetToMapBounds, isOutdoorMap } from '@ulf/renderer/isoSceneView';
import { ostrzeAudio } from '../src/game/audio/ostrzeAudio';
import { REQUIRED_PAINTERLY_ACTORS } from '../src/game/assets/painterlyActors';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createWirLysaSkalaScene } from '../src/game/maps/chapter6Maps';
import { createEmptyOstrzeState } from '../src/game/rules/character';
import { getOstrzeLocationMeta } from '../src/game/rules/travel';
import {
  isUndergroundMapId,
  mapPhenomenonToWeather,
  syncWorldLighting
} from '../src/game/rules/worldCycle';
import type { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';

describe('Audio, Atmosphere & Rendering 2.5D/3D AA Audit Regressions', () => {
  it('clamps extreme camera offsets back to map bounds while preserving valid offsets', () => {
    const inside = clampCameraOffsetToMapBounds(640, 120, 32, 32, 2, 0, 1, 1280, 720);
    expect(inside.x).toBe(640);
    expect(inside.y).toBe(120);

    const extreme = clampCameraOffsetToMapBounds(99999, -99999, 32, 32, 2, 0, 1, 1280, 720);
    expect(extreme.x).toBeLessThan(10000);
    expect(extreme.y).toBeGreaterThan(-10000);
  });

  it('classifies Wir na Łysej Skale as outdoor and spawns zero dungeon rats in the final arena', () => {
    const scene = createWirLysaSkalaScene({ bossDefeated: false });
    expect(isOutdoorMap(scene.map)).toBe(true);
    const fauna = spawnAmbientFaunaForMap(scene.map, false, 6001);
    expect(fauna).toHaveLength(0);
    expect(scene.ambientLightIntensity).toBeLessThanOrEqual(0.42);
    expect(scene.map.lights.length).toBeGreaterThanOrEqual(5);
  });

  it('maps extended phenomena to weather and protects underground dungeons from daylight/rain', () => {
    expect(mapPhenomenonToWeather('grad')).toBe('rain');
    expect(mapPhenomenonToWeather('wichura')).toBe('rain');
    expect(mapPhenomenonToWeather('przymrozek')).toBe('fog');
    expect(isUndergroundMapId('loch_pod_palacem')).toBe(true);
    expect(isUndergroundMapId('stare_wodociagi')).toBe(true);
    expect(isUndergroundMapId('wir_lysa_skala')).toBe(false);

    const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
    state.time.minutes = 12 * 60; // midday (0.78 outdoor)
    state.world.activePhenomenon = 'ulewa';

    const mockEngine = {
      activeCustomSceneId: 'loch_pod_palacem',
      map: { id: 'sanctum_dungeon' },
      ambientLightIntensity: 0.34,
      activeWeather: 'rain'
    } as unknown as OstrzeEngineState;

    syncWorldLighting(state, ORIGIN_DATA, mockEngine);
    expect(mockEngine.ambientLightIntensity).toBeLessThanOrEqual(0.36);
    expect(mockEngine.activeWeather).toBe('clear');
  });

  it('assigns dedicated Act III–VI ambience profiles and syncs SFX volume to CombatAudioEngine', () => {
    expect(getOstrzeLocationMeta('stara_kopalnia')?.ambience).toBe('dungeon');
    expect(getOstrzeLocationMeta('zapadlisko_ciszy')?.ambience).toBe('dungeon');
    expect(getOstrzeLocationMeta('loch_pod_palacem')?.ambience).toBe('dungeon');
    expect(getOstrzeLocationMeta('oboz_wronia')?.ambience).toBe('war_camp');
    expect(getOstrzeLocationMeta('przystan_jarnowo')?.ambience).toBe('sea_coast');
    expect(getOstrzeLocationMeta('wir_lysa_skala')?.ambience).toBe('void_vortex');

    const prevSfx = ostrzeAudio.getVolume('sfx');
    ostrzeAudio.setVolume('sfx', 0.35);
    expect(CombatAudioEngine.getInstance().getSfxVolume()).toBeCloseTo(0.35, 2);
    ostrzeAudio.setVolume('sfx', prevSfx);
  });

  it('matches all 13 previously unmatched Act IV–V NPCs to 3D AA archetypes and avoids kwatermistrz->mistrz_szkoly', () => {
    const samples: Array<{ id: string; name: string; forbiddenKey?: string }> = [
      { id: 'npc_kantyna_gospodarz', name: 'Gospodarz Kantyny' },
      { id: 'npc_szuler_woz', name: 'Szuler z Wozu' },
      { id: 'npc_skjeldowo_swiadek', name: 'Ocalały ze Skjeldowa' },
      { id: 'npc_pisarz_stolica', name: 'Pisarz Miejski' },
      { id: 'npc_smyk', name: 'Smyk (Złodziejaszek)' },
      { id: 'npc_przekupka', name: 'Przekupka' },
      { id: 'npc_szulerzy', name: 'Szulerzy z Placu' },
      { id: 'npc_zaulek_swiadek', name: 'Czeladnik Szklarzy' },
      { id: 'npc_siostra_ciszy', name: 'Siostra Domu Ciszy' },
      { id: 'npc_przemyt_port', name: 'Szyper z Nabrzeża' },
      { id: 'npc_grabarz_stolica', name: 'Grabarz ze Stolicy' },
      { id: 'npc_stocznia_gwozdzie', name: 'Cieśla Stoczniowy' },
      { id: 'npc_zold_garnizonu', name: 'Kwatermistrz Cesarski', forbiddenKey: 'mistrz_szkoly' },
      { id: 'npc_kwatermistrz_koszar', name: 'Kwatermistrz Koszar', forbiddenKey: 'mistrz_szkoly' }
    ];

    for (const sample of samples) {
      const match = REQUIRED_PAINTERLY_ACTORS.find((spec) => spec.matcher?.(sample));
      expect(match, `Expected 3D AA match for ${sample.id} (${sample.name})`).toBeDefined();
      if (sample.forbiddenKey) {
        expect(match?.key).not.toBe(sample.forbiddenKey);
      }
    }
  });
});
