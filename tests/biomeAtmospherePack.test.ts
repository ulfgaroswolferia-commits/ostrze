import { describe, expect, it, vi } from 'vitest';
import {
  BIOME_COLOR_GRADES,
  resolveBiomeAtmosphereProfile,
  updateAtmosphericFilterUniforms
} from '@ulf/renderer/deferredPipeline';
import {
  isAnimatedWaterTerrain,
  isSmokeEmittingProp,
  isSoftFootprintTerrain,
  resolveActorDecalKind
} from '@ulf/renderer/isoSceneView';
import { createPrzystanJarnowoScene } from '../src/game/maps/chapter5Maps';
import { createWirLysaSkalaScene } from '../src/game/maps/chapter6Maps';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { registerOstrzeEngineDomainHooks } from '../src/engine-bridge/ostrzeEngineDomainHooks';

registerOstrzeEngineDomainHooks();

function makeUniformMap(terrain: string, id = 'test_map', name = 'Test') {
  const tiles = Array.from({ length: 6 }, () =>
    Array.from({ length: 6 }, () => ({ terrain }))
  );
  return { id, name, width: 6, height: 6, tiles };
}

describe('Biome Atmosphere Pack (Acts I–VI)', () => {
  it('resolves distinct subtle filmic color grading profiles across all 7 biome kinds', () => {
    expect(resolveBiomeAtmosphereProfile(makeUniformMap('forest_grass')).kind).toBe('woodland');
    expect(resolveBiomeAtmosphereProfile(makeUniformMap('ash_glass')).kind).toBe('astral_glass');
    expect(resolveBiomeAtmosphereProfile(makeUniformMap('war_mud')).kind).toBe('war_front');
    expect(resolveBiomeAtmosphereProfile(makeUniformMap('capital_cobble')).kind).toBe('capital_stone');
    expect(resolveBiomeAtmosphereProfile(makeUniformMap('coastal_sand')).kind).toBe('sea_harbor');
    expect(resolveBiomeAtmosphereProfile(makeUniformMap('black_glass')).kind).toBe('void_vortex');
    expect(resolveBiomeAtmosphereProfile(makeUniformMap('dungeon_stone')).kind).toBe('dungeon');

    // Verify real Act V & VI maps classify to their expected biomes
    expect(resolveBiomeAtmosphereProfile(createPrzystanJarnowoScene().map).kind).toBe('sea_harbor');
    expect(resolveBiomeAtmosphereProfile(createWirLysaSkalaScene().map).kind).toBe('void_vortex');

    // Every profile keeps subtle filmic bounds (never harsh or blinding)
    for (const grade of Object.values(BIOME_COLOR_GRADES)) {
      for (const ch of grade.gradeTint) {
        expect(ch).toBeGreaterThanOrEqual(0.9);
        expect(ch).toBeLessThanOrEqual(1.1);
      }
      expect(grade.saturation).toBeGreaterThanOrEqual(0.9);
      expect(grade.saturation).toBeLessThanOrEqual(1.15);
      expect(grade.contrast).toBeGreaterThanOrEqual(0.95);
      expect(grade.contrast).toBeLessThanOrEqual(1.1);
    }
  });

  it('pushes biome grading uniforms into the GLSL post-filter', () => {
    const uniforms: Record<string, unknown> = {};
    const mockFilter = { resources: { postUniforms: { uniforms } } } as unknown as Parameters<
      typeof updateAtmosphericFilterUniforms
    >[0];
    const grade = BIOME_COLOR_GRADES.war_front;
    updateAtmosphericFilterUniforms(mockFilter, 0.72, 12.5, true, 100, 200, 1.0, [], 640, 360, {
      gradeTint: grade.gradeTint,
      mistTint: grade.mistTint,
      saturation: grade.saturation,
      contrast: grade.contrast
    });
    expect(uniforms.uGradeTint).toEqual([...grade.gradeTint]);
    expect(uniforms.uMistTint).toEqual([...grade.mistTint]);
    expect(uniforms.uSaturation).toBe(grade.saturation);
    expect(uniforms.uContrast).toBe(grade.contrast);
  });

  it('animates both abyss_water and sewer_water terrains', () => {
    expect(isAnimatedWaterTerrain('abyss_water')).toBe(true);
    expect(isAnimatedWaterTerrain('sewer_water')).toBe(true);
    expect(isAnimatedWaterTerrain('coastal_sand')).toBe(false);
    expect(isAnimatedWaterTerrain('capital_cobble')).toBe(false);
    expect(isAnimatedWaterTerrain(undefined)).toBe(false);
  });

  it('recognizes Act III–V smoke/steam emitting landmarks in addition to cottages and campfires', () => {
    expect(isSmokeEmittingProp({ id: 'kuz_budynek', kind: 'slavic_cottage' })).toBe(true);
    expect(isSmokeEmittingProp({ id: 'kuz_kowadlo', kind: 'runic_altar' })).toBe(true);
    expect(isSmokeEmittingProp({ id: 'rl_kadlub', kind: 'fallen_log' })).toBe(true);
    expect(isSmokeEmittingProp({ id: 'obs_altar_kuznia', kind: 'runic_altar' })).toBe(true);
    expect(isSmokeEmittingProp({ id: 'wr_szpital', kind: 'ranger_tent' })).toBe(true);
    expect(isSmokeEmittingProp({ id: 'camp_1', kind: 'campfire', isOpen: true })).toBe(true);
    expect(isSmokeEmittingProp({ id: 'camp_off', kind: 'campfire', isOpen: false })).toBe(false);
    expect(isSmokeEmittingProp({ id: 'crate_1', kind: 'dungeon_crate' })).toBe(false);
  });

  it('classifies soft footprint terrains and Act III/VI glass_crack battle decals', () => {
    expect(isSoftFootprintTerrain('war_mud', 'clear')).toBe(true);
    expect(isSoftFootprintTerrain('coastal_sand', 'clear')).toBe(true);
    expect(isSoftFootprintTerrain('ash_glass', 'clear')).toBe(true);
    expect(isSoftFootprintTerrain('scorched_earth', 'clear')).toBe(true);
    expect(isSoftFootprintTerrain('dirt_path', 'clear')).toBe(false);
    expect(isSoftFootprintTerrain('dirt_path', 'rain')).toBe(true);
    expect(isSoftFootprintTerrain('capital_cobble', 'rain')).toBe(false);

    expect(resolveActorDecalKind({ id: 'boss_pelnomocnik_rdzenia', name: 'Pełnomocnik Rdzenia' })).toBe('glass_crack');
    expect(resolveActorDecalKind({ id: 'boss_straznik_czarnego_szkla', name: 'Strażnik Czarnego Szkła' })).toBe('glass_crack');
    expect(resolveActorDecalKind({ id: 'enemy_dcs_sluga_1', name: 'Sługa Wiru' })).toBe('glass_crack');
    expect(resolveActorDecalKind({ id: 'enemy_upior', name: 'Upiór' })).toBe('ash');
    expect(resolveActorDecalKind({ id: 'enemy_utopiec', name: 'Utopiec' })).toBe('ichor');
    expect(resolveActorDecalKind({ id: 'enemy_bandyta', name: 'Bandyta' })).toBe('blood');
  });

  it('emits a scorch ground decal callback when detonating an oil barrel in combat', () => {
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createPrzystanJarnowoScene());
    engine.loadCustomScene('przystan_jarnowo');
    engine.combatState.active = true;
    engine.combatState.activeTurnActorId = engine.player.id;
    engine.player.combat = {
      hp: 60,
      maxHp: 60,
      ap: 8,
      maxAp: 8,
      proficiencies: engine.player.combat?.proficiencies ?? ({} as never),
      isHostile: false,
      isAlive: true,
      xpReward: 0,
      lootTable: [],
      difficulty: 'normal',
      aggroRadius: 5,
      dazedHeadTurns: 0,
      crippledLegsTurns: 0,
      defending: false
    };
    const barrel = {
      id: 'oil_barrel_test_scorch',
      name: 'Beczka ze smołą (Łatwopalna)',
      kind: 'dungeon_barrel' as const,
      variant: 1,
      x: engine.player.tileX + 1,
      y: engine.player.tileY,
      z: 0,
      sizeX: 1,
      sizeY: 1,
      heightZ: 1,
      blocksMovement: true,
      blocksSight: false,
      interactive: false
    };
    engine.map.props.push(barrel);
    const decalSpy = vi.fn();
    engine.onGroundDecal = decalSpy;

    const res = engine.detonateOilBarrel(barrel.id, () => 0.5);
    expect(res.ok).toBe(true);
    expect(decalSpy).toHaveBeenCalledWith(barrel.x + 0.5, barrel.y + 0.5, 0, 'scorch', 1.45);
  });
});
