import { describe, expect, it } from 'vitest';
import { classifyCombatTargetLine } from '@ulf/renderer/isoSceneView';
import {
  evaluateFlankingAdvantage,
  findOpportunityAttackers,
  type ActorEntity
} from '@ulf/rpg/gameLoop';

function makeMockEnemy(id: string, x: number, y: number, hostile = true, alive = true): ActorEntity {
  return {
    id,
    recipe: { id, name: id, title: 'Wróg', equipment: {} } as ActorEntity['recipe'],
    x: x + 0.5,
    y: y + 0.5,
    z: 0,
    tileX: x,
    tileY: y,
    direction: 4, // facing South (0, +1)
    isMoving: false,
    animFrame: 0,
    animTimer: 0,
    path: [],
    combat: {
      hp: alive ? 25 : 0,
      maxHp: 25,
      ap: 6,
      maxAp: 6,
      proficiencies: {} as NonNullable<ActorEntity['combat']>['proficiencies'],
      isHostile: hostile,
      isAlive: alive,
      xpReward: 25,
      lootTable: [],
      difficulty: 'normal',
      aggroRadius: 8,
      dazedHeadTurns: 0,
      crippledLegsTurns: 0,
      defending: false
    }
  };
}

describe('Tactical Positioning — Flanking, Backstab & Targeting Line', () => {
  it('detects backstab when attacking from behind target facing direction', () => {
    // Target at (10,10) facing South (dir 0 -> vector 0,+1). Attacker at (10,9) is directly behind!
    const back = evaluateFlankingAdvantage({
      attacker: { tileX: 10, tileY: 9 },
      target: { tileX: 10, tileY: 10, direction: 0 }
    });
    expect(back.active).toBe(true);
    expect(back.kind).toBe('backstab');
    expect(back.hitBonusPct).toBe(15);
    expect(back.damageMultiplier).toBe(1.2);

    // Frontal attack from (10,11) facing South target gives no backstab
    const front = evaluateFlankingAdvantage({
      attacker: { tileX: 10, tileY: 11 },
      target: { tileX: 10, tileY: 10, direction: 0 }
    });
    expect(front.active).toBe(false);
    expect(front.kind).toBe('none');
  });

  it('detects companion flanking even from the front when an ally engages the opposite side', () => {
    const flank = evaluateFlankingAdvantage({
      attacker: { tileX: 10, tileY: 11 },
      target: { tileX: 10, tileY: 10, direction: 0 },
      allies: [{ tileX: 10, tileY: 9 }]
    });
    expect(flank.active).toBe(true);
    expect(flank.kind).toBe('flank');
    expect(flank.hitBonusPct).toBe(15);
    expect(flank.damageMultiplier).toBe(1.2);
  });

  it('triggers opportunity attacks when leaving melee without Guard, and prevents them with Guard', () => {
    const bandit = makeMockEnemy('bandit_1', 10, 10, true, true);
    const deadBandit = makeMockEnemy('bandit_2', 10, 11, true, false);

    // Moving from adjacent (10,11) away to (10,13) without Guard provokes bandit_1
    const provoked = findOpportunityAttackers({
      fromTile: { x: 10, y: 11 },
      toTile: { x: 10, y: 13 },
      playerDefending: false,
      enemies: [bandit, deadBandit]
    });
    expect(provoked.map((e) => e.id)).toEqual(['bandit_1']);

    // Stepping around the enemy while staying adjacent (10,11) -> (11,10) does NOT provoke
    const circle = findOpportunityAttackers({
      fromTile: { x: 10, y: 11 },
      toTile: { x: 11, y: 10 },
      playerDefending: false,
      enemies: [bandit]
    });
    expect(circle).toHaveLength(0);

    // Disengaging with active Guard (Garda) is completely safe
    const guarded = findOpportunityAttackers({
      fromTile: { x: 10, y: 11 },
      toTile: { x: 10, y: 13 },
      playerDefending: true,
      enemies: [bandit]
    });
    expect(guarded).toHaveLength(0);
  });

  it('classifies tactical targeting line tones cleanly (clear, flanking, cover warning, blocked)', () => {
    expect(
      classifyCombatTargetLine({
        inRange: false,
        hasEnoughAp: true,
        hasCover: false,
        isRanged: false,
        flankingActive: false
      }).tone
    ).toBe('blocked');

    expect(
      classifyCombatTargetLine({
        inRange: true,
        hasEnoughAp: true,
        hasCover: true,
        isRanged: true,
        flankingActive: false
      }).tone
    ).toBe('warning');

    const flankLine = classifyCombatTargetLine({
      inRange: true,
      hasEnoughAp: true,
      hasCover: false,
      isRanged: false,
      flankingActive: true
    });
    expect(flankLine.tone).toBe('clear');
    expect(flankLine.color).toBe(0xfacc15);
  });
});
