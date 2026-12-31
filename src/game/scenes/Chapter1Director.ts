import { generateRandomCharacterRecipe } from '@ulf/assets/characterBakery';
import { createDefaultProficiencies } from '@ulf/rpg/combatSystem';
import type { ActorEntity } from '@ulf/rpg/gameLoop';
import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import { findOriginEnemy, ORIGIN_DATA } from '../data/originData';
import type { OriginGameData, OriginTravelEventDef, OriginTravelSceneDef, OstrzeGameState } from '../data/originTypes';
import {
  createKamiennaPrzeleczScene,
  createLesniczowkaScene,
  createOstojaZbojcowScene,
  createRuinyStraznicyScene,
  createStaryMlynScene,
  createTraktKupieckiScene,
  createTwierdzaGranicznaScene,
  createWilczaNoraScene,
  createWilczyBrodScene,
  createWilczyLasScene
} from '../maps/chapter1Maps';
import { createTraktZasadzkaScene } from '../maps/prologueMaps';
import { grantXp } from '../rules/character';
import { evaluateCondition } from '../rules/conditions';
import type { SeededRng } from '../rules/dice';
import { startOstrzeDialogue } from '../rules/dialogueEngine';
import { getStats } from '../rules/stats';
import { advanceMinutes, clockOf, timeOfDay, waitUntilHour } from '../rules/time';
import {
  describeTravelEncounterPreview,
  getEffectiveTravelMinutes,
  getOstrzeLocationMeta,
  getVisitedOstrzeLocations,
  markOstrzeLocationVisited,
  rollOriginTravelEncounter
} from '../rules/travel';
import type { OstrzeModalUi } from '../ui/OstrzeModalUi';
import { requestChapterPointOfNoReturn, restUntilMorningInHub, tryTriggerHubVisitor } from './chapterDirectorHelpers';
import { getSearchLevelBadge } from '../rules/searchLevel';
import {
  launchRoadEncounterCombatArena,
  runRoadTravelEncounter,
  type RoadEncounterCombatLaunch
} from './roadEncounterRunner';

export type Chapter1CombatStage =
  | 'none'
  | 'wilcza_nora'
  | 'eskorta_ostromira'
  | 'wilczy_las_hunt'
  | 'trakt_kupiecki_hunt'
  | 'lesniczowka_hunt'
  | 'ruiny_straznicy_hunt'
  | 'ostoja_zbojcow_hunt'
  | 'twierdza_graniczna_hunt'
  | 'travel_encounter';

const CHAPTER1_QUEST_IDS = new Set([
  'wilcza_nora',
  'eskorta_ostromira',
  'lek_dla_wrzoska',
  'zboze_dla_mlyna',
  'dlug_kupca',
  'list_do_lesniczego',
  'kto_pyta_o_ocalalych',
  'swiatlo_w_mlynie',
  'zaginiony_pasterz_borek',
  'amulet_z_ruin'
]);

const SATELLITE_SCENES = new Set([
  'wilczy_las',
  'stary_mlyn',
  'trakt_kupiecki',
  'lesniczowka',
  'ruiny_straznicy',
  'ostoja_zbojcow',
  'twierdza_graniczna'
]);

export class Chapter1Director {
  public readonly engine: OstrzeEngineState;
  public readonly data: OriginGameData;
  public readonly state: OstrzeGameState;
  public readonly rng: SeededRng;
  private ui: OstrzeModalUi | null;
  private readonly onUiRefresh?: () => void;

  public activeCombatStage: Chapter1CombatStage = 'none';
  public chapter1Completed = false;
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
  public onChapter1Completed?: () => void;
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

    this.registerChapter1Scenes();
  }

  public attachUi(ui: OstrzeModalUi): void {
    this.ui = ui;
  }

  private registerChapter1Scenes(): void {
    this.engine.registerCustomScene(createWilczyBrodScene());
    this.engine.registerCustomScene(createWilczaNoraScene());
    this.engine.registerCustomScene(createKamiennaPrzeleczScene());
    this.engine.registerCustomScene(createWilczyLasScene());
    this.engine.registerCustomScene(createStaryMlynScene());
    this.engine.registerCustomScene(createTraktKupieckiScene());
    this.engine.registerCustomScene(createLesniczowkaScene());
    this.engine.registerCustomScene(createRuinyStraznicyScene());
    this.engine.registerCustomScene(createOstojaZbojcowScene());
    this.engine.registerCustomScene(createTwierdzaGranicznaScene());
  }

  public hasBrzezinaMemoryEchoAvailable(): boolean {
    const hasItem = (id: string): boolean =>
      this.state.inventory.items.some((i) => i.id === id && i.qty > 0);
    const hasRagnoslawa = hasItem('miedziak_ragnoslawy') && !this.state.flags.echo_ragnoslawa_toast;
    const hasWojmir = hasItem('list_wojmira') && !this.state.flags.echo_wojmir_list;
    const hasSkarimir = hasItem('kosc_skarimira') && !this.state.flags.echo_skarimir_kosc;
    const ocalaliStatus = this.state.quests.kto_pyta_o_ocalalych;
    const hasAnyBond =
      (this.state.vars.wiez_skarimir ?? 0) >= 1 ||
      (this.state.vars.wiez_ragnoslawa ?? 0) >= 1 ||
      (this.state.vars.wiez_wojmir ?? 0) >= 1;
    const hasOcalaliEcho =
      (ocalaliStatus === 'active' || ocalaliStatus === 'completed') &&
      !this.state.flags.echo_ocalali_wspomnienie &&
      hasAnyBond;
    return hasRagnoslawa || hasWojmir || hasSkarimir || hasOcalaliEcho;
  }

  public openBrzezinaMemoryEcho(): void {
    this.runDialogue('wilczy_brod_pamiec_brzeziny');
  }

  private addItemStack(itemId: string, qty: number): void {
    const existing = this.state.inventory.items.find((i) => i.id === itemId);
    if (existing) {
      existing.qty += qty;
    } else {
      this.state.inventory.items.push({ id: itemId, qty });
    }
  }

  private hasItem(itemId: string): boolean {
    if (this.state.inventory.items.some((i) => i.id === itemId && i.qty > 0)) return true;
    return Object.values(this.state.inventory.equipped).includes(itemId);
  }

  private revealPlace(placeId: string): void {
    if (!this.state.world.knownPlaces.includes(placeId)) {
      this.state.world.knownPlaces.push(placeId);
    }
  }

  private isPlaceKnown(placeId: string): boolean {
    return this.state.world.knownPlaces.includes(placeId);
  }

  private syncHeroTo25D(): void {
    if (!this.state.character) return;
    this.engine.syncFromOstrzeState(this.state, this.data);
    this.onUiRefresh?.();
  }

  private bindHubHooks(): void {
    this.engine.onNpcInteract = (npcId) => this.handleNpcInteract(npcId);
    this.engine.onPropInteract = (propId) => this.handlePropInteract(propId);
    this.engine.onCombatEnded = (outcome) => this.handleCombatEnded(outcome);
  }

  public activateForDevTeleport(): void {
    this.activeCombatStage = 'none';
    this.pendingTravel = null;
    this.bindHubHooks();
  }

  public handlePropInteract(propId: string): boolean {
    if (propId === 'wb_tablica') {
      this.openNoticeBoard();
      return true;
    }
    if (propId === 'wb_kramik') {
      this.openShop('kramarz_brod');
      return true;
    }
    if (propId === 'wb_kuznia') {
      this.runDialogue('ulepszenia_zbych');
      return true;
    }
    if (propId === 'wb_szkarad_warsztat') {
      this.runDialogue('ulepszenia_szkarad');
      return true;
    }
    if (propId === 'wb_karczma') {
      this.restAtInn();
      return true;
    }
    if (propId === 'wb_ognisko') {
      return false;
    }
    if (propId === 'wb_studnia') {
      this.engine.addLog('💧 Zimna woda ze studni w Wilczym Brodzie orzeźwia po marszu.', 'info');
      return true;
    }
    if (propId === 'wb_drogowskaz' || propId === 'brzezina_drogowskaz') {
      if (propId === 'wb_drogowskaz' && this.state.flags.akt2_koniec && !this.chapter1Completed) {
        this.requestFinishChapter1();
      } else {
        this.openTravelModal();
      }
      return true;
    }

    // Satellite map props
    if (
      propId === 'las_drogowskaz' ||
      propId === 'mlyn_drogowskaz' ||
      propId === 'trakt_k_drogowskaz' ||
      propId === 'lesniczowka_drogowskaz' ||
      propId === 'ruiny_drogowskaz' ||
      propId === 'ostoja_drogowskaz' ||
      propId === 'twierdza_drogowskaz'
    ) {
      this.returnToWilczyBrod();
      return true;
    }
    if (propId === 'ostoja_spizarnia') {
      if (!this.state.flags.ostoja_bylo) {
        this.state.flags.ostoja_bylo = true;
        this.addItemStack('srebrny_kubek', 1);
        this.addItemStack('helm_zelazny', 1);
        if (this.state.character) this.state.character.money += 40;
        const msg =
          '📦 Pod podłogą chaty odkryłeś ukrytą spiżarnię zbójców! Zdobyto: Srebrny kubek, Hełm żelazny oraz +40 gr.';
        this.engine.addLog(msg, 'important');
        this.ui?.showToast('Spiżarnia zbójców: Hełm żelazny, Srebrny kubek, +40 gr', 'gold');
        this.syncHeroTo25D();
        this.refreshHubPanel();
        this.onAutoSave?.();
      } else {
        this.engine.addLog('📦 Spiżarnia świeci pustką. Zostały myszy i zapach starych śledzi.', 'info');
      }
      return true;
    }
    if (propId === 'ostoja_ognisko_herszta') {
      if (this.state.flags.ostoja_oboz_pokonany) {
        this.engine.addLog('🔥 Obóz herszta w Ostoi Zbójców ucichł — zbóje zostali rozbici.', 'info');
      } else {
        this.enterOstojaZbojcow(true);
      }
      return true;
    }
    if (propId === 'twierdza_zbrojownia') {
      if (!this.state.flags.twierdza_bylo) {
        this.state.flags.twierdza_bylo = true;
        this.addItemStack('miecz_straznika', 1);
        this.addItemStack('pas_zolnierski', 1);
        const xp = grantXp(this.state, 40, this.data);
        const msg = `⚔️ W podziemnej zbrojowni znalazłeś dobrze zakonserwowany sprzęt: Miecz strażnika, Pas żołnierski oraz +40 XP (Poz. ${xp.newLevel}).`;
        this.engine.addLog(msg, 'important');
        this.ui?.showToast('Zbrojownia: Miecz strażnika, Pas żołnierski, +40 XP', 'gold');
        this.syncHeroTo25D();
        this.refreshHubPanel();
        this.onAutoSave?.();
      } else {
        this.engine.addLog('⚔️ Zbrojownia pachnie rdzą. Nic więcej tu nie leży.', 'info');
      }
      return true;
    }
    if (propId === 'twierdza_brama_patrol') {
      if (this.state.flags.twierdza_brama_pokonana) {
        this.engine.addLog('🏰 Brama Twierdzy Granicznej jest już bezpieczna.', 'info');
      } else {
        this.enterTwierdzaGraniczna(true);
      }
      return true;
    }
    if (propId === 'las_polana_ziol') {
      this.handleNpcInteract('npc_las_polana');
      return true;
    }
    if (propId === 'las_slady_borka') {
      this.handleNpcInteract('npc_las_slady');
      return true;
    }
    if (propId === 'las_stary_dab') {
      if (this.hasItem('list_gonca') && !this.state.flags.list_gonca_schowany) {
        this.runDialogue('dostawa_list_od_gonca');
        return true;
      }
      this.engine.addLog('🌳 Stary dąb z głęboką dziuplą na wysokości piersi. W środku pusto i sucho.', 'info');
      return true;
    }
    if (propId === 'mlyn_budynek' || propId === 'mlyn_kolo_wodne') {
      this.handleNpcInteract('npc_mlyn_wnetrze');
      return true;
    }
    if (propId === 'trakt_k_woz') {
      this.handleNpcInteract('npc_trakt_ostromir');
      return true;
    }
    if (propId === 'trakt_k_ognisko') {
      this.handleNpcInteract('npc_trakt_zwiadowcy');
      return true;
    }
    if (propId === 'lesniczowka_schowek') {
      this.inspectLesniczowkaStash();
      return true;
    }
    if (propId === 'ruiny_rumowisko') {
      this.handleNpcInteract('npc_borek_ruiny');
      return true;
    }
    if (propId === 'ruiny_mur_znak') {
      this.handleNpcInteract('npc_ruiny_mur');
      return true;
    }
    if (propId === 'ruiny_kruk') {
      this.handleNpcInteract('npc_ruiny_kruk');
      return true;
    }
    return false;
  }

  public openNoticeBoard(): void {
    if (!this.ui) return;
    const noraDone = this.state.quests.wilcza_nora === 'completed';
    const noraActive = this.state.quests.wilcza_nora === 'active';
    const lekDone = this.state.quests.lek_dla_wrzoska === 'completed';
    const lekActive = this.state.quests.lek_dla_wrzoska === 'active';
    const zbozeDone = this.state.quests.zboze_dla_mlyna === 'completed';
    const zbozeActive = this.state.quests.zboze_dla_mlyna === 'active';
    const swiatloDone = this.state.quests.swiatlo_w_mlynie === 'completed';
    const swiatloActive = this.state.quests.swiatlo_w_mlynie === 'active';
    const ocalaliDone = this.state.quests.kto_pyta_o_ocalalych === 'completed';
    const ocalaliActive = this.state.quests.kto_pyta_o_ocalalych === 'active';
    const eskortaDone = this.state.quests.eskorta_ostromira === 'completed';
    const eskortaActive = this.state.quests.eskorta_ostromira === 'active';

    this.ui.showNoticeBoard(
      [
        {
          id: 'nb_nora',
          title: 'Zlecenie: Wataha z Wilczej Nory',
          author: 'Komendant Wszebor — Strażnica Wilczy Bród',
          reward: '25 gr + 40 XP',
          body: 'Wilki zagnieździły się w wąwozie na północ od brodu i napadają na patrole. Kto oczyści norę i przyniesie dowód komendantowi, odbierze żołd.',
          actionLabel: noraDone
            ? '✓ Ukończono'
            : this.state.flags.nora_wykonana
              ? 'Zamelduj Wszeborowi'
              : noraActive
                ? 'Wyrusz do Wilczej Nory'
                : 'Przyjmij zlecenie',
          actionDisabled: noraDone || Boolean(this.state.flags.nora_wykonana),
          onAction: () => {
            if (this.state.flags.nora_wykonana) return;
            this.ui?.closeAll();
            if (!noraActive) {
              this.state.quests.wilcza_nora = 'active';
              this.ui?.showToast('Przyjęto zlecenie: Wilcza Nora', 'gold');
              this.refreshHubPanel();
            } else {
              this.startWilczaNoraQuest();
            }
          }
        },
        {
          id: 'nb_lek',
          title: 'Zlecenie: Lek dla Wrzoska',
          author: 'Karczmarz Wrzosek — Karczma „Pod Wilczym Kłem”',
          reward: '10 gr + 30 XP',
          body: 'Karczmarz Wrzosek cierpi po wczorajszym i płaci za ziela z leśnej polany w Lesie Rubieży.',
          actionLabel: lekDone
            ? '✓ Ukończono'
            : lekActive
              ? 'Idź do Lasu Rubieży'
              : 'Przyjmij zlecenie',
          actionDisabled: lekDone,
          onAction: () => {
            this.ui?.closeAll();
            this.revealPlace('wilczy_las');
            if (!lekActive) {
              this.state.quests.lek_dla_wrzoska = 'active';
              this.ui?.showToast('Przyjęto zlecenie: Lek dla Wrzoska', 'gold');
              this.refreshHubPanel();
            } else {
              this.enterWilczyLas();
            }
          }
        },
        {
          id: 'nb_zboze',
          title: 'Ogłoszenie: Zboże dla młyna',
          author: 'Stary Młyn nad Rzeką',
          reward: '12 gr + 30 XP',
          body: 'Ktoś pozbywa się worka zboża i szuka kogoś, kto zaniesie go młynarzowi Ostapowi nad rzekę i przekaże wiadomość karczmarzowi Wrzoskowi.',
          actionLabel: zbozeDone
            ? '✓ Ukończono'
            : zbozeActive
              ? 'Idź do Starego Młyna'
              : 'Weź worek zboża i przyjmij',
          actionDisabled: zbozeDone,
          onAction: () => {
            this.ui?.closeAll();
            this.revealPlace('stary_mlyn');
            if (!zbozeActive) {
              this.state.quests.zboze_dla_mlyna = 'active';
              if (!this.hasItem('worek_zboza') && !this.state.flags.ostap_zboze) {
                this.addItemStack('worek_zboza', 1);
              }
              this.ui?.showToast('Przyjęto zlecenie: Zboże dla młyna (+Worek zboża)', 'gold');
              this.refreshHubPanel();
            } else {
              this.enterStaryMlyn();
            }
          }
        },
        {
          id: 'nb_swiatlo',
          title: 'Zlecenie: Światło w młynie',
          author: 'Młynarz Ostap & Kowal Zbych',
          reward: '10 gr + 40 XP',
          body: 'Ostap twierdzi, że po zmroku w starym młynie świeci coś zimnego. Zajrzyj tam nocą, znajdź źródło blasku i pokaż znalezisko kowalowi Zbychowi w kuźni.',
          actionLabel: swiatloDone
            ? '✓ Ukończono'
            : swiatloActive
              ? 'Idź do Starego Młyna'
              : 'Przyjmij zlecenie',
          actionDisabled: swiatloDone,
          onAction: () => {
            this.ui?.closeAll();
            this.revealPlace('stary_mlyn');
            if (!swiatloActive) {
              this.state.quests.swiatlo_w_mlynie = 'active';
              this.ui?.showToast('Przyjęto zlecenie: Światło w młynie', 'gold');
              this.refreshHubPanel();
            } else {
              this.enterStaryMlyn();
            }
          }
        },
        {
          id: 'nb_ocalali',
          title: 'Zlecenie: Kto pyta o ocalałych',
          author: 'Strażnica Wilczy Bród',
          reward: '25 gr + 50 XP',
          body: 'Na Trakcie Kupieckim kręcą się zwiadowcy i po zmierzchu przy ognisku zadają niewłaściwe pytania o ocalałych z Brzeziny. Dowiedz się, kogo szukają, i zamelduj komendantowi.',
          actionLabel: ocalaliDone
            ? '✓ Ukończono'
            : ocalaliActive
              ? 'Idź na Trakt Kupiecki'
              : 'Przyjmij zlecenie',
          actionDisabled: ocalaliDone,
          onAction: () => {
            this.ui?.closeAll();
            this.revealPlace('trakt_kupiecki');
            if (!ocalaliActive) {
              this.state.quests.kto_pyta_o_ocalalych = 'active';
              this.ui?.showToast('Przyjęto zlecenie: Kto pyta o ocalałych', 'gold');
              this.refreshHubPanel();
            } else {
              this.enterTraktKupiecki();
            }
          }
        },
        {
          id: 'nb_eskorta',
          title: 'Kontrakt: Eskorta wozu na Kamienną Przełęcz',
          author: 'Kupiec Ostromir — Plac targowy',
          reward: '40 gr + 2 prowiant + 80 XP',
          body: 'Szlak przez Kamienną Przełęcz roi się od maruderów. Potrzebny zbrojny towarzysz do ochrony ładunku.',
          actionLabel: eskortaDone
            ? '✓ Ukończono'
            : eskortaActive
              ? 'Eskortuj wóz na Przełęcz'
              : 'Porozmawiaj z Ostromirem',
          actionDisabled: eskortaDone,
          onAction: () => {
            this.ui?.closeAll();
            if (eskortaActive) {
              this.startOstromirEscort();
            } else {
              this.handleNpcInteract('npc_ostromir');
            }
          }
        }
      ],
      () => this.refreshHubPanel()
    );
  }

  /**
   * Transitions from the end of Prologue into Rozdział I: Strażnica Wilczy Bród.
   */
  public enterWilczyBrod(opts?: { skipIntro?: boolean }): void {
    this.bindHubHooks();
    this.chapter1Completed = false;
    this.engine.clearAllNpcMarkers();
    this.state.world.location = 'wilczy_brod';
    this.revealPlace('wilczy_brod');
    markOstrzeLocationVisited(this.state, 'wilczy_brod');
    if (!this.state.quests.watek_wilczy_brod || this.state.quests.watek_wilczy_brod === 'none') {
      this.state.quests.watek_wilczy_brod = 'active';
    }

    this.engine.loadCustomScene('wilczy_brod');
    ostrzeAudio.setAmbience('town');
    this.syncHeroTo25D();
    this.engine.addLog(
      '🏰 Strażnica Wilczy Bród — palisada, wieża i błoto po kostki. Czas rozejrzeć się za pracą i tropem.',
      'important'
    );

    const showHub = (): void => {
      this.engine.addLog(
        '🏰 Dotarłeś do Strażnicy Wilczy Bród (Rozdział I). Kliknij na postacie w świecie 2.5D lub użyj panelu strażnicy.',
        'important'
      );
      this.refreshHubPanel();
      if (!opts?.skipIntro) {
        this.onAutoSave?.();
      }
    };

    if (opts?.skipIntro || !this.ui) {
      showHub();
      if (opts?.skipIntro && this.ui) {
        tryTriggerHubVisitor({
          locationId: 'wilczy_brod',
          state: this.state,
          data: this.data,
          rng: this.rng,
          ui: this.ui,
          engine: this.engine,
          onAfterVisitor: () => {
            this.syncHeroTo25D();
            this.refreshHubPanel();
            this.onAutoSave?.();
          }
        });
      }
      return;
    }

    const intro = this.data.story.scenes.find((s) => s.id === 'demo_kurier');
    advanceMinutes(this.state, 480, this.data);
    this.ui.showNarrative({
      title: typeof intro?.title === 'string' ? intro.title : 'Wilczy Bród',
      subtitle: 'Rozdział I — Strażnica na Pogórzu',
      artId: typeof (intro as { art?: unknown } | undefined)?.art === 'string'
        ? (intro as { art: string }).art
        : 'mapa_brod',
      text: typeof intro?.text === 'string' ? intro.text : '',
      buttonLabel: 'Wejdź do strażnicy',
      onContinue: showHub
    });
  }

  public returnToWilczyBrod(travelMinutes = 45): void {
    advanceMinutes(this.state, travelMinutes, this.data);
    this.state.world.location = 'wilczy_brod';
    this.engine.loadCustomScene('wilczy_brod');
    ostrzeAudio.setAmbience('town');
    this.syncHeroTo25D();
    this.engine.addLog(
      '🏰 Strażnica Wilczy Bród — palisada, wieża i błoto po kostki. Czas rozejrzeć się za pracą i tropem.',
      'important'
    );
    this.refreshHubPanel();
    this.onAutoSave?.();
  }

  public enterWilczyLas(withHunt = false, skipTimeAdvance = false): void {
    this.bindHubHooks();
    this.revealPlace('wilczy_las');
    markOstrzeLocationVisited(this.state, 'wilczy_las');
    if (!withHunt && !skipTimeAdvance && this.state.world.location !== 'wilczy_las') {
      advanceMinutes(this.state, 90, this.data);
    }
    this.state.world.location = 'wilczy_las';
    this.engine.registerCustomScene(createWilczyLasScene({ withHunt }));
    this.engine.loadCustomScene('wilczy_las');
    ostrzeAudio.setAmbience('forest');
    this.syncHeroTo25D();
    this.refreshHubPanel();
    if (withHunt) {
      this.activeCombatStage = 'wilczy_las_hunt';
      this.engine.addLog('🐗 Legowisko w gęstwinie Lasu Rubieży — dzik i dwa wilki ruszają do ataku!', 'combat');
      this.engine.startCombatWithEnemy('enemy_las_dzik');
      this.onUiRefresh?.();
    } else {
      this.engine.addLog('🌲 Dotarłeś do Lasu Rubieży. Zbadaj Polanę Ziół (❗) lub Ślady za Polaną (❗).', 'important');
    }
  }

  public enterStaryMlyn(skipTimeAdvance = false): void {
    this.bindHubHooks();
    this.revealPlace('stary_mlyn');
    markOstrzeLocationVisited(this.state, 'stary_mlyn');
    if (!skipTimeAdvance && this.state.world.location !== 'stary_mlyn') {
      advanceMinutes(this.state, 35, this.data);
    }
    const isNight = timeOfDay(this.state.time.minutes, this.data.rules) === 'noc';
    this.state.world.location = 'stary_mlyn';
    this.engine.registerCustomScene(createStaryMlynScene({ isNight }));
    this.engine.loadCustomScene('stary_mlyn');
    ostrzeAudio.setAmbience(isNight ? 'creepy_forest' : 'dawn');
    this.syncHeroTo25D();
    this.refreshHubPanel();
    this.engine.addLog(
      isNight
        ? '🌙 Stary Młyn nocą — wewnątrz pod kołem zębatym coś pulsuje zimnym blaskiem!'
        : '⚙️ Dotarłeś pod Stary Młyn nad rzeką. Porozmawiaj z młynarzem Ostapem (❗) lub zbadaj wnętrze młyna.',
      'important'
    );
  }

  public enterTraktKupiecki(withHunt = false, skipTimeAdvance = false): void {
    this.bindHubHooks();
    this.revealPlace('trakt_kupiecki');
    markOstrzeLocationVisited(this.state, 'trakt_kupiecki');
    if (!withHunt && !skipTimeAdvance && this.state.world.location !== 'trakt_kupiecki') {
      advanceMinutes(this.state, 180, this.data);
    }
    this.state.world.location = 'trakt_kupiecki';
    this.engine.registerCustomScene(createTraktKupieckiScene({ withHunt }));
    this.engine.loadCustomScene('trakt_kupiecki');
    ostrzeAudio.setAmbience('forest');
    this.syncHeroTo25D();
    this.refreshHubPanel();
    if (withHunt) {
      this.activeCombatStage = 'trakt_kupiecki_hunt';
      this.engine.addLog('⚔️ Rozbójnicy w krzakach przy Trakcie Kupieckim!', 'combat');
      this.engine.startCombatWithEnemy('enemy_trakt_rabus_1');
      this.onUiRefresh?.();
    } else {
      this.engine.addLog('🛞 Trakt Kupiecki — podejdź do wozu Ostromira (❗) lub ogniska zwiadowców (❗).', 'important');
    }
  }

  public enterLesniczowka(withHunt = false, skipTimeAdvance = false): void {
    this.bindHubHooks();
    this.revealPlace('lesniczowka');
    markOstrzeLocationVisited(this.state, 'lesniczowka');
    if (!withHunt && !skipTimeAdvance && this.state.world.location !== 'lesniczowka') {
      advanceMinutes(this.state, 240, this.data);
    }
    this.state.world.location = 'lesniczowka';
    this.engine.registerCustomScene(createLesniczowkaScene({ withHunt }));
    this.engine.loadCustomScene('lesniczowka');
    ostrzeAudio.setAmbience('forest');
    this.syncHeroTo25D();
    this.refreshHubPanel();
    if (withHunt) {
      this.activeCombatStage = 'lesniczowka_hunt';
      this.engine.addLog('🏹 Kłusownicy przy sidłach w zagajniku za Leśniczówką!', 'combat');
      this.engine.startCombatWithEnemy('enemy_klusownik_1');
      this.onUiRefresh?.();
    } else {
      this.engine.addLog('🏡 Dotarłeś do Leśniczówki. Porozmawiaj z Leśniczym (❗) lub sprawdź skrytkę pod dębem.', 'important');
    }
  }

  public enterRuinyStraznicy(withHunt = false, skipTimeAdvance = false): void {
    this.bindHubHooks();
    this.revealPlace('ruiny_straznicy');
    markOstrzeLocationVisited(this.state, 'ruiny_straznicy');
    if (!withHunt && !skipTimeAdvance && this.state.world.location !== 'ruiny_straznicy') {
      advanceMinutes(this.state, 180, this.data);
    }
    this.state.world.location = 'ruiny_straznicy';
    this.engine.registerCustomScene(createRuinyStraznicyScene({ withHunt }));
    this.engine.loadCustomScene('ruiny_straznicy');
    ostrzeAudio.setAmbience('creepy_forest');
    this.syncHeroTo25D();
    this.refreshHubPanel();
    if (withHunt) {
      this.activeCombatStage = 'ruiny_straznicy_hunt';
      this.engine.addLog('⚔️ Obóz zbójców pod osypanym murem w Ruinach Strażnicy!', 'combat');
      this.engine.startCombatWithEnemy('enemy_ruiny_rabus_1');
      this.onUiRefresh?.();
    } else {
      this.engine.addLog('🏚️ Ruiny Strażnicy na wzgórzu — przeszukaj rumowisko (❗ Pasterz Borek) lub mur ze znakiem (❗).', 'important');
    }
  }

  public enterOstojaZbojcow(withHunt = false, skipTimeAdvance = false): void {
    this.bindHubHooks();
    this.revealPlace('ostoja_zbojcow');
    markOstrzeLocationVisited(this.state, 'ostoja_zbojcow');
    if (!withHunt && !skipTimeAdvance && this.state.world.location !== 'ostoja_zbojcow') {
      advanceMinutes(this.state, 150, this.data);
    }
    this.state.world.location = 'ostoja_zbojcow';
    this.engine.registerCustomScene(createOstojaZbojcowScene({ withHunt }));
    this.engine.loadCustomScene('ostoja_zbojcow');
    ostrzeAudio.setAmbience('forest');
    this.syncHeroTo25D();
    this.refreshHubPanel();
    if (withHunt) {
      this.activeCombatStage = 'ostoja_zbojcow_hunt';
      this.engine.addLog('⚔️ Herszt Zbójców podrywa się znad beczki z toporem w dłoni!', 'combat');
      this.engine.startCombatWithEnemy('enemy_ostoja_herszt');
      this.onUiRefresh?.();
    } else {
      this.engine.addLog('🪓 Ostoja Zbójców — porozmawiaj z Kuchcikiem Gnatem, przeszukaj spiżarnię lub rzuć wyzwanie hersztowi przy ognisku.', 'important');
    }
  }

  public enterTwierdzaGraniczna(withHunt = false, skipTimeAdvance = false): void {
    this.bindHubHooks();
    this.revealPlace('twierdza_graniczna');
    markOstrzeLocationVisited(this.state, 'twierdza_graniczna');
    if (!withHunt && !skipTimeAdvance && this.state.world.location !== 'twierdza_graniczna') {
      advanceMinutes(this.state, 180, this.data);
    }
    this.state.world.location = 'twierdza_graniczna';
    this.engine.registerCustomScene(createTwierdzaGranicznaScene({ withHunt }));
    this.engine.loadCustomScene('twierdza_graniczna');
    ostrzeAudio.setAmbience('creepy_forest');
    this.syncHeroTo25D();
    this.refreshHubPanel();
    if (withHunt) {
      this.activeCombatStage = 'twierdza_graniczna_hunt';
      this.engine.addLog('⚔️ Dezerterzy zza bramy Twierdzy Granicznej ruszają do ataku!', 'combat');
      this.engine.startCombatWithEnemy('enemy_twierdza_maruder_1');
      this.onUiRefresh?.();
    } else {
      this.engine.addLog('🏰 Twierdza Graniczna — porozmawiaj ze Starym celnikiem Miroszem lub zbadaj podziemną zbrojownię.', 'important');
    }
  }

  public refreshHubPanel(): void {
    if (!this.ui) return;
    const loc = this.state.world.location;
    if (loc !== 'wilczy_brod' && !SATELLITE_SCENES.has(loc)) {
      this.ui.setHubPanel(null);
      return;
    }

    const ch = this.state.character;
    const hpMax = ch ? getStats(this.state, this.data).derived.hpMax : 0;
    const c = clockOf(this.state.time.minutes);
    const tod = timeOfDay(this.state.time.minutes, this.data.rules);
    const clockText = `Dzień ${c.day}, ${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')} (${tod})`;

    const activeQuests = this.data.quests
      .filter((q) => CHAPTER1_QUEST_IDS.has(q.id) && this.state.quests[q.id] === 'active')
      .map((q) => q.name);

    this.refreshChapter1Markers();

    const locationTitles: Record<string, string> = {
      wilczy_brod: 'Strażnica Wilczy Bród (Akt I)',
      wilczy_las: 'Las Rubieży — Pogórze (Akt I)',
      stary_mlyn: 'Stary Młyn nad Rzeką (Akt I)',
      trakt_kupiecki: 'Trakt Kupiecki (Akt I)',
      lesniczowka: 'Leśniczówka na Wschodzie (Akt I)',
      ruiny_straznicy: 'Ruiny Strażnicy na Wzgórzu (Akt I)',
      ostoja_zbojcow: 'Ostoja Zbójców — Pogórze (Akt I)',
      twierdza_graniczna: 'Twierdza Graniczna — Pogórze (Akt I)'
    };

    const defaultHint =
      loc === 'wilczy_brod'
        ? 'Zajrzyj na Tablicę Zleceń na placu, porozmawiaj z mieszkańcami lub wyjdź przez Bramę na Szlak.'
        : 'Zbadaj okolicę i porozmawiaj ze spotkanymi osobami lub wróć przez drogowskaz do Wilczego Brodu.';

    const searchBadge = getSearchLevelBadge(this.state, this.data);
    const searchSegment = searchBadge ? ` · ${searchBadge}` : '';

    this.ui.setHubPanel({
      title: locationTitles[loc] ?? 'Akt I — Pogórze',
      statusLine: `${ch?.name ?? 'Adept'} · Poz. ${ch?.level ?? 1} · HP ${ch?.hp ?? 0}/${hpMax} · ${ch?.money ?? 0} gr${searchSegment} · ${clockText}`,
      questsLine:
        activeQuests.length > 0
          ? `Aktywne zlecenia: ${activeQuests.join(', ')}`
          : defaultHint,
      actions: []
    });
  }

  public handleNpcInteract(npcId: string): boolean {
    if (npcId === 'npc_wszebor') {
      const dlgId = this.pickKomendantDialogue();
      this.runDialogue(dlgId);
      return true;
    }
    if (npcId === 'npc_wrzosek') {
      this.runDialogue('wrzosek');
      return true;
    }
    if (npcId === 'npc_kowal_zbych') {
      this.runDialogue('kowal');
      return true;
    }
    if (npcId === 'npc_zona_borka') {
      if (this.state.flags.zona_poinformowana) {
        const msg = this.state.flags.borek_kulawy
          ? 'Żona Borka nabiera wody i podśpiewuje: „Kulawy, ale w chałupie. Siedzi przy piecu i klnie na nogę, na owce i na mnie. Dobrze, że klnie.”'
          : 'Żona Borka nabiera wody i podśpiewuje: „Wrócił cały, tylko głodny jak wilk! Kaszę żre trzecią miskę. Bóg ci zapłać!”';
        this.engine.addLog(msg, 'info');
        this.ui?.showNarrative({
          title: 'Żona Borka',
          text: msg,
          buttonLabel: 'Bywaj',
          onContinue: () => this.refreshHubPanel()
        });
      } else {
        this.runDialogue('zona_borka');
      }
      return true;
    }
    if (npcId === 'npc_corka_straznika') {
      this.runDialogue('corka');
      return true;
    }
    if (npcId === 'npc_wartownik') {
      const msg = !this.state.flags.straznik_0
        ? 'Wartownik opiera się o palisadę: „Szron na pikach od samego świtu. Żołd za trzy miesiące wisi, a kwatermistrz mówi, że cesarz też biedny.”'
        : 'Wartownik: „Powiem ci coś: palisada stoi tylko dlatego, że nikt jeszcze nie próbował jej szturmować.”';
      this.state.flags.straznik_0 = true;
      this.engine.addLog(msg, 'info');
      return true;
    }
    if (npcId === 'npc_szkarad') {
      this.runDialogue('szkarad');
      return true;
    }
    if (npcId === 'npc_kramarz_brod') {
      this.openShop('kramarz_brod');
      return true;
    }
    if (npcId === 'npc_ostromir') {
      const dlgId = this.pickOstromirDialogue();
      this.runDialogue(dlgId);
      return true;
    }

    // Satellite NPCs: Las Rubieży
    if (npcId === 'npc_las_polana') {
      if (this.state.flags.ziola_zebrane) {
        this.engine.addLog('🌿 Polana wydeptana do gołej ziemi. Zioła już zostały zebrane.', 'info');
        return true;
      }
      if (this.ui) {
        this.runDialogue('satelita_polana_ziol');
        return true;
      }
      advanceMinutes(this.state, 30, this.data);
      this.state.flags.ziola_zebrane = true;
      this.addItemStack('ziola_dla_wrzoska', 1);
      this.engine.addLog('🌿 Zebrano: Zioła dla Wrzoska! Zanieś je karczmarzowi w Wilczym Brodzie.', 'important');
      this.syncHeroTo25D();
      this.refreshHubPanel();
      this.onAutoSave?.();
      return true;
    }
    if (npcId === 'npc_las_slady') {
      const firstTime = !this.state.flags.borek_slady;
      if (firstTime) {
        advanceMinutes(this.state, 20, this.data);
        this.state.flags.borek_slady = true;
        this.revealPlace('ruiny_straznicy');
        this.engine.addLog('🐾 Odnaleziono ślady pasterza Borka wiodące ku Ruinom Strażnicy na wzgórzu!', 'important');
        this.ui?.showToast('Odkryto trop ku Ruinom Strażnicy', 'gold');
      }
      this.syncHeroTo25D();
      this.refreshHubPanel();
      this.onAutoSave?.();
      this.ui?.showNarrative({
        title: 'Ślady za polaną',
        subtitle: 'Las Rubieży',
        artId: 'trakt',
        text: firstTime
          ? 'Za polaną ziemia zryta owczymi racicami, a między nimi ciągną się ślady ciężkich buciorów. Dalej odciski głębsze, jakby ktoś szedł obładowany. Trop skręca ku starym murom na wzgórzu (Ruiny Strażnicy).'
          : 'Ślady stare, rozmyte błotem, ale wciąż wiodą w jedną stronę: ku murom Ruin Strażnicy na wzgórzu.',
        buttonLabel: 'Dalej',
        onContinue: () => this.refreshHubPanel()
      });
      return true;
    }
    if (npcId === 'npc_las_drwal') {
      const msg =
        'Drwal rąbie pień, aż drzazgi lecą: „Z cesarskiej kancelarii przysłali pisarczyka, że za karczunek mam płacić do cesarskiej kasy. Za drzewo, co samo rosło, psiajucha!”';
      this.state.flags.drwal_0 = true;
      this.engine.addLog(msg, 'info');
      return true;
    }

    // Satellite NPCs: Stary Młyn
    if (npcId === 'npc_ostap') {
      this.runDialogue('ostap');
      return true;
    }
    if (npcId === 'npc_mlyn_wnetrze') {
      const tod = timeOfDay(this.state.time.minutes, this.data.rules);
      if (tod !== 'noc') {
        if (!this.ui) {
          waitUntilHour(this.state, 21, this.data);
          this.handleNpcInteract('npc_mlyn_wnetrze');
          return true;
        }
        this.ui.showNarrative({
          title: 'Stary młyn (za dnia)',
          artId: 'stary_mlyn',
          text: 'Koło młyńskie stoi, a woda ledwie się przy nim rusza. W środku czuć kurz, stęchłe ziarno i zimny kamień. Ostap mówił, że dziwne światło pojawia się dopiero nocą (po 21:00).',
          buttonLabel: 'Poczekaj do nocy i zbadaj młyn',
          onContinue: () => {
            waitUntilHour(this.state, 21, this.data);
            this.enterStaryMlyn();
            this.handleNpcInteract('npc_mlyn_wnetrze');
          }
        });
        return true;
      }

      if (this.state.flags.odlamek_zebrany) {
        this.engine.addLog('🌙 Nocą młyn jest ciemny i pusty. Zimnego światła już tu nie ma.', 'info');
        return true;
      }

      if (this.ui) {
        this.runDialogue('satelita_mlyn_noca');
        return true;
      }

      advanceMinutes(this.state, 20, this.data);
      this.state.flags.odlamek_zebrany = true;
      this.addItemStack('odlamek_szkla', 1);
      this.engine.addLog('✨ Znaleziono: Odłamek ciemnego szkła pod kołem młyńskim! Pokaż go Kowalowi Zbychowi.', 'important');
      this.syncHeroTo25D();
      this.refreshHubPanel();
      this.onAutoSave?.();
      return true;
    }
    if (npcId === 'npc_zona_mlynarza') {
      if (this.hasItem('paczka_kupca') && !this.state.flags.paczka_dostarczona) {
        this.runDialogue('dostawa_paczka_dla_mlynarki');
        return true;
      }
      const msg =
        'Żona młynarza skrobie rzepę: „Na Kupałę mnie Ostap pod młyn ciągał, wianki puszczać, a teraz mu tylko światła w młynie w głowie. Ja mówię, że to sumienie mu świeci.”';
      this.state.flags.zonamlyn_0 = true;
      this.engine.addLog(msg, 'info');
      return true;
    }

    // Satellite NPCs: Trakt Kupiecki
    if (npcId === 'npc_trakt_ostromir') {
      this.runDialogue('ostromir_trakt');
      return true;
    }
    if (npcId === 'npc_trakt_zwiadowcy') {
      if (this.hasItem('naprawione_siodlo') && !this.state.flags.siodlo_dla_zwiadowcow_dostarczone) {
        this.runDialogue('dostawa_siodlo_dla_zwiadowcow');
        return true;
      }
      if (this.state.flags.zwiadowcy_slysza) {
        this.engine.addLog('🔥 Zwiadowców już nie ma, ognisko zimne. Czas zameldować Komendantowi Wszeborowi.', 'info');
        return true;
      }
      const tod = timeOfDay(this.state.time.minutes, this.data.rules);
      if (tod !== 'zmierzch' && tod !== 'noc') {
        waitUntilHour(this.state, 19, this.data);
      }
      this.runDialogue('zwiadowcy');
      return true;
    }
    if (npcId === 'npc_trakt_pielgrzym') {
      const msg =
        'Pielgrzym siedzi na przydrożnym kamieniu: „Sąsiedzi, synku, to największy krzyż. Mój co roku miedzę o skibę przesuwa, a w niedzielę pierwszy w kościele.”';
      this.state.flags.pielgrzym_0 = true;
      this.engine.addLog(msg, 'info');
      return true;
    }

    // Satellite NPCs: Leśniczówka
    if (npcId === 'npc_lesniczy') {
      this.runDialogue('lesniczy');
      return true;
    }
    if (npcId === 'npc_gniewosz') {
      const msg =
        'Pomocnik Gniewosz wyciera czoło rękawem: „Dwa dni drogi od Brodu, a ludzie przychodzą jak do karczmy. Wczoraj jeden pytał o piwo. Mamy żurek i psa.”';
      this.state.flags.gniewosz_0 = true;
      this.engine.addLog(msg, 'info');
      return true;
    }
    if (npcId === 'npc_pies_burek') {
      const msg =
        'Wielki pies leśniczego podnosi łeb, przygląda ci się i wraca do drzemki. Zza chaty ktoś woła: „Burek! Nie szczekaj na ludzi z mieczem!”';
      this.state.flags.pies_0 = true;
      this.engine.addLog(msg, 'info');
      return true;
    }

    // Satellite NPCs: Ruiny Strażnicy
    if (npcId === 'npc_borek_ruiny') {
      if (!this.state.flags.amulet_zebrany && !this.hasItem('amulet_strazniczy')) {
        this.state.flags.amulet_zebrany = true;
        this.addItemStack('amulet_strazniczy', 1);
        this.engine.addLog('✨ Znaleziono w rumowisku: Amulet strażniczy!', 'important');
      }
      if (!this.state.flags.borek_znaleziony) {
        this.state.flags.borek_slady = true;
        this.runDialogue('borek_ruiny');
        return true;
      }
      this.engine.addLog('Pasterz Borek kuśtyka już w stronę Wilczego Brodu. Poinformuj jego żonę przy studni.', 'info');
      return true;
    }
    if (npcId === 'npc_ruiny_mur') {
      if (this.state.flags.amulet_pasuje) {
        this.engine.addLog('🜂 Znak na murze został już sprawdzony — wróć do córki strażnika w Wilczym Brodzie.', 'info');
        return true;
      }
      if (!this.hasItem('amulet_strazniczy')) {
        this.engine.addLog('🧱 W głębi stoi mur z wyżłobionym wgłębieniem w kształcie znaku strażnicy.', 'info');
        return true;
      }
      if (this.ui) {
        this.runDialogue('satelita_ruiny_mur');
        return true;
      }
      advanceMinutes(this.state, 15, this.data);
      this.state.flags.amulet_pytanie = true;
      this.state.flags.amulet_pasuje = true;
      this.engine.addLog('🜂 Przyłożyłeś amulet do muru w ruinach — znak pasuje kreska w kreskę! Wróć do córki strażnika.', 'important');
      this.syncHeroTo25D();
      this.refreshHubPanel();
      this.onAutoSave?.();
      return true;
    }
    if (npcId === 'npc_czcibor') {
      const msg =
        'Stary wartownik Czcibor salutuje ci kijem: „Dwadzieścia lat stoję w zawalonej bramie i nikt nie przyszedł mnie zluzować. Ale i nikt nie wszedł, więc służba idzie.”';
      this.state.flags.wsiebor_0 = true;
      this.engine.addLog(msg, 'info');
      return true;
    }
    if (npcId === 'npc_gnat') {
      let msg = '';
      if (!this.state.flags.ostoja_gnat_0) {
        this.state.flags.ostoja_gnat_0 = true;
        msg =
          'Kuchcik Gnat przy kotle: „Gnat, kuchcik. Miałem być kupcem, ale nie miałem czym handlować. Nie myśl, że to wszystko moje — ja tu tylko gotuję.”';
      } else if (!this.state.flags.ostoja_gnat_1) {
        this.state.flags.ostoja_gnat_1 = true;
        msg =
          'Kuchcik Gnat miesza zupę: „Wróciłeś? Herszt czyta cesarskie listy, bo jeden z nich umie literki. Coś tam wiedzą o ocalałych na północy.”';
      } else {
        this.state.flags.ostoja_gnat_2 = true;
        msg =
          'Kuchcik Gnat wzrusza ramionami: „Zupa gotowa, ale nikt się nie spieszy. Jak wybijesz herszta, to przynajmniej będzie spokój przy kotle.”';
      }
      this.engine.addLog(`💬 ${msg}`, 'info');
      this.ui?.showNarrative({
        title: 'Kuchcik Gnat',
        subtitle: 'Ostoja Zbójców',
        artId: 'ostoja_zbojcow',
        text: msg,
        buttonLabel: 'Dalej',
        onContinue: () => this.refreshHubPanel()
      });
      this.onAutoSave?.();
      return true;
    }
    if (npcId === 'npc_mirosz') {
      let msg = '';
      if (!this.state.flags.twierdza_mirosz_0) {
        this.state.flags.twierdza_mirosz_0 = true;
        msg =
          'Stary celnik Mirosz: „Cło płacą wszyscy, nawet duchy. Duchy nie płacą, ale ja je spisuję.” Notuje cię w księdze celnej.';
      } else if (!this.state.flags.twierdza_mirosz_1) {
        this.state.flags.twierdza_mirosz_1 = true;
        msg =
          'Stary celnik Mirosz przewraca stronę: „Cesarz zamknął granicę, bo mu się coś przyśniło. Po tym, co widzę nocami nad górami, mu współczuję.”';
      } else if (!this.state.flags.twierdza_mirosz_2) {
        this.state.flags.twierdza_mirosz_2 = true;
        msg =
          'Stary celnik Mirosz pokazuje zimną monetę: „Przez tę bramę przeszła raz jedna z lustrzaną twarzą. Kupiła dwa jabłka i zapłaciła srebrem, którego nie znam.”';
      } else {
        msg = 'Mirosz nie podnosi głowy: „Płać albo ruszaj. Księgi się nie piszą same.”';
      }
      this.engine.addLog(`💬 ${msg}`, 'info');
      this.ui?.showNarrative({
        title: 'Stary celnik Mirosz',
        subtitle: 'Twierdza Graniczna',
        artId: 'twierdza_graniczna',
        text: msg,
        buttonLabel: 'Dalej',
        onContinue: () => this.refreshHubPanel()
      });
      this.onAutoSave?.();
      return true;
    }
    if (npcId === 'npc_ruiny_kruk') {
      const msg =
        'Między kamieniami siedzi kruk, z wyglądu mądrzejszy niż pół Brodu. Patrzy ci w oczy i kracze raz, głucho.';
      this.state.flags.kamienie_0 = true;
      this.engine.addLog(msg, 'info');
      return true;
    }

    return false;
  }

  public inspectLesniczowkaStash(): void {
    if (this.state.flags.schowek_bylo) {
      this.engine.addLog('📦 Skrzynka pod dębem stoi już otwarta i pusta.', 'info');
      return;
    }
    if (this.ui) {
      this.runDialogue('satelita_skrytka_dab');
      return;
    }
    this.state.flags.schowek_bylo = true;
    this.addItemStack('napar_ziol', 1);
    this.addItemStack('opatrunek', 1);
    if (this.state.character) {
      this.state.character.money += 20;
    }
    this.engine.addLog('📦 Skrytka pod dębem: znaleziono Napar z ziół, Opatrunek i +20 gr!', 'important');
    this.syncHeroTo25D();
    this.refreshHubPanel();
    this.onAutoSave?.();
  }

  private refreshChapter1Markers(): void {
    this.engine.clearAllNpcMarkers();
    const loc = this.state.world.location;
    if (loc === 'wilczy_brod') {
      const wszeborNeedsAttention =
        Boolean(this.state.flags.nora_wykonana && !this.state.flags.nora_rozliczona) ||
        Boolean(this.state.flags.lesniczy_list && !this.state.flags.list_odpowiedz) ||
        Boolean(this.state.flags.zwiadowcy_slysza && !this.state.flags.akt3_zapowiedz) ||
        !this.state.flags.komendant_byl;
      this.engine.setNpcMarker('npc_wszebor', wszeborNeedsAttention ? '❗' : '💬');

      const wrzosekNeedsAttention =
        Boolean(this.hasItem('ziola_dla_wrzoska') && this.state.quests.lek_dla_wrzoska === 'active') ||
        Boolean(this.state.flags.ostap_zboze && !this.state.flags.wrzosek_wiadomosc) ||
        Boolean(this.hasItem('pokwitowanie') && !this.state.flags.dlug_oddany) ||
        !this.state.quests.lek_dla_wrzoska;
      this.engine.setNpcMarker('npc_wrzosek', wrzosekNeedsAttention ? '❗' : '🍺');

      const kowalNeedsAttention = Boolean(this.hasItem('odlamek_szkla') && !this.state.flags.kamien_rozpoznany);
      this.engine.setNpcMarker('npc_kowal_zbych', kowalNeedsAttention ? '❗' : '⚒️');

      const zonaBorkaNeedsAttention =
        !this.state.flags.zona_poinformowana &&
        (!this.state.quests.zaginiony_pasterz_borek || Boolean(this.state.flags.borek_znaleziony));
      this.engine.setNpcMarker('npc_zona_borka', zonaBorkaNeedsAttention ? '❗' : '💬');

      const corkaNeedsAttention =
        Boolean(this.hasItem('amulet_strazniczy') && !this.state.flags.amulet_oddany && !this.state.flags.amulet_zatrzymany);
      this.engine.setNpcMarker('npc_corka_straznika', corkaNeedsAttention ? '❗' : '💬');

      this.engine.setNpcMarker(
        'npc_ostromir',
        this.state.quests.eskorta_ostromira === 'active' || !this.state.flags.ostromir_zgoda ? '❗' : '💬'
      );
      this.engine.setNpcMarker('npc_kramarz_brod', '🛒');
      this.engine.setNpcMarker('npc_szkarad', '⚒️');
      this.engine.setNpcMarker('npc_wartownik', '💬');
      return;
    }

    if (loc === 'wilczy_las') {
      this.engine.setNpcMarker('npc_las_drwal', '💬 Drwal');
      return;
    }

    if (loc === 'stary_mlyn') {
      this.engine.setNpcMarker('npc_ostap', this.hasItem('worek_zboza') && !this.state.flags.ostap_zboze ? '❗ Ostap' : '💬 Ostap');
      this.engine.setNpcMarker('npc_zona_mlynarza', '💬');
      return;
    }

    if (loc === 'trakt_kupiecki') {
      this.engine.setNpcMarker('npc_trakt_ostromir', this.hasItem('weksel') ? '❗ Weksel dla Ostromira' : '💬 Ostromir');
      if (!this.state.flags.zwiadowcy_slysza) {
        this.engine.setNpcMarker('npc_trakt_zwiadowcy', '❗ Ognisko Zwiadowców');
      }
      this.engine.setNpcMarker('npc_trakt_pielgrzym', '💬');
      return;
    }

    if (loc === 'lesniczowka') {
      this.engine.setNpcMarker('npc_lesniczy', this.hasItem('list_komendanta') ? '❗ List od Komendanta' : '💬 Leśniczy');
      this.engine.setNpcMarker('npc_gniewosz', '💬');
      this.engine.setNpcMarker('npc_pies_burek', '🐕');
      return;
    }

    if (loc === 'ruiny_straznicy') {
      if (!this.state.flags.borek_znaleziony) {
        this.engine.setNpcMarker('npc_borek_ruiny', '❗ Pasterz Borek');
      }
      this.engine.setNpcMarker('npc_czcibor', '💬 Czcibor');
      return;
    }

    if (loc === 'ostoja_zbojcow') {
      this.engine.setNpcMarker('npc_gnat', '💬 Kuchcik Gnat');
      return;
    }

    if (loc === 'twierdza_graniczna') {
      this.engine.setNpcMarker('npc_mirosz', '💬 Celnik Mirosz');
    }
  }

  private pickKomendantDialogue(): string {
    if (this.state.flags.nora_wykonana && !this.state.flags.nora_rozliczona) {
      return 'komendant_raport';
    }
    if (!this.state.flags.komendant_byl) {
      return 'komendant';
    }
    if (this.state.flags.nora_rozliczona || this.state.quests.wilcza_nora === 'failed') {
      return 'komendant_po';
    }
    if (this.state.flags.nora_zgoda && !this.state.flags.nora_wykonana) {
      return 'komendant_odburk';
    }
    return 'komendant_namysl';
  }

  private pickOstromirDialogue(): string {
    if (this.state.flags.akt2_koniec) {
      return 'ostromir_pozegnanie';
    }
    if (this.state.quests.eskorta_ostromira === 'failed') {
      return 'ostromir_powrot';
    }
    if ((this.state.flags.komendant_byl || this.state.flags.dlug_oddany) && !this.state.flags.ostromir_zgoda) {
      return 'ostromir_brama';
    }
    return 'ostromir';
  }

  private awardSideQuestCompletion(
    questId: string,
    title: string,
    money: number,
    xp: number
  ): void {
    if (this.state.quests[questId] === 'completed') return;
    this.state.quests[questId] = 'completed';
    let leveledUp = false;
    if (this.state.character) {
      if (money > 0) {
        this.state.character.money += money;
      }
      if (xp > 0) {
        const xpRes = grantXp(this.state, xp, this.data);
        leveledUp = xpRes.levelsGained > 0;
        if (leveledUp) {
          this.ui?.showToast(`Awans na poziom ${xpRes.newLevel}! Otwórz kartę Postaci.`, 'gold');
        }
      }
    }
    const rewardSummary = [money > 0 ? `+${money} gr` : '', xp > 0 ? `+${xp} XP` : '']
      .filter(Boolean)
      .join(', ');
    this.engine.addLog(`🏆 Ukończono „${title}” (${rewardSummary})!`, 'important');
    this.ui?.showToast(`Ukończono: ${title} (${rewardSummary})`, 'success');
    ostrzeAudio.playQuestEvent(leveledUp ? 'levelup' : 'complete');
  }

  public checkAndCompleteSideQuests(): void {
    // 1. Lek dla Wrzoska (+10 gr, +30 XP)
    if (this.state.flags.wrzosek_ziola_oddane && this.state.quests.lek_dla_wrzoska !== 'completed') {
      this.revealPlace('stary_mlyn');
      this.awardSideQuestCompletion('lek_dla_wrzoska', 'Lek dla Wrzoska', 10, 30);
    }

    // 2. Zboże dla młyna (+12 gr, +30 XP, hint trakt_kupiecki)
    if (this.state.flags.wrzosek_wiadomosc && this.state.quests.zboze_dla_mlyna !== 'completed') {
      this.revealPlace('trakt_kupiecki');
      this.awardSideQuestCompletion('zboze_dla_mlyna', 'Zboże dla młyna', 12, 30);
    }

    // 3. Dług kupca (+20 gr, +40 XP)
    if (this.state.flags.dlug_oddany && this.state.quests.dlug_kupca !== 'completed') {
      this.awardSideQuestCompletion('dlug_kupca', 'Dług kupca', 20, 40);
    }

    // 4. List do leśniczego (+15 gr, +30 XP, reveal ruiny_straznicy)
    if (this.state.flags.list_odpowiedz && this.state.quests.list_do_lesniczego !== 'completed') {
      this.revealPlace('ruiny_straznicy');
      this.awardSideQuestCompletion('list_do_lesniczego', 'List do leśniczego', 15, 30);
    }

    // 5. Kto pyta o ocalałych (+25 gr, +50 XP)
    if (this.state.flags.akt3_zapowiedz && this.state.quests.kto_pyta_o_ocalalych !== 'completed') {
      this.awardSideQuestCompletion('kto_pyta_o_ocalalych', 'Kto pyta o ocalałych', 25, 50);
    }

    // 6. Światło w młynie (+10 gr, +40 XP)
    if (this.state.flags.kamien_rozpoznany && this.state.quests.swiatlo_w_mlynie !== 'completed') {
      this.awardSideQuestCompletion('swiatlo_w_mlynie', 'Światło w młynie', 10, 40);
    }

    // 7. Zaginiony pasterz Borek (+30 gr, +60 XP)
    if (this.state.flags.zona_poinformowana && this.state.quests.zaginiony_pasterz_borek !== 'completed') {
      this.awardSideQuestCompletion('zaginiony_pasterz_borek', 'Zaginiony pasterz Borek', 30, 60);
    }

    // 8. Amulet z ruin (+50 XP, technologia_wiedza)
    if (
      (this.state.flags.amulet_oddany || this.state.flags.amulet_zatrzymany) &&
      this.state.quests.amulet_z_ruin !== 'completed'
    ) {
      this.state.flags.technologia_wiedza = true;
      this.awardSideQuestCompletion('amulet_z_ruin', 'Amulet z ruin', 0, 50);
    }
  }

  private runDialogue(dialogueId: string): void {
    const session = startOstrzeDialogue(dialogueId, this.state, this.data);
    if (!this.ui) {
      this.checkAndCompleteSideQuests();
      return;
    }

    this.ui.showDialogue(session, {
      onClosed: () => {
        // Post-dialogue state sync matching travel.json rules
        if (dialogueId === 'komendant' || dialogueId === 'komendant_namysl') {
          this.state.flags.komendant_byl = true;
          if (this.state.flags.nora_zgoda && !this.state.quests.wilcza_nora) {
            this.state.quests.wilcza_nora = 'active';
            this.engine.addLog('📜 Nowe zlecenie: Wilcza Nora (25 gr za watahę).', 'important');
          }
        }
        if (dialogueId === 'komendant_raport') {
          this.state.flags.komendant_byl = true;
          if (this.state.flags.nora_rozliczona) {
            this.completeWilczaNoraQuest(true);
          }
        }
        if (
          (dialogueId === 'ostromir' || dialogueId === 'ostromir_brama' || dialogueId === 'ostromir_powrot') &&
          this.state.flags.ostromir_zgoda &&
          this.state.quests.eskorta_ostromira !== 'completed'
        ) {
          this.state.quests.eskorta_ostromira = 'active';
          this.engine.addLog('📜 Nowe zlecenie: Eskorta kupca Ostromira na Kamienną Przełęcz.', 'important');
        }
        if (dialogueId === 'corka' && this.state.flags.amulet_pytanie) {
          this.revealPlace('ruiny_straznicy');
        }
        this.checkAndCompleteSideQuests();

        if (this.state.flags.szkarad_sklep) {
          this.state.flags.szkarad_sklep = false;
          this.openShop('szkarad_ruszniczar');
          return;
        }
        if (this.state.flags.kowal_sklep) {
          this.state.flags.kowal_sklep = false;
          this.openShop('kowal_brod');
          return;
        }
        this.syncHeroTo25D();
        this.refreshHubPanel();
        this.onAutoSave?.();
      },
      onOpenShop: (shopId) => {
        this.openShop(shopId);
      }
    });
  }

  public openShop(shopId: string): void {
    if (!this.ui) return;
    this.ui.showShop(shopId, () => {
      this.syncHeroTo25D();
      this.refreshHubPanel();
      this.onAutoSave?.();
    });
  }

  public restAtInn(): void {
    restUntilMorningInHub({
      state: this.state,
      data: this.data,
      rng: this.rng,
      engine: this.engine
    });
    this.syncHeroTo25D();
    this.engine.addLog('🛏️ Przespałeś noc w izbie w Wilczym Brodzie. Zdrowie w pełni odnowione.', 'info');
    this.refreshHubPanel();
    this.onAutoSave?.();
  }

  public startWilczaNoraQuest(): void {
    this.state.quests.wilcza_nora = 'active';
    this.state.world.location = 'wilcza_nora';
    markOstrzeLocationVisited(this.state, 'wilcza_nora');
    this.engine.loadCustomScene('wilcza_nora');
    this.engine.npcs.forEach((n) => {
      if (n.id.startsWith('enemy_wilk_')) {
        n.recipe.id = n.id;
        n.recipe.equipment.head = null;
        n.recipe.equipment.mainHand = null;
        n.recipe.equipment.offHand = null;
      }
    });
    ostrzeAudio.setAmbience('creepy_forest');
    this.syncHeroTo25D();
    this.refreshHubPanel();

    const startFight = (): void => {
      this.activeCombatStage = 'wilcza_nora';
      this.engine.addLog('🐺 Wąwóz Wilczej Nory — trzy pary ślepi błyskają w ciemności!', 'combat');
      this.engine.startCombatWithEnemy('enemy_wilk_1');
      this.onUiRefresh?.();
    };

    if (!this.ui) {
      startFight();
      return;
    }

    this.ui.showNarrative({
      title: 'Wilcza Nora',
      subtitle: 'Wąwóz w górę strumienia',
      artId: 'bor_klusownikow',
      text: 'Wąwóz cuchnie padliną. Pod korzeniami starego buka ziemia rozgrzebana, a wokół bieleją obgryzione owcze kości. Z ciemności błyskają trzy pary ślepi.',
      buttonLabel: 'Walcz z watahą',
      onContinue: startFight
    });
  }

  public completeWilczaNoraQuest(fromDialogue = false): void {
    const alreadyCompleted = this.state.quests.wilcza_nora === 'completed';
    if (!fromDialogue && this.state.flags.nora_rozliczona && alreadyCompleted) return;

    this.state.quests.wilcza_nora = 'completed';
    this.state.flags.nora_rozliczona = true;
    if (this.state.character) {
      let leveledUp = false;
      if (!alreadyCompleted) {
        this.state.character.money += 25;
        const xpRes = grantXp(this.state, 40, this.data);
        leveledUp = xpRes.levelsGained > 0;
        if (leveledUp) {
          this.ui?.showToast(`Awans na poziom ${xpRes.newLevel}! Otwórz kartę Postaci.`, 'gold');
        }
      }
      this.engine.addLog('🏆 Ukończono „Wilcza Nora”: +25 gr i +40 XP!', 'important');
      this.ui?.showToast('Ukończono zlecenie: Wilcza Nora (+25 gr, +40 XP)', 'success');
      ostrzeAudio.playQuestEvent(leveledUp ? 'levelup' : 'complete');
    }
    this.syncHeroTo25D();
    this.onAutoSave?.();
  }

  public startOstromirEscort(): void {
    this.state.quests.eskorta_ostromira = 'active';
    this.state.world.location = 'kamienna_przelecz';
    markOstrzeLocationVisited(this.state, 'kamienna_przelecz');
    this.engine.loadCustomScene('kamienna_przelecz');
    ostrzeAudio.setAmbience('dawn');
    this.syncHeroTo25D();
    this.refreshHubPanel();

    const startFight = (): void => {
      this.activeCombatStage = 'eskorta_ostromira';
      this.engine.addLog('⚔️ Napad na wóz Ostromira! Dwóch zbirów wyskakuje spod mostku!', 'combat');
      this.engine.startCombatWithEnemy('enemy_przelecz_bandyta_1');
      this.onUiRefresh?.();
    };

    if (!this.ui) {
      startFight();
      return;
    }

    this.ui.showNarrative({
      title: 'Napad na wóz',
      subtitle: 'Droga ku Kamiennej Przełęczy',
      text: 'Spod mostku wyskakuje dwóch zbirów w maskach z worków. Jeden łapie konia za uzdę, drugi celuje w ciebie widłami. Ostromir chowa się pod wóz i modli na głos do wszystkich bogów naraz.',
      buttonLabel: 'Broń wozu',
      onContinue: startFight
    });
  }

  public handleCombatEnded(outcome: 'victory' | 'defeat' | 'fled'): void {
    this.engine.combatState.active = false;
    this.engine.combatState.participantIds = [];
    this.engine.combatState.activeTurnActorId = null;
    if (this.state.character && this.engine.player.combat) {
      this.state.character.hp = Math.max(1, this.engine.player.combat.hp);
    }

    if (
      this.activeCombatStage === 'wilczy_las_hunt' ||
      this.activeCombatStage === 'trakt_kupiecki_hunt' ||
      this.activeCombatStage === 'lesniczowka_hunt' ||
      this.activeCombatStage === 'ruiny_straznicy_hunt' ||
      this.activeCombatStage === 'ostoja_zbojcow_hunt' ||
      this.activeCombatStage === 'twierdza_graniczna_hunt'
    ) {
      const stage = this.activeCombatStage;
      this.activeCombatStage = 'none';
      if (outcome === 'defeat') {
        if (this.ui && this.onDefeatToPrologue) {
          this.ui.showNarrative({
            title: 'Poległeś na szlaku',
            text: 'Przeciwnicy okazali się zbyt silni. Twoja wyprawa w okolicach Wilczego Brodu kończy się klęską — wracasz na początek Prologu.',
            buttonLabel: 'Wróć na początek Prologu',
            onContinue: () => this.onDefeatToPrologue?.()
          });
        } else {
          this.onDefeatToPrologue?.();
        }
        return;
      }
      for (let i = this.engine.npcs.length - 1; i >= 0; i--) {
        if (this.engine.npcs[i].combat?.isHostile) {
          this.engine.npcs.splice(i, 1);
        }
      }
      if (outcome === 'victory' && this.state.character) {
        const xpGain =
          stage === 'ostoja_zbojcow_hunt' || stage === 'twierdza_graniczna_hunt'
            ? 75
            : stage === 'ruiny_straznicy_hunt'
              ? 50
              : 35;
        const moneyGain =
          stage === 'ostoja_zbojcow_hunt'
            ? 30
            : stage === 'twierdza_graniczna_hunt'
              ? 25
              : stage === 'wilczy_las_hunt'
                ? 10
                : 15;
        this.state.character.money += moneyGain;
        grantXp(this.state, xpGain, this.data);
        if (stage === 'wilczy_las_hunt') {
          this.addItemStack('kiel_dzika', 1);
        }
        if (stage === 'ostoja_zbojcow_hunt') {
          this.state.flags.ostoja_oboz_pokonany = true;
        }
        if (stage === 'twierdza_graniczna_hunt') {
          this.state.flags.twierdza_brama_pokonana = true;
        }
        this.engine.addLog(`🏆 Wygrana potyczka: +${moneyGain} gr, +${xpGain} XP!`, 'important');
        this.ui?.showToast(`Potyczka wygrana (+${moneyGain} gr, +${xpGain} XP)`, 'success');
      }
      this.syncHeroTo25D();
      this.refreshHubPanel();
      this.onAutoSave?.();
      return;
    }

    if (this.activeCombatStage === 'wilcza_nora') {
      this.activeCombatStage = 'none';
      if (outcome === 'victory') {
        this.state.flags.nora_wykonana = true;
        this.state.world.location = 'wilczy_brod';
        this.engine.loadCustomScene('wilczy_brod');
        ostrzeAudio.setAmbience('town');
        this.syncHeroTo25D();
        this.refreshHubPanel();
        this.onAutoSave?.();
        this.ui?.showNarrative({
          title: 'Wilcza Nora oczyszczona',
          artId: 'stary_trakt',
          text: 'Wataha leży pokotem w kałuży krwi. Odcinasz uszy na dowód, bo komendant Wszebor na słowo nie uwierzy.',
          buttonLabel: 'Wróć do Wilczego Brodu',
          onContinue: () => this.refreshHubPanel()
        });
      } else if (outcome === 'defeat') {
        if (this.ui && this.onDefeatToPrologue) {
          this.ui.showNarrative({
            title: 'Poległeś w Wilczej Norze',
            text: 'Wataha rozszarpała cię w ciemnościach wąwozu. Twoja podróż dobiega końca — wracasz na początek Prologu.',
            buttonLabel: 'Wróć na początek Prologu',
            onContinue: () => this.onDefeatToPrologue?.()
          });
        } else {
          this.onDefeatToPrologue?.();
        }
      } else {
        this.state.world.location = 'wilczy_brod';
        this.engine.loadCustomScene('wilczy_brod');
        ostrzeAudio.setAmbience('town');
        this.syncHeroTo25D();
        this.refreshHubPanel();
      }
      return;
    }

    if (this.activeCombatStage === 'eskorta_ostromira') {
      this.activeCombatStage = 'none';
      if (outcome === 'victory') {
        this.state.flags.akt2_koniec = true;
        this.state.quests.eskorta_ostromira = 'completed';
        if (this.state.character) {
          this.state.character.money += 40;
          this.addItemStack('prowiant', 2);
          const xpRes = grantXp(this.state, 80, this.data);
          this.ui?.showToast('Ukończono: Eskorta Ostromira (+40 gr, +2 prowiant, +80 XP)', 'success');
          if (xpRes.levelsGained > 0) {
            this.ui?.showToast(`Awans na poziom ${xpRes.newLevel}! Otwórz kartę Postaci.`, 'gold');
          }
        }
        this.state.world.location = 'wilczy_brod';
        this.engine.loadCustomScene('wilczy_brod');
        ostrzeAudio.setAmbience('town');
        this.syncHeroTo25D();
        this.refreshHubPanel();
        this.onAutoSave?.();

        this.ui?.showNarrative({
          title: 'Kamienna Przełęcz osiągnięta',
          artId: 'gluszec',
          text: 'Zbiry uciekają w krzaki, gubiąc maski. Ostromir wyłazi spod wozu, otrzepuje kaftan i doprowadza wóz na przełęcz. Droga do Głuszca stoi otworem!',
          buttonLabel: 'Wróć do Wilczego Brodu',
          onContinue: () => this.refreshHubPanel()
        });
      } else if (outcome === 'defeat') {
        if (this.ui && this.onDefeatToPrologue) {
          this.ui.showNarrative({
            title: 'Poległeś na Kamiennej Przełęczy',
            text: 'Zbiry przeważyły szalę. Twoja historia urywa się na przełęczy — wracasz na początek Prologu.',
            buttonLabel: 'Wróć na początek Prologu',
            onContinue: () => this.onDefeatToPrologue?.()
          });
        } else {
          this.onDefeatToPrologue?.();
        }
      } else {
        this.state.flags.ostromir_ograbiony = true;
        this.state.quests.eskorta_ostromira = 'failed';
        this.state.world.location = 'wilczy_brod';
        this.engine.loadCustomScene('wilczy_brod');
        ostrzeAudio.setAmbience('town');
        this.syncHeroTo25D();
        this.refreshHubPanel();
      }
      return;
    }

    if (this.activeCombatStage === 'travel_encounter') {
      this.activeCombatStage = 'none';
      if (outcome === 'victory') {
        this.state.flags.walka_wygrana = true;
        const xp = grantXp(this.state, 35, this.data);
        this.engine.addLog(`🏆 Zwycięstwo w starciu na trakcie! +35 XP (Poz. ${xp.newLevel}).`, 'important');
        if (this.pendingTravel?.onContinueSteps) {
          const cont = this.pendingTravel.onContinueSteps;
          this.pendingTravel = null;
          this.syncHeroTo25D();
          cont();
          return;
        }
        if (this.pendingTravel?.afterVictoryText && this.ui) {
          const dest = this.pendingTravel.destId;
          this.ui.showNarrative({
            title: 'Starcie na Trakcie',
            subtitle: 'Zwycięstwo',
            artId: 'trakt',
            text: this.pendingTravel.afterVictoryText,
            buttonLabel: 'Kontynuuj podróż',
            onContinue: () => {
              this.arriveAtLocation(dest);
            }
          });
          this.pendingTravel = null;
          return;
        }
      } else if (outcome === 'fled') {
        this.engine.addLog('🏃 Udało ci się uciec przed napastnikami.', 'info');
        if (this.pendingTravel?.afterFleeText && this.ui) {
          const dest = this.pendingTravel.destId;
          this.ui.showNarrative({
            title: 'Ucieczka',
            subtitle: 'Ocalenie',
            text: this.pendingTravel.afterFleeText,
            buttonLabel: 'Dalej w drogę',
            onContinue: () => {
              this.arriveAtLocation(dest);
            }
          });
          this.pendingTravel = null;
          return;
        }
      } else {
        this.engine.addLog('💀 Klęska na leśnym trakcie.', 'critical');
        this.pendingTravel = null;
        if (this.ui && this.onDefeatToPrologue) {
          this.ui.showNarrative({
            title: 'Poległeś na trakcie',
            text: 'Napastnicy na szlaku okazali się zbyt silni. Twoja podróż dobiega końca — wracasz na początek Prologu.',
            buttonLabel: 'Wróć na początek Prologu',
            onContinue: () => this.onDefeatToPrologue?.()
          });
        } else {
          this.onDefeatToPrologue?.();
        }
        return;
      }
      const targetDest = this.pendingTravel?.destId;
      this.pendingTravel = null;
      if (targetDest) {
        this.arriveAtLocation(targetDest);
      } else {
        this.syncHeroTo25D();
        this.refreshHubPanel();
      }
      return;
    }
  }

  public requestFinishChapter1(): void {
    if (!this.onChapter1Completed) {
      this.finishChapter1();
      return;
    }
    requestChapterPointOfNoReturn({
      chapterId: 'chapter1',
      state: this.state,
      data: this.data,
      ui: this.ui,
      excludeQuestIds: ['watek_wilczy_brod'],
      onConfirmed: () => {
        this.onAutoSave?.();
        this.finishChapter1();
      },
      onCancelled: () => {
        this.refreshHubPanel();
      }
    });
  }

  public finishChapter1(): void {
    this.chapter1Completed = true;
    if (this.state.quests.watek_wilczy_brod !== 'completed') {
      this.state.quests.watek_wilczy_brod = 'completed';
      grantXp(this.state, 30, this.data);
    }
    const scene = this.data.story.scenes.find((s) => s.id === 'akt2_koniec_scena');
    const ch = this.state.character;
    const summary = [
      typeof scene?.text === 'string'
        ? scene.text
        : 'Wóz Ostromira skrzypi pod górę ku Kamiennej Przełęczy, a ty idziesz obok i nie oglądasz się za siebie.',
      '',
      '--- KONIEC ROZDZIAŁU I (WILCZY BRÓD) ---',
      `Bohater: ${ch?.name ?? 'Adept'} (Poz. ${ch?.level ?? 1}, ${ch?.xp ?? 0} XP, ${ch?.money ?? 0} gr)`,
      `Osie moralne: Wola = ${this.state.vars.wola ?? 0}, Dług = ${this.state.vars.dlug ?? 0}`
    ].join('\n');

    this.ui?.showNarrative({
      title: 'Kamienna Przełęcz — Koniec Rozdziału I',
      subtitle: 'Droga do Głuszca (Rozdział II)',
      artId: 'gluszec',
      text: summary,
      buttonLabel: this.onChapter1Completed ? 'Ruszaj do Głuszca (Akt II)' : 'Zostań w świecie 2.5D',
      onContinue: () => {
        this.engine.addLog('🏁 Rozdział I ukończony! Wkraczasz w Okolice Głuszca (Akt II).', 'important');
        if (this.onChapter1Completed) {
          this.onChapter1Completed();
        } else {
          this.refreshHubPanel();
        }
      }
    });
  }

  public resetRuntimeState(): void {
    this.activeCombatStage = 'none';
    this.pendingTravel = null;
    this.chapter1Completed = false;
  }

  public restoreFromSave(sceneId: string): void {
    this.bindHubHooks();
    this.resetRuntimeState();
    this.engine.clearAllNpcMarkers();
    const validScenes = new Set([
      'wilczy_brod',
      'wilcza_nora',
      'kamienna_przelecz',
      'wilczy_las',
      'stary_mlyn',
      'trakt_kupiecki',
      'lesniczowka',
      'ruiny_straznicy',
      'ostoja_zbojcow',
      'twierdza_graniczna'
    ]);
    const targetScene = validScenes.has(sceneId) ? sceneId : 'wilczy_brod';
    this.state.world.location = targetScene;
    const isNight = timeOfDay(this.state.time.minutes, this.data.rules) === 'noc';
    if (targetScene === 'wilczy_brod') {
      this.engine.registerCustomScene(createWilczyBrodScene());
    } else if (targetScene === 'wilcza_nora') {
      this.engine.registerCustomScene(createWilczaNoraScene());
      this.activeCombatStage = 'wilcza_nora';
    } else if (targetScene === 'kamienna_przelecz') {
      this.engine.registerCustomScene(createKamiennaPrzeleczScene());
      this.activeCombatStage = 'eskorta_ostromira';
    } else if (targetScene === 'wilczy_las') {
      this.engine.registerCustomScene(createWilczyLasScene({ withHunt: false }));
    } else if (targetScene === 'stary_mlyn') {
      this.engine.registerCustomScene(createStaryMlynScene({ isNight }));
    } else if (targetScene === 'trakt_kupiecki') {
      this.engine.registerCustomScene(createTraktKupieckiScene({ withHunt: false }));
    } else if (targetScene === 'lesniczowka') {
      this.engine.registerCustomScene(createLesniczowkaScene({ withHunt: false }));
    } else if (targetScene === 'ruiny_straznicy') {
      this.engine.registerCustomScene(createRuinyStraznicyScene({ withHunt: false }));
    } else if (targetScene === 'ostoja_zbojcow') {
      this.engine.registerCustomScene(createOstojaZbojcowScene({ withHunt: false }));
    } else if (targetScene === 'twierdza_graniczna') {
      this.engine.registerCustomScene(createTwierdzaGranicznaScene({ withHunt: false }));
    }
    this.engine.loadCustomScene(targetScene);
    if (targetScene === 'wilcza_nora') {
      this.engine.npcs.forEach((n) => {
        if (n.id.startsWith('enemy_wilk_')) {
          n.recipe.id = n.id;
          n.recipe.equipment.head = null;
          n.recipe.equipment.mainHand = null;
          n.recipe.equipment.offHand = null;
        }
      });
    }
    ostrzeAudio.setAmbience(
      targetScene === 'wilcza_nora' ||
        targetScene === 'ruiny_straznicy' ||
        targetScene === 'twierdza_graniczna' ||
        (targetScene === 'stary_mlyn' && isNight)
        ? 'creepy_forest'
        : targetScene === 'kamienna_przelecz' || targetScene === 'stary_mlyn'
          ? 'dawn'
          : targetScene === 'wilczy_brod'
            ? 'town'
            : 'forest'
    );
    this.syncHeroTo25D();
    this.refreshHubPanel();
  }

  public openTravelModal(): void {
    if (!this.ui) return;
    const currentLoc = this.engine.activeCustomSceneId ?? this.state.world.location;
    const destinations: Array<{
      id: string;
      name: string;
      subtitle: string;
      travelMinutes: number;
      isCurrent: boolean;
    }> = [];

    // Active story expeditions from Wilczy Bród
    if (this.state.quests.wilcza_nora === 'active' && !this.state.flags.nora_wykonana) {
      destinations.push({
        id: 'expedition:wilcza_nora',
        name: '⚔️ Wyprawa: Wilcza Nora',
        subtitle: 'Zlecenie Komendanta Wszebora — legowisko watahy w jarze.',
        travelMinutes: 90,
        isCurrent: false
      });
    }
    if (this.state.quests.eskorta_ostromira === 'active' && !this.state.flags.akt2_koniec) {
      destinations.push({
        id: 'expedition:eskorta_ostromira',
        name: '🛡️ Eskorta wozu na Kamienną Przełęcz',
        subtitle: 'Wyrusz z kupcem Ostromirem w eskorcie ku przełęczy.',
        travelMinutes: 120,
        isCurrent: false
      });
    }
    if (this.state.flags.akt2_koniec && !this.chapter1Completed) {
      destinations.push({
        id: 'expedition:finish_ch1',
        name: '⛰️ Kamienna Przełęcz (Koniec Aktu I)',
        subtitle: 'Przejdź przez przełęcz i zakończ Rozdział I.',
        travelMinutes: 60,
        isCurrent: false
      });
    }

    // Satellite locations unlocked by quests, discovery, or exploration
    // Filter visited locations strictly to navigable Act I scenes (exclude dead Prologue & combat-arena maps)
    const navigableAct1Scenes = new Set<string>([
      'wilczy_brod',
      'wilczy_las',
      'stary_mlyn',
      'trakt_kupiecki',
      'lesniczowka',
      'ruiny_straznicy',
      'ostoja_zbojcow',
      'twierdza_graniczna'
    ]);
    const candidateIds = new Set<string>(
      getVisitedOstrzeLocations(this.state)
        .map((l) => l.id)
        .filter((id) => navigableAct1Scenes.has(id))
    );
    if (this.isPlaceKnown('ostoja_zbojcow') || this.state.flags.komendant_byl) {
      candidateIds.add('ostoja_zbojcow');
    }
    if (this.isPlaceKnown('twierdza_graniczna') || this.state.flags.komendant_byl) {
      candidateIds.add('twierdza_graniczna');
    }
    if (
      this.isPlaceKnown('wilczy_las') ||
      this.state.quests.lek_dla_wrzoska === 'active' ||
      this.state.quests.zaginiony_pasterz_borek === 'active'
    ) {
      candidateIds.add('wilczy_las');
    }
    if (
      this.isPlaceKnown('stary_mlyn') ||
      this.state.quests.zboze_dla_mlyna === 'active' ||
      this.state.quests.swiatlo_w_mlynie === 'active'
    ) {
      candidateIds.add('stary_mlyn');
    }
    if (
      this.isPlaceKnown('trakt_kupiecki') ||
      this.state.quests.dlug_kupca === 'active' ||
      this.state.quests.kto_pyta_o_ocalalych === 'active'
    ) {
      candidateIds.add('trakt_kupiecki');
    }
    if (this.isPlaceKnown('lesniczowka') || this.state.quests.list_do_lesniczego === 'active') {
      candidateIds.add('lesniczowka');
    }
    if (
      this.isPlaceKnown('ruiny_straznicy') ||
      this.state.quests.zaginiony_pasterz_borek === 'active' ||
      this.state.quests.amulet_z_ruin === 'active'
    ) {
      candidateIds.add('ruiny_straznicy');
    }

    const satelliteMeta: Record<string, { name: string; subtitle: string; travelMinutes: number }> = {
      wilczy_las: { name: '🌲 Las Rubieży', subtitle: 'Polana ziół, ślady pasterza i drwal na pogórzu.', travelMinutes: 90 },
      stary_mlyn: { name: '⚙️ Stary Młyn nad Rzeką', subtitle: 'Młynarz Ostap, koło młyńskie i tajemnicze światło nocą.', travelMinutes: 35 },
      trakt_kupiecki: { name: '🛞 Trakt Kupiecki', subtitle: 'Wóz Ostromira, ognisko zwiadowców i wędrowcy.', travelMinutes: 180 },
      lesniczowka: { name: '🏡 Leśniczówka na Wschodzie', subtitle: 'Leśniczy, pomocnik Gniewosz i skrytka pod dębem.', travelMinutes: 240 },
      ruiny_straznicy: { name: '🏚️ Ruiny Strażnicy na Wzgórzu', subtitle: 'Stare mury, wartownik Czcibor i rumowisko.', travelMinutes: 180 },
      ostoja_zbojcow: { name: '🪓 Ostoja Zbójców', subtitle: 'Ukryty obóz herszta, kuchcik Gnat i tajna spiżarnia.', travelMinutes: 150 },
      twierdza_graniczna: { name: '🏰 Twierdza Graniczna', subtitle: 'Opuszczony fort celny, stary Mirosz i podziemna zbrojownia.', travelMinutes: 180 }
    };

    for (const id of candidateIds) {
      const meta = getOstrzeLocationMeta(id) ?? satelliteMeta[id];
      if (!meta) continue;
      destinations.push({
        id,
        name: meta.name,
        subtitle: meta.subtitle,
        travelMinutes: meta.travelMinutes,
        isCurrent: id === currentLoc
      });
    }

    const preRolledEncounters = new Map<string, OriginTravelEventDef | null>();
    this.ui.showTravelModal(
      destinations,
      (destId) => {
        if (destId === 'expedition:wilcza_nora') {
          this.startWilczaNoraQuest();
        } else if (destId === 'expedition:eskorta_ostromira') {
          this.startOstromirEscort();
        } else if (destId === 'expedition:finish_ch1') {
          this.requestFinishChapter1();
        } else {
          const hasPreRoll = preRolledEncounters.has(destId);
          this.startTravelTo(
            destId,
            hasPreRoll ? preRolledEncounters.get(destId) ?? null : undefined
          );
        }
      },
      undefined,
      {
        currentLocationId: currentLoc,
        onPreviewTravelEncounter: (destId) => {
          if (destId.startsWith('expedition:')) return null;
          const destMeta = getOstrzeLocationMeta(destId);
          const fromMeta = getOstrzeLocationMeta(currentLoc);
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

  public startTravelTo(destId: string, preRolledEncounter?: OriginTravelEventDef | null): void {
    const currentLoc = this.engine.activeCustomSceneId ?? this.state.world.location;
    if (destId === currentLoc) return;
    const dest = getOstrzeLocationMeta(destId);
    if (!dest) return;

    advanceMinutes(
      this.state,
      getEffectiveTravelMinutes(dest.travelMinutes, this.state, this.data),
      this.data
    );
    const encounter =
      preRolledEncounter !== undefined
        ? preRolledEncounter
        : rollOriginTravelEncounter(this.state, this.data, this.rng, currentLoc, destId);

    if (!encounter) {
      this.arriveAtLocation(destId);
      return;
    }

    this.handleTravelEvent(encounter, destId);
  }

  private handleTravelEvent(ev: OriginTravelEventDef, destId: string): void {
    runRoadTravelEncounter(ev, destId, {
      engine: this.engine,
      state: this.state,
      data: this.data,
      ui: this.ui ?? undefined,
      onSyncHero: () => this.syncHeroTo25D(),
      onArrive: (targetId) => this.arriveAtLocation(targetId),
      onStartCombat: (launch) => this.startTravelCombatEncounter(launch)
    });
  }

  private startTravelCombatEncounter(launch: RoadEncounterCombatLaunch): void {
    const { encounterId, scene: sc, destId, afterVictoryText, afterFleeText, onContinueSteps } =
      launch;
    const spawned = launchRoadEncounterCombatArena(this.engine, this.data, encounterId, sc);
    ostrzeAudio.setAmbience('forest');
    this.syncHeroTo25D();
    this.activeCombatStage = 'travel_encounter';
    this.pendingTravel = { destId, afterVictoryText, afterFleeText, onContinueSteps };
    this.ui?.setHubPanel(null);
    this.engine.addLog(`⚔️ ${sc.title ?? 'Zasadzka na trakcie'}!`, 'combat');
    if (spawned[0]) {
      this.engine.startCombatWithEnemy(spawned[0].id);
    }
    this.onUiRefresh?.();
  }

  private arriveAtLocation(destId: string): void {
    if (destId === 'wilczy_las') {
      this.enterWilczyLas(false, true);
      return;
    }
    if (destId === 'stary_mlyn') {
      this.enterStaryMlyn(true);
      return;
    }
    if (destId === 'trakt_kupiecki') {
      this.enterTraktKupiecki(false, true);
      return;
    }
    if (destId === 'lesniczowka') {
      this.enterLesniczowka(false, true);
      return;
    }
    if (destId === 'ruiny_straznicy') {
      this.enterRuinyStraznicy(false, true);
      return;
    }
    if (destId === 'ostoja_zbojcow') {
      this.enterOstojaZbojcow(false, true);
      return;
    }
    if (destId === 'twierdza_graniczna') {
      this.enterTwierdzaGraniczna(false, true);
      return;
    }
    const dest = getOstrzeLocationMeta(destId);
    if (!dest) return;
    this.state.world.location = destId;
    markOstrzeLocationVisited(this.state, destId);
    this.engine.loadCustomScene(destId);
    if (destId !== 'wilczy_brod') {
      const peaceful = this.engine.npcs.filter((n) => !n.combat?.isHostile);
      this.engine.npcs.length = 0;
      this.engine.npcs.push(...peaceful);
    }
    ostrzeAudio.setAmbience(dest.ambience);
    this.syncHeroTo25D();
    this.refreshHubPanel();
    this.engine.addLog(`🧭 Dotarłeś do: ${dest.name}.`, 'important');
    this.onAutoSave?.();
  }

  public refreshUiPanel(): void {
    this.refreshHubPanel();
  }

  public enterDefaultScene(): void {
    this.enterWilczyBrod();
  }
}
