import { isOutdoorMap } from '@ulf/renderer/isoSceneView';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import type { OriginGameData, OstrzeGameState } from '../data/originTypes';
import { tryTriggerAmbientBark } from '../rules/ambientBarks';
import {
  createHubRoutineState,
  pickHubSpatialAccent,
  tickHubNpcRoutines
} from '../rules/hubRoutines';
import { getWorldAtmosphere } from '../rules/worldCycle';
import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';

export interface AmbientWorldLoopDeps {
  engine: OstrzeEngineState;
  state: OstrzeGameState;
  data: OriginGameData;
  isDevMode: boolean;
  hasOpenModal: () => boolean;
}

/**
 * Manages the 4 periodic living-world background loops (footsteps, proximity & spatial audio,
 * day/night hub NPC routines, and ambient Drakensang-style hub barks) with clean start/stop lifecycle.
 */
export class AmbientWorldLoop {
  private readonly deps: AmbientWorldLoopDeps;
  private readonly timerIds: number[] = [];
  private readonly hubRoutineState = createHubRoutineState();
  private hubRoutineTickIndex = 0;
  private lastFootstepTileX: number;
  private lastFootstepTileY: number;
  private lastFootstepMapId: string;
  private lastAmbientNpcId: string | null = null;
  private lastAmbientLine: string | null = null;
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

  public start(): void {
    if (this.running) return;
    this.running = true;

    const { engine, state, data, isDevMode, hasOpenModal } = this.deps;

    // 1. Surface-aware footsteps (240ms)
    this.timerIds.push(
      window.setInterval(() => {
        if ((typeof document !== 'undefined' && document.hidden) || hasOpenModal()) return;
        if (engine.map.id !== this.lastFootstepMapId) {
          this.lastFootstepMapId = engine.map.id;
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
            ostrzeAudio.playFootstep(tile.terrain, engine.isStealthActive);
          }
        }
      }, 240)
    );

    // 2. Proximity campfire crackle, nocturnal outdoor accents & spatial hub craft/life audio (1900ms)
    this.timerIds.push(
      window.setInterval(() => {
        if (
          (typeof document !== 'undefined' && document.hidden) ||
          hasOpenModal() ||
          ostrzeAudio.getMuted()
        ) {
          return;
        }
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

        if (!engine.combatState.active && isOutdoorMap(engine.map)) {
          const tod = getWorldAtmosphere(state, data).timeOfDay;
          if ((tod === 'noc' || tod === 'zmierzch') && Math.random() < 0.16) {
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
              ostrzeAudio.playHubAmbientAccent(accent.kind, accent.proximity01);
            }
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
      }, 3400)
    );

    // 4. Ambient hub barks (7800ms)
    this.timerIds.push(
      window.setInterval(() => {
        if (
          isDevMode ||
          !state.character ||
          (typeof document !== 'undefined' && document.hidden)
        ) {
          return;
        }
        const atmosphere = getWorldAtmosphere(state, data);
        const triggered = tryTriggerAmbientBark({
          sceneId: engine.activeCustomSceneId,
          playerX: engine.player.tileX,
          playerY: engine.player.tileY,
          npcs: engine.npcs,
          combatActive: engine.combatState.active,
          modalOpen: hasOpenModal(),
          timeOfDayId: atmosphere.timeOfDay,
          phenomenonId: atmosphere.phenomenonId,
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
