import { describe, expect, it, vi } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createWilczyBrodScene } from '../src/game/maps/chapter1Maps';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { evaluateCondition } from '../src/game/rules/conditions';
import { createRng } from '../src/game/rules/dice';
import { Chapter1Director } from '../src/game/scenes/Chapter1Director';
import { Chapter2Director } from '../src/game/scenes/Chapter2Director';
import { Chapter3Director } from '../src/game/scenes/Chapter3Director';
import { Chapter4bDirector } from '../src/game/scenes/Chapter4bDirector';
import { Chapter5Director } from '../src/game/scenes/Chapter5Director';
import { Chapter6Director } from '../src/game/scenes/Chapter6Director';

function makeHero(seed = 2222, classId: 'miecz' | 'wlocznia' = 'miecz') {
  const state = createEmptyOstrzeState(ORIGIN_DATA, seed);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId,
      attributes: {
        sila: 6,
        zrecznosc: 6,
        krzepa: 5,
        bystrosc: 5,
        rozum: 6,
        oglada: 8,
        fart: 5
      },
      tagged: [classId === 'miecz' ? 'sieczna' : 'drzewcowa', 'wymowa', 'skradanie']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Code Review Pass 22 — Deep gameplay & logic fixes', () => {
  it('evaluates klasa_miecz / klasa_wlocznia from character.classId even when flags are missing', () => {
    const state = makeHero(2201, 'wlocznia');
    delete state.flags.klasa_wlocznia;
    delete state.flags.klasa_miecz;
    expect(evaluateCondition({ flag: 'klasa_wlocznia' }, state, ORIGIN_DATA)).toBe(true);
    expect(evaluateCondition({ flag: 'klasa_miecz' }, state, ORIGIN_DATA)).toBe(false);
    expect(evaluateCondition({ notFlag: 'klasa_wlocznia' }, state, ORIGIN_DATA)).toBe(false);
  });

  it('applies extraDamage from natluszczone_ostrze / ostrze_ognia in player combat attacks', () => {
    const runHit = (withOil: boolean) => {
      const engine = new OstrzeEngineState();
      const state = makeHero(2202);
      if (withOil) {
        state.character!.effects.push({ id: 'natluszczone_ostrze', stacks: 1, remainingHours: 2 });
      }
      const ch1 = new Chapter1Director({ engine, state, rng: createRng(20), data: ORIGIN_DATA });
      ch1.enterWilczyLas(true);

      const enemy = engine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive)!;
      expect(enemy).toBeDefined();
      enemy.combat!.hp = 80;
      enemy.combat!.maxHp = 80;
      engine.player.tileX = enemy.tileX - 1;
      engine.player.tileY = enemy.tileY;
      engine.player.x = enemy.x - 1;
      engine.player.y = enemy.y;
      engine.player.combat!.ap = 10;

      const outcome = engine.performPlayerCombatAttack(enemy.id, undefined, () => 0.2);
      expect(outcome?.hit).toBe(true);
      return outcome!.damageDealt;
    };

    const dmgWithout = runHit(false);
    const dmgWith = runHit(true);
    expect(dmgWith).toBeGreaterThan(dmgWithout);
  });

  it('makes Act I inn and both upgrade workshops interactive and lets wb_ognisko fall through to campfire crafting', () => {
    const scene = createWilczyBrodScene();
    const props = scene.map.props;
    expect(props.find((p) => p.id === 'wb_karczma')?.interactive).toBe(true);
    expect(props.find((p) => p.id === 'wb_kuznia')?.interactive).toBe(true);
    expect(props.find((p) => p.id === 'wb_szkarad_warsztat')?.interactive).toBe(true);

    const engine = new OstrzeEngineState();
    const state = makeHero(2203);
    const ch1 = new Chapter1Director({ engine, state, rng: createRng(21), data: ORIGIN_DATA });
    ch1.enterWilczyBrod();
    // wb_ognisko returns false so global campfire alchemy/crafting handler opens
    expect(engine.onPropInteract?.('wb_ognisko')).toBe(false);
  });

  it('does not deduct travel time twice when traveling to Act I satellite locations', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2204);
    const ch1 = new Chapter1Director({ engine, state, rng: createRng(22), data: ORIGIN_DATA });
    ch1.enterWilczyBrod();
    const minutesBefore = state.time.minutes;
    // Pass null preRolledEncounter to skip random encounter and arrive directly
    ch1.startTravelTo('lesniczowka', null);
    // lesniczowka travelMinutes is 240 — must NOT be 480!
    expect(state.time.minutes - minutesBefore).toBeLessThanOrEqual(240);
  });

  it('preserves chapter2Completed across enterGluszec so gluszec_drogowskaz does not respawn Obława infinitely', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2205);
    state.flags.akt3a_koniec = true;
    state.flags.akt2_ukonczony = true;
    const ch2 = new Chapter2Director({ engine, state, rng: createRng(23), data: ORIGIN_DATA });
    ch2.enterGluszec({ skipIntro: true });
    expect(ch2.chapter2Completed).toBe(true);
  });

  it('prevents infinite random loot farming on Act III skeleton/zagon props', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2206);
    const opened: string[] = [];
    const fakeUi = {
      setHubPanel: vi.fn(),
      showToast: vi.fn(),
      showNarrative: vi.fn(),
      showDialogue: vi.fn((s: { dialogueId: string }, opts?: { onClosed?: () => void }) => {
        opened.push(s.dialogueId);
        opts?.onClosed?.();
      })
    };
    const ch3 = new Chapter3Director({
      engine,
      state,
      rng: createRng(24),
      ui: fakeUi as never,
      data: ORIGIN_DATA
    });
    ch3.enterLocation('zapadlisko_ciszy', true);

    expect(engine.onPropInteract?.('zap_szkielet')).toBe(true);
    expect(engine.onPropInteract?.('zap_szkielet')).toBe(true);
    expect(opened).toEqual(['znal_szkielet_zwiadowcy']);
  });

  it('blocks re-opening resolved rozstrzygniecie_* dialogues in Act IVb and Act V', () => {
    const engine4b = new OstrzeEngineState();
    const state4b = makeHero(2207);
    const opened4b: string[] = [];
    const fakeUi4b = {
      setHubPanel: vi.fn(),
      showToast: vi.fn(),
      showNarrative: vi.fn(),
      showDialogue: vi.fn((s: { dialogueId: string }, opts?: { onClosed?: () => void }) => {
        opened4b.push(s.dialogueId);
        opts?.onClosed?.();
      })
    };
    const ch4b = new Chapter4bDirector({
      engine: engine4b,
      state: state4b,
      rng: createRng(25),
      ui: fakeUi4b as never,
      data: ORIGIN_DATA
    });
    ch4b.enterLocation('port_rzeczny', true);
    state4b.flags.przemyt_z_portu_zrobione = true;
    expect(engine4b.onNpcInteract?.('npc_przemyt_port')).toBe(true);
    expect(opened4b).toEqual([]);

    const engine5 = new OstrzeEngineState();
    const state5 = makeHero(2208);
    const opened5: string[] = [];
    const fakeUi5 = {
      setHubPanel: vi.fn(),
      showToast: vi.fn(),
      showNarrative: vi.fn(),
      showDialogue: vi.fn((s: { dialogueId: string }, opts?: { onClosed?: () => void }) => {
        opened5.push(s.dialogueId);
        opts?.onClosed?.();
      })
    };
    const ch5 = new Chapter5Director({
      engine: engine5,
      state: state5,
      rng: createRng(26),
      ui: fakeUi5 as never,
      data: ORIGIN_DATA
    });
    ch5.enterPrzystanJarnowo(false);
    state5.flags.rozpoznanie_urzadzenia_zrobione = true;
    state5.flags.wiesci_z_ladu_zrobione = true;
    expect(engine5.onPropInteract?.('jar_magazyn')).toBe(true);
    ch5.openMainlandNewsDialogue();
    expect(opened5).toEqual([]);
  });

  it('makes Chapter6Director.releaseEntityPeacefully idempotent (no duplicate +350 XP)', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2209);
    const ch6 = new Chapter6Director({
      engine,
      state,
      rng: createRng(27),
      data: ORIGIN_DATA
    });
    ch6.enterWirLysaSkala(false);
    const xpBefore = state.character!.xp;
    ch6.releaseEntityPeacefully();
    const xpAfterFirst = state.character!.xp;
    expect(xpAfterFirst).toBe(xpBefore + 350);

    ch6.releaseEntityPeacefully();
    expect(state.character!.xp).toBe(xpAfterFirst);
  });
});
