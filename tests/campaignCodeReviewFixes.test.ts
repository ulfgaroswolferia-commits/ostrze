import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { resolveCampaignEpilogue } from '../src/game/rules/epilogueResolver';
import { Chapter3Director } from '../src/game/scenes/Chapter3Director';
import { Chapter4aDirector } from '../src/game/scenes/Chapter4aDirector';
import { Chapter4bDirector } from '../src/game/scenes/Chapter4bDirector';
import { Chapter4cDirector } from '../src/game/scenes/Chapter4cDirector';
import { Chapter5Director } from '../src/game/scenes/Chapter5Director';
import { Chapter6Director } from '../src/game/scenes/Chapter6Director';
import { renderEpilogueSlidesView } from '../src/game/ui/views/EpilogueSlidesView';

function makeHero() {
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
  return state;
}

describe('Campaign Code Review Regression Fixes (Standards + Spec)', () => {
  it('prevents Act IVc soft-lock when fleeing from Nieśpiący and preserves hostile NPCs on flee in Acts III–V', () => {
    // Act IVc: fleeing must keep boss_niespiacy on scene!
    const engine4c = new OstrzeEngineState();
    const state4c = makeHero();
    const ch4c = new Chapter4cDirector({ engine: engine4c, state: state4c, rng: createRng(1) });
    ch4c.enterLoch(false);
    expect(engine4c.npcs.some((n) => n.combat?.isHostile)).toBe(true);
    ch4c.handleCombatEnded('fled');
    expect(state4c.flags.niespiacy_pokonany).toBeFalsy();
    expect(engine4c.npcs.some((n) => n.combat?.isHostile)).toBe(true);
    ch4c.handleCombatEnded('victory');
    expect(state4c.flags.niespiacy_pokonany).toBe(true);
    expect(engine4c.npcs.some((n) => n.combat?.isHostile)).toBe(false);

    // Act V: fleeing side-quest dungeon keeps guards alive so set chest cannot be bypassed
    const engine5 = new OstrzeEngineState();
    const state5 = makeHero();
    const ch5 = new Chapter5Director({ engine: engine5, state: state5, rng: createRng(2) });
    ch5.enterLocation('jaskinia_szypra', true);
    expect(engine5.npcs.some((n) => n.combat?.isHostile)).toBe(true);
    ch5.handleCombatEnded('fled');
    expect(engine5.npcs.some((n) => n.combat?.isHostile)).toBe(true);
  });

  it('activates Act III glass resonance buff and supports forging the raw star-metal weapon variant', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero();
    state.flags.krater_zbadany = true;
    const ch3 = new Chapter3Director({ engine, state, rng: createRng(3) });
    ch3.enterLocation('pole_szkla', true);

    const wolaBefore = state.vars.wola ?? 0;
    ch3.activateGlassResonance();
    expect(ch3.glassResonanceActive).toBe(true);
    expect(state.vars.wola).toBe(wolaBefore + 1);

    ch3.forgeStarWeapon('surowe');
    expect(state.flags.bron_gwiazd_wykuta).toBe(true);
    expect(state.flags.bron_gwiazd_surowa).toBe(true);
    expect(state.inventory.items.some((i) => i.id === 'ostrze_gwiazd_surowe')).toBe(true);
  });

  it('applies real dazedHeadTurns debuff to hostile enemies on Act IVa powder smoke cover', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero();
    const ch4a = new Chapter4aDirector({ engine, state, rng: createRng(4) });
    ch4a.enterLocation('przeprawa_szarej', true);
    const hostiles = engine.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
    expect(hostiles.length).toBeGreaterThan(0);

    ch4a.triggerPowderSmokeCover();
    expect(ch4a.powderSmokeActive).toBe(true);
    expect(ch4a.powderSmokeTurns).toBe(2);
    for (const enemy of hostiles) {
      expect(enemy.combat?.dazedHeadTurns).toBeGreaterThanOrEqual(2);
    }
  });

  it('respects stealth [C] / hidden insignia in Act IVb patrol alert system', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero();
    const ch4b = new Chapter4bDirector({ engine, state, rng: createRng(5) });
    ch4b.enterLocation('koszary', true);
    const enemy = engine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive);
    expect(enemy).toBeDefined();

    // With hidden insignia -> alert stays 0
    state.flags.ukryte_insygnia = true;
    engine.onNpcInteract?.(enemy!.id);
    expect(ch4b.patrolAlertLevel).toBe(0);

    // Without stealth or insignia -> alert rises
    state.flags.ukryte_insygnia = false;
    engine.isStealthActive = false;
    engine.onNpcInteract?.(enemy!.id);
    expect(ch4b.patrolAlertLevel).toBe(1);
  });

  it('registers Act VI Dług vs Wola dialogue and renders complete Epilogue branches + boss/achievement stats', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero();
    state.flags.basior_pokonany = true;
    state.flags.herszt_pokonany = true;
    state.flags.niespiacy_pokonany = true;
    state.flags.straznik_szkla_pokonany = true;
    state.flags.przeprawa_oczyszczona = true;
    state.flags.studnia_oczyszczona = true;
    state.flags.wojna_ranni_wszyscy = true;
    state.flags.sojusz_dezerter = true;
    state.flags.akt3b_koniec = true;
    state.flags.istota_zginela = true;
    state.flags.akt6_koniec = true;

    const ch6 = new Chapter6Director({ engine, state, rng: createRng(6) });
    expect(ch6.data.prologueDialogues.akt6_wir_konfrontacja).toBeDefined();

    const summary = resolveCampaignEpilogue(state, ORIGIN_DATA, 'swiety_spokoj');
    expect(summary.stats.defeatedBosses).toBeGreaterThanOrEqual(5);
    expect(summary.stats.totalBosses).toBe(10);
    expect(summary.stats.totalAchievements).toBeGreaterThan(0);

    // Tomasz letter + extra branches present
    expect(summary.slides[2].paragraphs.some((p) => p.includes('Tomasz'))).toBe(true);
    expect(summary.slides[1].paragraphs.length).toBeGreaterThanOrEqual(4);
    expect(summary.slides[3].paragraphs.length).toBeGreaterThanOrEqual(4);

    // Final slide DOM includes boss & achievement stats
    const handlers = new Map<string, () => void>();
    const root = {
      innerHTML: '',
      style: { display: '' },
      querySelector: (selector: string) => ({
        addEventListener: (_evt: string, fn: () => void) => handlers.set(selector, fn)
      })
    } as unknown as HTMLElement;

    renderEpilogueSlidesView({ root, options: { summary }, onClose: () => undefined });
    for (let i = 0; i < 4; i++) handlers.get('[data-epilogue-next]')?.();
    expect(root.innerHTML).toContain('Pokonani bossowie:');
    expect(root.innerHTML).toContain('Osiągnięcia:');
  });
});
