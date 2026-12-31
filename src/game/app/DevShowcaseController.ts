import type { IsoSceneView } from '@ulf/renderer/isoSceneView';
import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import { ORIGIN_DATA } from '../data/originData';
import type { OriginGameData, OstrzeGameState } from '../data/originTypes';
import {
  createModelShowcase3DScene,
  createShowcaseChoreographyState,
  MODEL_SHOWCASE_SCENE_ID,
  stepModelShowcaseChoreography
} from '../maps/modelShowcaseMap';
import { createCharacter, grantXp } from '../rules/character';
import { OSTRZE_LOCATIONS } from '../rules/travel';
import { syncWorldLighting } from '../rules/worldCycle';
import {
  getChapterDescriptor,
  type IChapterDirector
} from '../scenes/chapterRegistry';
import type { ChapterId } from '../state/saveManager';
import type { OstrzeModalUi } from '../ui/OstrzeModalUi';

export type ShowcaseHeroModelKey = 'sword' | 'spear';

export interface DevShowcaseControllerDeps {
  engine: OstrzeEngineState;
  sceneView: IsoSceneView;
  modalUi: OstrzeModalUi;
  state: OstrzeGameState;
  data: OriginGameData;
  hudRoot: HTMLElement;
  inspectorRoot: HTMLElement;
  isDevMode: boolean;
  isShowcase3DMode: boolean;
  ensureChapterDirector: (chapterId: ChapterId) => Promise<IChapterDirector>;
  setActiveChapter: (chapter: ChapterId) => void;
  setDevTeleportInFlight: (inFlight: boolean) => void;
  onRefreshUi: () => void;
}

/**
 * Manages developer teleportation, test character provisioning, the 3D Model Showcase
 * choreography bar, and the dev phenomenon selector with clean dispose() teardown.
 */
export class DevShowcaseController {
  private readonly deps: DevShowcaseControllerDeps;
  private readonly showcaseChoreography = createShowcaseChoreographyState();
  private showcaseHeroModel: ShowcaseHeroModelKey = 'sword';
  private showcaseBarEl: HTMLElement | null = null;
  private showcaseSwordBtn: HTMLButtonElement | null = null;
  private showcaseSpearBtn: HTMLButtonElement | null = null;
  private showcaseRafId: number | null = null;
  private showcaseLastTs = 0;
  private devPhBarEl: HTMLElement | null = null;
  private devPhenomenonSelectEl: HTMLSelectElement | null = null;
  private teleportSeq = 0;

  public readonly devLocations: Array<{ id: string; label: string }>;

  constructor(deps: DevShowcaseControllerDeps) {
    this.deps = deps;
    this.devLocations = [
      {
        id: MODEL_SHOWCASE_SCENE_ID,
        label: '🐺 Pokazówka 3D (Miecznik / Włóczniczka + Wilki)'
      },
      ...OSTRZE_LOCATIONS.map((location) => ({
        id: location.id,
        label: `${getChapterDescriptor(location.chapter).shortLabel} — ${location.name}`
      }))
    ];
  }

  public getDevPhenomenonSelect(): HTMLSelectElement | null {
    return this.devPhenomenonSelectEl;
  }

  public ensureDevTestCharacter(): void {
    const { state, data } = this.deps;
    if (state.character) return;
    createCharacter(
      state,
      {
        name: 'Mściwój',
        classId: 'miecz',
        attributes: {
          sila: 8,
          zrecznosc: 7,
          krzepa: 5,
          bystrosc: 5,
          rozum: 6,
          oglada: 5,
          fart: 5
        },
        tagged: ['sieczna', 'wymowa', 'skradanie']
      },
      data
    );
    grantXp(state, 160, data);
    state.character!.money += 15;
    state.flags.ukryte_insygnia = true;
  }

  public setShowcaseHeroModel(model: ShowcaseHeroModelKey): void {
    const { state, data, engine } = this.deps;
    this.showcaseHeroModel = model;
    if (state.character) {
      state.character.classId = model === 'sword' ? 'miecz' : 'wlocznia';
      delete state.inventory.equipped.bron;
      delete state.inventory.equipped.bron_druga;
      delete state.inventory.equipped.tarcza;
      engine.syncFromOstrzeState(state, data);
    } else {
      engine.player.recipe.equipment.mainHand =
        model === 'sword' ? 'weapon_sunblade_longsword' : 'weapon_astral_staff';
      engine.player.recipe.equipment.offHand = null;
      engine.player.recipe.title =
        model === 'sword' ? 'Szermierz · Miecz 3D' : 'Włóczniczka · Włócznia 3D';
    }
    this.updateShowcaseModelButtons();
  }

  public syncShowcase3DBar(): void {
    const { engine, inspectorRoot, hudRoot, isShowcase3DMode } = this.deps;
    const isActive = engine.activeCustomSceneId === MODEL_SHOWCASE_SCENE_ID;
    if (!isActive) {
      this.stopShowcaseChoreographyLoop();
      if (this.showcaseBarEl) this.showcaseBarEl.style.display = 'none';
      inspectorRoot.style.display = '';
      hudRoot.style.display = '';
      return;
    }
    this.startShowcaseChoreographyLoop();
    inspectorRoot.style.display = 'none';
    if (isShowcase3DMode) {
      hudRoot.style.display = 'none';
    }
    if (!this.showcaseBarEl) {
      const bar = document.createElement('div');
      bar.className = 'ostrze-showcase3d-bar';
      bar.setAttribute('data-testid', 'showcase3d-bar');
      bar.style.cssText =
        'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:1200;display:flex;align-items:center;gap:6px;flex-wrap:nowrap;padding:6px 10px;border-radius:10px;background:rgba(15,17,22,0.88);border:1px solid rgba(198,162,100,0.45);color:#ece5d5;font:12px/1.2 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.55);backdrop-filter:blur(8px);';

      const makeModelBtn = (
        label: string,
        title: string,
        onClick: () => void
      ): HTMLButtonElement => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.title = title;
        b.style.cssText =
          'padding:5px 10px;border-radius:6px;border:1px solid rgba(198,162,100,0.32);background:rgba(34,38,46,0.92);color:#f1ead8;cursor:pointer;font:12px/1.2 system-ui,sans-serif;white-space:nowrap;';
        b.addEventListener('click', onClick);
        return b;
      };

      this.showcaseSwordBtn = makeModelBtn(
        '⚔️ Miecznik [1]',
        'Przełącz model 3D postaci: Miecznik',
        () => this.setShowcaseHeroModel('sword')
      );
      this.showcaseSpearBtn = makeModelBtn(
        '🔱 Włóczniczka [2]',
        'Przełącz model 3D postaci: Włóczniczka',
        () => this.setShowcaseHeroModel('spear')
      );

      bar.appendChild(this.showcaseSwordBtn);
      bar.appendChild(this.showcaseSpearBtn);
      document.body.appendChild(bar);
      this.showcaseBarEl = bar;
    }
    this.updateShowcaseModelButtons();
    this.showcaseBarEl.style.display = 'flex';
  }

  public switchToDevLocation(locationId: string): void {
    const {
      engine,
      sceneView,
      modalUi,
      state,
      data,
      ensureChapterDirector,
      setActiveChapter,
      setDevTeleportInFlight,
      onRefreshUi
    } = this.deps;

    if (locationId === MODEL_SHOWCASE_SCENE_ID) {
      this.teleportSeq += 1;
      setDevTeleportInFlight(false);
      modalUi.closeAll();
      if (!state.character) this.ensureDevTestCharacter();
      this.setShowcaseHeroModel(this.showcaseHeroModel);
      engine.registerCustomScene(createModelShowcase3DScene());
      if (!engine.loadCustomScene(MODEL_SHOWCASE_SCENE_ID)) return;
      sceneView.targetZoom = 1.35;
      sceneView.centerCameraOnPlayer();
      this.syncShowcase3DBar();
      onRefreshUi();
      return;
    }

    const location = OSTRZE_LOCATIONS.find((candidate) => candidate.id === locationId);
    if (!location) return;
    modalUi.closeAll();
    if (!state.character) this.ensureDevTestCharacter();

    const mySeq = ++this.teleportSeq;
    setDevTeleportInFlight(true);
    void ensureChapterDirector(location.chapter)
      .then((targetDir) => {
        if (mySeq !== this.teleportSeq) return;
        engine.syncFromOstrzeState(state, data);
        if (!engine.loadCustomScene(location.id)) return;
        this.syncShowcase3DBar();
        setActiveChapter(location.chapter);
        state.world.location = location.id;
        targetDir.activateForDevTeleport();
        ostrzeAudio.setAmbience(location.ambience);
        syncWorldLighting(state, data, engine);
        targetDir.refreshUiPanel();
        modalUi.showToast(
          `DEV: teleport do ${location.name}; postać i stan świata zachowane.`,
          'info'
        );
        onRefreshUi();
      })
      .catch((error) => {
        if (mySeq !== this.teleportSeq) return;
        console.error(`Failed to load ${location.chapter} for DEV teleport:`, error);
        modalUi.showToast(
          `Nie udało się załadować ${getChapterDescriptor(location.chapter).shortLabel}.`,
          'info'
        );
      })
      .finally(() => {
        if (mySeq === this.teleportSeq) {
          setDevTeleportInFlight(false);
        }
      });
  }

  public mountDevPhenomenonBar(): void {
    if (!this.deps.isDevMode || this.devPhBarEl) return;
    const { state, data, engine, onRefreshUi } = this.deps;

    const devPhBar = document.createElement('div');
    devPhBar.className = 'ostrze-dev-phenomenon-bar';
    const label = document.createElement('span');
    label.className = 'ostrze-dev-phenomenon-label';
    label.textContent = 'DEV Zjawisko:';
    const select = document.createElement('select');
    select.className = 'ostrze-dev-phenomenon-select';
    select.setAttribute('data-action', 'dev-phenomenon-select');
    const noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = 'Brak (czysta pogoda)';
    select.appendChild(noneOpt);
    for (const ph of ORIGIN_DATA.phenomena) {
      const opt = document.createElement('option');
      opt.value = ph.id;
      opt.textContent = ph.name;
      select.appendChild(opt);
    }
    select.addEventListener('change', () => {
      const val = select.value || null;
      state.world.activePhenomenon = val;
      state.vars.phenomenon_hours_left = val ? 4 : 0;
      syncWorldLighting(state, data, engine);
      onRefreshUi();
    });
    devPhBar.appendChild(label);
    devPhBar.appendChild(select);
    document.body.appendChild(devPhBar);
    this.devPhBarEl = devPhBar;
    this.devPhenomenonSelectEl = select;
  }

  public dispose(): void {
    this.stopShowcaseChoreographyLoop();
    this.showcaseBarEl?.remove();
    this.showcaseBarEl = null;
    this.devPhBarEl?.remove();
    this.devPhBarEl = null;
    this.devPhenomenonSelectEl = null;
  }

  private updateShowcaseModelButtons(): void {
    const applyBtnStyle = (btn: HTMLButtonElement | null, active: boolean): void => {
      if (!btn) return;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.style.background = active
        ? 'linear-gradient(180deg, rgba(140, 96, 42, 0.95), rgba(96, 62, 24, 0.95))'
        : 'rgba(34, 38, 46, 0.92)';
      btn.style.borderColor = active ? '#ebc97f' : 'rgba(198, 162, 100, 0.32)';
      btn.style.color = active ? '#fff8e6' : '#f1ead8';
      btn.style.fontWeight = active ? '600' : '400';
    };
    applyBtnStyle(this.showcaseSwordBtn, this.showcaseHeroModel === 'sword');
    applyBtnStyle(this.showcaseSpearBtn, this.showcaseHeroModel === 'spear');
  }

  private stopShowcaseChoreographyLoop(): void {
    if (this.showcaseRafId !== null) {
      cancelAnimationFrame(this.showcaseRafId);
      this.showcaseRafId = null;
    }
  }

  private startShowcaseChoreographyLoop(): void {
    if (this.showcaseRafId !== null) return;
    const { engine, sceneView } = this.deps;
    this.showcaseLastTs = performance.now();
    const tick = (now: number): void => {
      if (engine.activeCustomSceneId !== MODEL_SHOWCASE_SCENE_ID) {
        this.showcaseRafId = null;
        return;
      }
      const dtSec = Math.min(0.1, Math.max(0, (now - this.showcaseLastTs) / 1000));
      this.showcaseLastTs = now;
      stepModelShowcaseChoreography(
        engine.npcs,
        dtSec,
        this.showcaseChoreography,
        (attacker, defender) => {
          sceneView.spawnCombatHitVfx(
            defender.x,
            defender.y,
            defender.z + 0.72,
            false,
            false,
            defender.x - attacker.x,
            defender.y - attacker.y
          );
          sceneView.spawnSlashArc(
            attacker.x,
            attacker.y,
            defender.x,
            defender.y,
            0xd6c7b2,
            attacker.z + 0.55,
            defender.z + 0.55,
            0.85,
            'claw'
          );
          sceneView.spawnGroundDecal(defender.x, defender.y, defender.z, 'blood', 0.65);
        }
      );
      this.showcaseRafId = requestAnimationFrame(tick);
    };
    this.showcaseRafId = requestAnimationFrame(tick);
  }
}
