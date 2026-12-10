import { describe, expect, it } from 'vitest';
import {
  clearCustomActorSprites,
  registerCustomActorSprite,
  selectMap3DPreloadClips,
  type SpriteSheet3DClipSpec
} from '@ulf/assets/customActorSpriteRegistry';
import { getPixArtMeta, hasPixArt, loadPixArtMeta, onPixArtLoaded } from '../src/game/assets/pixArt';

function makeClip(url: string): SpriteSheet3DClipSpec {
  return {
    albedoUrl: url,
    fps: 12,
    loop: true,
    frames: 8,
    frameW: 192,
    frameH: 192,
    columns: 4,
    rowsPerDirection: 2,
    directions: [0, 1, 2, 3, 4, 5, 6, 7]
  };
}

describe('Lazy .pix loading & Two-Stage 3D AA Preloading (VRAM safety)', () => {
  it('supports synchronous hasPixArt() lookup and on-demand loadPixArtMeta() caching', async () => {
    expect(hasPixArt('portret_skarimir')).toBe(true);
    expect(hasPixArt('nieistniejacy_art_xyz')).toBe(false);

    const notified: string[] = [];
    const unsub = onPixArtLoaded((id) => notified.push(id));
    const loaded = await loadPixArtMeta('portret_skarimir');
    unsub();
    expect(loaded).not.toBeNull();
    expect(loaded?.dataUri.startsWith('data:image/svg+xml;utf8,')).toBe(true);
    expect(getPixArtMeta('portret_skarimir')).toEqual(loaded);
    expect(notified).toContain('portret_skarimir');
  });

  it('splits 3D clips into Stage 1 (Idle+Walk) and Stage 2 (Combat) and enforces mobile 4-hostile VRAM cap', () => {
    clearCustomActorSprites();
    registerCustomActorSprite({
      id: 'hero',
      frontUrl: 'hero.webp',
      spriteSheet3D: {
        frameScale: 1,
        anchorX: 0.5,
        anchorY: 0.9,
        clips: {
          idle: makeClip('hero_idle.webp'),
          walk: makeClip('hero_walk.webp'),
          run: makeClip('hero_run.webp'),
          attack: makeClip('hero_attack.webp'),
          hit: makeClip('hero_hit.webp'),
          death: makeClip('hero_death.webp')
        }
      }
    });

    for (let i = 1; i <= 6; i += 1) {
      registerCustomActorSprite({
        id: `enemy_${i}`,
        frontUrl: `enemy_${i}.webp`,
        spriteSheet3D: {
          frameScale: 1,
          anchorX: 0.5,
          anchorY: 0.9,
          clips: {
            idle: makeClip(`enemy_${i}_idle.webp`),
            walk: makeClip(`enemy_${i}_walk.webp`),
            attack: makeClip(`enemy_${i}_attack.webp`),
            death: makeClip(`enemy_${i}_death.webp`)
          }
        }
      });
    }

    const player = { id: 'hero', isPlayer: true, tileX: 10, tileY: 10, isAlive: true };
    const npcs = [
      { id: 'enemy_1', tileX: 30, tileY: 30, isHostile: true, isAlive: true }, // dist 40 (far)
      { id: 'enemy_2', tileX: 11, tileY: 10, isHostile: true, isAlive: true }, // dist 1
      { id: 'enemy_3', tileX: 12, tileY: 11, isHostile: true, isAlive: true }, // dist 3
      { id: 'enemy_4', tileX: 10, tileY: 12, isHostile: true, isAlive: true }, // dist 2
      { id: 'enemy_5', tileX: 13, tileY: 12, isHostile: true, isAlive: true }, // dist 5
      { id: 'enemy_6', tileX: 25, tileY: 25, isHostile: true, isAlive: true }, // dist 30 (far)
      { id: 'enemy_dead', tileX: 10, tileY: 11, isHostile: true, isAlive: false }
    ];

    const mobilePlan = selectMap3DPreloadClips(player, npcs, { isMobilePerfProfile: true });
    const stage1Urls = mobilePlan.essential.map((e) => e.cacheKey);
    const stage2Urls = mobilePlan.combatWarmup.map((e) => e.cacheKey);

    // Stage 1 has idle + walk for player & living NPCs, never attack/death
    expect(stage1Urls).toContain('hero_idle.webp');
    expect(stage1Urls).toContain('hero_walk.webp');
    expect(stage1Urls).toContain('enemy_2_idle.webp');
    expect(stage1Urls.some((u) => u.includes('attack') || u.includes('death'))).toBe(false);

    // Stage 2 has hero combat clips + ONLY the 4 nearest hostiles (enemy_2, enemy_4, enemy_3, enemy_5)
    expect(stage2Urls).toContain('hero_attack.webp');
    expect(stage2Urls).toContain('hero_run.webp');
    expect(stage2Urls).toContain('enemy_2_attack.webp');
    expect(stage2Urls).toContain('enemy_4_attack.webp');
    expect(stage2Urls).toContain('enemy_3_attack.webp');
    expect(stage2Urls).toContain('enemy_5_attack.webp');
    // Far hostiles (enemy_1, enemy_6) are excluded on mobile VRAM cap
    expect(stage2Urls).not.toContain('enemy_1_attack.webp');
    expect(stage2Urls).not.toContain('enemy_6_attack.webp');

    // Zero overlap between Stage 1 and Stage 2
    const stage1Set = new Set(stage1Urls);
    expect(stage2Urls.every((u) => !stage1Set.has(u))).toBe(true);

    // Desktop allows all 6 hostiles
    const desktopPlan = selectMap3DPreloadClips(player, npcs, { isMobilePerfProfile: false });
    const desktopStage2 = desktopPlan.combatWarmup.map((e) => e.cacheKey);
    expect(desktopStage2).toContain('enemy_1_attack.webp');
    expect(desktopStage2).toContain('enemy_6_attack.webp');

    clearCustomActorSprites();
  });
});
