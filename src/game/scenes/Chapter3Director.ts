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

export type Chapter3CombatStage =
  | 'none'
  | 'pole_szkla_fight'
  | 'krater_fight'
  | 'wrak_fight'
  | 'zapadlisko_fight'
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

export class Chapter3Director implements IChapterDirector {
  public readonly engine: OstrzeEngineState;
  public readonly data: OriginGameData;
  public readonly state: OstrzeGameState;
  public readonly rng: SeededRng;
  private ui: OstrzeModalUi | null;
  private readonly onUiRefresh?: () => void;

  public activeCombatStage: Chapter3CombatStage = 'none';
  public chapter3Completed = false;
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
    this.engine.registerCustomScene(createOstatniaStraznicaScene());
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
    const existing = this.state.inventory.items.find((i) => i.id === itemId);
    if (existing) existing.qty += qty;
    else this.state.inventory.items.push({ id: itemId, qty });
  }

  public enterDefaultScene(): void {
    this.enterObserwatorium(true);
  }

  public enterObserwatorium(showIntro = true): void {
    this.bindHooks();
    this.state.world.location = 'obserwatorium';
    markOstrzeLocationVisited(this.state, 'obserwatorium');
    this.engine.registerCustomScene(createObserwatoriumScene());
    this.engine.loadCustomScene('obserwatorium');
    ostrzeAudio.setAmbience('dawn');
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
    }
  }

  public enterLocation(locId: string, skipTimeAdvance = false): void {
    this.bindHooks();
    const target = CHAPTER3_SCENES.has(locId) ? locId : 'obserwatorium';
    const meta = getOstrzeLocationMeta(target);
    if (!skipTimeAdvance && meta && target !== this.state.world.location) {
      advanceMinutes(this.state, meta.travelMinutes, this.data);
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
      this.engine.registerCustomScene(createOstatniaStraznicaScene());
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
    this.syncHeroTo25D();
    this.refreshUiPanel();
  }

  public activateForDevTeleport(): void {
    this.bindHooks();
    this.registerChapter3Scenes();
  }

  public resetRuntimeState(): void {
    this.activeCombatStage = 'none';
    this.pendingTravel = null;
    this.chapter3Completed = false;
  }

  public restoreFromSave(sceneId: string): void {
    this.chapter3Completed = Boolean(this.state.flags.akt3b_koniec);
    this.enterLocation(CHAPTER3_SCENES.has(sceneId) ? sceneId : 'obserwatorium', true);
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
    if (loc === 'pole_szkla') this.activeCombatStage = 'pole_szkla_fight';
    else if (loc === 'krater_gwiazdy') this.activeCombatStage = 'krater_fight';
    else if (loc === 'wrak_maszyny') this.activeCombatStage = 'wrak_fight';
    else if (loc === 'zapadlisko_ciszy') this.activeCombatStage = 'zapadlisko_fight';
    else if (loc === 'rozbita_lodz') this.activeCombatStage = 'lodz_fight';
    else if (loc === 'ruiny_stacji') this.activeCombatStage = 'ruiny_stacji_boss';
    else if (loc === 'szczelina_odlamkow') this.activeCombatStage = 'szczelina_odlamkow_fight';
    else if (loc === 'krypta_astrolabium') this.activeCombatStage = 'krypta_astrolabium_fight';

    this.ui?.setHubPanel(null);
    this.engine.startCombatWithEnemy(enemyId);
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

    if (propId === 'obs_czeladna' || propId === 'obs_ognisko' || propId === 'os_ognisko') {
      this.restAtObservatory();
      return true;
    }

    if (propId === 'obs_altar_kuznia' || propId === 'obs_kuznia_brygidy') {
      this.forgeStarWeapon();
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

    if (propId === 'ps_crys_1' && this.ui && this.data.prologueDialogues.szklo) {
      const session = startOstrzeDialogue('szklo', this.state, this.data);
      this.ui.showDialogue(session, { onClosed: () => this.refreshUiPanel() });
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
      this.addItem('bandaz', 1);
      grantXp(this.state, 35, this.data);
      this.ui?.showToast('Przeszukano skrytkę (+28 gr, Bandaż, +35 XP)', 'success');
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
      }
    ]);
  }

  private restAtObservatory(): void {
    const ch = this.state.character;
    if (!ch) return;
    const stats = getStats(this.state, this.data);
    ch.hp = stats.derived.hpMax;
    waitUntilHour(this.state, 6, this.data);
    this.syncHeroTo25D();
    this.ui?.showToast('Odpocząłeś do świtu w Obserwatorium (pełne HP).', 'success');
    this.refreshUiPanel();
    this.onAutoSave?.();
  }

  public forgeStarWeapon(): void {
    if (this.state.flags.bron_gwiazd_wykuta) {
      this.ui?.showToast('Twoja broń z gwiezdnego metalu została już wykuta.', 'info');
      return;
    }
    if (!this.state.flags.krater_zbadany && !this.state.flags.stara_kopalnia_oczyszczona) {
      this.ui?.showToast('Najpierw zdobądź gwiezdną rudę w Kraterze Spadłej Gwiazdy!', 'info');
      return;
    }
    const isSpear = this.state.character?.classId === 'wlocznia';
    const forgedId = isSpear ? 'para_gwiazd_bogdana' : 'ostrze_gwiazd_bogdana';
    this.state.flags.bron_gwiazd_wykuta = true;
    this.addItem(forgedId, 1);
    const xp = grantXp(this.state, 100, this.data);
    this.engine.addLog(
      `⚒️ Wykuto legendarną broń z gwiezdnego metalu (${isSpear ? 'Para Gwiazd' : 'Ostrze Gwiazd'})! +100 XP (Poz. ${xp.newLevel}).`,
      'important'
    );
    this.ui?.showToast(
      `Wykuto: ${isSpear ? 'Para Gwiazd' : 'Ostrze Gwiazd'}! (Element setu Obserwatora)`,
      'gold'
    );
    this.syncHeroTo25D();
    this.onAutoSave?.();
  }

  public openTravelModal(): void {
    if (!this.ui) return;
    const currentLoc = this.engine.activeCustomSceneId ?? this.state.world.location;
    const preRolledEncounters = new Map<string, OriginTravelEventDef | null>();
    const destinations = [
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
    ]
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
      if (stage === 'pole_szkla_fight') this.state.flags.pole_szkla_oczyszczone = true;
      else if (stage === 'krater_fight') this.state.flags.krater_oczyszczony = true;
      else if (stage === 'wrak_fight') this.state.flags.wrak_oczyszczony = true;
      else if (stage === 'zapadlisko_fight') this.state.flags.zapadlisko_oczyszczone = true;
      else if (stage === 'lodz_fight') this.state.flags.lodz_oczyszczona = true;
      else if (stage === 'szczelina_odlamkow_fight') {
        this.state.flags.szczelina_odlamkow_oczyszczona = true;
        this.ui?.showToast('Szczelina oczyszczona! Otwórz skrzynię po nagrodę setową.', 'gold');
      } else if (stage === 'krypta_astrolabium_fight') {
        this.state.flags.krypta_astrolabium_oczyszczona = true;
        this.ui?.showToast('Krypta oczyszczona! Otwórz relikwiarz po nagrodę setową.', 'gold');
      } else if (stage === 'ruiny_stacji_boss') {
        this.chapter3Completed = true;
        this.state.flags.akt3b_koniec = true;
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
    const ponr = getChapterDescriptor('chapter3').pointOfNoReturn;
    if (!this.ui || !ponr || !this.onChapter3Completed) {
      this.onChapter3Completed?.();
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
        this.onChapter3Completed?.();
      },
      onCancel: () => {
        this.refreshUiPanel();
      }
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
        ? `${ch.name} · Poz. ${ch.level} · HP ${ch.hp}/${hpMax} · ${ch.money} gr · ${clockText}`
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
                onClick: () => this.forgeStarWeapon()
              }
            ]
          : [])
      ]
    });
  }
}
