import { describe, expect, it, vi } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createWirLysaSkalaScene } from '../src/game/maps/chapter6Maps';
import { BOSS_PROFILES, resolveBossArchetypeId } from '../src/game/rules/bossEncounters';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { resolveCampaignEpilogue } from '../src/game/rules/epilogueResolver';
import { Chapter6Director } from '../src/game/scenes/Chapter6Director';
import { renderEpilogueSlidesView } from '../src/game/ui/views/EpilogueSlidesView';

function makeAct6Hero() {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId: 'miecz',
      attributes: {
        sila: 6,
        zrecznosc: 6,
        krzepa: 5,
        bystrosc: 5,
        rozum: 6,
        oglada: 8,
        fart: 5
      },
      tagged: ['sieczna', 'wymowa', 'skradanie']
    },
    ORIGIN_DATA
  );
  state.vars.wola = 6;
  state.vars.dlug = 2;
  state.flags.cesarz_bunt = true;
  state.flags.epilog_proch_u = true;
  state.flags.epilog_kuznia_s = true;
  state.flags.bron_gwiazd_wykuta = true;
  return state;
}

describe('Akt VI — Wir na Łysej Skale, Boss Finałowy Istota & Slajdy Epilogów', () => {
  it('builds monumental 44x36 Wir arena with Boss #10 Istota zza Gwiazd and altar prop', () => {
    const scene = createWirLysaSkalaScene();
    expect(scene.id).toBe('wir_lysa_skala');
    expect(scene.map.width).toBe(44);
    expect(scene.map.height).toBe(36);
    expect(scene.actors?.some((a) => a.id === 'boss_istota_wir')).toBe(true);
    expect(scene.map.props.some((p) => p.id === 'wir_serce_bramy' && p.interactive)).toBe(true);

    expect(resolveBossArchetypeId('boss_istota_wir', 'Istota zza Gwiazd')).toBe('istota_wir');
    const boss = BOSS_PROFILES.istota_wir;
    expect(boss.phase2Name).toBeTruthy();
    expect(boss.primaryTelegraph).toBe('astral_rift');
  });

  it('resolves both canonical endings (Święty spokój & Cisza po wirze) reflecting Act IVc & Act V flags', () => {
    const state = makeAct6Hero();
    state.flags.istota_zginela = true;
    const spokoj = resolveCampaignEpilogue(state, ORIGIN_DATA);
    expect(spokoj.endingKind).toBe('swiety_spokoj');
    expect(spokoj.endingTitle).toBe('Święty spokój');
    expect(spokoj.slides).toHaveLength(5);
    expect(spokoj.stats.heroName).toBe('Mściwój');
    expect(spokoj.stats.wola).toBe(6);

    state.flags.istota_zginela = false;
    state.vars.wola = 1;
    state.vars.dlug = 5;
    const cisza = resolveCampaignEpilogue(state, ORIGIN_DATA);
    expect(cisza.endingKind).toBe('cisza_po_wirze');
    expect(cisza.endingTitle).toBe('Cisza po wirze');
    expect(cisza.slides[4].title).toBe('Cisza po wirze');
  });

  it('renders EpilogueSlidesView and navigates across all 5 slides to final stats & New Game controls', () => {
    const state = makeAct6Hero();
    const summary = resolveCampaignEpilogue(state, ORIGIN_DATA, 'swiety_spokoj');
    const handlers = new Map<string, () => void>();
    const root = {
      innerHTML: '',
      style: { display: '' },
      querySelector: (selector: string) => ({
        addEventListener: (_evt: string, fn: () => void) => {
          handlers.set(selector, fn);
        }
      })
    } as unknown as HTMLElement;

    const onNewGame = vi.fn();
    const onExportHeroKey = vi.fn();
    const onClose = vi.fn();

    renderEpilogueSlidesView({
      root,
      options: { summary, onNewGame, onExportHeroKey },
      onClose
    });

    expect(root.innerHTML).toContain('Epilog I');
    for (let i = 0; i < 4; i++) {
      handlers.get('[data-epilogue-next]')?.();
    }
    expect(root.innerHTML).toContain('Święty spokój');
    expect(root.innerHTML).toContain('data-epilogue-stats="true"');
    expect(root.innerHTML).toContain('Mściwój');

    handlers.get('[data-epilogue-export]')?.();
    expect(onExportHeroKey).toHaveBeenCalledTimes(1);

    handlers.get('[data-epilogue-newgame]')?.();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onNewGame).toHaveBeenCalledTimes(1);
  });

  it('completes campaign in Chapter6Director via both final boss victory and peaceful gate seal', () => {
    const engine = new OstrzeEngineState();
    const state = makeAct6Hero();
    const autoSaves = vi.fn();
    const ch6 = new Chapter6Director({
      engine,
      state,
      rng: createRng(6000),
      data: ORIGIN_DATA
    });
    ch6.onAutoSave = autoSaves;

    ch6.enterWirLysaSkala(true);
    expect(engine.activeCustomSceneId).toBe('wir_lysa_skala');
    expect(state.flags.akt6_autosave_przed_wirem).toBe(true);
    expect(autoSaves).toHaveBeenCalled();

    // Path A: Victory over final boss
    ch6.startFinalBossBattle();
    expect(ch6.activeCombatStage).toBe('wir_final_boss');
    ch6.handleCombatEnded('victory');
    expect(state.flags.istota_zginela).toBe(true);
    expect(state.flags.akt6_koniec).toBe(true);
    expect(ch6.chapter6Completed).toBe(true);
    expect(ch6.lastEpilogueSummary?.endingKind).toBe('swiety_spokoj');

    // Path B: Peaceful seal ("Cisza po wirze")
    ch6.releaseEntityPeacefully();
    expect(state.flags.istota_zginela).toBe(false);
    expect(ch6.lastEpilogueSummary?.endingKind).toBe('cisza_po_wirze');
  });
});
