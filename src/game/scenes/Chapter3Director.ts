import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import { registerChapter3Data } from '../data/chapter3Data';
import { ORIGIN_DATA } from '../data/originData';
import type { OriginGameData, OriginTravelEventDef, OstrzeGameState } from '../data/originTypes';
import {
  createKraterGwiazdyScene,
  createKryptaAstrolabiumScene,
  createMenhiryScene,
  createObserwatoriumScene,
  createOstatniaStraznicaScene,
  createPoleSzklaScene,
  createRozbitaLodzScene,
  createRuinyStacjiScene,
  createSzczelinaOdlamkowScene,
  createWrakMaszynyScene,
  createZapadliskoCiszyScene
} from '../maps/chapter3Maps';
import { grantXp } from '../rules/character';
import type { SeededRng } from '../rules/dice';
import { startOstrzeDialogue } from '../rules/dialogueEngine';
import { getStats } from '../rules/stats';
import { advanceMinutes, clockOf, timeOfDay, waitUntilHour } from '../rules/time';
import {
  describeTravelEncounterPreview,
  getEffectiveTravelMinutes,
  getOstrzeLocationMeta,
  markOstrzeLocationVisited,
  rollOriginTravelEncounter
} from '../rules/travel';
import type { OstrzeModalUi } from '../ui/OstrzeModalUi';
import {
  addInventoryItem,
  finishPendingTravelAfterCombat,
  formatChapterHudStatus,
  openChapterTravelModal,
  removeHostileNpcs,
  requestChapterPointOfNoReturn,
  restUntilMorningInHub,
  tryTriggerHubVisitor,
  type PendingTravelResolution
} from './chapterDirectorHelpers';
import { type IChapterDirector } from './chapterRegistry';
import {
  launchRoadEncounterCombatArena,
  type RoadEncounterCombatLaunch
} from './roadEncounterRunner';

export type Chapter3CombatStage =
  | 'none'
  | 'pole_szkla_fight'
  | 'krater_fight'
  | 'wrak_fight'
  | 'zapadlisko_fight'
  | 'ostatnia_strazica_fight'
  | 'lodz_fight'
  | 'ruiny_stacji_boss'
  | 'szczelina_odlamkow_fight'
  | 'krypta_astrolabium_fight'
  | 'travel_encounter';

export const CHAPTER3_SCENES = new Set([
  'obserwatorium',
  'pole_szkla',
  'krater_gwiazdy',
  'menhiry',
  'wrak_maszyny',
  'zapadlisko_ciszy',
  'ostatnia_strazica',
  'rozbita_lodz',
  'ruiny_stacji',
  'szczelina_odlamkow',
  'krypta_astrolabium'
]);

const CHAPTER3_SCENE_TITLES: Readonly<Record<string, string>> = {
  obserwatorium: 'Obserwatorium na Szklanym Wzgórzu (Akt III)',
  pole_szkla: 'Pole Szkła (Akt III)',
  krater_gwiazdy: 'Krater Spadłej Gwiazdy (Akt III)',
  menhiry: 'Krąg Menhirów (Akt III)',
  wrak_maszyny: 'Wrak Maszyny (Akt III)',
  zapadlisko_ciszy: 'Zapadlisko Ciszy (Akt III)',
  ostatnia_strazica: 'Ostatnia Strażnica (Akt III)',
  rozbita_lodz: 'Rozbita łódź z nieba (Akt III)',
  ruiny_stacji: 'Ruiny stacji (Akt III — Finał)',
  szczelina_odlamkow: 'Szczelina Odłamków (Zlecenie poboczne)',
  krypta_astrolabium: 'Krypta Astrolabium (Zlecenie poboczne)'
};

const CHAPTER3_COMBAT_STAGE_BY_LOC: Readonly<Record<string, Chapter3CombatStage>> = {
  pole_szkla: 'pole_szkla_fight',
  krater_gwiazdy: 'krater_fight',
  wrak_maszyny: 'wrak_fight',
  zapadlisko_ciszy: 'zapadlisko_fight',
  ostatnia_strazica: 'ostatnia_strazica_fight',
  rozbita_lodz: 'lodz_fight',
  ruiny_stacji: 'ruiny_stacji_boss',
  szczelina_odlamkow: 'szczelina_odlamkow_fight',
  krypta_astrolabium: 'krypta_astrolabium_fight'
};

export class Chapter3Director implements IChapterDirector {
  public readonly engine: OstrzeEngineState;
  public readonly data: OriginGameData;
  public readonly state: OstrzeGameState;
  public readonly rng: SeededRng;
  private ui: OstrzeModalUi | null;
  private readonly onUiRefresh?: () => void;

  public activeCombatStage: Chapter3CombatStage = 'none';
  public chapter3Completed = false;
  public glassResonanceActive = false;
  private pendingTravel: PendingTravelResolution | null = null;

  public onSaveRequested?: () => void;
  public onLoadRequested?: () => void;
  public onAutoSave?: () => void;
  public onKeyRequested?: () => void;
  public onDefeatToPrologue?: () => void;
  public onChapter3Completed?: () => void;
  public onExportHeroKey?: () => void;
  public onNewGame?: () => void;
  public hasSave?: () => boolean;

  constructor(opts: {
    engine: OstrzeEngineState;
    state: OstrzeGameState;
    rng: SeededRng;
    ui?: OstrzeModalUi | null;
    data?: OriginGameData;
    onUiRefresh?: () => void;
  }) {
    this.engine = opts.engine;
    this.data = opts.data ?? ORIGIN_DATA;
    this.state = opts.state;
    this.rng = opts.rng;
    this.ui = opts.ui ?? null;
    this.onUiRefresh = opts.onUiRefresh;

    registerChapter3Data(this.data);
    this.registerChapter3Scenes();
  }

  private registerChapter3Scenes(): void {
    this.engine.registerCustomScene(createObserwatoriumScene());
    this.engine.registerCustomScene(createPoleSzklaScene({ cleared: Boolean(this.state.flags.pole_szkla_oczyszczone) }));
    this.engine.registerCustomScene(createKraterGwiazdyScene({ cleared: Boolean(this.state.flags.krater_oczyszczony) }));
    this.engine.registerCustomScene(createMenhiryScene());
    this.engine.registerCustomScene(createWrakMaszynyScene({ cleared: Boolean(this.state.flags.wrak_oczyszczony) }));
    this.engine.registerCustomScene(createZapadliskoCiszyScene({ cleared: Boolean(this.state.flags.zapadlisko_oczyszczone) }));
    this.engine.registerCustomScene(
      createOstatniaStraznicaScene({ cleared: Boolean(this.state.flags.ostatnia_strazica_oczyszczona) })
    );
    this.engine.registerCustomScene(createRozbitaLodzScene({ cleared: Boolean(this.state.flags.lodz_oczyszczona) }));
    this.engine.registerCustomScene(createRuinyStacjiScene({ bossDefeated: Boolean(this.state.flags.akt3b_koniec) }));
    this.engine.registerCustomScene(createSzczelinaOdlamkowScene({ cleared: Boolean(this.state.flags.szczelina_odlamkow_oczyszczona) }));
    this.engine.registerCustomScene(createKryptaAstrolabiumScene({ cleared: Boolean(this.state.flags.krypta_astrolabium_oczyszczona) }));
  }

  private bindHooks(): void {
    this.engine.onNpcInteract = (npcId) => this.handleNpcInteract(npcId);
    this.engine.onPropInteract = (propId) => this.handlePropInteract(propId);
    this.engine.onCombatEnded = (outcome) => this.handleCombatEnded(outcome);
  }

  private syncHeroTo25D(): void {
    this.engine.syncFromOstrzeState(this.state, this.data);
    this.onUiRefresh?.();
  }

  private addItem(itemId: string, qty = 1): void {
    addInventoryItem(this.state, itemId, qty);
  }

  public enterDefaultScene(): void {
    this.enterObserwatorium(true);
  }

  public enterObserwatorium(showIntro = true): void {
    this.bindHooks();
    this.state.world.location = 'obserwatorium';
    markOstrzeLocationVisited(this.state, 'obserwatorium');
    if (!this.state.quests.watek_obserwatorium) {
      this.state.quests.watek_obserwatorium = 'active';
    }
    if (!this.state.quests.przyjecie_w_obserwatorium) {
      this.state.quests.przyjecie_w_obserwatorium = 'active';
    }
    this.engine.registerCustomScene(createObserwatoriumScene());
    this.engine.loadCustomScene('obserwatorium');
    ostrzeAudio.setAmbience('dawn');
    ostrzeAudio.setMusicTheme('astral');
    this.syncHeroTo25D();
    this.refreshUiPanel();

    if (showIntro && this.ui && !this.state.flags.akt3_intro_seen) {
      this.state.flags.akt3_intro_seen = true;
      const introScene = this.data.story.scenes.find((s) => s.id === 'akt3b_wejscie');
      this.ui.showNarrative({
        title: 'Akt III — Obserwatorium na Szklanym Wzgórzu',
        subtitle: 'Gwiazdy, szkło i kuźnia gwiezdnego metalu',
        artId: 'obserwatorium',
        text:
          typeof introScene?.text === 'string'
            ? introScene.text
            : 'Na szczycie Szklanego Wzgórza stoi stare obserwatorium Hieronima. Porozmawiaj z astrologiem i Brygidą, zbadaj Pole Szkła oraz Krater Spadłej Gwiazdy i przygotuj się na spotkanie z Pełnomocnikiem Rdzenia w Ruinach Stacji.',
        buttonLabel: 'Wkrocz do Obserwatorium',
        onContinue: () => {
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
    } else if (!showIntro && this.ui) {
      tryTriggerHubVisitor({
        locationId: 'obserwatorium',
        state: this.state,
        data: this.data,
        rng: this.rng,
        ui: this.ui,
        engine: this.engine,
        onAfterVisitor: () => {
          this.syncHeroTo25D();
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
    }
  }

  public enterLocation(locId: string, skipTimeAdvance = false): void {
    this.bindHooks();
    const target = CHAPTER3_SCENES.has(locId) ? locId : 'obserwatorium';
    const meta = getOstrzeLocationMeta(target);
    if (!skipTimeAdvance && meta && target !== this.state.world.location) {
      advanceMinutes(
        this.state,
        getEffectiveTravelMinutes(meta.travelMinutes, this.state, this.data),
        this.data
      );
    }
    this.state.world.location = target;
    markOstrzeLocationVisited(this.state, target);

    if (target === 'obserwatorium') {
      this.engine.registerCustomScene(createObserwatoriumScene());
    } else if (target === 'pole_szkla') {
      this.engine.registerCustomScene(createPoleSzklaScene({ cleared: Boolean(this.state.flags.pole_szkla_oczyszczone) }));
    } else if (target === 'krater_gwiazdy') {
      this.engine.registerCustomScene(createKraterGwiazdyScene({ cleared: Boolean(this.state.flags.krater_oczyszczony) }));
    } else if (target === 'menhiry') {
      this.engine.registerCustomScene(createMenhiryScene());
    } else if (target === 'wrak_maszyny') {
      this.engine.registerCustomScene(createWrakMaszynyScene({ cleared: Boolean(this.state.flags.wrak_oczyszczony) }));
    } else if (target === 'zapadlisko_ciszy') {
      this.engine.registerCustomScene(createZapadliskoCiszyScene({ cleared: Boolean(this.state.flags.zapadlisko_oczyszczone) }));
    } else if (target === 'ostatnia_strazica') {
      this.engine.registerCustomScene(
        createOstatniaStraznicaScene({ cleared: Boolean(this.state.flags.ostatnia_strazica_oczyszczona) })
      );
    } else if (target === 'rozbita_lodz') {
      this.engine.registerCustomScene(createRozbitaLodzScene({ cleared: Boolean(this.state.flags.lodz_oczyszczona) }));
    } else if (target === 'ruiny_stacji') {
      this.engine.registerCustomScene(createRuinyStacjiScene({ bossDefeated: Boolean(this.state.flags.akt3b_koniec) }));
    } else if (target === 'szczelina_odlamkow') {
      this.engine.registerCustomScene(createSzczelinaOdlamkowScene({ cleared: Boolean(this.state.flags.szczelina_odlamkow_oczyszczona) }));
    } else if (target === 'krypta_astrolabium') {
      this.engine.registerCustomScene(createKryptaAstrolabiumScene({ cleared: Boolean(this.state.flags.krypta_astrolabium_oczyszczona) }));
    }

    this.engine.loadCustomScene(target);
    ostrzeAudio.setAmbience(meta?.ambience ?? 'dawn');
    ostrzeAudio.setMusicTheme('astral');
    this.syncHeroTo25D();
    this.refreshUiPanel();

    if (target === 'obserwatorium' && !skipTimeAdvance && this.ui) {
      tryTriggerHubVisitor({
        locationId: 'obserwatorium',
        state: this.state,
        data: this.data,
        rng: this.rng,
        ui: this.ui,
        engine: this.engine,
        onOpenShop: (shopId) => this.openShop(shopId),
        onAfterVisitor: () => {
          this.syncHeroTo25D();
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
    }
  }

  public activateForDevTeleport(): void {
    this.bindHooks();
    this.registerChapter3Scenes();
  }

  public resetRuntimeState(): void {
    this.activeCombatStage = 'none';
    this.pendingTravel = null;
    this.chapter3Completed = false;
    this.glassResonanceActive = false;
  }

  public restoreFromSave(sceneId: string): void {
    this.chapter3Completed = Boolean(this.state.flags.akt3b_koniec);
    this.glassResonanceActive = Boolean(this.state.flags.ch3_glass_resonance_ready);
    this.enterLocation(CHAPTER3_SCENES.has(sceneId) ? sceneId : 'obserwatorium', true);
  }

  private handleNpcInteract(npcId: string): boolean {
    const actor = this.engine.npcs.find((n) => n.id === npcId);
    if (!actor) return false;

    if (actor.combat?.isHostile && actor.combat.isAlive) {
      const dlgId = actor.dialogueId;
      const seenFlag = dlgId ? `dlg_${dlgId}_seen` : '';
      if (dlgId && this.data.prologueDialogues[dlgId] && this.ui && !this.state.flags[seenFlag]) {
        this.state.flags[seenFlag] = true;
        const session = startOstrzeDialogue(dlgId, this.state, this.data);
        this.ui.showDialogue(session, {
          onClosed: () => {
            this.syncHeroTo25D();
            this.startSceneCombat(actor.id);
          }
        });
        return true;
      }
      this.startSceneCombat(actor.id);
      return true;
    }

    if (actor.id === 'npc_alchemik_gwiazdy' && this.ui) {
      if (this.data.prologueDialogues.road_gwiazdy_alchemik && !this.state.flags.dlg_alchemik_gwiazdy_seen) {
        this.state.flags.dlg_alchemik_gwiazdy_seen = true;
        const session = startOstrzeDialogue('road_gwiazdy_alchemik', this.state, this.data);
        this.ui.showDialogue(session, {
          onClosed: () => {
            this.syncHeroTo25D();
            this.openShop('wedrowny_gwiazdy');
          }
        });
      } else {
        this.openShop('wedrowny_gwiazdy');
      }
      return true;
    }

    if (actor.dialogueId && this.data.prologueDialogues[actor.dialogueId] && this.ui) {
      const session = startOstrzeDialogue(actor.dialogueId, this.state, this.data);
      this.ui.showDialogue(session, {
        onOpenShop: (shopId) => this.openShop(shopId),
        onClosed: () => {
          this.syncHeroTo25D();
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
      return true;
    }
    return false;
  }

  private startSceneCombat(enemyId: string): void {
    const loc = this.state.world.location;
    this.activeCombatStage = CHAPTER3_COMBAT_STAGE_BY_LOC[loc] ?? 'none';

    this.ui?.setHubPanel(null);
    this.engine.startCombatWithEnemy(enemyId);
    if (this.glassResonanceActive && this.engine.player.combat) {
      this.glassResonanceActive = false;
      this.state.flags.ch3_glass_resonance_ready = false;
      this.engine.player.combat.ap = Math.min(
        this.engine.player.combat.maxAp + 2,
        this.engine.player.combat.ap + 2
      );
      this.engine.addLog(
        '✨ Energia Rezonansu Szklanego spływa na broń w 1. turze walki (+2 AP)!',
        'important'
      );
    }
  }

  public activateGlassResonance(): void {
    const sceneFlag = `ch3_resonance_${this.state.world.location}`;
    if (this.state.flags[sceneFlag]) {
      this.ui?.showToast('Kryształ rezonansu w tej strefie już wygasł.', 'info');
      return;
    }
    this.state.flags[sceneFlag] = true;
    this.state.flags.ch3_glass_resonance_ready = true;
    this.glassResonanceActive = true;
    ostrzeAudio.playStarGlassShatterSfx(1.0);
    if (this.engine.player.combat) {
      this.engine.player.combat.ap = Math.min(
        this.engine.player.combat.maxAp + 2,
        this.engine.player.combat.ap + 2
      );
    }
    this.state.vars.wola = (this.state.vars.wola ?? 0) + 1;
    this.engine.addLog(
      '✨ Rezonans szklanego pola! Kryształ wzmacnia Ostrze (+2 AP w nadchodzącej turze, +1 Wola).',
      'important'
    );
    this.ui?.showToast('✨ Pole Rezonansu: +2 AP i +1 Wola!', 'gold');
    this.refreshUiPanel();
  }

  private handlePropInteract(propId: string): boolean {
    if (propId === 'obs_drogowskaz' || propId.endsWith('_exit_sign')) {
      this.openTravelModal();
      return true;
    }

    if (propId === 'obs_tablica_zlecen') {
      this.openSideQuestBoard();
      return true;
    }

    if (propId === 'obs_czeladna') {
      this.restAtObservatory();
      return true;
    }

    if (propId === 'obs_kram') {
      this.openShop('zapasy_obserwatorium');
      return true;
    }

    if (propId === 'obs_kuznia_brygidy') {
      this.openShop('warsztat_brygidy');
      return true;
    }

    if (propId === 'obs_warsztat_ulepszenia') {
      this.openBrygidaUpgrades();
      return true;
    }

    if (propId === 'obs_wieza_hieronima') {
      if (!this.state.flags.obs_archiwum_przeczytane) {
        this.state.flags.obs_archiwum_przeczytane = true;
        this.state.vars.wola = (this.state.vars.wola ?? 0) + 1;
        const xp = grantXp(this.state, 45, this.data);
        this.ui?.showNarrative({
          title: 'Wieża Obserwacyjna — Archiwum i Taras',
          subtitle: 'Zapiski Hieronima o spadających gwiazdach',
          artId: 'obserwatorium',
          text: 'Na górnym tarasie stoją mosiężne soczewki wymierzone w Krater i daleką północną wyspę. W księgach Hieronima znajdujesz wykresy z trzech stuleci: „Każdy upadek gwiazdy budził echo pod Łysą Skałą. Kto dotknie rdzenia bez silnej woli, ten słyszy już tylko głos długu.” (+45 XP, +1 Wola)',
          buttonLabel: 'Zamknij księgi',
          onContinue: () => {
            this.syncHeroTo25D();
            this.refreshUiPanel();
            this.onAutoSave?.();
          }
        });
        this.engine.addLog(`🔭 Zbadano Archiwum Wieży Hieronima (+45 XP, +1 Wola, Poz. ${xp.newLevel}).`, 'important');
      } else {
        this.ui?.showToast('Z tarasu wieży widać dymy nad dalekim frontem na północy.', 'info');
      }
      return true;
    }

    if (propId === 'ps_crys_1' && this.ui && this.data.prologueDialogues.szklo) {
      const session = startOstrzeDialogue('szklo', this.state, this.data);
      this.ui.showDialogue(session, { onClosed: () => this.refreshUiPanel() });
      return true;
    }

    if (propId === 'rl_kadlub') {
      if (!this.state.flags.rl_wlaz_zbadany) {
        this.state.flags.rl_wlaz_zbadany = true;
        this.addItem('odlamek_rdzenia', 1);
        if (this.state.character) this.state.character.money += 35;
        const xp = grantXp(this.state, 65, this.data);
        this.ui?.showNarrative({
          title: 'Właz Rozbitej Łodzi z Nieba',
          subtitle: 'Zapisy pokładowe obcej konstrukcji',
          artId: 'krater_gwiazdy',
          text: 'Otwierasz pogięty właz kadłuba. Wewnątrz chłodne kryształy wciąż przechowują echa podróży sprzed wieków. Wśród zwojów znajdujesz Czysty Odłamek Rdzenia oraz 35 groszy pozostawionych przez poprzednich badaczy.',
          buttonLabel: 'Zabierz znalezisko',
          onContinue: () => {
            this.syncHeroTo25D();
            this.refreshUiPanel();
            this.onAutoSave?.();
          }
        });
        this.engine.addLog(`🛸 Zbadano właz Rozbitej Łodzi: +Czysty Odłamek Rdzenia, +35 gr, +65 XP (Poz. ${xp.newLevel}).`, 'important');
      } else {
        this.ui?.showToast('Komora rozbitej łodzi została już przebadana.', 'info');
      }
      return true;
    }

    if (propId === 'rs_rdzen') {
      if (this.engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive)) {
        this.ui?.showToast('Najpierw pokonaj Pełnomocnika Rdzenia i jego obstawę!', 'info');
        return true;
      }
      if (!this.state.flags.rs_archiwum_odczytane) {
        this.state.flags.rs_archiwum_odczytane = true;
        this.state.vars.wola = (this.state.vars.wola ?? 0) + 1;
        const xp = grantXp(this.state, 75, this.data);
        this.engine.addLog(`🏛️ Odczytano Archiwum Głównego Rdzenia Stacji (+75 XP, +1 Wola, Poz. ${xp.newLevel}).`, 'important');
        this.syncHeroTo25D();
        this.onAutoSave?.();
      }
      this.ui?.showNarrative({
        title: 'Główny Rdzeń Stacji — Archiwum',
        subtitle: 'Ślad prowadzi nad rzekę Szarą',
        artId: 'ruiny_stacji',
        text: 'Rdzeń stacji cichnie, ujawniając ostatni zapis: sieć rezonansu zasila nie tylko Szklane Wzgórza, ale i broń używaną na linii frontu między Cesarstwem a Jarnowem. Droga na Front (Akt IVa) stoi otworem.',
        buttonLabel: this.onChapter3Completed ? 'Ruszaj na Front (Akt IVa)' : 'Zamknij Archiwum',
        onContinue: () => {
          if (this.onChapter3Completed) {
            this.requestEnterChapter4a();
          } else {
            this.refreshUiPanel();
          }
        }
      });
      return true;
    }

    if (propId === 'ka_sarc') {
      if (this.state.flags.ka_sarc_zbadany) {
        this.ui?.showToast('Runy na Sarkofagu Mistrza Astrolabium zostały już odczytane.', 'info');
        return true;
      }
      const st = getStats(this.state, this.data);
      this.state.flags.ka_sarc_zbadany = true;
      if (st.skills.wiedza_tajemna >= 25 || st.attributes.bystrosc >= 7) {
        this.addItem('zlom_stalowy', 3);
        if (this.state.character) this.state.character.money += 45;
        this.state.vars.wola = (this.state.vars.wola ?? 0) + 1;
        const xp = grantXp(this.state, 85, this.data);
        this.ui?.showToast('🧭 Odczytano pieczęć Sarkofagu! +45 gr, +3 Złom stalowy, +1 Wola, +85 XP.', 'gold');
        this.engine.addLog(`🧭 Rozwiązano zagadkę Sarkofagu Mistrza Astrolabium (+85 XP, +45 gr, Poz. ${xp.newLevel}).`, 'important');
      } else {
        const xp = grantXp(this.state, 35, this.data);
        this.ui?.showToast('🧭 Zbadałeś inskrypcje na sarkofagu (+35 XP).', 'info');
        this.engine.addLog(`🧭 Obejrzano Sarkofag Mistrza Astrolabium (+35 XP, Poz. ${xp.newLevel}).`, 'info');
      }
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    if (propId === 'zap_szkielet' && this.ui && this.data.prologueDialogues.znal_szkielet_zwiadowcy) {
      if (this.state.flags.zap_szkielet_looted) {
        this.ui.showToast('Szkielet zwiadowcy został już przeszukany.', 'info');
        return true;
      }
      this.state.flags.zap_szkielet_looted = true;
      const session = startOstrzeDialogue('znal_szkielet_zwiadowcy', this.state, this.data);
      this.ui.showDialogue(session, {
        onClosed: () => {
          this.syncHeroTo25D();
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
      return true;
    }

    if (propId === 'rl_szkielet' && this.ui && this.data.prologueDialogues.znal_metalowy_szkielet) {
      if (this.state.flags.rl_szkielet_looted) {
        this.ui.showToast('Metalowy szkielet przy łodzi został już przeszukany.', 'info');
        return true;
      }
      this.state.flags.rl_szkielet_looted = true;
      const session = startOstrzeDialogue('znal_metalowy_szkielet', this.state, this.data);
      this.ui.showDialogue(session, {
        onClosed: () => {
          this.syncHeroTo25D();
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
      return true;
    }

    if (propId === 'szo_zagon' && this.ui && this.data.prologueDialogues.znal_szklany_zagon) {
      if (this.state.flags.szo_zagon_looted) {
        this.ui.showToast('Szklany zagon został już przeszukany.', 'info');
        return true;
      }
      this.state.flags.szo_zagon_looted = true;
      const session = startOstrzeDialogue('znal_szklany_zagon', this.state, this.data);
      this.ui.showDialogue(session, {
        onClosed: () => {
          this.syncHeroTo25D();
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
      return true;
    }

    if (propId === 'obs_altar_kuznia') {
      if (this.ui && !this.state.flags.bron_gwiazd_wykuta && (this.state.flags.krater_zbadany || this.state.flags.stara_kopalnia_oczyszczona)) {
        this.openForgeStarWeaponChoice();
      } else if (this.state.flags.bron_gwiazd_wykuta) {
        this.openShop('warsztat_brygidy');
      } else {
        this.forgeStarWeapon();
      }
      return true;
    }

    if (propId.includes('_crys') || propId.includes('_rezonans')) {
      this.activateGlassResonance();
      return true;
    }

    if (propId === 'obs_skrzynia_set') {
      if (this.state.flags.obs_skrzynia_otwarta) {
        this.ui?.showToast('Kufer Bractwa Astrolabium jest już pusty.', 'info');
        return true;
      }
      this.state.flags.obs_skrzynia_otwarta = true;
      this.addItem('plaszcz_obserwatora', 1);
      if (this.state.character) this.state.character.money += 30;
      const xp = grantXp(this.state, 45, this.data);
      this.engine.addLog(
        `✨ Odnaleziono Płaszcz Gwiezdnego Obserwatora (Set 1/3), +30 gr, +45 XP (Poz. ${xp.newLevel})!`,
        'important'
      );
      this.ui?.showToast('Zdobyto: Płaszcz Gwiezdnego Obserwatora (Set)', 'gold');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    if (propId === 'men_altar' && this.ui && this.data.prologueDialogues.menhir) {
      const session = startOstrzeDialogue('menhir', this.state, this.data);
      this.ui.showDialogue(session, { onClosed: () => this.refreshUiPanel() });
      return true;
    }

    if (propId === 'wrak_panel' && this.ui && this.data.prologueDialogues.panel_wraku) {
      const session = startOstrzeDialogue('panel_wraku', this.state, this.data);
      this.ui.showDialogue(session, { onClosed: () => this.refreshUiPanel() });
      return true;
    }

    if (propId === 'kg_rdzen') {
      if (!this.state.flags.krater_zbadany) {
        this.state.flags.krater_zbadany = true;
        this.addItem('odlamek_rdzenia', 1);
        const xp = grantXp(this.state, 80, this.data);
        this.engine.addLog(
          `☄️ Pozyskano gwiezdną rudę z Krateru! Możesz teraz wykuć broń gwiazd w Obserwatorium (+80 XP, Poz. ${xp.newLevel}).`,
          'important'
        );
        this.ui?.showToast('Zebrano gwiezdną rudę! Wróć do kuźni w Obserwatorium.', 'gold');
        this.onAutoSave?.();
      } else {
        this.ui?.showToast('Rdzeń krateru został już przebadany.', 'info');
      }
      return true;
    }

    if (propId === 'szo_chest') {
      if (this.state.flags.szo_chest_looted) {
        this.ui?.showToast('Skrzynia w Szczelinie Odłamków jest już pusta.', 'info');
        return true;
      }
      if (this.engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive)) {
        this.ui?.showToast('Najpierw pokonaj strażników strzegących szczeliny!', 'info');
        return true;
      }
      this.state.flags.szo_chest_looted = true;
      this.addItem('rekawice_szklane', 1);
      this.addItem('odlamek_rdzenia', 1);
      if (this.state.character) this.state.character.money += 45;
      this.state.quests.zlecenie_szczelina_odlamkow = 'completed';
      const xp = grantXp(this.state, 110, this.data);
      this.engine.addLog(
        `💎 Szczelina Odłamków ukończona! Zdobyto Rękawice ze Szklanego Splatu (Set), Czysty Odłamek Rdzenia, +45 gr, +110 XP (Poz. ${xp.newLevel}).`,
        'important'
      );
      this.ui?.showToast('Zdobyto element setu: Rękawice ze Szklanego Splatu!', 'gold');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    if (propId === 'ka_chest') {
      if (this.state.flags.ka_chest_looted) {
        this.ui?.showToast('Relikwiarz Astrolabium jest już pusty.', 'info');
        return true;
      }
      if (this.engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive)) {
        this.ui?.showToast('Najpierw pokonaj kustoszów strzegących krypty!', 'info');
        return true;
      }
      this.state.flags.ka_chest_looted = true;
      this.addItem('helm_astrolabium', 1);
      this.addItem('soczewka_gwiazd', 1);
      if (this.state.character) this.state.character.money += 55;
      this.state.quests.zlecenie_krypta_astrolabium = 'completed';
      const xp = grantXp(this.state, 125, this.data);
      this.engine.addLog(
        `🧭 Krypta Astrolabium ukończona! Zdobyto Hełm Bractwa Astrolabium (Set), Starą Soczewkę, +55 gr, +125 XP (Poz. ${xp.newLevel}).`,
        'important'
      );
      this.ui?.showToast('Zdobyto element setu: Hełm Bractwa Astrolabium!', 'gold');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    if (propId.endsWith('_chest') || propId.endsWith('_loot')) {
      const flagKey = `ch3_loot_${propId}`;
      if (this.state.flags[flagKey]) {
        this.ui?.showToast('To miejsce zostało już przeszukane.', 'info');
        return true;
      }
      this.state.flags[flagKey] = true;
      if (this.state.character) this.state.character.money += 28;
      this.addItem('opatrunek', 1);
      grantXp(this.state, 35, this.data);
      this.ui?.showToast('Przeszukano skrytkę (+28 gr, Opatrunek, +35 XP)', 'success');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    return false;
  }

  private openSideQuestBoard(): void {
    if (!this.ui) return;
    this.ui.showNoticeBoard([
      {
        id: 'notice_szczelina',
        title: '💎 Zlecenie: Szczelina Odłamków',
        author: 'Brygida i Zbieracze',
        reward: 'Rękawice ze Szklanego Splatu (Set) · Odłamek Rdzenia · 110 XP',
        body: 'W skalnej rozpadlinie na południe od Pola Szkła zagnieździli się szklani strażnicy. Oczyść szczelinę i przejmij kufer dawnego zwiadowcy.',
        actionLabel:
          this.state.quests.zlecenie_szczelina_odlamkow === 'completed'
            ? 'Ukończono'
            : this.state.quests.zlecenie_szczelina_odlamkow === 'active'
              ? 'Przyjęte (Mapa Świata)'
              : 'Przyjmij zlecenie',
        actionDisabled: Boolean(this.state.quests.zlecenie_szczelina_odlamkow),
        onAction: () => {
          this.state.quests.zlecenie_szczelina_odlamkow = 'active';
          markOstrzeLocationVisited(this.state, 'szczelina_odlamkow');
          this.ui?.showToast('Przyjęto zlecenie: Szczelina Odłamków!', 'gold');
          this.refreshUiPanel();
        }
      },
      {
        id: 'notice_krypta',
        title: '🧭 Zlecenie: Krypta Astrolabium',
        author: 'Hieronim z Obserwatorium',
        reward: 'Hełm Bractwa Astrolabium (Set) · Stara Soczewka · 125 XP',
        body: 'Pod wzgórzem przetrwała dawna komora Bractwa Astrolabium. Kustosze nikogo nie wpuszczają — kto ich pokona, zachowa rynsztunek i soczewki.',
        actionLabel:
          this.state.quests.zlecenie_krypta_astrolabium === 'completed'
            ? 'Ukończono'
            : this.state.quests.zlecenie_krypta_astrolabium === 'active'
              ? 'Przyjęte (Mapa Świata)'
              : 'Przyjmij zlecenie',
        actionDisabled: Boolean(this.state.quests.zlecenie_krypta_astrolabium),
        onAction: () => {
          this.state.quests.zlecenie_krypta_astrolabium = 'active';
          markOstrzeLocationVisited(this.state, 'krypta_astrolabium');
          this.ui?.showToast('Przyjęto zlecenie: Krypta Astrolabium!', 'gold');
          this.refreshUiPanel();
        }
      },
      {
        id: 'notice_maruderzy_os',
        title: '⚔️ Zlecenie: Maruderzy pod Ostatnią Strażnicą',
        author: 'Stary Żołnierz ze Strażnicy',
        reward: '65 gr · 100 XP',
        body: 'Banda maruderów podeszła pod palisadę Ostatniej Strażnicy. Przepędź napastników, aby zabezpieczyć górską grań.',
        actionLabel:
          this.state.quests.zlecenie_maruderzy_straznicy === 'completed'
            ? '✓ Ukończono'
            : this.state.flags.ostatnia_strazica_oczyszczona
              ? 'Odbierz żołd (65 gr)'
              : this.state.quests.zlecenie_maruderzy_straznicy === 'active'
                ? 'Przyjęte (Ostatnia Strażnica)'
                : 'Przyjmij zlecenie',
        actionDisabled:
          this.state.quests.zlecenie_maruderzy_straznicy === 'completed' ||
          (this.state.quests.zlecenie_maruderzy_straznicy === 'active' && !this.state.flags.ostatnia_strazica_oczyszczona),
        onAction: () => {
          if (this.state.flags.ostatnia_strazica_oczyszczona) {
            this.state.quests.zlecenie_maruderzy_straznicy = 'completed';
            if (this.state.character) this.state.character.money += 65;
            const xp = grantXp(this.state, 100, this.data);
            this.ui?.showToast(`Rozliczono zlecenie ze Strażnicy: +65 gr, +100 XP (Poz. ${xp.newLevel})!`, 'gold');
            this.syncHeroTo25D();
            this.onAutoSave?.();
            this.openSideQuestBoard();
          } else {
            this.state.quests.zlecenie_maruderzy_straznicy = 'active';
            markOstrzeLocationVisited(this.state, 'ostatnia_strazica');
            this.ui?.showToast('Przyjęto zlecenie: Maruderzy pod Ostatnią Strażnicą!', 'gold');
            this.refreshUiPanel();
          }
        }
      },
      {
        id: 'notice_ch3_sekrety',
        title: '🔍 Zlecenie badawcze: Ukryte Schowki Wzgórz',
        author: 'Hieronim z Obserwatorium',
        reward: '110 gr · 130 XP',
        body: 'We Wraku Maszyny, Rozbitej Łodzi, Kręgu Menhirów oraz w murze Ostatniej Strażnicy ukryto 4 sekretne schowki z reliktami.',
        actionLabel: (() => {
          if (this.state.flags.zlecenie_ch3_sekrety_done) return '✓ Rozliczono';
          const opened =
            Number(Boolean(this.state.flags.cache_opened_wrak_maszyny)) +
            Number(Boolean(this.state.flags.cache_opened_rozbita_lodz)) +
            Number(Boolean(this.state.flags.cache_opened_menhiry)) +
            Number(Boolean(this.state.flags.cache_opened_ostatnia_strazica));
          return opened >= 4 ? 'Odbierz nagrodę (110 gr)' : `Postęp: ${opened}/4`;
        })(),
        actionDisabled:
          Boolean(this.state.flags.zlecenie_ch3_sekrety_done) ||
          !(
            this.state.flags.cache_opened_wrak_maszyny &&
            this.state.flags.cache_opened_rozbita_lodz &&
            this.state.flags.cache_opened_menhiry &&
            this.state.flags.cache_opened_ostatnia_strazica
          ),
        onAction: () => {
          this.state.flags.zlecenie_ch3_sekrety_done = true;
          if (this.state.character) this.state.character.money += 110;
          const xp = grantXp(this.state, 130, this.data);
          this.ui?.showToast(`Rozliczono zlecenie badawcze: +110 gr, +130 XP (Poz. ${xp.newLevel})!`, 'gold');
          this.syncHeroTo25D();
          this.onAutoSave?.();
          this.openSideQuestBoard();
        }
      },
      {
        id: 'notice_ch3_zwiad',
        title: '🗺️ Kartografia Szklanych Wzgórz',
        author: 'Bractwo Astrolabium',
        reward: '60 gr · 80 XP',
        body: 'Zbadaj 5 kluczowych punktów regionu: Pole Szkła, Krater Gwiazdy, Krąg Menhirów, Wrak Maszyny oraz Ostatnią Strażnicę.',
        actionLabel: (() => {
          if (this.state.flags.zlecenie_ch3_zwiad_done) return '✓ Rozliczono';
          const targets = ['pole_szkla', 'krater_gwiazdy', 'menhiry', 'wrak_maszyny', 'ostatnia_strazica'];
          const count = targets.filter((t) => this.state.world.knownPlaces.includes(t)).length;
          return count >= targets.length ? 'Odbierz nagrodę (60 gr)' : `Odkryto: ${count}/${targets.length}`;
        })(),
        actionDisabled:
          Boolean(this.state.flags.zlecenie_ch3_zwiad_done) ||
          !['pole_szkla', 'krater_gwiazdy', 'menhiry', 'wrak_maszyny', 'ostatnia_strazica'].every((t) =>
            this.state.world.knownPlaces.includes(t)
          ),
        onAction: () => {
          this.state.flags.zlecenie_ch3_zwiad_done = true;
          if (this.state.character) this.state.character.money += 60;
          const xp = grantXp(this.state, 80, this.data);
          this.ui?.showToast(`Kartografia rozliczona: +60 gr, +80 XP (Poz. ${xp.newLevel})!`, 'gold');
          this.syncHeroTo25D();
          this.onAutoSave?.();
          this.openSideQuestBoard();
        }
      }
    ]);
  }

  public openShop(shopId: string): void {
    if (!this.ui) return;
    this.ui.showShop(shopId, () => {
      this.syncHeroTo25D();
      this.refreshUiPanel();
      this.onAutoSave?.();
    });
  }

  private restAtObservatory(): void {
    if (!this.state.character) return;
    restUntilMorningInHub({
      state: this.state,
      data: this.data,
      rng: this.rng,
      engine: this.engine
    });
    this.syncHeroTo25D();
    this.ui?.showToast('Odpocząłeś do świtu w Obserwatorium (pełne HP).', 'success');
    this.refreshUiPanel();
    this.onAutoSave?.();
  }

  public openBrygidaUpgrades(): void {
    if (!this.ui || !this.data.prologueDialogues.ulepszenia_brygida) {
      this.openShop('warsztat_brygidy');
      return;
    }
    const session = startOstrzeDialogue('ulepszenia_brygida', this.state, this.data);
    this.ui.showDialogue(session, {
      onOpenShop: (shopId) => this.openShop(shopId),
      onClosed: () => {
        this.syncHeroTo25D();
        this.refreshUiPanel();
        this.onAutoSave?.();
      }
    });
  }

  public openForgeStarWeaponChoice(): void {
    if (this.state.flags.bron_gwiazd_wykuta || this.state.flags.ostrze_odebrane) {
      this.state.flags.bron_gwiazd_wykuta = true;
      this.ui?.showToast('Twoja broń z gwiezdnego metalu została już wykuta.', 'info');
      return;
    }
    if (!this.ui) {
      this.forgeStarWeapon('bogdana');
      return;
    }
    if (
      !this.state.flags.bron_gwiazd_wykuta &&
      (this.state.flags.krater_zbadany || this.state.flags.stara_kopalnia_oczyszczona) &&
      this.data.prologueDialogues.ostrze_z_nieba &&
      !this.state.flags.dlg_ostrze_z_nieba_seen
    ) {
      this.state.flags.dlg_ostrze_z_nieba_seen = true;
      const session = startOstrzeDialogue('ostrze_z_nieba', this.state, this.data);
      this.ui.showDialogue(session, {
        onClosed: () => {
          if (this.state.flags.ostrze_odebrane) {
            this.state.flags.bron_gwiazd_wykuta = true;
            this.syncHeroTo25D();
            this.refreshUiPanel();
            this.onAutoSave?.();
            return;
          }
          this.syncHeroTo25D();
          this.openForgeStarWeaponChoice();
        }
      });
      return;
    }
    const isSpear = this.state.character?.classId === 'wlocznia';
    this.ui.showNoticeBoard([
      {
        id: 'forge_bogdana',
        title: `⚒️ Kucie Mistrzyni Brygidy (${isSpear ? 'Para Gwiazd Bogdana' : 'Ostrze Gwiazd Bogdana'})`,
        author: 'Kuźnia w Obserwatorium',
        reward: 'Wyważona broń z gwiezdnego metalu (Element setu Obserwatora) · +100 XP',
        body: 'Brygida przekuwa gwiezdną rudę według schematu Bogdana — czyste, zbalansowane ostrze o wysokiej precyzji.',
        actionLabel: 'Wykuj wariant Bogdana',
        onAction: () => this.forgeStarWeapon('bogdana')
      },
      {
        id: 'forge_surowe',
        title: `⚡ Surowe Kucie Gwiazd (${isSpear ? 'Para Gwiazd Surowa' : 'Ostrze Gwiazd Surowe'})`,
        author: 'Kuźnia w Obserwatorium',
        reward: 'Surowy wariant rezonansowy (+1 Wola, element setu Obserwatora) · +100 XP',
        body: 'Pozostawiasz w metalu nieujarzmiony rezonans upadłej gwiazdy — cięższe, dziksze ostrze niosące ślad Wiru.',
        actionLabel: 'Wykuj wariant Surowy',
        onAction: () => this.forgeStarWeapon('surowe')
      }
    ]);
  }

  public forgeStarWeapon(variant: 'bogdana' | 'surowe' = 'bogdana'): void {
    if (this.state.flags.bron_gwiazd_wykuta || this.state.flags.ostrze_odebrane) {
      this.state.flags.bron_gwiazd_wykuta = true;
      this.ui?.showToast('Twoja broń z gwiezdnego metalu została już wykuta.', 'info');
      return;
    }
    if (!this.state.flags.krater_zbadany && !this.state.flags.stara_kopalnia_oczyszczona) {
      this.ui?.showToast('Najpierw zdobądź gwiezdną rudę w Kraterze Spadłej Gwiazdy!', 'info');
      return;
    }
    const isSpear = this.state.character?.classId === 'wlocznia';
    const forgedId =
      variant === 'surowe'
        ? isSpear
          ? 'para_gwiazd_surowa'
          : 'ostrze_gwiazd_surowe'
        : isSpear
          ? 'para_gwiazd_bogdana'
          : 'ostrze_gwiazd_bogdana';
    this.state.flags.bron_gwiazd_wykuta = true;
    this.state.flags.bron_gwiazd_surowa = variant === 'surowe';
    if (variant === 'surowe') {
      this.state.vars.wola = (this.state.vars.wola ?? 0) + 1;
    }
    this.addItem(forgedId, 1);
    const xp = grantXp(this.state, 100, this.data);
    this.engine.addLog(
      `⚒️ Wykuto legendarną broń z gwiezdnego metalu (${forgedId})! +100 XP (Poz. ${xp.newLevel}).`,
      'important'
    );
    this.ui?.showToast(
      `Wykuto: ${isSpear ? 'Para Gwiazd' : 'Ostrze Gwiazd'} (${variant === 'surowe' ? 'Surowe' : 'Bogdana'})!`,
      'gold'
    );
    this.syncHeroTo25D();
    this.onAutoSave?.();
  }

  public openTravelModal(): void {
    openChapterTravelModal({
      sceneIds: CHAPTER3_SCENES,
      engine: this.engine,
      state: this.state,
      data: this.data,
      rng: this.rng,
      ui: this.ui,
      onSyncHero: () => this.syncHeroTo25D(),
      onEnterLocation: (destId) => this.enterLocation(destId),
      onStartTravelCombat: (launch) => this.startTravelCombatEncounter(launch)
    });
  }

  private startTravelCombatEncounter(launch: RoadEncounterCombatLaunch): void {
    const { encounterId, scene: sc, destId, afterVictoryText, afterFleeText, onContinueSteps } =
      launch;
    const spawned = launchRoadEncounterCombatArena(this.engine, this.data, encounterId, sc);
    this.syncHeroTo25D();
    this.activeCombatStage = 'travel_encounter';
    this.pendingTravel = { destId, afterVictoryText, afterFleeText, onContinueSteps };
    this.ui?.setHubPanel(null);
    this.engine.addLog(`⚔️ ${sc.title ?? 'Zasadzka na Szklanym Wzgórzu'}!`, 'combat');
    if (spawned[0]) {
      this.engine.startCombatWithEnemy(spawned[0].id);
    }
  }

  public handleCombatEnded(outcome: 'victory' | 'defeat' | 'fled'): void {
    this.engine.combatState.active = false;
    this.engine.combatState.participantIds = [];
    this.engine.combatState.activeTurnActorId = null;

    if (outcome === 'defeat') {
      this.activeCombatStage = 'none';
      this.pendingTravel = null;
      if (this.ui && this.onDefeatToPrologue) {
        this.ui.showNarrative({
          title: 'Poległeś na Szklanym Wzgórzu',
          text: 'Rezonans szkła pochłonął twoje siły. Wracasz na początek Prologu.',
          buttonLabel: 'Wróć na początek Prologu',
          onContinue: () => this.onDefeatToPrologue?.()
        });
      } else {
        this.onDefeatToPrologue?.();
      }
      return;
    }

    if (this.state.character && this.engine.player.combat) {
      this.state.character.hp = Math.max(1, this.engine.player.combat.hp);
    }

    const stage = this.activeCombatStage;
    this.activeCombatStage = 'none';

    if (stage === 'travel_encounter') {
      removeHostileNpcs(this.engine);
      const pending = this.pendingTravel;
      this.pendingTravel = null;
      if (
        finishPendingTravelAfterCombat({
          outcome,
          pending,
          state: this.state,
          ui: this.ui,
          onSyncHero: () => this.syncHeroTo25D(),
          onArrive: (destId) => this.enterLocation(destId, true)
        })
      ) {
        return;
      }
    }

    if (outcome === 'victory') {
      removeHostileNpcs(this.engine);
      if (stage === 'pole_szkla_fight') this.state.flags.pole_szkla_oczyszczone = true;
      else if (stage === 'krater_fight') this.state.flags.krater_oczyszczony = true;
      else if (stage === 'wrak_fight') this.state.flags.wrak_oczyszczony = true;
      else if (stage === 'zapadlisko_fight') this.state.flags.zapadlisko_oczyszczone = true;
      else if (stage === 'ostatnia_strazica_fight') {
        this.state.flags.ostatnia_strazica_oczyszczona = true;
        this.ui?.showToast('Maruderzy pod Ostatnią Strażnicą rozbici! Odbierz nagrodę na tablicy lub w skrzyni.', 'gold');
      } else if (stage === 'lodz_fight') this.state.flags.lodz_oczyszczona = true;
      else if (stage === 'szczelina_odlamkow_fight') {
        this.state.flags.szczelina_odlamkow_oczyszczona = true;
        this.ui?.showToast('Szczelina oczyszczona! Otwórz skrzynię po nagrodę setową.', 'gold');
      } else if (stage === 'krypta_astrolabium_fight') {
        this.state.flags.krypta_astrolabium_oczyszczona = true;
        this.ui?.showToast('Krypta oczyszczona! Otwórz relikwiarz po nagrodę setową.', 'gold');
      } else if (stage === 'ruiny_stacji_boss') {
        this.chapter3Completed = true;
        this.state.flags.akt3b_koniec = true;
        this.state.flags.pelnomocnik_pokonany = true;
        this.state.quests.watek_obserwatorium = 'completed';
        const xp = grantXp(this.state, 200, this.data);
        this.engine.addLog(
          `🏆 Pełnomocnik Rdzenia pokonany! Akt III (Gwiazdy) ukończony (+200 XP, Poz. ${xp.newLevel}).`,
          'important'
        );
        this.onAutoSave?.();
        this.ui?.showNarrative({
          title: 'Ruiny Stacji — Koniec Aktu III (Gwiazdy)',
          subtitle: 'Droga na Front (Akt IVa)',
          artId: 'ruiny_stacji',
          text: 'Pełnomocnik Rdzenia milknie, a szklane linie gasną pod posadzką stacji. Za wzgórzami widać już dymy płonących wiosek na linii frontu nad rzeką Szarą.',
          buttonLabel: this.onChapter3Completed ? 'Ruszaj na Front (Akt IVa)' : 'Kontynuuj eksplorację',
          onContinue: () => {
            if (this.onChapter3Completed) {
              this.requestEnterChapter4a();
            } else {
              this.refreshUiPanel();
            }
          }
        });
      }
    }

    this.syncHeroTo25D();
    this.refreshUiPanel();
    this.onAutoSave?.();
  }

  public requestEnterChapter4a(): void {
    if (!this.onChapter3Completed) return;
    requestChapterPointOfNoReturn({
      chapterId: 'chapter3',
      state: this.state,
      data: this.data,
      ui: this.ui,
      onConfirmed: () => {
        this.onAutoSave?.();
        this.onChapter3Completed?.();
      },
      onCancelled: () => this.refreshUiPanel()
    });
  }

  public refreshUiPanel(): void {
    if (!this.ui) return;
    const loc = this.state.world.location;
    if (!CHAPTER3_SCENES.has(loc)) {
      this.ui.setHubPanel(null);
      return;
    }

    const ch = this.state.character;
    const hpMax = ch ? getStats(this.state, this.data).derived.hpMax : 0;
    const c = clockOf(this.state.time.minutes);
    const tod = timeOfDay(this.state.time.minutes, this.data.rules);
    const clockText = `Dzień ${c.day}, ${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')} (${tod})`;

    const activeQuests = this.data.quests
      .filter((q) => this.state.quests[q.id] === 'active')
      .map((q) => q.name)
      .slice(0, 3);

    this.ui.setHubPanel({
      title: CHAPTER3_SCENE_TITLES[loc] ?? 'Szklane Wzgórze (Akt III)',
      statusLine: ch
        ? `${ch.name} · Poz. ${ch.level} · HP ${ch.hp}/${hpMax} · ${ch.money} gr${this.glassResonanceActive ? ' · ✨ Rezonans (+2 AP)' : ''} · ${clockText}`
        : clockText,
      questsLine:
        activeQuests.length > 0
          ? `Aktywne zadania: ${activeQuests.join(', ')}`
          : 'Porozmawiaj z Hieronimem, zbadaj Krater Spadłej Gwiazdy i pokonaj Pełnomocnika Rdzenia.',
      actions: [
        {
          id: 'ch3_travel',
          label: '🗺️ Mapa Świata [M]',
          onClick: () => this.openTravelModal()
        },
        ...(loc === 'obserwatorium'
          ? [
              {
                id: 'ch3_board',
                label: '📋 Zlecenia poboczne',
                onClick: () => this.openSideQuestBoard()
              },
              {
                id: 'ch3_forge',
                label: '⚒️ Kuźnia Gwiazd',
                onClick: () =>
                  !this.state.flags.bron_gwiazd_wykuta &&
                  (this.state.flags.krater_zbadany || this.state.flags.stara_kopalnia_oczyszczona)
                    ? this.openForgeStarWeaponChoice()
                    : this.forgeStarWeapon()
              },
              {
                id: 'ch3_upgrades',
                label: '🔧 Ulepszenia (Brygida)',
                onClick: () => this.openBrygidaUpgrades()
              }
            ]
          : []),
        ...(this.state.flags.akt3b_koniec && this.onChapter3Completed
          ? [
              {
                id: 'ch3_enter_4a',
                label: '⚔️ Wymarsz na Front (Akt IVa)',
                onClick: () => this.requestEnterChapter4a()
              }
            ]
          : [])
      ]
    });
  }
}
