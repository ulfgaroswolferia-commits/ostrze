import { describe, expect, it, vi } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createWilczyBrodScene } from '../src/game/maps/chapter1Maps';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { useCombatBeltItem } from '../src/game/rules/combatConsumables';
import { createRng } from '../src/game/rules/dice';
import { Chapter6Director } from '../src/game/scenes/Chapter6Director';
import { runRoadTravelEncounter } from '../src/game/scenes/roadEncounterRunner';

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

describe('Deep Audit Pass 9 regressions', () => {
  it('clears pendingLootCorpseId on commandPlayerMoveTo and preserves pendingAttackTargetId in commandAttackEnemyFromExploration', () => {
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createWilczyBrodScene());
    engine.loadCustomScene('wilczy_brod');

    engine.player.pendingLootCorpseId = 'dead_wolf_1';
    engine.commandPlayerMoveTo(engine.player.tileX + 1, engine.player.tileY);
    expect(engine.player.pendingLootCorpseId).toBeNull();

    // Place a distant living hostile NPC and command attack from exploration
    const distantEnemy = {
      ...engine.npcs[0],
      id: 'enemy_distant_test',
      tileX: engine.player.tileX + 4,
      tileY: engine.player.tileY,
      x: engine.player.tileX + 4.5,
      y: engine.player.tileY + 0.5,
      combat: {
        hp: 20,
        maxHp: 20,
        ap: 6,
        maxAp: 6,
        isHostile: true,
        isAlive: true,
        defending: false,
        dazedHeadTurns: 0,
        crippledLegsTurns: 0,
        aggroRadius: 3
      }
    } as any;
    engine.npcs.push(distantEnemy);

    const started = engine.commandAttackEnemyFromExploration(distantEnemy.id);
    expect(started).toBe(true);
    expect(engine.player.pendingAttackTargetId).toBe(distantEnemy.id);
  });

  it('opportunity attack deals damage once (not 2x) when leaving melee without Guard', () => {
    const state = makeHeroState();
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createWilczyBrodScene());
    engine.loadCustomScene('wilczy_brod');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const enemy = {
      ...engine.npcs[0],
      id: 'enemy_opp_test',
      tileX: engine.player.tileX + 1,
      tileY: engine.player.tileY,
      x: engine.player.tileX + 1.5,
      y: engine.player.tileY + 0.5,
      combat: {
        hp: 30,
        maxHp: 30,
        ap: 6,
        maxAp: 6,
        proficiencies: engine.player.combat!.proficiencies,
        isHostile: true,
        isAlive: true,
        defending: false,
        dazedHeadTurns: 0,
        crippledLegsTurns: 0,
        aggroRadius: 3
      }
    } as any;
    engine.npcs.push(enemy);
    engine.startCombatWithEnemy(enemy.id);

    let reportedDamage = 0;
    engine.addCombatAttackListener((ev) => {
      if (ev.target.id === engine.player.id && ev.outcome.hit) {
        reportedDamage = ev.outcome.damageDealt;
      }
    });

    const hpBefore = engine.player.combat!.hp;
    engine.player.combat!.defending = false;
    // Move away > 1.55 tiles from enemy to trigger opportunity attack
    engine.commandPlayerMoveTo(engine.player.tileX - 2, engine.player.tileY);

    expect(hpBefore - engine.player.combat!.hp).toBe(reportedDamage);
  });

  it('prioritizes blocking/interactive props in rebuildPropGrid and blocks vision cone LoS behind sight-blocking props', () => {
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createWilczyBrodScene());
    engine.loadCustomScene('wilczy_brod');

    const tx = engine.player.tileX + 2;
    const ty = engine.player.tileY;
    engine.map.props.push(
      {
        id: 'deco_flower_first',
        kind: 'wildflower_patch',
        name: 'Kwiat',
        x: tx,
        y: ty,
        sizeX: 1,
        sizeY: 1,
        blocksMovement: false,
        blocksSight: false,
        interactive: false
      } as any,
      {
        id: 'wall_blocker_second',
        kind: 'wall_block',
        name: 'Mur',
        x: tx,
        y: ty,
        sizeX: 1,
        sizeY: 1,
        blocksMovement: true,
        blocksSight: true,
        interactive: false
      } as any
    );
    engine.rebuildPropGrid();

    expect(engine.getPropAtTile(tx, ty)?.id).toBe('wall_blocker_second');
    expect(engine.hasTileLineOfSight(engine.player.tileX, ty, tx + 2, ty)).toBe(false);
  });

  it('routes dungeon auto-aggro through onNpcInteract via onAutoAggroCombatStart', () => {
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createWilczyBrodScene());
    engine.loadCustomScene('wilczy_brod');

    const spy = vi.fn(() => true);
    engine.onNpcInteract = spy;
    expect(engine.onAutoAggroCombatStart?.('boss_istota_wir')).toBe(true);
    expect(spy).toHaveBeenCalledWith('boss_istota_wir');
  });

  it('weapon maneuver clears player Guard, respects animation lock, and retargets when primary dies', () => {
    const state = makeHeroState();
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createWilczyBrodScene());
    engine.loadCustomScene('wilczy_brod');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const enemyA = {
      ...engine.npcs[0],
      id: 'enemy_maneuver_a',
      tileX: engine.player.tileX + 1,
      tileY: engine.player.tileY,
      x: engine.player.tileX + 1.5,
      y: engine.player.tileY + 0.5,
      combat: {
        hp: 1,
        maxHp: 20,
        ap: 6,
        maxAp: 6,
        proficiencies: engine.player.combat!.proficiencies,
        isHostile: true,
        isAlive: true,
        defending: false,
        dazedHeadTurns: 0,
        crippledLegsTurns: 0,
        aggroRadius: 3
      }
    } as any;
    const enemyB = {
      ...enemyA,
      id: 'enemy_maneuver_b',
      tileX: engine.player.tileX + 3,
      x: engine.player.tileX + 3.5,
      combat: { ...enemyA.combat, hp: 25, maxHp: 25 }
    };
    engine.npcs.push(enemyA, enemyB);
    engine.startCombatWithEnemy(enemyA.id);
    engine.combatState.participantIds.push(enemyB.id);
    engine.combatState.selectedTargetId = enemyA.id;
    engine.player.combat!.defending = true;

    // Blocked during animation lock
    engine.combatAnimLockTimer = 0.5;
    expect(engine.getWeaponManeuverState(enemyA.id).canUse).toBe(false);

    // Executes cleanly once unlocked
    engine.combatAnimLockTimer = 0;
    const res = engine.performPlayerWeaponManeuver(enemyA.id, () => 0.5);
    expect(res.ok).toBe(true);
    expect(engine.player.combat!.defending).toBe(false);
    expect(engine.combatState.selectedTargetId).toBe(enemyB.id);
  });

  it('clears dazed/crippled turns on fleeCombat and guards endPlayerCombatTurn against re-entry', () => {
    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createWilczyBrodScene());
    engine.loadCustomScene('wilczy_brod');

    const enemy = {
      ...engine.npcs[0],
      id: 'enemy_flee_test',
      tileX: engine.player.tileX + 2,
      tileY: engine.player.tileY,
      x: engine.player.tileX + 2.5,
      y: engine.player.tileY + 0.5,
      combat: {
        hp: 25,
        maxHp: 25,
        ap: 6,
        maxAp: 6,
        proficiencies: engine.player.combat!.proficiencies,
        isHostile: true,
        isAlive: true,
        defending: false,
        dazedHeadTurns: 0,
        crippledLegsTurns: 0,
        aggroRadius: 3
      }
    } as any;
    engine.npcs.push(enemy);
    engine.startCombatWithEnemy(enemy.id);

    engine.player.combat!.dazedHeadTurns = 2;
    engine.player.combat!.crippledLegsTurns = 2;

    // Re-entry during sequential enemy turn is a no-op (does not tick player debuffs again)
    engine.isSequentialEnemyTurnActive = true;
    engine.endPlayerCombatTurn(true);
    expect(engine.player.combat!.dazedHeadTurns).toBe(2);

    engine.isSequentialEnemyTurnActive = false;
    engine.fleeCombat();
    expect(engine.player.combat!.dazedHeadTurns).toBe(0);
    expect(engine.player.combat!.crippledLegsTurns).toBe(0);
  });

  it('rejects out-of-range throwables in useCombatBeltItem without spending AP or consuming item', () => {
    const state = makeHeroState();
    state.inventory.items.push({ id: 'flasza_oleju', qty: 1 });
    state.inventory.quickBelt = ['flasza_oleju', null, null, null];

    const engine = new OstrzeEngineState();
    engine.registerCustomScene(createWilczyBrodScene());
    engine.loadCustomScene('wilczy_brod');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const farEnemy = {
      ...engine.npcs[0],
      id: 'enemy_far_throw',
      tileX: engine.player.tileX + 12,
      tileY: engine.player.tileY,
      x: engine.player.tileX + 12.5,
      y: engine.player.tileY + 0.5,
      combat: {
        hp: 25,
        maxHp: 25,
        ap: 6,
        maxAp: 6,
        proficiencies: engine.player.combat!.proficiencies,
        isHostile: true,
        isAlive: true,
        defending: false,
        dazedHeadTurns: 0,
        crippledLegsTurns: 0,
        aggroRadius: 3
      }
    } as any;
    engine.npcs.push(farEnemy);
    engine.startCombatWithEnemy(farEnemy.id);
    engine.combatState.selectedTargetId = farEnemy.id;

    const apBefore = engine.player.combat!.ap;
    const res = useCombatBeltItem({
      state,
      data: ORIGIN_DATA,
      rng: createRng(7),
      engine,
      slotIndex: 0
    });

    expect(res.used).toBe(false);
    expect(engine.player.combat!.ap).toBe(apBefore);
    expect(state.inventory.items.find((i) => i.id === 'flasza_oleju')?.qty).toBe(1);
  });

  it('skips onFlee narration after combat victory and supports type:flag in roadEncounterRunner', () => {
    const state = makeHeroState();
    const seenNarrations: string[] = [];
    const mockUi = {
      showNarrative: (opts: { title: string; text: string; onContinue: () => void }) => {
        seenNarrations.push(opts.text);
        opts.onContinue();
      }
    } as any;

    let arrived = false;
    runRoadTravelEncounter(
      {
        id: 'test_road_ev',
        kind: 'attack',
        weight: 10,
        scenes: [
          {
            id: 'fight_step',
            type: 'combat',
            onFlee: 'flee_narration',
            enemies: [{ id: 'bandyta', count: 1 }]
          },
          { id: 'win_flag', type: 'flag', set: 'road_test_won' } as any,
          { id: 'flee_narration', type: 'narration', text: 'UCIEKLES_Z_WALKI' },
          { id: 'win_narration', type: 'narration', text: 'WYGRALES_WALKE' }
        ]
      },
      'gluszec',
      {
        engine: new OstrzeEngineState(),
        state,
        data: ORIGIN_DATA,
        ui: mockUi,
        onSyncHero: () => undefined,
        onArrive: () => {
          arrived = true;
        },
        onStartCombat: (launch) => {
          launch.onContinueSteps?.();
        }
      }
    );

    expect(state.flags.road_test_won).toBe(true);
    expect(seenNarrations).toContain('WYGRALES_WALKE');
    expect(seenNarrations).not.toContain('UCIEKLES_Z_WALKI');
    expect(arrived).toBe(true);
  });

  it('prevents repeated wola:+1 farming in Act VI final confrontation dialogue', () => {
    const state = makeHeroState();
    const engine = new OstrzeEngineState();
    const ch6 = new Chapter6Director({ engine, state, data: ORIGIN_DATA, rng: createRng(9), ui: null });
    state.flags.akt6_konfrontacja_wola_przyznana = true;
    // Re-registering dialogue with flag set should omit addVar: { wola: 1 }
    (ch6 as any).registerChapter6Dialogues();
    const dlg = ORIGIN_DATA.prologueDialogues.akt6_wir_konfrontacja;
    const fightOpt = Object.values(dlg.nodes)
      .flatMap((n) => n.options ?? [])
      .find((o) => o.actions?.some((a) => a.setFlag === 'akt6_wybor_walka'));
    expect(fightOpt).toBeDefined();
    expect(fightOpt?.actions?.some((a) => a.addVar?.wola)).toBe(false);
  });
});
