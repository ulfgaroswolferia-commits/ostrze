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
  getOstrzeLocationMeta,
  markOstrzeLocationVisited,
  rollOriginTravelEncounter
} from '../rules/travel';
import type { OstrzeModalUi } from '../ui/OstrzeModalUi';
import { getChapterDescriptor, type IChapterDirector } from './chapterRegistry';
import {
  launchRoadEncounterCombatArena,
  runRoadTravelEncounter,
  type RoadEncounterCombatLaunch
} from './roadEncounterRunner';

export type Chapter5CombatStage =
  | 'none'
  | 'cmentarz_lodzi_fight'
  | 'dom_czarnego_szkla_boss'
  | 'wraki_floty_fight'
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

export class Chapter5Director implements IChapterDirector {
  public readonly engine: OstrzeEngineState;
  public readonly data: OriginGameData;
  public readonly state: OstrzeGameState;
  public readonly rng: SeededRng;
  private ui: OstrzeModalUi | null;
  private readonly onUiRefresh?: () => void;

  public activeCombatStage: Chapter5CombatStage = 'none';
  public chapter5Completed = false;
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
    this.engine.registerCustomScene(createStoczniaScene());
    this.engine.registerCustomScene(createKuznieScene());
    this.engine.registerCustomScene(createCmentarzLodziScene({ cleared: Boolean(this.state.flags.cmentarz_lodzi_oczyszczony) }));
    this.engine.registerCustomScene(createObozHetmanaScene());
    this.engine.registerCustomScene(createDomCzarnegoSzklaScene({ bossDefeated: Boolean(this.state.flags.straznik_szkla_pokonany) }));
    this.engine.registerCustomScene(createWrakiFlotyScene({ cleared: Boolean(this.state.flags.wraki_floty_oczyszczone) }));
    this.engine.registerCustomScene(createLysaSkalaScene());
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
    const existing = this.state.inventory.items.find((i) => i.id === itemId);
    if (existing) existing.qty += qty;
    else this.state.inventory.items.push({ id: itemId, qty });
  }

  public enterDefaultScene(): void {
    this.enterPrzystanJarnowo(true);
  }

  public enterPrzystanJarnowo(showIntro = true): void {
    this.bindHooks();
    this.state.world.location = 'przystan_jarnowo';
    markOstrzeLocationVisited(this.state, 'przystan_jarnowo');
    this.engine.registerCustomScene(createPrzystanJarnowoScene());
    this.engine.loadCustomScene('przystan_jarnowo');
    ostrzeAudio.setAmbience('town');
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
    }
  }

  public enterLocation(locId: string, skipTimeAdvance = false): void {
    this.bindHooks();
    const target = CHAPTER5_SCENES.has(locId) ? locId : 'przystan_jarnowo';
    const meta = getOstrzeLocationMeta(target);
    if (!skipTimeAdvance && meta && target !== this.state.world.location) {
      advanceMinutes(this.state, meta.travelMinutes, this.data);
    }
    this.state.world.location = target;
    markOstrzeLocationVisited(this.state, target);

    if (target === 'przystan_jarnowo') this.engine.registerCustomScene(createPrzystanJarnowoScene());
    else if (target === 'stocznia') this.engine.registerCustomScene(createStoczniaScene());
    else if (target === 'kuznie') this.engine.registerCustomScene(createKuznieScene());
    else if (target === 'cmentarz_lodzi') this.engine.registerCustomScene(createCmentarzLodziScene({ cleared: Boolean(this.state.flags.cmentarz_lodzi_oczyszczony) }));
    else if (target === 'oboz_hetmana') this.engine.registerCustomScene(createObozHetmanaScene());
    else if (target === 'dom_czarnego_szkla') this.engine.registerCustomScene(createDomCzarnegoSzklaScene({ bossDefeated: Boolean(this.state.flags.straznik_szkla_pokonany) }));
    else if (target === 'wraki_floty') this.engine.registerCustomScene(createWrakiFlotyScene({ cleared: Boolean(this.state.flags.wraki_floty_oczyszczone) }));
    else if (target === 'lysa_skala') this.engine.registerCustomScene(createLysaSkalaScene());
    else if (target === 'jaskinia_szypra') this.engine.registerCustomScene(createJaskiniaSzypraScene({ cleared: Boolean(this.state.flags.jaskinia_szypra_oczyszczona) }));
    else if (target === 'rafy_wrakow') this.engine.registerCustomScene(createRafyWrakowScene({ cleared: Boolean(this.state.flags.rafy_wrakow_oczyszczone) }));

    this.engine.loadCustomScene(target);
    ostrzeAudio.setAmbience(meta?.ambience ?? 'dawn');
    this.syncHeroTo25D();
    this.refreshUiPanel();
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
    this.ui?.showToast(`Zapisano decyzję o arsenale prochu (${choice}).`, 'gold');
    this.onAutoSave?.();
  }

  public decideIslandForges(choice: 'sabotaz' | 'spokoj'): void {
    this.state.flags.epilog_kuznia_b = choice === 'sabotaz';
    this.state.flags.epilog_kuznia_s = choice === 'spokoj';
    this.ui?.showToast(`Zapisano decyzję o kuźniach wyspiarzy (${choice}).`, 'gold');
    this.onAutoSave?.();
  }

  public requestEnterWir(): void {
    const ponr = getChapterDescriptor('chapter5').pointOfNoReturn;
    if (!this.ui || !ponr || !this.onChapter5Completed) {
      this.chapter5Completed = true;
      this.state.flags.akt5_koniec = true;
      this.onChapter5Completed?.();
      return;
    }
    const activeQuestTitles = Object.entries(this.state.quests)
      .filter(([, status]) => status === 'active')
      .map(([questId]) => this.data.quests.find((q) => q.id === questId)?.name ?? questId);

    this.ui.showPointOfNoReturn({
      title: ponr.title,
      destinationLabel: ponr.destinationLabel,
      warningText: ponr.warningText,
      confirmLabel: ponr.confirmLabel,
      activeQuestTitles,
      onConfirm: () => {
        this.chapter5Completed = true;
        this.state.flags.akt5_koniec = true;
        this.onAutoSave?.();
        this.onChapter5Completed?.();
      },
      onCancel: () => this.refreshUiPanel()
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
      const session = startOstrzeDialogue(actor.dialogueId, this.state, this.data);
      this.ui.showDialogue(session, {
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
    if (loc === 'cmentarz_lodzi') this.activeCombatStage = 'cmentarz_lodzi_fight';
    else if (loc === 'dom_czarnego_szkla') this.activeCombatStage = 'dom_czarnego_szkla_boss';
    else if (loc === 'wraki_floty') this.activeCombatStage = 'wraki_floty_fight';
    else if (loc === 'jaskinia_szypra') this.activeCombatStage = 'jaskinia_szypra_fight';
    else if (loc === 'rafy_wrakow') this.activeCombatStage = 'rafy_wrakow_fight';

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

    if (propId === 'jar_kapitanat' || propId === 'jar_ognisko') {
      this.restAtHarbor();
      return true;
    }

    if (propId === 'ls_brama') {
      this.requestEnterWir();
      return true;
    }

    if (propId === 'st_proch') {
      this.decidePowderArsenal('ukryty');
      return true;
    }

    if (propId === 'kuz_kowadlo') {
      this.decideIslandForges('spokoj');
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

    if (propId.endsWith('_chest') || propId.endsWith('_loot')) {
      const flagKey = `ch5_loot_${propId}`;
      if (this.state.flags[flagKey]) {
        this.ui?.showToast('To miejsce zostało już przeszukane.', 'info');
        return true;
      }
      this.state.flags[flagKey] = true;
      if (this.state.character) this.state.character.money += 45;
      this.addItem('bandaz', 1);
      grantXp(this.state, 50, this.data);
      this.ui?.showToast('Przeszukano skrzynię wyspiarską (+45 gr, Bandaż, +50 XP)', 'success');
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
      }
    ]);
  }

  private restAtHarbor(): void {
    const ch = this.state.character;
    if (!ch) return;
    const stats = getStats(this.state, this.data);
    ch.hp = stats.derived.hpMax;
    waitUntilHour(this.state, 6, this.data);
    this.syncHeroTo25D();
    this.ui?.showToast('Odpocząłeś w Przystani Jarnowo (pełne HP).', 'success');
    this.refreshUiPanel();
    this.onAutoSave?.();
  }

  public openTravelModal(): void {
    if (!this.ui) return;
    const currentLoc = this.engine.activeCustomSceneId ?? this.state.world.location;
    const preRolledEncounters = new Map<string, OriginTravelEventDef | null>();
    const destinations = [...CHAPTER5_SCENES]
      .map((id) => getOstrzeLocationMeta(id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m))
      .map((m) => ({
        id: m.id,
        name: m.name,
        subtitle: m.subtitle,
        travelMinutes: m.travelMinutes,
        isCurrent: currentLoc === m.id
      }));

    this.ui.showTravelModal(
      destinations,
      (destId) => {
        const preRolled = preRolledEncounters.get(destId) ?? null;
        if (preRolled) {
          runRoadTravelEncounter(preRolled, destId, {
            engine: this.engine,
            state: this.state,
            data: this.data,
            ui: this.ui ?? undefined,
            onSyncHero: () => this.syncHeroTo25D(),
            onArrive: (targetId) => this.enterLocation(targetId),
            onStartCombat: (launch) => this.startTravelCombatEncounter(launch)
          });
          return;
        }
        this.enterLocation(destId);
      },
      undefined,
      {
        currentLocationId: currentLoc,
        onPreviewTravelEncounter: (destId) => {
          const fromMeta = getOstrzeLocationMeta(currentLoc);
          const destMeta = getOstrzeLocationMeta(destId);
          if (!destMeta || ((fromMeta?.danger ?? 1) <= 1 && destMeta.danger <= 1)) {
            preRolledEncounters.set(destId, null);
            return null;
          }
          if (!preRolledEncounters.has(destId)) {
            const rolled = rollOriginTravelEncounter(
              this.state,
              this.data,
              this.rng,
              currentLoc,
              destId
            );
            preRolledEncounters.set(destId, rolled);
          }
          const ev = preRolledEncounters.get(destId);
          return ev ? describeTravelEncounterPreview(ev) : null;
        }
      }
    );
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
    for (let i = this.engine.npcs.length - 1; i >= 0; i--) {
      if (this.engine.npcs[i].combat?.isHostile) {
        this.engine.npcs.splice(i, 1);
      }
    }

    if (stage === 'travel_encounter') {
      const pending = this.pendingTravel;
      this.pendingTravel = null;
      if (outcome === 'victory') {
        this.state.flags.walka_wygrana = true;
        if (pending?.onContinueSteps) {
          this.syncHeroTo25D();
          pending.onContinueSteps();
          return;
        }
      }
      if (pending?.destId) {
        this.enterLocation(pending.destId, true);
        return;
      }
    }

    if (outcome === 'victory') {
      if (stage === 'cmentarz_lodzi_fight') this.state.flags.cmentarz_lodzi_oczyszczony = true;
      else if (stage === 'wraki_floty_fight') this.state.flags.wraki_floty_oczyszczone = true;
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

    this.ui.setHubPanel({
      title: CHAPTER5_SCENE_TITLES[loc] ?? 'Jarnowo (Akt V)',
      statusLine: ch
        ? `${ch.name} · Poz. ${ch.level} · HP ${ch.hp}/${hpMax} · ${ch.money} gr · ${clockText}`
        : clockText,
      questsLine:
        'Rozstrzygnij sprawy wyspy w Stoczni, Kuźniach i Obozie Hetmana, pokonaj Strażnika Czarnego Szkła i wejdź na Łysą Skałę.',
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
              }
            ]
          : []),
        ...(loc === 'lysa_skala'
          ? [
              {
                id: 'ch5_enter_wir',
                label: '🌀 Wejdź w Wir (Akt VI — Finał)',
                onClick: () => this.requestEnterWir()
              }
            ]
          : [])
      ]
    });
  }
}
