import { describe, expect, it } from 'vitest';
import { mapIsoDirection8ToBlenderDir } from '@ulf/assets/customActorSpriteRegistry';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { resolveBlender3DActorSpec } from '../src/game/assets/blender3dActors';
import {
  createModelShowcase3DScene,
  createShowcaseChoreographyState,
  MODEL_SHOWCASE_SCENE_ID,
  SHOWCASE_DUEL_WOLF_A_ID,
  SHOWCASE_DUEL_WOLF_B_ID,
  stepModelShowcaseChoreography
} from '../src/game/maps/modelShowcaseMap';

describe('Model Showcase 3D test map (Blender Wolf QA)', () => {
  it('builds a full living Wolf animation showcase (duel, 4 patrols, 2 idle, corpse, sparring)', () => {
    const scene = createModelShowcase3DScene();
    const actors = scene.actors ?? [];

    expect(scene.id).toBe(MODEL_SHOWCASE_SCENE_ID);
    expect(scene.fogOfWarEnabled).toBe(false);
    expect(scene.ambientLightIntensity).toBeGreaterThanOrEqual(0.85);
    expect(scene.map.tiles[scene.spawnY][scene.spawnX].walkable).toBe(true);
    expect(actors.length).toBe(10);

    // 4 patrolling wolves covering outer loop, diagonal 8-dir, terrace Z=1, and grass
    const patrolIds = [
      'showcase_wilk_patrol_outer',
      'showcase_wilk_patrol_diag',
      'showcase_wilk_patrol_terrace',
      'showcase_wilk_patrol_grass'
    ];
    for (const id of patrolIds) {
      const wolf = actors.find((a) => a.id === id);
      expect(wolf).toBeDefined();
      expect((wolf?.patrolPoints?.length ?? 0)).toBeGreaterThanOrEqual(2);
      for (const pt of wolf?.patrolPoints ?? []) {
        expect(scene.map.tiles[pt.y][pt.x].walkable).toBe(true);
      }
    }

    // Elevated terrace wolf at z = 1
    const terraceWolf = actors.find((a) => a.id === 'showcase_wilk_patrol_terrace');
    expect(terraceWolf?.z).toBe(1);

    // 2 idle wolves (front & back)
    expect(actors.find((a) => a.id === 'showcase_wilk_idle_front')).toBeDefined();
    expect(actors.find((a) => a.id === 'showcase_wilk_idle_back')).toBeDefined();

    // 1 fallen corpse wolf
    const corpseWolf = actors.find((a) => a.id === 'showcase_wilk_corpse');
    expect(corpseWolf?.isFallenCorpse).toBe(true);

    // 1 isolated hostile sparring wolf in south pen
    const sparringWolf = actors.find((a) => a.id === 'showcase_wilk_sparing');
    expect(sparringWolf?.combat?.isHostile).toBe(true);
    expect(Math.hypot(sparringWolf!.tileX - scene.spawnX, sparringWolf!.tileY - scene.spawnY)).toBeGreaterThan(5);
  });

  it('animates the two dueling wolves trading attack lunges and hit recoils live', () => {
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createModelShowcase3DScene());
    expect(engine.loadCustomScene(MODEL_SHOWCASE_SCENE_ID)).toBe(true);
    expect(engine.npcs.length).toBe(10);

    const state = createShowcaseChoreographyState();
    const wolfA = engine.npcs.find((n) => n.id === SHOWCASE_DUEL_WOLF_A_ID)!;
    const wolfB = engine.npcs.find((n) => n.id === SHOWCASE_DUEL_WOLF_B_ID)!;

    // First exchange: Wolf A starts Attack_Bite_Pounce; impact + Hit_Recoil fire 0.33s later (frame 8)
    let hitCount = 0;
    stepModelShowcaseChoreography(engine.npcs, 1.0, state, () => hitCount++);
    expect(wolfA.attackAnimTimer).toBeGreaterThan(0);
    expect(wolfA.attackTargetX).toBe(wolfB.x);
    expect(hitCount).toBe(0);

    stepModelShowcaseChoreography(engine.npcs, 0.35, state, () => hitCount++);
    expect(hitCount).toBe(1);
    expect(wolfB.hitRecoilTimer).toBeGreaterThan(0);
    expect(wolfB.hitFromX).toBe(wolfA.x);

    // Second exchange: Wolf B counter-attacks Wolf A
    stepModelShowcaseChoreography(engine.npcs, 1.45, state, () => hitCount++);
    expect(wolfB.attackAnimTimer).toBeGreaterThan(0);
    expect(wolfB.attackTargetX).toBe(wolfA.x);

    stepModelShowcaseChoreography(engine.npcs, 0.35, state, () => hitCount++);
    expect(hitCount).toBe(2);
    expect(wolfA.hitRecoilTimer).toBeGreaterThan(0);
    expect(wolfA.hitFromX).toBe(wolfB.x);
  });

  it('loads all 6 Blender 3D Wolf sprite-sheet clips with true normal maps and 8 directions', () => {
    const spec = resolveBlender3DActorSpec('wolf_ostrze');
    expect(spec).not.toBeNull();
    expect(spec!.frameScale).toBeCloseTo(0.7083, 3);
    expect(spec!.anchorX).toBe(0.5);
    expect(spec!.anchorY).toBeCloseTo(0.75, 3);
    expect(spec!.anchorYByDir).toHaveLength(8);
    expect(spec!.walkTilesPerCycle).toBeCloseTo(0.68, 2);
    expect(spec!.runTilesPerCycle).toBeCloseTo(1.82, 2);

    const requiredRoles = ['idle', 'walk', 'run', 'attack', 'hit', 'death'] as const;
    for (const role of requiredRoles) {
      const clip = spec!.clips[role];
      expect(clip, `missing clip ${role}`).toBeDefined();
      expect(clip!.albedoUrl).toBeTruthy();
      expect(clip!.normalUrl).toBeTruthy();
      expect(clip!.directions).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
      expect(clip!.fps).toBe(24);
    }

    // Verify isometric Direction8 -> Blender 8-direction turntable mapping
    expect(mapIsoDirection8ToBlenderDir(1)).toBe(0); // NE (screen right) -> Blender dir 0 (right)
    expect(mapIsoDirection8ToBlenderDir(2)).toBe(1); // E (down-right) -> Blender dir 1 (SE)
    expect(mapIsoDirection8ToBlenderDir(3)).toBe(2); // SE (down) -> Blender dir 2 (S)
    expect(mapIsoDirection8ToBlenderDir(5)).toBe(4); // SW (left) -> Blender dir 4 (W)
    expect(mapIsoDirection8ToBlenderDir(7)).toBe(6); // NW (up) -> Blender dir 6 (N)
    expect(mapIsoDirection8ToBlenderDir(0)).toBe(7); // N (up-right) -> Blender dir 7 (NE)
  });
});
