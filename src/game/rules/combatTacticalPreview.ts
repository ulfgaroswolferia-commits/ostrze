import type { CombatAttackMode } from '@ulf/rpg/combatSystem';
import type { WorldPropEntity } from '@ulf/core/worldMap';
import {
  computeActorTacticalCover,
  OIL_BARREL_BLAST_RADIUS
} from './combatArenaTactics';
import type { WeaponManeuverDef } from './weaponManeuvers';
import { computeKnockbackTile } from './weaponManeuvers';

export interface TileCoord {
  x: number;
  y: number;
}

export interface PreviewActorSnapshot {
  id: string;
  name: string;
  tileX: number;
  tileY: number;
  isHostile: boolean;
  isAlive: boolean;
}

export interface MoveTilePreviewInput {
  destX: number;
  destY: number;
  moveApCost: number;
  availableAp: number;
  attackApCost: number;
  weaponMaxRange: number;
  enemies: readonly PreviewActorSnapshot[];
  props: readonly WorldPropEntity[];
  detonatedBarrelIds: ReadonlySet<string>;
  telegraphDangerTiles: readonly TileCoord[];
  checkFlankFromDest?: (destX: number, destY: number, enemy: PreviewActorSnapshot) => boolean;
}

export interface MoveTilePreviewResult {
  apCost: number;
  remainingAp: number;
  canAffordMove: boolean;
  canAttackAfterMove: boolean;
  attackApCost: number;
  reachableEnemyIds: string[];
  hasCover: boolean;
  hasFlank: boolean;
  inTelegraphDanger: boolean;
  contextIcons: string[];
  summaryLabel: string;
  tone: 'attack_ok' | 'move_only' | 'cannot_afford';
}

export function buildMoveTilePreview(input: MoveTilePreviewInput): MoveTilePreviewResult {
  const canAffordMove = input.moveApCost <= input.availableAp;
  const remainingAp = Math.max(0, input.availableAp - input.moveApCost);
  const canAttackAfterMove = canAffordMove && remainingAp >= input.attackApCost;

  const reachableEnemyIds: string[] = [];
  let hasFlank = false;

  if (canAffordMove) {
    for (const enemy of input.enemies) {
      if (!enemy.isHostile || !enemy.isAlive) continue;
      const dist = Math.hypot(enemy.tileX - input.destX, enemy.tileY - input.destY);
      if (dist <= input.weaponMaxRange + 0.35) {
        if (canAttackAfterMove) {
          reachableEnemyIds.push(enemy.id);
        }
        if (input.checkFlankFromDest?.(input.destX, input.destY, enemy)) {
          hasFlank = true;
        }
      }
    }
  }

  const cover = computeActorTacticalCover(
    input.destX,
    input.destY,
    input.props,
    input.detonatedBarrelIds
  );
  const inTelegraphDanger = input.telegraphDangerTiles.some(
    (t) => t.x === input.destX && t.y === input.destY
  );

  const contextIcons: string[] = [];
  if (cover.hasCover) contextIcons.push('🛡️ Osłona');
  if (hasFlank) contextIcons.push('⚔️ Flanka');
  if (inTelegraphDanger) contextIcons.push('⚠️ Strefa ciosu');

  let tone: MoveTilePreviewResult['tone'];
  let summaryLabel: string;

  if (!canAffordMove) {
    tone = 'cannot_afford';
    summaryLabel = `👣 ${input.moveApCost} AP · brak AP`;
  } else if (canAttackAfterMove && reachableEnemyIds.length > 0) {
    tone = 'attack_ok';
    summaryLabel = `👣 ${input.moveApCost} AP · zost. ${remainingAp} AP → ⚔️ Atak`;
  } else if (canAttackAfterMove) {
    tone = 'attack_ok';
    summaryLabel = `👣 ${input.moveApCost} AP · zost. ${remainingAp} AP`;
  } else {
    tone = 'move_only';
    summaryLabel = `👣 ${input.moveApCost} AP · zost. ${remainingAp} AP (tylko ruch)`;
  }

  return {
    apCost: input.moveApCost,
    remainingAp,
    canAffordMove,
    canAttackAfterMove,
    attackApCost: input.attackApCost,
    reachableEnemyIds,
    hasCover: cover.hasCover,
    hasFlank,
    inTelegraphDanger,
    contextIcons,
    summaryLabel,
    tone
  };
}

export interface SynergyIconFlags {
  executable?: boolean;
  bleedSynergy?: boolean;
  burnFlare?: boolean;
  exposedSynergy?: boolean;
  guardBreak?: boolean;
  flanking?: boolean;
}

export function collectCompactSynergyIcons(flags: SynergyIconFlags): string[] {
  const icons: string[] = [];
  if (flags.executable) icons.push('💀');
  if (flags.guardBreak) icons.push('🛡️');
  if (flags.bleedSynergy) icons.push('🩸');
  if (flags.burnFlare) icons.push('🔥');
  if (flags.exposedSynergy) icons.push('⚡');
  if (flags.flanking) icons.push('⚔️');
  return icons;
}

export interface EnemyHoverPreviewInput {
  inRange: boolean;
  hitChancePct: number;
  minDamage: number;
  maxDamage: number;
  attackApCost: number;
  availableAp: number;
  approachTile: TileCoord | null;
  approachApCost: number;
  synergyIcons: string[];
  modeLabel?: string;
}

export interface EnemyHoverPreviewResult {
  inRange: boolean;
  canAfford: boolean;
  hitChancePct: number;
  minDamage: number;
  maxDamage: number;
  apCost: number;
  approachApCost: number;
  totalApCost: number;
  canApproachAndAttack: boolean;
  approachTile: TileCoord | null;
  synergyIcons: string[];
  badgeText: string;
  tone: 'ready' | 'approach_attack' | 'approach_only' | 'blocked';
}

export function buildEnemyHoverPreview(input: EnemyHoverPreviewInput): EnemyHoverPreviewResult {
  const synSuffix = input.synergyIcons.length > 0 ? ` ${input.synergyIcons.join('')}` : '';
  const modePrefix = input.modeLabel ? `${input.modeLabel} · ` : '';

  if (input.inRange) {
    const canAfford = input.availableAp >= input.attackApCost;
    const badgeText = canAfford
      ? `${modePrefix}${input.hitChancePct}% · ${input.minDamage}–${input.maxDamage} obr. · ${input.attackApCost} AP${synSuffix}`
      : `${modePrefix}Brak AP (${input.attackApCost} AP) · ${input.hitChancePct}%`;
    return {
      inRange: true,
      canAfford,
      hitChancePct: input.hitChancePct,
      minDamage: input.minDamage,
      maxDamage: input.maxDamage,
      apCost: input.attackApCost,
      approachApCost: 0,
      totalApCost: input.attackApCost,
      canApproachAndAttack: canAfford,
      approachTile: null,
      synergyIcons: input.synergyIcons,
      badgeText,
      tone: canAfford ? 'ready' : 'blocked'
    };
  }

  // Out of range: evaluate approach + attack
  if (!input.approachTile || input.approachApCost <= 0) {
    return {
      inRange: false,
      canAfford: false,
      hitChancePct: input.hitChancePct,
      minDamage: input.minDamage,
      maxDamage: input.maxDamage,
      apCost: input.attackApCost,
      approachApCost: 0,
      totalApCost: input.attackApCost,
      canApproachAndAttack: false,
      approachTile: null,
      synergyIcons: input.synergyIcons,
      badgeText: 'Poza zasięgiem · brak dojścia',
      tone: 'blocked'
    };
  }

  const totalApCost = input.approachApCost + input.attackApCost;
  const canApproach = input.availableAp >= input.approachApCost;
  const canApproachAndAttack = input.availableAp >= totalApCost;

  if (canApproachAndAttack) {
    return {
      inRange: false,
      canAfford: true,
      hitChancePct: input.hitChancePct,
      minDamage: input.minDamage,
      maxDamage: input.maxDamage,
      apCost: input.attackApCost,
      approachApCost: input.approachApCost,
      totalApCost,
      canApproachAndAttack: true,
      approachTile: input.approachTile,
      synergyIcons: input.synergyIcons,
      badgeText: `Podejście ${input.approachApCost} + Atak ${input.attackApCost} = ${totalApCost} AP · ${input.hitChancePct}% · ${input.minDamage}–${input.maxDamage} obr.${synSuffix}`,
      tone: 'approach_attack'
    };
  }

  if (canApproach) {
    return {
      inRange: false,
      canAfford: false,
      hitChancePct: input.hitChancePct,
      minDamage: input.minDamage,
      maxDamage: input.maxDamage,
      apCost: input.attackApCost,
      approachApCost: input.approachApCost,
      totalApCost,
      canApproachAndAttack: false,
      approachTile: input.approachTile,
      synergyIcons: input.synergyIcons,
      badgeText: `Tylko podejście: ${input.approachApCost} AP · brak AP na atak`,
      tone: 'approach_only'
    };
  }

  return {
    inRange: false,
    canAfford: false,
    hitChancePct: input.hitChancePct,
    minDamage: input.minDamage,
    maxDamage: input.maxDamage,
    apCost: input.attackApCost,
    approachApCost: input.approachApCost,
    totalApCost,
    canApproachAndAttack: false,
    approachTile: input.approachTile,
    synergyIcons: input.synergyIcons,
    badgeText: `Za daleko (${input.approachApCost} AP dojścia · brak AP)`,
    tone: 'blocked'
  };
}

export interface BarrelBlastPreviewResult {
  barrelId: string;
  barrelX: number;
  barrelY: number;
  radiusTiles: number;
  affectedEnemyIds: string[];
  affectedAllyIds: string[];
  playerAffected: boolean;
}

export function buildBarrelBlastPreview(params: {
  barrel: Pick<WorldPropEntity, 'id' | 'x' | 'y'>;
  playerPos: TileCoord;
  actors: readonly PreviewActorSnapshot[];
  radiusTiles?: number;
}): BarrelBlastPreviewResult {
  const radius = params.radiusTiles ?? OIL_BARREL_BLAST_RADIUS;
  const affectedEnemyIds: string[] = [];
  const affectedAllyIds: string[] = [];

  for (const actor of params.actors) {
    if (!actor.isAlive) continue;
    const dist = Math.hypot(actor.tileX - params.barrel.x, actor.tileY - params.barrel.y);
    if (dist > radius) continue;
    if (actor.isHostile) {
      affectedEnemyIds.push(actor.id);
    } else {
      affectedAllyIds.push(actor.id);
    }
  }

  const playerAffected =
    Math.hypot(params.playerPos.x - params.barrel.x, params.playerPos.y - params.barrel.y) <=
    radius;

  return {
    barrelId: params.barrel.id,
    barrelX: params.barrel.x,
    barrelY: params.barrel.y,
    radiusTiles: radius,
    affectedEnemyIds,
    affectedAllyIds,
    playerAffected
  };
}

export interface ManeuverSpatialPreviewResult {
  maneuverId: WeaponManeuverDef['id'];
  label: string;
  apCost: number;
  rangeTiles: number;
  inRange: boolean;
  canUse: boolean;
  targetId: string;
  secondaryTargetId: string | null;
  knockbackTile: TileCoord | null;
}

export function buildManeuverSpatialPreview(params: {
  maneuver: WeaponManeuverDef;
  canUse: boolean;
  playerPos: TileCoord;
  target: PreviewActorSnapshot;
  enemies: readonly PreviewActorSnapshot[];
  isTileFree: (x: number, y: number) => boolean;
}): ManeuverSpatialPreviewResult {
  const dist = Math.hypot(
    params.target.tileX - params.playerPos.x,
    params.target.tileY - params.playerPos.y
  );
  const inRange = dist <= params.maneuver.rangeTiles + 0.35;

  let secondaryTargetId: string | null = null;
  if (params.maneuver.id === 'ciecie_lukiem' && inRange) {
    const secondary = params.enemies.find(
      (n) =>
        n.id !== params.target.id &&
        n.isHostile &&
        n.isAlive &&
        Math.hypot(n.tileX - params.playerPos.x, n.tileY - params.playerPos.y) <= 1.9
    );
    secondaryTargetId = secondary?.id ?? null;
  }

  let knockbackTile: TileCoord | null = null;
  if (params.maneuver.id === 'pchniecie_zaporowe' && inRange) {
    knockbackTile = computeKnockbackTile(
      params.playerPos.x,
      params.playerPos.y,
      params.target.tileX,
      params.target.tileY,
      params.isTileFree
    );
  }

  return {
    maneuverId: params.maneuver.id,
    label: params.maneuver.shortLabel,
    apCost: params.maneuver.apCost,
    rangeTiles: params.maneuver.rangeTiles,
    inRange,
    canUse: params.canUse,
    targetId: params.target.id,
    secondaryTargetId,
    knockbackTile
  };
}

export type CombatHudHoverAction =
  | { kind: 'attack_mode'; mode: CombatAttackMode }
  | { kind: 'maneuver'; targetId: string }
  | { kind: 'barrel'; barrelId: string };
