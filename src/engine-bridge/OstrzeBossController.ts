import { generateRandomCharacterRecipe } from '@ulf/assets/characterBakery';
import { deltaToDirection8 } from '@ulf/core/pathfinding';
import { createDefaultProficiencies } from '@ulf/rpg/combatSystem';
import type { ActorEntity } from '@ulf/rpg/gameLoop';
import { ostrzeAudio } from '../game/audio/ostrzeAudio';
import { ORIGIN_DATA } from '../game/data/originData';
import {
  BOSS_PROFILES,
  BOSS_REINFORCEMENT_HP_RATIO,
  BOSS_TELEGRAPH_META,
  computeTopielecPhase2Heal,
  findBossPhaseShiftTile,
  findBossReinforcementTiles,
  getReinforcementSpawnCount,
  resolveBossArchetypeId,
  shouldTriggerBossPhase2,
  type BossArchetypeId
} from '../game/rules/bossEncounters';
import type { BossTelegraphKind } from '../game/rules/combatAi';
import { resolveEnemyOriginId } from '../game/rules/combatEnemyMeta';
import { getOstrzeDifficulty } from '../game/rules/difficulty';
import type { OstrzeEngineState } from './OstrzeEngineState';

export function getActiveBossStatusForEngine(engine: OstrzeEngineState): {
  id: string;
  bossId: BossArchetypeId;
  name: string;
  title: string;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  telegraphKind: BossTelegraphKind | null;
  telegraphTitle: string | null;
  telegraphCounterHint: string | null;
} | null {
  if (!engine.combatState.active) return null;
  for (const npc of engine.npcs) {
    if (!npc.combat?.isHostile || !npc.combat.isAlive) continue;
    const originId = resolveEnemyOriginId(npc.id, npc.recipe.name);
    const bossId = resolveBossArchetypeId(npc.id, npc.recipe.name, originId);
    if (!bossId) continue;
    const profile = BOSS_PROFILES[bossId];
    const phase: 1 | 2 = (engine as any).combatAiSession.phase2TriggeredByEnemy[npc.id] ? 2 : 1;
    const telegraphKind = engine.getTelegraphedIntent(npc.id);
    const meta = telegraphKind ? BOSS_TELEGRAPH_META[telegraphKind] : null;
    return {
      id: npc.id,
      bossId,
      name: npc.recipe.name,
      title: profile.title,
      hp: npc.combat.hp,
      maxHp: npc.combat.maxHp,
      phase,
      telegraphKind,
      telegraphTitle: meta?.title ?? null,
      telegraphCounterHint: meta?.counterHint ?? null
    };
  }
  return null;
}

export function checkAndTriggerBossPhase2ForEngine(engine: OstrzeEngineState, enemy: ActorEntity): boolean {
  if (!engine.combatState.active || !enemy.combat?.isHostile || !enemy.combat.isAlive) {
    return false;
  }
  const originId = resolveEnemyOriginId(enemy.id, enemy.recipe.name);
  const bossId = resolveBossArchetypeId(enemy.id, enemy.recipe.name, originId);
  if (
    !shouldTriggerBossPhase2({
      bossId,
      hp: enemy.combat.hp,
      maxHp: enemy.combat.maxHp,
      alreadyTriggered: Boolean((engine as any).combatAiSession.phase2TriggeredByEnemy[enemy.id])
    }) ||
    !bossId
  ) {
    return false;
  }

  (engine as any).combatAiSession.phase2TriggeredByEnemy[enemy.id] = true;
  const profile = BOSS_PROFILES[bossId];
  engine.addCombatLog(`🔥 FAZA II — ${enemy.recipe.name} (${profile.phase2Name}): ${profile.phase2Bark}`);
  engine.pushFloatingCombatText(
    enemy.x,
    enemy.y,
    enemy.z + 2.35,
    `🔥 FAZA II: ${profile.phase2Name}!`,
    0xf59e0b
  );

  const tryBossPhaseBlink = (logMsg: string, floatText: string, colorHex: number): void => {
    const blinkDest = findBossPhaseShiftTile({
      bossPos: { x: enemy.tileX, y: enemy.tileY },
      playerPos: { x: engine.player.tileX, y: engine.player.tileY },
      mapWidth: engine.map.width,
      mapHeight: engine.map.height,
      isWalkable: (tx, ty) => engine.isTileWalkable(tx, ty, enemy.id)
    });
    if (blinkDest) {
      enemy.tileX = blinkDest.x;
      enemy.tileY = blinkDest.y;
      enemy.x = blinkDest.x + 0.5;
      enemy.y = blinkDest.y + 0.5;
      enemy.z = engine.map.tiles[blinkDest.y]?.[blinkDest.x]?.z ?? enemy.z;
      engine.addCombatLog(logMsg);
      engine.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 2.0, floatText, colorHex);
    }
  };

  if (bossId === 'basior') {
    (engine as any).combatAiSession.bonusNextTurnApByEnemy[enemy.id] =
      ((engine as any).combatAiSession.bonusNextTurnApByEnemy[enemy.id] ?? 0) + 2;
    spawnBossReinforcementsForEngine(engine, enemy, 'wilk');
  } else if (bossId === 'herszt_zbojcow') {
    enemy.combat.defending = true;
    (engine as any).combatAiSession.telegraphCooldownUntilRound[enemy.id] = engine.combatState.round;
    engine.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.9, '🛡️ ŻELAZNA GARDA', 0x4da6ff);
  } else if (bossId === 'pradawny_topielec') {
    const isBurning = engine.getEnemyBurnTurns(enemy.id) > 0;
    const heal = computeTopielecPhase2Heal(enemy.combat.maxHp, isBurning);
    enemy.combat.hp = Math.min(enemy.combat.maxHp, enemy.combat.hp + heal);
    engine.addCombatLog(
      isBurning
        ? `🔥 Podpalenie osłabia Regenerację Mułu Topielca (tylko +${heal} HP)!`
        : `🌿 Pradawny Topielec wchłania bagno (+${heal} HP)!`
    );
    engine.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, `+${heal} HP`, 0x4ade80);
  } else if (bossId === 'dowodca_oblawy') {
    enemy.combat.defending = true;
    (engine as any).combatAiSession.telegraphCooldownUntilRound[enemy.id] = engine.combatState.round;
    spawnBossReinforcementsForEngine(engine, enemy, 'zwiadowca');
  } else if (bossId === 'zmora_kopalni') {
    (engine as any).combatAiSession.telegraphCooldownUntilRound[enemy.id] = engine.combatState.round;
    tryBossPhaseBlink(
      '👻 Zmora przenika przez cień Gwiezdnego Żelaza, zrywając zwarcie!',
      '👻 PRZESKOK!',
      0xc084fc
    );
  } else if (bossId === 'pelnomocnik_rdzenia') {
    ostrzeAudio.playStarGlassShatterSfx(1.2);
    (engine as any).combatAiSession.telegraphCooldownUntilRound[enemy.id] = engine.combatState.round;
    (engine as any).combatAiSession.bonusNextTurnApByEnemy[enemy.id] =
      ((engine as any).combatAiSession.bonusNextTurnApByEnemy[enemy.id] ?? 0) + 2;
    tryBossPhaseBlink(
      '✨ Pełnomocnik Rdzenia przechodzi przez impuls rezonansu szkła (+2 AP w kolejnej turze)!',
      '⚡ PRZECIĄŻENIE!',
      0x38bdf8
    );
  } else if (bossId === 'kustosz_krypty') {
    ostrzeAudio.playStarGlassShatterSfx(1.0);
    enemy.combat.defending = true;
    (engine as any).combatAiSession.telegraphCooldownUntilRound[enemy.id] = engine.combatState.round;
    engine.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, '🛡️ SZKLANY PANCERZ', 0x7dd3fc);
  } else if (bossId === 'setnik_hauk') {
    ostrzeAudio.playMusketVolleySfx(3);
    enemy.combat.defending = true;
    (engine as any).combatAiSession.telegraphCooldownUntilRound[enemy.id] = engine.combatState.round;
    spawnBossReinforcementsForEngine(engine, enemy, 'zwiadowca');
    engine.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, '💥 SALWA ZAPOROWA!', 0xf97316);
  } else if (bossId === 'kapitan_fortu') {
    ostrzeAudio.playMusketVolleySfx(2);
    enemy.combat.defending = true;
    (engine as any).combatAiSession.telegraphCooldownUntilRound[enemy.id] = engine.combatState.round;
    spawnBossReinforcementsForEngine(engine, enemy, 'zwiadowca');
    engine.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, '🛡️ OBRONA WYŁOMU!', 0x60a5fa);
  } else if (bossId === 'kapitan_weszycieli') {
    (engine as any).combatAiSession.bonusNextTurnApByEnemy[enemy.id] =
      ((engine as any).combatAiSession.bonusNextTurnApByEnemy[enemy.id] ?? 0) + 2;
    (engine as any).combatAiSession.telegraphCooldownUntilRound[enemy.id] = engine.combatState.round;
    spawnBossReinforcementsForEngine(engine, enemy, 'zwiadowca');
    engine.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, '🚨 OBŁAWA!', 0xfbbf24);
  } else if (bossId === 'niespiacy_straznik') {
    ostrzeAudio.playVortexPulseSfx(0.9);
    enemy.combat.defending = true;
    (engine as any).combatAiSession.bonusNextTurnApByEnemy[enemy.id] =
      ((engine as any).combatAiSession.bonusNextTurnApByEnemy[enemy.id] ?? 0) + 2;
    (engine as any).combatAiSession.telegraphCooldownUntilRound[enemy.id] = engine.combatState.round;
    engine.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, '🔇 CISZA PAŁACOWA!', 0xa78bfa);
  } else if (bossId === 'straznik_czarnego_szkla') {
    ostrzeAudio.playStarGlassShatterSfx(1.25);
    (engine as any).combatAiSession.bonusNextTurnApByEnemy[enemy.id] =
      ((engine as any).combatAiSession.bonusNextTurnApByEnemy[enemy.id] ?? 0) + 2;
    (engine as any).combatAiSession.telegraphCooldownUntilRound[enemy.id] = engine.combatState.round;
    tryBossPhaseBlink(
      '🪞 Strażnik Czarnego Szkła załamuje światło i znika za odbiciem (+2 AP)!',
      '🪞 ODBICIE TAFLI!',
      0x818cf8
    );
  } else if (bossId === 'korsarz_wrakow') {
    ostrzeAudio.playMusketVolleySfx(2);
    enemy.combat.defending = true;
    (engine as any).combatAiSession.telegraphCooldownUntilRound[enemy.id] = engine.combatState.round;
    engine.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, '⚓ ABORDAŻ!', 0x38bdf8);
  } else if (bossId === 'istota_wir') {
    ostrzeAudio.playVortexPulseSfx(1.35);
    (engine as any).combatAiSession.bonusNextTurnApByEnemy[enemy.id] =
      ((engine as any).combatAiSession.bonusNextTurnApByEnemy[enemy.id] ?? 0) + 2;
    (engine as any).combatAiSession.telegraphCooldownUntilRound[enemy.id] = engine.combatState.round;
    const isBurning = engine.getEnemyBurnTurns(enemy.id) > 0;
    const vortexHeal = Math.max(
      3,
      Math.round(enemy.combat.maxHp * (isBurning ? 0.05 : 0.1))
    );
    enemy.combat.hp = Math.min(enemy.combat.maxHp, enemy.combat.hp + vortexHeal);
    engine.addCombatLog(
      `🌀 Istota czerpie z Bramy Wiru (+${vortexHeal} HP, +2 AP w kolejnej turze) i rozdziera przestrzeń!`
    );
    tryBossPhaseBlink(
      '🌀 Istota zza Gwiazd przenika przez szczelinę Wiru!',
      `🌀 ROZDARCIE WIRU (+${vortexHeal} HP)`,
      0x38bdf8
    );
  }

  engine.onBossPhase2Triggered?.({
    bossId,
    bossName: enemy.recipe.name,
    phase2Name: profile.phase2Name,
    bark: profile.phase2Bark,
    summary: profile.phase2Summary
  });
  return true;
}

export function spawnBossReinforcementsForEngine(engine: OstrzeEngineState, boss: ActorEntity, kind: 'wilk' | 'zwiadowca'): void {
  const count = getReinforcementSpawnCount(getOstrzeDifficulty((engine as any).activeOstrzeState));
  const tiles = findBossReinforcementTiles({
    count,
    bossPos: { x: boss.tileX, y: boss.tileY },
    playerPos: { x: engine.player.tileX, y: engine.player.tileY },
    mapWidth: engine.map.width,
    mapHeight: engine.map.height,
    isWalkable: (tx, ty) => engine.isTileWalkable(tx, ty)
  });
  if (tiles.length === 0) return;

  const baseDef = ORIGIN_DATA.enemies.find((e) =>
    kind === 'wilk' ? e.id === 'wilk' : e.id === 'bandyta' || e.id === 'klusownik'
  );
  const maxHp = Math.max(8, Math.round((baseDef?.hp ?? 18) * BOSS_REINFORCEMENT_HP_RATIO));
  const maxAp = baseDef?.ap ?? 6;

  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    const spawnId = `enemy_posilek_${kind}_${engine.combatState.round}_${i + 1}`;
    if (engine.npcs.some((n) => n.id === spawnId)) continue;
    const name = kind === 'wilk' ? 'Młody Wilk (Posiłek)' : 'Zwiadowca Obławy (Posiłek)';
    const z = engine.map.tiles[tile.y]?.[tile.x]?.z ?? 0;
    const newActor: ActorEntity = {
      ...boss,
      id: spawnId,
      x: tile.x + 0.5,
      y: tile.y + 0.5,
      z,
      tileX: tile.x,
      tileY: tile.y,
      direction: deltaToDirection8(engine.player.tileX - tile.x, engine.player.tileY - tile.y),
      path: [],
      attackAnimTimer: 0,
      hitRecoilTimer: 0,
      damageFlashTimer: 0,
      recipe: {
        ...boss.recipe,
        id: spawnId,
        name,
        equipment: {
          ...boss.recipe.equipment,
          mainHand: kind === 'wilk' ? 'none' : 'sword'
        }
      },
      combat: {
        ...boss.combat!,
        proficiencies: { ...boss.combat!.proficiencies },
        customArmorBonus: 0,
        customDamageBonus: 0,
        isHostile: true,
        isAlive: true,
        hp: maxHp,
        maxHp,
        ap: 0,
        maxAp,
        defending: false,
        dazedHeadTurns: 0,
        crippledLegsTurns: 0,
        difficulty: 'easy',
        xpReward: Math.round((baseDef?.xp ?? 20) * 0.6),
        lootTable: []
      }
    };
    engine.npcs.push(newActor);
    if (engine.combatState.active && !engine.combatState.participantIds.includes(spawnId)) {
      engine.combatState.participantIds.push(spawnId);
    }
    engine.pushFloatingCombatText(
      newActor.x,
      newActor.y,
      newActor.z + 2.0,
      kind === 'wilk' ? '🐺 POSIŁEK!' : '🏹 POSIŁEK!',
      0xfbbf24
    );
  }
  engine.addCombatLog(
    kind === 'wilk'
      ? `🐺 ${tiles.length === 1 ? 'Z lasu wybiega wilk' : 'Z lasu wybiegają 2 wilki'} (ruszą od następnej rundy)!`
      : `🏹 ${tiles.length === 1 ? 'Przybywa zwiadowca obławy' : 'Przybywa 2 zwiadowców obławy'} (ruszą od następnej rundy)!`
  );
}

