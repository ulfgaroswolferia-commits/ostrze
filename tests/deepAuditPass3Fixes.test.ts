import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { resolveEnemyOriginId } from '../src/game/rules/combatEnemyMeta';
import { executeDialogueActions } from '../src/game/rules/dialogueEngine';
import { createRng } from '../src/game/rules/dice';
import { getStats } from '../src/game/rules/stats';
import { Chapter4aDirector } from '../src/game/scenes/Chapter4aDirector';
import { createPobojowiskoSwitScene, createTraktZasadzkaScene } from '../src/game/maps/prologueMaps';
import { createLesniczowkaScene, createRuinyStraznicyScene } from '../src/game/maps/chapter1Maps';
import { findPathAStar3D } from '../engine/src/core/pathfinding';

const BASE_ATTRS = { sila: 6, zrecznosc: 6, krzepa: 6, bystrosc: 6, rozum: 6, oglada: 6, fart: 5 };
const BASE_TAGGED = ['sieczna', 'skradanie', 'medycyna'] as const;

describe('Deep Audit Pass 3 — Quests, Bosses, Item Passives/Resists, Save/Load & Map Reachability', () => {
  it('executes quests.json onStart on startQuest and auto-completes errands with onComplete rewards', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 42);
    createCharacter(state, { name: 'Tester', classId: 'miecz', attributes: BASE_ATTRS, tagged: [...BASE_TAGGED] }, ORIGIN_DATA);
    const moneyBefore = state.character!.money;
    const xpBefore = state.character!.xp;

    executeDialogueActions([{ startQuest: 'kobialka_dla_zielarki' }], state, ORIGIN_DATA);
    expect(state.quests.kobialka_dla_zielarki).toBe('active');
    expect(state.inventory.items.some((i) => i.id === 'kobialka_ziol' && i.qty === 1)).toBe(true);
    expect(state.world.knownPlaces).toContain('bagna_szarej_wody');

    // Deliver item via dialogue action (takeItem + setFlag) -> should auto-complete and grant onComplete
    executeDialogueActions(
      [{ takeItem: 'kobialka_ziol' } as any, { setFlag: 'kobialka_oddana' }],
      state,
      ORIGIN_DATA
    );
    expect(state.quests.kobialka_dla_zielarki).toBe('completed');
    expect(state.character!.money).toBe(moneyBefore + 10);
    expect(state.character!.xp).toBe(xpBefore + 35);
    expect(state.inventory.items.find((i) => i.id === 'odtrutka')?.qty).toBeGreaterThanOrEqual(2);
  });

  it('resolves all 4 Act III–VI endgame bosses to valid origin/data/enemies.json definitions', () => {
    const bosses: Array<[string, string, string]> = [
      ['boss_pelnomocnik_rdzenia', 'Pełnomocnik Rdzenia', 'pelnomocnik'],
      ['boss_niespiacy_straznik', 'Nieśpiący', 'niespiacy'],
      ['boss_straznik_czarnego_szkla', 'Strażnik Czarnego Szkła', 'straznik_wiru'],
      ['boss_istota_wir', 'Istota zza Gwiazd', 'istota_szklanna']
    ];
    for (const [id, name, expectedOriginId] of bosses) {
      const resolved = resolveEnemyOriginId(id, name);
      expect(resolved).toBe(expectedOriginId);
      expect(ORIGIN_DATA.enemies.find((e) => e.id === resolved)).toBeDefined();
    }
  });

  it('aggregates resist_krwawienie, resist_zamroczenie, and artifact passive modifiers in getStats()', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 99);
    createCharacter(state, { name: 'Adept', classId: 'miecz', attributes: BASE_ATTRS, tagged: [...BASE_TAGGED] }, ORIGIN_DATA);
    const baseStats = getStats(state, ORIGIN_DATA);

    state.inventory.equipped.talizman = 'oberog_krwawienia';
    const withBleedCharm = getStats(state, ORIGIN_DATA);
    expect(withBleedCharm.derived.resistKrwawienie).toBeGreaterThanOrEqual(25);

    state.inventory.equipped.talizman = 'zawieszka_stroza';
    const withDazeCharm = getStats(state, ORIGIN_DATA);
    expect(withDazeCharm.derived.resistZamroczenie).toBeGreaterThanOrEqual(20);

    state.inventory.equipped.bron = 'ostrze_gwiazd_bogdana';
    const withArtifact = getStats(state, ORIGIN_DATA);
    expect(withArtifact.derived.meleeHitChance).toBeGreaterThan(baseStats.derived.meleeHitChance);
  });

  it('preserves Act IVa powder smoke tactical cover across save/reload while clearing it on travel', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 77);
    createCharacter(state, { name: 'Frontowiec', classId: 'miecz', attributes: BASE_ATTRS, tagged: [...BASE_TAGGED] }, ORIGIN_DATA);
    const engine = new OstrzeEngineState();
    const dir = new Chapter4aDirector({ engine, state, rng: createRng(77), data: ORIGIN_DATA });
    dir.enterLocation('przeprawa_szarej', true);
    dir.triggerPowderSmokeCover('psza_oil');
    expect(state.flags.ch4a_powder_smoke_ready).toBe(true);

    // Reloading same scene preserves the smoke buff
    dir.resetRuntimeState();
    dir.restoreFromSave('przeprawa_szarej');
    expect(state.flags.ch4a_powder_smoke_ready).toBe(true);

    // Traveling to another scene clears the smoke buff
    dir.enterLocation('oboz_wronia', false);
    expect(state.flags.ch4a_powder_smoke_ready).toBeUndefined();
  });

  it('ensures worldDressing BFS leaves zero A*-unreachable interactive forageables on classic maps', () => {
    const scenes = [
      createTraktZasadzkaScene(),
      createPobojowiskoSwitScene(),
      createLesniczowkaScene(),
      createRuinyStraznicyScene()
    ];
    for (const scene of scenes) {
      const map = scene.map;
      const sx = scene.spawnX ?? 1;
      const sy = scene.spawnY ?? 1;
      const blocked = new Set<string>();
      for (const p of map.props) {
        if (!p.blocksMovement) continue;
        for (let px = p.x; px < p.x + (p.sizeX ?? 1); px++) {
          for (let py = p.y; py < p.y + (p.sizeY ?? 1); py++) {
            blocked.add(`${px},${py}`);
          }
        }
      }
      const nav = {
        width: map.width,
        height: map.height,
        isWalkable: (x: number, y: number) =>
          x >= 0 && y >= 0 && x < map.width && y < map.height &&
          Boolean(map.tiles[y]?.[x]?.walkable) && !blocked.has(`${x},${y}`),
        getElevation: (x: number, y: number) => map.tiles[y]?.[x]?.z ?? 0
      };
      const forageables = map.props.filter(
        (p) => p.interactive && (p.id.startsWith('bg_bush_') || p.id.startsWith('bg_flora_'))
      );
      for (const prop of forageables) {
        let reachable = false;
        for (let dx = -1; dx <= 1 && !reachable; dx++) {
          for (let dy = -1; dy <= 1 && !reachable; dy++) {
            const tx = prop.x + dx;
            const ty = prop.y + dy;
            if (!nav.isWalkable(tx, ty)) continue;
            const path = findPathAStar3D(nav, { x: sx, y: sy }, { x: tx, y: ty });
            if (path.length > 0 || (tx === sx && ty === sy)) {
              reachable = true;
            }
          }
        }
        expect(reachable, `${scene.id}: ${prop.id} at (${prop.x},${prop.y}) must be A*-reachable`).toBe(true);
      }
    }
  });
});
