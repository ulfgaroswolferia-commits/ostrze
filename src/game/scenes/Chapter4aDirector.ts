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

export type Chapter4aCombatStage =
  | 'none'
  | 'przeprawa_fight'
  | 'pole_bitwy_fight'
  | 'ruiny_fortu_fight'
  | 'oboz_cesarski_fight'
  | 'oboz_jarnowian_boss'
  | 'wzgorze_wisielcow_fight'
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
    this.engine.registerCustomScene(createSpalonaWiesScene());
    this.engine.registerCustomScene(createRuinyFortuScene({ cleared: Boolean(this.state.flags.ruiny_fortu_oczyszczone) }));
    this.engine.registerCustomScene(createObozCesarskiPrzedniScene({ cleared: Boolean(this.state.flags.oboz_cesarski_oczyszczony) }));
    this.engine.registerCustomScene(createObozJarnowianPrzedniScene({ bossDefeated: Boolean(this.state.flags.akt4a_koniec) }));
    this.engine.registerCustomScene(createWzgorzeWisielcowScene({ cleared: Boolean(this.state.flags.wzgorze_wisielcow_oczyszczone) }));
    this.engine.registerCustomScene(createJarDezerterowScene());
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
    const existing = this.state.inventory.items.find((i) => i.id === itemId);
    if (existing) existing.qty += qty;
    else this.state.inventory.items.push({ id: itemId, qty });
  }

  public enterDefaultScene(): void {
    this.enterObozWronia(true);
  }

  public enterObozWronia(showIntro = true): void {
    this.bindHooks();
    this.state.world.location = 'oboz_wronia';
    markOstrzeLocationVisited(this.state, 'oboz_wronia');
    this.engine.registerCustomScene(createObozWroniaScene());
    this.engine.loadCustomScene('oboz_wronia');
    ostrzeAudio.setAmbience('dawn');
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
    }
  }

  public enterLocation(locId: string, skipTimeAdvance = false): void {
    this.bindHooks();
    this.powderSmokeActive = false;
    const target = CHAPTER4A_SCENES.has(locId) ? locId : 'oboz_wronia';
    const meta = getOstrzeLocationMeta(target);
    if (!skipTimeAdvance && meta && target !== this.state.world.location) {
      advanceMinutes(this.state, meta.travelMinutes, this.data);
    }
    this.state.world.location = target;
    markOstrzeLocationVisited(this.state, target);

    if (target === 'oboz_wronia') this.engine.registerCustomScene(createObozWroniaScene());
    else if (target === 'przeprawa_szarej') this.engine.registerCustomScene(createPrzeprawaSzarejScene({ cleared: Boolean(this.state.flags.przeprawa_oczyszczona) }));
    else if (target === 'pole_bitwy') this.engine.registerCustomScene(createPoleBitwyScene({ cleared: Boolean(this.state.flags.pole_bitwy_oczyszczone) }));
    else if (target === 'spalona_wies') this.engine.registerCustomScene(createSpalonaWiesScene());
    else if (target === 'ruiny_fortu') this.engine.registerCustomScene(createRuinyFortuScene({ cleared: Boolean(this.state.flags.ruiny_fortu_oczyszczone) }));
    else if (target === 'oboz_cesarski_przedni') this.engine.registerCustomScene(createObozCesarskiPrzedniScene({ cleared: Boolean(this.state.flags.oboz_cesarski_oczyszczony) }));
    else if (target === 'oboz_jarnowian_przedni') this.engine.registerCustomScene(createObozJarnowianPrzedniScene({ bossDefeated: Boolean(this.state.flags.akt4a_koniec) }));
    else if (target === 'wzgorze_wisielcow') this.engine.registerCustomScene(createWzgorzeWisielcowScene({ cleared: Boolean(this.state.flags.wzgorze_wisielcow_oczyszczone) }));
    else if (target === 'jar_dezerterow') this.engine.registerCustomScene(createJarDezerterowScene());
    else if (target === 'okopy_saperow') this.engine.registerCustomScene(createOkopySaperowScene({ cleared: Boolean(this.state.flags.okopy_saperow_oczyszczone) }));
    else if (target === 'kurhan_chorazego') this.engine.registerCustomScene(createKurhanChorazegoScene({ cleared: Boolean(this.state.flags.kurhan_chorazego_oczyszczony) }));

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
    this.chapter4aCompleted = false;
    this.powderSmokeActive = false;
  }

  public restoreFromSave(sceneId: string): void {
    this.chapter4aCompleted = Boolean(this.state.flags.akt4a_koniec);
    this.enterLocation(CHAPTER4A_SCENES.has(sceneId) ? sceneId : 'oboz_wronia', true);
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
    if (loc === 'przeprawa_szarej') this.activeCombatStage = 'przeprawa_fight';
    else if (loc === 'pole_bitwy') this.activeCombatStage = 'pole_bitwy_fight';
    else if (loc === 'ruiny_fortu') this.activeCombatStage = 'ruiny_fortu_fight';
    else if (loc === 'oboz_cesarski_przedni') this.activeCombatStage = 'oboz_cesarski_fight';
    else if (loc === 'oboz_jarnowian_przedni') this.activeCombatStage = 'oboz_jarnowian_boss';
    else if (loc === 'wzgorze_wisielcow') this.activeCombatStage = 'wzgorze_wisielcow_fight';
    else if (loc === 'okopy_saperow') this.activeCombatStage = 'okopy_saperow_fight';
    else if (loc === 'kurhan_chorazego') this.activeCombatStage = 'kurhan_chorazego_fight';

    this.ui?.setHubPanel(null);
    this.engine.startCombatWithEnemy(enemyId);
  }

  public triggerPowderSmokeCover(): void {
    this.powderSmokeActive = true;
    this.engine.addLog(
      '💨 Zasłona z dymu prochowego! Kłęby dymu utrudniają wrogim strzelcom celowanie na polu bitwy.',
      'important'
    );
    this.ui?.showToast('💨 Dym prochowy — zasłona przed ogniem rusznic!', 'info');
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

    if (propId === 'wr_kantyna' || propId === 'wr_ognisko' || propId === 'wr_szpital') {
      this.restAtCamp();
      return true;
    }

    if (propId.includes('_oil')) {
      this.triggerPowderSmokeCover();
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
      this.addItem('bandaz', 1);
      grantXp(this.state, 40, this.data);
      this.ui?.showToast('Przeszukano zapasy frontowe (+35 gr, Bandaż, +40 XP)', 'success');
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
      }
    ]);
  }

  private restAtCamp(): void {
    const ch = this.state.character;
    if (!ch) return;
    const stats = getStats(this.state, this.data);
    ch.hp = stats.derived.hpMax;
    waitUntilHour(this.state, 6, this.data);
    this.syncHeroTo25D();
    this.ui?.showToast('Odpocząłeś w Obozie na Wroniej Górze (pełne HP).', 'success');
    this.refreshUiPanel();
    this.onAutoSave?.();
  }

  public openTravelModal(): void {
    if (!this.ui) return;
    const currentLoc = this.engine.activeCustomSceneId ?? this.state.world.location;
    const preRolledEncounters = new Map<string, OriginTravelEventDef | null>();
    const destinations = [...CHAPTER4A_SCENES]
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
      if (stage === 'przeprawa_fight') this.state.flags.przeprawa_oczyszczona = true;
      else if (stage === 'pole_bitwy_fight') this.state.flags.pole_bitwy_oczyszczone = true;
      else if (stage === 'ruiny_fortu_fight') this.state.flags.ruiny_fortu_oczyszczone = true;
      else if (stage === 'oboz_cesarski_fight') this.state.flags.oboz_cesarski_oczyszczony = true;
      else if (stage === 'wzgorze_wisielcow_fight') this.state.flags.wzgorze_wisielcow_oczyszczone = true;
      else if (stage === 'okopy_saperow_fight') {
        this.state.flags.okopy_saperow_oczyszczone = true;
        this.ui?.showToast('Okopy oczyszczone! Otwórz skrzynię saperską po element setu.', 'gold');
      } else if (stage === 'kurhan_chorazego_fight') {
        this.state.flags.kurhan_chorazego_oczyszczony = true;
        this.ui?.showToast('Kurhan oczyszczony! Otwórz relikwiarz po element setu.', 'gold');
      } else if (stage === 'oboz_jarnowian_boss') {
        this.chapter4aCompleted = true;
        this.state.flags.akt4a_koniec = true;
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
    const ponr = getChapterDescriptor('chapter4a').pointOfNoReturn;
    if (!this.ui || !ponr || !this.onChapter4aCompleted) {
      this.onChapter4aCompleted?.();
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
        this.onAutoSave?.();
        this.onChapter4aCompleted?.();
      },
      onCancel: () => this.refreshUiPanel()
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
          : [])
      ]
    });
  }
}
