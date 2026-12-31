import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import { registerChapter4aData } from '../data/chapter4aData';
import { ORIGIN_DATA } from '../data/originData';
import type { OriginGameData, OriginTravelEventDef, OstrzeGameState } from '../data/originTypes';
import {
  createJarDezerterowScene,
  createKurhanChorazegoScene,
  createObozCesarskiPrzedniScene,
  createObozJarnowianPrzedniScene,
  createObozWroniaScene,
  createOkopySaperowScene,
  createPoleBitwyScene,
  createPrzeprawaSzarejScene,
  createRuinyFortuScene,
  createSpalonaWiesScene,
  createWzgorzeWisielcowScene
} from '../maps/chapter4aMaps';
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

export type Chapter4aCombatStage =
  | 'none'
  | 'przeprawa_fight'
  | 'pole_bitwy_fight'
  | 'spalona_wies_fight'
  | 'ruiny_fortu_fight'
  | 'oboz_cesarski_fight'
  | 'oboz_jarnowian_boss'
  | 'wzgorze_wisielcow_fight'
  | 'jar_dezerterow_fight'
  | 'okopy_saperow_fight'
  | 'kurhan_chorazego_fight'
  | 'travel_encounter';

export const CHAPTER4A_SCENES = new Set([
  'oboz_wronia',
  'przeprawa_szarej',
  'pole_bitwy',
  'spalona_wies',
  'ruiny_fortu',
  'oboz_cesarski_przedni',
  'oboz_jarnowian_przedni',
  'wzgorze_wisielcow',
  'jar_dezerterow',
  'okopy_saperow',
  'kurhan_chorazego'
]);

const CHAPTER4A_SCENE_TITLES: Readonly<Record<string, string>> = {
  oboz_wronia: 'Obóz na Wroniej Górze (Akt IVa — Front)',
  przeprawa_szarej: 'Przeprawa przez Szarą (Akt IVa)',
  pole_bitwy: 'Pole sprzed trzech dni (Akt IVa)',
  spalona_wies: 'Skjeldowo, pogorzelisko (Akt IVa)',
  ruiny_fortu: 'Ruiny fortu granicznego (Akt IVa)',
  oboz_cesarski_przedni: 'Przedni obóz cesarski (Akt IVa)',
  oboz_jarnowian_przedni: 'Przedni obóz Jarnowian (Akt IVa — Finał)',
  wzgorze_wisielcow: 'Wzgórze Wisielców (Akt IVa)',
  jar_dezerterow: 'Jar Dezerterów (Akt IVa)',
  okopy_saperow: 'Okopy Saperów (Zlecenie poboczne)',
  kurhan_chorazego: 'Kurhan Chorążego (Zlecenie poboczne)'
};

const CHAPTER4A_COMBAT_STAGE_BY_LOC: Readonly<Record<string, Chapter4aCombatStage>> = {
  przeprawa_szarej: 'przeprawa_fight',
  pole_bitwy: 'pole_bitwy_fight',
  spalona_wies: 'spalona_wies_fight',
  ruiny_fortu: 'ruiny_fortu_fight',
  oboz_cesarski_przedni: 'oboz_cesarski_fight',
  oboz_jarnowian_przedni: 'oboz_jarnowian_boss',
  wzgorze_wisielcow: 'wzgorze_wisielcow_fight',
  jar_dezerterow: 'jar_dezerterow_fight',
  okopy_saperow: 'okopy_saperow_fight',
  kurhan_chorazego: 'kurhan_chorazego_fight'
};

export class Chapter4aDirector implements IChapterDirector {
  public readonly engine: OstrzeEngineState;
  public readonly data: OriginGameData;
  public readonly state: OstrzeGameState;
  public readonly rng: SeededRng;
  private ui: OstrzeModalUi | null;
  private readonly onUiRefresh?: () => void;

  public activeCombatStage: Chapter4aCombatStage = 'none';
  public chapter4aCompleted = false;
  /** Act IVa signature tactical buff: powder smoke screen ignited from battlefield barrels. */
  public powderSmokeActive = false;
  public powderSmokeTurns = 0;
  private pendingTravel: PendingTravelResolution | null = null;

  public onSaveRequested?: () => void;
  public onLoadRequested?: () => void;
  public onAutoSave?: () => void;
  public onKeyRequested?: () => void;
  public onDefeatToPrologue?: () => void;
  public onChapter4aCompleted?: () => void;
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

    registerChapter4aData(this.data);
    this.registerScenes();
  }

  private registerScenes(): void {
    this.engine.registerCustomScene(createObozWroniaScene());
    this.engine.registerCustomScene(createPrzeprawaSzarejScene({ cleared: Boolean(this.state.flags.przeprawa_oczyszczona) }));
    this.engine.registerCustomScene(createPoleBitwyScene({ cleared: Boolean(this.state.flags.pole_bitwy_oczyszczone) }));
    this.engine.registerCustomScene(createSpalonaWiesScene({ cleared: Boolean(this.state.flags.spalona_wies_oczyszczona) }));
    this.engine.registerCustomScene(createRuinyFortuScene({ cleared: Boolean(this.state.flags.ruiny_fortu_oczyszczone) }));
    this.engine.registerCustomScene(createObozCesarskiPrzedniScene({ cleared: Boolean(this.state.flags.oboz_cesarski_oczyszczony) }));
    this.engine.registerCustomScene(createObozJarnowianPrzedniScene({ bossDefeated: Boolean(this.state.flags.akt4a_koniec) }));
    this.engine.registerCustomScene(createWzgorzeWisielcowScene({ cleared: Boolean(this.state.flags.wzgorze_wisielcow_oczyszczone) }));
    this.engine.registerCustomScene(createJarDezerterowScene({ cleared: Boolean(this.state.flags.jar_dezerterow_oczyszczony) }));
    this.engine.registerCustomScene(createOkopySaperowScene({ cleared: Boolean(this.state.flags.okopy_saperow_oczyszczone) }));
    this.engine.registerCustomScene(createKurhanChorazegoScene({ cleared: Boolean(this.state.flags.kurhan_chorazego_oczyszczony) }));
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
    this.enterObozWronia(true);
  }

  public enterObozWronia(showIntro = true): void {
    this.bindHooks();
    if (!this.state.quests.watek_front || this.state.quests.watek_front === 'none') {
      this.state.quests.watek_front = 'active';
    }
    this.state.world.location = 'oboz_wronia';
    markOstrzeLocationVisited(this.state, 'oboz_wronia');
    this.engine.registerCustomScene(createObozWroniaScene());
    this.engine.loadCustomScene('oboz_wronia');
    ostrzeAudio.setAmbience('war_camp');
    ostrzeAudio.setMusicTheme('war_front');
    this.syncHeroTo25D();
    this.refreshUiPanel();

    if (showIntro && this.ui && !this.state.flags.akt4a_intro_seen) {
      this.state.flags.akt4a_intro_seen = true;
      const introScene = this.data.story.scenes.find((s) => s.id === 'akt4_wejscie');
      this.ui.showNarrative({
        title: 'Akt IVa — Obóz na Wroniej Górze',
        subtitle: 'Linia frontu wojny Cesarstwa z Jarnowem',
        artId: 'oboz_wronia',
        text:
          typeof introScene?.text === 'string'
            ? introScene.text
            : 'Wronia Góra pachnie mokrym błotem i prochem. Nad rzeką Szarą stoją dwa wrogie obozy, a między nimi ciągną się pogorzeliska i okopy. Wykorzystuj beczki prochu do zasłony dymnej i przygotuj się na starcie z Setnikiem Haukiem.',
        buttonLabel: 'Wkrocz do Obozu',
        onContinue: () => {
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
    } else if (!showIntro && this.ui) {
      tryTriggerHubVisitor({
        locationId: 'oboz_wronia',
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
    this.powderSmokeActive = false;
    const target = CHAPTER4A_SCENES.has(locId) ? locId : 'oboz_wronia';
    const meta = getOstrzeLocationMeta(target);
    if (!skipTimeAdvance && meta && target !== this.state.world.location) {
      advanceMinutes(
        this.state,
        getEffectiveTravelMinutes(meta.travelMinutes, this.state, this.data),
        this.data
      );
    }
    const sameLocationRestore = skipTimeAdvance && target === this.state.world.location;
    this.state.world.location = target;
    markOstrzeLocationVisited(this.state, target);
    if (sameLocationRestore && this.state.flags.ch4a_powder_smoke_ready) {
      this.powderSmokeActive = true;
      this.powderSmokeTurns = 2;
    } else {
      this.powderSmokeActive = false;
      this.powderSmokeTurns = 0;
      delete this.state.flags.ch4a_powder_smoke_ready;
    }

    if (target === 'oboz_wronia') this.engine.registerCustomScene(createObozWroniaScene());
    else if (target === 'przeprawa_szarej') this.engine.registerCustomScene(createPrzeprawaSzarejScene({ cleared: Boolean(this.state.flags.przeprawa_oczyszczona) }));
    else if (target === 'pole_bitwy') this.engine.registerCustomScene(createPoleBitwyScene({ cleared: Boolean(this.state.flags.pole_bitwy_oczyszczone) }));
    else if (target === 'spalona_wies') this.engine.registerCustomScene(createSpalonaWiesScene({ cleared: Boolean(this.state.flags.spalona_wies_oczyszczona) }));
    else if (target === 'ruiny_fortu') this.engine.registerCustomScene(createRuinyFortuScene({ cleared: Boolean(this.state.flags.ruiny_fortu_oczyszczone) }));
    else if (target === 'oboz_cesarski_przedni') this.engine.registerCustomScene(createObozCesarskiPrzedniScene({ cleared: Boolean(this.state.flags.oboz_cesarski_oczyszczony) }));
    else if (target === 'oboz_jarnowian_przedni') this.engine.registerCustomScene(createObozJarnowianPrzedniScene({ bossDefeated: Boolean(this.state.flags.akt4a_koniec) }));
    else if (target === 'wzgorze_wisielcow') this.engine.registerCustomScene(createWzgorzeWisielcowScene({ cleared: Boolean(this.state.flags.wzgorze_wisielcow_oczyszczone) }));
    else if (target === 'jar_dezerterow') this.engine.registerCustomScene(createJarDezerterowScene({ cleared: Boolean(this.state.flags.jar_dezerterow_oczyszczony) }));
    else if (target === 'okopy_saperow') this.engine.registerCustomScene(createOkopySaperowScene({ cleared: Boolean(this.state.flags.okopy_saperow_oczyszczone) }));
    else if (target === 'kurhan_chorazego') this.engine.registerCustomScene(createKurhanChorazegoScene({ cleared: Boolean(this.state.flags.kurhan_chorazego_oczyszczony) }));

    this.engine.loadCustomScene(target);
    ostrzeAudio.setAmbience(meta?.ambience ?? 'war_camp');
    ostrzeAudio.setMusicTheme('war_front');
    this.syncHeroTo25D();
    this.refreshUiPanel();

    if (target === 'oboz_wronia' && !skipTimeAdvance && this.ui) {
      tryTriggerHubVisitor({
        locationId: 'oboz_wronia',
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
    this.chapter4aCompleted = false;
    this.powderSmokeActive = false;
    this.powderSmokeTurns = 0;
  }

  public restoreFromSave(sceneId: string): void {
    this.chapter4aCompleted = Boolean(this.state.flags.akt4a_koniec);
    this.enterLocation(CHAPTER4A_SCENES.has(sceneId) ? sceneId : 'oboz_wronia', true);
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
            const hasHaukSpyOutcome =
              dlgId === 'setnik_hauk' &&
              Boolean(
                this.state.flags.wojna_wywiad_prawda ||
                  this.state.flags.wojna_wywiad_falsz ||
                  this.state.flags.wojna_wywiad_proch
              );
            if (
              hasHaukSpyOutcome &&
              !this.state.flags.dlg_setnik_hauk_po_seen &&
              this.data.prologueDialogues.setnik_hauk_po &&
              this.ui
            ) {
              this.state.flags.dlg_setnik_hauk_po_seen = true;
              const poSession = startOstrzeDialogue('setnik_hauk_po', this.state, this.data);
              this.ui.showDialogue(poSession, {
                onClosed: () => {
                  this.syncHeroTo25D();
                  this.startSceneCombat(actor.id);
                }
              });
              return;
            }
            this.startSceneCombat(actor.id);
          }
        });
        return true;
      }
      this.startSceneCombat(actor.id);
      return true;
    }

    if (actor.id === 'npc_kantynier_wedrowny' && this.ui) {
      if (this.data.prologueDialogues.road_front_kantynier && !this.state.flags.dlg_kantynier_front_seen) {
        this.state.flags.dlg_kantynier_front_seen = true;
        const session = startOstrzeDialogue('road_front_kantynier', this.state, this.data);
        this.ui.showDialogue(session, {
          onClosed: () => {
            this.syncHeroTo25D();
            this.openShop('wedrowny_front');
          }
        });
      } else {
        this.openShop('wedrowny_front');
      }
      return true;
    }

    if (actor.dialogueId && this.data.prologueDialogues[actor.dialogueId] && this.ui) {
      if (actor.dialogueId === 'woz_szulera' && this.state.flags.zold_odzyskany) {
        this.ui.showToast('Szuler Mszczuj uciekł z pola bitwy — mieszek z żołdem jest już bezpieczny.', 'info');
        return true;
      }
      if (actor.dialogueId.startsWith('rozstrzygniecie_')) {
        const doneFlag = `${actor.dialogueId.replace(/^rozstrzygniecie_/, '')}_zrobione`;
        if (this.state.flags[doneFlag]) {
          this.ui.showToast('Ta sprawa na froncie została już rozstrzygnięta.', 'info');
          return true;
        }
      }
      if (actor.dialogueId === 'mul_cesarz' && this.state.flags.mul_odzyskany) {
        this.ui.showToast('Muł Cesarz wrócił już na trakt do obozu na Wroniej Górze.', 'info');
        return true;
      }

      let resolvedDlg = actor.dialogueId;
      if (
        actor.dialogueId === 'gniewosz' &&
        (this.state.flags.jar_rozstrzygniety || this.state.quests.jar_bez_wyjscia === 'completed') &&
        this.data.prologueDialogues.gniewosz_po
      ) {
        resolvedDlg = 'gniewosz_po';
      }
      const session = startOstrzeDialogue(resolvedDlg, this.state, this.data);
      this.ui.showDialogue(session, {
        onOpenShop: (shopId) => this.openShop(shopId),
        onClosed: () => {
          if (this.state.flags.woz_szulera_walka && !this.state.flags.zold_odzyskany) {
            if (this.data.prologueDialogues.woz_szulera_po && this.ui) {
              const poSession = startOstrzeDialogue('woz_szulera_po', this.state, this.data);
              this.ui.showDialogue(poSession, {
                onClosed: () => {
                  this.engine.addLog('⚔️ Po krótkiej bójce szuler oddał mieszek z żołdem garnizonu!', 'important');
                  this.ui?.showToast('Odzyskałeś mieszek z żołdem! Wróć do kantyny.', 'gold');
                  this.syncHeroTo25D();
                  this.refreshUiPanel();
                  this.onAutoSave?.();
                }
              });
              return;
            }
            this.state.flags.zold_odzyskany = true;
            delete this.state.flags.woz_szulera_walka;
            addInventoryItem(this.state, 'mieszek_zoldu', 1);
            this.engine.addLog('⚔️ Po krótkiej bójce szuler oddał mieszek z żołdem garnizonu!', 'important');
            this.ui?.showToast('Odzyskałeś mieszek z żołdem! Wróć do kantyny.', 'gold');
          }
          if (this.state.flags.mul_cesarz_walka && !this.state.flags.mul_odzyskany) {
            if (this.data.prologueDialogues.mul_cesarz_po && this.ui) {
              const poSession = startOstrzeDialogue('mul_cesarz_po', this.state, this.data);
              this.ui.showDialogue(poSession, {
                onClosed: () => {
                  this.engine.addLog('⚔️ Rozpędziłeś maruderów i odprowadziłeś muła z powrotem na szlak!', 'important');
                  this.ui?.showToast('Muł odbity! Wróć do obozu.', 'gold');
                  this.syncHeroTo25D();
                  this.refreshUiPanel();
                  this.onAutoSave?.();
                }
              });
              return;
            }
            this.state.flags.mul_odzyskany = true;
            delete this.state.flags.mul_cesarz_walka;
            this.engine.addLog('⚔️ Rozpędziłeś maruderów i odprowadziłeś muła z powrotem na szlak!', 'important');
            this.ui?.showToast('Muł odbity! Wróć do obozu.', 'gold');
          }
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
    this.activeCombatStage = CHAPTER4A_COMBAT_STAGE_BY_LOC[loc] ?? 'none';

    this.ui?.setHubPanel(null);
    this.engine.startCombatWithEnemy(enemyId);
    if (this.powderSmokeActive && this.powderSmokeTurns > 0) {
      for (const npc of this.engine.npcs) {
        if (npc.combat?.isHostile && npc.combat.isAlive) {
          npc.combat.dazedHeadTurns = Math.max(npc.combat.dazedHeadTurns ?? 0, this.powderSmokeTurns);
        }
      }
      this.engine.addLog(
        `💨 Zasłona z dymu prochowego obejmuje pole walki (${this.powderSmokeTurns} tury oszołomienia wrogów)!`,
        'important'
      );
      this.powderSmokeActive = false;
      this.powderSmokeTurns = 0;
      delete this.state.flags.ch4a_powder_smoke_ready;
    }
  }

  public triggerPowderSmokeCover(propId = 'default'): void {
    const barrelFlag = `ch4a_smoke_${this.state.world.location}_${propId}`;
    if (this.state.flags[barrelFlag]) {
      this.ui?.showToast('Ta beczka prochu została już odpalona — dym opadł.', 'info');
      return;
    }
    this.state.flags[barrelFlag] = true;
    this.state.flags.ch4a_powder_smoke_ready = true;
    this.powderSmokeActive = true;
    this.powderSmokeTurns = 2;
    ostrzeAudio.playMusketVolleySfx(2);
    let affected = 0;
    for (const npc of this.engine.npcs) {
      if (npc.combat?.isHostile && npc.combat.isAlive) {
        npc.combat.dazedHeadTurns = Math.max(npc.combat.dazedHeadTurns ?? 0, 2);
        affected += 1;
      }
    }
    this.engine.addLog(
      `💨 Zasłona z dymu prochowego (2 tury)! Dym oślepia wrogich strzelców (${affected} celów: kara do celności/oszołomienie).`,
      'important'
    );
    this.ui?.showToast('💨 Dym prochowy — wrogowie oślepieni na 2 tury!', 'gold');
    this.refreshUiPanel();
  }

  private handlePropInteract(propId: string): boolean {
    if (propId === 'wr_drogowskaz' || propId.endsWith('_exit_sign')) {
      this.openTravelModal();
      return true;
    }

    if (propId === 'wr_tablica_zlecen') {
      this.openSideQuestBoard();
      return true;
    }

    if (propId === 'wr_szpital') {
      this.restAtCamp();
      return true;
    }

    if (propId === 'wr_kantyna') {
      this.openShop('kantyna_frontowa');
      return true;
    }

    if (propId === 'wr_kuznia_polowa') {
      this.openShop('kuznia_polowa');
      return true;
    }

    if (propId.includes('_oil')) {
      this.triggerPowderSmokeCover(propId);
      return true;
    }

    if (propId === 'sk_studnia') {
      if (this.state.flags.studnia_pod_skjeldowem_zrobione) {
        this.ui?.showToast('Sprawa studni w Skjeldowie została już rozstrzygnięta.', 'info');
        return true;
      }
      if (this.ui && this.data.prologueDialogues.rozstrzygniecie_studnia_pod_skjeldowem) {
        const session = startOstrzeDialogue('rozstrzygniecie_studnia_pod_skjeldowem', this.state, this.data);
        this.ui.showDialogue(session, {
          onClosed: () => {
            this.syncHeroTo25D();
            this.refreshUiPanel();
            this.onAutoSave?.();
          }
        });
      } else {
        this.ui?.showToast('Woda w studni Skjeldowa pachnie wapnem i popiołem.', 'info');
      }
      return true;
    }

    if (propId === 'ww_dead_1') {
      if (!this.state.flags.ww_drzewo_zbadane) {
        this.state.flags.ww_drzewo_zbadane = true;
        this.state.vars.wola = (this.state.vars.wola ?? 0) + 1;
        const xp = grantXp(this.state, 40, this.data);
        this.ui?.showToast('🐦‍⬛ Odnalazłeś list pożegnalny przybity do dębu (+40 XP, +1 Wola).', 'gold');
        this.engine.addLog(`📜 Przy Drzewie Wisielców znaleziono zapiski o rzezi w Skjeldowie (+40 XP, Poz. ${xp.newLevel}).`, 'important');
        this.onAutoSave?.();
      } else {
        this.ui?.showToast('Stary dąb na Wzgórzu Wisielców milczy na wietrze.', 'info');
      }
      return true;
    }

    if (propId === 'wr_skrzynia_set') {
      if (this.state.flags.wr_skrzynia_otwarta) {
        this.ui?.showToast('Skrzynia kwatermistrza jest już pusta.', 'info');
        return true;
      }
      this.state.flags.wr_skrzynia_otwarta = true;
      this.addItem('helm_pikiniera', 1);
      if (this.state.character) this.state.character.money += 35;
      const xp = grantXp(this.state, 55, this.data);
      this.engine.addLog(
        `🪖 Odnaleziono Szyszak Weterana Frontu (Set 1/3), +35 gr, +55 XP (Poz. ${xp.newLevel})!`,
        'important'
      );
      this.ui?.showToast('Zdobyto: Szyszak Weterana Frontu (Set)', 'gold');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    if (propId === 'osap_chest') {
      if (this.state.flags.osap_chest_looted) {
        this.ui?.showToast('Skrzynia saperów jest już pusta.', 'info');
        return true;
      }
      if (this.engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive)) {
        this.ui?.showToast('Najpierw rozbij strzelców w okopach!', 'info');
        return true;
      }
      this.state.flags.osap_chest_looted = true;
      this.addItem('plaszcz_sapera', 1);
      this.addItem('proch_frontowy', 1);
      if (this.state.character) this.state.character.money += 50;
      this.state.quests.zlecenie_okopy_saperow = 'completed';
      const xp = grantXp(this.state, 130, this.data);
      this.engine.addLog(
        `💣 Okopy Saperów oczyszczone! Zdobyto Płaszcz Saperów Frontu (Set), Beczułkę Prochu, +50 gr, +130 XP (Poz. ${xp.newLevel}).`,
        'important'
      );
      this.ui?.showToast('Zdobyto element setu: Płaszcz Saperów Frontu!', 'gold');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    if (propId === 'kch_chest') {
      if (this.state.flags.kch_chest_looted) {
        this.ui?.showToast('Relikwiarz pułkowy jest już pusty.', 'info');
        return true;
      }
      if (this.engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive)) {
        this.ui?.showToast('Najpierw przepędź maruderów z kurhanu!', 'info');
        return true;
      }
      this.state.flags.kch_chest_looted = true;
      this.addItem('napiersnik_chorazego', 1);
      this.addItem('sygnet_pulkowy', 1);
      if (this.state.character) this.state.character.money += 60;
      this.state.quests.zlecenie_kurhan_chorazego = 'completed';
      const xp = grantXp(this.state, 145, this.data);
      this.engine.addLog(
        `🛡️ Kurhan Chorążego oczyszczony! Zdobyto Napierśnik Chorążego (Set), Srebrny Sygnet Pułkowy, +60 gr, +145 XP (Poz. ${xp.newLevel}).`,
        'important'
      );
      this.ui?.showToast('Zdobyto element setu: Napierśnik Chorążego!', 'gold');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    if (propId.endsWith('_chest') || propId.endsWith('_loot')) {
      const flagKey = `ch4a_loot_${propId}`;
      if (this.state.flags[flagKey]) {
        this.ui?.showToast('To miejsce zostało już przeszukane.', 'info');
        return true;
      }
      this.state.flags[flagKey] = true;
      if (this.state.character) this.state.character.money += 35;
      this.addItem('opatrunek', 1);
      grantXp(this.state, 40, this.data);
      this.ui?.showToast('Przeszukano zapasy frontowe (+35 gr, Opatrunek, +40 XP)', 'success');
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
        id: 'notice_okopy',
        title: '💣 Zlecenie: Okopy Saperów',
        author: 'Kapitan Garnizonu',
        reward: 'Płaszcz Saperów Frontu (Set) · Beczułka Prochu · 130 XP',
        body: 'Jarnowscy strzelcy okopali się przy zapasach saperskich. Rozbij posterunek i zabierz płaszcz oraz proch.',
        actionLabel:
          this.state.quests.zlecenie_okopy_saperow === 'completed'
            ? 'Ukończono'
            : this.state.quests.zlecenie_okopy_saperow === 'active'
              ? 'Przyjęte (Mapa Świata)'
              : 'Przyjmij zlecenie',
        actionDisabled: Boolean(this.state.quests.zlecenie_okopy_saperow),
        onAction: () => {
          this.state.quests.zlecenie_okopy_saperow = 'active';
          markOstrzeLocationVisited(this.state, 'okopy_saperow');
          this.ui?.showToast('Przyjęto zlecenie: Okopy Saperów!', 'gold');
          this.refreshUiPanel();
        }
      },
      {
        id: 'notice_kurhan',
        title: '🛡️ Zlecenie: Kurhan Chorążego',
        author: 'Medyczka Dobromiła',
        reward: 'Napierśnik Chorążego (Set) · Srebrny Sygnet · 145 XP',
        body: 'Szabrownicy rozkopują mogiłę poległego chorążego. Przepędź ich — zasłużony pancerz lepiej posłuży żywym.',
        actionLabel:
          this.state.quests.zlecenie_kurhan_chorazego === 'completed'
            ? 'Ukończono'
            : this.state.quests.zlecenie_kurhan_chorazego === 'active'
              ? 'Przyjęte (Mapa Świata)'
              : 'Przyjmij zlecenie',
        actionDisabled: Boolean(this.state.quests.zlecenie_kurhan_chorazego),
        onAction: () => {
          this.state.quests.zlecenie_kurhan_chorazego = 'active';
          markOstrzeLocationVisited(this.state, 'kurhan_chorazego');
          this.ui?.showToast('Przyjęto zlecenie: Kurhan Chorążego!', 'gold');
          this.refreshUiPanel();
        }
      },
      {
        id: 'notice_skjeldowo_bounty',
        title: '🏚️ Zlecenie: Oczyszczenie Skjeldowa',
        author: 'Medyczka Dobromiła',
        reward: '70 gr · 110 XP',
        body: 'Maruderzy i jarnowscy zwiadowcy wrócili na pogorzelisko Skjeldowa. Rozbij napastników, aby ocalali mogli oczyścić studnię.',
        actionLabel:
          this.state.quests.zlecenie_skjeldowo_maruderzy === 'completed'
            ? '✓ Ukończono'
            : this.state.flags.spalona_wies_oczyszczona
              ? 'Odbierz nagrodę (70 gr)'
              : this.state.quests.zlecenie_skjeldowo_maruderzy === 'active'
                ? 'Przyjęte (Skjeldowo)'
                : 'Przyjmij zlecenie',
        actionDisabled:
          this.state.quests.zlecenie_skjeldowo_maruderzy === 'completed' ||
          (this.state.quests.zlecenie_skjeldowo_maruderzy === 'active' && !this.state.flags.spalona_wies_oczyszczona),
        onAction: () => {
          if (this.state.flags.spalona_wies_oczyszczona) {
            this.state.quests.zlecenie_skjeldowo_maruderzy = 'completed';
            if (this.state.character) this.state.character.money += 70;
            const xp = grantXp(this.state, 110, this.data);
            this.ui?.showToast(`Skjeldowo zabezpieczone: +70 gr, +110 XP (Poz. ${xp.newLevel})!`, 'gold');
            this.syncHeroTo25D();
            this.onAutoSave?.();
            this.openSideQuestBoard();
          } else {
            this.state.quests.zlecenie_skjeldowo_maruderzy = 'active';
            markOstrzeLocationVisited(this.state, 'spalona_wies');
            this.ui?.showToast('Przyjęto zlecenie: Oczyszczenie Skjeldowa!', 'gold');
            this.refreshUiPanel();
          }
        }
      },
      {
        id: 'notice_ch4a_sekrety',
        title: '🔍 Zlecenie zwiadowcze: Skrytki Frontu',
        author: 'Kwatermistrz Obozu',
        reward: '120 gr · 140 XP',
        body: 'W Ruinach Fortu, na Wzgórzu Wisielców, w Skjeldowie oraz w Jarze Dezerterów ukryto 4 sekretne skrytki z ekwipunkiem oficerskim.',
        actionLabel: (() => {
          if (this.state.flags.zlecenie_ch4a_sekrety_done) return '✓ Rozliczono';
          const opened =
            Number(Boolean(this.state.flags.cache_opened_ruiny_fortu)) +
            Number(Boolean(this.state.flags.cache_opened_wzgorze_wisielcow)) +
            Number(Boolean(this.state.flags.cache_opened_spalona_wies)) +
            Number(Boolean(this.state.flags.cache_opened_jar_dezerterow));
          return opened >= 4 ? 'Odbierz nagrodę (120 gr)' : `Postęp: ${opened}/4`;
        })(),
        actionDisabled:
          Boolean(this.state.flags.zlecenie_ch4a_sekrety_done) ||
          !(
            this.state.flags.cache_opened_ruiny_fortu &&
            this.state.flags.cache_opened_wzgorze_wisielcow &&
            this.state.flags.cache_opened_spalona_wies &&
            this.state.flags.cache_opened_jar_dezerterow
          ),
        onAction: () => {
          this.state.flags.zlecenie_ch4a_sekrety_done = true;
          if (this.state.character) this.state.character.money += 120;
          const xp = grantXp(this.state, 140, this.data);
          this.ui?.showToast(`Rozliczono zlecenie zwiadowcze: +120 gr, +140 XP (Poz. ${xp.newLevel})!`, 'gold');
          this.syncHeroTo25D();
          this.onAutoSave?.();
          this.openSideQuestBoard();
        }
      },
      ...buildOriginBoardNoticeEntries({
        hubId: 'oboz_wronia',
        author: 'Kapitan Bratosław',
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
        id: 'notice_ch4a_zwiad',
        title: '📜 Raport z Linii Frontu',
        author: 'Kapitan Garnizonu',
        reward: '70 gr · 90 XP',
        body: 'Przeprowadź rekonesans 5 sektorów: Przeprawa przez Szarą, Pole Bitwy, Spalona Wieś, Ruiny Fortu i Jar Dezerterów.',
        actionLabel: (() => {
          if (this.state.flags.zlecenie_ch4a_zwiad_done) return '✓ Rozliczono';
          const targets = ['przeprawa_szarej', 'pole_bitwy', 'spalona_wies', 'ruiny_fortu', 'jar_dezerterow'];
          const count = targets.filter((t) => this.state.world.knownPlaces.includes(t)).length;
          return count >= targets.length ? 'Odbierz nagrodę (70 gr)' : `Odkryto: ${count}/${targets.length}`;
        })(),
        actionDisabled:
          Boolean(this.state.flags.zlecenie_ch4a_zwiad_done) ||
          !['przeprawa_szarej', 'pole_bitwy', 'spalona_wies', 'ruiny_fortu', 'jar_dezerterow'].every((t) =>
            this.state.world.knownPlaces.includes(t)
          ),
        onAction: () => {
          this.state.flags.zlecenie_ch4a_zwiad_done = true;
          if (this.state.character) this.state.character.money += 70;
          const xp = grantXp(this.state, 90, this.data);
          this.ui?.showToast(`Raport frontowy rozliczony: +70 gr, +90 XP (Poz. ${xp.newLevel})!`, 'gold');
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

  private restAtCamp(): void {
    if (!this.state.character) return;
    restUntilMorningInHub({
      state: this.state,
      data: this.data,
      rng: this.rng,
      engine: this.engine
    });
    this.syncHeroTo25D();
    this.ui?.showToast('Odpocząłeś w Obozie na Wroniej Górze (pełne HP).', 'success');
    this.refreshUiPanel();
    this.onAutoSave?.();
  }

  public openTravelModal(): void {
    openChapterTravelModal({
      sceneIds: CHAPTER4A_SCENES,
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
    this.engine.addLog(`⚔️ ${sc.title ?? 'Zasadzka na trakcie wojennym'}!`, 'combat');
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
          title: 'Poległeś na Froncie',
          text: 'Huk rusznic zagłuszył ostatni krok. Wracasz na początek Prologu.',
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
    this.powderSmokeActive = false;
    this.powderSmokeTurns = 0;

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
      if (stage === 'przeprawa_fight') this.state.flags.przeprawa_oczyszczona = true;
      else if (stage === 'pole_bitwy_fight') this.state.flags.pole_bitwy_oczyszczone = true;
      else if (stage === 'spalona_wies_fight') {
        this.state.flags.spalona_wies_oczyszczona = true;
        this.ui?.showToast('Skjeldowo oczyszczone z maruderów! Zbadaj studnię i odbierz nagrodę.', 'gold');
      } else if (stage === 'ruiny_fortu_fight') this.state.flags.ruiny_fortu_oczyszczone = true;
      else if (stage === 'oboz_cesarski_fight') this.state.flags.oboz_cesarski_oczyszczony = true;
      else if (stage === 'wzgorze_wisielcow_fight') this.state.flags.wzgorze_wisielcow_oczyszczone = true;
      else if (stage === 'jar_dezerterow_fight') {
        this.state.flags.jar_dezerterow_oczyszczony = true;
        this.ui?.showToast('Pościg w Jarze Dezerterów rozbity!', 'gold');
      } else if (stage === 'okopy_saperow_fight') {
        this.state.flags.okopy_saperow_oczyszczone = true;
        this.ui?.showToast('Okopy oczyszczone! Otwórz skrzynię saperską po element setu.', 'gold');
      } else if (stage === 'kurhan_chorazego_fight') {
        this.state.flags.kurhan_chorazego_oczyszczony = true;
        this.ui?.showToast('Kurhan oczyszczony! Otwórz relikwiarz po element setu.', 'gold');
      } else if (stage === 'oboz_jarnowian_boss') {
        this.chapter4aCompleted = true;
        this.state.flags.akt4a_koniec = true;
        if (this.state.quests.watek_front !== 'completed') {
          this.state.quests.watek_front = 'completed';
        }
        const xp = grantXp(this.state, 240, this.data);
        this.engine.addLog(
          `🏆 Setnik Hauk pokonany! Linia frontu przełamana — droga do Ulfgrodu otwarta (+240 XP, Poz. ${xp.newLevel}).`,
          'important'
        );
        this.onAutoSave?.();
        this.ui?.showNarrative({
          title: 'Koniec Aktu IVa — Front nad Szarą',
          subtitle: 'Droga do Ulfgrodu (Akt IVb)',
          artId: 'oboz_wronia',
          text: 'Setnik Hauk pada w dymie prochowym, a droga na trakt ku cesarskiej stolicy stoi otworem.',
          buttonLabel: this.onChapter4aCompleted ? 'Wkrocz do Ulfgrodu (Akt IVb)' : 'Kontynuuj eksplorację',
          onContinue: () => {
            if (this.onChapter4aCompleted) {
              this.requestEnterChapter4b();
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

  public requestEnterChapter4b(): void {
    if (!this.onChapter4aCompleted) return;
    requestChapterPointOfNoReturn({
      chapterId: 'chapter4a',
      state: this.state,
      data: this.data,
      ui: this.ui,
      excludeQuestIds: ['watek_front'],
      onConfirmed: () => {
        this.onAutoSave?.();
        this.onChapter4aCompleted?.();
      },
      onCancelled: () => this.refreshUiPanel()
    });
  }

  public refreshUiPanel(): void {
    if (!this.ui) return;
    const loc = this.state.world.location;
    if (!CHAPTER4A_SCENES.has(loc)) {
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
      title: CHAPTER4A_SCENE_TITLES[loc] ?? 'Front nad Szarą (Akt IVa)',
      statusLine: ch
        ? `${ch.name} · Poz. ${ch.level} · HP ${ch.hp}/${hpMax} · ${ch.money} gr · ${clockText}`
        : clockText,
      questsLine:
        activeQuests.length > 0
          ? `Aktywne zadania: ${activeQuests.join(', ')}`
          : 'Porozmawiaj z Kapitanem i Dobromiłą w Obozie na Wroniej Górze oraz rozbij Przedni obóz Jarnowian.',
      actions: [
        {
          id: 'ch4a_travel',
          label: '🗺️ Mapa Świata [M]',
          onClick: () => this.openTravelModal()
        },
        ...(loc === 'oboz_wronia'
          ? [
              {
                id: 'ch4a_board',
                label: '📋 Zlecenia frontowe',
                onClick: () => this.openSideQuestBoard()
              }
            ]
          : []),
        ...(this.state.flags.akt4a_koniec && this.onChapter4aCompleted
          ? [
              {
                id: 'ch4a_enter_4b',
                label: '🏰 Wkrocz do Ulfgrodu (Akt IVb)',
                onClick: () => this.requestEnterChapter4b()
              }
            ]
          : [])
      ]
    });
  }
}
