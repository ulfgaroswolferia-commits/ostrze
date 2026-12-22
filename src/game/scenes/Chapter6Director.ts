import type { OstrzeEngineState } from '../../engine-bridge/OstrzeEngineState';
import { ostrzeAudio } from '../audio/ostrzeAudio';
import { ORIGIN_DATA } from '../data/originData';
import type { OriginGameData, OstrzeGameState } from '../data/originTypes';
import { createWirLysaSkalaScene } from '../maps/chapter6Maps';
import { grantXp } from '../rules/character';
import type { SeededRng } from '../rules/dice';
import { startOstrzeDialogue } from '../rules/dialogueEngine';
import {
  resolveCampaignEpilogue,
  type CampaignEndingKind,
  type CampaignFinaleSummary
} from '../rules/epilogueResolver';
import { getStats } from '../rules/stats';
import { clockOf, timeOfDay } from '../rules/time';
import { getOstrzeLocationMeta, markOstrzeLocationVisited } from '../rules/travel';
import type { OstrzeModalUi } from '../ui/OstrzeModalUi';
import { removeHostileNpcs } from './chapterDirectorHelpers';
import type { IChapterDirector } from './chapterRegistry';

export type Chapter6CombatStage = 'none' | 'wir_final_boss';

export const CHAPTER6_SCENES = new Set(['wir_lysa_skala']);

export class Chapter6Director implements IChapterDirector {
  public readonly engine: OstrzeEngineState;
  public readonly data: OriginGameData;
  public readonly state: OstrzeGameState;
  public readonly rng: SeededRng;
  private ui: OstrzeModalUi | null;
  private readonly onUiRefresh?: () => void;

  public activeCombatStage: Chapter6CombatStage = 'none';
  public chapter6Completed = false;
  public vortexCoilBoostActive = false;
  public lastEpilogueSummary: CampaignFinaleSummary | null = null;

  public onSaveRequested?: () => void;
  public onLoadRequested?: () => void;
  public onAutoSave?: () => void;
  public onKeyRequested?: () => void;
  public onDefeatToPrologue?: () => void;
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

    this.registerChapter6Dialogues();
    this.registerScenes();
  }

  private registerChapter6Dialogues(): void {
    const wola = this.state.vars.wola ?? 0;
    const dlug = this.state.vars.dlug ?? 0;
    const axisEcho =
      wola >= dlug + 2
        ? 'Twoja Wola jest twarda jak krzemień — nie dałeś się złamać cudzym przysięgom.'
        : dlug >= wola + 2
          ? 'Niesiesz na barkach cały ciężar Długu i pamięć każdego, kto został za tobą.'
          : 'Twoja Wola i twój Dług stoją w równowadze — żaden z nich jeszcze nie przeważył.';
    const weaponEcho = this.state.flags.bron_gwiazd_wykuta
      ? 'Przyniosłeś ostrze wykute z mojego własnego odłamka.'
      : 'Stanąłeś tu bez wykutego gwiezdnego ostrza, polegając wyłącznie na własnych rękach.';

    this.data.prologueDialogues.akt6_wir_konfrontacja = {
      id: 'akt6_wir_konfrontacja',
      portrait: 'portret_istota',
      start: 'start',
      nodes: {
        start: {
          speaker: 'Istota zza Gwiazd',
          text: `„${weaponEcho} ${axisEcho} Na progu Łysej Skały nie ma już trzeciej drogi — albo przetniesz tę więź siłą Woli, albo pozwolisz mi odejść i zamkniesz Bramę w ciszy.”`,
          options: [
            {
              text: '„Czym był Dług, którym spętałaś tych ludzi?”',
              goto: 'dlug_pytanie'
            },
            {
              text: '„Spłacam dług ostrzem. Nie wyjdziesz stąd żywa!” [Walka — Święty spokój]',
              actions: this.state.flags.akt6_konfrontacja_wola_przyznana
                ? [{ setFlag: 'akt6_wybor_walka' }]
                : [{ setFlag: 'akt6_wybor_walka' }, { setFlag: 'akt6_konfrontacja_wola_przyznana', addVar: { wola: 1 } }]
            },
            {
              text: '„Zamykam Bramę bez rozlewu krwi. Odejdź za gwiazdy.” [Cisza po wirze]',
              actions: [{ setFlag: 'akt6_wybor_cisza', addVar: { dlug: 1 } }]
            }
          ]
        },
        dlug_pytanie: {
          speaker: 'Istota zza Gwiazd',
          text: '„Każdy, kto podniósł broń z czarnego szkła, podpisał rachunek. Ty jeden dotarłeś aż tutaj, by go zamknąć. Wybieraj: krew i Święty Spokój, czy Cisza po Wirze.”',
          options: [
            {
              text: '„Staję do walki — niech zamilknie na zawsze!” [Walka — Święty spokój]',
              actions: this.state.flags.akt6_konfrontacja_wola_przyznana
                ? [{ setFlag: 'akt6_wybor_walka' }]
                : [{ setFlag: 'akt6_wybor_walka' }, { setFlag: 'akt6_konfrontacja_wola_przyznana', addVar: { wola: 1 } }]
            },
            {
              text: '„Nie będę więcej zabijać za cudze sprawy. Zamykam Bramę.” [Cisza po wirze]',
              actions: [{ setFlag: 'akt6_wybor_cisza' }]
            }
          ]
        }
      }
    };
  }

  private registerScenes(): void {
    this.engine.registerCustomScene(
      createWirLysaSkalaScene({ bossDefeated: Boolean(this.state.flags.akt6_koniec) })
    );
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

  public enterDefaultScene(): void {
    this.enterWirLysaSkala(true);
  }

  public enterWirLysaSkala(showIntro = true): void {
    this.bindHooks();
    this.state.world.location = 'wir_lysa_skala';
    markOstrzeLocationVisited(this.state, 'wir_lysa_skala');
    if (showIntro && !this.state.quests.watek_wir) {
      this.state.quests.watek_wir = 'active';
    }
    this.engine.registerCustomScene(
      createWirLysaSkalaScene({ bossDefeated: Boolean(this.state.flags.akt6_koniec) })
    );
    this.engine.loadCustomScene('wir_lysa_skala');
    ostrzeAudio.setAmbience('void_vortex');
    ostrzeAudio.setMusicTheme('vortex_finale');
    this.syncHeroTo25D();
    this.refreshUiPanel();

    // Canonical "Przed Wirem" auto-save on first entry (skip during save-restore)
    if (showIntro && !this.state.flags.akt6_autosave_przed_wirem) {
      this.state.flags.akt6_autosave_przed_wirem = true;
      this.engine.addLog('💾 Auto-zapis: „Przed Wirem” — ostatni próg przed finałem.', 'important');
      this.onAutoSave?.();
    }

    if (showIntro && this.ui && !this.state.flags.akt6_intro_seen) {
      this.state.flags.akt6_intro_seen = true;
      const introScene = this.data.story.scenes.find((s) => s.id === 'akt6_wejscie');
      this.ui.showNarrative({
        title: 'Akt VI — Wir na Łysej Skale',
        subtitle: 'Ostateczna konfrontacja: Istota, Dług i Wola',
        artId: 'wir_lysa_skala',
        text:
          typeof introScene?.text === 'string'
            ? introScene.text
            : 'Na szczycie Łysej Skały nie ma już wiatru — tylko zimny, nieruchomy krąg błękitnego światła. Pośrodku kamiennego ołtarza czeka Istota zza Gwiazd. Możesz stanąć z nią do ostatecznej walki o Święty Spokój albo zamknąć Bramę bez rozlewu krwi i odejść w Ciszę po Wirze.',
        buttonLabel: 'Wejdź w krąg Wiru',
        onContinue: () => {
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
    }
  }

  public enterLocation(locId: string, _skipTimeAdvance = false): void {
    const target = CHAPTER6_SCENES.has(locId) ? locId : 'wir_lysa_skala';
    if (target === 'wir_lysa_skala') {
      this.enterWirLysaSkala(false);
    }
  }

  public activateForDevTeleport(): void {
    this.bindHooks();
    this.registerChapter6Dialogues();
    this.registerScenes();
  }

  public resetRuntimeState(): void {
    this.activeCombatStage = 'none';
    this.chapter6Completed = false;
    this.vortexCoilBoostActive = false;
    this.lastEpilogueSummary = null;
  }

  public restoreFromSave(sceneId: string): void {
    this.chapter6Completed = Boolean(this.state.flags.akt6_koniec);
    this.vortexCoilBoostActive = Boolean(this.state.flags.ch6_vortex_coil_boost_ready);
    this.enterLocation(CHAPTER6_SCENES.has(sceneId) ? sceneId : 'wir_lysa_skala', true);
  }

  public startFinalBossBattle(): void {
    const boss =
      this.engine.npcs.find((n) => n.id === 'boss_istota_wir' && n.combat?.isAlive) ??
      this.engine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive);
    if (!boss) {
      this.openEpilogueSlides(this.state.flags.istota_zginela ? 'swiety_spokoj' : 'cisza_po_wirze');
      return;
    }
    this.activeCombatStage = 'wir_final_boss';
    ostrzeAudio.playVortexPulseSfx(1.2);
    this.ui?.setHubPanel(null);
    this.engine.addLog('🌀 Stajesz naprzeciw Istoty zza Gwiazd! Ostateczna bitwa o losy Wiru!', 'combat');
    this.engine.startCombatWithEnemy(boss.id);
    if (this.vortexCoilBoostActive && this.engine.player.combat) {
      this.vortexCoilBoostActive = false;
      this.state.flags.ch6_vortex_coil_boost_ready = false;
      this.engine.player.combat.ap = Math.min(
        this.engine.player.combat.maxAp + 2,
        this.engine.player.combat.ap + 2
      );
      this.engine.addLog('⚡ Energia Hali Cewek wzmacnia Ostrze w 1. turze finału (+2 AP)!', 'important');
    }
  }

  /**
   * Alternative non-violent / reconciliation ending: release Istota and seal the Gate ("Cisza po wirze").
   */
  public releaseEntityPeacefully(): void {
    this.activeCombatStage = 'none';
    this.state.flags.istota_zginela = false;
    this.state.flags.istota_uciekla = true;
    this.state.flags.akt6_wybor_cisza = true;
    this.state.flags.akt6_koniec = true;
    this.state.quests.watek_wir = 'completed';
    this.chapter6Completed = true;

    for (let i = this.engine.npcs.length - 1; i >= 0; i--) {
      if (this.engine.npcs[i].combat?.isHostile) {
        this.engine.npcs.splice(i, 1);
      }
    }

    const xp = grantXp(this.state, 350, this.data);
    this.engine.addLog(
      `🌌 Brama Wiru domyka się bez rozlewu krwi. Istota znika za zasłoną gwiazd (+350 XP, Poz. ${xp.newLevel}).`,
      'important'
    );
    this.syncHeroTo25D();
    this.onAutoSave?.();
    this.openEpilogueSlides('cisza_po_wirze');
  }

  public openEpilogueSlides(overrideEnding?: CampaignEndingKind): CampaignFinaleSummary {
    const summary = resolveCampaignEpilogue(this.state, this.data, overrideEnding);
    this.lastEpilogueSummary = summary;
    this.ui?.showEpilogueSlides({
      summary,
      onExportHeroKey: this.onExportHeroKey,
      onNewGame: this.onNewGame,
      onClose: () => this.refreshUiPanel()
    });
    return summary;
  }

  public openFinalConfrontationDialogue(): void {
    this.registerChapter6Dialogues();
    if (!this.ui || !this.data.prologueDialogues.akt6_wir_konfrontacja) {
      this.startFinalBossBattle();
      return;
    }
    this.state.flags.akt6_wybor_walka = false;
    this.state.flags.akt6_wybor_cisza = false;
    const session = startOstrzeDialogue('akt6_wir_konfrontacja', this.state, this.data);
    this.ui.showDialogue(session, {
      onClosed: () => {
        this.syncHeroTo25D();
        if (this.state.flags.akt6_wybor_cisza) {
          this.releaseEntityPeacefully();
        } else if (this.state.flags.akt6_wybor_walka) {
          this.startFinalBossBattle();
        } else {
          this.refreshUiPanel();
        }
      }
    });
  }

  private handleNpcInteract(npcId: string): boolean {
    const actor = this.engine.npcs.find((n) => n.id === npcId);
    if (!actor) return false;

    if (actor.id === 'boss_istota_wir' && actor.combat?.isAlive && this.ui && !this.state.flags.dlg_akt6_istota_seen) {
      this.state.flags.dlg_akt6_istota_seen = true;
      this.state.flags.istota_rozmowa_odbyta = true;
      this.openFinalConfrontationDialogue();
      return true;
    }

    if (actor.combat?.isHostile && actor.combat.isAlive) {
      this.activeCombatStage = 'wir_final_boss';
      this.ui?.setHubPanel(null);
      this.engine.startCombatWithEnemy(actor.id);
      if (this.vortexCoilBoostActive && this.engine.player.combat) {
        this.vortexCoilBoostActive = false;
        this.state.flags.ch6_vortex_coil_boost_ready = false;
        this.engine.player.combat.ap = Math.min(
          this.engine.player.combat.maxAp + 2,
          this.engine.player.combat.ap + 2
        );
        this.engine.addLog('⚡ Energia Hali Cewek wzmacnia Ostrze w 1. turze finału (+2 AP)!', 'important');
      }
      return true;
    }
    return false;
  }

  private handlePropInteract(propId: string): boolean {
    if (propId === 'wir_serce_bramy') {
      ostrzeAudio.playVortexPulseSfx(1.0);
      if (this.state.flags.akt6_koniec) {
        this.openEpilogueSlides(this.state.flags.istota_zginela ? 'swiety_spokoj' : 'cisza_po_wirze');
        return true;
      }
      if (this.ui) {
        this.openFinalConfrontationDialogue();
      } else {
        this.releaseEntityPeacefully();
      }
      return true;
    }

    if (propId === 'wir_galeria_lustr') {
      if (this.state.flags.wir_prog_lustra) {
        this.ui?.showToast('Galeria Lustr ucichła — zachowałeś pamięć szlaku.', 'info');
        return true;
      }
      this.state.flags.wir_prog_lustra = true;
      this.state.flags.wir_galeria_lustr_pokonany = true;
      ostrzeAudio.playStarGlassShatterSfx(1.1);
      this.state.vars.wola = (this.state.vars.wola ?? 0) + 1;
      const xp = grantXp(this.state, 80, this.data);
      this.ui?.showNarrative({
        title: 'Próg I: Galeria Lustr',
        subtitle: 'Odbicia z Pogórza, Głuszu, Obserwatorium i Ulfgrodu',
        artId: 'krater_gwiazdy',
        text: 'W gładkich taflach widzisz twarze tych, których spotkałeś na szlaku — Mistrza Gnieworada, Hieronima, Dobromiłę, Smyka. Lustra pękają, gdy zamiast uciekać, patrzysz prosto w swoje odbicie (+80 XP, +1 Wola).',
        buttonLabel: 'Idź ku Hali Cewek',
        onContinue: () => {
          this.syncHeroTo25D();
          this.refreshUiPanel();
          this.onAutoSave?.();
        }
      });
      this.engine.addLog(`🪞 Przekroczono Próg I: Galeria Lustr (+80 XP, +1 Wola, Poz. ${xp.newLevel}).`, 'important');
      return true;
    }

    if (propId === 'wir_hala_cewek') {
      if (this.state.flags.wir_prog_cewki) {
        this.ui?.showToast('Hala Cewek została już rozbrojona.', 'info');
        return true;
      }
      this.state.flags.wir_prog_cewki = true;
      this.state.flags.wir_hala_cewek_pokonany = true;
      this.state.flags.ch6_vortex_coil_boost_ready = true;
      ostrzeAudio.playVortexPulseSfx(0.95);
      this.vortexCoilBoostActive = true;
      const xp = grantXp(this.state, 90, this.data);
      this.ui?.showToast('⚡ Hala Cewek rozbrojona! (+90 XP, +2 AP w 1. turze finałowej walki)', 'gold');
      this.engine.addLog(`⚡ Przekroczono Próg II: Hala Cewek (+90 XP, Poz. ${xp.newLevel}).`, 'important');
      this.syncHeroTo25D();
      this.refreshUiPanel();
      this.onAutoSave?.();
      return true;
    }

    if (propId === 'wir_pomost_wiru') {
      if (this.state.flags.wir_prog_pomost) {
        this.ui?.showToast('Pomost Wiru jest już otwarty — przed tobą Serce Bramy.', 'info');
        return true;
      }
      this.state.flags.wir_prog_pomost = true;
      this.state.flags.wir_pomost_wiru_pokonany = true;
      ostrzeAudio.playVortexPulseSfx(1.05);
      this.state.vars.wola = (this.state.vars.wola ?? 0) + 1;
      const ch = this.state.character;
      if (ch) {
        const hpMax = getStats(this.state, this.data).derived.hpMax;
        ch.hp = hpMax;
      }
      const xp = grantXp(this.state, 100, this.data);
      this.ui?.showToast('🌀 Pomost Wiru przebyty! Pełne HP, +1 Wola, +100 XP.', 'gold');
      this.engine.addLog(`🌀 Przekroczono Próg III: Pomost Wiru (Pełne HP, +1 Wola, +100 XP, Poz. ${xp.newLevel}).`, 'important');
      this.syncHeroTo25D();
      this.refreshUiPanel();
      this.onAutoSave?.();
      return true;
    }

    if (propId === 'wir_oil') {
      if (this.state.flags.wir_oil_used) {
        this.ui?.showToast('Stara amfora z ogniem jest już pusta.', 'info');
        return true;
      }
      this.state.flags.wir_oil_used = true;
      const ch = this.state.character;
      if (ch) {
        const hpMax = getStats(this.state, this.data).derived.hpMax;
        ch.hp = Math.min(hpMax, ch.hp + 18);
      }
      this.state.vars.wola = (this.state.vars.wola ?? 0) + 1;
      this.engine.addLog('🔥 Ogrzałeś dłonie przy ogniu przodków (+18 HP, +1 Wola).', 'important');
      this.ui?.showToast('Ogień przodków: +18 HP, +1 Wola', 'gold');
      this.syncHeroTo25D();
      this.refreshUiPanel();
      return true;
    }

    return false;
  }

  public openTravelModal(): void {
    if (!this.ui) return;
    const meta = getOstrzeLocationMeta('wir_lysa_skala');
    this.ui.showTravelModal(
      meta
        ? [
            {
              id: meta.id,
              name: meta.name,
              subtitle: meta.subtitle,
              travelMinutes: 0,
              isCurrent: true
            }
          ]
        : [],
      () => {
        this.refreshUiPanel();
      },
      undefined,
      {
        currentLocationId: 'wir_lysa_skala'
      }
    );
  }

  public handleCombatEnded(outcome: 'victory' | 'defeat' | 'fled'): void {
    this.engine.combatState.active = false;
    this.engine.combatState.participantIds = [];
    this.engine.combatState.activeTurnActorId = null;

    if (outcome === 'defeat') {
      this.activeCombatStage = 'none';
      if (this.ui && this.onDefeatToPrologue) {
        this.ui.showNarrative({
          title: 'Pochłonięty przez Wir',
          text: 'Błękitne światło Łysej Skały zgasło nad tobą. Wracasz na początek Prologu.',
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

    if (outcome === 'victory' && stage === 'wir_final_boss') {
      removeHostileNpcs(this.engine);
      this.state.flags.istota_zginela = true;
      this.state.flags.akt6_koniec = true;
      this.state.quests.watek_wir = 'completed';
      this.chapter6Completed = true;
      const xp = grantXp(this.state, 500, this.data);
      this.engine.addLog(
        `🏆 Istota zza Gwiazd pokonana! Wir na Łysej Skale zamilkł na zawsze (+500 XP, Poz. ${xp.newLevel}).`,
        'important'
      );
      this.syncHeroTo25D();
      this.onAutoSave?.();
      this.openEpilogueSlides('swiety_spokoj');
      return;
    }

    this.syncHeroTo25D();
    this.refreshUiPanel();
    this.onAutoSave?.();
  }

  public refreshUiPanel(): void {
    if (!this.ui) return;
    if (!CHAPTER6_SCENES.has(this.state.world.location)) {
      this.ui.setHubPanel(null);
      return;
    }

    const ch = this.state.character;
    const hpMax = ch ? getStats(this.state, this.data).derived.hpMax : 0;
    const c = clockOf(this.state.time.minutes);
    const tod = timeOfDay(this.state.time.minutes, this.data.rules);
    const clockText = `Dzień ${c.day}, ${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')} (${tod})`;
    const finished = Boolean(this.state.flags.akt6_koniec);

    this.ui.setHubPanel({
      title: 'Wir na Łysej Skale (Akt VI — Finał)',
      statusLine: ch
        ? `${ch.name} · Poz. ${ch.level} · HP ${ch.hp}/${hpMax} · Wola ${this.state.vars.wola ?? 0} / Dług ${this.state.vars.dlug ?? 0} · ${clockText}`
        : clockText,
      questsLine: finished
        ? 'Kampania zakończona — możesz ponownie obejrzeć ilustrowaną kronikę epilogów.'
        : 'Ostateczny wybór: stań do walki z Istotą o Święty Spokój lub zamknij Bramę Wiru w Ciszy.',
      actions: [
        ...(finished
          ? [
              {
                id: 'ch6_epilogue',
                label: '📜 Obejrzyj Slajdy Epilogów',
                onClick: () =>
                  this.openEpilogueSlides(
                    this.state.flags.istota_zginela ? 'swiety_spokoj' : 'cisza_po_wirze'
                  )
              }
            ]
          : [
              {
                id: 'ch6_fight_boss',
                label: '⚔️ Walcz z Istotą (Święty spokój)',
                onClick: () => this.startFinalBossBattle()
              },
              {
                id: 'ch6_release',
                label: '🌌 Zamknij Wir bez walki (Cisza po wirze)',
                onClick: () => this.releaseEntityPeacefully()
              }
            ]),
        {
          id: 'ch6_map',
          label: '🗺️ Kronika Świata [M]',
          onClick: () => this.openTravelModal()
        }
      ]
    });
  }
}
