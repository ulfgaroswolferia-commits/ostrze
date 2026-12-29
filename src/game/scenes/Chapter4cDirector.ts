import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import { registerChapter4bcData } from '../data/chapter4bcData';
import { ORIGIN_DATA } from '../data/originData';
import type { OriginGameData, OstrzeGameState } from '../data/originTypes';
import { createLochPodPalacemScene } from '../maps/chapter4bcMaps';
import { grantXp } from '../rules/character';
import type { SeededRng } from '../rules/dice';
import { getStats } from '../rules/stats';
import { clockOf, timeOfDay } from '../rules/time';
import { markOstrzeLocationVisited } from '../rules/travel';
import type { OstrzeModalUi } from '../ui/OstrzeModalUi';
import { startOstrzeDialogue } from '../rules/dialogueEngine';
import { removeHostileNpcs, requestChapterPointOfNoReturn } from './chapterDirectorHelpers';
import { ChapterRuntime } from './ChapterRuntime';
import { type IChapterDirector } from './chapterRegistry';

export type EmperorFateChoice = 'bunt' | 'zamach' | 'pekniecie';

export class Chapter4cDirector implements IChapterDirector {
  public readonly engine: OstrzeEngineState;
  public readonly data: OriginGameData;
  public readonly state: OstrzeGameState;
  public readonly rng: SeededRng;
  private ui: OstrzeModalUi | null;
  private readonly onUiRefresh?: () => void;
  private readonly runtime: ChapterRuntime;

  public chapter4cCompleted = false;
  public bossActive = false;

  public onSaveRequested?: () => void;
  public onLoadRequested?: () => void;
  public onAutoSave?: () => void;
  public onKeyRequested?: () => void;
  public onDefeatToPrologue?: () => void;
  public onChapter4cCompleted?: () => void;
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
    this.runtime = new ChapterRuntime({
      engine: this.engine,
      state: this.state,
      data: this.data,
      getUi: () => this.ui,
      onUiRefresh: this.onUiRefresh,
      onDefeatToPrologue: () => this.onDefeatToPrologue?.()
    });
    this.runtime.defineLocations([
      {
        id: 'loch_pod_palacem',
        createScene: () =>
          createLochPodPalacemScene({ bossDefeated: Boolean(this.state.flags.niespiacy_pokonany) }),
        ambience: 'dungeon',
        musicTheme: 'creepy'
      }
    ]);
    this.runtime.registerAllScenes();
  }

  private bindHooks(): void {
    this.runtime.bindEngineHooks({
      onNpcInteract: (npcId) => this.handleNpcInteract(npcId),
      onPropInteract: (propId) => this.handlePropInteract(propId),
      onCombatEnded: (outcome) => this.handleCombatEnded(outcome)
    });
  }

  private syncHeroTo25D(): void {
    this.runtime.syncHeroTo25D();
  }

  public enterDefaultScene(): void {
    this.enterLoch(true);
  }

  public enterLoch(showIntro = true): void {
    this.bindHooks();
    if (showIntro && (!this.state.quests.watek_loch || this.state.quests.watek_loch === 'none')) {
      this.state.quests.watek_loch = 'active';
    }
    this.runtime.enterLocation('loch_pod_palacem');
    this.refreshUiPanel();

    if (showIntro && this.ui && !this.state.flags.akt4c_intro_seen) {
      this.state.flags.akt4c_intro_seen = true;
      this.ui.showNarrative({
        title: 'Akt IVc — Loch pod pałacem',
        subtitle: 'Komora Ciszy i los cesarza',
        artId: 'loch_pod_palacem',
        text: 'Pod marmurem Pałacu cesarskiego kryje się najstarsza komora Ulfgrodu. Pokonaj Nieśpiącego, a następnie zdecyduj o losie cesarza przed przeprawą na wyspę Jarnowian.',
        buttonLabel: 'Wkrocz w mrok Lochu',
        onContinue: () => {
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
    }
  }

  public activateForDevTeleport(): void {
    this.bindHooks();
    this.runtime.registerAllScenes();
  }

  public resetRuntimeState(): void {
    this.bossActive = false;
    this.chapter4cCompleted = false;
  }

  public restoreFromSave(): void {
    this.chapter4cCompleted = Boolean(this.state.flags.akt4c_koniec);
    this.enterLoch(false);
  }

  /**
   * Records the canonical Emperor fate choice that feeds directly into Act VI Epilogue slides
   * (`akt6_epilog_cesarz_bunt` / `zamach` / `pekniecie`).
   */
  public resolveEmperorFate(choice: EmperorFateChoice): void {
    const alreadyResolved = Boolean(this.state.flags.akt4c_koniec);
    if (!alreadyResolved) {
      this.state.flags.cesarz_bunt = choice === 'bunt';
      this.state.flags.cesarz_zamach = choice === 'zamach';
      this.state.flags.cesarz_pekniecie = choice === 'pekniecie';
      // Record moral stance toward the Entity so Act V Hetman & Brama z Wiru branches unlock.
      const wola = this.state.vars.wola ?? 0;
      const dlug = this.state.vars.dlug ?? 0;
      this.state.flags.istota_wyrok = wola >= dlug + 2;
      this.state.flags.istota_przetarg = dlug >= wola + 2;
      this.state.flags.istota_zwloka = !this.state.flags.istota_wyrok && !this.state.flags.istota_przetarg;
      this.state.flags.akt4c_koniec = true;
      this.chapter4cCompleted = true;
      if (this.state.quests.watek_loch === 'active') {
        this.state.quests.watek_loch = 'completed';
        grantXp(this.state, 60, this.data);
      }
      const xp = grantXp(this.state, 260, this.data);
      this.engine.addLog(
        `👑 Rozstrzygnięto los cesarza (${choice})! Droga ku przeprawie na Jarnowo otwarta (+260 XP, Poz. ${xp.newLevel}).`,
        'important'
      );
      this.onAutoSave?.();
    }
    this.refreshUiPanel();
  }

  public requestSailToJarnowo(): void {
    if (!this.onChapter4cCompleted) {
      return;
    }
    requestChapterPointOfNoReturn({
      chapterId: 'chapter4c',
      state: this.state,
      data: this.data,
      ui: this.ui,
      onConfirmed: () => {
        this.onAutoSave?.();
        this.onChapter4cCompleted?.();
      },
      onCancelled: () => this.refreshUiPanel()
    });
  }

  private handleNpcInteract(npcId: string): boolean {
    const actor = this.engine.npcs.find((n) => n.id === npcId);
    if (!actor) return false;
    if (actor.combat?.isHostile && actor.combat.isAlive) {
      this.bossActive = true;
      this.ui?.setHubPanel(null);
      this.engine.startCombatWithEnemy(actor.id);
      return true;
    }
    return false;
  }

  private handlePropInteract(propId: string): boolean {
    if (propId === 'loch_tron_ciszy') {
      if (!this.state.flags.niespiacy_pokonany) {
        this.ui?.showToast('Najpierw pokonaj Nieśpiącego strzegącego Komory Ciszy!', 'info');
        return true;
      }
      if (this.state.flags.akt4c_koniec) {
        this.requestSailToJarnowo();
      } else {
        this.openEmperorFateChoice();
      }
      return true;
    }
    if (propId === 'loch_sarc') {
      if (this.state.flags.loch_sarc_zbadany) {
        this.ui?.showToast('Stary sarkofag dworski został już przebadany.', 'info');
        return true;
      }
      this.state.flags.loch_sarc_zbadany = true;
      this.state.vars.wola = (this.state.vars.wola ?? 0) + 1;
      const xp = grantXp(this.state, 60, this.data);
      this.ui?.showNarrative({
        title: 'Sarkofag Pierwszego Kanclerza',
        subtitle: 'Zapiski o pakcie z Istotą',
        artId: 'loch_pod_palacem',
        text: 'Pod kamienną płytą kryje się mosiężna tuba z pieczęcią sprzed stu lat: „Układ zza Gwiazd daje pokój za cenę ciszy. Kto przerwie pieczęć pod Pałacem, ten zdecyduje o losie Cesarstwa.” (+60 XP, +1 Wola)',
        buttonLabel: 'Idź dalej w głąb Lochu',
        onContinue: () => {
          this.syncHeroTo25D();
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
      this.engine.addLog(`📜 Odczytano zapiski z Sarkofagu Kanclerza (+60 XP, +1 Wola, Poz. ${xp.newLevel}).`, 'important');
      return true;
    }
    if (propId === 'loch_chest') {
      if (this.state.flags.loch_chest_looted) {
        this.ui?.showToast('Skarbiec pod Pałacem jest już pusty.', 'info');
        return true;
      }
      this.state.flags.loch_chest_looted = true;
      if (this.state.character) this.state.character.money += 80;
      grantXp(this.state, 70, this.data);
      this.ui?.showToast('Otwarto Skarbiec pod Pałacem (+80 gr, +70 XP)', 'gold');
      this.syncHeroTo25D();
      this.onAutoSave?.();
      return true;
    }
    return false;
  }

  private openEmperorFateChoice(): void {
    if (
      this.ui &&
      this.data.prologueDialogues.pelnomocnik &&
      !this.state.flags.dlg_loch_pelnomocnik_seen
    ) {
      this.state.flags.dlg_loch_pelnomocnik_seen = true;
      const session = startOstrzeDialogue('pelnomocnik', this.state, this.data);
      this.ui.showDialogue(session, {
        onClosed: () => {
          this.syncHeroTo25D();
          this.showEmperorFateBoard();
        }
      });
      return;
    }
    this.showEmperorFateBoard();
  }

  private presentFateResolutionNarrative(fate: 'bunt' | 'zamach' | 'pekniecie'): void {
    const storyId = `akt4c_cisza_${fate}`;
    const storyScene = this.data.story.scenes.find((s) => s.id === storyId);
    const fallbackTexts: Record<'bunt' | 'zamach' | 'pekniecie', string> = {
      bunt: 'Otwierasz podziemne kraty — z dziedzińca dobiega wrzawa zbuntowanego garnizonu. Noc płonących pochodni kończy rządy Cesarza.',
      zamach: 'Stal zamyka rozdział w całkowitej ciszy. Rankiem Ulfgród budzi się bez władcy, a dwór milczy o tym, co zaszło pod Pałacem.',
      pekniecie: 'Rdzeń pod Pałacem gaśnie — układ pęka od wewnątrz, a heroldowie ogłaszają naturalną śmierć Cesarza.'
    };
    const text = typeof storyScene?.text === 'string' && storyScene.text.trim() ? storyScene.text : fallbackTexts[fate];
    const openDebtEpilogueDialogue = (): void => {
      const debtDlgId = this.state.flags.istota_wyrok
        ? 'istota_dlug_wola'
        : this.state.flags.istota_przetarg
          ? 'istota_dlug_dlug'
          : 'istota_dlug_krotko';
      if (
        this.ui &&
        this.data.prologueDialogues[debtDlgId] &&
        !this.state.flags.akt4c_dlug_rozmowa_seen
      ) {
        this.state.flags.akt4c_dlug_rozmowa_seen = true;
        const session = startOstrzeDialogue(debtDlgId, this.state, this.data);
        this.ui.showDialogue(session, {
          onClosed: () => {
            this.syncHeroTo25D();
            this.onAutoSave?.();
            this.requestSailToJarnowo();
          }
        });
        return;
      }
      this.requestSailToJarnowo();
    };

    if (this.ui) {
      this.ui.showNarrative({
        title: `Loch pod Pałacem — ${fate === 'bunt' ? 'Bunt w Stolicy' : fate === 'zamach' ? 'Cichy Zamach' : 'Pęknięcie Układu'}`,
        subtitle: 'Droga ku wyspie Jarnowo (Akt V)',
        artId: 'loch_pod_palacem',
        text,
        buttonLabel: 'Wysłuchaj Istoty',
        onContinue: openDebtEpilogueDialogue
      });
    } else {
      this.requestSailToJarnowo();
    }
  }

  private showEmperorFateBoard(): void {
    if (!this.ui) {
      this.resolveEmperorFate('pekniecie');
      return;
    }
    this.ui.showNoticeBoard([
      {
        id: 'fate_bunt',
        title: '🔥 Bunt w Stolicy',
        author: 'Rozstrzygnięcie losu cesarza',
        reward: 'Flaga epilogu: Bunt w Ulfgrodzie',
        body: 'Otwierasz podziemne przejścia dla zbuntowanego garnizonu i ludu Ulfgrodu. Noc płonących pochodni kończy rządy cesarza.',
        actionLabel: 'Wybierz: Bunt',
        onAction: () => {
          this.resolveEmperorFate('bunt');
          this.presentFateResolutionNarrative('bunt');
        }
      },
      {
        id: 'fate_zamach',
        title: '🗡️ Cichy Zamach',
        author: 'Rozstrzygnięcie losu cesarza',
        reward: 'Flaga epilogu: Nóż w ciszy',
        body: 'Kierujesz ostrze prosto w serce reżimu bez rozlewu krwi na ulicach. Rankiem w Pałacu nikt nie przyznaje, co się stało.',
        actionLabel: 'Wybierz: Zamach',
        onAction: () => {
          this.resolveEmperorFate('zamach');
          this.presentFateResolutionNarrative('zamach');
        }
      },
      {
        id: 'fate_pekniecie',
        title: '⚖️ Pęknięcie Układu',
        author: 'Rozstrzygnięcie losu cesarza',
        reward: 'Flaga epilogu: Komunikat o naturalnej śmierci',
        body: 'Odcinasz cesarza od rdzenia i układu z Istotą. System rozsypuje się od środka, a dwór ogłasza naturalną śmierć władcy.',
        actionLabel: 'Wybierz: Pęknięcie',
        onAction: () => {
          this.resolveEmperorFate('pekniecie');
          this.presentFateResolutionNarrative('pekniecie');
        }
      }
    ]);
  }

  public handleCombatEnded(outcome: 'victory' | 'defeat' | 'fled'): void {
    this.engine.combatState.active = false;
    this.engine.combatState.participantIds = [];
    this.engine.combatState.activeTurnActorId = null;
    this.bossActive = false;

    if (outcome === 'defeat') {
      if (this.ui && this.onDefeatToPrologue) {
        this.ui.showNarrative({
          title: 'Poległeś w Lochu pod Pałacem',
          text: 'Nieśpiący zamknął za tobą wrota ciszy. Wracasz na początek Prologu.',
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

    if (outcome === 'victory') {
      removeHostileNpcs(this.engine);
      this.state.flags.niespiacy_pokonany = true;
      this.state.flags.loch_niespiacy_pokonany = true;
      this.state.flags.loch_straznik_progu_pokonany = true;
      this.state.flags.loch_szeptacz_pokonany = true;
      this.state.flags.loch_kustosz_kabli_pokonany = true;
      this.engine.addLog('🏆 Nieśpiący pokonany! Podejdź do Komory Ciszy, aby rozstrzygnąć los cesarza.', 'important');
      this.ui?.showToast('Nieśpiący pokonany! Zdecyduj o losie cesarza.', 'gold');
    } else if (outcome === 'fled') {
      this.engine.addLog('🏃 Wycofałeś się w głąb korytarza — Nieśpiący nadal strzeże Komory Ciszy.', 'info');
      this.ui?.showToast('Nieśpiący nadal blokuje Komorę Ciszy — przygotuj się i wróć do walki.', 'info');
    }

    this.syncHeroTo25D();
    this.refreshUiPanel();
    this.onAutoSave?.();
  }

  public refreshUiPanel(): void {
    if (!this.ui) return;
    if (this.state.world.location !== 'loch_pod_palacem') {
      this.ui.setHubPanel(null);
      return;
    }

    const ch = this.state.character;
    const hpMax = ch ? getStats(this.state, this.data).derived.hpMax : 0;
    const c = clockOf(this.state.time.minutes);
    const tod = timeOfDay(this.state.time.minutes, this.data.rules);
    const clockText = `Dzień ${c.day}, ${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')} (${tod})`;

    this.ui.setHubPanel({
      title: 'Loch pod pałacem (Akt IVc)',
      statusLine: ch
        ? `${ch.name} · Poz. ${ch.level} · HP ${ch.hp}/${hpMax} · ${ch.money} gr · ${clockText}`
        : clockText,
      questsLine: this.state.flags.akt4c_koniec
        ? 'Los cesarza rozstrzygnięty — wyrusz na przeprawę ku Jarnowu (Akt V).'
        : this.state.flags.niespiacy_pokonany
          ? 'Nieśpiący pokonany — rozstrzygnij los cesarza w Komorze Ciszy.'
          : 'Pokonaj Nieśpiącego strzegącego Komory Ciszy pod Pałacem.',
      actions: [
        ...(this.state.flags.akt4c_koniec && this.onChapter4cCompleted
          ? [
              {
                id: 'ch4c_sail_jarnowo',
                label: '⛵ Wypłyń na Jarnowo (Akt V)',
                onClick: () => this.requestSailToJarnowo()
              }
            ]
          : this.state.flags.niespiacy_pokonany
            ? [
                {
                  id: 'ch4c_fate',
                  label: '👑 Rozstrzygnij los cesarza',
                  onClick: () => this.openEmperorFateChoice()
                }
              ]
            : [])
      ]
    });
  }
}
