import { describe, expect, it, vi } from 'vitest';
import {
  disposeDualPbrTexturePair,
  LruTextureCache
} from '../engine/src/renderer/textureCacheManager';
import { RenderNodePool } from '../engine/src/renderer/renderNodePool';
import {
  isBehindInIsoSpace,
  sortEntitiesTopological,
  type DepthBox3D
} from '../engine/src/core/depthSorter';
import { clearProceduralPropCache } from '../engine/src/assets/proceduralForge';
import { clearGlionoxCaches } from '../engine/src/assets/glionoxAtlas';

describe('Pass 13 Engine Renderer Optimization & VRAM Cache Architecture', () => {
  it('LruTextureCache enforces LRU cap, refreshes recency on get, and supports off-map & predicate eviction', () => {
    const disposed: string[] = [];
    const cache = new LruTextureCache<string, { tag: string; aliased: boolean }>(3, (val) => {
      disposed.push(val.tag);
    });

    cache.set('a', { tag: 'a', aliased: true });
    cache.set('b', { tag: 'b', aliased: false });
    cache.set('c', { tag: 'c', aliased: true });

    // Touch 'a' so 'b' becomes the oldest LRU entry
    expect(cache.get('a')?.tag).toBe('a');
    cache.set('d', { tag: 'd', aliased: false });
    expect(cache.size).toBe(3);
    expect(cache.has('b')).toBe(false);
    expect(disposed).toEqual(['b']);

    // Predicate eviction (mirrors normal_map aliased invalidation)
    const evictedAliased = cache.evictMatching((v) => v.aliased);
    expect(evictedAliased).toBe(2); // 'a' and 'c'
    expect(cache.has('d')).toBe(true);
    expect(disposed).toEqual(['b', 'c', 'a']);

    // Off-map eviction keeps keys in keepSet
    cache.set('keep_1', { tag: 'keep_1', aliased: false });
    cache.set('old_2', { tag: 'old_2', aliased: false });
    const evictedOffMap = cache.evictOldestOutsideSet(new Set(['keep_1']), 1);
    expect(evictedOffMap).toBe(2);
    expect(cache.has('keep_1')).toBe(true);
    expect(cache.size).toBe(1);
  });

  it('disposeDualPbrTexturePair never double-destroys when normalMat aliases albedo', () => {
    const destroyAlbedo = vi.fn();
    const destroyNormal = vi.fn();
    const albedoTex = { destroy: destroyAlbedo } as never;
    const normalTex = { destroy: destroyNormal } as never;

    // Aliased pair (final_pbr fast path)
    disposeDualPbrTexturePair({ albedo: albedoTex, normalMat: albedoTex });
    expect(destroyAlbedo).toHaveBeenCalledTimes(1);

    // Distinct pair (normal_map debug mode)
    destroyAlbedo.mockClear();
    disposeDualPbrTexturePair({ albedo: albedoTex, normalMat: normalTex });
    expect(destroyAlbedo).toHaveBeenCalledTimes(1);
    expect(destroyNormal).toHaveBeenCalledTimes(1);
  });

  it('RenderNodePool reuses node instances across frames and clears entity refs on reset', () => {
    const pool = new RenderNodePool();
    const n1 = pool.acquire();
    const n2 = pool.acquire();
    n1.id = 'prop_1';
    n1.propRef = { id: 'prop_1' } as never;
    n2.id = 'actor_1';
    n2.actorRef = { id: 'actor_1' } as never;
    expect(pool.activeCount).toBe(2);
    expect(pool.capacity).toBe(2);

    pool.reset();
    expect(pool.activeCount).toBe(0);
    expect(n1.propRef).toBeNull();
    expect(n2.actorRef).toBeNull();

    // Re-acquiring returns the exact same object references (zero GC churn)
    const r1 = pool.acquire();
    const r2 = pool.acquire();
    expect(r1).toBe(n1);
    expect(r2).toBe(n2);
    expect(pool.capacity).toBe(2);
  });

  it('sortEntitiesTopological with broad-phase pruning preserves exact multi-tile iso z-order and reuses outResult', () => {
    const boxes: DepthBox3D[] = [
      // Foreground 2x2 building wall
      { id: 'wall_front', rxMin: 4, rxMax: 6, ryMin: 4, ryMax: 6, zMin: 0, zMax: 3 },
      // Actor standing directly behind the 2x2 wall
      { id: 'actor_behind', rxMin: 3.2, rxMax: 3.8, ryMin: 4.2, ryMax: 4.8, zMin: 0, zMax: 1.9 },
      // Actor standing directly in front of the 2x2 wall
      { id: 'actor_front', rxMin: 6.2, rxMax: 6.8, ryMin: 5.2, ryMax: 5.8, zMin: 0, zMax: 1.9 },
      // Distant far-left prop (outside corridor of wall_front)
      { id: 'far_left', rxMin: 0, rxMax: 1, ryMin: 15, ryMax: 16, zMin: 0, zMax: 2 },
      // Distant far-right prop (outside corridor of wall_front)
      { id: 'far_right', rxMin: 18, rxMax: 19, ryMin: 0, ryMax: 1, zMin: 0, zMax: 2 }
    ];

    const reusedOut: DepthBox3D[] = [];
    const sorted = sortEntitiesTopological(boxes, reusedOut);
    expect(sorted).toBe(reusedOut);
    expect(sorted.length).toBe(boxes.length);

    const idxBehind = sorted.findIndex((b) => b.id === 'actor_behind');
    const idxWall = sorted.findIndex((b) => b.id === 'wall_front');
    const idxFront = sorted.findIndex((b) => b.id === 'actor_front');
    expect(idxBehind).toBeLessThan(idxWall);
    expect(idxWall).toBeLessThan(idxFront);

    // Every pair within screen-X overlap must obey isBehindInIsoSpace
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const sxOverlap =
          sorted[i].rxMin - sorted[i].ryMax <= sorted[j].rxMax - sorted[j].ryMin + 2.5 &&
          sorted[j].rxMin - sorted[j].ryMax <= sorted[i].rxMax - sorted[i].ryMin + 2.5;
        if (sxOverlap) {
          expect(isBehindInIsoSpace(sorted[j], sorted[i])).toBe(false);
        }
      }
    }
  });

  it('exports procedural prop and Glionox CPU cache clear helpers safely', () => {
    expect(() => clearProceduralPropCache()).not.toThrow();
    expect(() => clearGlionoxCaches()).not.toThrow();
  });
});
