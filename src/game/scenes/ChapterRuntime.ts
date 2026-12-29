import type { CustomSceneConfig, OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import type { OriginGameData, OstrzeGameState } from '../data/originTypes';
import { markOstrzeLocationVisited } from '../rules/travel';
import type { OstrzeModalUi } from '../ui/OstrzeModalUi';
import { removeHostileNpcs } from './chapterDirectorHelpers';

export interface ChapterLocationSpec {
  id: string;
  createScene: () => CustomSceneConfig;
  ambience?: Parameters<typeof ostrzeAudio.setAmbience>[0];
  musicTheme?: Parameters<typeof ostrzeAudio.setMusicTheme>[0];
}

export interface ChapterRuntimeOptions {
  engine: OstrzeEngineState;
  state: OstrzeGameState;
  data: OriginGameData;
  getUi: () => OstrzeModalUi | null;
  onUiRefresh?: () => void;
  onDefeatToPrologue?: () => void;
}

/**
 * Composable runtime helper shared by Chapter Directors (Etap 5).
 * Eliminates duplicated scene registration, location-entry boilerplate,
 * engine hook wiring, hero sync, and standard combat-exit handling.
 */
export class ChapterRuntime {
  private readonly engine: OstrzeEngineState;
  private readonly state: OstrzeGameState;
  private readonly data: OriginGameData;
  private readonly getUi: () => OstrzeModalUi | null;
  private readonly onUiRefresh?: () => void;
  private readonly onDefeatToPrologue?: () => void;
  private readonly locations = new Map<string, ChapterLocationSpec>();

  constructor(opts: ChapterRuntimeOptions) {
    this.engine = opts.engine;
    this.state = opts.state;
    this.data = opts.data;
    this.getUi = opts.getUi;
    this.onUiRefresh = opts.onUiRefresh;
    this.onDefeatToPrologue = opts.onDefeatToPrologue;
  }

  public defineLocations(specs: ReadonlyArray<ChapterLocationSpec>): void {
    for (const spec of specs) {
      this.locations.set(spec.id, spec);
    }
  }

  public registerAllScenes(): void {
    for (const spec of this.locations.values()) {
      this.engine.registerCustomScene(spec.createScene());
    }
  }

  public bindEngineHooks(handlers: {
    onNpcInteract: (npcId: string) => boolean;
    onPropInteract: (propId: string) => boolean;
    onCombatEnded: (outcome: 'victory' | 'defeat' | 'fled') => void;
  }): void {
    this.engine.onNpcInteract = handlers.onNpcInteract;
    this.engine.onPropInteract = handlers.onPropInteract;
    this.engine.onCombatEnded = handlers.onCombatEnded;
  }

  public syncHeroTo25D(): void {
    this.engine.syncFromOstrzeState(this.state, this.data);
    this.onUiRefresh?.();
  }

  /**
   * Re-registers the target location scene with fresh flag state, marks it visited,
   * loads it into the 2.5D engine, applies ambience/music, and syncs hero stats.
   */
  public enterLocation(locationId: string): boolean {
    const spec = this.locations.get(locationId);
    if (!spec) return false;
    this.state.world.location = spec.id;
    markOstrzeLocationVisited(this.state, spec.id);
    this.engine.registerCustomScene(spec.createScene());
    this.engine.loadCustomScene(spec.id);
    if (spec.ambience) {
      ostrzeAudio.setAmbience(spec.ambience);
    }
    if (spec.musicTheme) {
      ostrzeAudio.setMusicTheme(spec.musicTheme);
    }
    this.syncHeroTo25D();
    return true;
  }

  /**
   * Handles common combat-exit housekeeping (syncing hero HP back to Ostrze state,
   * defeat-to-prologue modal, and optional hostile cleanup on victory).
   * Returns `true` if the defeat modal took over and the caller should return early.
   */
  public handleCombatExitHousekeeping(
    outcome: 'victory' | 'defeat' | 'fled',
    opts?: {
      defeatTitle?: string;
      defeatSubtitle?: string;
      defeatText?: string;
      clearHostilesOnVictory?: boolean;
    }
  ): boolean {
    if (outcome === 'defeat') {
      const ui = this.getUi();
      if (ui) {
        ui.showNarrative({
          title: opts?.defeatTitle ?? 'Porażka w walce',
          subtitle: opts?.defeatSubtitle ?? 'Ciemność zamyka oczy',
          text:
            opts?.defeatText ??
            'Padłeś na polu bitwy. Wróć do bezpiecznego zapisu lub rozpocznij wędrówkę na nowo.',
          buttonLabel: 'Powrót do Prologu',
          onContinue: () => this.onDefeatToPrologue?.()
        });
      } else {
        this.onDefeatToPrologue?.();
      }
      return true;
    }

    if (this.state.character && this.engine.player.combat) {
      this.state.character.hp = Math.max(1, Math.round(this.engine.player.combat.hp));
    }

    if (outcome === 'victory' && opts?.clearHostilesOnVictory) {
      removeHostileNpcs(this.engine);
    }

    return false;
  }
}
