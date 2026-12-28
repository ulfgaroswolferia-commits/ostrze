import { registerCustomCharacterBaker } from '@ulf/assets/characterBakery';
import { FovGridState } from '@ulf/core/fov';
import { deltaToDirection8, findPathAStar3D } from '@ulf/core/pathfinding';
import { IsometricWorldMap, MapId } from '@ulf/core/worldMap';
import {
  type CombatEnemyHoverPreview,
  type CombatHudActionPreview,
  type CombatMoveTilePreview,
  getTelegraphThreatTiles,
  registerPropVisualTransform
} from '@ulf/renderer/isoSceneView';
import { DIALOGUE_TREES, DialogueNode } from '@ulf/rpg/dialogueSystem';
import {
  computeAttackPreview,
  type CombatAttackMode,
  type CombatantSnapshot
} from '@ulf/rpg/combatSystem';
import {
  ActorEntity,
  CrpgGameState,
  direction8ToVector,
  EnemyAiAttackDecision,
  EnemyAiMovePlan,
  LogSeverity
} from '@ulf/rpg/gameLoop';
import {
  bakeBlednikCharacterBuffers,
  bakeBoarCharacterBuffers,
  bakeDogCharacterBuffers,
  bakeSkrzatCharacterBuffers,
  bakeViperCharacterBuffers,
  bakeWolfCharacterBuffers,
  isBlednikRecipe,
  isBoarRecipe,
  isDogRecipe,
  isSkrzatRecipe,
  isViperRecipe,
  isWolfRecipe
} from '../game/assets/beastSprites';
import { getPropVisualTransform } from '../game/assets/buildingScaling';
import { injectLoreTracesForScene } from '../game/data/worldLoreTraces';
import {
  getHunterLoreBonusDamage,
  getHunterLoreCritBonusPct,
  recordBestiaryEncounter,
  recordBestiaryKill
} from '../game/rules/bestiary';
import {
  breakIronWillSeal,
  getDifficultyProfile,
  getOstrzeDifficulty
} from '../game/rules/difficulty';
import {
  computeActorTacticalCover,
  findDetonatableOilBarrel,
  isOilBarrelProp,
  OIL_BARREL_AP_COST,
  OIL_BARREL_BLAST_RADIUS,
  type TacticalCoverInfo
} from '../game/rules/combatArenaTactics';
import {
  buildBarrelBlastPreview,
  buildEnemyHoverPreview,
  buildManeuverSpatialPreview,
  buildMoveTilePreview,
  collectCompactSynergyIcons,
  type CombatHudHoverAction
} from '../game/rules/combatTacticalPreview';
import {
  computeKnockbackTile,
  resolveActiveWeaponManeuver,
  type WeaponManeuverDef
} from '../game/rules/weaponManeuvers';
import {
  resolveEquippedArtifactAbilities,
  type ArtifactAbilityDef,
  type ArtifactAbilityId
} from '../game/rules/artifactAbilities';
import {
  grantWeaponMasteryOnCrit,
  grantWeaponMasteryOnKill,
  WEAPON_MASTERY_LABELS
} from '../game/rules/weaponMastery';
import {
  evaluateGuardBreak,
  evaluateGuardRiposte,
  evaluateStatusSynergies,
  MELEE_RIPOSTE_RANGE_TILES,
  RANGED_POINT_BLANK_DIST_TILES,
  RANGED_POINT_BLANK_HIT_PENALTY_PCT,
  SPEAR_RIPOSTE_RANGE_TILES
} from '../game/rules/combatSynergies';
import {
  capCombatDamageMultiplier,
  clampMomentum,
  evaluateExecutionBonus,
  evaluateMomentumBonus,
  getTimedStrikeModifiers,
  KILL_RUSH_AP_REFUND,
  pickCombatBark,
  type CombatBarkTrigger,
  type MomentumBonus,
  type TimedStrikeGrade
} from '../game/rules/combatMomentum';
import { registerOstrzePainterlyActors } from '../game/assets/painterlyActors';
import { registerOstrzePainterlyProps } from '../game/assets/painterlyProps';
import { registerOstrzePainterlyTerrain } from '../game/assets/painterlyTerrain';
import { ostrzeAudio } from '../game/audio/ostrzeAudio';
import { ORIGIN_DATA } from '../game/data/originData';
import type { OriginGameData, OstrzeGameState } from '../game/data/originTypes';
import {
  BOSS_PROFILES,
  BOSS_REINFORCEMENT_HP_RATIO,
  BOSS_TELEGRAPH_META,
  computeTopielecPhase2Heal,
  doesTelegraphBreakPlayerGuard,
  findBossPhaseShiftTile,
  findBossReinforcementTiles,
  getReinforcementSpawnCount,
  resolveBossArchetypeId,
  shouldTriggerBossPhase2,
  type BossArchetypeId
} from '../game/rules/bossEncounters';
import {
  createCombatAiSessionState,
  evaluatePackTacticsBonus,
  findBestArcherCoverTile,
  findBestFlankAdjacentTile,
  findBestKiteTile,
  findBestRangedApproachTile,
  findBestRetreatTile,
  isHumanSmartEnemy,
  isMoraleImmuneEnemy,
  MORALE_LAST_STAND_HP_RATIO,
  MORALE_PANIC_AP_PENALTY,
  pickBossTelegraphIntent,
  resolveEnemyArchetype,
  resolveEnemyTacticalTier,
  shouldCautiousEnemyHoldForGuard,
  TACTICAL_BUDGETS,
  type BossTelegraphKind
} from '../game/rules/combatAi';
import {
  getDamageTypeLabel,
  getEnemyDamageMultiplier,
  resolveEnemyOriginId,
  resolveSeasonedEnemy,
  rollEnemyCombatLoot,
  resolvePlayerWeaponDamageType
} from '../game/rules/combatEnemyMeta';
import {
  computeFirearmMisfireChance,
  getFirearmTacticalProps,
  isOriginFirearm
} from '../game/rules/firearmRules';
import {
  createCombatStatusSessionState,
  getPlayerStatusHitPenaltyPct,
  markPlayerStatusCured,
  type SupportedCombatStatusId,
  tickPlayerCombatStatuses,
  tryApplyPlayerCombatStatus
} from '../game/rules/combatStatuses';
import { ComputedStats, getStats } from '../game/rules/stats';

let ostrzeEngineExtensionsRegistered = false;

export function ensureOstrzeEngineExtensionsRegistered(): void {
  if (ostrzeEngineExtensionsRegistered) return;
  ostrzeEngineExtensionsRegistered = true;
  registerCustomCharacterBaker({
    matches: (recipe) => isDogRecipe(recipe),
    computeHash: (recipe) => `dog_${recipe.id}`,
    bake: (recipe) => bakeDogCharacterBuffers(recipe)
  });
  registerCustomCharacterBaker({
    matches: (recipe) => isBoarRecipe(recipe),
    computeHash: (recipe) => `boar_${recipe.id}`,
    bake: (recipe) => bakeBoarCharacterBuffers(recipe)
  });
  registerCustomCharacterBaker({
    matches: (recipe) => isWolfRecipe(recipe),
    computeHash: (recipe) => `wolf|${recipe.id}|${recipe.name}`,
    bake: (recipe) => bakeWolfCharacterBuffers(recipe)
  });
  registerCustomCharacterBaker({
    matches: (recipe) => isViperRecipe(recipe),
    computeHash: (recipe) => `viper|${recipe.id}|${recipe.name}`,
    bake: (recipe) => bakeViperCharacterBuffers(recipe)
  });
  registerCustomCharacterBaker({
    matches: (recipe) => isBlednikRecipe(recipe),
    computeHash: (recipe) => `blednik|${recipe.id}|${recipe.name}`,
    bake: (recipe) => bakeBlednikCharacterBuffers(recipe)
  });
  registerCustomCharacterBaker({
    matches: (recipe) => isSkrzatRecipe(recipe),
    computeHash: (recipe) => `skrzat|${recipe.id}|${recipe.name}`,
    bake: (recipe) => bakeSkrzatCharacterBuffers(recipe)
  });
  registerPropVisualTransform(getPropVisualTransform);
  registerOstrzePainterlyProps();
  registerOstrzePainterlyTerrain();
  registerOstrzePainterlyActors();
}

export interface CustomSceneConfig {
  id: string;
  map: IsometricWorldMap;
  spawnX: number;
  spawnY: number;
  actors?: ActorEntity[];
  ambientLightIntensity?: number;
  fogOfWarEnabled?: boolean;
  introLog?: string;
  introSeverity?: LogSeverity;
}

export type CombatFeedbackKind =
  | 'hit'
  | 'crit'
  | 'miss'
  | 'player_hurt'
  | 'guard_break'
  | 'riposte'
  | 'execution_kill'
  | 'perfect_strike'
  | 'momentum_peak'
  | 'explosion';

export interface CombatFeedbackEvent {
  kind: CombatFeedbackKind;
  headline?: string;
  subtext?: string;
  screenFlash?: 'gold' | 'crimson' | 'steel' | 'fire';
  zoomPunch?: number;
  hitStopSec?: number;
  shakeMs?: number;
  shakeIntensity?: number;
}

/**
 * Bridge layer isolating Ostrze game content from the upstream ulfRPG engine.
 * Allows loading custom 2.5D scenes and registering Ostrze dialogues without
 * modifying any files inside ../ulfRPG.
 */
export class OstrzeEngineState extends CrpgGameState {
  private readonly customScenes = new Map<string, CustomSceneConfig>();
  public activeCustomSceneId: string | null = null;
  private wasCombatActive = false;
  public onCombatEnded?: (outcome: 'victory' | 'defeat' | 'fled') => void;
  public onIronWillBroken?: () => void;
  public onNpcInteract?: (npcId: string) => boolean;
  public onPropInteract?: (propId: string) => boolean;
  public onFallbackPropInteract?: (propId: string) => boolean;
  public onSceneLoaded?: (sceneId: string) => void;
  public onJuicyImpact?: (isBigImpact: boolean) => void;
  public onGroundDecal?: (
    x: number,
    y: number,
    z: number,
    kind: 'blood' | 'ichor' | 'ash' | 'footprint' | 'scorch' | 'glass_crack',
    scale?: number
  ) => void;
  public onCombatShockwave?: (
    x: number,
    y: number,
    z: number,
    kind: 'synergy' | 'guard_break' | 'execution'
  ) => void;
  public onCombatFeedback?: (event: CombatFeedbackEvent) => void;
  public onPropReaction?: (propId: string, kind: 'rock' | 'pop') => void;
  public onBossPhase2Triggered?: (info: {
    bossId: BossArchetypeId;
    bossName: string;
    phase2Name: string;
    bark: string;
    summary: string;
  }) => void;
  private readonly persistentMarkers = new Map<string, string>();
  private activeOstrzeState: OstrzeGameState | null = null;
  private combatAiSession = createCombatAiSessionState();
  private combatStatusSession = createCombatStatusSessionState();
  private readonly enemyBurnTurns = new Map<string, number>();
  private readonly enemyBleedTurns = new Map<string, number>();
  private pendingPlayerAttackMultiplier = 1;
  private pendingPlayerGuardBreakApPenalty = 0;
  private turnExpiredStatusHitPenaltyPct = 0;
  private pendingPlayerHitBonusPct = 0;
  private pendingPlayerCritBonusPct = 0;
  private pendingIncomingDamageType: string | null = null;
  private pendingPlayerFeintActive = false;
  private pendingNextTurnBonusAp = 0;
  private feintUsedRound = -1;
  private riposteUsedRound = -1;
  private maneuverCooldownUntilRound = 0;
  private readonly artifactCooldownUntilRound = new Map<ArtifactAbilityId, number>();
  private readonly artifactEffectExpiresAtRound = new Map<string, number>();
  private combatMomentum = 0;
  private pendingTimedStrikeGrade: TimedStrikeGrade = 'none';
  private lastCombatBarkRound = -1;
  private readonly detonatedOilBarrelIds = new Set<string>();
  private readonly enemyBaseMaxHp = new Map<string, number>();
  private readonly countedBestiaryKillActorIds = new Set<string>();

  constructor() {
    ensureOstrzeEngineExtensionsRegistered();
    super('forest_clearing');
    this.chronicleEntries.length = 0;
    this.logs.length = 0;
    this.onAutoAggroCombatStart = (npcId) => {
      if (!this.activeCustomSceneId || !this.onNpcInteract) return false;
      return Boolean(this.onNpcInteract(npcId));
    };
    this.addCombatSwingListener((event) => {
      if (!this.activeCustomSceneId) return;
      if (event.attacker.id !== this.player.id) {
        const originId = resolveEnemyOriginId(event.attacker.id, event.attacker.recipe.name);
        ostrzeAudio.playEnemyAttackVoice(originId);
        const enemyDef = originId ? ORIGIN_DATA.enemies.find((e) => e.id === originId) : undefined;
        const primaryAtk = enemyDef?.attacks?.reduce((best, cur) => {
          const curMax = cur.damage?.[1] ?? 0;
          const bestMax = best.damage?.[1] ?? 0;
          return curMax > bestMax ? cur : best;
        }, enemyDef.attacks[0]);
        this.pendingIncomingDamageType = primaryAtk?.damageType ?? null;
      } else {
        this.pendingIncomingDamageType = null;
      }
      const mainHand = (event.attacker.recipe?.equipment?.mainHand ?? '').toLowerCase();
      const nameLower = `${event.attacker.id} ${event.attacker.recipe?.name ?? ''}`.toLowerCase();
      const swingKind: 'sword' | 'spear' | 'axe' | 'bow' | 'beast' = event.isProjectile
        ? 'bow'
        : /spear|staff|wloczn|włóczn|drzewc|halabard/.test(mainHand)
          ? 'spear'
          : /axe|topor|topór|mace|club|mlot|młot/.test(mainHand)
            ? 'axe'
            : event.attacker.id !== this.player.id &&
                /wilk|pies|dzik|zmija|żmija|basior|utopiec|topielec|upior|upiór|zmora|skrzat|blednik|błędnik/.test(
                  nameLower
                )
              ? 'beast'
              : 'sword';
      ostrzeAudio.playWeaponSwing(swingKind, event.isHeavy);
    });

    this.addCombatAttackListener((event) => {
      if (!this.activeCustomSceneId) return;
      const isParryOrBlock =
        (!event.outcome.hit && Boolean(event.target.combat?.defending)) ||
        (event.outcome.hit && event.outcome.damageDealt <= 0 && event.outcome.mitigatedByArmor > 0);
      const isLethalOrCrit = Boolean(
        event.outcome.hit && (event.outcome.critical || event.outcome.targetDefeated)
      );

      if (event.attacker.id === this.player.id && event.target.id !== this.player.id) {
        if (isParryOrBlock) {
          ostrzeAudio.playParryClang(event.outcome.mitigatedByArmor >= 3);
          this.onCombatFeedback?.({
            kind: 'hit',
            hitStopSec: 0.055,
            shakeMs: 95,
            shakeIntensity: 2.2
          });
        } else if (!event.outcome.hit) {
          ostrzeAudio.playDodgeWhoosh();
          this.adjustCombatMomentum(-1);
          this.onCombatFeedback?.({ kind: 'miss' });
        } else if (isLethalOrCrit) {
          ostrzeAudio.playCombatSfx('crit');
          ostrzeAudio.playFinisherImpact(Boolean(event.outcome.targetDefeated));
          this.sayHeroCombatBark('crit');
          this.onCombatFeedback?.({
            kind: 'crit',
            screenFlash: 'gold',
            zoomPunch: 0.04,
            hitStopSec: 0.11,
            shakeMs: event.outcome.targetDefeated ? 245 : 220,
            shakeIntensity: event.outcome.targetDefeated ? 5.4 : 5.0
          });
        } else {
          ostrzeAudio.playCombatSfx('hit');
          this.onCombatFeedback?.({
            kind: 'hit',
            hitStopSec: 0.04,
            shakeMs: 110,
            shakeIntensity: 2.6
          });
        }
        if (event.outcome.hit && event.outcome.damageDealt > 0 && event.target.combat?.isAlive) {
          this.checkAndTriggerBossPhase2(event.target);
        }
      }
      if (event.target.id === this.player.id && event.attacker.id !== this.player.id) {
        this.pendingIncomingDamageType = null;
        if (isParryOrBlock) {
          ostrzeAudio.playParryClang(true);
        } else if (event.outcome.hit) {
          this.handleEnemyHitStatusEffects(event.attacker);
          if (event.outcome.damageDealt > 0) {
            if (this.activeOstrzeState?.character && this.player.combat) {
              this.activeOstrzeState.character.hp = Math.max(0, this.player.combat.hp);
            }
            ostrzeAudio.playPlayerHurt();
            this.onCombatFeedback?.({
              kind: 'player_hurt',
              screenFlash: 'crimson',
              shakeMs: 165,
              shakeIntensity: 4.0
            });
            if (!this.player.combat?.defending) {
              this.adjustCombatMomentum(-1);
            }
          }
        } else {
          ostrzeAudio.playDodgeWhoosh();
        }
        this.tryTriggerPlayerGuardRiposte(event.attacker, event.outcome);
      }
    });
    this.restoreEnemyTurnSpeedPreference();
  }

  public getCombatMomentum(): number {
    return this.combatMomentum;
  }

  public getCombatMomentumBonus(): MomentumBonus {
    return evaluateMomentumBonus(this.combatMomentum);
  }

  public setPendingTimedStrikeGrade(grade: TimedStrikeGrade): void {
    this.pendingTimedStrikeGrade = grade;
  }

  public getPendingTimedStrikeGrade(): TimedStrikeGrade {
    return this.pendingTimedStrikeGrade;
  }

  public getEnemyTurnSpeedMode(): 'cinematic' | 'fast' {
    return this.enemyTurnSpeedMultiplier >= 1.35 ? 'fast' : 'cinematic';
  }

  public setEnemyTurnSpeedMode(mode: 'cinematic' | 'fast'): 'cinematic' | 'fast' {
    this.enemyTurnSpeedMultiplier = mode === 'fast' ? 1.5 : 1.0;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('ostrze_enemy_turn_speed_v1', mode);
      }
    } catch {
      // Ignore storage access errors in private/restricted contexts
    }
    return mode;
  }

  public toggleEnemyTurnSpeedMode(): 'cinematic' | 'fast' {
    return this.setEnemyTurnSpeedMode(
      this.getEnemyTurnSpeedMode() === 'cinematic' ? 'fast' : 'cinematic'
    );
  }

  private restoreEnemyTurnSpeedPreference(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const saved = window.localStorage.getItem('ostrze_enemy_turn_speed_v1');
        if (saved === 'fast' || saved === 'cinematic') {
          this.enemyTurnSpeedMultiplier = saved === 'fast' ? 1.5 : 1.0;
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }

  private adjustCombatMomentum(delta: number): void {
    if (!this.combatState.active || delta === 0) return;
    const prevBonus = evaluateMomentumBonus(this.combatMomentum);
    const nextVal = clampMomentum(this.combatMomentum + delta);
    if (nextVal === this.combatMomentum) return;
    this.combatMomentum = nextVal;
    const nextBonus = evaluateMomentumBonus(nextVal);
    if (nextBonus.tier > prevBonus.tier) {
      ostrzeAudio.playMomentumTierUp(nextBonus.tier as 1 | 2);
      if (nextBonus.tier === 2) {
        this.sayHeroCombatBark('momentum_peak', true);
        this.addCombatLog(`⚡ SZAŁ OSTRZA! Pęd Walki na maksimum (+20% obr., +15% kryt, +5% trafienie)!`);
        this.pushFloatingCombatText(
          this.player.x,
          this.player.y,
          this.player.z + 2.35,
          '⚡ SZAŁ OSTRZA!',
          0xfbbf24
        );
        this.onCombatFeedback?.({
          kind: 'momentum_peak',
          headline: '⚡ SZAŁ OSTRZA!',
          subtext: '+20% obrażeń · +15% szansy na kryta',
          screenFlash: 'gold',
          zoomPunch: 0.075
        });
      } else {
        this.addCombatLog(`🔥 PĘD WALKI! (+10% obr., +8% kryt)`);
        this.pushFloatingCombatText(
          this.player.x,
          this.player.y,
          this.player.z + 2.2,
          '🔥 PĘD WALKI!',
          0xfb923c
        );
      }
    }
  }

  private sayHeroCombatBark(trigger: CombatBarkTrigger, force = false): void {
    if (!this.combatState.active) return;
    if (!force && this.lastCombatBarkRound === this.combatState.round) return;
    this.lastCombatBarkRound = this.combatState.round;
    this.player.speechBubbleText = pickCombatBark(trigger);
    this.player.speechBubbleTimer = 2.1;
  }

  private grantKillRushOnEnemyDefeat(killedEnemy: ActorEntity): void {
    ostrzeAudio.playExecutionKill();
    this.onCombatShockwave?.(killedEnemy.x, killedEnemy.y, killedEnemy.z, 'execution');
    const remainingHostiles = this.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
    const pCombat = this.player.combat;
    if (remainingHostiles.length > 0 && pCombat && pCombat.isAlive) {
      const cap = Math.max(pCombat.maxAp + KILL_RUSH_AP_REFUND, pCombat.ap);
      pCombat.ap = Math.min(cap, pCombat.ap + KILL_RUSH_AP_REFUND);
      this.adjustCombatMomentum(2);
      this.sayHeroCombatBark('execution_kill', true);
      this.pushFloatingCombatText(
        this.player.x,
        this.player.y,
        this.player.z + 2.45,
        `⚡ KRWAWY PĘD +${KILL_RUSH_AP_REFUND} AP!`,
        0xfde047
      );
      this.addCombatLog(
        `💀 EGZEKUCJA (${killedEnemy.recipe.name})! Krwawy Pęd zwraca +${KILL_RUSH_AP_REFUND} AP!`
      );
      this.onCombatFeedback?.({
        kind: 'execution_kill',
        headline: `💀 EGZEKUCJA! +${KILL_RUSH_AP_REFUND} AP`,
        subtext: `${killedEnemy.recipe.name} pada — atakuj dalej!`,
        screenFlash: 'gold',
        zoomPunch: 0.11,
        hitStopSec: 0.1,
        shakeMs: 240,
        shakeIntensity: 5.6
      });
    } else {
      this.onCombatFeedback?.({
        kind: 'execution_kill',
        headline: '⚔️ OSTATNI CIOS!',
        subtext: `${killedEnemy.recipe.name} pokonany`,
        screenFlash: 'gold',
        zoomPunch: 0.115,
        hitStopSec: 0.105,
        shakeMs: 250,
        shakeIntensity: 5.8
      });
    }
  }

  public notifyPlayerStatusCured(statusId: string): void {
    markPlayerStatusCured(this.combatStatusSession, statusId, this.combatState.round);
  }

  public getActiveOstrzeState(): OstrzeGameState | null {
    return this.activeOstrzeState;
  }

  public getTelegraphedIntent(enemyId: string): BossTelegraphKind | null {
    return this.combatAiSession.telegraphedIntentByEnemy[enemyId] ?? null;
  }

  public doesEnemyTelegraphBreakGuard(enemyId: string): boolean {
    const intent = this.combatAiSession.telegraphedIntentByEnemy[enemyId];
    if (!intent) return false;
    const isPhase2 = Boolean(this.combatAiSession.phase2TriggeredByEnemy[enemyId]);
    const isChallenge = getOstrzeDifficulty(this.activeOstrzeState) === 'challenge';
    return doesTelegraphBreakPlayerGuard(intent, isPhase2, isChallenge);
  }

  public getEnemyPanicTurns(enemyId: string): number {
    return Math.max(0, this.combatAiSession.panickedTurnsByEnemy[enemyId] ?? 0);
  }

  public isEnemyPackTacticsActive(enemy: ActorEntity): boolean {
    if (!this.combatState.active || !enemy.combat?.isHostile || !enemy.combat.isAlive) return false;
    const originId = resolveEnemyOriginId(enemy.id, enemy.recipe.name);
    const enemyDef = originId ? ORIGIN_DATA.enemies.find((e) => e.id === originId) : undefined;
    const archetype = resolveEnemyArchetype(originId, enemyDef, enemy.combat.difficulty);
    if (archetype !== 'predator') return false;
    const predatorPositions = this.npcs
      .filter((n) => {
        if (!n.combat?.isHostile || !n.combat.isAlive) return false;
        const oid = resolveEnemyOriginId(n.id, n.recipe.name);
        const def = oid ? ORIGIN_DATA.enemies.find((e) => e.id === oid) : undefined;
        return resolveEnemyArchetype(oid, def, n.combat.difficulty) === 'predator';
      })
      .map((n) => ({ x: n.tileX, y: n.tileY }));
    return evaluatePackTacticsBonus({
      archetype,
      playerPos: { x: this.player.tileX, y: this.player.tileY },
      livingPredatorPositions: predatorPositions
    }).active;
  }

  private isTileNearActiveOilBarrel(x: number, y: number): boolean {
    for (const prop of this.map.props) {
      if (this.detonatedOilBarrelIds.has(prop.id)) continue;
      if (!isOilBarrelProp(prop)) continue;
      if (Math.hypot(prop.x - x, prop.y - y) <= OIL_BARREL_BLAST_RADIUS) {
        return true;
      }
    }
    return false;
  }

  private tryRoutLastPanickedEnemy(enemy: ActorEntity): boolean {
    if (!enemy.combat?.isHostile || !enemy.combat.isAlive) return false;
    const originId = resolveEnemyOriginId(enemy.id, enemy.recipe.name);
    const enemyDef = originId ? ORIGIN_DATA.enemies.find((e) => e.id === originId) : undefined;
    const archetype = resolveEnemyArchetype(originId, enemyDef, enemy.combat.difficulty);
    const isBoss = resolveBossArchetypeId(enemy.id, enemy.recipe.name, originId) !== null;
    if (isMoraleImmuneEnemy(originId, enemy.recipe.name, isBoss)) return false;
    if (!isHumanSmartEnemy(originId, enemy.recipe.name, archetype)) return false;
    const livingHostiles = this.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
    if (livingHostiles.length !== 1 || livingHostiles[0].id !== enemy.id) return false;
    const hpRatio = enemy.combat.maxHp > 0 ? enemy.combat.hp / enemy.combat.maxHp : 1;
    if (hpRatio > MORALE_LAST_STAND_HP_RATIO) return false;

    enemy.combat.hp = 0;
    enemy.combat.isAlive = false;
    this.checkAndRecordEnemyKill(enemy, originId);
    this.addCombatLog(`🏃 ${enemy.recipe.name} rzuca broń i ucieka w panice z pola bitwy!`);
    this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 2.1, '🏃 UCIECZKA!', 0xfbbf24);
    this.completeCombatVictory(`Zwycięstwo! ${enemy.recipe.name} uciekł w popłochu.`);
    return true;
  }

  public getActiveBossStatus(): {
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
    if (!this.combatState.active) return null;
    for (const npc of this.npcs) {
      if (!npc.combat?.isHostile || !npc.combat.isAlive) continue;
      const originId = resolveEnemyOriginId(npc.id, npc.recipe.name);
      const bossId = resolveBossArchetypeId(npc.id, npc.recipe.name, originId);
      if (!bossId) continue;
      const profile = BOSS_PROFILES[bossId];
      const phase: 1 | 2 = this.combatAiSession.phase2TriggeredByEnemy[npc.id] ? 2 : 1;
      const telegraphKind = this.getTelegraphedIntent(npc.id);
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

  public checkAndTriggerBossPhase2(enemy: ActorEntity): boolean {
    if (!this.combatState.active || !enemy.combat?.isHostile || !enemy.combat.isAlive) {
      return false;
    }
    const originId = resolveEnemyOriginId(enemy.id, enemy.recipe.name);
    const bossId = resolveBossArchetypeId(enemy.id, enemy.recipe.name, originId);
    if (
      !shouldTriggerBossPhase2({
        bossId,
        hp: enemy.combat.hp,
        maxHp: enemy.combat.maxHp,
        alreadyTriggered: Boolean(this.combatAiSession.phase2TriggeredByEnemy[enemy.id])
      }) ||
      !bossId
    ) {
      return false;
    }

    this.combatAiSession.phase2TriggeredByEnemy[enemy.id] = true;
    const profile = BOSS_PROFILES[bossId];
    this.addCombatLog(`🔥 FAZA II — ${enemy.recipe.name} (${profile.phase2Name}): ${profile.phase2Bark}`);
    this.pushFloatingCombatText(
      enemy.x,
      enemy.y,
      enemy.z + 2.35,
      `🔥 FAZA II: ${profile.phase2Name}!`,
      0xf59e0b
    );

    const tryBossPhaseBlink = (logMsg: string, floatText: string, colorHex: number): void => {
      const blinkDest = findBossPhaseShiftTile({
        bossPos: { x: enemy.tileX, y: enemy.tileY },
        playerPos: { x: this.player.tileX, y: this.player.tileY },
        mapWidth: this.map.width,
        mapHeight: this.map.height,
        isWalkable: (tx, ty) => this.isTileWalkable(tx, ty, enemy.id)
      });
      if (blinkDest) {
        enemy.tileX = blinkDest.x;
        enemy.tileY = blinkDest.y;
        enemy.x = blinkDest.x + 0.5;
        enemy.y = blinkDest.y + 0.5;
        enemy.z = this.map.tiles[blinkDest.y]?.[blinkDest.x]?.z ?? enemy.z;
        this.addCombatLog(logMsg);
        this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 2.0, floatText, colorHex);
      }
    };

    if (bossId === 'basior') {
      this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] =
        (this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] ?? 0) + 2;
      this.spawnBossReinforcements(enemy, 'wilk');
    } else if (bossId === 'herszt_zbojcow') {
      enemy.combat.defending = true;
      this.combatAiSession.telegraphCooldownUntilRound[enemy.id] = this.combatState.round;
      this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.9, '🛡️ ŻELAZNA GARDA', 0x4da6ff);
    } else if (bossId === 'pradawny_topielec') {
      const isBurning = this.getEnemyBurnTurns(enemy.id) > 0;
      const heal = computeTopielecPhase2Heal(enemy.combat.maxHp, isBurning);
      enemy.combat.hp = Math.min(enemy.combat.maxHp, enemy.combat.hp + heal);
      this.addCombatLog(
        isBurning
          ? `🔥 Podpalenie osłabia Regenerację Mułu Topielca (tylko +${heal} HP)!`
          : `🌿 Pradawny Topielec wchłania bagno (+${heal} HP)!`
      );
      this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, `+${heal} HP`, 0x4ade80);
    } else if (bossId === 'dowodca_oblawy') {
      enemy.combat.defending = true;
      this.combatAiSession.telegraphCooldownUntilRound[enemy.id] = this.combatState.round;
      this.spawnBossReinforcements(enemy, 'zwiadowca');
    } else if (bossId === 'zmora_kopalni') {
      this.combatAiSession.telegraphCooldownUntilRound[enemy.id] = this.combatState.round;
      tryBossPhaseBlink(
        '👻 Zmora przenika przez cień Gwiezdnego Żelaza, zrywając zwarcie!',
        '👻 PRZESKOK!',
        0xc084fc
      );
    } else if (bossId === 'pelnomocnik_rdzenia') {
      ostrzeAudio.playStarGlassShatterSfx(1.2);
      this.combatAiSession.telegraphCooldownUntilRound[enemy.id] = this.combatState.round;
      this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] =
        (this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] ?? 0) + 2;
      tryBossPhaseBlink(
        '✨ Pełnomocnik Rdzenia przechodzi przez impuls rezonansu szkła (+2 AP w kolejnej turze)!',
        '⚡ PRZECIĄŻENIE!',
        0x38bdf8
      );
    } else if (bossId === 'kustosz_krypty') {
      ostrzeAudio.playStarGlassShatterSfx(1.0);
      enemy.combat.defending = true;
      this.combatAiSession.telegraphCooldownUntilRound[enemy.id] = this.combatState.round;
      this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, '🛡️ SZKLANY PANCERZ', 0x7dd3fc);
    } else if (bossId === 'setnik_hauk') {
      ostrzeAudio.playMusketVolleySfx(3);
      enemy.combat.defending = true;
      this.combatAiSession.telegraphCooldownUntilRound[enemy.id] = this.combatState.round;
      this.spawnBossReinforcements(enemy, 'zwiadowca');
      this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, '💥 SALWA ZAPOROWA!', 0xf97316);
    } else if (bossId === 'kapitan_fortu') {
      ostrzeAudio.playMusketVolleySfx(2);
      enemy.combat.defending = true;
      this.combatAiSession.telegraphCooldownUntilRound[enemy.id] = this.combatState.round;
      this.spawnBossReinforcements(enemy, 'zwiadowca');
      this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, '🛡️ OBRONA WYŁOMU!', 0x60a5fa);
    } else if (bossId === 'kapitan_weszycieli') {
      this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] =
        (this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] ?? 0) + 2;
      this.combatAiSession.telegraphCooldownUntilRound[enemy.id] = this.combatState.round;
      this.spawnBossReinforcements(enemy, 'zwiadowca');
      this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, '🚨 OBŁAWA!', 0xfbbf24);
    } else if (bossId === 'niespiacy_straznik') {
      ostrzeAudio.playVortexPulseSfx(0.9);
      enemy.combat.defending = true;
      this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] =
        (this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] ?? 0) + 2;
      this.combatAiSession.telegraphCooldownUntilRound[enemy.id] = this.combatState.round;
      this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, '🔇 CISZA PAŁACOWA!', 0xa78bfa);
    } else if (bossId === 'straznik_czarnego_szkla') {
      ostrzeAudio.playStarGlassShatterSfx(1.25);
      this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] =
        (this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] ?? 0) + 2;
      this.combatAiSession.telegraphCooldownUntilRound[enemy.id] = this.combatState.round;
      tryBossPhaseBlink(
        '🪞 Strażnik Czarnego Szkła załamuje światło i znika za odbiciem (+2 AP)!',
        '🪞 ODBICIE TAFLI!',
        0x818cf8
      );
    } else if (bossId === 'korsarz_wrakow') {
      ostrzeAudio.playMusketVolleySfx(2);
      enemy.combat.defending = true;
      this.combatAiSession.telegraphCooldownUntilRound[enemy.id] = this.combatState.round;
      this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.95, '⚓ ABORDAŻ!', 0x38bdf8);
    } else if (bossId === 'istota_wir') {
      ostrzeAudio.playVortexPulseSfx(1.35);
      this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] =
        (this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] ?? 0) + 2;
      this.combatAiSession.telegraphCooldownUntilRound[enemy.id] = this.combatState.round;
      const isBurning = this.getEnemyBurnTurns(enemy.id) > 0;
      const vortexHeal = Math.max(
        3,
        Math.round(enemy.combat.maxHp * (isBurning ? 0.05 : 0.1))
      );
      enemy.combat.hp = Math.min(enemy.combat.maxHp, enemy.combat.hp + vortexHeal);
      this.addCombatLog(
        `🌀 Istota czerpie z Bramy Wiru (+${vortexHeal} HP, +2 AP w kolejnej turze) i rozdziera przestrzeń!`
      );
      tryBossPhaseBlink(
        '🌀 Istota zza Gwiazd przenika przez szczelinę Wiru!',
        `🌀 ROZDARCIE WIRU (+${vortexHeal} HP)`,
        0x38bdf8
      );
    }

    this.onBossPhase2Triggered?.({
      bossId,
      bossName: enemy.recipe.name,
      phase2Name: profile.phase2Name,
      bark: profile.phase2Bark,
      summary: profile.phase2Summary
    });
    return true;
  }

  private spawnBossReinforcements(boss: ActorEntity, kind: 'wilk' | 'zwiadowca'): void {
    const count = getReinforcementSpawnCount(getOstrzeDifficulty(this.activeOstrzeState));
    const tiles = findBossReinforcementTiles({
      count,
      bossPos: { x: boss.tileX, y: boss.tileY },
      playerPos: { x: this.player.tileX, y: this.player.tileY },
      mapWidth: this.map.width,
      mapHeight: this.map.height,
      isWalkable: (tx, ty) => this.isTileWalkable(tx, ty)
    });
    if (tiles.length === 0) return;

    const baseDef = ORIGIN_DATA.enemies.find((e) =>
      kind === 'wilk' ? e.id === 'wilk' : e.id === 'bandyta' || e.id === 'klusownik'
    );
    const maxHp = Math.max(8, Math.round((baseDef?.hp ?? 18) * BOSS_REINFORCEMENT_HP_RATIO));
    const maxAp = baseDef?.ap ?? 6;

    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i];
      const spawnId = `enemy_posilek_${kind}_${this.combatState.round}_${i + 1}`;
      if (this.npcs.some((n) => n.id === spawnId)) continue;
      const name = kind === 'wilk' ? 'Młody Wilk (Posiłek)' : 'Zwiadowca Obławy (Posiłek)';
      const z = this.map.tiles[tile.y]?.[tile.x]?.z ?? 0;
      const newActor: ActorEntity = {
        ...boss,
        id: spawnId,
        x: tile.x + 0.5,
        y: tile.y + 0.5,
        z,
        tileX: tile.x,
        tileY: tile.y,
        direction: deltaToDirection8(this.player.tileX - tile.x, this.player.tileY - tile.y),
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
      this.npcs.push(newActor);
      if (this.combatState.active && !this.combatState.participantIds.includes(spawnId)) {
        this.combatState.participantIds.push(spawnId);
      }
      this.pushFloatingCombatText(
        newActor.x,
        newActor.y,
        newActor.z + 2.0,
        kind === 'wilk' ? '🐺 POSIŁEK!' : '🏹 POSIŁEK!',
        0xfbbf24
      );
    }
    this.addCombatLog(
      kind === 'wilk'
        ? `🐺 ${tiles.length === 1 ? 'Z lasu wybiega wilk' : 'Z lasu wybiegają 2 wilki'} (ruszą od następnej rundy)!`
        : `🏹 ${tiles.length === 1 ? 'Przybywa zwiadowca obławy' : 'Przybywa 2 zwiadowców obławy'} (ruszą od następnej rundy)!`
    );
  }

  public resetCombatTacticalSessions(): void {
    const ch = this.activeOstrzeState?.character;
    if (ch) {
      const activeCombatStatusIds = new Set<string>([
        'strach',
        'zamroczenie',
        'ogluszenie',
        'oslepienie',
        'rozkojarzenie',
        'spowolnienie',
        'podpalenie'
      ]);
      for (const id of Object.keys(this.combatStatusSession.activeTurns)) {
        activeCombatStatusIds.add(id);
        if (id === 'zatrucie') activeCombatStatusIds.add('trucizna');
      }
      ch.effects = ch.effects.filter((e) => !activeCombatStatusIds.has(e.id));
    }
    this.combatAiSession = createCombatAiSessionState();
    this.combatStatusSession = createCombatStatusSessionState();
    this.enemyBurnTurns.clear();
    this.enemyBleedTurns.clear();
    this.feintUsedRound = -1;
    this.riposteUsedRound = -1;
    this.maneuverCooldownUntilRound = 0;
    this.artifactCooldownUntilRound.clear();
    this.clearCombatArtifactEffects();
    this.combatMomentum = 0;
    this.pendingTimedStrikeGrade = 'none';
    this.lastCombatBarkRound = -1;
    this.detonatedOilBarrelIds.clear();
    this.pendingPlayerFeintActive = false;
    this.pendingNextTurnBonusAp = 0;
    this.pendingPlayerHitBonusPct = 0;
    this.pendingPlayerCritBonusPct = 0;
    this.pendingPlayerGuardBreakApPenalty = 0;
    this.turnExpiredStatusHitPenaltyPct = 0;
  }

  public applyEnemyBurn(enemyId: string, turns = 2): void {
    const prev = this.enemyBurnTurns.get(enemyId) ?? 0;
    this.enemyBurnTurns.set(enemyId, Math.max(prev, turns));
  }

  public getEnemyBurnTurns(enemyId: string): number {
    return this.enemyBurnTurns.get(enemyId) ?? 0;
  }

  public applyEnemyBleed(enemyId: string, turns = 2): void {
    const prev = this.enemyBleedTurns.get(enemyId) ?? 0;
    this.enemyBleedTurns.set(enemyId, Math.max(prev, turns));
  }

  public getEnemyBleedTurns(enemyId: string): number {
    return this.enemyBleedTurns.get(enemyId) ?? 0;
  }

  public getPlayerActiveStatusTurns(): Partial<Record<SupportedCombatStatusId, number>> {
    return { ...this.combatStatusSession.activeTurns };
  }

  public getActorVisualStatuses(actorId: string): string[] {
    if (actorId === this.player.id) {
      const result: string[] = [];
      for (const [id, turns] of Object.entries(this.combatStatusSession.activeTurns)) {
        if ((turns ?? 0) > 0) result.push(id);
      }
      return result;
    }
    const enemyStatuses: string[] = [];
    if ((this.enemyBleedTurns.get(actorId) ?? 0) > 0) {
      enemyStatuses.push('krwawienie');
    }
    if ((this.enemyBurnTurns.get(actorId) ?? 0) > 0) {
      enemyStatuses.push('podpalenie');
    }
    return enemyStatuses;
  }

  public isPlayerFeintReady(): boolean {
    return Boolean(
      this.activeOstrzeState?.character?.perks.includes('finta') &&
        this.feintUsedRound !== this.combatState.round
    );
  }

  public isPlayerRiposteReady(): boolean {
    return Boolean(
      this.player.combat?.defending &&
        this.combatState.active &&
        this.riposteUsedRound !== this.combatState.round
    );
  }

  public tickEnemyBurn(enemy: ActorEntity, rng: () => number = Math.random): number {
    const rem = this.enemyBurnTurns.get(enemy.id) ?? 0;
    if (rem <= 0 || !enemy.combat?.isAlive) {
      this.enemyBurnTurns.delete(enemy.id);
      return 0;
    }
    const base = 3 + Math.floor(rng() * 2); // 3–4 fire damage
    const originId = resolveEnemyOriginId(enemy.id, enemy.recipe.name);
    const mult = getEnemyDamageMultiplier(originId, 'ogien', ORIGIN_DATA);
    const dmg = Math.max(1, Math.round(base * mult));
    enemy.combat.hp = Math.max(0, enemy.combat.hp - dmg);
    enemy.damageFlashTimer = 0.24;

    if (rem - 1 <= 0) this.enemyBurnTurns.delete(enemy.id);
    else this.enemyBurnTurns.set(enemy.id, rem - 1);

    this.pushFloatingCombatText(
      enemy.x,
      enemy.y,
      enemy.z + 2.0,
      `🔥 -${dmg} PODPALENIE!`,
      0xff7043
    );
    this.addCombatLog(
      `🔥 Podpalenie zadaje ${dmg} obr. ognia: ${enemy.recipe.name}${mult > 1 ? ` (×${mult} podatność)` : ''}.`
    );

    if (enemy.combat.hp <= 0) {
      enemy.combat.isAlive = false;
      this.enemyBurnTurns.delete(enemy.id);
      this.enemyBleedTurns.delete(enemy.id);
      this.checkAndRecordEnemyKill(enemy, originId);
      this.addCombatLog(`🔥 ${enemy.recipe.name} ginie w płomieniach!`);
      const remainingHostiles = this.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
      if (remainingHostiles.length === 0) {
        this.completeCombatVictory(`Zwycięstwo w walce! Pokonano: ${enemy.recipe.name}.`);
      } else if (this.combatState.selectedTargetId === enemy.id) {
        this.combatState.selectedTargetId = remainingHostiles[0].id;
      }
    } else {
      this.checkAndTriggerBossPhase2(enemy);
    }
    return dmg;
  }

  public tickEnemyBleed(enemy: ActorEntity, rng: () => number = Math.random): number {
    const rem = this.enemyBleedTurns.get(enemy.id) ?? 0;
    if (rem <= 0 || !enemy.combat?.isAlive) {
      this.enemyBleedTurns.delete(enemy.id);
      return 0;
    }
    const dmg = 2 + Math.floor(rng() * 2); // 2–3 bleed damage
    enemy.combat.hp = Math.max(0, enemy.combat.hp - dmg);
    enemy.damageFlashTimer = 0.2;

    if (rem - 1 <= 0) this.enemyBleedTurns.delete(enemy.id);
    else this.enemyBleedTurns.set(enemy.id, rem - 1);

    this.pushFloatingCombatText(
      enemy.x,
      enemy.y,
      enemy.z + 2.05,
      `🩸 -${dmg} KRWAWIENIE!`,
      0xef4444
    );
    this.addCombatLog(`🩸 Krwawienie osłabia ${enemy.recipe.name}: -${dmg} HP.`);

    if (enemy.combat.hp <= 0) {
      enemy.combat.isAlive = false;
      this.enemyBleedTurns.delete(enemy.id);
      this.enemyBurnTurns.delete(enemy.id);
      const originId = resolveEnemyOriginId(enemy.id, enemy.recipe.name);
      this.checkAndRecordEnemyKill(enemy, originId);
      this.addCombatLog(`🩸 ${enemy.recipe.name} wykrwawia się na polu bitwy!`);
      const remainingHostiles = this.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
      if (remainingHostiles.length === 0) {
        this.completeCombatVictory(`Zwycięstwo w walce! Pokonano: ${enemy.recipe.name}.`);
      } else if (this.combatState.selectedTargetId === enemy.id) {
        this.combatState.selectedTargetId = remainingHostiles[0].id;
      }
    } else {
      this.checkAndTriggerBossPhase2(enemy);
    }
    return dmg;
  }

  public isPlayerEquippedMelee(): boolean {
    const weaponId = this.activeOstrzeState?.inventory?.equipped?.bron;
    const weapon = weaponId ? ORIGIN_DATA.items.find((it) => it.id === weaponId) : undefined;
    if (!weapon?.skill) return true;
    return weapon.skill !== 'strzelecka' && weapon.skill !== 'proch';
  }

  private tryTriggerPlayerGuardRiposte(
    attacker: ActorEntity,
    outcome: Pick<
      import('@ulf/rpg/combatSystem').CombatAttackOutcome,
      'hit' | 'rawDamage' | 'mitigatedByArmor' | 'damageDealt'
    >
  ): void {
    const pCombat = this.player.combat;
    const aCombat = attacker.combat;
    if (!this.combatState.active || !pCombat || !aCombat) return;

    const weaponId = this.activeOstrzeState?.inventory?.equipped?.bron;
    const weapon = weaponId ? ORIGIN_DATA.items.find((it) => it.id === weaponId) : undefined;
    const bonusDmg = this.player.combat?.customDamageBonus ?? 0;
    const avgDmg = (weapon?.damage ? (weapon.damage[0] + weapon.damage[1]) * 0.5 : 5.5) + bonusDmg;
    const dist = Math.hypot(attacker.tileX - this.player.tileX, attacker.tileY - this.player.tileY);
    const maxRiposteRange =
      weapon?.skill === 'drzewcowa' ? SPEAR_RIPOSTE_RANGE_TILES : MELEE_RIPOSTE_RANGE_TILES;

    const riposte = evaluateGuardRiposte({
      playerDefending: Boolean(pCombat.defending),
      playerAlive: pCombat.isAlive,
      playerWeaponIsMelee: this.isPlayerEquippedMelee(),
      attackerAlive: aCombat.isAlive,
      distanceTiles: dist,
      maxRiposteRange,
      currentRound: this.combatState.round,
      riposteUsedRound: this.riposteUsedRound,
      playerBaseAvgDamage: avgDmg,
      outcome
    });
    if (!riposte.triggered) return;

    const riposteOriginId = resolveEnemyOriginId(attacker.id, attacker.recipe.name);
    const riposteDmgType = resolvePlayerWeaponDamageType(this.activeOstrzeState, ORIGIN_DATA);
    const riposteMult = getEnemyDamageMultiplier(riposteOriginId, riposteDmgType, ORIGIN_DATA);
    const attackerSnap = this.getActorCombatant(attacker);
    const riposteRaw = Math.max(1, Math.round(riposte.damage * riposteMult));
    const riposteAfterDt = Math.max(1, riposteRaw - Math.floor(attackerSnap.derived.damageThreshold * 0.5));
    const riposteDmg = Math.max(
      1,
      Math.round(riposteAfterDt * (1 - Math.min(75, attackerSnap.derived.damageResistancePct) / 100))
    );

    this.riposteUsedRound = this.combatState.round;
    aCombat.hp = Math.max(0, aCombat.hp - riposteDmg);
    this.player.attackVariant = 2;
    const riposteDur = this.resolveCombatClipDuration(this.player, 'attack_3', 0.24);
    this.player.attackAnimTimer = riposteDur;
    this.player.attackAnimMaxTimer = riposteDur;
    this.player.attackTargetX = attacker.x;
    this.player.attackTargetY = attacker.y;
    const attackerHitDur = this.resolveCombatClipDuration(attacker, 'hit', 0.22);
    const riposteImpactDelay = riposteDur > 0.28 ? riposteDur * 0.42 : 0;
    this.triggerCombatAttackSwing({
      attacker: this.player,
      target: attacker,
      isProjectile: false,
      isHeavy: true,
      isMiss: false
    });
    if (riposteDur > 0.28) {
      this.combatAnimLockTimer = Math.max(this.combatAnimLockTimer, riposteDur);
    }
    this.scheduleCombatImpact(riposteImpactDelay, () => {
      attacker.hitRecoilTimer = attackerHitDur;
      attacker.hitRecoilMaxTimer = attackerHitDur;
      attacker.hitFromX = this.player.x;
      attacker.hitFromY = this.player.y;
      attacker.damageFlashTimer = 0.22;
      this.onJuicyImpact?.(false);
      ostrzeAudio.playRiposte();
      this.onCombatFeedback?.({
        kind: 'riposte',
        headline: '⚔️ RIPOSTA Z GARDY!',
        subtext: `${attacker.recipe.name} -${riposteDmg} HP`,
        screenFlash: 'steel',
        zoomPunch: 0.04,
        hitStopSec: 0.065,
        shakeMs: 140,
        shakeIntensity: 3.5
      });
    });
    this.adjustCombatMomentum(1);
    this.sayHeroCombatBark('riposte');
    this.pushFloatingCombatText(
      attacker.x,
      attacker.y,
      attacker.z + 2.35,
      `⚔️ RIPOSTA! -${riposteDmg}`,
      0xfde047
    );
    this.addCombatLog(
      `⚔️ RIPOSTA Z GARDY! ${this.player.recipe.name} kontruje ${attacker.recipe.name} za ${riposteDmg} HP.`
    );

    if (aCombat.hp <= 0) {
      aCombat.isAlive = false;
      const originId = resolveEnemyOriginId(attacker.id, attacker.recipe.name);
      this.checkAndRecordEnemyKill(attacker, originId);
      if (this.combatState.activeTurnActorId !== this.player.id) {
        // Carry over Kill Rush +2 AP to the upcoming player turn so round reset does not overwrite it.
        this.pendingNextTurnBonusAp = Math.min(4, this.pendingNextTurnBonusAp + 2);
      }
      this.grantKillRushOnEnemyDefeat(attacker);
      const remainingHostiles = this.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
      if (remainingHostiles.length === 0) {
        this.completeCombatVictory(`Zwycięstwo w walce! Riposta powaliła: ${attacker.recipe.name}.`);
      } else if (this.combatState.selectedTargetId === attacker.id) {
        this.combatState.selectedTargetId = remainingHostiles[0].id;
      }
    } else {
      this.checkAndTriggerBossPhase2(attacker);
    }
  }

  private handleEnemyHitStatusEffects(attacker: ActorEntity): void {
    const originId = resolveEnemyOriginId(attacker.id, attacker.recipe.name);
    const tier = resolveEnemyTacticalTier(
      this.activeCustomSceneId,
      originId,
      attacker.combat?.difficulty
    );
    const budget = TACTICAL_BUDGETS[tier];
    if (!budget.allowStatusEffects) return;

    const enemyDef = originId ? ORIGIN_DATA.enemies.find((e) => e.id === originId) : undefined;
    const damageAttacks = (enemyDef?.attacks ?? []).filter(
      (a) => Array.isArray(a.damage) && a.damage.length >= 2
    );
    const primaryAttack = damageAttacks.reduce<(typeof damageAttacks)[number] | undefined>(
      (best, cur) => {
        if (!best) return cur;
        return (cur.damage?.[1] ?? 0) > (best.damage?.[1] ?? 0) ? cur : best;
      },
      undefined
    );
    const playerStats = this.activeOstrzeState?.character
      ? getStats(this.activeOstrzeState, ORIGIN_DATA)
      : null;

    const effects = primaryAttack?.effects ?? [];
    for (const eff of effects) {
      const mappedStatusId =
        originId === 'zmija_lesna' && eff.id === 'krwawienie' ? 'zatrucie' : eff.id;
      let resistPct = 0;
      if (playerStats) {
        if (mappedStatusId === 'strach') {
          resistPct =
            playerStats.derived.resistStrach +
            Math.max(0, -playerStats.derived.effectDurationStrach);
        } else if (mappedStatusId === 'ogluszenie') {
          resistPct = playerStats.derived.resistOgluszenie;
        } else if (mappedStatusId === 'zamroczenie') {
          resistPct = playerStats.derived.resistZamroczenie + playerStats.derived.resistOgluszenie;
        } else if (mappedStatusId === 'krwawienie') {
          resistPct = playerStats.derived.resistKrwawienie;
        } else if (mappedStatusId === 'rozkojarzenie') {
          resistPct = playerStats.derived.resistRozkojarzenie;
        } else if (mappedStatusId === 'oslepienie') {
          resistPct = playerStats.derived.resistOslepienie;
        }
      }
      const adjustedChance = Math.max(0, eff.chance - resistPct);
      const res = tryApplyPlayerCombatStatus({
        state: this.activeOstrzeState,
        session: this.combatStatusSession,
        statusId: mappedStatusId,
        chancePct: adjustedChance,
        currentRound: this.combatState.round,
        allowStatusEffects: budget.allowStatusEffects,
        sourceName: attacker.recipe.name
      });
      if (
        res.applied &&
        mappedStatusId === 'strach' &&
        playerStats &&
        playerStats.derived.effectDurationStrach < 0
      ) {
        const curTurns = this.combatStatusSession.activeTurns.strach ?? 1;
        if (curTurns > 1) {
          this.combatStatusSession.activeTurns.strach = Math.max(
            1,
            Math.round(curTurns * (1 + playerStats.derived.effectDurationStrach / 100))
          );
        }
      }
      if (res.applied && res.logMessage) {
        this.addCombatLog(res.logMessage);
        if (res.floatingText) {
          this.pushFloatingCombatText(
            this.player.x,
            this.player.y,
            this.player.z + 2.05,
            res.floatingText,
            res.floatingColorHex ?? 0xff453a
          );
        }
      }
    }
  }

  public setNpcMarker(npcId: string, markerText: string | null): void {
    if (markerText) {
      this.persistentMarkers.set(npcId, markerText);
    } else {
      this.persistentMarkers.delete(npcId);
    }
    const npc = this.npcs.find((n) => n.id === npcId);
    if (npc) {
      npc.speechBubbleText = markerText;
      npc.speechBubbleTimer = markerText ? 999 : 0;
    }
  }

  public clearAllNpcMarkers(): void {
    for (const npcId of Array.from(this.persistentMarkers.keys())) {
      this.setNpcMarker(npcId, null);
    }
  }

  public resetSessionLogs(): void {
    this.chronicleEntries.length = 0;
    this.logs.length = 0;
    for (const key of Object.keys(this.combatReports)) {
      delete this.combatReports[key];
    }
    this.activeCombatReportId = null;
  }

  public override startDialogueWithNpc(npcId: string): void {
    if (this.onNpcInteract?.(npcId)) {
      return;
    }
    super.startDialogueWithNpc(npcId);
  }

  public override togglePropInteraction(propId: string): void {
    const prop = this.map.props.find((p) => p.id === propId);
    if (prop?.kind === 'training_dummy') {
      this.onPropReaction?.(prop.id, 'rock');
    } else if (prop?.kind === 'chest') {
      this.onPropReaction?.(prop.id, 'pop');
    }
    if (this.onPropInteract?.(propId)) {
      return;
    }
    if (this.onFallbackPropInteract?.(propId)) {
      return;
    }
    super.togglePropInteraction(propId);
  }

  public override update(dtSeconds: number): void {
    for (const [npcId, markerText] of this.persistentMarkers.entries()) {
      const npc = this.npcs.find((n) => n.id === npcId);
      if (npc) {
        npc.speechBubbleText = markerText;
        npc.speechBubbleTimer = 999;
      }
    }
    super.update(dtSeconds);
    if (this.wasCombatActive && !this.combatState.active) {
      const reportOutcome =
        this.activeCombatReportId && this.combatReports[this.activeCombatReportId]?.outcome;
      const outcome: 'victory' | 'defeat' | 'fled' =
        this.player.combat && (!this.player.combat.isAlive || this.player.combat.hp <= 0)
          ? 'defeat'
          : (reportOutcome || 'victory');
      this.wasCombatActive = false;
      this.resetCombatTacticalSessions();
      if (outcome === 'defeat' && this.activeOstrzeState && breakIronWillSeal(this.activeOstrzeState)) {
        this.addLog(
          '💔 PIECZĘĆ ŻELAZNEJ WOLI ZŁAMANA! Poległeś w walce — możesz dokończyć fabułę, lecz utracono pieczęć Trybu Honorowego.',
          'important'
        );
        this.onIronWillBroken?.();
      }
      this.onCombatEnded?.(outcome);
      return;
    }
    this.wasCombatActive = this.combatState.active;
  }

  /**
   * Synchronizes the 2.5D hero actor's visual loadout and combat pool with Ostrze rules.
   */
  public syncHeroFromOstrze(opts: {
    name: string;
    classId: 'miecz' | 'wlocznia';
    hp: number;
    hpMax: number;
    ap: number;
    hasHunterHood?: boolean;
    headVisual?: string | null;
    torsoVisual?: string;
    mainHandVisual?: string | null;
    offHandVisual?: string | null;
    weaponSkill?: string;
    stats?: ComputedStats;
  }): void {
    this.player.recipe.name = opts.name;
    this.player.recipe.title = opts.classId === 'miecz' ? 'Adept Szkoły Ostrzy (Miecz)' : 'Adept Szkoły Ostrzy (Włócznia)';
    this.player.recipe.equipment = {
      head: opts.headVisual !== undefined ? opts.headVisual : (opts.hasHunterHood ? 'helm_shadow_hood' : null),
      torso: opts.torsoVisual ?? 'torso_przeszywanica',
      cloak: null,
      legs: 'legs_leather_boots',
      mainHand:
        opts.mainHandVisual !== undefined
          ? opts.mainHandVisual
          : opts.classId === 'miecz'
            ? 'weapon_sunblade_longsword'
            : 'weapon_astral_staff',
      offHand: opts.offHandVisual ?? null
    };
    if (this.player.combat) {
      this.player.combat.maxHp = opts.hpMax;
      if (this.combatState.active) {
        this.player.combat.hp = Math.max(1, Math.min(opts.hpMax, this.player.combat.hp));
      } else {
        this.player.combat.hp = Math.max(1, Math.min(opts.hpMax, opts.hp));
      }
      this.player.combat.isAlive = true;
      this.player.combat.maxAp = opts.ap;
      if (!this.combatState.active) {
        this.player.combat.ap = opts.ap;
      }

      if (opts.stats) {
        const s = opts.stats;
        const clampProf = (val: number): number => Math.max(60, Math.min(95, Math.round(val)));
        this.player.combat.customArmorBonus = Math.max(0, Math.round(s.derived.armor + s.derived.defense / 4));
        this.player.combat.customDamageBonus = Math.max(
          0,
          Math.floor((s.attributes.sila - 5) / 2) + s.derived.bonusDamage
        );
        const bladesSkill =
          opts.weaponSkill === 'strzelecka'
            ? s.skills.strzelecka
            : opts.weaponSkill === 'proch'
              ? s.skills.proch
              : s.skills.sieczna;
        const bladesHitBonus =
          opts.weaponSkill === 'strzelecka' || opts.weaponSkill === 'proch'
            ? s.derived.rangedHitChance
            : s.derived.meleeHitChance;
        this.player.combat.proficiencies.blades = clampProf(
          55 + bladesSkill * 0.45 + bladesHitBonus
        );
        this.player.combat.proficiencies.runic_staffs = clampProf(
          55 + s.skills.drzewcowa * 0.45 + s.derived.meleeHitChance
        );
        this.player.combat.proficiencies.axes_blunt = clampProf(
          55 + Math.max(s.skills.sieczna, s.skills.drzewcowa) * 0.45 + s.derived.meleeHitChance
        );
        this.player.combat.proficiencies.unarmed_shield = clampProf(
          55 + s.skills.wrecz * 0.45 + s.derived.meleeHitChance
        );
      }
    }
  }

  /**
   * Unified helper to synchronize Ostrze character state + derived stats into the 2.5D hero actor.
   */
  public syncFromOstrzeState(state: OstrzeGameState, data: OriginGameData): void {
    this.activeOstrzeState = state;
    this.applyDifficultyScalingToLoadedEnemies();
    if (!state.character) return;
    const stats = getStats(state, data);
    const eq = state.inventory.equipped;
    const headId = eq.glowa;
    const headVisual =
      headId === 'kaptur_mysliwego'
        ? 'helm_shadow_hood'
        : headId
          ? 'helm_szyszak'
          : null;
    const torsoId = eq.tulow ?? eq.korpus;
    const torsoVisual =
      torsoId === 'kolczuga' || torsoId === 'zbroja_luskowa' || torsoId === 'kirys'
        ? 'torso_slavic_lamellar'
        : torsoId === 'brygantyna' || torsoId === 'skorzana_kurtka'
          ? 'torso_warden_brigandine'
          : 'torso_przeszywanica';
    const weaponItem = eq.bron ? data.items.find((i) => i.id === eq.bron) : undefined;
    const weaponSkill =
      weaponItem?.skill ?? (state.character.classId === 'wlocznia' ? 'drzewcowa' : 'sieczna');
    const mainHandVisual =
      weaponSkill === 'strzelecka' || weaponSkill === 'proch'
        ? 'weapon_hunting_bow'
        : weaponSkill === 'wrecz'
          ? null
          : weaponSkill === 'drzewcowa'
            ? 'weapon_astral_staff'
            : 'weapon_sunblade_longsword';
    const offHandVisual = eq.bron_druga || eq.tarcza ? 'offhand_slavic_shield' : null;

    this.syncHeroFromOstrze({
      name: state.character.name,
      classId: state.character.classId,
      hp: state.character.hp,
      hpMax: stats.derived.hpMax,
      ap: stats.derived.ap,
      headVisual,
      torsoVisual,
      mainHandVisual,
      offHandVisual,
      weaponSkill,
      stats
    });

    if (this.player.combat) {
      const bronId = state.inventory?.equipped?.bron;
      const equippedBron = bronId ? ORIGIN_DATA.items.find((i) => i.id === bronId) : undefined;
      const isRangedBron = equippedBron?.skill === 'proch' || equippedBron?.skill === 'strzelecka';
      if (state.flags.bogdan_ulepszenie_bron && !isRangedBron) {
        this.player.combat.customDamageBonus = (this.player.combat.customDamageBonus ?? 0) + 2;
      }
      if (state.flags.bogdan_gwiezdne_ostrze && !isRangedBron) {
        this.player.combat.customDamageBonus = (this.player.combat.customDamageBonus ?? 0) + 3;
      }
      if (state.flags.bogdan_ulepszenie_pancerz) {
        this.player.combat.customArmorBonus = (this.player.combat.customArmorBonus ?? 0) + 2;
      }
    }
  }

  /**
   * Registers a custom 2.5D scene definition for Ostrze.
   */
  public registerCustomScene(scene: CustomSceneConfig): void {
    this.customScenes.set(scene.id, scene);
  }

  /**
   * Registers dialogue nodes into the engine's dialogue registry.
   */
  public registerDialogues(dialogues: Record<string, DialogueNode>): void {
    Object.assign(DIALOGUE_TREES, dialogues);
  }

  /**
   * Loads a registered Ostrze custom scene by ID, resetting combat/dialogue state.
   */
  public loadCustomScene(sceneId: string): boolean {
    const scene = this.customScenes.get(sceneId);
    if (!scene) {
      return false;
    }

    this.resetRuntimeStateForCustomMap();
    this.resetCombatTacticalSessions();
    this.enemyBaseMaxHp.clear();
    this.countedBestiaryKillActorIds.clear();
    this.persistentMarkers.clear();
    this.wasCombatActive = false;
    this.activeCustomSceneId = sceneId;
    this.sceneLoadNonce += 1;
    this.map = {
      ...scene.map,
      tiles: scene.map.tiles.map((row) => row.map((cell) => ({ ...cell }))),
      props: scene.map.props.map((p) => ({
        ...p,
        isOpen: p.isOpen || Boolean(this.activeOstrzeState?.flags?.[`foraged_${sceneId}_${p.id}`]),
        lootItems: p.lootItems ? [...p.lootItems] : undefined
      })),
      lights: scene.map.lights.map((l) => ({ ...l }))
    };
    this.fov = new FovGridState(this.map.width, this.map.height);

    if (typeof scene.ambientLightIntensity === 'number') {
      this.ambientLightIntensity = scene.ambientLightIntensity;
    }
    if (typeof scene.fogOfWarEnabled === 'boolean') {
      this.fogOfWarEnabled = scene.fogOfWarEnabled;
    }

    const clampedX = Math.max(0, Math.min(this.map.width - 1, scene.spawnX));
    const clampedY = Math.max(0, Math.min(this.map.height - 1, scene.spawnY));
    this.player.tileX = clampedX;
    this.player.tileY = clampedY;
    this.player.x = clampedX + 0.5;
    this.player.y = clampedY + 0.5;
    this.player.z = this.map.tiles[clampedY][clampedX].z;
    this.player.path = [];
    this.player.isMoving = false;
    this.player.speechBubbleText = null;
    this.player.speechBubbleTimer = 0;

    if (scene.actors && scene.actors.length > 0) {
      for (const actor of scene.actors) {
        this.npcs.push({
          ...actor,
          recipe: {
            ...actor.recipe,
            skinTone: { ...actor.recipe.skinTone },
            hairColor: { ...actor.recipe.hairColor },
            equipment: { ...actor.recipe.equipment },
            attributes: { ...actor.recipe.attributes }
          },
          path: [...actor.path],
          combat: actor.combat
            ? {
                ...actor.combat,
                proficiencies: { ...actor.combat.proficiencies },
                lootTable: [...actor.combat.lootTable]
              }
            : undefined
        });
      }
    }

    for (const npc of this.npcs) {
      if (!npc.dialogueId) continue;
      npc.direction = deltaToDirection8(
        this.player.tileX - npc.tileX,
        this.player.tileY - npc.tileY
      );
    }

    injectLoreTracesForScene(sceneId, this.map, clampedX, clampedY, this.npcs);
    this.rebuildPropGrid();
    this.bumpMapRevision();

    if (scene.introLog) {
      this.addLog(scene.introLog, scene.introSeverity ?? 'important');
    }

    this.recomputeFov();
    this.onSceneLoaded?.(sceneId);
    this.applyDifficultyScalingToLoadedEnemies();
    return true;
  }

  public applyDifficultyScalingToLoadedEnemies(): void {
    const profile = getDifficultyProfile(getOstrzeDifficulty(this.activeOstrzeState));
    for (const npc of this.npcs) {
      if (!npc.combat?.isHostile) continue;
      let baseMaxHp = this.enemyBaseMaxHp.get(npc.id);
      if (baseMaxHp === undefined) {
        baseMaxHp = npc.combat.maxHp;
        this.enemyBaseMaxHp.set(npc.id, baseMaxHp);
      }
      const prevMax = Math.max(1, npc.combat.maxHp);
      const hpRatio = Math.min(1, Math.max(0, npc.combat.hp / prevMax));
      const nextMax = Math.max(4, Math.round(baseMaxHp * profile.enemyHpMult));
      if (nextMax !== npc.combat.maxHp) {
        npc.combat.maxHp = nextMax;
        if (npc.combat.isAlive) {
          npc.combat.hp = Math.max(1, Math.round(nextMax * hpRatio));
        }
      }
    }
  }

  public override getActorCombatant(actor: ActorEntity): CombatantSnapshot {
    const base = super.getActorCombatant(actor);
    if (!this.activeCustomSceneId) {
      return base;
    }

    if (actor.id === this.player.id) {
      const diffProfile = getDifficultyProfile(getOstrzeDifficulty(this.activeOstrzeState));
      const hitPenalty =
        getPlayerStatusHitPenaltyPct(this.activeOstrzeState, this.combatStatusSession) +
        this.turnExpiredStatusHitPenaltyPct;
      const mult = this.pendingPlayerAttackMultiplier;
      const feintBonus = this.pendingPlayerFeintActive ? 15 : 0;
      const synergyHitBonus = this.pendingPlayerHitBonusPct;
      const diffHitBonus = diffProfile.playerHitBonusPct;
      const surpriseCritBonus = this.pendingSurpriseAttack ? 15 : 0;
      const synergyCritBonus = this.pendingPlayerCritBonusPct;
      const ostrzeStats = this.activeOstrzeState?.character
        ? getStats(this.activeOstrzeState, ORIGIN_DATA)
        : null;
      const ostrzeCrit = ostrzeStats ? ostrzeStats.derived.critChance : null;
      const nextCrit =
        ostrzeCrit !== null
          ? Math.max(
              base.derived.critChancePct,
              Math.min(75, ostrzeCrit + surpriseCritBonus + synergyCritBonus)
            )
          : Math.min(75, base.derived.critChancePct + surpriseCritBonus + synergyCritBonus);

      // Derive player weapon damage, range, AP cost and armor penetration directly from
      // the equipped Ostrze weapon item (instead of hardcoded visual engine weapons).
      const equippedBronId = this.activeOstrzeState?.inventory?.equipped?.bron;
      const equippedWeapon = equippedBronId
        ? ORIGIN_DATA.items.find((it) => it.id === equippedBronId)
        : undefined;
      const bonusDmg = this.player.combat?.customDamageBonus ?? 0;
      const rawMin = equippedWeapon?.damage
        ? Math.max(1, equippedWeapon.damage[0] + bonusDmg)
        : base.derived.minDamage;
      const rawMax = equippedWeapon?.damage
        ? Math.max(rawMin + 1, equippedWeapon.damage[1] + bonusDmg)
        : base.derived.maxDamage;

      const skill = equippedWeapon?.skill ?? (this.activeOstrzeState?.character?.classId === 'wlocznia' ? 'drzewcowa' : 'sieczna');
      const resolvedMaxRange =
        skill === 'drzewcowa'
          ? 2.2
          : skill === 'strzelecka'
            ? 6.0
            : skill === 'proch'
              ? 5.5
              : 1.5;
      const baseApCost = equippedWeapon?.apCost ?? base.derived.weaponProfile.baseApCost;
      const reloadApPenalty =
        typeof equippedWeapon?.reload?.apCost === 'number' && equippedWeapon.reload.apCost > 0
          ? Math.max(1, Math.min(3, Math.round(equippedWeapon.reload.apCost / 3)))
          : 0;
      const resolvedApCost = baseApCost + reloadApPenalty;
      const baseArmorPen =
        skill === 'proch'
          ? 0.3
          : skill === 'drzewcowa' || skill === 'strzelecka'
            ? 0.15
            : skill === 'sieczna'
              ? 0.1
              : 0.05;
      const weaponPierceBonus =
        typeof equippedWeapon?.armorPierce === 'number'
          ? Math.max(0, equippedWeapon.armorPierce) * 0.04
          : 0;
      const resolvedArmorPen = Math.min(0.75, baseArmorPen + weaponPierceBonus);

      const weaponProfile = equippedWeapon
        ? {
            ...base.derived.weaponProfile,
            label: equippedWeapon.name,
            shortLabel: equippedWeapon.name,
            maxRange: resolvedMaxRange,
            baseApCost: resolvedApCost,
            armorPenetrationRatio: resolvedArmorPen
          }
        : base.derived.weaponProfile;

      const activePh = this.activeOstrzeState?.world.activePhenomenon ?? null;
      const dampPowder = activePh === 'mgla_ciszy' && skill === 'proch';
      const dampPowderHitPenalty = dampPowder ? 35 : 0;
      const dampPowderDmgMult = dampPowder ? 0.75 : 1;

      const minStrPenaltyPerPt = ORIGIN_DATA.rules.combat?.minStrengthPenalty ?? 10;
      const minStrPenalty =
        ostrzeStats && typeof equippedWeapon?.minStrength === 'number'
          ? Math.max(0, equippedWeapon.minStrength - ostrzeStats.attributes.sila) * minStrPenaltyPerPt
          : 0;

      // Apply armor damage-type percentage reduction against the incoming enemy attack
      let armorTypeReductionPct = 0;
      if (ostrzeStats) {
        let incomingType = this.pendingIncomingDamageType;
        if (
          !incomingType &&
          this.combatState.active &&
          this.combatState.activeTurnActorId &&
          this.combatState.activeTurnActorId !== this.player.id
        ) {
          const activeEnemy = this.npcs.find((n) => n.id === this.combatState.activeTurnActorId);
          if (activeEnemy) {
            const eOriginId = resolveEnemyOriginId(activeEnemy.id, activeEnemy.recipe.name);
            const eDef = eOriginId ? ORIGIN_DATA.enemies.find((e) => e.id === eOriginId) : undefined;
            const ePrimary = eDef?.attacks?.reduce((best, cur) => {
              const curMax = cur.damage?.[1] ?? 0;
              const bestMax = best.damage?.[1] ?? 0;
              return curMax > bestMax ? cur : best;
            }, eDef.attacks[0]);
            incomingType = ePrimary?.damageType ?? null;
          }
        }
        if (incomingType) {
          const normIncoming =
            incomingType === 'ciete' ? 'sieczne' : incomingType === 'palne' ? 'ogien' : incomingType;
          armorTypeReductionPct =
            ostrzeStats.derived.reduction[normIncoming] ??
            ostrzeStats.derived.reduction[incomingType] ??
            0;
        }
      }
      const maxReductionPct = ORIGIN_DATA.rules.inventory?.maxReductionPercent ?? 75;
      let effectiveDrPct = Math.min(
        maxReductionPct,
        base.derived.damageResistancePct + armorTypeReductionPct
      );
      const hasZaslona = Boolean(
        this.activeOstrzeState?.character?.effects.some((e) => e.id === 'zaslona')
      );
      if (hasZaslona) {
        // Zasłona Zmierzchu reduces remaining incoming damage by 40% (damageTaken: 0.6)
        effectiveDrPct = Math.min(85, Math.round(100 - (100 - effectiveDrPct) * 0.6));
      }

      const masteryDmgMult = 1 + (ostrzeStats?.derived.masteryDamagePercent ?? 0) / 100;
      const scaledMin = Math.max(1, Math.round(rawMin * mult * dampPowderDmgMult * masteryDmgMult));
      const scaledMax = Math.max(
        scaledMin,
        Math.round(rawMax * mult * dampPowderDmgMult * masteryDmgMult)
      );
      return {
        ...base,
        derived: {
          ...base.derived,
          maxAp: ostrzeStats
            ? Math.max(4, ostrzeStats.derived.ap)
            : (this.player.combat?.maxAp ?? base.derived.maxAp),
          sequence: ostrzeStats ? ostrzeStats.derived.initiative : base.derived.sequence,
          damageResistancePct: effectiveDrPct,
          minDamage: scaledMin,
          maxDamage: scaledMax,
          critChancePct: nextCrit,
          weaponProfile,
          activeProficiency: Math.min(
            98,
            Math.max(
              10,
              base.derived.activeProficiency -
                hitPenalty -
                dampPowderHitPenalty -
                minStrPenalty +
                feintBonus +
                synergyHitBonus +
                diffHitBonus
            )
          )
        }
      };
    }

    const diffProfile = getDifficultyProfile(getOstrzeDifficulty(this.activeOstrzeState));
    const originId = resolveEnemyOriginId(actor.id, actor.recipe.name);
    const enemyDef = originId ? ORIGIN_DATA.enemies.find((e) => e.id === originId) : undefined;
    const archetype = resolveEnemyArchetype(originId, enemyDef, actor.combat?.difficulty);
    const isBossOrVeryHard =
      actor.combat?.difficulty === 'very_hard' ||
      originId === 'upior_nocy' ||
      originId === 'herszt_zbojcow' ||
      originId === 'pelnomocnik' ||
      originId === 'setnik_hauk' ||
      originId === 'niespiacy' ||
      originId === 'straznik_wiru' ||
      originId === 'istota_szklanna';

    const damageAttacks = (enemyDef?.attacks ?? []).filter(
      (a) => Array.isArray(a.damage) && a.damage.length >= 2
    );
    const primaryAttack = isBossOrVeryHard
      ? damageAttacks.reduce<typeof damageAttacks[number] | undefined>(
          (best, cur) => (!best || (cur.damage![1] ?? 0) > (best.damage![1] ?? 0) ? cur : best),
          undefined
        )
      : damageAttacks[0];

    const activePh = this.activeOstrzeState?.world.activePhenomenon ?? null;
    const isStarlessNightWraith =
      activePh === 'noc_bez_gwiazd' &&
      (originId === 'upior' ||
        originId === 'upior_nocy' ||
        originId === 'upior_schodow' ||
        originId === 'zmora_kopalni' ||
        originId === 'blednik');
    const starlessDmgBonus = isStarlessNightWraith ? 2 : 0;
    const starlessHitBonus = isStarlessNightWraith ? 10 : 0;

    const rawMinDamage = primaryAttack
      ? Math.max(1, primaryAttack.damage![0])
      : Math.min(base.derived.minDamage, 6);
    const rawMaxDamage = primaryAttack
      ? Math.max(rawMinDamage + 1, primaryAttack.damage![1])
      : Math.max(rawMinDamage + 1, Math.min(base.derived.maxDamage, 10));
    const minDamage = Math.max(1, Math.round(rawMinDamage * diffProfile.enemyDamageMult)) + starlessDmgBonus;
    const maxDamage = Math.max(minDamage + 1, Math.round(rawMaxDamage * diffProfile.enemyDamageMult) + starlessDmgBonus);

    const critChancePct =
      originId === 'instruktor' ? 5 : isBossOrVeryHard ? 10 : 6;

    const dazed = (actor.combat?.dazedHeadTurns ?? 0) > 0;
    const defending = Boolean(actor.combat?.defending);
    const baseMaxAp =
      (enemyDef?.ap ?? actor.combat?.maxAp ?? 6) + (isBossOrVeryHard ? diffProfile.bossApBonus : 0);
    const maxAp = Math.max(3, baseMaxAp - (dazed ? 2 : 0));

    const activeProficiency = Math.max(
      55,
      Math.min(92, Math.round((primaryAttack?.hit ?? 62) + 12 + starlessHitBonus))
    );

    const evasionPct = enemyDef
      ? Math.min(55, Math.max(5, Math.round(enemyDef.defense * 0.9) + (defending ? 20 : 0)))
      : Math.min(55, base.derived.evasionPct + (defending ? 20 : 0));
    const enemyArmor = enemyDef?.armor ?? 0;
    const damageThreshold = enemyDef
      ? Math.max(0, Math.floor(enemyArmor / 2) + (defending ? 2 : 0))
      : Math.min(6, base.derived.damageThreshold + (defending ? 2 : 0));
    const damageResistancePct = enemyDef
      ? Math.min(60, Math.max(0, enemyArmor * 6 + (defending ? 15 : 0)))
      : Math.min(50, base.derived.damageResistancePct + (defending ? 15 : 0));

    const weaponProfile = {
      ...base.derived.weaponProfile,
      minRange: 1,
      maxRange: archetype === 'ranged_kiter' ? 5 : base.derived.weaponProfile.maxRange,
      label: archetype === 'ranged_kiter' ? 'Łuk myśliwski' : base.derived.weaponProfile.label,
      shortLabel: archetype === 'ranged_kiter' ? 'Łuk' : base.derived.weaponProfile.shortLabel,
      baseApCost: Math.max(4, Math.min(base.derived.weaponProfile.baseApCost, 4)),
      armorPenetrationRatio: Math.min(
        base.derived.weaponProfile.armorPenetrationRatio,
        isBossOrVeryHard ? 0.25 : 0.15
      ),
      critBonus: 0
    };

    return {
      ...base,
      perception: 10,
      derived: {
        ...base.derived,
        sequence: enemyDef?.initiative ?? base.derived.sequence,
        maxAp,
        evasionPct,
        damageThreshold,
        damageResistancePct,
        minDamage,
        maxDamage,
        critChancePct,
        activeProficiency,
        weaponProfile
      }
    };
  }

  protected override planEnemyCombatMove(
    enemy: ActorEntity,
    eSnap: CombatantSnapshot,
    dist: number
  ): EnemyAiMovePlan | null {
    if (!this.activeCustomSceneId || !enemy.combat) {
      return super.planEnemyCombatMove(enemy, eSnap, dist);
    }

    const ec = enemy.combat;
    const moveApCost = ec.crippledLegsTurns > 0 ? 2 : 1;
    if (ec.ap < moveApCost) return null;

    const originId = resolveEnemyOriginId(enemy.id, enemy.recipe.name);
    const enemyDef = originId ? ORIGIN_DATA.enemies.find((e) => e.id === originId) : undefined;
    const archetype = resolveEnemyArchetype(originId, enemyDef, ec.difficulty);
    const isWalkable = (x: number, y: number) => this.isTileWalkable(x, y, enemy.id);
    const smartHuman = isHumanSmartEnemy(originId, enemy.recipe.name, archetype);
    const hasCoverAtTile = (x: number, y: number) =>
      computeActorTacticalCover(x, y, this.map.props, this.detonatedOilBarrelIds).hasCover;
    const isNearOilBarrel = smartHuman
      ? (x: number, y: number) => this.isTileNearActiveOilBarrel(x, y)
      : undefined;

    // Panicked enemy: last wounded human routs cleanly; otherwise retreats up to 2 tiles
    if (this.getEnemyPanicTurns(enemy.id) > 0) {
      if (this.tryRoutLastPanickedEnemy(enemy)) {
        return null;
      }
      const retreatSteps = Math.min(2, Math.floor(ec.ap / moveApCost));
      const retreatTile = findBestRetreatTile({
        enemyPos: { x: enemy.tileX, y: enemy.tileY },
        playerPos: { x: this.player.tileX, y: this.player.tileY },
        mapWidth: this.map.width,
        mapHeight: this.map.height,
        maxSteps: retreatSteps,
        isWalkable
      });
      if (retreatTile) {
        return {
          targetTile: retreatTile,
          maxSteps: retreatSteps,
          logMessage: `😱 ${enemy.recipe.name} cofa się w panice!`
        };
      }
      return null;
    }

    if (archetype === 'ranged_kiter') {
      if (dist <= 1.55) {
        const maxKiteSteps = Math.min(3, Math.floor(ec.ap / moveApCost));
        const kiteTile = findBestKiteTile({
          enemyPos: { x: enemy.tileX, y: enemy.tileY },
          playerPos: { x: this.player.tileX, y: this.player.tileY },
          mapWidth: this.map.width,
          mapHeight: this.map.height,
          maxSteps: maxKiteSteps,
          isWalkable,
          hasCoverAtTile,
          isNearOilBarrel
        });
        if (kiteTile) {
          const intoCover = hasCoverAtTile(kiteTile.x, kiteTile.y);
          return {
            targetTile: kiteTile,
            maxSteps: maxKiteSteps,
            logMessage: intoCover
              ? `🧱 ${enemy.recipe.name} odskakuje za osłonę!`
              : `🏹 ${enemy.recipe.name} odskakuje na dystans!`
          };
        }
        return null;
      }

      if (dist > 5.45) {
        const approachTile = findBestRangedApproachTile({
          enemyPos: { x: enemy.tileX, y: enemy.tileY },
          playerPos: { x: this.player.tileX, y: this.player.tileY },
          mapWidth: this.map.width,
          mapHeight: this.map.height,
          isWalkable,
          hasCoverAtTile,
          isNearOilBarrel
        });
        if (approachTile) {
          return { targetTile: approachTile };
        }
      } else if (ec.ap >= eSnap.derived.weaponProfile.baseApCost + moveApCost) {
        // Already in bow range -> duck behind nearby cover if affordable while keeping shot AP
        const maxCoverSteps = Math.min(
          2,
          Math.floor((ec.ap - eSnap.derived.weaponProfile.baseApCost) / moveApCost)
        );
        const coverTile = findBestArcherCoverTile({
          enemyPos: { x: enemy.tileX, y: enemy.tileY },
          playerPos: { x: this.player.tileX, y: this.player.tileY },
          mapWidth: this.map.width,
          mapHeight: this.map.height,
          maxSteps: maxCoverSteps,
          isWalkable,
          hasCoverAtTile,
          isNearOilBarrel
        });
        if (coverTile) {
          this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 2.0, '🧱 ZA OSŁONĄ!', 0x93c5fd);
          return {
            targetTile: coverTile,
            maxSteps: maxCoverSteps,
            logMessage: `🧱 ${enemy.recipe.name} zajmuje pozycję za osłoną!`
          };
        }
      }
      return null;
    }

    const maxRange = eSnap.derived.weaponProfile.maxRange;
    if (dist > maxRange + 0.45) {
      const allyPositions = this.npcs
        .filter((n) => n.id !== enemy.id && n.combat?.isHostile && n.combat.isAlive)
        .map((n) => ({ x: n.tileX, y: n.tileY }));
      const flankTile = findBestFlankAdjacentTile({
        enemyPos: { x: enemy.tileX, y: enemy.tileY },
        playerPos: { x: this.player.tileX, y: this.player.tileY },
        allyPositions,
        mapWidth: this.map.width,
        mapHeight: this.map.height,
        isWalkable,
        isNearOilBarrel
      });
      if (flankTile) {
        return { targetTile: flankTile };
      }
      return super.planEnemyCombatMove(enemy, eSnap, dist);
    }

    return null;
  }

  protected override chooseEnemyCombatAttack(
    enemy: ActorEntity,
    eSnap: CombatantSnapshot,
    playerSnap: CombatantSnapshot,
    dist: number,
    attacksThisTurn: number
  ): EnemyAiAttackDecision {
    if (!this.activeCustomSceneId || !enemy.combat) {
      return super.chooseEnemyCombatAttack(enemy, eSnap, playerSnap, dist, attacksThisTurn);
    }

    const ec = enemy.combat;
    const originId = resolveEnemyOriginId(enemy.id, enemy.recipe.name);
    const enemyDef = originId ? ORIGIN_DATA.enemies.find((e) => e.id === originId) : undefined;
    const archetype = resolveEnemyArchetype(originId, enemyDef, ec.difficulty);
    const tier = resolveEnemyTacticalTier(this.activeCustomSceneId, originId, ec.difficulty);
    const budget = TACTICAL_BUDGETS[tier];

    if (attacksThisTurn >= budget.maxAttacksPerTurn) {
      return { kind: 'stop' };
    }

    if (
      shouldCautiousEnemyHoldForGuard({
        archetype,
        hp: ec.hp,
        maxHp: ec.maxHp,
        ap: ec.ap,
        attacksThisTurn
      })
    ) {
      return { kind: 'stop' };
    }

    // Grant any Phase II / Rally bonus AP on first action of the turn
    if (attacksThisTurn === 0 && (this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] ?? 0) > 0) {
      ec.ap += this.combatAiSession.bonusNextTurnApByEnemy[enemy.id]!;
      this.combatAiSession.bonusNextTurnApByEnemy[enemy.id] = 0;
    }

    // Apply Panic AP penalty on first action of the turn (and rout if last wounded human)
    if (attacksThisTurn === 0 && this.getEnemyPanicTurns(enemy.id) > 0) {
      if (this.tryRoutLastPanickedEnemy(enemy)) {
        return { kind: 'stop' };
      }
      ec.ap = Math.max(0, ec.ap - MORALE_PANIC_AP_PENALTY);
      ec.defending = false;
    }

    // Handle pending telegraphed boss intent on first action of the turn
    if (attacksThisTurn === 0 && this.combatAiSession.telegraphedIntentByEnemy[enemy.id]) {
      const intent = this.combatAiSession.telegraphedIntentByEnemy[enemy.id]!;
      delete this.combatAiSession.telegraphedIntentByEnemy[enemy.id];

      if (ec.dazedHeadTurns > 0) {
        this.addCombatLog(`💫 Atak specjalny ${enemy.recipe.name} został przerwany przez ogłuszenie!`);
        this.pushFloatingCombatText(
          enemy.x,
          enemy.y,
          enemy.z + 2.0,
          '💫 PRZERWANO!',
          0xffca28
        );
      } else if (intent === 'terror_howl' && ec.ap >= 4) {
        return {
          kind: 'special',
          apCost: 4,
          execute: (rng) => {
            this.addCombatLog(`👻 ${enemy.recipe.name} wydaje mrożące krew w żyłach Wycie!`);
            this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 2.0, '👻 WYCIE!', 0xce93d8);
            if (dist > 2.6) {
              this.addCombatLog('🛡️ Uniknąłeś zasięgu Wycia Otchłani!');
              return;
            }
            const resistStrach = this.activeOstrzeState?.character
              ? getStats(this.activeOstrzeState, ORIGIN_DATA).derived.resistStrach
              : 0;
            const res = tryApplyPlayerCombatStatus({
              state: this.activeOstrzeState,
              session: this.combatStatusSession,
              statusId: 'strach',
              chancePct: Math.max(0, 75 - resistStrach),
              currentRound: this.combatState.round,
              allowStatusEffects: true,
              sourceName: enemy.recipe.name,
              rng
            });
            if (res.applied && res.logMessage) {
              this.addCombatLog(res.logMessage);
              if (res.floatingText) {
                this.pushFloatingCombatText(
                  this.player.x,
                  this.player.y,
                  this.player.z + 2.05,
                  res.floatingText,
                  res.floatingColorHex ?? 0xce93d8
                );
              }
            } else {
              this.addCombatLog(
                resistStrach > 0
                  ? `🛡️ Twoja odporność na Strach (${resistStrach}%) pomogła oprzeć się grozie Wycia!`
                  : '🛡️ Oparłeś się grozie Wycia!'
              );
            }
          }
        };
      } else if (intent === 'predator_leap' && dist <= 3.5 && ec.ap >= 4) {
        // Leap adjacent to player if currently > 1.5 tiles away
        if (dist > 1.55) {
          const leapTile = findBestFlankAdjacentTile({
            enemyPos: { x: enemy.tileX, y: enemy.tileY },
            playerPos: { x: this.player.tileX, y: this.player.tileY },
            allyPositions: [],
            mapWidth: this.map.width,
            mapHeight: this.map.height,
            isWalkable: (tx, ty) => this.isTileWalkable(tx, ty, enemy.id)
          });
          if (leapTile) {
            enemy.tileX = leapTile.x;
            enemy.tileY = leapTile.y;
            enemy.x = leapTile.x + 0.5;
            enemy.y = leapTile.y + 0.5;
            enemy.z = this.map.tiles[leapTile.y]?.[leapTile.x]?.z ?? enemy.z;
          }
        }
        const breaksGuard = doesTelegraphBreakPlayerGuard(
          'predator_leap',
          Boolean(this.combatAiSession.phase2TriggeredByEnemy[enemy.id]),
          getOstrzeDifficulty(this.activeOstrzeState) === 'challenge'
        );
        let scale = playerSnap.combat.defending ? 0.65 : 1.25;
        if (playerSnap.combat.defending && breaksGuard && this.player.combat) {
          this.player.combat.defending = false;
          this.pendingPlayerGuardBreakApPenalty = 1;
          scale = 1.2;
          ostrzeAudio.playGuardBreak();
          this.addCombatLog(`💥 ${enemy.recipe.name} PRZEŁAMUJE TWOJĄ GARDĘ Skokiem (-1 AP w kolejnej turze)!`);
          this.pushFloatingCombatText(this.player.x, this.player.y, this.player.z + 2.2, '💥 PRZEŁAMANA GARDA!', 0xef4444);
        } else if (playerSnap.combat.defending) {
          this.addCombatLog('🛡️ Twoja Garda amortyzuje Skok z Rozszarpaniem Basiora!');
        }
        return {
          kind: 'attack',
          mode: 'power',
          apCostOverride: 4,
          damageRangeOverride: [
            Math.max(2, Math.round(eSnap.derived.minDamage * scale)),
            Math.max(4, Math.round(eSnap.derived.maxDamage * scale))
          ],
          labelOverride: 'Skok z Rozszarpaniem'
        };
      } else if (intent === 'bog_surge' && ec.ap >= 4) {
        return {
          kind: 'special',
          apCost: 4,
          execute: (rng) => {
            this.addCombatLog(`☠️ ${enemy.recipe.name} uwalnia trującą Bagienną Falę!`);
            this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 2.0, '☠️ BAGIENNA FALA!', 0x4ade80);
            if (dist > 2.4) {
              this.addCombatLog('🛡️ Wyszłaś/Wyszedłeś poza zasięg Bagiennej Fali!');
              return;
            }
            const rawDmg = playerSnap.combat.defending ? 4 : 7;
            if (this.player.combat) {
              this.player.combat.hp = Math.max(1, this.player.combat.hp - rawDmg);
              this.player.combat.crippledLegsTurns = Math.max(this.player.combat.crippledLegsTurns, 1);
              if (this.activeOstrzeState?.character) {
                this.activeOstrzeState.character.hp = this.player.combat.hp;
              }
            }
            this.pushFloatingCombatText(this.player.x, this.player.y, this.player.z + 2.1, `-${rawDmg} ☠️`, 0x4ade80);
            const res = tryApplyPlayerCombatStatus({
              state: this.activeOstrzeState,
              session: this.combatStatusSession,
              statusId: 'zatrucie',
              chancePct: 80,
              currentRound: this.combatState.round,
              allowStatusEffects: true,
              sourceName: enemy.recipe.name,
              rng
            });
            if (res.applied && res.logMessage) {
              this.addCombatLog(res.logMessage);
            }
          }
        };
      } else if (intent === 'rally_order' && ec.ap >= 3) {
        return {
          kind: 'special',
          apCost: 3,
          execute: () => {
            let buffed = 0;
            for (const ally of this.npcs) {
              if (!ally.combat?.isHostile || !ally.combat.isAlive) continue;
              this.combatAiSession.bonusNextTurnApByEnemy[ally.id] =
                (this.combatAiSession.bonusNextTurnApByEnemy[ally.id] ?? 0) + 2;
              if (ally.id !== enemy.id) buffed++;
            }
            this.addCombatLog(
              `🎺 ${enemy.recipe.name} wydaje Rozkaz Natarcia (+2 AP w kolejnej turze dla oddziału: ${buffed + 1})!`
            );
            this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 2.1, '🎺 NATARCIE (+2 AP)!', 0xfbbf24);
          }
        };
      } else if (intent === 'astral_rift' && dist <= 2.6 && ec.ap >= 4) {
        const breaksGuard = doesTelegraphBreakPlayerGuard(
          'astral_rift',
          Boolean(this.combatAiSession.phase2TriggeredByEnemy[enemy.id]),
          getOstrzeDifficulty(this.activeOstrzeState) === 'challenge'
        );
        let scale = playerSnap.combat.defending ? 0.75 : 1.4;
        if (playerSnap.combat.defending && breaksGuard && this.player.combat) {
          this.player.combat.defending = false;
          this.pendingPlayerGuardBreakApPenalty = 1;
          scale = 1.3;
          ostrzeAudio.playGuardBreak();
          this.addCombatLog(`💥 ${enemy.recipe.name} PRZEŁAMUJE TWOJĄ GARDĘ Widmowym Rozdarciem (-1 AP)!`);
          this.pushFloatingCombatText(this.player.x, this.player.y, this.player.z + 2.2, '💥 PRZEŁAMANA GARDA!', 0xef4444);
        } else if (playerSnap.combat.defending) {
          this.addCombatLog('🛡️ Garda częściowo tłumi Widmowe Rozdarcie!');
        }
        return {
          kind: 'attack',
          mode: 'power',
          apCostOverride: 4,
          damageRangeOverride: [
            Math.max(4, Math.round(eSnap.derived.minDamage * scale)),
            Math.max(7, Math.round(eSnap.derived.maxDamage * scale))
          ],
          labelOverride: 'Widmowe Rozdarcie'
        };
      } else if (intent === 'heavy_cleave' && dist <= eSnap.derived.weaponProfile.maxRange + 0.45 && ec.ap >= 4) {
        const breaksGuard = doesTelegraphBreakPlayerGuard(
          'heavy_cleave',
          Boolean(this.combatAiSession.phase2TriggeredByEnemy[enemy.id]),
          getOstrzeDifficulty(this.activeOstrzeState) === 'challenge'
        );
        let scale = playerSnap.combat.defending ? 0.65 : 1.25;
        if (playerSnap.combat.defending && breaksGuard && this.player.combat) {
          this.player.combat.defending = false;
          this.pendingPlayerGuardBreakApPenalty = 1;
          scale = 1.25;
          ostrzeAudio.playGuardBreak();
          this.addCombatLog(`💥 ${enemy.recipe.name} PRZEŁAMUJE TWOJĄ GARDĘ potężnym zamachem (-1 AP)!`);
          this.pushFloatingCombatText(this.player.x, this.player.y, this.player.z + 2.2, '💥 PRZEŁAMANA GARDA!', 0xef4444);
        } else if (playerSnap.combat.defending) {
          this.addCombatLog('🛡️ Twoja Garda amortyzuje telegrafowany zamach bossa!');
        }
        return {
          kind: 'attack',
          mode: 'power',
          apCostOverride: 4,
          damageRangeOverride: [
            Math.max(2, Math.round(eSnap.derived.minDamage * scale)),
            Math.max(4, Math.round(eSnap.derived.maxDamage * scale))
          ],
          labelOverride: 'Telegrafowany Zamach'
        };
      }
    }

    // Ranged kiter cornered in melee falls back to weaker knife strike
    if (archetype === 'ranged_kiter' && dist <= 1.55) {
      if (ec.ap >= 3) {
        return {
          kind: 'attack',
          mode: 'quick',
          apCostOverride: 3,
          damageRangeOverride: [2, 4],
          labelOverride: 'Nóż (zwarcie)'
        };
      }
      return { kind: 'stop' };
    }

    const maxRange = eSnap.derived.weaponProfile.maxRange;
    const baseAttackAp = eSnap.derived.weaponProfile.baseApCost;
    if (dist > maxRange + 0.45 || ec.ap < baseAttackAp) {
      return { kind: 'stop' };
    }

    let mode: CombatAttackMode = 'quick';
    if (budget.allowPowerOrTorso && playerSnap.combat.defending && ec.ap >= baseAttackAp + 1) {
      mode = archetype === 'boss' ? 'power' : 'aimed_torso';
    }

    if (archetype === 'predator' && this.isEnemyPackTacticsActive(enemy)) {
      return {
        kind: 'attack',
        mode,
        damageRangeOverride: [
          Math.max(2, Math.round(eSnap.derived.minDamage * 1.15)),
          Math.max(3, Math.round(eSnap.derived.maxDamage * 1.15))
        ],
        labelOverride: 'Atak Watahy 🐺'
      };
    }

    return {
      kind: 'attack',
      mode,
      labelOverride: archetype === 'ranged_kiter' ? 'Strzał z łuku' : undefined
    };
  }

  protected override onEnemyCombatTurnEnded(enemy: ActorEntity, attacksThisTurn: number): void {
    if (!this.activeCustomSceneId || !enemy.combat) {
      super.onEnemyCombatTurnEnded(enemy, attacksThisTurn);
      return;
    }

    const ec = enemy.combat;
    const originId = resolveEnemyOriginId(enemy.id, enemy.recipe.name);
    const enemyDef = originId ? ORIGIN_DATA.enemies.find((e) => e.id === originId) : undefined;
    const archetype = resolveEnemyArchetype(originId, enemyDef, ec.difficulty);
    const tier = resolveEnemyTacticalTier(this.activeCustomSceneId, originId, ec.difficulty);

    const willGuard = ec.ap >= 2;
    const lowHp = ec.maxHp > 0 && ec.hp / ec.maxHp < 0.4;
    super.onEnemyCombatTurnEnded(enemy, attacksThisTurn);

    this.tickEnemyBurn(enemy);
    if (!ec.isAlive || !this.combatState.active) {
      return;
    }
    this.tickEnemyBleed(enemy);
    if (!ec.isAlive || !this.combatState.active) {
      return;
    }

    if (willGuard && ec.defending && (archetype === 'melee_cautious' || lowHp)) {
      this.addCombatLog(`🛡️ ${enemy.recipe.name} przechodzi w gardę (+20% Unik, +15% DR).`);
      this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 1.9, '🛡️ GARDA', 0x4da6ff);
    }

    // Tick panic duration or trigger panic on last wounded human enemy
    const curPanic = this.getEnemyPanicTurns(enemy.id);
    if (curPanic > 0) {
      this.combatAiSession.panickedTurnsByEnemy[enemy.id] = Math.max(0, curPanic - 1);
    } else {
      const livingHostiles = this.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
      const isBoss = resolveBossArchetypeId(enemy.id, enemy.recipe.name, originId) !== null;
      const hpRatio = ec.maxHp > 0 ? ec.hp / ec.maxHp : 1;
      if (
        livingHostiles.length === 1 &&
        livingHostiles[0].id === enemy.id &&
        hpRatio <= MORALE_LAST_STAND_HP_RATIO &&
        isHumanSmartEnemy(originId, enemy.recipe.name, archetype) &&
        !isMoraleImmuneEnemy(originId, enemy.recipe.name, isBoss)
      ) {
        this.combatAiSession.panickedTurnsByEnemy[enemy.id] = 2;
        ec.defending = false;
        this.addCombatLog(`😱 ${enemy.recipe.name} załamuje się („Zostałem sam... dość!”) — w następnej turze ucieknie!`);
        this.pushFloatingCombatText(enemy.x, enemy.y, enemy.z + 2.0, '😱 PANIKA!', 0xfbbf24);
      }
    }

    const bossArchetypeId = resolveBossArchetypeId(enemy.id, enemy.recipe.name, originId);
    const telegraph = pickBossTelegraphIntent({
      enemyId: enemy.id,
      originId,
      bossArchetypeId,
      archetype: bossArchetypeId ? 'boss' : archetype,
      tier: bossArchetypeId ? 'boss' : tier,
      dazedHeadTurns: ec.dazedHeadTurns,
      currentRound: this.combatState.round,
      session: this.combatAiSession
    });
    if (telegraph) {
      const breaksGuard = this.doesEnemyTelegraphBreakGuard(enemy.id);
      const logMsg = breaksGuard
        ? `${telegraph.logMessage} ⚠️ ŁAMIE GARDĘ — odskocz lub ogłusz!`
        : telegraph.logMessage;
      const floatMsg = breaksGuard
        ? `${telegraph.floatingText} · ŁAMIE GARDĘ!`
        : telegraph.floatingText;
      this.addCombatLog(logMsg);
      this.pushFloatingCombatText(
        enemy.x,
        enemy.y,
        enemy.z + 2.1,
        floatMsg,
        breaksGuard ? 0xf87171 : 0xffca28
      );
    }
  }

  protected override onPlayerCombatTurnStarted(): void {
    if (!this.activeCustomSceneId || !this.player.combat) return;

    this.expireCombatArtifactEffectsForRound();

    const summary = tickPlayerCombatStatuses({
      state: this.activeOstrzeState,
      session: this.combatStatusSession,
      currentRound: this.combatState.round
    });
    this.turnExpiredStatusHitPenaltyPct = summary.expiredTurnHitPenaltyPct;

    for (const log of summary.logs) {
      this.addCombatLog(log);
    }
    for (const ft of summary.floatingTexts) {
      this.pushFloatingCombatText(
        this.player.x,
        this.player.y,
        this.player.z + 2.0,
        ft.text,
        ft.colorHex
      );
    }

    const totalApPenalty = summary.apPenalty + this.pendingPlayerGuardBreakApPenalty;
    this.pendingPlayerGuardBreakApPenalty = 0;
    if (totalApPenalty > 0) {
      this.player.combat.ap = Math.max(1, this.player.combat.ap - totalApPenalty);
    }
    if (this.pendingNextTurnBonusAp > 0) {
      const bonusAp = this.pendingNextTurnBonusAp;
      this.pendingNextTurnBonusAp = 0;
      this.player.combat.ap = Math.min(this.player.combat.maxAp + 2, this.player.combat.ap + bonusAp);
      this.addCombatLog(`⚡ Krwawy Pęd z Riposty: +${bonusAp} AP na początek tury!`);
    }
    if (summary.totalDamage > 0) {
      this.player.combat.hp = Math.max(0, this.player.combat.hp - summary.totalDamage);
      if (this.activeOstrzeState?.character) {
        this.activeOstrzeState.character.hp = this.player.combat.hp;
      }
      if (this.player.combat.hp <= 0) {
        this.handlePlayerDefeated();
      }
    }
  }

  public override performPlayerCombatAttack(
    targetId: string,
    mode?: CombatAttackMode,
    rng?: () => number
  ) {
    if (!this.activeCustomSceneId) {
      return super.performPlayerCombatAttack(targetId, mode, rng);
    }

    const enemy = this.npcs.find((n) => n.id === targetId);
    const originId = enemy ? resolveEnemyOriginId(enemy.id, enemy.recipe.name) : null;
    recordBestiaryEncounter(this.activeOstrzeState, originId);
    const hunterBonus = getHunterLoreBonusDamage(this.activeOstrzeState, originId);
    const hunterCritBonus = getHunterLoreCritBonusPct(this.activeOstrzeState, originId);
    const damageType = resolvePlayerWeaponDamageType(this.activeOstrzeState, ORIGIN_DATA);
    const mult = getEnemyDamageMultiplier(originId, damageType, ORIGIN_DATA);

    const hasFeint = Boolean(
      this.activeOstrzeState?.character?.perks.includes('finta') &&
        this.feintUsedRound !== this.combatState.round
    );
    const wasTargetDefending = Boolean(enemy?.combat?.defending);
    const prevFeintUsedRound = this.feintUsedRound;
    const guardBreak = evaluateGuardBreak({
      targetDefending: wasTargetDefending,
      attackMode: mode,
      isFeint: hasFeint
    });
    if (hasFeint && enemy?.combat) {
      this.pendingPlayerFeintActive = true;
    }
    if (guardBreak.triggered && enemy?.combat) {
      enemy.combat.defending = false;
    }

    const isMelee = this.isPlayerEquippedMelee();
    const synergies = enemy?.combat
      ? evaluateStatusSynergies({
          targetBleeding: this.getEnemyBleedTurns(enemy.id) > 0,
          targetBurning: this.getEnemyBurnTurns(enemy.id) > 0,
          targetDazedOrCrippled:
            (enemy.combat.dazedHeadTurns ?? 0) > 0 || (enemy.combat.crippledLegsTurns ?? 0) > 0,
          isMeleeAttack: isMelee,
          isHeavyOrManeuver: mode === 'power'
        })
      : {
          damageMultiplier: 1,
          hitBonusPct: 0,
          critBonusPct: 0,
          bonusFireDamage: 0,
          extraBurnTurns: 0,
          tags: []
        };

    const isSurprise = this.pendingSurpriseAttack;

    const momentumBonus = evaluateMomentumBonus(this.combatMomentum);
    const executionBonus = enemy?.combat
      ? evaluateExecutionBonus(enemy.combat.hp, enemy.combat.maxHp)
      : { isExecutable: false, damageMultiplier: 1, critBonusPct: 0, tag: null };
    const timedGrade = this.pendingTimedStrikeGrade;
    const timedBonus = getTimedStrikeModifiers(timedGrade);
    const wasEnemyAliveBefore = Boolean(enemy?.combat?.isAlive);

    const rawTacticalMult =
      (isSurprise ? 1.2 : 1) *
      guardBreak.damageMultiplier *
      synergies.damageMultiplier *
      momentumBonus.damageMultiplier *
      executionBonus.damageMultiplier *
      timedBonus.damageMultiplier;
    const cappedMult = capCombatDamageMultiplier(rawTacticalMult, mult);
    const attackDist = enemy
      ? Math.hypot(enemy.tileX - this.player.tileX, enemy.tileY - this.player.tileY)
      : 99;
    const equippedWeaponIdForPenalty = this.activeOstrzeState?.inventory?.equipped?.bron;
    const equippedWeaponForPenalty = equippedWeaponIdForPenalty
      ? ORIGIN_DATA.items.find((it) => it.id === equippedWeaponIdForPenalty)
      : undefined;
    const hasNoMeleePenalty = Boolean(
      (equippedWeaponForPenalty as { noMeleePenalty?: boolean } | undefined)?.noMeleePenalty
    );
    const pointBlankPenalty =
      !isMelee && !hasNoMeleePenalty && attackDist <= RANGED_POINT_BLANK_DIST_TILES
        ? RANGED_POINT_BLANK_HIT_PENALTY_PCT
        : 0;

    this.pendingPlayerAttackMultiplier = cappedMult.finalMult;
    this.pendingPlayerHitBonusPct =
      synergies.hitBonusPct + momentumBonus.hitBonusPct + timedBonus.hitBonusPct - pointBlankPenalty;
    this.pendingPlayerCritBonusPct =
      synergies.critBonusPct +
      momentumBonus.critBonusPct +
      executionBonus.critBonusPct +
      timedBonus.critBonusPct +
      hunterCritBonus;
    let outcome;
    try {
      outcome = super.performPlayerCombatAttack(targetId, mode, rng);
    } finally {
      this.pendingPlayerAttackMultiplier = 1;
      this.pendingPlayerHitBonusPct = 0;
      this.pendingPlayerCritBonusPct = 0;
      this.pendingPlayerFeintActive = false;
      this.pendingTimedStrikeGrade = 'none';
    }

    if (!outcome) {
      // Attack was rejected (out of range / insufficient AP / not player turn):
      // restore pre-attack enemy guard, feint availability, and surprise flag.
      if (guardBreak.triggered && enemy?.combat) {
        enemy.combat.defending = wasTargetDefending;
      }
      this.feintUsedRound = prevFeintUsedRound;
      return null;
    }

    this.pendingSurpriseAttack = false;
    if (hasFeint && enemy?.combat) {
      this.feintUsedRound = this.combatState.round;
      this.addCombatLog(
        guardBreak.triggered
          ? `⚔️ Mistrz finty! Zmyłka przełamuje gardę ${enemy.recipe.name} (+15% trafienia).`
          : `⚔️ Mistrz finty! Pierwszy cios w rundzie (+15% trafienia).`
      );
    }
    if (isSurprise && enemy) {
      this.addCombatLog(
        `⚡ ATAK Z ZASKOCZENIA na ${enemy.recipe.name}! (+20% obrażeń, +15% szansy na kryta)`
      );
      this.pushFloatingCombatText(
        enemy.x,
        enemy.y,
        enemy.z + 2.35,
        '⚡ Z ZASKOCZENIA!',
        0xffd54f
      );
    }

    if (outcome?.hit && enemy?.combat) {
      const momentumGain = Math.min(
        3,
        1 +
          (outcome.critical ? 1 : 0) +
          (guardBreak.triggered ? 1 : 0) +
          (synergies.tags.length > 0 ? 1 : 0) +
          timedBonus.momentumBonus
      );
      this.adjustCombatMomentum(momentumGain);

      if (timedBonus.grade === 'perfect') {
        this.sayHeroCombatBark('perfect_strike');
        this.addCombatLog(`⚡ IDEALNY CIOS! (+15% obrażeń, +15% szansy na kryta)`);
        this.pushFloatingCombatText(
          enemy.x,
          enemy.y,
          enemy.z + 2.65,
          '⚡ IDEALNY CIOS!',
          0xfde047
        );
        this.onCombatFeedback?.({
          kind: 'perfect_strike',
          headline: '⚡ IDEALNY CIOS!',
          subtext: '+15% obrażeń · Mistrzowski rytm',
          screenFlash: 'gold',
          zoomPunch: 0.095,
          hitStopSec: 0.09,
          shakeMs: 210,
          shakeIntensity: 5.0
        });
      } else if (timedBonus.grade === 'good') {
        this.pushFloatingCombatText(
          enemy.x,
          enemy.y,
          enemy.z + 2.4,
          '✨ DOBRY RYTM!',
          0xfbbf24
        );
      }

      if (guardBreak.triggered) {
        enemy.combat.ap = Math.max(0, enemy.combat.ap - guardBreak.apPenalty);
        ostrzeAudio.playGuardBreak();
        this.onCombatShockwave?.(enemy.x, enemy.y, enemy.z, 'guard_break');
        this.sayHeroCombatBark('guard_break');
        this.addCombatLog(
          `💥 PRZEŁAMANIE GARDY na ${enemy.recipe.name}! (+25% obr., -${guardBreak.apPenalty} AP)`
        );
        this.pushFloatingCombatText(
          enemy.x,
          enemy.y,
          enemy.z + 2.45,
          '💥 PRZEŁAMANIE GARDY!',
          0xf59e0b
        );
        this.onCombatFeedback?.({
          kind: 'guard_break',
          headline: '💥 PRZEŁAMANIE GARDY!',
          subtext: `${enemy.recipe.name} traci gardę i -${guardBreak.apPenalty} AP`,
          screenFlash: 'gold',
          zoomPunch: 0.075,
          hitStopSec: 0.075,
          shakeMs: 190,
          shakeIntensity: 4.6
        });
      }

      if (synergies.tags.length > 0) {
        ostrzeAudio.playSynergyProc();
        this.onCombatShockwave?.(enemy.x, enemy.y, enemy.z, 'synergy');
      }

      if (synergies.bonusFireDamage > 0 && enemy.combat.isAlive) {
        enemy.combat.hp = Math.max(0, enemy.combat.hp - synergies.bonusFireDamage);
        outcome.damageDealt += synergies.bonusFireDamage;
        if (synergies.extraBurnTurns > 0) {
          this.applyEnemyBurn(
            enemy.id,
            this.getEnemyBurnTurns(enemy.id) + synergies.extraBurnTurns
          );
        }
        if (enemy.combat.hp <= 0) {
          enemy.combat.isAlive = false;
        }
      }

      if (synergies.tags.length > 0) {
        const tagSummary = synergies.tags.join(' • ');
        this.addCombatLog(`✨ SYNERGIA (${enemy.recipe.name}): ${tagSummary}`);
        this.pushFloatingCombatText(
          enemy.x,
          enemy.y,
          enemy.z + 2.55,
          synergies.tags[0],
          0xfb923c
        );
      }

      if (outcome.critical) {
        const critMastery = grantWeaponMasteryOnCrit(this.activeOstrzeState, ORIGIN_DATA);
        if (critMastery && critMastery.gained > 0) {
          const mLabel = WEAPON_MASTERY_LABELS[critMastery.type]?.name ?? critMastery.type;
          this.addCombatLog(`⚔️ Biegłość (${mLabel}): +${critMastery.gained} (${critMastery.nextLevel}/100) za trafienie krytyczne!`);
        }
      }
      if (outcome.critical && isMelee && enemy.combat.isAlive) {
        this.applyEnemyBleed(enemy.id, 2);
      }

      // Apply weapon on-hit effects from origin/data/items.json (e.g. spowolnienie on crossbows/firearms)
      const hitWeaponId = this.activeOstrzeState?.inventory?.equipped?.bron;
      const hitWeapon = hitWeaponId
        ? ORIGIN_DATA.items.find((it) => it.id === hitWeaponId)
        : undefined;
      if (enemy.combat.isAlive && hitWeapon?.effects && hitWeapon.effects.length > 0) {
        for (const eff of hitWeapon.effects) {
          if (Math.random() * 100 >= eff.chance) continue;
          if (eff.id === 'spowolnienie') {
            enemy.combat.crippledLegsTurns = Math.max(enemy.combat.crippledLegsTurns, 1);
            this.addCombatLog(`🦶 ${hitWeapon.name} spowalnia ${enemy.recipe.name} (1 tura)!`);
            this.pushFloatingCombatText(
              enemy.x,
              enemy.y,
              enemy.z + 2.35,
              '🦶 SPOWOLNIENIE!',
              0x93c5fd
            );
          } else if (eff.id === 'krwawienie') {
            this.applyEnemyBleed(enemy.id, 2);
          } else if (eff.id === 'podpalenie') {
            this.applyEnemyBurn(enemy.id, 2);
          }
        }
      }

      if (hunterBonus > 0 && enemy.combat.isAlive) {
        enemy.combat.hp = Math.max(0, enemy.combat.hp - hunterBonus);
        outcome.damageDealt += hunterBonus;
        if (enemy.combat.hp <= 0) {
          enemy.combat.isAlive = false;
        }
      }

      if (wasEnemyAliveBefore && (!enemy.combat.isAlive || enemy.combat.hp <= 0)) {
        enemy.combat.isAlive = false;
        this.checkAndRecordEnemyKill(enemy, originId);
        this.grantKillRushOnEnemyDefeat(enemy);
        const remainingHostiles = this.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
        if (remainingHostiles.length === 0 && this.combatState.active) {
          this.completeCombatVictory();
        } else if (remainingHostiles.length > 0 && this.combatState.selectedTargetId === enemy.id) {
          this.combatState.selectedTargetId = remainingHostiles[0].id;
        }
      } else {
        this.checkAndRecordEnemyKill(enemy, originId);
        if (enemy.combat.isAlive && enemy.combat.hp > 0) {
          this.checkAndTriggerBossPhase2(enemy);
        }
      }
    }

    if (
      outcome?.hit &&
      (outcome.critical || isSurprise || guardBreak.triggered || timedBonus.grade === 'perfect')
    ) {
      this.onJuicyImpact?.(true);
    }

    if (outcome?.hit && enemy && mult !== 1) {
      const label = getDamageTypeLabel(damageType);
      if (mult < 1) {
        const pct = Math.round((1 - mult) * 100);
        this.addCombatLog(`🛡️ Odporność ${enemy.recipe.name} na ${label} (-${pct}% obr.).`);
        this.pushFloatingCombatText(
          enemy.x,
          enemy.y,
          enemy.z + 2.15,
          `🛡️ ODPORNOŚĆ (${label})`,
          0x90caf9
        );
      } else {
        const pct = Math.round((mult - 1) * 100);
        this.addCombatLog(`🔥 Podatność ${enemy.recipe.name} na ${label} (+${pct}% obr.)!`);
        this.pushFloatingCombatText(
          enemy.x,
          enemy.y,
          enemy.z + 2.15,
          `🔥 PODATNOŚĆ (+${pct}%)!`,
          0xffab40
        );
      }
    }

    return outcome;
  }

  public getActorCoverInfo(actor: ActorEntity): TacticalCoverInfo {
    return computeActorTacticalCover(
      actor.tileX,
      actor.tileY,
      this.map.props,
      this.detonatedOilBarrelIds
    );
  }

  public getCombatMoveTilePreview(
    destX: number,
    destY: number,
    moveApCost: number
  ): CombatMoveTilePreview | null {
    if (!this.combatState.active || !this.player.combat?.isAlive) return null;
    const playerSnap = this.getActorCombatant(this.player);
    const mode = this.combatState.selectedAttackMode;
    const attackApCost =
      mode === 'power'
        ? playerSnap.derived.weaponProfile.baseApCost + 1
        : playerSnap.derived.weaponProfile.baseApCost;
    const dangerTiles: Array<{ x: number; y: number }> = [];
    for (const npc of this.npcs) {
      if (!npc.combat?.isHostile || !npc.combat.isAlive) continue;
      const intent = this.getTelegraphedIntent(npc.id);
      if (!intent) continue;
      const tiles = getTelegraphThreatTiles(
        npc.tileX,
        npc.tileY,
        intent,
        this.map.width,
        this.map.height
      );
      for (const t of tiles) dangerTiles.push(t);
    }

    return buildMoveTilePreview({
      destX,
      destY,
      moveApCost,
      availableAp: this.player.combat.ap,
      attackApCost,
      weaponMaxRange: playerSnap.derived.weaponProfile.maxRange,
      enemies: this.npcs.map((n) => ({
        id: n.id,
        name: n.recipe.name,
        tileX: n.tileX,
        tileY: n.tileY,
        isHostile: Boolean(n.combat?.isHostile),
        isAlive: Boolean(n.combat?.isAlive)
      })),
      props: this.map.props,
      detonatedBarrelIds: this.detonatedOilBarrelIds,
      telegraphDangerTiles: dangerTiles,
      checkFlankFromDest: (dx, dy, enemySnap) => {
        const enemy = this.npcs.find((n) => n.id === enemySnap.id);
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

  public getCombatEnemyHoverPreview(
    enemyId: string,
    modeOverride?: CombatAttackMode
  ): CombatEnemyHoverPreview | null {
    if (!this.combatState.active || !this.player.combat?.isAlive) return null;
    const target = this.npcs.find(
      (n) => n.id === enemyId && n.combat?.isHostile && n.combat.isAlive
    );
    if (!target || !target.combat) return null;

    const mode = modeOverride ?? this.combatState.selectedAttackMode;
    const playerSnap = this.getActorCombatant(this.player);
    const guardBreak = evaluateGuardBreak({
      targetDefending: Boolean(target.combat.defending),
      attackMode: mode
    });
    const rawEnemySnap = this.getActorCombatant(target);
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
    const dist = Math.hypot(target.tileX - this.player.tileX, target.tileY - this.player.tileY);
    const maxRange = playerSnap.derived.weaponProfile.maxRange;
    const inRange = dist <= maxRange + 0.45;

    const basePreview = computeAttackPreview(
      playerSnap,
      enemySnap,
      inRange ? dist : Math.min(dist, maxRange),
      mode
    );

    const originId = resolveEnemyOriginId(target.id, target.recipe.name);
    const damageType = resolvePlayerWeaponDamageType(this.activeOstrzeState, ORIGIN_DATA);
    const typeMult = getEnemyDamageMultiplier(originId, damageType, ORIGIN_DATA);
    const hunterBonus = getHunterLoreBonusDamage(this.activeOstrzeState, originId);
    const isMelee = this.isPlayerEquippedMelee();
    const synergies = evaluateStatusSynergies({
      targetBleeding: this.getEnemyBleedTurns(target.id) > 0,
      targetBurning: this.getEnemyBurnTurns(target.id) > 0,
      targetDazedOrCrippled:
        (target.combat.dazedHeadTurns ?? 0) > 0 || (target.combat.crippledLegsTurns ?? 0) > 0,
      isMeleeAttack: isMelee,
      isHeavyOrManeuver: mode === 'power'
    });
    const momentum = evaluateMomentumBonus(this.combatMomentum);
    const execution = evaluateExecutionBonus(target.combat.hp, target.combat.maxHp);
    const flanking = this.evaluatePlayerFlanking(target);
    const flankingDmgMult = inRange && flanking.active ? 1.2 : 1;
    const rawTacticalMult =
      guardBreak.damageMultiplier *
      synergies.damageMultiplier *
      momentum.damageMultiplier *
      execution.damageMultiplier *
      flankingDmgMult;
    const cappedPreview = capCombatDamageMultiplier(rawTacticalMult, typeMult);
    const totalMult = cappedPreview.finalMult;
    const equippedWeaponForPreview = this.activeOstrzeState?.inventory?.equipped?.bron
      ? ORIGIN_DATA.items.find((it) => it.id === this.activeOstrzeState?.inventory?.equipped?.bron)
      : undefined;
    const pointBlankPenalty =
      !isMelee &&
      !equippedWeaponForPreview?.noMeleePenalty &&
      dist <= RANGED_POINT_BLANK_DIST_TILES
        ? RANGED_POINT_BLANK_HIT_PENALTY_PCT
        : 0;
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
          (inRange && flanking.active ? 15 : 0) -
          pointBlankPenalty
      )
    );

    const synergyIcons = collectCompactSynergyIcons({
      executable: execution.isExecutable,
      guardBreak: guardBreak.triggered,
      bleedSynergy: this.getEnemyBleedTurns(target.id) > 0 && isMelee,
      burnFlare: this.getEnemyBurnTurns(target.id) > 0 && mode === 'power',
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
      this.activeOstrzeState?.character &&
      typeof equippedWeaponForPreview?.minStrength === 'number'
    ) {
      const curStr = getStats(this.activeOstrzeState, ORIGIN_DATA).attributes.sila;
      const strShortfall = Math.max(0, equippedWeaponForPreview.minStrength - curStr);
      if (strShortfall > 0) {
        const strPen = strShortfall * (ORIGIN_DATA.rules.combat?.minStrengthPenalty ?? 10);
        synergyIcons.push(`⚠️ Za niska Siła -${strPen}%`);
      }
    }

    let approachTile: { x: number; y: number } | null = null;
    let approachApCost = 0;
    if (!inRange) {
      const apPerStep = this.player.combat.crippledLegsTurns > 0 ? 2 : 1;
      const searchR = Math.max(1, Math.ceil(maxRange));
      const candidates: Array<{ x: number; y: number; distToPlayer: number }> = [];
      for (let dy = -searchR; dy <= searchR; dy++) {
        for (let dx = -searchR; dx <= searchR; dx++) {
          const cx = target.tileX + dx;
          const cy = target.tileY + dy;
          if (cx < 0 || cy < 0 || cx >= this.map.width || cy >= this.map.height) continue;
          if (Math.hypot(cx - target.tileX, cy - target.tileY) > maxRange + 0.35) continue;
          if (!this.isTileWalkable(cx, cy, this.player.id)) continue;
          candidates.push({
            x: cx,
            y: cy,
            distToPlayer: Math.hypot(cx - this.player.tileX, cy - this.player.tileY)
          });
        }
      }
      candidates.sort((a, b) => a.distToPlayer - b.distToPlayer);
      let bestPathLen = Infinity;
      for (const cand of candidates.slice(0, 6)) {
        const path = findPathAStar3D(
          {
            width: this.map.width,
            height: this.map.height,
            isWalkable: (tx, ty) => this.isTileWalkable(tx, ty, this.player.id),
            getElevation: (tx, ty) => this.map.tiles[ty][tx].z
          },
          { x: this.player.tileX, y: this.player.tileY },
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
      availableAp: this.player.combat.ap,
      approachTile,
      approachApCost,
      synergyIcons,
      modeLabel
    });
  }

  public buildCombatHudActionPreview(
    action: CombatHudHoverAction | null
  ): CombatHudActionPreview | null {
    if (!action || !this.combatState.active || !this.player.combat?.isAlive) return null;

    if (action.kind === 'attack_mode') {
      const targetId =
        this.combatState.selectedTargetId ??
        this.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive)?.id;
      if (!targetId) return null;
      return { kind: 'attack_mode', mode: action.mode, targetId };
    }

    if (action.kind === 'barrel') {
      const barrel =
        this.map.props.find(
          (p) => p.id === action.barrelId && !this.detonatedOilBarrelIds.has(p.id)
        ) ?? this.findNearbyOilBarrel();
      if (!barrel) return null;
      const blast = buildBarrelBlastPreview({
        barrel,
        playerPos: { x: this.player.tileX, y: this.player.tileY },
        actors: this.npcs.map((n) => ({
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
      const target = this.npcs.find(
        (n) => n.id === action.targetId && n.combat?.isHostile && n.combat.isAlive
      );
      if (!target) return null;
      const st = this.getWeaponManeuverState(target.id);
      const spatial = buildManeuverSpatialPreview({
        maneuver: st.maneuver,
        canUse: st.canUse,
        playerPos: { x: this.player.tileX, y: this.player.tileY },
        target: {
          id: target.id,
          name: target.recipe.name,
          tileX: target.tileX,
          tileY: target.tileY,
          isHostile: true,
          isAlive: true
        },
        enemies: this.npcs.map((n) => ({
          id: n.id,
          name: n.recipe.name,
          tileX: n.tileX,
          tileY: n.tileY,
          isHostile: Boolean(n.combat?.isHostile),
          isAlive: Boolean(n.combat?.isAlive)
        })),
        isTileFree: (tx, ty) => this.isTileWalkable(tx, ty)
      });
      const weaponId = this.activeOstrzeState?.inventory?.equipped?.bron;
      const weapon = weaponId ? ORIGIN_DATA.items.find((it) => it.id === weaponId) : undefined;
      const bonusDmg = this.player.combat?.customDamageBonus ?? 0;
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

  public getWeaponManeuverState(targetId?: string | null): {
    maneuver: WeaponManeuverDef;
    cooldownLeft: number;
    canUse: boolean;
    reason: string | null;
  } {
    const maneuver = resolveActiveWeaponManeuver(this.activeOstrzeState, ORIGIN_DATA);
    const cooldownLeft = Math.max(0, this.maneuverCooldownUntilRound - this.combatState.round);
    const pCombat = this.player.combat;
    if (!this.combatState.active || !pCombat || !pCombat.isAlive) {
      return { maneuver, cooldownLeft, canUse: false, reason: 'Tylko w walce' };
    }
    if (
      (this.combatState.activeTurnActorId !== null &&
        this.combatState.activeTurnActorId !== this.player.id) ||
      this.isSequentialEnemyTurnActive
    ) {
      return { maneuver, cooldownLeft, canUse: false, reason: 'Tura wroga' };
    }
    if (cooldownLeft > 0) {
      return { maneuver, cooldownLeft, canUse: false, reason: `Odnowienie: ${cooldownLeft} t.` };
    }
    if (this.isCombatAnimationLocked()) {
      return { maneuver, cooldownLeft: 0, canUse: false, reason: 'Trwa animacja' };
    }
    if (pCombat.ap < maneuver.apCost) {
      return { maneuver, cooldownLeft: 0, canUse: false, reason: `Wymaga ${maneuver.apCost} AP` };
    }
    const target = this.npcs.find(
      (n) => n.id === (targetId ?? this.combatState.selectedTargetId) && n.combat?.isHostile && n.combat.isAlive
    );
    if (!target) {
      return { maneuver, cooldownLeft: 0, canUse: false, reason: 'Wybierz cel' };
    }
    const dist = Math.hypot(target.tileX - this.player.tileX, target.tileY - this.player.tileY);
    if (dist > maneuver.rangeTiles) {
      return { maneuver, cooldownLeft: 0, canUse: false, reason: 'Cel poza zasięgiem' };
    }
    return { maneuver, cooldownLeft: 0, canUse: true, reason: null };
  }

  public performPlayerWeaponManeuver(
    targetId?: string | null,
    rng: () => number = Math.random
  ): { ok: boolean; damage: number; secondaryDamage: number; message: string } {
    const target = this.npcs.find(
      (n) => n.id === (targetId ?? this.combatState.selectedTargetId) && n.combat?.isHostile && n.combat.isAlive
    );
    const st = this.getWeaponManeuverState(target?.id ?? null);
    if (!st.canUse || !target || !target.combat || !this.player.combat) {
      this.pendingTimedStrikeGrade = 'none';
      return { ok: false, damage: 0, secondaryDamage: 0, message: st.reason ?? 'Manewr niedostępny' };
    }

    const { maneuver } = st;
    const pCombat = this.player.combat;
    pCombat.ap = Math.max(0, pCombat.ap - maneuver.apCost);
    pCombat.defending = false;
    this.maneuverCooldownUntilRound = this.combatState.round + maneuver.cooldownRounds;

    const weaponId = this.activeOstrzeState?.inventory?.equipped?.bron;
    const weapon = weaponId ? ORIGIN_DATA.items.find((it) => it.id === weaponId) : undefined;
    const customDamageBonus = pCombat.customDamageBonus ?? 0;
    const baseMin = (weapon?.damage?.[0] ?? 4) + customDamageBonus;
    const baseMax = (weapon?.damage?.[1] ?? 7) + customDamageBonus;
    const rawRoll = baseMin + Math.floor(rng() * Math.max(1, baseMax - baseMin + 1));
    const damageType = resolvePlayerWeaponDamageType(this.activeOstrzeState, ORIGIN_DATA);
    const originId = resolveEnemyOriginId(target.id, target.recipe.name);
    recordBestiaryEncounter(this.activeOstrzeState, originId);
    const hunterBonus = getHunterLoreBonusDamage(this.activeOstrzeState, originId);
    const hunterCritBonus = getHunterLoreCritBonusPct(this.activeOstrzeState, originId);
    const mult = getEnemyDamageMultiplier(originId, damageType, ORIGIN_DATA);
    const targetCover = this.getActorCoverInfo(target);
    const isRangedManeuver = maneuver.id === 'strzal_w_sciegno' || maneuver.id === 'huk_zaporowy';
    const coverMult = isRangedManeuver && targetCover.hasCover ? 0.85 : 1;
    const guardBreak = evaluateGuardBreak({
      targetDefending: Boolean(target.combat.defending),
      isWeaponManeuver: true
    });
    if (guardBreak.triggered) {
      target.combat.defending = false;
      target.combat.ap = Math.max(0, target.combat.ap - guardBreak.apPenalty);
      ostrzeAudio.playGuardBreak();
      this.onCombatShockwave?.(target.x, target.y, target.z, 'guard_break');
    }
    const synergies = evaluateStatusSynergies({
      targetBleeding: this.getEnemyBleedTurns(target.id) > 0,
      targetBurning: this.getEnemyBurnTurns(target.id) > 0,
      targetDazedOrCrippled:
        (target.combat.dazedHeadTurns ?? 0) > 0 || (target.combat.crippledLegsTurns ?? 0) > 0,
      isMeleeAttack: !isRangedManeuver,
      isHeavyOrManeuver: true
    });
    if (synergies.tags.length > 0) {
      ostrzeAudio.playSynergyProc();
      this.onCombatShockwave?.(target.x, target.y, target.z, 'synergy');
    }
    const momentumBonus = evaluateMomentumBonus(this.combatMomentum);
    const executionBonus = evaluateExecutionBonus(target.combat.hp, target.combat.maxHp);
    const timedBonus = getTimedStrikeModifiers(this.pendingTimedStrikeGrade);
    this.pendingTimedStrikeGrade = 'none';

    const playerCritBase = this.activeOstrzeState?.character
      ? getStats(this.activeOstrzeState, ORIGIN_DATA).derived.critChance
      : 8;
    const maneuverCritChancePct = Math.min(
      85,
      playerCritBase +
        hunterCritBonus +
        momentumBonus.critBonusPct +
        executionBonus.critBonusPct +
        timedBonus.critBonusPct +
        synergies.critBonusPct
    );
    const maneuverCritRoll = rng() * 100;
    const isManeuverCrit = maneuverCritRoll < maneuverCritChancePct;
    const critMult = isManeuverCrit ? 1.45 : 1;

    const rawManeuverTacticalMult =
      maneuver.damageMultiplier *
      guardBreak.damageMultiplier *
      synergies.damageMultiplier *
      momentumBonus.damageMultiplier *
      executionBonus.damageMultiplier *
      timedBonus.damageMultiplier;
    const cappedManeuverMult = capCombatDamageMultiplier(rawManeuverTacticalMult, mult);
    const activePhForManeuver = this.activeOstrzeState?.world.activePhenomenon ?? null;
    const dampPowderMult =
      activePhForManeuver === 'mgla_ciszy' && weapon?.skill === 'proch' ? 0.75 : 1;
    const targetSnapForManeuver = this.getActorCombatant(target);
    const playerSnapForManeuver = this.getActorCombatant(this.player);
    const armorPen = playerSnapForManeuver.derived.weaponProfile.armorPenetrationRatio ?? 0.1;
    const effectiveDt = Math.max(
      0,
      Math.round(targetSnapForManeuver.derived.damageThreshold * (1 - armorPen))
    );
    const effectiveDrPct = Math.min(75, Math.max(0, targetSnapForManeuver.derived.damageResistancePct));
    const preArmorDmg = Math.max(
      1,
      Math.round(rawRoll * cappedManeuverMult.finalMult * coverMult * critMult * dampPowderMult) +
        hunterBonus
    );
    const mitigatedDmg = Math.max(
      1,
      Math.round(Math.max(1, preArmorDmg - effectiveDt) * (1 - effectiveDrPct / 100))
    );

    const finalDmg = mitigatedDmg + synergies.bonusFireDamage;

    // Canonical firearm misfire & tactical fear/smoke effects (origin/src/systems/combat/firearm.js)
    if (isOriginFirearm(weapon) && this.activeOstrzeState) {
      const misfirePct = computeFirearmMisfireChance(this.activeOstrzeState, ORIGIN_DATA, weapon);
      if (rng() * 100 < misfirePct) {
        this.player.combat.ap = Math.max(0, this.player.combat.ap - maneuver.apCost);
        this.addCombatLog(`💥 Niewypał! ${weapon.name} zacięła się (${misfirePct}% ryzyka) — tracisz ${maneuver.apCost} AP.`);
        this.pushFloatingCombatText(this.player.x, this.player.y, this.player.z + 2.1, '💥 NIEWYPAŁ!', 0xf97316);
        return { ok: true, damage: 0, secondaryDamage: 0, message: `Niewypał (${weapon.name}).` };
      }
      const { fear, smoke } = getFirearmTacticalProps(weapon);
      if (fear > 0) {
        for (const enemy of this.npcs) {
          if (enemy.combat?.isHostile && enemy.combat.isAlive) {
            enemy.combat.ap = Math.max(1, enemy.combat.ap - 1);
          }
        }
      }
      if (smoke > 0 && rng() * 100 < smoke) {
        this.player.combat.defending = true;
        this.addCombatLog('💨 Kłąb dymu prochowego spowija twoją pozycję (Garda).');
      }
    }

    // Trigger full kinetic 1:1 3D attack animation (variant 3 for heavy maneuvers) + Impact Frame sync
    this.player.direction = deltaToDirection8(
      target.tileX - this.player.tileX,
      target.tileY - this.player.tileY
    );
    this.player.attackVariant = 2;
    const maneuverAttackDur = this.resolveCombatClipDuration(this.player, 'attack_3', 0.26);
    this.player.attackAnimTimer = maneuverAttackDur;
    this.player.attackAnimMaxTimer = maneuverAttackDur;
    this.player.attackTargetX = target.x;
    this.player.attackTargetY = target.y;

    const maneuverIsProjectile = /bow|luk|łuk|crossbow|kusza/.test(
      (this.player.recipe.equipment?.mainHand ?? '').toLowerCase()
    );
    const maneuverDist = Math.hypot(target.x - this.player.x, target.y - this.player.y);
    const maneuverImpactDelay = maneuverIsProjectile
      ? Math.min(0.45, Math.max(0.16, maneuverDist * 0.055))
      : maneuverAttackDur > 0.28
        ? maneuverAttackDur * 0.42
        : 0;
    const targetHitDur = this.resolveCombatClipDuration(target, 'hit', 0.22);
    const willKillTarget = target.combat.hp - finalDmg <= 0;
    const targetDeathDur = willKillTarget
      ? this.resolveCombatClipDuration(target, 'death', 0.55)
      : 0;

    this.triggerCombatAttackSwing({
      attacker: this.player,
      target,
      isProjectile: maneuverIsProjectile,
      isHeavy: true,
      isMiss: false
    });

    if (maneuverAttackDur > 0.28 || maneuverIsProjectile) {
      this.combatAnimLockTimer = Math.max(
        this.combatAnimLockTimer,
        Math.max(maneuverAttackDur, maneuverImpactDelay + targetDeathDur * 0.65)
      );
    }

    this.scheduleCombatImpact(maneuverImpactDelay, () => {
      target.hitRecoilTimer = targetHitDur;
      target.hitRecoilMaxTimer = targetHitDur;
      target.hitFromX = this.player.x;
      target.hitFromY = this.player.y;
      target.damageFlashTimer = 0.26;
      if (willKillTarget) {
        target.deathAnimTimer = targetDeathDur;
        ostrzeAudio.playFinisherImpact(true);
      } else if (isManeuverCrit) {
        ostrzeAudio.playFinisherImpact(false);
      }
    });

    if (synergies.extraBurnTurns > 0) {
      this.applyEnemyBurn(target.id, this.getEnemyBurnTurns(target.id) + synergies.extraBurnTurns);
    }

    target.combat.hp = Math.max(0, target.combat.hp - finalDmg);
    if (target.combat.hp <= 0) {
      target.combat.isAlive = false;
    } else {
      this.checkAndTriggerBossPhase2(target);
    }
    this.checkAndRecordEnemyKill(target, originId);

    const maneuverMomentumGain = Math.min(
      3,
      1 +
        (guardBreak.triggered ? 1 : 0) +
        (synergies.tags.length > 0 ? 1 : 0) +
        timedBonus.momentumBonus
    );
    this.adjustCombatMomentum(maneuverMomentumGain);

    let secondaryDamage = 0;
    let secondaryKilled: ActorEntity | null = null;
    let extraNote = '';

    if (maneuver.id === 'ciecie_lukiem') {
      // Bleed on primary + cleave 1 adjacent living hostile
      this.applyEnemyBleed(target.id, 2);
      const secondary = this.npcs.find(
        (n) =>
          n.id !== target.id &&
          n.combat?.isHostile &&
          n.combat.isAlive &&
          Math.hypot(n.tileX - this.player.tileX, n.tileY - this.player.tileY) <= 1.9
      );
      if (secondary && secondary.combat) {
        const secOrigin = resolveEnemyOriginId(secondary.id, secondary.recipe.name);
        const secMult = getEnemyDamageMultiplier(secOrigin, damageType, ORIGIN_DATA);
        const secSnap = this.getActorCombatant(secondary);
        const secRaw = Math.max(1, Math.round(rawRoll * maneuver.damageMultiplier * 0.7 * secMult));
        const secAfterDt = Math.max(1, secRaw - Math.round(secSnap.derived.damageThreshold * (1 - armorPen)));
        secondaryDamage = Math.max(
          1,
          Math.round(secAfterDt * (1 - Math.min(75, secSnap.derived.damageResistancePct) / 100))
        );
        secondary.combat.hp = Math.max(0, secondary.combat.hp - secondaryDamage);
        secondary.hitRecoilTimer = 0.2;
        secondary.hitRecoilMaxTimer = 0.2;
        secondary.hitFromX = this.player.x;
        secondary.hitFromY = this.player.y;
        secondary.damageFlashTimer = 0.24;
        if (secondary.combat.hp <= 0) {
          secondary.combat.isAlive = false;
          this.checkAndRecordEnemyKill(secondary, secOrigin);
          secondaryKilled = secondary;
        } else {
          this.checkAndTriggerBossPhase2(secondary);
        }
        this.pushFloatingCombatText(
          secondary.x,
          secondary.y,
          secondary.z + 2.1,
          `-${secondaryDamage} ⚔️`,
          0xff8a65
        );
        extraNote = ` + cięcie w ${secondary.recipe.name} (-${secondaryDamage})`;
      } else {
        extraNote = ' + Krwawienie!';
      }
    } else if (maneuver.id === 'pchniecie_zaporowe') {
      target.combat.ap = Math.max(0, target.combat.ap - 1);
      if (target.combat.isAlive) {
        const kb = computeKnockbackTile(
          this.player.tileX,
          this.player.tileY,
          target.tileX,
          target.tileY,
          (tx, ty) => {
            if (tx <= 0 || ty <= 0 || tx >= this.map.width - 1 || ty >= this.map.height - 1) return false;
            const cell = this.map.tiles[ty]?.[tx];
            if (!cell || !cell.walkable) return false;
            const occupied =
              (this.player.tileX === tx && this.player.tileY === ty) ||
              this.npcs.some((n) => n.combat?.isAlive !== false && n.tileX === tx && n.tileY === ty);
            if (occupied) return false;
            return !this.map.props.some(
              (p) =>
                p.blocksMovement &&
                !this.detonatedOilBarrelIds.has(p.id) &&
                tx >= p.x &&
                tx < p.x + Math.max(1, p.sizeX) &&
                ty >= p.y &&
                ty < p.y + Math.max(1, p.sizeY)
            );
          }
        );
        if (kb) {
          target.tileX = kb.x;
          target.tileY = kb.y;
          target.x = kb.x + 0.5;
          target.y = kb.y + 0.5;
          target.z = this.map.tiles[kb.y]?.[kb.x]?.z ?? target.z;
          target.path = [];
          extraNote = ' (odepchnięty, -1 AP)';
        } else {
          extraNote = ' (-1 AP)';
        }
      }
    } else if (maneuver.id === 'strzal_w_sciegno') {
      target.combat.crippledLegsTurns = Math.max(target.combat.crippledLegsTurns, 2);
      extraNote = ' (Okaleczenie nóg 2 t.)';
    } else if (maneuver.id === 'huk_zaporowy') {
      const targetOriginId = resolveEnemyOriginId(target.id, target.recipe.name);
      const targetDef = targetOriginId ? ORIGIN_DATA.enemies.find((e) => e.id === targetOriginId) : undefined;
      const targetImmune = (targetDef as { immune?: string[] } | undefined)?.immune ?? [];
      const targetResist = (targetDef as { effectResist?: Record<string, number> } | undefined)?.effectResist ?? {};
      const fearBlocked = targetImmune.includes('strach') || (targetResist.strach ?? 0) >= 100;
      const stunBlocked = targetImmune.includes('ogluszenie') || (targetResist.ogluszenie ?? 0) >= 100;
      if (!fearBlocked) {
        target.combat.ap = Math.max(0, target.combat.ap - 1);
      }
      if (!stunBlocked) {
        target.combat.dazedHeadTurns = Math.max(target.combat.dazedHeadTurns, 1);
      }
      extraNote =
        fearBlocked && stunBlocked
          ? ' (odporny na Strach i Oszołomienie)'
          : fearBlocked
            ? ' (Oszołomienie! Odporny na Strach)'
            : stunBlocked
              ? ' (Strach -1 AP! Odporny na Oszołomienie)'
              : ' (Strach i Oszołomienie!)';
    } else {
      target.combat.ap = Math.max(0, target.combat.ap - 1);
      extraNote = ' (-1 AP)';
    }

    this.onJuicyImpact?.(true);
    if (isManeuverCrit) {
      ostrzeAudio.playCombatSfx('crit');
      extraNote += ' + KRYT!';
    }
    if (timedBonus.grade === 'perfect') {
      this.sayHeroCombatBark('perfect_strike');
      this.pushFloatingCombatText(
        target.x,
        target.y,
        target.z + 2.85,
        '⚡ IDEALNY MANEWR!',
        0xfde047
      );
      extraNote += ' + Idealny Rytm!';
      this.onCombatFeedback?.({
        kind: 'perfect_strike',
        headline: `⚡ IDEALNY ${maneuver.shortLabel.toUpperCase()}!`,
        subtext: `- ${finalDmg} HP · +15% obrażeń`,
        screenFlash: 'gold',
        zoomPunch: 0.1,
        hitStopSec: 0.09,
        shakeMs: 220,
        shakeIntensity: 5.2
      });
    } else {
      this.onCombatFeedback?.({
        kind: guardBreak.triggered ? 'guard_break' : 'crit',
        headline: guardBreak.triggered ? '💥 PRZEŁAMANIE GARDY!' : `${maneuver.icon} ${maneuver.name.toUpperCase()}!`,
        subtext: `${target.recipe.name} -${finalDmg} HP`,
        screenFlash: 'gold',
        zoomPunch: 0.075,
        hitStopSec: 0.065,
        shakeMs: 185,
        shakeIntensity: 4.5
      });
    }
    if (guardBreak.triggered) {
      this.pushFloatingCombatText(
        target.x,
        target.y,
        target.z + 2.55,
        '💥 PRZEŁAMANIE GARDY!',
        0xf59e0b
      );
      extraNote += ' + Przełamanie Gardy!';
    }
    if (synergies.tags.length > 0) {
      this.pushFloatingCombatText(
        target.x,
        target.y,
        target.z + 2.75,
        synergies.tags[0],
        0xfb923c
      );
      extraNote += ` + ${synergies.tags.join(', ')}`;
    }
    this.pushFloatingCombatText(
      target.x,
      target.y,
      target.z + 2.3,
      `${maneuver.icon} -${finalDmg}`,
      0xffd54f
    );
    const msg = `${maneuver.icon} ${maneuver.name} w ${target.recipe.name}: -${finalDmg} HP${extraNote}`;
    this.addCombatLog(msg);

    if (!target.combat.isAlive) {
      this.grantKillRushOnEnemyDefeat(target);
    } else {
      // Apply weapon on-hit effects on surviving maneuver target (e.g. spowolnienie)
      if (weapon?.effects && weapon.effects.length > 0) {
        for (const eff of weapon.effects) {
          if (rng() * 100 >= eff.chance) continue;
          if (eff.id === 'spowolnienie') {
            target.combat.crippledLegsTurns = Math.max(target.combat.crippledLegsTurns, 1);
            this.addCombatLog(`🦶 ${weapon.name} spowalnia ${target.recipe.name} (1 tura)!`);
          } else if (eff.id === 'krwawienie') {
            this.applyEnemyBleed(target.id, 2);
          } else if (eff.id === 'podpalenie') {
            this.applyEnemyBurn(target.id, 2);
          }
        }
      }
      if (secondaryKilled) {
        this.grantKillRushOnEnemyDefeat(secondaryKilled);
      }
    }

    // Check if all enemies died, otherwise re-target if selected target fell
    const remainingHostiles = this.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
    if (remainingHostiles.length === 0) {
      this.completeCombatVictory();
    } else if (
      !this.combatState.selectedTargetId ||
      !remainingHostiles.some((n) => n.id === this.combatState.selectedTargetId)
    ) {
      this.combatState.selectedTargetId = remainingHostiles[0].id;
    }

    return { ok: true, damage: finalDmg, secondaryDamage, message: msg };
  }

  private clearCombatArtifactEffects(): void {
    const ch = this.activeOstrzeState?.character;
    if (ch && this.artifactEffectExpiresAtRound.size > 0) {
      ch.effects = ch.effects.filter((e) => !this.artifactEffectExpiresAtRound.has(e.id));
    }
    this.artifactEffectExpiresAtRound.clear();
  }

  private expireCombatArtifactEffectsForRound(): void {
    const ch = this.activeOstrzeState?.character;
    if (!ch || this.artifactEffectExpiresAtRound.size === 0) return;
    const round = this.combatState.round;
    for (const [effId, expiresAt] of Array.from(this.artifactEffectExpiresAtRound.entries())) {
      if (round >= expiresAt) {
        this.artifactEffectExpiresAtRound.delete(effId);
        ch.effects = ch.effects.filter((e) => e.id !== effId);
      }
    }
  }

  public getArtifactAbilitiesState(targetId?: string | null): Array<{
    ability: ArtifactAbilityDef;
    cooldownLeft: number;
    canUse: boolean;
    reason: string | null;
  }> {
    const abilities = resolveEquippedArtifactAbilities(this.activeOstrzeState);
    const pCombat = this.player.combat;
    const target = this.npcs.find(
      (n) =>
        n.id === (targetId ?? this.combatState.selectedTargetId) &&
        n.combat?.isHostile &&
        n.combat.isAlive
    );

    return abilities.map((ability) => {
      const untilRound = this.artifactCooldownUntilRound.get(ability.id) ?? 0;
      const cooldownLeft = Math.max(0, untilRound - this.combatState.round);
      if (!this.combatState.active || !pCombat || !pCombat.isAlive) {
        return { ability, cooldownLeft, canUse: false, reason: 'Tylko w walce' };
      }
      if (
        (this.combatState.activeTurnActorId !== null &&
          this.combatState.activeTurnActorId !== this.player.id) ||
        this.isSequentialEnemyTurnActive
      ) {
        return { ability, cooldownLeft, canUse: false, reason: 'Tura wroga' };
      }
      if (cooldownLeft > 0) {
        return { ability, cooldownLeft, canUse: false, reason: `Odnowienie: ${cooldownLeft} t.` };
      }
      if (this.isCombatAnimationLocked()) {
        return { ability, cooldownLeft: 0, canUse: false, reason: 'Trwa animacja' };
      }
      if (pCombat.ap < ability.apCost) {
        return { ability, cooldownLeft: 0, canUse: false, reason: `Wymaga ${ability.apCost} AP` };
      }
      if (ability.targetMode === 'enemy') {
        if (!target) {
          return { ability, cooldownLeft: 0, canUse: false, reason: 'Wybierz cel' };
        }
        const dist = Math.hypot(target.tileX - this.player.tileX, target.tileY - this.player.tileY);
        if (dist > (ability.rangeTiles ?? 3.0)) {
          return { ability, cooldownLeft: 0, canUse: false, reason: 'Cel poza zasięgiem' };
        }
      }
      return { ability, cooldownLeft: 0, canUse: true, reason: null };
    });
  }

  public performPlayerArtifactAbility(
    abilityId: ArtifactAbilityId,
    targetId?: string | null,
    rng: () => number = Math.random
  ): { ok: boolean; damage: number; message: string } {
    const states = this.getArtifactAbilitiesState(targetId);
    const entry = states.find((s) => s.ability.id === abilityId);
    const pCombat = this.player.combat;
    if (!entry || !entry.canUse || !pCombat) {
      return {
        ok: false,
        damage: 0,
        message: entry?.reason ?? 'Moc artefaktu niedostępna.'
      };
    }

    const { ability } = entry;
    pCombat.ap = Math.max(0, pCombat.ap - ability.apCost);
    this.artifactCooldownUntilRound.set(
      ability.id,
      this.combatState.round + ability.cooldownRounds
    );

    if (ability.targetMode === 'self' && ability.selfEffectId) {
      const ch = this.activeOstrzeState?.character;
      if (ch) {
        ch.effects = ch.effects.filter((e) => e.id !== ability.selfEffectId);
        ch.effects.push({
          id: ability.selfEffectId,
          stacks: 1,
          remainingHours: 1
        });
        this.artifactEffectExpiresAtRound.set(
          ability.selfEffectId,
          this.combatState.round + (ability.selfEffectDuration ?? 3)
        );
      }
      this.pushFloatingCombatText(
        this.player.x,
        this.player.y,
        this.player.z + 2.25,
        `${ability.icon} ${ability.name.toUpperCase()}!`,
        0xfde047
      );
      const msg = `${ability.icon} Moc artefaktu: ${ability.name} (-${ability.apCost} AP, odnowienie ${ability.cooldownRounds} t.).`;
      this.addCombatLog(msg);
      return { ok: true, damage: 0, message: msg };
    }

    // Offensive star-iron artifact ability (guaranteed hit, ignores armor)
    const target = this.npcs.find(
      (n) =>
        n.id === (targetId ?? this.combatState.selectedTargetId) &&
        n.combat?.isHostile &&
        n.combat.isAlive
    );
    if (!target || !target.combat) {
      return { ok: false, damage: 0, message: 'Brak celu dla mocy artefaktu.' };
    }

    const [minD, maxD] = ability.damage ?? [6, 10];
    const baseRoll = minD + Math.floor(rng() * Math.max(1, maxD - minD + 1));
    const originId = resolveEnemyOriginId(target.id, target.recipe.name);
    const mult = getEnemyDamageMultiplier(originId, ability.damageType ?? 'gwiezdne', ORIGIN_DATA);
    const finalDmg = Math.max(1, Math.round(baseRoll * mult));

    target.combat.hp = Math.max(0, target.combat.hp - finalDmg);
    target.hitRecoilTimer = 0.24;
    target.hitRecoilMaxTimer = 0.24;
    target.hitFromX = this.player.x;
    target.hitFromY = this.player.y;
    target.damageFlashTimer = 0.28;

    let statusNote = '';
    if (
      target.combat.hp > 0 &&
      ability.enemyStatusId &&
      rng() * 100 < (ability.enemyStatusChance ?? 0)
    ) {
      if (ability.enemyStatusId === 'ogluszenie') {
        target.combat.dazedHeadTurns = Math.max(target.combat.dazedHeadTurns, 1);
        target.combat.ap = Math.max(0, target.combat.ap - 2);
        statusNote = ' · Ogłuszenie!';
      } else if (ability.enemyStatusId === 'krwawienie') {
        this.applyEnemyBleed(target.id, 2);
        statusNote = ' · Krwawienie!';
      }
    }

    this.pushFloatingCombatText(
      target.x,
      target.y,
      target.z + 2.2,
      `${ability.icon} -${finalDmg}${statusNote ? '!' : ''}`,
      0xfde047
    );

    const msg = `${ability.icon} ${ability.name} trafia ${target.recipe.name} za ${finalDmg} obr. gwiezdnych (omija pancerz)${statusNote}!`;
    this.addCombatLog(msg);

    if (target.combat.hp <= 0) {
      target.combat.isAlive = false;
      this.checkAndRecordEnemyKill(target, originId);
      this.grantKillRushOnEnemyDefeat(target);
    } else {
      this.checkAndTriggerBossPhase2(target);
    }

    const remainingHostiles = this.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
    if (remainingHostiles.length === 0) {
      this.completeCombatVictory();
    } else if (
      !this.combatState.selectedTargetId ||
      !remainingHostiles.some((n) => n.id === this.combatState.selectedTargetId)
    ) {
      this.combatState.selectedTargetId = remainingHostiles[0].id;
    }

    return { ok: true, damage: finalDmg, message: msg };
  }

  public findNearbyOilBarrel() {
    if (!this.combatState.active) return null;
    const weaponId = this.activeOstrzeState?.inventory?.equipped?.bron;
    const weapon = weaponId ? ORIGIN_DATA.items.find((it) => it.id === weaponId) : undefined;
    const isRanged = weapon?.skill === 'strzelecka' || weapon?.skill === 'proch';
    const maxRange = isRanged ? 5.0 : 2.8;
    return findDetonatableOilBarrel(
      this.player.tileX,
      this.player.tileY,
      this.map.props,
      this.detonatedOilBarrelIds,
      maxRange
    );
  }

  public detonateOilBarrel(
    barrelId?: string,
    rng: () => number = Math.random
  ): { ok: boolean; hitCount: number; totalDamage: number; message: string } {
    if (!this.combatState.active || !this.player.combat || !this.player.combat.isAlive) {
      return { ok: false, hitCount: 0, totalDamage: 0, message: 'Tylko podczas walki.' };
    }
    if (
      (this.combatState.activeTurnActorId !== null &&
        this.combatState.activeTurnActorId !== this.player.id) ||
      this.isSequentialEnemyTurnActive ||
      this.isCombatAnimationLocked()
    ) {
      return { ok: false, hitCount: 0, totalDamage: 0, message: 'Poczekaj na swoją turę.' };
    }
    if (this.player.combat.ap < OIL_BARREL_AP_COST) {
      return { ok: false, hitCount: 0, totalDamage: 0, message: `Wymaga ${OIL_BARREL_AP_COST} AP.` };
    }
    const weaponId = this.activeOstrzeState?.inventory?.equipped?.bron;
    const weapon = weaponId ? ORIGIN_DATA.items.find((it) => it.id === weaponId) : undefined;
    const isRanged = weapon?.skill === 'strzelecka' || weapon?.skill === 'proch';
    const maxBarrelRange = isRanged ? 5.0 : 2.8;
    const barrel = barrelId
      ? this.map.props.find(
          (p) =>
            p.id === barrelId &&
            isOilBarrelProp(p) &&
            !this.detonatedOilBarrelIds.has(p.id) &&
            Math.hypot(p.x - this.player.tileX, p.y - this.player.tileY) <= maxBarrelRange
        )
      : this.findNearbyOilBarrel();
    if (!barrel) {
      return { ok: false, hitCount: 0, totalDamage: 0, message: 'Brak beczki ze smołą w zasięgu.' };
    }

    this.player.combat.ap = Math.max(0, this.player.combat.ap - OIL_BARREL_AP_COST);
    this.detonatedOilBarrelIds.add(barrel.id);
    const idx = this.map.props.findIndex((p) => p.id === barrel.id);
    if (idx >= 0) {
      this.map.props.splice(idx, 1);
      this.rebuildPropGrid();
      this.bumpMapRevision();
    }

    let hitCount = 0;
    let totalDamage = 0;
    let firstKilled: ActorEntity | null = null;
    for (const enemy of this.npcs) {
      if (!enemy.combat?.isHostile || !enemy.combat.isAlive) continue;
      const d = Math.hypot(enemy.tileX - barrel.x, enemy.tileY - barrel.y);
      if (d > OIL_BARREL_BLAST_RADIUS) continue;
      const baseRoll = 10 + Math.floor(rng() * 5);
      const originId = resolveEnemyOriginId(enemy.id, enemy.recipe.name);
      const fireMult = getEnemyDamageMultiplier(originId, 'ogien', ORIGIN_DATA);
      const dmg = Math.max(1, Math.round(baseRoll * fireMult));
      enemy.combat.hp = Math.max(0, enemy.combat.hp - dmg);
      enemy.hitRecoilTimer = 0.26;
      enemy.hitRecoilMaxTimer = 0.26;
      enemy.hitFromX = barrel.x + 0.5;
      enemy.hitFromY = barrel.y + 0.5;
      enemy.damageFlashTimer = 0.3;
      if (enemy.combat.hp <= 0) {
        enemy.combat.isAlive = false;
        if (!firstKilled) firstKilled = enemy;
      } else {
        this.applyEnemyBurn(enemy.id, 2);
        this.checkAndTriggerBossPhase2(enemy);
      }
      this.checkAndRecordEnemyKill(enemy, originId);
      hitCount += 1;
      totalDamage += dmg;
      this.pushFloatingCombatText(
        enemy.x,
        enemy.y,
        enemy.z + 2.25,
        `🔥 -${dmg}${fireMult > 1 ? ' (×2!)' : ''}`,
        0xff7043
      );
    }

    if (hitCount > 0) {
      this.adjustCombatMomentum(Math.min(2, hitCount));
    }
    this.onGroundDecal?.(barrel.x + 0.5, barrel.y + 0.5, barrel.z ?? 0, 'scorch', 1.45);
    this.onJuicyImpact?.(true);
    this.onCombatFeedback?.({
      kind: 'explosion',
      headline: '💥 WYBUCH BECZKI!',
      subtext: hitCount > 0 ? `Trafiono ${hitCount} wrogów (-${totalDamage} HP)` : 'Ogień ogarnął arenę',
      screenFlash: 'fire',
      zoomPunch: 0.1,
      hitStopSec: 0.08,
      shakeMs: 260,
      shakeIntensity: 6.2
    });
    if (firstKilled) {
      this.grantKillRushOnEnemyDefeat(firstKilled);
    }
    this.pushFloatingCombatText(barrel.x + 0.5, barrel.y + 0.5, barrel.z + 1.8, '💥 BUM!', 0xffab40);
    const msg =
      hitCount > 0
        ? `🛢️ Wybuch beczki ze smołą! Trafiono ${hitCount} wrogów (-${totalDamage} HP ognia + Podpalenie).`
        : `🛢️ Beczka ze smołą eksplodowała ogniem (nikt nie był w polu rażenia).`;
    this.addCombatLog(msg);

    const remainingHostiles = this.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
    if (remainingHostiles.length === 0) {
      this.completeCombatVictory();
    } else if (
      !this.combatState.selectedTargetId ||
      !remainingHostiles.some((n) => n.id === this.combatState.selectedTargetId)
    ) {
      this.combatState.selectedTargetId = remainingHostiles[0].id;
    }

    return { ok: true, hitCount, totalDamage, message: msg };
  }

  /**
   * Records an enemy kill caused by an external combat action (e.g. Quick-Use Belt throwables),
   * updating Bestiary progression, triggering boss-death morale break, and finishing combat cleanly.
   */
  public handleExternalEnemyKilled(enemy: ActorEntity, victoryLog?: string): void {
    if (!enemy.combat) return;
    enemy.combat.hp = 0;
    enemy.combat.isAlive = false;
    const originId = resolveEnemyOriginId(enemy.id, enemy.recipe.name);
    this.checkAndRecordEnemyKill(enemy, originId);
    this.grantKillRushOnEnemyDefeat(enemy);

    const remainingHostiles = this.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
    if (remainingHostiles.length === 0) {
      this.completeCombatVictory(victoryLog ?? `Zwycięstwo w walce! Pokonano: ${enemy.recipe.name}.`);
    } else if (this.combatState.selectedTargetId === enemy.id || !this.combatState.selectedTargetId) {
      this.combatState.selectedTargetId = remainingHostiles[0].id;
    }
  }

  private completeCombatVictory(victoryLog?: string): void {
    this.clearCombatRuntimeOnVictory();
    this.wasCombatActive = false;
    this.resetCombatTacticalSessions();
    if (this.activeCombatReportId && this.combatReports[this.activeCombatReportId]) {
      this.combatReports[this.activeCombatReportId].outcome = 'victory';
    }
    if (victoryLog) {
      this.addLog(victoryLog, 'important');
    }
    this.onCombatEnded?.('victory');
  }

  private checkAndRecordEnemyKill(enemy: ActorEntity, originId: string | null): void {
    if (!enemy.combat || enemy.combat.isAlive) return;
    if (this.countedBestiaryKillActorIds.has(enemy.id)) return;
    this.countedBestiaryKillActorIds.add(enemy.id);
    const res = recordBestiaryKill(this.activeOstrzeState, originId);
    if (res.justUnlockedHunterLore) {
      this.addCombatLog(
        `🎯 Wiedza Łowiecka odblokowana (${enemy.recipe.name}): stałe +1 obrażeń przeciwko temu gatunkowi!`
      );
    }

    // Roll enemyDef.loot (gold, meat, beast trophies & regional loot tables)
    const enemyDef = originId ? ORIGIN_DATA.enemies.find((e) => e.id === originId) : undefined;
    const killMastery = grantWeaponMasteryOnKill(
      this.activeOstrzeState,
      enemyDef?.xp ?? 20,
      ORIGIN_DATA
    );
    if (killMastery && killMastery.gained > 0) {
      const mLabel = WEAPON_MASTERY_LABELS[killMastery.type]?.name ?? killMastery.type;
      this.addCombatLog(
        `⚔️ Biegłość (${mLabel}): +${killMastery.gained} (${killMastery.nextLevel}/100).`
      );
    }
    const lootRoll = rollEnemyCombatLoot(enemyDef, this.activeOstrzeState, ORIGIN_DATA);
    if (lootRoll.money > 0 || lootRoll.items.length > 0) {
      const parts: string[] = [];
      if (lootRoll.money > 0) parts.push(`+${lootRoll.money} gr`);
      for (const it of lootRoll.items) {
        parts.push(it.qty > 1 ? `${it.name} ×${it.qty}` : it.name);
      }
      this.addCombatLog(`💰 Łup z ${enemy.recipe.name}: ${parts.join(', ')}.`);
    }

    // Morale break: killing a boss/leader panics living non-immune retinue for 2 rounds
    if (resolveBossArchetypeId(enemy.id, enemy.recipe.name, originId) !== null) {
      let panickedCount = 0;
      for (const ally of this.npcs) {
        if (ally.id === enemy.id || !ally.combat?.isHostile || !ally.combat.isAlive) continue;
        const allyOrigin = resolveEnemyOriginId(ally.id, ally.recipe.name);
        const allyIsBoss = resolveBossArchetypeId(ally.id, ally.recipe.name, allyOrigin) !== null;
        if (isMoraleImmuneEnemy(allyOrigin, ally.recipe.name, allyIsBoss)) continue;
        this.combatAiSession.panickedTurnsByEnemy[ally.id] = 2;
        ally.combat.defending = false;
        this.pushFloatingCombatText(ally.x, ally.y, ally.z + 2.05, '😱 PANIKA!', 0xfbbf24);
        panickedCount++;
      }
      if (panickedCount > 0) {
        this.addCombatLog(
          `😱 Śmierć ${enemy.recipe.name} łamie morale obstawy (${panickedCount})! „Herszt padł! Ratuj się kto może!”`
        );
      }
    }
  }

  public override fleeCombat(): void {
    const wasActive = this.combatState.active;
    super.fleeCombat();
    if (!wasActive || this.combatState.active || !this.activeOstrzeState?.character) return;
    const fleeBonus = getStats(this.activeOstrzeState, ORIGIN_DATA).derived.fleeChance;
    if (fleeBonus > 0) {
      const extraCooldown = Math.round((fleeBonus / 15) * 2.5 * 10) / 10;
      for (const npc of this.npcs) {
        npc.aggroCooldownTimer = Math.max(npc.aggroCooldownTimer ?? 4.0, 4.0 + extraCooldown);
      }
      this.addCombatLog(
        `💨 Zwinny odwrót (+${fleeBonus}% ucieczki): wrogowie dłużej tracą trop (+${extraCooldown.toFixed(1)} s).`
      );
    }
  }

  protected override handlePlayerDefeated(): void {
    if (!this.activeCustomSceneId) {
      super.handlePlayerDefeated();
      return;
    }

    this.isSequentialEnemyTurnActive = false;
    this.combatState.active = false;
    this.combatState.activeTurnActorId = null;
    this.combatState.selectedTargetId = null;
    this.clearPendingCombatRuntime();
    this.resetCombatTacticalSessions();

    if (this.player.combat) {
      this.player.combat.hp = 0;
      this.player.combat.isAlive = false;
      this.player.combat.defending = false;
      this.player.combat.dazedHeadTurns = 0;
      this.player.combat.crippledLegsTurns = 0;
    }

    for (const npc of this.npcs) {
      npc.path = [];
      npc.isMoving = false;
      npc.aggroCooldownTimer = 5.0;
    }

    if (this.activeCombatReportId && this.combatReports[this.activeCombatReportId]) {
      this.combatReports[this.activeCombatReportId].outcome = 'defeat';
    }
    this.addCombatLog('💀 Zostałeś powalony w walce!');
    this.addLog(
      '📜 Raport z walki: Porażka w starciu.',
      'critical',
      this.activeCombatReportId ?? undefined
    );
  }

  /**
   * Applies canonical `origin/src/systems/combat/state.js:seasoned` veteran promotion
   * to eligible non-training hostile actors when the hero's level meets `veteranFromLevel`.
   */
  public applyVeteranScalingToHostiles(): number {
    const heroLevel = this.activeOstrzeState?.character?.level ?? null;
    if (heroLevel === null) return 0;
    let promoted = 0;
    for (const npc of this.npcs) {
      if (!npc.combat?.isHostile || !npc.combat.isAlive) continue;
      if ((npc as unknown as { _veteranPromoted?: boolean })._veteranPromoted) continue;
      const lowerId = npc.id.toLowerCase();
      if (lowerId.includes('trening') || lowerId.includes('radogost') || lowerId.includes('boss_')) {
        continue;
      }
      const originId = resolveEnemyOriginId(npc.id, npc.recipe.name);
      const seasoned = resolveSeasonedEnemy(originId, heroLevel, ORIGIN_DATA, false);
      if (!seasoned) continue;
      (npc as unknown as { _veteranPromoted?: boolean })._veteranPromoted = true;
      const hpRatio = seasoned.base.hp > 0 ? seasoned.veteran.hp / seasoned.base.hp : 1.25;
      const nextMaxHp = Math.max(seasoned.veteran.hp, Math.round(npc.combat.maxHp * hpRatio));
      const hpDiff = Math.max(0, nextMaxHp - npc.combat.maxHp);
      npc.combat.maxHp = nextMaxHp;
      npc.combat.hp = Math.min(nextMaxHp, npc.combat.hp + hpDiff);
      if (seasoned.veteran.ap > npc.combat.maxAp) {
        npc.combat.maxAp = seasoned.veteran.ap;
        npc.combat.ap = seasoned.veteran.ap;
      }
      if (typeof seasoned.veteran.xp === 'number' && seasoned.veteran.xp > npc.combat.xpReward) {
        npc.combat.xpReward = seasoned.veteran.xp;
      }
      npc.recipe.name = seasoned.veteran.name;
      promoted++;
    }
    if (promoted > 0) {
      this.addLog(
        `⚔️ Zaprawieni wrogowie: ${promoted} przeciwników na polu bitwy to weterani (Poz. ${heroLevel}).`,
        'combat'
      );
    }
    return promoted;
  }

  public override startCombatWithEnemy(enemyId: string): boolean {
    this.applyVeteranScalingToHostiles();
    return super.startCombatWithEnemy(enemyId);
  }

  public override loadMap(mapId: MapId): void {
    this.activeCustomSceneId = null;
    super.loadMap(mapId);
  }
}
