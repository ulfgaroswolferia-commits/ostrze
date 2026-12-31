import { isOutdoorMap } from '@ulf/renderer/isoSceneView';
import { isWetFootstepPhenomenon, ostrzeAudio } from '../audio/ostrzeAudio';
import type { OriginGameData, OstrzeGameState } from '../data/originTypes';
import { tryTriggerAmbientBark, tryTriggerPairedAmbientExchange } from '../rules/ambientBarks';
import { evaluateBestiaryEntries } from '../rules/bestiary';
import { isIronWillIntact } from '../rules/difficulty';
import { evaluateExplorerSense, type ExplorerSenseTrigger } from '../rules/explorerSense';
import {
  createHubRoutineState,
  pickHubSpatialAccent,
  syncNocturnalGuardTorches,
  tickHubNpcRoutines
} from '../rules/hubRoutines';
import { getStats } from '../rules/stats';
import { getWorldAtmosphere } from '../rules/worldCycle';
import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';

export interface AmbientWorldLoopDeps {
  engine: OstrzeEngineState;
  state: OstrzeGameState;
  data: OriginGameData;
  isDevMode: boolean;
  hasOpenModal: () => boolean;
  onCraftSpark?: (x: number, y: number, z: number, kind: 'anvil' | 'whetstone') => void;
  onExplorerSenseHint?: (trigger: ExplorerSenseTrigger) => void;
}

/**
 * Manages the 4 periodic living-world background loops (footsteps, proximity & spatial audio,
 * day/night hub NPC routines, and ambient Drakensang-style hub barks) with clean start/stop lifecycle.
 */
export class AmbientWorldLoop {
  private readonly deps: AmbientWorldLoopDeps;
  private readonly timerIds: number[] = [];
  private pendingPairReplyTimerId: number | null = null;
  private readonly hubRoutineState = createHubRoutineState();
  private hubRoutineTickIndex = 0;
  private barkCycleIndex = 0;
  private lastFootstepTileX: number;
  private lastFootstepTileY: number;
  private lastFootstepMapId: string;
  private lastAmbientNpcId: string | null = null;
  private lastAmbientLine: string | null = null;
  private explorerSenseSceneId: string | null = null;
  private readonly explorerNotifiedPropIds = new Set<string>();
  private running = false;

  constructor(deps: AmbientWorldLoopDeps) {
    this.deps = deps;
    this.lastFootstepTileX = deps.engine.player.tileX;
    this.lastFootstepTileY = deps.engine.player.tileY;
    this.lastFootstepMapId = deps.engine.map.id;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public resetCaches(): void {
    this.explorerSenseSceneId = null;
    this.explorerNotifiedPropIds.clear();
    this.hubRoutineState.homeTiles.clear();
    this.lastAmbientNpcId = null;
    this.lastAmbientLine = null;
  }

  public start(): void {
    if (this.running) return;
    this.running = true;

    const { engine, state, data, isDevMode, hasOpenModal } = this.deps;

    // 1. Surface-aware footsteps (240ms)
    this.timerIds.push(
      window.setInterval(() => {
        if ((typeof document !== 'undefined' && document.hidden) || hasOpenModal()) return;
        const activeMapKey = engine.activeCustomSceneId ?? engine.map.id;
        if (activeMapKey !== this.lastFootstepMapId) {
          this.lastFootstepMapId = activeMapKey;
          this.lastFootstepTileX = engine.player.tileX;
          this.lastFootstepTileY = engine.player.tileY;
          return;
        }
        if (
          engine.player.tileX !== this.lastFootstepTileX ||
          engine.player.tileY !== this.lastFootstepTileY
        ) {
          this.lastFootstepTileX = engine.player.tileX;
          this.lastFootstepTileY = engine.player.tileY;
          const tile = engine.map.tiles[engine.player.tileY]?.[engine.player.tileX];
          if (tile) {
            const wet =
              isOutdoorMap(engine.map) &&
              isWetFootstepPhenomenon(getWorldAtmosphere(state, data).phenomenonId);
            ostrzeAudio.playFootstep(tile.terrain, engine.isStealthActive, wet);
          }
        }
      }, 240)
    );

    // 2. Proximity campfire crackle, nocturnal outdoor accents, spatial hub craft/life audio & Explorer Sense (1900ms)
    this.timerIds.push(
      window.setInterval(() => {
        if ((typeof document !== 'undefined' && document.hidden) || hasOpenModal()) {
          return;
        }
        const isMuted = ostrzeAudio.getMuted();

        if (!isMuted) {
          let bestCampfireDist = Infinity;
          for (const p of engine.map.props) {
            if (p.kind === 'campfire' && p.isOpen) {
              const d = Math.hypot(engine.player.x - (p.x + 0.5), engine.player.y - (p.y + 0.5));
              if (d < bestCampfireDist) bestCampfireDist = d;
            }
          }
          if (bestCampfireDist <= 4.5) {
            ostrzeAudio.playCampfireCrackle(1 - bestCampfireDist / 4.8);
          }
        }

        if (!engine.combatState.active && isOutdoorMap(engine.map)) {
          const tod = getWorldAtmosphere(state, data).timeOfDay;
          if (!isMuted && (tod === 'noc' || tod === 'zmierzch') && Math.random() < 0.16) {
            ostrzeAudio.playNocturnalAccent(Math.random() < 0.35 ? 'owl' : 'crickets');
          }
          if (Math.random() < 0.28) {
            const accent = pickHubSpatialAccent({
              sceneId: engine.activeCustomSceneId,
              playerX: engine.player.x,
              playerY: engine.player.y,
              npcs: engine.npcs,
              timeOfDayId: tod
            });
            if (accent) {
              if (!isMuted) {
                ostrzeAudio.playHubAmbientAccent(accent.kind, accent.proximity01);
              }
              if (accent.kind === 'anvil' || accent.kind === 'whetstone') {
                this.deps.onCraftSpark?.(accent.npcX, accent.npcY, accent.npcZ, accent.kind);
              }
            }
          }
        }

        // Subtle Explorer Sense proximity hint for unopened secret caches & ready Slavic shrines
        if (!isDevMode && state.character && !engine.combatState.active && !hasOpenModal()) {
          const sceneKey = engine.activeCustomSceneId ?? engine.map.id;
          if (sceneKey !== this.explorerSenseSceneId) {
            this.explorerSenseSceneId = sceneKey;
            this.explorerNotifiedPropIds.clear();
          }
          const sense = evaluateExplorerSense({
            map: engine.map,
            playerX: engine.player.x,
            playerY: engine.player.y,
            state,
            data,
            notifiedPropIds: this.explorerNotifiedPropIds,
            combatActive: engine.combatState.active,
            modalOpen: hasOpenModal()
          });
          if (sense) {
            engine.sayPlayerBark(sense.thoughtText, 3.8);
            this.deps.onExplorerSenseHint?.(sense);
          }
        }
      }, 1900)
    );

    // 3. Day/night & weather-aware living routines for non-hostile NPCs in safe hubs (3400ms)
    this.timerIds.push(
      window.setInterval(() => {
        if (
          isDevMode ||
          !state.character ||
          (typeof document !== 'undefined' && document.hidden)
        ) {
          return;
        }
        this.hubRoutineTickIndex += 1;
        const atmosphere = getWorldAtmosphere(state, data);
        tickHubNpcRoutines(this.hubRoutineState, {
          sceneId: engine.activeCustomSceneId,
          playerX: engine.player.x,
          playerY: engine.player.y,
          npcs: engine.npcs,
          mapWidth: engine.map.width,
          mapHeight: engine.map.height,
          props: engine.map.props,
          isTileWalkable: (x, y, actorId) => engine.isTileWalkable(x, y, actorId),
          getElevation: (x, y) => engine.map.tiles[y]?.[x]?.z ?? 0,
          combatActive: engine.combatState.active,
          modalOpen: hasOpenModal(),
          timeOfDayId: atmosphere.timeOfDay,
          phenomenonId: atmosphere.phenomenonId,
          tickIndex: this.hubRoutineTickIndex
        });
        syncNocturnalGuardTorches({
          sceneId: engine.activeCustomSceneId,
          timeOfDayId: atmosphere.timeOfDay,
          npcs: engine.npcs,
          lights: engine.map.lights
        });
      }, 3400)
    );

    // 4. Ambient hub barks & paired 2-line exchanges (7800ms)
    this.timerIds.push(
      window.setInterval(() => {
        if (
          isDevMode ||
          !state.character ||
          (typeof document !== 'undefined' && document.hidden)
        ) {
          return;
        }
        this.barkCycleIndex += 1;
        const currentSceneId = engine.activeCustomSceneId;

        // Every 3rd cycle try a short 2-line paired exchange between nearby hub NPCs
        if (this.barkCycleIndex % 3 === 0) {
          const paired = tryTriggerPairedAmbientExchange({
            sceneId: currentSceneId,
            playerX: engine.player.tileX,
            playerY: engine.player.tileY,
            npcs: engine.npcs,
            combatActive: engine.combatState.active,
            modalOpen: hasOpenModal(),
            lastLine: this.lastAmbientLine
          });
          if (paired) {
            this.lastAmbientNpcId = paired.speakerBId;
            this.lastAmbientLine = paired.lineA;
            if (this.pendingPairReplyTimerId !== null) {
              window.clearTimeout(this.pendingPairReplyTimerId);
            }
            this.pendingPairReplyTimerId = window.setTimeout(() => {
              this.pendingPairReplyTimerId = null;
              if (
                !this.running ||
                engine.combatState.active ||
                hasOpenModal() ||
                engine.activeCustomSceneId !== currentSceneId
              ) {
                return;
              }
              const speakerB = engine.npcs.find(
                (n) => n.id === paired.speakerBId && (!n.combat || n.combat.isAlive)
              );
              if (speakerB && !speakerB.speechBubbleText) {
                speakerB.speechBubbleText = paired.lineB;
                speakerB.speechBubbleTimer = 3.8;
              }
            }, paired.replyDelayMs);
            return;
          }
        }

        const atmosphere = getWorldAtmosphere(state, data);
        const ch = state.character;
        const hpMax = ch ? Math.max(1, getStats(state, data).derived.hpMax) : 1;
        const bestiaryMaster = evaluateBestiaryEntries(state, data).some((e) => e.masterTierActive);
        const triggered = tryTriggerAmbientBark({
          sceneId: currentSceneId,
          playerX: engine.player.tileX,
          playerY: engine.player.tileY,
          npcs: engine.npcs,
          combatActive: engine.combatState.active,
          modalOpen: hasOpenModal(),
          timeOfDayId: atmosphere.timeOfDay,
          phenomenonId: atmosphere.phenomenonId,
          flags: state.flags,
          heroContext: ch
            ? {
                wola: typeof state.vars.wola === 'number' ? state.vars.wola : 0,
                dlug: typeof state.vars.dlug === 'number' ? state.vars.dlug : 0,
                hpRatio: ch.hp / hpMax,
                hasBestiaryMastery: bestiaryMaster,
                ironWillIntact: isIronWillIntact(state)
              }
            : null,
          lastNpcId: this.lastAmbientNpcId,
          lastLine: this.lastAmbientLine
        });
        if (triggered) {
          this.lastAmbientNpcId = triggered.npcId;
          this.lastAmbientLine = triggered.text;
        }
      }, 7800)
    );
  }

  public stop(): void {
    if (!this.running) return;
    this.running = false;
    if (this.pendingPairReplyTimerId !== null) {
      window.clearTimeout(this.pendingPairReplyTimerId);
      this.pendingPairReplyTimerId = null;
    }
    while (this.timerIds.length > 0) {
      const id = this.timerIds.pop();
      if (id !== undefined) {
        window.clearInterval(id);
      }
    }
  }

  public dispose(): void {
    this.stop();
  }
}
