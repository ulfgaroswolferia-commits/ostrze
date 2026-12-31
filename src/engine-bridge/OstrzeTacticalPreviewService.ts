import { findPathAStar3D } from '@ulf/core/pathfinding';
import {
  getTelegraphThreatTiles,
  type CombatEnemyHoverPreview,
  type CombatHudActionPreview,
  type CombatMoveTilePreview
} from '@ulf/renderer/isoSceneView';
import { computeAttackPreview, type CombatAttackMode } from '@ulf/rpg/combatSystem';
import { direction8ToVector, type ActorEntity } from '@ulf/rpg/gameLoop';
import { ORIGIN_DATA } from '../game/data/originData';
import { getHunterLoreBonusDamage } from '../game/rules/bestiary';
import {
  computeActorTacticalCover,
  type TacticalCoverInfo
} from '../game/rules/combatArenaTactics';
import {
  getEnemyDamageMultiplier,
  resolveEnemyOriginId,
  resolvePlayerWeaponDamageType
} from '../game/rules/combatEnemyMeta';
import {
  capCombatDamageMultiplier,
  evaluateExecutionBonus,
  evaluateMomentumBonus
} from '../game/rules/combatMomentum';
import {
  evaluateGuardBreak,
  evaluateStatusSynergies,
  RANGED_POINT_BLANK_DIST_TILES,
  RANGED_POINT_BLANK_HIT_PENALTY_PCT
} from '../game/rules/combatSynergies';
import {
  buildBarrelBlastPreview,
  buildEnemyHoverPreview,
  buildManeuverSpatialPreview,
  buildMoveTilePreview,
  collectCompactSynergyIcons,
  type CombatHudHoverAction
} from '../game/rules/combatTacticalPreview';
import { getStats } from '../game/rules/stats';
import type { OstrzeEngineState } from './OstrzeEngineState';

export function getActorCoverInfoForEngine(engine: OstrzeEngineState, actor: ActorEntity): TacticalCoverInfo {
  return computeActorTacticalCover(
    actor.tileX,
    actor.tileY,
    engine.map.props,
    (engine as any).detonatedOilBarrelIds
  );
}

export function getCombatMoveTilePreviewForEngine(
engine: OstrzeEngineState,
  destX: number,
  destY: number,
  moveApCost: number
): CombatMoveTilePreview | null {
  if (!engine.combatState.active || !engine.player.combat?.isAlive) return null;
  const playerSnap = engine.getActorCombatant(engine.player);
  const mode = engine.combatState.selectedAttackMode;
  const attackApCost =
    mode === 'power'
      ? playerSnap.derived.weaponProfile.baseApCost + 1
      : playerSnap.derived.weaponProfile.baseApCost;
  const dangerTiles: Array<{ x: number; y: number }> = [];
  for (const npc of engine.npcs) {
    if (!npc.combat?.isHostile || !npc.combat.isAlive) continue;
    const intent = engine.getTelegraphedIntent(npc.id);
    if (!intent) continue;
    const tiles = getTelegraphThreatTiles(
      npc.tileX,
      npc.tileY,
      intent,
      engine.map.width,
      engine.map.height
    );
    for (const t of tiles) dangerTiles.push(t);
  }

  return buildMoveTilePreview({
    destX,
    destY,
    moveApCost,
    availableAp: engine.player.combat.ap,
    attackApCost,
    weaponMaxRange: playerSnap.derived.weaponProfile.maxRange,
    enemies: engine.npcs.map((n) => ({
      id: n.id,
      name: n.recipe.name,
      tileX: n.tileX,
      tileY: n.tileY,
      isHostile: Boolean(n.combat?.isHostile),
      isAlive: Boolean(n.combat?.isAlive)
    })),
    props: engine.map.props,
    detonatedBarrelIds: (engine as any).detonatedOilBarrelIds,
    telegraphDangerTiles: dangerTiles,
    checkFlankFromDest: (dx, dy, enemySnap) => {
      const enemy = engine.npcs.find((n) => n.id === enemySnap.id);
      if (!enemy) return false;
      const fwd = direction8ToVector(enemy.direction);
      const vx = dx - enemy.tileX;
      const vy = dy - enemy.tileY;
      const len = Math.hypot(vx, vy);
      if (len < 0.01) return false;
      const dot = (vx / len) * fwd.x + (vy / len) * fwd.y;
      return dot <= -0.34;
    }
  });
}

export function getCombatEnemyHoverPreviewForEngine(
engine: OstrzeEngineState,
  enemyId: string,
  modeOverride?: CombatAttackMode
): CombatEnemyHoverPreview | null {
  if (!engine.combatState.active || !engine.player.combat?.isAlive) return null;
  const target = engine.npcs.find(
    (n) => n.id === enemyId && n.combat?.isHostile && n.combat.isAlive
  );
  if (!target || !target.combat) return null;

  const mode = modeOverride ?? engine.combatState.selectedAttackMode;
  const playerSnap = engine.getActorCombatant(engine.player);
  const feintReady = engine.isPlayerFeintReady();
  const guardBreak = evaluateGuardBreak({
    targetDefending: Boolean(target.combat.defending),
    attackMode: mode,
    isFeint: feintReady
  });
  const rawEnemySnap = engine.getActorCombatant(target);
  const enemySnap =
    guardBreak.triggered && rawEnemySnap.combat.defending
      ? {
          ...rawEnemySnap,
          combat: { ...rawEnemySnap.combat, defending: false },
          derived: {
            ...rawEnemySnap.derived,
            damageThreshold: Math.max(0, rawEnemySnap.derived.damageThreshold - 2),
            damageResistancePct: Math.max(0, rawEnemySnap.derived.damageResistancePct - 15)
          }
        }
      : rawEnemySnap;
  const dist = Math.hypot(target.tileX - engine.player.tileX, target.tileY - engine.player.tileY);
  const maxRange = playerSnap.derived.weaponProfile.maxRange;
  const inRange = dist <= maxRange + 0.45;

  const basePreview = computeAttackPreview(
    playerSnap,
    enemySnap,
    inRange ? dist : Math.min(dist, maxRange),
    mode
  );

  const originId = resolveEnemyOriginId(target.id, target.recipe.name);
  const damageType = resolvePlayerWeaponDamageType((engine as any).activeOstrzeState, ORIGIN_DATA);
  const typeMult = getEnemyDamageMultiplier(originId, damageType, ORIGIN_DATA);
  const hunterBonus = getHunterLoreBonusDamage((engine as any).activeOstrzeState, originId);
  const isMelee = (engine as any).isPlayerEquippedMelee();
  const synergies = evaluateStatusSynergies({
    targetBleeding: engine.getEnemyBleedTurns(target.id) > 0,
    targetBurning: engine.getEnemyBurnTurns(target.id) > 0,
    targetDazedOrCrippled:
      (target.combat.dazedHeadTurns ?? 0) > 0 || (target.combat.crippledLegsTurns ?? 0) > 0,
    isMeleeAttack: isMelee,
    isHeavyOrManeuver: mode === 'power'
  });
  const momentum = evaluateMomentumBonus((engine as any).combatMomentum);
  const execution = evaluateExecutionBonus(target.combat.hp, target.combat.maxHp);
  const flanking = engine.evaluatePlayerFlanking(target);
  const flankingDmgMult = inRange && flanking.active ? 1.2 : 1;
  const isSurprise = Boolean((engine as any).pendingSurpriseAttack);
  const rawTacticalMult =
    (isSurprise ? 1.2 : 1) *
    guardBreak.damageMultiplier *
    synergies.damageMultiplier *
    momentum.damageMultiplier *
    execution.damageMultiplier;
  const cappedPreview = capCombatDamageMultiplier(rawTacticalMult, typeMult);
  // Flanking multiplier is applied in base gameLoop.ts outside Ostrze's tactical cap
  const totalMult = cappedPreview.finalMult * flankingDmgMult;
  const equippedWeaponForPreview = (engine as any).activeOstrzeState?.inventory?.equipped?.bron
    ? ORIGIN_DATA.items.find((it) => it.id === (engine as any).activeOstrzeState?.inventory?.equipped?.bron)
    : undefined;
  const pointBlankPenalty =
    !isMelee &&
    !equippedWeaponForPreview?.noMeleePenalty &&
    dist <= RANGED_POINT_BLANK_DIST_TILES
      ? RANGED_POINT_BLANK_HIT_PENALTY_PCT
      : 0;
  const targetCoverPenalty = !isMelee ? engine.getActorCoverInfo(target).rangedHitPenaltyPct : 0;
  const feintHitBonus = feintReady ? 15 : 0;
  const minDamage = Math.max(
    1,
    Math.round(basePreview.estimatedMinDamage * totalMult) + synergies.bonusFireDamage + hunterBonus
  );
  const maxDamage = Math.max(
    minDamage,
    Math.round(basePreview.estimatedMaxDamage * totalMult) + synergies.bonusFireDamage + hunterBonus
  );
  const hitChancePct = Math.max(
    5,
    Math.min(
      95,
      basePreview.hitChancePct +
        synergies.hitBonusPct +
        momentum.hitBonusPct +
        feintHitBonus +
        (inRange && flanking.active ? 15 : 0) -
        pointBlankPenalty -
        targetCoverPenalty
    )
  );

  const synergyIcons = collectCompactSynergyIcons({
    executable: execution.isExecutable,
    guardBreak: guardBreak.triggered,
    bleedSynergy: engine.getEnemyBleedTurns(target.id) > 0 && isMelee,
    burnFlare: engine.getEnemyBurnTurns(target.id) > 0 && mode === 'power',
    exposedSynergy:
      (target.combat.dazedHeadTurns ?? 0) > 0 || (target.combat.crippledLegsTurns ?? 0) > 0,
    flanking: inRange && flanking.active
  });
  if (cappedPreview.capped) {
    synergyIcons.push(`×${cappedPreview.tacticalMult.toFixed(2)} CAP`);
  } else if (cappedPreview.tacticalMult > 1.05) {
    synergyIcons.push(`×${cappedPreview.tacticalMult.toFixed(2)}`);
  }
  if (pointBlankPenalty > 0) {
    synergyIcons.push(`⚠️ Zwarcie -${pointBlankPenalty}%`);
  }
  if (
    (engine as any).activeOstrzeState?.character &&
    typeof equippedWeaponForPreview?.minStrength === 'number'
  ) {
    const curStr = getStats((engine as any).activeOstrzeState, ORIGIN_DATA).attributes.sila;
    const strShortfall = Math.max(0, equippedWeaponForPreview.minStrength - curStr);
    if (strShortfall > 0) {
      const strPen = strShortfall * (ORIGIN_DATA.rules.combat?.minStrengthPenalty ?? 10);
      synergyIcons.push(`⚠️ Za niska Siła -${strPen}%`);
    }
  }

  let approachTile: { x: number; y: number } | null = null;
  let approachApCost = 0;
  if (!inRange) {
    const apPerStep = engine.player.combat.crippledLegsTurns > 0 ? 2 : 1;
    const searchR = Math.max(1, Math.ceil(maxRange));
    const candidates: Array<{ x: number; y: number; distToPlayer: number }> = [];
    for (let dy = -searchR; dy <= searchR; dy++) {
      for (let dx = -searchR; dx <= searchR; dx++) {
        const cx = target.tileX + dx;
        const cy = target.tileY + dy;
        if (cx < 0 || cy < 0 || cx >= engine.map.width || cy >= engine.map.height) continue;
        if (Math.hypot(cx - target.tileX, cy - target.tileY) > maxRange + 0.35) continue;
        if (!engine.isTileWalkable(cx, cy, engine.player.id)) continue;
        candidates.push({
          x: cx,
          y: cy,
          distToPlayer: Math.hypot(cx - engine.player.tileX, cy - engine.player.tileY)
        });
      }
    }
    candidates.sort((a, b) => a.distToPlayer - b.distToPlayer);
    let bestPathLen = Infinity;
    for (const cand of candidates.slice(0, 6)) {
      const path = findPathAStar3D(
        {
          width: engine.map.width,
          height: engine.map.height,
          isWalkable: (tx, ty) => engine.isTileWalkable(tx, ty, engine.player.id),
          getElevation: (tx, ty) => engine.map.tiles[ty][tx].z
        },
        { x: engine.player.tileX, y: engine.player.tileY },
        { x: cand.x, y: cand.y }
      ).slice(1);
      if (path.length > 0 && path.length < bestPathLen) {
        bestPathLen = path.length;
        approachTile = { x: cand.x, y: cand.y };
      }
    }
    if (approachTile && bestPathLen < Infinity) {
      approachApCost = bestPathLen * apPerStep;
    }
  }

  const modeLabel =
    modeOverride === 'quick'
      ? '[1] Szybki'
      : modeOverride === 'power'
        ? '[2] Silny'
        : undefined;

  return buildEnemyHoverPreview({
    inRange,
    hitChancePct,
    minDamage,
    maxDamage,
    attackApCost: basePreview.apCost,
    availableAp: engine.player.combat.ap,
    approachTile,
    approachApCost,
    synergyIcons,
    modeLabel
  });
}

export function buildCombatHudActionPreviewForEngine(
engine: OstrzeEngineState,
  action: CombatHudHoverAction | null
): CombatHudActionPreview | null {
  if (!action || !engine.combatState.active || !engine.player.combat?.isAlive) return null;

  if (action.kind === 'attack_mode') {
    const targetId =
      engine.combatState.selectedTargetId ??
      engine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive)?.id;
    if (!targetId) return null;
    return { kind: 'attack_mode', mode: action.mode, targetId };
  }

  if (action.kind === 'barrel') {
    const barrel =
      engine.map.props.find(
        (p) => p.id === action.barrelId && !(engine as any).detonatedOilBarrelIds.has(p.id)
      ) ?? engine.findNearbyOilBarrel();
    if (!barrel) return null;
    const blast = buildBarrelBlastPreview({
      barrel,
      playerPos: { x: engine.player.tileX, y: engine.player.tileY },
      actors: engine.npcs.map((n) => ({
        id: n.id,
        name: n.recipe.name,
        tileX: n.tileX,
        tileY: n.tileY,
        isHostile: Boolean(n.combat?.isHostile),
        isAlive: Boolean(n.combat?.isAlive)
      }))
    });
    return {
      kind: 'barrel',
      ...blast
    };
  }

  if (action.kind === 'maneuver') {
    const target = engine.npcs.find(
      (n) => n.id === action.targetId && n.combat?.isHostile && n.combat.isAlive
    );
    if (!target) return null;
    const st = engine.getWeaponManeuverState(target.id);
    const spatial = buildManeuverSpatialPreview({
      maneuver: st.maneuver,
      canUse: st.canUse,
      playerPos: { x: engine.player.tileX, y: engine.player.tileY },
      target: {
        id: target.id,
        name: target.recipe.name,
        tileX: target.tileX,
        tileY: target.tileY,
        isHostile: true,
        isAlive: true
      },
      enemies: engine.npcs.map((n) => ({
        id: n.id,
        name: n.recipe.name,
        tileX: n.tileX,
        tileY: n.tileY,
        isHostile: Boolean(n.combat?.isHostile),
        isAlive: Boolean(n.combat?.isAlive)
      })),
      isTileFree: (tx, ty) => engine.isTileWalkable(tx, ty)
    });
    const weaponId = (engine as any).activeOstrzeState?.inventory?.equipped?.bron;
    const weapon = weaponId ? ORIGIN_DATA.items.find((it) => it.id === weaponId) : undefined;
    const bonusDmg = engine.player.combat?.customDamageBonus ?? 0;
    const minEst = Math.max(
      1,
      Math.round(((weapon?.damage?.[0] ?? 4) + bonusDmg) * st.maneuver.damageMultiplier)
    );
    const maxEst = Math.max(
      minEst,
      Math.round(((weapon?.damage?.[1] ?? 7) + bonusDmg) * st.maneuver.damageMultiplier)
    );
    const badgeText = st.canUse
      ? `${st.maneuver.icon} ${st.maneuver.shortLabel} · ${minEst}–${maxEst} obr. · ${st.maneuver.apCost} AP`
      : `${st.maneuver.icon} ${st.maneuver.shortLabel} · ${st.reason ?? 'niedostępny'}`;
    return {
      kind: 'maneuver',
      targetId: target.id,
      label: st.maneuver.shortLabel,
      apCost: st.maneuver.apCost,
      inRange: spatial.inRange,
      canUse: st.canUse,
      secondaryTargetId: spatial.secondaryTargetId,
      knockbackTile: spatial.knockbackTile,
      badgeText
    };
  }

  return null;
}

