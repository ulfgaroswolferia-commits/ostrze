import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import { registerChapter4bcData } from '../data/chapter4bcData';
import { ORIGIN_DATA } from '../data/originData';
import type { OriginGameData, OriginTravelEventDef, OstrzeGameState } from '../data/originTypes';
import {
  createCmentarzZbiorowyScene,
  createDomCiszyScene,
  createKomoraSluzScene,
  createKoszaryScene,
  createOpuszczonyKlasztorScene,
  createPalacScene,
  createPiwniceSzklarzyScene,
  createPortRzecznyScene,
  createStareWodociagiScene,
  createTargPodMuremScene,
  createUlfgrodScene,
  createZaulekSzklarzyScene
} from '../maps/chapter4bcMaps';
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

export type Chapter4bCombatStage =
  | 'none'
  | 'targ_fight'
  | 'zaulek_fight'
  | 'port_fight'
  | 'koszary_fight'
  | 'cmentarz_fight'
  | 'wodociagi_fight'
  | 'klasztor_fight'
  | 'piwnice_fight'
  | 'komora_sluz_fight'
  | 'travel_encounter';

export const CHAPTER4B_SCENES = new Set([
  'ulfgrod',
  'targ_pod_murem',
  'zaulek_szklarzy',
  'dom_ciszy',
  'port_rzeczny',
  'koszary',
  'cmentarz_zbiorowy',
  'palac',
  'stare_wodociagi',
  'opuszczony_klasztor',
  'piwnice_szklarzy',
  'komora_sluz'
]);

const CHAPTER4B_SCENE_TITLES: Readonly<Record<string, string>> = {
  ulfgrod: 'Ulfgród — Cesarska Stolica (Akt IVb)',
  targ_pod_murem: 'Targ Pod Murem (Akt IVb)',
  zaulek_szklarzy: 'Zaułek Szklarzy (Akt IVb)',
  dom_ciszy: 'Dom Ciszy (Akt IVb)',
  port_rzeczny: 'Port rzeczny (Akt IVb)',
  koszary: 'Koszary miejskie (Akt IVb)',
  cmentarz_zbiorowy: 'Cmentarz zbiorowy (Akt IVb)',
  palac: 'Pałac cesarski (Akt IVb)',
  stare_wodociagi: 'Stare wodociągi (Akt IVb)',
  opuszczony_klasztor: 'Opuszczony klasztor (Akt IVb)',
  piwnice_szklarzy: 'Piwnice Szklarzy (Zlecenie poboczne)',
  komora_sluz: 'Komora Śluz (Zlecenie poboczne)'
};

const CHAPTER4B_COMBAT_STAGE_BY_LOC: Readonly<Record<string, Chapter4bCombatStage>> = {
  targ_pod_murem: 'targ_fight',
  zaulek_szklarzy: 'zaulek_fight',
  port_rzeczny: 'port_fight',
  koszary: 'koszary_fight',
  cmentarz_zbiorowy: 'cmentarz_fight',
  stare_wodociagi: 'wodociagi_fight',
  opuszczony_klasztor: 'klasztor_fight',
  piwnice_szklarzy: 'piwnice_fight',
  komora_sluz: 'komora_sluz_fight'
};

export class Chapter4bDirector implements IChapterDirector {
  public readonly engine: OstrzeEngineState;
  public readonly data: OriginGameData;
  public readonly state: OstrzeGameState;
  public readonly rng: SeededRng;
  private ui: OstrzeModalUi | null;
  private readonly onUiRefresh?: () => void;

  public activeCombatStage: Chapter4bCombatStage = 'none';
  public chapter4bCompleted = false;
  /** Act IVb signature mechanic: city patrol alert level (0..3); lowered by stealth / hidden insignia. */
  public patrolAlertLevel = 0;
  private pendingTravel: {
    destId: string;
    afterVictoryText?: string;
    afterFleeText?: string;
    onContinueSteps?: () => void;
  } | null = null;

  public onSaveRequested?: () => void;
  public onLoadRequested?: () => void;
  public onAutoSave?: () => void;
  public onKeyRequested?: () => void;
  public onDefeatToPrologue?: () => void;
  public onChapter4bCompleted?: () => void;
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

    registerChapter4bcData(this.data);
    this.registerScenes();
  }

  private registerScenes(): void {
    this.engine.registerCustomScene(createUlfgrodScene());
    this.engine.registerCustomScene(createTargPodMuremScene({ cleared: Boolean(this.state.flags.targ_oczyszczony) }));
    this.engine.registerCustomScene(createZaulekSzklarzyScene({ cleared: Boolean(this.state.flags.zaulek_oczyszczony) }));
    this.engine.registerCustomScene(createDomCiszyScene());
    this.engine.registerCustomScene(createPortRzecznyScene({ cleared: Boolean(this.state.flags.port_oczyszczony) }));
    this.engine.registerCustomScene(createKoszaryScene({ cleared: Boolean(this.state.flags.koszary_oczyszczone) }));
    this.engine.registerCustomScene(createCmentarzZbiorowyScene({ cleared: Boolean(this.state.flags.cmentarz_oczyszczony) }));
    this.engine.registerCustomScene(createPalacScene());
    this.engine.registerCustomScene(createStareWodociagiScene({ cleared: Boolean(this.state.flags.wodociagi_oczyszczone) }));
    this.engine.registerCustomScene(createOpuszczonyKlasztorScene({ cleared: Boolean(this.state.flags.klasztor_oczyszczony) }));
    this.engine.registerCustomScene(createPiwniceSzklarzyScene({ cleared: Boolean(this.state.flags.piwnice_szklarzy_oczyszczone) }));
    this.engine.registerCustomScene(createKomoraSluzScene({ cleared: Boolean(this.state.flags.komora_sluz_oczyszczona) }));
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
    this.enterUlfgrod(true);
  }

  public enterUlfgrod(showIntro = true): void {
    this.bindHooks();
    this.state.world.location = 'ulfgrod';
    markOstrzeLocationVisited(this.state, 'ulfgrod');
    if (!this.state.quests.watek_ulfgrod || this.state.quests.watek_ulfgrod === 'none') {
      this.state.quests.watek_ulfgrod = 'active';
    }
    this.engine.registerCustomScene(createUlfgrodScene());
    this.engine.loadCustomScene('ulfgrod');
    ostrzeAudio.setAmbience('town');
    ostrzeAudio.setMusicTheme('capital');
    this.syncHeroTo25D();
    this.refreshUiPanel();

    if (showIntro && this.ui && !this.state.flags.akt4b_intro_seen) {
      this.state.flags.akt4b_intro_seen = true;
      const introScene = this.data.story.scenes.find((s) => s.id === 'akt4_stolica_wejscie');
      this.ui.showNarrative({
        title: 'Akt IVb — Ulfgród (Cesarska Stolica)',
        subtitle: 'Zaułki, patrole miejskie i droga do Pałacu',
        artId: 'ulfgrod',
        text:
          typeof introScene?.text === 'string'
            ? introScene.text
            : 'Mury Ulfgrodu górują nad rzeką. Na ulicach krążą patrole i cesarscy węszyciele — porozmawiaj z Hjalmarem, Pisarzem i Smykiem, zbadaj dzielnice stolicy i przygotuj wejście do Pałacu cesarskiego.',
        buttonLabel: 'Wkrocz do Ulfgrodu',
        onContinue: () => {
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
    } else if (!showIntro && this.ui) {
      tryTriggerHubVisitor({
        locationId: 'ulfgrod',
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
    const target = CHAPTER4B_SCENES.has(locId) ? locId : 'ulfgrod';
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

    if (target === 'ulfgrod') this.engine.registerCustomScene(createUlfgrodScene());
    else if (target === 'targ_pod_murem') this.engine.registerCustomScene(createTargPodMuremScene({ cleared: Boolean(this.state.flags.targ_oczyszczony) }));
    else if (target === 'zaulek_szklarzy') this.engine.registerCustomScene(createZaulekSzklarzyScene({ cleared: Boolean(this.state.flags.zaulek_oczyszczony) }));
    else if (target === 'dom_ciszy') this.engine.registerCustomScene(createDomCiszyScene());
    else if (target === 'port_rzeczny') this.engine.registerCustomScene(createPortRzecznyScene({ cleared: Boolean(this.state.flags.port_oczyszczony) }));
    else if (target === 'koszary') this.engine.registerCustomScene(createKoszaryScene({ cleared: Boolean(this.state.flags.koszary_oczyszczone) }));
    else if (target === 'cmentarz_zbiorowy') this.engine.registerCustomScene(createCmentarzZbiorowyScene({ cleared: Boolean(this.state.flags.cmentarz_oczyszczony) }));
    else if (target === 'palac') this.engine.registerCustomScene(createPalacScene());
    else if (target === 'stare_wodociagi') this.engine.registerCustomScene(createStareWodociagiScene({ cleared: Boolean(this.state.flags.wodociagi_oczyszczone) }));
    else if (target === 'opuszczony_klasztor') this.engine.registerCustomScene(createOpuszczonyKlasztorScene({ cleared: Boolean(this.state.flags.klasztor_oczyszczony) }));
    else if (target === 'piwnice_szklarzy') this.engine.registerCustomScene(createPiwniceSzklarzyScene({ cleared: Boolean(this.state.flags.piwnice_szklarzy_oczyszczone) }));
    else if (target === 'komora_sluz') this.engine.registerCustomScene(createKomoraSluzScene({ cleared: Boolean(this.state.flags.komora_sluz_oczyszczona) }));

    this.engine.loadCustomScene(target);
    ostrzeAudio.setAmbience(meta?.ambience ?? 'town');
    ostrzeAudio.setMusicTheme(meta?.ambience === 'dungeon' ? 'creepy' : 'capital');
    this.syncHeroTo25D();
    this.refreshUiPanel();

    if (target === 'ulfgrod' && !skipTimeAdvance && this.ui) {
      tryTriggerHubVisitor({
        locationId: 'ulfgrod',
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
    this.chapter4bCompleted = false;
    this.patrolAlertLevel = 0;
  }

  public restoreFromSave(sceneId: string): void {
    this.chapter4bCompleted = Boolean(this.state.flags.akt4b_koniec);
    this.patrolAlertLevel = Math.max(
      0,
      Math.min(3, Math.floor(this.state.vars.ulfgrod_patrol_alert ?? 0))
    );
    this.enterLocation(CHAPTER4B_SCENES.has(sceneId) ? sceneId : 'ulfgrod', true);
  }

  public adjustPatrolAlert(delta: number): void {
    this.patrolAlertLevel = Math.max(0, Math.min(3, this.patrolAlertLevel + delta));
    this.state.vars.ulfgrod_patrol_alert = this.patrolAlertLevel;
  }

  public requestEnterLoch(): void {
    const completeMainThread = (): void => {
      if (this.state.quests.watek_ulfgrod !== 'completed') {
        this.state.quests.watek_ulfgrod = 'completed';
        grantXp(this.state, 40, this.data);
      }
    };
    if (!this.onChapter4bCompleted) {
      this.chapter4bCompleted = true;
      this.state.flags.akt4b_koniec = true;
      completeMainThread();
      return;
    }
    requestChapterPointOfNoReturn({
      chapterId: 'chapter4b',
      state: this.state,
      data: this.data,
      ui: this.ui,
      excludeQuestIds: ['watek_ulfgrod'],
      onConfirmed: () => {
        this.chapter4bCompleted = true;
        this.state.flags.akt4b_koniec = true;
        completeMainThread();
        this.patrolAlertLevel = 0;
        this.state.vars.ulfgrod_patrol_alert = 0;
        this.onAutoSave?.();
        this.onChapter4bCompleted?.();
      },
      onCancelled: () => this.refreshUiPanel()
    });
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

    if (actor.dialogueId && this.data.prologueDialogues[actor.dialogueId] && this.ui) {
      if (actor.dialogueId.startsWith('rozstrzygniecie_')) {
        const doneFlag = `${actor.dialogueId.replace(/^rozstrzygniecie_/, '')}_zrobione`;
        if (this.state.flags[doneFlag]) {
          this.ui.showToast('Ta sprawa w Ulfgrodzie została już rozstrzygnięta.', 'info');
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
    this.activeCombatStage = CHAPTER4B_COMBAT_STAGE_BY_LOC[loc] ?? 'none';

    const disguised = this.engine.isStealthActive || Boolean(this.state.flags.ukryte_insygnia);
    if (disguised) {
      this.engine.addLog('🥷 Skradanie / ukryte insygnia: patrol nie podniósł alarmu w dzielnicy.', 'info');
    } else {
      this.adjustPatrolAlert(1);
    }

    this.ui?.setHubPanel(null);
    this.engine.startCombatWithEnemy(enemyId);

    // Apply Patrol Alert tactical modifiers AFTER startCombatWithEnemy so engine AP init does not overwrite them
    if (!disguised) {
      if (this.patrolAlertLevel === 1) {
        this.engine.addLog('🚨 Alarm w Ulfgrodzie (1/3): straże dzielnicy są podniesione na nogi.', 'info');
      } else if (this.patrolAlertLevel === 2) {
        for (const npc of this.engine.npcs) {
          if (npc.combat?.isHostile && npc.combat.isAlive) {
            npc.combat.ap = Math.min(npc.combat.maxAp + 1, npc.combat.ap + 1);
          }
        }
        this.engine.addLog('🚨 Wysoki alarm w Ulfgrodzie (2/3)! Patrole ruszają z premią +1 AP w pierwszej turze.', 'combat');
      } else if (this.patrolAlertLevel >= 3) {
        for (const npc of this.engine.npcs) {
          if (npc.combat?.isHostile && npc.combat.isAlive) {
            npc.combat.maxAp = Math.min(10, npc.combat.maxAp + 1);
            npc.combat.ap = npc.combat.maxAp;
          }
        }
        this.engine.addLog('🚨 Maksymalny alarm w Ulfgrodzie (3/3)! Patrole otrzymują +1 max AP.', 'combat');
      }
    }
  }

  private handlePropInteract(propId: string): boolean {
    if (propId === 'ulf_drogowskaz' || propId.endsWith('_exit_sign')) {
      this.openTravelModal();
      return true;
    }

    if (propId === 'ulf_tablica_zlecen') {
      this.openSideQuestBoard();
      return true;
    }

    if (propId === 'ulf_karczma') {
      if (
        !this.state.flags.amb_karczma_seen &&
        this.ui &&
        this.data.prologueDialogues.zasadzka_karczma
      ) {
        this.state.flags.amb_karczma_seen = true;
        const session = startOstrzeDialogue('zasadzka_karczma', this.state, this.data);
        this.ui.showDialogue(session, {
          onClosed: () => {
            this.syncHeroTo25D();
            if (this.state.flags.amb_karczma_walka) {
              this.state.flags.amb_karczma_walka = false;
              const xp = grantXp(this.state, 35, this.data);
              this.engine.addLog(
                `🗡️ Przegoniłeś kieszonkowców spod gospody Hjalmara (+35 XP, Poz. ${xp.newLevel}).`,
                'important'
              );
              this.ui?.showToast('Kieszonkowcy uciekli w zaułek (+35 XP)', 'gold');
              this.syncHeroTo25D();
            }
            this.restAtInn();
          }
        });
        return true;
      }
      this.restAtInn();
      return true;
    }

    if (propId === 'ulf_stragan_1') {
      this.openShop('sklep_hurtownika');
      return true;
    }

    if (propId === 'ulf_stragan_2' || propId === 'zs_warsztat') {
      this.openShop('szklarz');
      return true;
    }

    if (propId === 'pr_magazyn') {
      this.openShop('kantor_portowy');
      return true;
    }

    if (propId === 'pal_tron') {
      this.requestEnterLoch();
      return true;
    }

    if (propId === 'ulf_skrytka_smyka') {
      if (this.state.flags.ulf_skrytka_otwarta) {
        this.ui?.showToast('Skrytka Smyka jest już pusta.', 'info');
        return true;
      }
      this.state.flags.ulf_skrytka_otwarta = true;
      this.addItem('kaptur_cienia_ulfgrodu', 1);
      if (this.state.character) this.state.character.money += 40;
      const xp = grantXp(this.state, 60, this.data);
      this.engine.addLog(
        `🥷 Odnaleziono Kaptur Cienia Ulfgrodu (Set 1/3), +40 gr, +60 XP (Poz. ${xp.newLevel})!`,
        'important'
      );
      this.ui?.showToast('Zdobyto: Kaptur Cienia Ulfgrodu (Set)', 'gold');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    if (propId === 'psz_chest') {
      if (this.state.flags.psz_chest_looted) {
        this.ui?.showToast('Kufer Mistrza Szklarzy jest już pusty.', 'info');
        return true;
      }
      if (this.engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive)) {
        this.ui?.showToast('Najpierw rozbij szajkę w Piwnicach Szklarzy!', 'info');
        return true;
      }
      this.state.flags.psz_chest_looted = true;
      this.addItem('rekawice_szklarza', 1);
      this.addItem('pieczec_skarbnika', 1);
      if (this.state.character) this.state.character.money += 55;
      this.state.quests.zlecenie_piwnice_szklarzy = 'completed';
      const xp = grantXp(this.state, 150, this.data);
      this.engine.addLog(
        `🧤 Piwnice Szklarzy oczyszczone! Zdobyto Rękawice Mistrza Szklarzy (Set), Złotą Pieczęć, +55 gr, +150 XP (Poz. ${xp.newLevel}).`,
        'important'
      );
      this.ui?.showToast('Zdobyto element setu: Rękawice Mistrza Szklarzy!', 'gold');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    if (propId === 'ksl_chest') {
      if (this.state.flags.ksl_chest_looted) {
        this.ui?.showToast('Skarbiec przemytników jest już pusty.', 'info');
        return true;
      }
      if (this.engine.npcs.some((n) => n.combat?.isHostile && n.combat.isAlive)) {
        this.ui?.showToast('Najpierw pokonaj upiory w Komorze Śluz!', 'info');
        return true;
      }
      this.state.flags.ksl_chest_looted = true;
      this.addItem('plaszcz_wodociagow', 1);
      this.addItem('kielich_klasztoru', 1);
      if (this.state.character) this.state.character.money += 65;
      this.state.quests.zlecenie_komora_sluz = 'completed';
      const xp = grantXp(this.state, 165, this.data);
      this.engine.addLog(
        `🌊 Komora Śluz oczyszczona! Zdobyto Płaszcz ze Starych Wodociągów (Set), Srebrny Kielich, +65 gr, +165 XP (Poz. ${xp.newLevel}).`,
        'important'
      );
      this.ui?.showToast('Zdobyto element setu: Płaszcz ze Starych Wodociągów!', 'gold');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }

    if (propId.endsWith('_chest') || propId.endsWith('_loot')) {
      const flagKey = `ch4b_loot_${propId}`;
      if (this.state.flags[flagKey]) {
        this.ui?.showToast('To miejsce zostało już przeszukane.', 'info');
        return true;
      }
      this.state.flags[flagKey] = true;
      if (this.state.character) this.state.character.money += 40;
      this.addItem('opatrunek', 1);
      grantXp(this.state, 45, this.data);
      this.ui?.showToast('Przeszukano skrytkę (+40 gr, Opatrunek, +45 XP)', 'success');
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
        id: 'notice_piwnice',
        title: '🧤 Zlecenie: Piwnice Szklarzy',
        author: 'Smyk z Ulfgrodu',
        reward: 'Rękawice Mistrza Szklarzy (Set) · Złota Pieczęć · 150 XP',
        body: 'Pod Zaułkiem Szklarzy szajka węszycieli zagarnęła kufer mistrza. Wbij tam i odbierz towar.',
        actionLabel:
          this.state.quests.zlecenie_piwnice_szklarzy === 'completed'
            ? 'Ukończono'
            : this.state.quests.zlecenie_piwnice_szklarzy === 'active'
              ? 'Przyjęte (Mapa Świata)'
              : 'Przyjmij zlecenie',
        actionDisabled: Boolean(this.state.quests.zlecenie_piwnice_szklarzy),
        onAction: () => {
          this.state.quests.zlecenie_piwnice_szklarzy = 'active';
          markOstrzeLocationVisited(this.state, 'piwnice_szklarzy');
          this.ui?.showToast('Przyjęto zlecenie: Piwnice Szklarzy!', 'gold');
          this.refreshUiPanel();
        }
      },
      {
        id: 'notice_komora',
        title: '🌊 Zlecenie: Komora Śluz',
        author: 'Hjalmar z Gospody',
        reward: 'Płaszcz ze Starych Wodociągów (Set) · Srebrny Kielich · 165 XP',
        body: 'W komorze śluz pod kanałami przemytnicy zostawili skarbiec, lecz dziś straszą tam upiory schodów.',
        actionLabel:
          this.state.quests.zlecenie_komora_sluz === 'completed'
            ? 'Ukończono'
            : this.state.quests.zlecenie_komora_sluz === 'active'
              ? 'Przyjęte (Mapa Świata)'
              : 'Przyjmij zlecenie',
        actionDisabled: Boolean(this.state.quests.zlecenie_komora_sluz),
        onAction: () => {
          this.state.quests.zlecenie_komora_sluz = 'active';
          markOstrzeLocationVisited(this.state, 'komora_sluz');
          this.ui?.showToast('Przyjęto zlecenie: Komora Śluz!', 'gold');
          this.refreshUiPanel();
        }
      },
      {
        id: 'notice_cmentarz_bounty',
        title: '⚰️ Zlecenie: Hieny Cmentarne Ulfgrodu',
        author: 'Grabarz z Cmentarza Zbiorowego',
        reward: '75 gr · 120 XP',
        body: 'Włamywacze grobowi okradają zbiorowe mogiły po zmroku. Rozbij szajkę na Cmentarzu Zbiorowym.',
        actionLabel:
          this.state.quests.zlecenie_cmentarz_wlamywacze === 'completed'
            ? '✓ Ukończono'
            : this.state.flags.cmentarz_oczyszczony
              ? 'Odbierz nagrodę (75 gr)'
              : this.state.quests.zlecenie_cmentarz_wlamywacze === 'active'
                ? 'Przyjęte (Cmentarz Zbiorowy)'
                : 'Przyjmij zlecenie',
        actionDisabled:
          this.state.quests.zlecenie_cmentarz_wlamywacze === 'completed' ||
          (this.state.quests.zlecenie_cmentarz_wlamywacze === 'active' && !this.state.flags.cmentarz_oczyszczony),
        onAction: () => {
          if (this.state.flags.cmentarz_oczyszczony) {
            this.state.quests.zlecenie_cmentarz_wlamywacze = 'completed';
            if (this.state.character) this.state.character.money += 75;
            const xp = grantXp(this.state, 120, this.data);
            this.ui?.showToast(`Cmentarz Zbiorowy zabezpieczony: +75 gr, +120 XP (Poz. ${xp.newLevel})!`, 'gold');
            this.syncHeroTo25D();
            this.onAutoSave?.();
            this.openSideQuestBoard();
          } else {
            this.state.quests.zlecenie_cmentarz_wlamywacze = 'active';
            markOstrzeLocationVisited(this.state, 'cmentarz_zbiorowy');
            this.ui?.showToast('Przyjęto zlecenie: Hieny Cmentarne Ulfgrodu!', 'gold');
            this.refreshUiPanel();
          }
        }
      },
      {
        id: 'notice_ch4b_sekrety',
        title: '🗝️ Zlecenie Cechu: Skrytki Podziemi i Zaułków',
        author: 'Smyk i Bractwo Zaułków',
        reward: '140 gr · 160 XP',
        body: 'W Starych Wodociągach, Opuszczonym Klasztorze, Zaułku Szklarzy oraz na Cmentarzu Zbiorowym ukryto 4 sekretne skrytki.',
        actionLabel: (() => {
          if (this.state.flags.zlecenie_ch4b_sekrety_done) return '✓ Rozliczono';
          const opened =
            Number(Boolean(this.state.flags.cache_opened_stare_wodociagi)) +
            Number(Boolean(this.state.flags.cache_opened_opuszczony_klasztor)) +
            Number(Boolean(this.state.flags.cache_opened_zaulek_szklarzy)) +
            Number(Boolean(this.state.flags.cache_opened_cmentarz_zbiorowy));
          return opened >= 4 ? 'Odbierz nagrodę (140 gr)' : `Postęp: ${opened}/4`;
        })(),
        actionDisabled:
          Boolean(this.state.flags.zlecenie_ch4b_sekrety_done) ||
          !(
            this.state.flags.cache_opened_stare_wodociagi &&
            this.state.flags.cache_opened_opuszczony_klasztor &&
            this.state.flags.cache_opened_zaulek_szklarzy &&
            this.state.flags.cache_opened_cmentarz_zbiorowy
          ),
        onAction: () => {
          this.state.flags.zlecenie_ch4b_sekrety_done = true;
          if (this.state.character) this.state.character.money += 140;
          const xp = grantXp(this.state, 160, this.data);
          this.ui?.showToast(`Rozliczono zlecenie cechu: +140 gr, +160 XP (Poz. ${xp.newLevel})!`, 'gold');
          this.syncHeroTo25D();
          this.onAutoSave?.();
          this.openSideQuestBoard();
        }
      },
      ...buildOriginBoardNoticeEntries({
        hubId: 'ulfgrod',
        author: 'Pisarz Miejski Ulfgrodu',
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
        id: 'notice_ch4b_zwiad',
        title: '🏛️ Mapa Zaułków Ulfgrodu',
        author: 'Pisarz Miejski',
        reward: '80 gr · 100 XP',
        body: 'Odwiedź 5 dzielnic stolicy: Targ Pod Murem, Zaułek Szklarzy, Dom Ciszy, Port Rzeczny i Koszary.',
        actionLabel: (() => {
          if (this.state.flags.zlecenie_ch4b_zwiad_done) return '✓ Rozliczono';
          const targets = ['targ_pod_murem', 'zaulek_szklarzy', 'dom_ciszy', 'port_rzeczny', 'koszary'];
          const count = targets.filter((t) => this.state.world.knownPlaces.includes(t)).length;
          return count >= targets.length ? 'Odbierz nagrodę (80 gr)' : `Odkryto: ${count}/${targets.length}`;
        })(),
        actionDisabled:
          Boolean(this.state.flags.zlecenie_ch4b_zwiad_done) ||
          !['targ_pod_murem', 'zaulek_szklarzy', 'dom_ciszy', 'port_rzeczny', 'koszary'].every((t) =>
            this.state.world.knownPlaces.includes(t)
          ),
        onAction: () => {
          this.state.flags.zlecenie_ch4b_zwiad_done = true;
          if (this.state.character) this.state.character.money += 80;
          const xp = grantXp(this.state, 100, this.data);
          this.ui?.showToast(`Spis dzielnic rozliczony: +80 gr, +100 XP (Poz. ${xp.newLevel})!`, 'gold');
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

  private restAtInn(): void {
    if (!this.state.character) return;
    this.patrolAlertLevel = 0;
    this.state.vars.ulfgrod_patrol_alert = 0;
    restUntilMorningInHub({
      state: this.state,
      data: this.data,
      rng: this.rng,
      engine: this.engine
    });
    this.syncHeroTo25D();
    this.ui?.showToast('Odpocząłeś w Gospodzie Hjalmara (pełne HP, alarm patroli opadł).', 'success');
    this.refreshUiPanel();
    this.onAutoSave?.();
  }

  public openTravelModal(): void {
    openChapterTravelModal({
      sceneIds: CHAPTER4B_SCENES,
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
    this.engine.addLog(`⚔️ ${sc.title ?? 'Starcie w zaułkach Ulfgrodu'}!`, 'combat');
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
          title: 'Poległeś w Ulfgrodzie',
          text: 'Cesarscy strażnicy domknęli kordon. Wracasz na początek Prologu.',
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
      if (stage === 'targ_fight') this.state.flags.targ_oczyszczony = true;
      else if (stage === 'zaulek_fight') this.state.flags.zaulek_oczyszczony = true;
      else if (stage === 'port_fight') this.state.flags.port_oczyszczony = true;
      else if (stage === 'koszary_fight') this.state.flags.koszary_oczyszczone = true;
      else if (stage === 'cmentarz_fight') {
        this.state.flags.cmentarz_oczyszczony = true;
        this.ui?.showToast('Hieny cmentarne przepędzone! Odbierz nagrodę na tablicy w Ulfgrodzie.', 'gold');
      } else if (stage === 'wodociagi_fight') this.state.flags.wodociagi_oczyszczone = true;
      else if (stage === 'klasztor_fight') this.state.flags.klasztor_oczyszczony = true;
      else if (stage === 'piwnice_fight') {
        this.state.flags.piwnice_szklarzy_oczyszczone = true;
        this.ui?.showToast('Piwnice oczyszczone! Otwórz kufer mistrza po element setu.', 'gold');
      } else if (stage === 'komora_sluz_fight') {
        this.state.flags.komora_sluz_oczyszczona = true;
        this.ui?.showToast('Komora oczyszczona! Otwórz skarbiec po element setu.', 'gold');
      }
    }

    this.syncHeroTo25D();
    this.refreshUiPanel();
    this.onAutoSave?.();
  }

  public refreshUiPanel(): void {
    if (!this.ui) return;
    const loc = this.state.world.location;
    if (!CHAPTER4B_SCENES.has(loc)) {
      this.ui.setHubPanel(null);
      return;
    }

    const ch = this.state.character;
    const hpMax = ch ? getStats(this.state, this.data).derived.hpMax : 0;
    const c = clockOf(this.state.time.minutes);
    const tod = timeOfDay(this.state.time.minutes, this.data.rules);
    const clockText = `Dzień ${c.day}, ${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')} (${tod})`;
    const alertTag = this.patrolAlertLevel > 0 ? ` · 🚨 Alarm ${this.patrolAlertLevel}/3` : '';

    const activeQuests = this.data.quests
      .filter((q) => this.state.quests[q.id] === 'active')
      .map((q) => q.name)
      .slice(0, 3);

    this.ui.setHubPanel({
      title: CHAPTER4B_SCENE_TITLES[loc] ?? 'Ulfgród (Akt IVb)',
      statusLine: ch
        ? `${ch.name} · Poz. ${ch.level} · HP ${ch.hp}/${hpMax} · ${ch.money} gr · ${clockText}${alertTag}`
        : clockText,
      questsLine:
        activeQuests.length > 0
          ? `Aktywne zadania: ${activeQuests.join(', ')}`
          : 'Zbadaj dzielnice Ulfgrodu, porozmawiaj z Cesarzem w Pałacu i zejdź do Lochu pod Pałacem (Akt IVc).',
      actions: [
        {
          id: 'ch4b_travel',
          label: '🗺️ Mapa Świata [M]',
          onClick: () => this.openTravelModal()
        },
        ...(loc === 'ulfgrod'
          ? [
              {
                id: 'ch4b_board',
                label: '📋 Zlecenia miejskie',
                onClick: () => this.openSideQuestBoard()
              }
            ]
          : []),
        ...(loc === 'palac'
          ? [
              {
                id: 'ch4b_enter_loch',
                label: '⛓️ Zejdź do Lochu (Akt IVc)',
                onClick: () => this.requestEnterLoch()
              }
            ]
          : [])
      ]
    });
  }
}
