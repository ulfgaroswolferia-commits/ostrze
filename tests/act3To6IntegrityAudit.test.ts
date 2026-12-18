import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import type { CustomSceneConfig } from '../src/engine-bridge/OstrzeEngineState';
import { REQUIRED_PAINTERLY_ACTORS } from '../src/game/assets/painterlyActors';
import { PAINTERLY_PROP_SPECS } from '../src/game/assets/painterlyProps';
import { CHAPTER3_DIALOGUES } from '../src/game/data/chapter3Data';
import { CHAPTER4A_DIALOGUES } from '../src/game/data/chapter4aData';
import { CHAPTER4BC_DIALOGUES } from '../src/game/data/chapter4bcData';
import { CHAPTER5_DIALOGUES } from '../src/game/data/chapter5Data';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { SECRET_CACHES } from '../src/game/data/secretCachesAndRelics';
import { WORLD_LORE_TRACES } from '../src/game/data/worldLoreTraces';
import * as ch3Maps from '../src/game/maps/chapter3Maps';
import * as ch4aMaps from '../src/game/maps/chapter4aMaps';
import * as ch4bcMaps from '../src/game/maps/chapter4bcMaps';
import * as ch5Maps from '../src/game/maps/chapter5Maps';
import * as ch6Maps from '../src/game/maps/chapter6Maps';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { OSTRZE_LOCATIONS } from '../src/game/rules/travel';
import { Chapter3Director } from '../src/game/scenes/Chapter3Director';
import { Chapter4aDirector } from '../src/game/scenes/Chapter4aDirector';
import { Chapter4bDirector } from '../src/game/scenes/Chapter4bDirector';
import { Chapter4cDirector } from '../src/game/scenes/Chapter4cDirector';
import { Chapter5Director } from '../src/game/scenes/Chapter5Director';
import { Chapter6Director } from '../src/game/scenes/Chapter6Director';

function collectAllAct3To6Scenes(): Array<{ act: string; scene: CustomSceneConfig }> {
  const entries: Array<{ act: string; scene: CustomSceneConfig }> = [];
  const pushAll = (act: string, mod: Record<string, unknown>) => {
    for (const [name, fn] of Object.entries(mod)) {
      if (name.startsWith('create') && name.endsWith('Scene') && typeof fn === 'function') {
        entries.push({ act, scene: (fn as () => CustomSceneConfig)() });
      }
    }
  };
  pushAll('Akt III', ch3Maps);
  pushAll('Akt IVa', ch4aMaps);
  pushAll('Akt IVb-c', ch4bcMaps);
  pushAll('Akt V', ch5Maps);
  pushAll('Akt VI', ch6Maps);
  return entries;
}

function buildReachableSet(scene: CustomSceneConfig): Set<string> {
  const { width, height, tiles, props } = scene.map;
  const blocked = new Set<string>();
  for (const p of props) {
    if (!p.blocksMovement) continue;
    for (let dx = 0; dx < (p.sizeX || 1); dx++) {
      for (let dy = 0; dy < (p.sizeY || 1); dy++) {
        blocked.add(`${p.x + dx},${p.y + dy}`);
      }
    }
  }
  const visited = new Set<string>();
  const startKey = `${scene.spawnX},${scene.spawnY}`;
  const queue: Array<[number, number]> = [[scene.spawnX, scene.spawnY]];
  visited.add(startKey);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1]
  ];
  while (queue.length > 0) {
    const [cx, cy] = queue.shift()!;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      const tile = tiles[ny]?.[nx];
      if (!tile || !tile.walkable) continue;
      if (blocked.has(key)) continue;
      visited.add(key);
      queue.push([nx, ny]);
    }
  }
  return visited;
}

function isNearReachable(
  reachable: Set<string>,
  x: number,
  y: number,
  sizeX = 1,
  sizeY = 1
): boolean {
  for (let px = x - 1; px <= x + sizeX; px++) {
    for (let py = y - 1; py <= y + sizeY; py++) {
      if (reachable.has(`${px},${py}`)) return true;
    }
  }
  return false;
}

describe('Act III–VI Full Playability & Wiring Integrity Audit', () => {
  const allScenes = collectAllAct3To6Scenes();

  it('has walkable unblocked spawn points and BFS-reachable NPCs & interactive props on all 46 Act III–VI maps', () => {
    expect(allScenes.length).toBe(46);
    const issues: string[] = [];

    for (const { act, scene } of allScenes) {
      const { width, height, tiles, props } = scene.map;
      const spawnTile = tiles[scene.spawnY]?.[scene.spawnX];
      if (!spawnTile || !spawnTile.walkable) {
        issues.push(`[${act}/${scene.id}] spawn (${scene.spawnX},${scene.spawnY}) is not walkable`);
        continue;
      }
      const spawnBlocked = props.some(
        (p) =>
          p.blocksMovement &&
          scene.spawnX >= p.x &&
          scene.spawnX < p.x + (p.sizeX || 1) &&
          scene.spawnY >= p.y &&
          scene.spawnY < p.y + (p.sizeY || 1)
      );
      if (spawnBlocked) {
        issues.push(`[${act}/${scene.id}] spawn (${scene.spawnX},${scene.spawnY}) is blocked by a prop`);
      }

      const reachable = buildReachableSet(scene);

      for (const npc of scene.actors ?? []) {
        const tx = Math.floor(npc.tileX ?? npc.x);
        const ty = Math.floor(npc.tileY ?? npc.y);
        if (tx < 0 || ty < 0 || tx >= width || ty >= height) {
          issues.push(`[${act}/${scene.id}] NPC ${npc.id} out of bounds (${tx},${ty})`);
        } else if (!isNearReachable(reachable, tx, ty, 1, 1)) {
          issues.push(`[${act}/${scene.id}] NPC ${npc.id} at (${tx},${ty}) is NOT reachable from spawn`);
        }
      }

      for (const prop of props) {
        if (!prop.interactive) continue;
        if (!isNearReachable(reachable, prop.x, prop.y, prop.sizeX || 1, prop.sizeY || 1)) {
          issues.push(
            `[${act}/${scene.id}] interactive prop ${prop.id} (${prop.name}) at (${prop.x},${prop.y}) is NOT reachable from spawn`
          );
        }
      }
    }

    expect(issues, `Walkability/reachability issues:\n${issues.join('\n')}`).toEqual([]);
  });

  it('handles every interactive prop and non-hostile NPC in Act III–VI directors (zero dead clicks)', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
    createCharacter(
      state,
      {
        name: 'Tester',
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
    state.character!.level = 8;
    state.character!.money = 500;
    const rng = createRng(2026);
    const stubUi = new Proxy({}, { get: () => () => {} }) as unknown as never;

    const engine = new OstrzeEngineState();
    const ch4c = new Chapter4cDirector({ state, data: ORIGIN_DATA, engine, rng, ui: stubUi });
    const directors: Record<string, { enterLocation: (id: string, skip?: boolean) => void }> = {
      'Akt III': new Chapter3Director({ state, data: ORIGIN_DATA, engine, rng, ui: stubUi }),
      'Akt IVa': new Chapter4aDirector({ state, data: ORIGIN_DATA, engine, rng, ui: stubUi }),
      'Akt IVb': new Chapter4bDirector({ state, data: ORIGIN_DATA, engine, rng, ui: stubUi }),
      'Akt IVc': { enterLocation: () => ch4c.enterLoch(false) },
      'Akt V': new Chapter5Director({ state, data: ORIGIN_DATA, engine, rng, ui: stubUi }),
      'Akt VI': new Chapter6Director({ state, data: ORIGIN_DATA, engine, rng, ui: stubUi })
    };

    const GLOBAL_FALLBACK_KINDS = new Set([
      'campfire',
      'slavic_shrine',
      'berry_bush',
      'wildflower_patch'
    ]);
    const secretCachePropIds = new Set(Object.values(SECRET_CACHES).map((c) => c.propId));
    const loreTracePropIds = new Set(WORLD_LORE_TRACES.map((t) => t.propId));

    const deadProps: string[] = [];
    const deadNpcs: string[] = [];

    for (const { act, scene } of allScenes) {
      const dirKey =
        act === 'Akt IVb-c' ? (scene.id === 'loch_pod_palacem' ? 'Akt IVc' : 'Akt IVb') : act;
      const dir = directors[dirKey];
      dir.enterLocation(scene.id, true);

      for (const prop of engine.map.props) {
        if (!prop.interactive) continue;
        if (GLOBAL_FALLBACK_KINDS.has(prop.kind)) continue;
        if (secretCachePropIds.has(prop.id)) continue;
        if (loreTracePropIds.has(prop.id)) continue;
        const prevLoc = state.world.location;
        const handled = engine.onPropInteract?.(prop.id) ?? false;
        if (!handled) {
          deadProps.push(`[${dirKey}/${scene.id}] prop "${prop.id}" (${prop.name}) returned false`);
        }
        if (state.world.location !== prevLoc) {
          dir.enterLocation(scene.id, true);
        }
      }

      for (const npc of engine.npcs) {
        if (npc.combat?.isHostile && !npc.dialogueId) continue;
        const handled = engine.onNpcInteract?.(npc.id) ?? false;
        if (!handled) {
          deadNpcs.push(
            `[${dirKey}/${scene.id}] NPC "${npc.id}" (${npc.recipe.name}, dialogueId=${npc.dialogueId ?? 'none'}) returned false`
          );
        }
      }
    }

    expect(deadProps, `Unhandled interactive props:\n${deadProps.join('\n')}`).toEqual([]);
    expect(deadNpcs, `Unhandled NPCs:\n${deadNpcs.join('\n')}`).toEqual([]);
  });

  it('matches every Act III–VI actor to a 3D AA model and verifies all Act III–IVa prop sprite IDs exist', () => {
    const unmatchedActors: string[] = [];
    const allPropIds = new Set<string>();

    for (const { act, scene } of allScenes) {
      for (const prop of scene.map.props) {
        allPropIds.add(prop.id);
      }
      for (const actor of scene.actors ?? []) {
        const match = REQUIRED_PAINTERLY_ACTORS.find((spec) =>
          spec.matcher?.({ id: actor.id, name: actor.recipe.name })
        );
        if (!match) {
          unmatchedActors.push(`[${act}/${scene.id}] ${actor.id} (${actor.recipe.name})`);
        }
      }
    }

    expect(unmatchedActors, `Unmatched Act III–VI actors:\n${unmatchedActors.join('\n')}`).toEqual([]);

    // Verify Act III & IVa custom prop sprite specs match real prop IDs
    const act3And4aPrefixes = [
      'obs_',
      'rl_',
      'wrak_',
      'rs_',
      'kg_',
      'men_',
      'ps_',
      'zap_',
      'szo_',
      'so_',
      'ka_',
      'wr_',
      'ocp_',
      'psza_',
      'ojp_',
      'jd_',
      'osap_',
      'pb_',
      'ww_',
      'sk_',
      'rf_'
    ];
    const orphanSpecs: string[] = [];
    for (const spec of PAINTERLY_PROP_SPECS) {
      const target = spec.id ?? spec.idPrefix;
      if (!target) continue;
      if (!act3And4aPrefixes.some((p) => target.startsWith(p))) continue;
      const found = spec.id
        ? allPropIds.has(spec.id)
        : [...allPropIds].some((pid) => pid.startsWith(spec.idPrefix!));
      if (!found) {
        orphanSpecs.push(spec.id ? `id='${spec.id}'` : `idPrefix='${spec.idPrefix}'`);
      }
    }

    expect(orphanSpecs, `Orphan Act III–IVa painterly prop specs:\n${orphanSpecs.join('\n')}`).toEqual([]);
  });

  it('verifies every Act III–VI scene has a matching travel metadata entry in OSTRZE_LOCATIONS and dialogue coverage', () => {
    const locationIds = new Set(OSTRZE_LOCATIONS.map((l) => l.id));
    const missingMeta: string[] = [];
    for (const { act, scene } of allScenes) {
      if (!locationIds.has(scene.id)) {
        missingMeta.push(`${act}: ${scene.id}`);
      }
    }
    expect(missingMeta, `Scenes without OSTRZE_LOCATIONS metadata:\n${missingMeta.join('\n')}`).toEqual([]);

    // Verify all chapter dialogue maps are non-empty
    expect(Object.keys(CHAPTER3_DIALOGUES).length).toBeGreaterThan(5);
    expect(Object.keys(CHAPTER4A_DIALOGUES).length).toBeGreaterThan(5);
    expect(Object.keys(CHAPTER4BC_DIALOGUES).length).toBeGreaterThan(5);
    expect(Object.keys(CHAPTER5_DIALOGUES).length).toBeGreaterThan(5);
  });
});
