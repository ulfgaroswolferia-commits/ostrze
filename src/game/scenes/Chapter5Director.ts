import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import { registerChapter5Data } from '../data/chapter5Data';
import { ORIGIN_DATA } from '../data/originData';
import type { OriginGameData, OriginTravelEventDef, OstrzeGameState } from '../data/originTypes';
import {
  createCmentarzLodziScene,
  createDomCzarnegoSzklaScene,
  createJaskiniaSzypraScene,
  createKuznieScene,
  createLysaSkalaScene,
  createObozHetmanaScene,
  createPrzystanJarnowoScene,
  createRafyWrakowScene,
  createStoczniaScene,
  createWrakiFlotyScene
} from '../maps/chapter5Maps';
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
  buildOriginBoardNoticeEntries,
  finishPendingTravelAfterCombat,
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

export type Chapter5CombatStage =
  | 'none'
  | 'stocznia_fight'
  | 'cmentarz_lodzi_fight'
  | 'dom_czarnego_szkla_boss'
  | 'wraki_floty_fight'
  | 'lysa_skala_fight'
  | 'jaskinia_szypra_fight'
  | 'rafy_wrakow_fight'
  | 'travel_encounter';

export const CHAPTER5_SCENES = new Set([
  'przystan_jarnowo',
  'stocznia',
  'kuznie',
  'cmentarz_lodzi',
  'oboz_hetmana',
  'dom_czarnego_szkla',
  'wraki_floty',
  'lysa_skala',
  'jaskinia_szypra',
  'rafy_wrakow'
]);

const CHAPTER5_SCENE_TITLES: Readonly<Record<string, string>> = {
  przystan_jarnowo: 'Przystań Jarnowo (Akt V)',
  stocznia: 'Stocznia (Akt V)',
  kuznie: 'Kuźnie wyspiarzy (Akt V)',
  cmentarz_lodzi: 'Cmentarz Łodzi (Akt V)',
  oboz_hetmana: 'Obóz hetmana (Akt V)',
  dom_czarnego_szkla: 'Dom z Czarnego Szkła (Akt V — Boss)',
  wraki_floty: 'Wraki floty (Akt V)',
  lysa_skala: 'Łysa Skała — Brama Wiru (Akt V)',
  jaskinia_szypra: 'Jaskinia Szypra (Zlecenie poboczne)',
  rafy_wrakow: 'Rafy Wraków (Zlecenie poboczne)'
};

const CHAPTER5_COMBAT_STAGE_BY_LOC: Readonly<Record<string, Chapter5CombatStage>> = {
  stocznia: 'stocznia_fight',
  cmentarz_lodzi: 'cmentarz_lodzi_fight',
  dom_czarnego_szkla: 'dom_czarnego_szkla_boss',
  wraki_floty: 'wraki_floty_fight',
  lysa_skala: 'lysa_skala_fight',
  jaskinia_szypra: 'jaskinia_szypra_fight',
  rafy_wrakow: 'rafy_wrakow_fight'
};

export class Chapter5Director implements IChapterDirector {
  public readonly engine: OstrzeEngineState;
  public readonly data: OriginGameData;
  public readonly state: OstrzeGameState;
  public readonly rng: SeededRng;
  private ui: OstrzeModalUi | null;
  private readonly onUiRefresh?: () => void;

  public activeCombatStage: Chapter5CombatStage = 'none';
  public chapter5Completed = false;
  private pendingTravel: PendingTravelResolution | null = null;

  public onSaveRequested?: () => void;
  public onLoadRequested?: () => void;
  public onAutoSave?: () => void;
  public onKeyRequested?: () => void;
  public onDefeatToPrologue?: () => void;
  public onChapter5Completed?: () => void;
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

    registerChapter5Data(this.data);
    this.registerScenes();
  }

  private registerScenes(): void {
    this.engine.registerCustomScene(createPrzystanJarnowoScene());
    this.engine.registerCustomScene(createStoczniaScene({ cleared: Boolean(this.state.flags.stocznia_oczyszczona) }));
    this.engine.registerCustomScene(createKuznieScene());
    this.engine.registerCustomScene(createCmentarzLodziScene({ cleared: Boolean(this.state.flags.cmentarz_lodzi_oczyszczony) }));
    this.engine.registerCustomScene(createObozHetmanaScene());
    this.engine.registerCustomScene(createDomCzarnegoSzklaScene({ bossDefeated: Boolean(this.state.flags.straznik_szkla_pokonany) }));
    this.engine.registerCustomScene(createWrakiFlotyScene({ cleared: Boolean(this.state.flags.wraki_floty_oczyszczone) }));
    this.engine.registerCustomScene(createLysaSkalaScene({ cleared: Boolean(this.state.flags.lysa_skala_oczyszczona) }));
    this.engine.registerCustomScene(createJaskiniaSzypraScene({ cleared: Boolean(this.state.flags.jaskinia_szypra_oczyszczona) }));
    this.engine.registerCustomScene(createRafyWrakowScene({ cleared: Boolean(this.state.flags.rafy_wrakow_oczyszczone) }));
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
    this.enterPrzystanJarnowo(true);
  }

  public enterPrzystanJarnowo(showIntro = true): void {
    this.bindHooks();
    this.state.world.location = 'przystan_jarnowo';
    markOstrzeLocationVisited(this.state, 'przystan_jarnowo');
    if (!this.state.quests.watek_jarnowo || this.state.quests.watek_jarnowo === 'none') {
      this.state.quests.watek_jarnowo = 'active';
    }
    this.engine.registerCustomScene(createPrzystanJarnowoScene());
    this.engine.loadCustomScene('przystan_jarnowo');
    ostrzeAudio.setAmbience('sea_coast');
    ostrzeAudio.setMusicTheme('sea_harbor');
    this.syncHeroTo25D();
    this.refreshUiPanel();

    if (showIntro && this.ui && !this.state.flags.akt5_intro_seen) {
      this.state.flags.akt5_intro_seen = true;
      const introScene = this.data.story.scenes.find((s) => s.id === 'akt5_wejscie');
      this.ui.showNarrative({
        title: 'Akt V — Przystań Jarnowo',
        subtitle: 'Wyspa rusznicarzy, czarne szkło i podejście pod Łysą Skałę',
        artId: 'przystan_jarnowo',
        text:
          typeof introScene?.text === 'string'
            ? introScene.text
            : 'Statek dobija do kamiennego nabrzeża Przystani Jarnowo. Twoje decyzje w Stoczni, Kuźniach Ragnara i Obozie Hetmana przesądzą o końcu wojny, a za Domem z Czarnego Szkła czeka już wejście na Łysą Skałę.',
        buttonLabel: 'Zejdź na ląd',
        onContinue: () => {
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
    } else if (!showIntro && this.ui) {
      tryTriggerHubVisitor({
        locationId: 'przystan_jarnowo',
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
    const target = CHAPTER5_SCENES.has(locId) ? locId : 'przystan_jarnowo';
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

    if (target === 'przystan_jarnowo') this.engine.registerCustomScene(createPrzystanJarnowoScene());
    else if (target === 'stocznia') this.engine.registerCustomScene(createStoczniaScene({ cleared: Boolean(this.state.flags.stocznia_oczyszczona) }));
    else if (target === 'kuznie') this.engine.registerCustomScene(createKuznieScene());
    else if (target === 'cmentarz_lodzi') this.engine.registerCustomScene(createCmentarzLodziScene({ cleared: Boolean(this.state.flags.cmentarz_lodzi_oczyszczony) }));
    else if (target === 'oboz_hetmana') this.engine.registerCustomScene(createObozHetmanaScene());
    else if (target === 'dom_czarnego_szkla') this.engine.registerCustomScene(createDomCzarnegoSzklaScene({ bossDefeated: Boolean(this.state.flags.straznik_szkla_pokonany) }));
    else if (target === 'wraki_floty') this.engine.registerCustomScene(createWrakiFlotyScene({ cleared: Boolean(this.state.flags.wraki_floty_oczyszczone) }));
    else if (target === 'lysa_skala') this.engine.registerCustomScene(createLysaSkalaScene({ cleared: Boolean(this.state.flags.lysa_skala_oczyszczona) }));
    else if (target === 'jaskinia_szypra') this.engine.registerCustomScene(createJaskiniaSzypraScene({ cleared: Boolean(this.state.flags.jaskinia_szypra_oczyszczona) }));
    else if (target === 'rafy_wrakow') this.engine.registerCustomScene(createRafyWrakowScene({ cleared: Boolean(this.state.flags.rafy_wrakow_oczyszczone) }));

    this.engine.loadCustomScene(target);
    ostrzeAudio.setAmbience(meta?.ambience ?? 'sea_coast');
    ostrzeAudio.setMusicTheme(
      target === 'dom_czarnego_szkla' || target === 'lysa_skala' ? 'vortex_finale' : 'sea_harbor'
    );
    this.syncHeroTo25D();
    this.refreshUiPanel();

    if (target === 'przystan_jarnowo' && !skipTimeAdvance && this.ui) {
      tryTriggerHubVisitor({
        locationId: 'przystan_jarnowo',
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
    this.registerScenes();
  }

  public resetRuntimeState(): void {
    this.activeCombatStage = 'none';
    this.pendingTravel = null;
    this.chapter5Completed = false;
  }

  public restoreFromSave(sceneId: string): void {
    this.chapter5Completed = Boolean(this.state.flags.akt5_koniec);
    this.enterLocation(CHAPTER5_SCENES.has(sceneId) ? sceneId : 'przystan_jarnowo', true);
  }

  /** Pre-finale war logistics choices feeding directly into Act VI Epilogue slides. */
  public decidePowderArsenal(choice: 'zabrany' | 'konwój' | 'ukryty'): void {
    this.state.flags.epilog_proch_z = choice === 'zabrany';
    this.state.flags.epilog_proch_k = choice === 'konwój';
    this.state.flags.epilog_proch_u = choice === 'ukryty';
    this.state.flags.jarnowo_proch_ukryty = choice === 'ukryty';
    this.state.flags.jarnowo_proch_kapitan = choice === 'konwój';
    this.ui?.showToast(`Zapisano decyzję o arsenale prochu (${choice}).`, 'gold');
    this.onAutoSave?.();
  }

  public decideIslandForges(choice: 'sabotaz' | 'spokoj'): void {
    this.state.flags.epilog_kuznia_b = choice === 'sabotaz';
    this.state.flags.epilog_kuznia_s = choice === 'spokoj';
    this.state.flags.jarnowo_kuznia_sabotaz = choice === 'sabotaz';
    this.ui?.showToast(`Zapisano decyzję o kuźniach wyspiarzy (${choice}).`, 'gold');
    this.onAutoSave?.();
  }

  public openPowderArsenalChoice(): void {
    if (!this.ui) {
      this.decidePowderArsenal('ukryty');
      return;
    }
    this.ui.showNoticeBoard([
      {
        id: 'powder_ukryty',
        title: '🏝️ Ukryj beczki prochu w wydmach',
        author: 'Decyzja wojenna — Stocznia Jarnowa',
        reward: 'Flaga epilogu: Cztery beczki ukryte w wydmach',
        body: 'Z pomocą starego szypra chowasz ostatnie beczki prochu poza zasięgiem obu armii.',
        actionLabel: 'Wybierz: Ukryj proch',
        onAction: () => this.decidePowderArsenal('ukryty')
      },
      {
        id: 'powder_konwoj',
        title: '🚢 Przekaż proch konwojowi Przystani',
        author: 'Decyzja wojenna — Stocznia Jarnowa',
        reward: 'Flaga epilogu: Arsenał wydaje ostatnie beczki',
        body: 'Pozwalasz załodze wysłać zapas prochu ostatnim konwojem na linię frontu.',
        actionLabel: 'Wybierz: Puść konwój',
        onAction: () => this.decidePowderArsenal('konwój')
      },
      {
        id: 'powder_zabrany',
        title: '💥 Zniszcz / zabierz zapasy arsenału',
        author: 'Decyzja wojenna — Stocznia Jarnowa',
        reward: 'Flaga epilogu: Ciche ostatnie salwy',
        body: 'Opróżniasz magazyn tak, by na froncie zabrakło prochu na ostatnie salwy.',
        actionLabel: 'Wybierz: Zabierz proch',
        onAction: () => this.decidePowderArsenal('zabrany')
      }
    ]);
  }

  public openIslandForgesChoice(): void {
    if (!this.ui) {
      this.decideIslandForges('spokoj');
      return;
    }
    this.ui.showNoticeBoard([
      {
        id: 'forges_spokoj',
        title: '⚒️ Zostaw kuźnie Ragnara w spokoju',
        author: 'Decyzja wojenna — Kuźnie wyspiarzy',
        reward: 'Flaga epilogu: Młoty milkną po wojnie',
        body: 'Przekonujesz kowali, by wstrzymali produkcję rusznic bez niszczenia warsztatów.',
        actionLabel: 'Wybierz: Zostaw w spokoju',
        onAction: () => this.decideIslandForges('spokoj')
      },
      {
        id: 'forges_sabotaz',
        title: '🔥 Sabotuj formy rusznic',
        author: 'Decyzja wojenna — Kuźnie wyspiarzy',
        reward: 'Flaga epilogu: Wadliwe lufy z kuźni Ragnara',
        body: 'Wprowadzasz skazę w odlewach luf, przyspieszając upadek ognia rusznicowego.',
        actionLabel: 'Wybierz: Sabotaż kuźni',
        onAction: () => this.decideIslandForges('sabotaz')
      }
    ]);
  }

  public openMainlandNewsDialogue(): void {
    if (!this.ui) return;
    if (this.state.flags.wiesci_z_ladu_zrobione) {
      this.ui.showToast('Wieści z lądu zostały już rozstrzygnięte.', 'info');
      return;
    }
    if (this.data.prologueDialogues.rozstrzygniecie_wiesci_z_ladu) {
      const session = startOstrzeDialogue('rozstrzygniecie_wiesci_z_ladu', this.state, this.data);
      this.ui.showDialogue(session, {
        onClosed: () => {
          this.state.flags.list_z_ladu_przeczytany = true;
          this.syncHeroTo25D();
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
    }
  }

  public requestEnterWir(): void {
    const completeMainThread = (): void => {
      if (this.state.quests.watek_jarnowo !== 'completed') {
        this.state.quests.watek_jarnowo = 'completed';
        grantXp(this.state, 60, this.data);
      }
    };
    if (!this.onChapter5Completed) {
      this.chapter5Completed = true;
      this.state.flags.akt5_koniec = true;
      completeMainThread();
      return;
    }
    requestChapterPointOfNoReturn({
      chapterId: 'chapter5',
      state: this.state,
      data: this.data,
      ui: this.ui,
      excludeQuestIds: ['watek_jarnowo'],
      onConfirmed: () => {
        this.chapter5Completed = true;
        this.state.flags.akt5_koniec = true;
        completeMainThread();
        this.onAutoSave?.();
        this.onChapter5Completed?.();
      },
      onCancelled: () => this.refreshUiPanel()
    });
  }

  private handleNpcInteract(npcId: string): boolean {
    const actor = this.engine.npcs.find((n) => n.id === npcId);
    if (!actor) return false;

    if (actor.combat?.isHostile && actor.combat.isAlive) {
      this.startSceneCombat(actor.id);
      return true;
    }

    if (actor.dialogueId && this.data.prologueDialogues[actor.dialogueId] && this.ui) {
      if (actor.dialogueId.startsWith('rozstrzygniecie_')) {
        const doneFlag = `${actor.dialogueId.replace(/^rozstrzygniecie_/, '')}_zrobione`;
        if (this.state.flags[doneFlag]) {
          this.ui.showToast('Ta sprawa na Jarnowie została już rozstrzygnięta.', 'info');
          return true;
        }
      }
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
    this.activeCombatStage = CHAPTER5_COMBAT_STAGE_BY_LOC[loc] ?? 'none';

    this.ui?.setHubPanel(null);
    this.engine.startCombatWithEnemy(enemyId);
  }

  private handlePropInteract(propId: string): boolean {
    if (propId === 'jar_drogowskaz' || propId.endsWith('_exit_sign')) {
      this.openTravelModal();
      return true;
    }

    if (propId === 'jar_tablica_zlecen') {
      this.openSideQuestBoard();
      return true;
    }

    if (propId === 'jar_kapitanat') {
      this.restAtHarbor();
      return true;
    }

    if (propId === 'jar_kram' || propId === 'st_warsztat') {
      this.openShop('sklep_stoczni');
      return true;
    }

    if (propId === 'kuz_budynek') {
      this.openShop('kuznia_ragnara');
      return true;
    }

    if (propId === 'jar_magazyn') {
      if (this.state.flags.rozpoznanie_urzadzenia_zrobione) {
        this.ui?.showToast('Sprawa wyłowionego urządzenia w magazynie została już rozstrzygnięta.', 'info');
        return true;
      }
      if (this.ui && this.data.prologueDialogues.rozstrzygniecie_rozpoznanie_urzadzenia) {
        const session = startOstrzeDialogue('rozstrzygniecie_rozpoznanie_urzadzenia', this.state, this.data);
        this.ui.showDialogue(session, {
          onClosed: () => {
            this.syncHeroTo25D();
            this.refreshUiPanel();
            this.onAutoSave?.();
          }
        });
      } else {
        this.ui?.showToast('Na stole kreślarskim w magazynie leżą szkice wyłowionego urządzenia.', 'info');
      }
      return true;
    }

    if (propId === 'ls_brama') {
      this.tryEnterWirFromLysaSkala();
      return true;
    }

    if (propId === 'st_proch') {
      ostrzeAudio.playMusketVolleySfx(2);
      this.openPowderArsenalChoice();
      return true;
    }

    if (propId === 'kuz_kowadlo') {
      this.openIslandForgesChoice();
      return true;
    }

    if (propId === 'dcs_monolit' && this.ui && this.data.prologueDialogues.czarne_szklo) {
      const session = startOstrzeDialogue('czarne_szklo', this.state, this.data);
      this.ui.showDialogue(session, { onClosed: () => this.refreshUiPanel() });
      return true;
    }

    if (propId === 'jar_skrytka_szypra') {
      if (this.state.flags.jar_skrytka_otwarta) {
        this.ui?.showToast('Kufer Starego Szypra jest już pusty.', 'info');
        return true;
      }
      this.state.flags.jar_skrytka_otwarta = true;
      this.addItem('kurtka_szypra', 1);
      if (this.state.character) this.state.character.money += 45;
      const xp = grantXp(this.state, 70, this.data);
      this.engine.addLog(
        `⚓ Odnaleziono Sztormiak Szypra Jarnowa (Set 1/3), +45 gr, +70 XP (Poz. ${xp.newLevel})!`,
        'important'
      );
      this.ui?.showToast('Zdobyto: Sztormiak Szypra Jarnowa (Set)', 'gold');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    if (propId === 'jsz_chest') {
      if (this.state.flags.jsz_chest_looted) {
        this.ui?.showToast('Skrzynia Szypra jest już pusta.', 'info');
        return true;
      }
      if (this.engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive)) {
        this.ui?.showToast('Najpierw rozbij szabrowników w Jaskini Szypra!', 'info');
        return true;
      }
      this.state.flags.jsz_chest_looted = true;
      this.addItem('buty_morskie_jarnowa', 1);
      this.addItem('bursztynowy_kompas', 1);
      if (this.state.character) this.state.character.money += 65;
      this.state.quests.zlecenie_jaskinia_szypra = 'completed';
      const xp = grantXp(this.state, 175, this.data);
      this.engine.addLog(
        `🧭 Jaskinia Szypra oczyszczona! Zdobyto Buty Morskie z Jarnowa (Set), Bursztynowy Kompas, +65 gr, +175 XP (Poz. ${xp.newLevel}).`,
        'important'
      );
      this.ui?.showToast('Zdobyto element setu: Buty Morskie z Jarnowa!', 'gold');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    if (propId === 'rw_chest') {
      if (this.state.flags.rw_chest_looted) {
        this.ui?.showToast('Kufer Kapitana Floty jest już pusty.', 'info');
        return true;
      }
      if (this.engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive)) {
        this.ui?.showToast('Najpierw pokonaj sługi Wiru na Rafach Wraków!', 'info');
        return true;
      }
      this.state.flags.rw_chest_looted = true;
      this.addItem('pas_kapitana_floty', 1);
      this.addItem('czarna_perla_wiru', 1);
      if (this.state.character) this.state.character.money += 75;
      this.state.quests.zlecenie_rafy_wrakow = 'completed';
      const xp = grantXp(this.state, 190, this.data);
      this.engine.addLog(
        `🦪 Rafy Wraków oczyszczone! Zdobyto Pas Kapitana Floty (Set), Czarną Perłę, +75 gr, +190 XP (Poz. ${xp.newLevel}).`,
        'important'
      );
      this.ui?.showToast('Zdobyto element setu: Pas Kapitana Floty!', 'gold');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    if (propId.endsWith('_chest') || propId.endsWith('_loot') || propId.endsWith('_skrzynia')) {
      const flagKey = `ch5_loot_${propId}`;
      if (this.state.flags[flagKey]) {
        this.ui?.showToast('To miejsce zostało już przeszukane.', 'info');
        return true;
      }
      this.state.flags[flagKey] = true;
      if (this.state.character) this.state.character.money += 45;
      this.addItem('opatrunek', 1);
      grantXp(this.state, 50, this.data);
      this.ui?.showToast('Przeszukano skrzynię wyspiarską (+45 gr, Opatrunek, +50 XP)', 'success');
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
        id: 'notice_jaskinia',
        title: '🧭 Zlecenie: Jaskinia Szypra',
        author: 'Kapitan Przystani',
        reward: 'Buty Morskie z Jarnowa (Set) · Bursztynowy Kompas · 175 XP',
        body: 'Szabrownicy wraków zajęli grotę starego szypra. Przepędź ich i zachowaj żeglarski łup.',
        actionLabel:
          this.state.quests.zlecenie_jaskinia_szypra === 'completed'
            ? 'Ukończono'
            : this.state.quests.zlecenie_jaskinia_szypra === 'active'
              ? 'Przyjęte (Mapa Świata)'
              : 'Przyjmij zlecenie',
        actionDisabled: Boolean(this.state.quests.zlecenie_jaskinia_szypra),
        onAction: () => {
          this.state.quests.zlecenie_jaskinia_szypra = 'active';
          markOstrzeLocationVisited(this.state, 'jaskinia_szypra');
          this.ui?.showToast('Przyjęto zlecenie: Jaskinia Szypra!', 'gold');
          this.refreshUiPanel();
        }
      },
      {
        id: 'notice_rafy',
        title: '🦪 Zlecenie: Rafy Wraków',
        author: 'Mistrz Stoczniowiec',
        reward: 'Pas Kapitana Floty (Set) · Czarna Perła · 190 XP',
        body: 'Na rafach przy wrakach krążą słudzy Wiru. Oczyść mieliznę i odzyskaj kufer kapitański.',
        actionLabel:
          this.state.quests.zlecenie_rafy_wrakow === 'completed'
            ? 'Ukończono'
            : this.state.quests.zlecenie_rafy_wrakow === 'active'
              ? 'Przyjęte (Mapa Świata)'
              : 'Przyjmij zlecenie',
        actionDisabled: Boolean(this.state.quests.zlecenie_rafy_wrakow),
        onAction: () => {
          this.state.quests.zlecenie_rafy_wrakow = 'active';
          markOstrzeLocationVisited(this.state, 'rafy_wrakow');
          this.ui?.showToast('Przyjęto zlecenie: Rafy Wraków!', 'gold');
          this.refreshUiPanel();
        }
      },
      {
        id: 'notice_bosman_bounty',
        title: '☠️ Zlecenie: Bosman Wraków',
        author: 'Kapitan Przystani',
        reward: '95 gr · 150 XP',
        body: 'Bosman Wraków zajął rozbitą flotyllę. Pokonaj króla szabrowników wśród Wraków Floty, aby oczyścić szlak morski.',
        actionLabel:
          this.state.quests.zlecenie_bosman_wrakow === 'completed'
            ? '✓ Ukończono'
            : this.state.flags.wraki_floty_oczyszczone
              ? 'Odbierz nagrodę (95 gr)'
              : this.state.quests.zlecenie_bosman_wrakow === 'active'
                ? 'Przyjęte (Wraki Floty)'
                : 'Przyjmij zlecenie',
        actionDisabled:
          this.state.quests.zlecenie_bosman_wrakow === 'completed' ||
          (this.state.quests.zlecenie_bosman_wrakow === 'active' && !this.state.flags.wraki_floty_oczyszczone),
        onAction: () => {
          if (this.state.flags.wraki_floty_oczyszczone) {
            this.state.quests.zlecenie_bosman_wrakow = 'completed';
            if (this.state.character) this.state.character.money += 95;
            const xp = grantXp(this.state, 150, this.data);
            this.ui?.showToast(`Wraki Floty oczyszczone: +95 gr, +150 XP (Poz. ${xp.newLevel})!`, 'gold');
            this.syncHeroTo25D();
            this.onAutoSave?.();
            this.openSideQuestBoard();
          } else {
            this.state.quests.zlecenie_bosman_wrakow = 'active';
            markOstrzeLocationVisited(this.state, 'wraki_floty');
            this.ui?.showToast('Przyjęto zlecenie: Bosman Wraków!', 'gold');
            this.refreshUiPanel();
          }
        }
      },
      {
        id: 'notice_ch5_sekrety',
        title: '⚓ Zlecenie Nawigatora: Relikty Jarnowa',
        author: 'Kapitan Przystani',
        reward: '160 gr · 180 XP',
        body: 'Na Cmentarzu Łodzi, Wrakach Floty, w Stoczni oraz pod progiem Łysej Skały spoczywają 4 zapieczętowane skrytki z reliktami.',
        actionLabel: (() => {
          if (this.state.flags.zlecenie_ch5_sekrety_done) return '✓ Rozliczono';
          const opened =
            Number(Boolean(this.state.flags.cache_opened_cmentarz_lodzi)) +
            Number(Boolean(this.state.flags.cache_opened_wraki_floty)) +
            Number(Boolean(this.state.flags.cache_opened_stocznia)) +
            Number(Boolean(this.state.flags.cache_opened_lysa_skala));
          return opened >= 4 ? 'Odbierz nagrodę (160 gr)' : `Postęp: ${opened}/4`;
        })(),
        actionDisabled:
          Boolean(this.state.flags.zlecenie_ch5_sekrety_done) ||
          !(
            this.state.flags.cache_opened_cmentarz_lodzi &&
            this.state.flags.cache_opened_wraki_floty &&
            this.state.flags.cache_opened_stocznia &&
            this.state.flags.cache_opened_lysa_skala
          ),
        onAction: () => {
          this.state.flags.zlecenie_ch5_sekrety_done = true;
          if (this.state.character) this.state.character.money += 160;
          const xp = grantXp(this.state, 180, this.data);
          this.ui?.showToast(`Rozliczono zlecenie nawigatora: +160 gr, +180 XP (Poz. ${xp.newLevel})!`, 'gold');
          this.syncHeroTo25D();
          this.onAutoSave?.();
          this.openSideQuestBoard();
        }
      },
      ...buildOriginBoardNoticeEntries({
        hubId: 'przystan_jarnowo',
        author: 'Kapitan Przystani Wars',
        state: this.state,
        data: this.data,
        onAccepted: (name) => {
          this.ui?.showToast(`Przyjęto zlecenie: ${name}!`, 'gold');
          this.syncHeroTo25D();
          this.refreshUiPanel();
          this.onAutoSave?.();
          this.openSideQuestBoard();
        }
      }),
      {
        id: 'notice_ch5_zwiad',
        title: '🧭 Obchód Wybrzeża Jarnowa',
        author: 'Brygida i Rada Wyspy',
        reward: '90 gr · 115 XP',
        body: 'Zbadaj 5 kluczowych miejsc wyspy: Stocznię, Kuźnie, Cmentarz Łodzi, Obóz Hetmana i Wraki Floty.',
        actionLabel: (() => {
          if (this.state.flags.zlecenie_ch5_zwiad_done) return '✓ Rozliczono';
          const targets = ['stocznia', 'kuznie', 'cmentarz_lodzi', 'oboz_hetmana', 'wraki_floty'];
          const count = targets.filter((t) => this.state.world.knownPlaces.includes(t)).length;
          return count >= targets.length ? 'Odbierz nagrodę (90 gr)' : `Odkryto: ${count}/${targets.length}`;
        })(),
        actionDisabled:
          Boolean(this.state.flags.zlecenie_ch5_zwiad_done) ||
          !['stocznia', 'kuznie', 'cmentarz_lodzi', 'oboz_hetmana', 'wraki_floty'].every((t) =>
            this.state.world.knownPlaces.includes(t)
          ),
        onAction: () => {
          this.state.flags.zlecenie_ch5_zwiad_done = true;
          if (this.state.character) this.state.character.money += 90;
          const xp = grantXp(this.state, 115, this.data);
          this.ui?.showToast(`Obchód wybrzeża rozliczony: +90 gr, +115 XP (Poz. ${xp.newLevel})!`, 'gold');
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

  private restAtHarbor(): void {
    if (!this.state.character) return;
    restUntilMorningInHub({
      state: this.state,
      data: this.data,
      rng: this.rng,
      engine: this.engine
    });
    this.syncHeroTo25D();
    this.ui?.showToast('Odpocząłeś w Przystani Jarnowo (pełne HP).', 'success');
    this.refreshUiPanel();
    this.onAutoSave?.();
  }

  public openTravelModal(): void {
    openChapterTravelModal({
      sceneIds: CHAPTER5_SCENES,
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
    this.engine.addLog(`⚔️ ${sc.title ?? 'Zasadzka na wybrzeżu Jarnowa'}!`, 'combat');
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
          title: 'Poległeś na Jarnowie',
          text: 'Morze i czarne szkło zabrały ostatnie tchnienie. Wracasz na początek Prologu.',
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
      if (stage === 'stocznia_fight') this.state.flags.stocznia_oczyszczona = true;
      else if (stage === 'cmentarz_lodzi_fight') this.state.flags.cmentarz_lodzi_oczyszczony = true;
      else if (stage === 'wraki_floty_fight') {
        this.state.flags.wraki_floty_oczyszczone = true;
        this.ui?.showToast('Bosman Wraków pokonany! Odbierz nagrodę na tablicy w Przystani.', 'gold');
      } else if (stage === 'lysa_skala_fight') this.state.flags.lysa_skala_oczyszczona = true;
      else if (stage === 'jaskinia_szypra_fight') {
        this.state.flags.jaskinia_szypra_oczyszczona = true;
        this.ui?.showToast('Jaskinia oczyszczona! Otwórz skrzynię po element setu.', 'gold');
      } else if (stage === 'rafy_wrakow_fight') {
        this.state.flags.rafy_wrakow_oczyszczone = true;
        this.ui?.showToast('Rafy oczyszczone! Otwórz kufer kapitański po element setu.', 'gold');
      } else if (stage === 'dom_czarnego_szkla_boss') {
        this.state.flags.straznik_szkla_pokonany = true;
        const xp = grantXp(this.state, 280, this.data);
        this.engine.addLog(
          `🏆 Strażnik Czarnego Szkła pokonany! Droga na Łysą Skałę i do Wiru stoi otworem (+280 XP, Poz. ${xp.newLevel}).`,
          'important'
        );
        this.ui?.showToast('Strażnik Czarnego Szkła pokonany! Ruszaj na Łysą Skałę.', 'gold');
      }
    }

    this.syncHeroTo25D();
    this.refreshUiPanel();
    this.onAutoSave?.();
  }

  public refreshUiPanel(): void {
    if (!this.ui) return;
    const loc = this.state.world.location;
    if (!CHAPTER5_SCENES.has(loc)) {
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
      title: CHAPTER5_SCENE_TITLES[loc] ?? 'Jarnowo (Akt V)',
      statusLine: ch
        ? `${ch.name} · Poz. ${ch.level} · HP ${ch.hp}/${hpMax} · ${ch.money} gr · ${clockText}`
        : clockText,
      questsLine:
        activeQuests.length > 0
          ? `Aktywne zadania: ${activeQuests.join(', ')}`
          : 'Rozstrzygnij sprawy wyspy w Stoczni, Kuźniach i Obozie Hetmana, pokonaj Strażnika Czarnego Szkła i wejdź na Łysą Skałę.',
      actions: [
        {
          id: 'ch5_travel',
          label: '🗺️ Mapa Świata [M]',
          onClick: () => this.openTravelModal()
        },
        ...(loc === 'przystan_jarnowo'
          ? [
              {
                id: 'ch5_board',
                label: '📋 Zlecenia wyspiarzy',
                onClick: () => this.openSideQuestBoard()
              },
              {
                id: 'ch5_news',
                label: '📜 Wieści z lądu',
                onClick: () => this.openMainlandNewsDialogue()
              }
            ]
          : []),
        ...(loc === 'lysa_skala'
          ? [
              {
                id: 'ch5_enter_wir',
                label: '🌀 Wejdź w Wir (Akt VI — Finał)',
                onClick: () => this.tryEnterWirFromLysaSkala()
              }
            ]
          : [])
      ]
    });
  }

  public tryEnterWirFromLysaSkala(): boolean {
    if (!this.state.flags.straznik_szkla_pokonany) {
      this.ui?.showToast(
        'Brama Wiru nie przepuszcza: najpierw pokonaj Strażnika Czarnego Szkła w Domu z Czarnego Szkła!',
        'info'
      );
      return false;
    }
    if (this.engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive)) {
      this.ui?.showToast('Najpierw pokonaj sługi Wiru strzegące Bramy na Łysej Skale!', 'info');
      return false;
    }
    if (
      this.ui &&
      this.data.prologueDialogues.brama_z_wiru &&
      !this.state.flags.dlg_brama_z_wiru_seen
    ) {
      this.state.flags.dlg_brama_z_wiru_seen = true;
      const session = startOstrzeDialogue('brama_z_wiru', this.state, this.data);
      this.ui.showDialogue(session, {
        onClosed: () => this.requestEnterWir()
      });
      return true;
    }
    ostrzeAudio.playVortexPulseSfx(0.9);
    this.requestEnterWir();
    return true;
  }
}
