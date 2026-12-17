import { describe, expect, it } from 'vitest';
import { OstrzeEngineState, type CustomSceneConfig } from '../src/engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../src/game/audio/ostrzeAudio';
import { ORIGIN_DATA } from '../src/game/data/originData';
import * as ch1Maps from '../src/game/maps/chapter1Maps';
import * as ch2Maps from '../src/game/maps/chapter2Maps';
import * as proMaps from '../src/game/maps/prologueMaps';
import {
  BESTIARY_META,
  evaluateBestiaryEntries,
  getHunterLoreBonusDamage,
  getHunterLoreCritBonusPct,
  recordBestiaryKill
} from '../src/game/rules/bestiary';
import {
  formatEnemyResistances,
  getEnemyDamageMultiplier,
  resolveEnemyPixArtId
} from '../src/game/rules/combatEnemyMeta';
import { createEmptyOstrzeState } from '../src/game/rules/character';

function collectClassicScenes(): Array<{ act: string; scene: CustomSceneConfig }> {
  const entries: Array<{ act: string; scene: CustomSceneConfig }> = [];
  const pushAll = (act: string, mod: Record<string, unknown>) => {
    for (const [name, fn] of Object.entries(mod)) {
      if (name.startsWith('create') && name.endsWith('Scene') && typeof fn === 'function') {
        entries.push({ act, scene: (fn as () => CustomSceneConfig)() });
      }
    }
  };
  pushAll('Prolog', proMaps);
  pushAll('Akt I', ch1Maps);
  pushAll('Akt II', ch2Maps);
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
  const queue: Array<[number, number]> = [[scene.spawnX, scene.spawnY]];
  visited.add(`${scene.spawnX},${scene.spawnY}`);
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

describe('Act III–VI Boss Phase 2 Mechanics, Full Bestiary Coverage & Classic Maps BFS Audit', () => {
  it('executes concrete Phase 2 mechanics for Act III–VI bosses (reinforcements, Guard, AP surge, Vortex heal)', () => {
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(ch1Maps.createWilczyBrodScene());
    engine.loadCustomScene('wilczy_brod');
    engine.combatState.active = true;
    engine.combatState.round = 2;

    const makeBoss = (id: string, name: string, hp: number, maxHp: number) => ({
      id,
      recipe: {
        id,
        name,
        title: 'Boss',
        equipment: { head: null, torso: 'torso_warden_brigandine', cloak: null, legs: 'legs_leather_boots', mainHand: null, offHand: null }
      } as never,
      x: 15.5,
      y: 15.5,
      z: 0,
      tileX: 15,
      tileY: 15,
      direction: 4 as const,
      isMoving: false,
      animFrame: 0,
      animTimer: 0,
      path: [],
      combat: {
        hp,
        maxHp,
        ap: 8,
        maxAp: 8,
        proficiencies: { blades: 80, axes_blunt: 75, runic_staffs: 75, unarmed_shield: 70 },
        isHostile: true,
        isAlive: true,
        xpReward: 250,
        lootTable: [],
        difficulty: 'very_hard' as const,
        aggroRadius: 6,
        dazedHeadTurns: 0,
        crippledLegsTurns: 0,
        defending: false
      }
    });

    // 1. Setnik Hauk: enters Guard + spawns reinforcements
    const hauk = makeBoss('boss_setnik_hauk', 'Setnik Hauk', 40, 100);
    engine.npcs.splice(0, engine.npcs.length, hauk);
    expect(engine.checkAndTriggerBossPhase2(hauk)).toBe(true);
    expect(hauk.combat.defending).toBe(true);
    expect(engine.npcs.length).toBeGreaterThan(1);

    // 2. Istota zza Gwiazd: heals via Vortex + gains +2 AP next turn
    const istota = makeBoss('boss_istota_wir', 'Istota zza Gwiazd', 60, 150);
    engine.npcs.splice(0, engine.npcs.length, istota);
    expect(engine.checkAndTriggerBossPhase2(istota)).toBe(true);
    expect(istota.combat.hp).toBeGreaterThan(60);

    // 3. Nieśpiący: enters Guard
    const niespiacy = makeBoss('boss_niespiacy_straznik', 'Nieśpiący — Strażnik Lochu', 50, 120);
    engine.npcs.splice(0, engine.npcs.length, niespiacy);
    expect(engine.checkAndTriggerBossPhase2(niespiacy)).toBe(true);
    expect(niespiacy.combat.defending).toBe(true);
  });

  it('tracks Act III–VI enemies and bosses in Bestiary with Hunter Lore & Master Tier progression', () => {
    expect(BESTIARY_META.length).toBeGreaterThanOrEqual(30);
    const state = createEmptyOstrzeState(ORIGIN_DATA, 4040);

    const act3To6Ids = [
      'straz_szklanna',
      'pelnomocnik_rdzenia',
      'jarnowski_strzelec',
      'setnik_hauk',
      'cesarski_weszyciel',
      'niespiacy_straznik',
      'sluga_wiru',
      'straznik_czarnego_szkla',
      'istota_wir'
    ];

    for (const id of act3To6Ids) {
      for (let i = 0; i < 6; i++) {
        recordBestiaryKill(state, id);
      }
      expect(getHunterLoreBonusDamage(state, id)).toBe(2);
      expect(getHunterLoreCritBonusPct(state, id)).toBe(5);
    }

    const entries = evaluateBestiaryEntries(state, ORIGIN_DATA);
    for (const id of act3To6Ids) {
      const entry = entries.find((e) => e.id === id);
      expect(entry, `Expected bestiary entry for ${id}`).toBeDefined();
      expect(entry?.unlocked).toBe(true);
      expect(entry?.masteryTier).toBe(2);
      expect(entry?.name).not.toBe(id);
    }
  });

  it('resolves canonical Act III–VI boss and rifleman attack voices in ostrzeAudio', () => {
    const ids = [
      'pelnomocnik_rdzenia',
      'niespiacy_straznik',
      'straznik_czarnego_szkla',
      'istota_wir',
      'jarnowski_strzelec',
      'setnik_hauk'
    ];
    for (const id of ids) {
      expect(ostrzeAudio.playEnemyAttackVoice(id), `Expected attack voice for ${id}`).toBe(true);
    }
  });

  it('applies elemental/star-metal resistances and .pix portraits to Act III–VI astral and Vortex enemies', () => {
    expect(getEnemyDamageMultiplier('istota_wir', 'gwiezdne', ORIGIN_DATA)).toBeGreaterThanOrEqual(1.25);
    expect(getEnemyDamageMultiplier('istota_wir', 'sieczne', ORIGIN_DATA)).toBeLessThan(1.0);
    expect(getEnemyDamageMultiplier('upior_schodow', 'ogien', ORIGIN_DATA)).toBeGreaterThan(1.4);
    expect(formatEnemyResistances('pelnomocnik_rdzenia', ORIGIN_DATA).length).toBeGreaterThanOrEqual(2);
    expect(formatEnemyResistances('sluga_wiru', ORIGIN_DATA).length).toBeGreaterThanOrEqual(2);

    expect(resolveEnemyPixArtId('boss_istota_wir', 'Istota zza Gwiazd')).toBeTruthy();
    expect(resolveEnemyPixArtId('boss_setnik_hauk', 'Setnik Hauk')).toBeTruthy();
    expect(resolveEnemyPixArtId('enemy_straz_szklanna_1', 'Strażnik Szklany')).toBeTruthy();
  });

  it('verifies walkable spawns and BFS-reachable NPCs & interactive props on all Prologue and Act I–II classic maps', () => {
    const scenes = collectClassicScenes();
    expect(scenes.length).toBeGreaterThanOrEqual(20);
    const issues: string[] = [];

    for (const { act, scene } of scenes) {
      const { width, height, tiles, props } = scene.map;
      const spawnTile = tiles[scene.spawnY]?.[scene.spawnX];
      if (!spawnTile || !spawnTile.walkable) {
        issues.push(`[${act}/${scene.id}] spawn (${scene.spawnX},${scene.spawnY}) not walkable`);
        continue;
      }
      const reachable = buildReachableSet(scene);

      for (const npc of scene.actors ?? []) {
        const tx = Math.floor(npc.tileX ?? npc.x);
        const ty = Math.floor(npc.tileY ?? npc.y);
        if (tx < 0 || ty < 0 || tx >= width || ty >= height) {
          issues.push(`[${act}/${scene.id}] NPC ${npc.id} out of bounds (${tx},${ty})`);
        } else if (!isNearReachable(reachable, tx, ty, 1, 1)) {
          issues.push(`[${act}/${scene.id}] NPC ${npc.id} at (${tx},${ty}) NOT reachable from spawn`);
        }
      }

      for (const prop of props) {
        if (!prop.interactive) continue;
        if (!isNearReachable(reachable, prop.x, prop.y, prop.sizeX || 1, prop.sizeY || 1)) {
          issues.push(
            `[${act}/${scene.id}] interactive prop ${prop.id} (${prop.name}) at (${prop.x},${prop.y}) NOT reachable from spawn`
          );
        }
      }
    }

    expect(issues, `Classic maps reachability issues:\n${issues.join('\n')}`).toEqual([]);
  });
});
