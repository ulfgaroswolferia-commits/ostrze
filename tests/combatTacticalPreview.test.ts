import { describe, expect, it } from 'vitest';
import type { WorldPropEntity } from '@ulf/core/worldMap';
import {
  buildBarrelBlastPreview,
  buildEnemyHoverPreview,
  buildManeuverSpatialPreview,
  buildMoveTilePreview,
  collectCompactSynergyIcons
} from '../src/game/rules/combatTacticalPreview';
import type { WeaponManeuverDef } from '../src/game/rules/weaponManeuvers';

const makeCoverCrate = (x: number, y: number): WorldPropEntity => ({
  id: `crate_${x}_${y}`,
  kind: 'dungeon_crate',
  name: 'Skrzynie',
  x,
  y,
  z: 0,
  sizeX: 1,
  sizeY: 1,
  heightZ: 1,
  blocksMovement: true,
  blocksSight: false,
  interactive: false
});

describe('combatTacticalPreview — pre-click tactical preview rules', () => {
  it('computes move tile preview with remaining AP, reachable enemies, cover, flank, and telegraph danger', () => {
    const res = buildMoveTilePreview({
      destX: 5,
      destY: 5,
      moveApCost: 2,
      availableAp: 6,
      attackApCost: 3,
      weaponMaxRange: 1.6,
      enemies: [
        { id: 'wolf_1', name: 'Wilk', tileX: 6, tileY: 5, isHostile: true, isAlive: true },
        { id: 'wolf_2', name: 'Wilk 2', tileX: 12, tileY: 12, isHostile: true, isAlive: true }
      ],
      props: [makeCoverCrate(4, 5)],
      detonatedBarrelIds: new Set(),
      telegraphDangerTiles: [{ x: 5, y: 5 }],
      checkFlankFromDest: (_dx, _dy, e) => e.id === 'wolf_1'
    });

    expect(res.canAffordMove).toBe(true);
    expect(res.canAttackAfterMove).toBe(true);
    expect(res.remainingAp).toBe(4);
    expect(res.reachableEnemyIds).toEqual(['wolf_1']);
    expect(res.hasCover).toBe(true);
    expect(res.hasFlank).toBe(true);
    expect(res.inTelegraphDanger).toBe(true);
    expect(res.tone).toBe('attack_ok');
    expect(res.summaryLabel).toContain('2 AP');
    expect(res.summaryLabel).toContain('zost. 4 AP');
    expect(res.summaryLabel).toContain('Atak');
    expect(res.contextIcons).toEqual(['🛡️ Osłona', '⚔️ Flanka', '⚠️ Strefa ciosu']);
  });

  it('marks move tile as move_only when remaining AP is below attack cost, and cannot_afford when over budget', () => {
    const moveOnly = buildMoveTilePreview({
      destX: 5,
      destY: 5,
      moveApCost: 4,
      availableAp: 5,
      attackApCost: 3,
      weaponMaxRange: 1.6,
      enemies: [{ id: 'bandit', name: 'Bandyta', tileX: 6, tileY: 5, isHostile: true, isAlive: true }],
      props: [],
      detonatedBarrelIds: new Set(),
      telegraphDangerTiles: []
    });
    expect(moveOnly.tone).toBe('move_only');
    expect(moveOnly.reachableEnemyIds).toEqual([]);
    expect(moveOnly.summaryLabel).toContain('tylko ruch');

    const tooFar = buildMoveTilePreview({
      destX: 9,
      destY: 5,
      moveApCost: 7,
      availableAp: 5,
      attackApCost: 3,
      weaponMaxRange: 1.6,
      enemies: [],
      props: [],
      detonatedBarrelIds: new Set(),
      telegraphDangerTiles: []
    });
    expect(tooFar.tone).toBe('cannot_afford');
    expect(tooFar.summaryLabel).toContain('brak AP');
  });

  it('builds compact enemy hover preview for in-range, approach+attack, and approach-only states', () => {
    const icons = collectCompactSynergyIcons({
      executable: true,
      bleedSynergy: true,
      flanking: true
    });
    expect(icons).toEqual(['💀', '🩸', '⚔️']);

    const inRange = buildEnemyHoverPreview({
      inRange: true,
      hitChancePct: 78,
      minDamage: 12,
      maxDamage: 17,
      attackApCost: 3,
      availableAp: 5,
      approachTile: null,
      approachApCost: 0,
      synergyIcons: icons
    });
    expect(inRange.tone).toBe('ready');
    expect(inRange.badgeText).toBe('78% · 12–17 obr. · 3 AP 💀🩸⚔️');

    const approachAndAttack = buildEnemyHoverPreview({
      inRange: false,
      hitChancePct: 75,
      minDamage: 10,
      maxDamage: 14,
      attackApCost: 3,
      availableAp: 6,
      approachTile: { x: 5, y: 5 },
      approachApCost: 2,
      synergyIcons: []
    });
    expect(approachAndAttack.tone).toBe('approach_attack');
    expect(approachAndAttack.totalApCost).toBe(5);
    expect(approachAndAttack.badgeText).toContain('Podejście 2 + Atak 3 = 5 AP');

    const approachOnly = buildEnemyHoverPreview({
      inRange: false,
      hitChancePct: 75,
      minDamage: 10,
      maxDamage: 14,
      attackApCost: 3,
      availableAp: 4,
      approachTile: { x: 5, y: 5 },
      approachApCost: 3,
      synergyIcons: []
    });
    expect(approachOnly.tone).toBe('approach_only');
    expect(approachOnly.badgeText).toContain('Tylko podejście: 3 AP · brak AP na atak');
  });

  it('detects enemies, allies, and player inside Oil Barrel blast radius', () => {
    const blast = buildBarrelBlastPreview({
      barrel: { id: 'oil_barrel_1', x: 5, y: 5 },
      playerPos: { x: 7, y: 5 },
      actors: [
        { id: 'bandit_1', name: 'Bandyta', tileX: 6, tileY: 6, isHostile: true, isAlive: true },
        { id: 'ally_1', name: 'Ragnosława', tileX: 5, tileY: 7, isHostile: false, isAlive: true },
        { id: 'far_enemy', name: 'Łucznik', tileX: 11, tileY: 5, isHostile: true, isAlive: true }
      ]
    });
    expect(blast.affectedEnemyIds).toEqual(['bandit_1']);
    expect(blast.affectedAllyIds).toEqual(['ally_1']);
    expect(blast.playerAffected).toBe(true);
  });

  it('previews cleave secondary target and spear knockback tile for weapon maneuvers', () => {
    const cleaveDef: WeaponManeuverDef = {
      id: 'ciecie_lukiem',
      name: 'Cięcie Łukiem',
      shortLabel: 'Cięcie Łukiem',
      icon: '⚔️',
      description: '',
      weaponSkill: 'sieczna',
      apCost: 4,
      cooldownRounds: 2,
      rangeTiles: 1.9,
      damageMultiplier: 1.15
    };
    const cleavePreview = buildManeuverSpatialPreview({
      maneuver: cleaveDef,
      canUse: true,
      playerPos: { x: 4, y: 4 },
      target: { id: 'e1', name: 'Bandyta 1', tileX: 5, tileY: 4, isHostile: true, isAlive: true },
      enemies: [
        { id: 'e1', name: 'Bandyta 1', tileX: 5, tileY: 4, isHostile: true, isAlive: true },
        { id: 'e2', name: 'Bandyta 2', tileX: 4, tileY: 5, isHostile: true, isAlive: true }
      ],
      isTileFree: () => true
    });
    expect(cleavePreview.inRange).toBe(true);
    expect(cleavePreview.secondaryTargetId).toBe('e2');
    expect(cleavePreview.knockbackTile).toBeNull();

    const spearDef: WeaponManeuverDef = {
      id: 'pchniecie_zaporowe',
      name: 'Pchnięcie Zaporowe',
      shortLabel: 'Pchnięcie [2 k.]',
      icon: '🔱',
      description: '',
      weaponSkill: 'drzewcowa',
      apCost: 4,
      cooldownRounds: 2,
      rangeTiles: 2.6,
      damageMultiplier: 1.2
    };
    const spearPreview = buildManeuverSpatialPreview({
      maneuver: spearDef,
      canUse: true,
      playerPos: { x: 4, y: 4 },
      target: { id: 'e1', name: 'Bandyta 1', tileX: 6, tileY: 4, isHostile: true, isAlive: true },
      enemies: [{ id: 'e1', name: 'Bandyta 1', tileX: 6, tileY: 4, isHostile: true, isAlive: true }],
      isTileFree: (x, y) => x === 7 && y === 4
    });
    expect(spearPreview.inRange).toBe(true);
    expect(spearPreview.knockbackTile).toEqual({ x: 7, y: 4 });
  });
});
