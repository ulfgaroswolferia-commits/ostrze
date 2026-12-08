import { describe, expect, it } from 'vitest';
import {
  evaluatePackTacticsBonus,
  findBestArcherCoverTile,
  findBestFlankAdjacentTile,
  findBestKiteTile,
  findBestRetreatTile,
  isHumanSmartEnemy,
  isMoraleImmuneEnemy
} from '../src/game/rules/combatAi';

describe('livingEnemyAi — archer cover, pack tactics, oil-barrel awareness & morale', () => {
  it('distinguishes smart human enemies from wild beasts for barrel avoidance and morale immunity', () => {
    expect(isHumanSmartEnemy('bandyta', 'Bandyta', 'melee_cautious')).toBe(true);
    expect(isHumanSmartEnemy('klusownik', 'Kłusownik Łucznik', 'ranged_kiter')).toBe(true);
    expect(isHumanSmartEnemy('wilk', 'Wilk Leśny', 'predator')).toBe(false);
    expect(isHumanSmartEnemy('dzik', 'Dzik', 'predator')).toBe(false);

    expect(isMoraleImmuneEnemy('upior_nocy', 'Upiór Nocy', false)).toBe(true);
    expect(isMoraleImmuneEnemy('instruktor', 'Instruktor Radogost', false)).toBe(true);
    expect(isMoraleImmuneEnemy('herszt_zbojcow', 'Herszt Zbójców', true)).toBe(true);
    expect(isMoraleImmuneEnemy('bandyta', 'Rozbójnik', false)).toBe(false);
  });

  it('activates Pack Tactics (+15% dmg, +10% hit) when 2+ predators surround the player', () => {
    const solo = evaluatePackTacticsBonus({
      archetype: 'predator',
      playerPos: { x: 5, y: 5 },
      livingPredatorPositions: [
        { x: 6, y: 5 },
        { x: 10, y: 10 }
      ]
    });
    expect(solo.active).toBe(false);
    expect(solo.damageMultiplier).toBe(1);

    const pack = evaluatePackTacticsBonus({
      archetype: 'predator',
      playerPos: { x: 5, y: 5 },
      livingPredatorPositions: [
        { x: 6, y: 5 },
        { x: 4, y: 6 }
      ]
    });
    expect(pack.active).toBe(true);
    expect(pack.packCount).toBe(2);
    expect(pack.damageMultiplier).toBe(1.15);
    expect(pack.hitBonusPct).toBe(10);
  });

  it('prefers tactical cover tiles for archers and avoids oil barrels', () => {
    const coverTile = findBestArcherCoverTile({
      enemyPos: { x: 8, y: 5 },
      playerPos: { x: 5, y: 5 },
      mapWidth: 15,
      mapHeight: 15,
      maxSteps: 2,
      isWalkable: () => true,
      hasCoverAtTile: (x, y) => (x === 8 && y === 6) || (x === 8 && y === 4),
      isNearOilBarrel: (x, y) => x === 8 && y === 6
    });
    expect(coverTile).toEqual({ x: 8, y: 4 });

    const kiteTile = findBestKiteTile({
      enemyPos: { x: 6, y: 5 },
      playerPos: { x: 5, y: 5 },
      mapWidth: 15,
      mapHeight: 15,
      maxSteps: 3,
      isWalkable: () => true,
      hasCoverAtTile: (x, y) => x === 8 && y === 5,
      isNearOilBarrel: (x, y) => x === 9 && y === 5
    });
    expect(kiteTile).toEqual({ x: 8, y: 5 });
  });

  it('steers smart human melee enemies away from oil barrels when flanking', () => {
    const flank = findBestFlankAdjacentTile({
      enemyPos: { x: 8, y: 5 },
      playerPos: { x: 5, y: 5 },
      allyPositions: [],
      mapWidth: 15,
      mapHeight: 15,
      isWalkable: () => true,
      isNearOilBarrel: (x, y) => x === 6 && (y === 4 || y === 5 || y === 6)
    });
    expect(flank).not.toBeNull();
    expect(flank!.x).toBeLessThan(6);
  });

  it('finds a safe 2-step retreat tile away from the player when panicked', () => {
    const retreat = findBestRetreatTile({
      enemyPos: { x: 6, y: 5 },
      playerPos: { x: 5, y: 5 },
      mapWidth: 15,
      mapHeight: 15,
      maxSteps: 2,
      isWalkable: () => true
    });
    expect(retreat).not.toBeNull();
    expect(Math.hypot(retreat!.x - 5, retreat!.y - 5)).toBeGreaterThan(2.5);
  });
});
