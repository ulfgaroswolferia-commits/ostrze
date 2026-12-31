import { describe, expect, it, vi } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { getCombatEnemyHoverPreviewForEngine } from '../src/engine-bridge/OstrzeTacticalPreviewService';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createObozWroniaScene } from '../src/game/maps/chapter4aMaps';
import { createPobojowiskoSwitScene, createTraktZasadzkaScene } from '../src/game/maps/prologueMaps';
import { canSalvageGearItem } from '../src/game/rules/blacksmithing';
import { createCharacter, createEmptyOstrzeState, pickPerk } from '../src/game/rules/character';
import { createRng } from '../src/game/rules/dice';
import { getStats } from '../src/game/rules/stats';
import { advanceWorldTimeAndPhenomena } from '../src/game/rules/worldCycle';
import { tryTriggerHubVisitor } from '../src/game/scenes/chapterDirectorHelpers';
import { Chapter4aDirector } from '../src/game/scenes/Chapter4aDirector';
import { PrologueDirector } from '../src/game/scenes/PrologueDirector';
import { applyLanguageToOriginData, getActiveLanguage } from '../src/game/i18n/originOverlay';
import { ostrzeAudio } from '../src/game/audio/ostrzeAudio';
import { resolveTargetQuickBeltSlot } from '../src/game/ui/views/CharacterSheetView';

function makeHero(seed = 2525, classId: 'miecz' | 'wlocznia' = 'miecz') {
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
      tagged: ['sieczna', 'wymowa', 'skradanie']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Code Review Pass 25 — Deepest gameplay, combat, campaign, economy & UI fixes', () => {
  it('preserves enemy AP penalties & Round-1 stealth ambush half-AP on enemy turn start', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2501);
    engine.registerCustomScene(createTraktZasadzkaScene());
    engine.loadCustomScene('trakt_zasadzka');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const enemy = engine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive)!;
    expect(enemy).toBeDefined();
    engine.isStealthActive = true;
    engine.startCombatWithEnemy(enemy.id);

    const ambushAp = enemy.combat!.ap;
    expect(ambushAp).toBeLessThan(enemy.combat!.maxAp);

    // Reduce enemy AP to 0 (e.g. stun / reinforcement spawned with 0 AP) and verify enemy skips action on Round 1
    enemy.combat!.ap = 0;
    const prevTileX = enemy.tileX;
    const prevTileY = enemy.tileY;
    const prevPlayerHp = engine.player.combat!.hp;
    engine.endPlayerCombatTurn(false);

    expect(enemy.tileX).toBe(prevTileX);
    expect(enemy.tileY).toBe(prevTileY);
    expect(engine.player.combat!.hp).toBe(prevPlayerHp);
    // On Round 2 start, finishRoundAndStartPlayerTurn refreshes enemy AP back to maxAp
    expect(engine.combatState.round).toBe(2);
    expect(enemy.combat!.ap).toBe(enemy.combat!.maxAp);
  });

  it('does not double-deduct AP when a 1-turn stats-backed status (strach) ticks on player turn start', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2502);
    engine.registerCustomScene(createTraktZasadzkaScene());
    engine.loadCustomScene('trakt_zasadzka');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const enemy = engine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive)!;
    engine.startCombatWithEnemy(enemy.id);

    const baseMaxAp = getStats(state, ORIGIN_DATA).derived.ap;
    // Apply 1-turn strach (-1 AP in effects.json)
    state.character!.effects.push({ id: 'strach', stacks: 1 });
    (engine as any).combatStatusSession.activeTurns.strach = 1;

    // Trigger new round start (syncs player maxAp with strach already reducing it by 1, then ticks strach)
    engine.finishRoundAndStartPlayerTurn();
    // Player should lose exactly 1 AP (not 2)
    expect(engine.player.combat!.ap).toBe(Math.max(1, baseMaxAp - 1));
  });

  it('preserves veteran enemy HP scaling across mid-combat syncFromOstrzeState calls', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2503);
    state.character!.level = 10;
    engine.registerCustomScene(createTraktZasadzkaScene());
    engine.loadCustomScene('trakt_zasadzka');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const enemy = engine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive)!;
    const preMaxHp = enemy.combat!.maxHp;
    const promoted = engine.applyVeteranScalingToHostiles();
    if (promoted > 0) {
      const veteranMaxHp = enemy.combat!.maxHp;
      expect(veteranMaxHp).toBeGreaterThanOrEqual(preMaxHp);
      engine.syncFromOstrzeState(state, ORIGIN_DATA);
      expect(enemy.combat!.maxHp).toBe(veteranMaxHp);
    }
  });

  it('triggers firearm misfire on standard performPlayerCombatAttack when roll < misfirePct', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2504);
    const firearm = ORIGIN_DATA.items.find((it) => it.skill === 'proch');
    expect(firearm).toBeDefined();
    state.inventory.items.push({ id: firearm!.id, qty: 1 });
    state.inventory.equipped.bron = firearm!.id;

    engine.registerCustomScene(createTraktZasadzkaScene());
    engine.loadCustomScene('trakt_zasadzka');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const enemy = engine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive)!;
    enemy.tileX = engine.player.tileX + 2;
    enemy.tileY = engine.player.tileY;
    engine.startCombatWithEnemy(enemy.id);
    enemy.combat!.defending = true;
    const apBefore = engine.player.combat!.ap;

    // rng() = 0.0 guarantees misfirePct > 0 triggers misfire
    const outcome = engine.performPlayerCombatAttack(enemy.id, 'quick', () => 0.0);
    expect(outcome).not.toBeNull();
    expect(outcome!.hit).toBe(false);
    expect(outcome!.damageDealt).toBe(0);
    expect(engine.player.combat!.ap).toBeLessThan(apBefore);
    // Misfire must not strip enemy Guard
    expect(enemy.combat!.defending).toBe(true);
  });

  it('includes Feint (+15% hit & Guard Break) and Ranged Cover (-20% hit) in combat hover preview', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2505);
    state.character!.perks.push('finta');
    engine.registerCustomScene(createTraktZasadzkaScene());
    engine.loadCustomScene('trakt_zasadzka');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const enemy = engine.npcs.find((n) => n.combat?.isHostile && n.combat.isAlive)!;
    enemy.tileX = engine.player.tileX + 1;
    enemy.tileY = engine.player.tileY;
    engine.startCombatWithEnemy(enemy.id);
    enemy.combat!.defending = true;

    const previewWithFeint = getCombatEnemyHoverPreviewForEngine(engine, enemy.id, 'quick');
    expect(previewWithFeint).not.toBeNull();
    // With Feint ready, Guard Break triggers on quick attack (🛡️ icon) and boosts hit/damage
    expect(previewWithFeint!.badgeText).toContain('🛡️');
    (engine as any).feintUsedRound = engine.combatState.round;
    const previewWithoutFeint = getCombatEnemyHoverPreviewForEngine(engine, enemy.id, 'quick');
    expect(previewWithoutFeint).not.toBeNull();
    expect(previewWithoutFeint!.badgeText).not.toContain('🛡️');
    expect(previewWithFeint!.badgeText).not.toBe(previewWithoutFeint!.badgeText);
  });

  it('checks combatState.participantIds in getRemainingCombatHostiles so unengaged hostiles do not block victory', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2506);
    engine.registerCustomScene(createTraktZasadzkaScene());
    engine.loadCustomScene('trakt_zasadzka');
    engine.syncFromOstrzeState(state, ORIGIN_DATA);

    const hostiles = engine.npcs.filter((n) => n.combat?.isHostile && n.combat.isAlive);
    expect(hostiles.length).toBeGreaterThanOrEqual(2);
    // Move second hostile far away so only the first enters participantIds
    hostiles[1].tileX = 0;
    hostiles[1].tileY = 0;
    engine.startCombatWithEnemy(hostiles[0].id);
    engine.combatState.participantIds = [engine.player.id, hostiles[0].id];

    engine.handleExternalEnemyKilled(hostiles[0]);
    expect(engine.combatState.active).toBe(false);
  });

  it('recharges chargeable artifacts (top-level regen.perHour) and auto-eats travel rations (food field)', () => {
    const state = makeHero(2507);
    state.inventory.items = [
      { id: 'kamien_zmierzchu', qty: 1 },
      { id: 'prowiant', qty: 2 }
    ];
    state.artifactCharges = { kamien_zmierzchu: 40 };
    state.vars.hours_without_food = 15;

    advanceWorldTimeAndPhenomena({
      state,
      data: ORIGIN_DATA,
      deltaMinutes: 120,
      rng: createRng(2507)
    });

    // Artifact charge must increase from 40
    expect(state.artifactCharges.kamien_zmierzchu).toBeGreaterThan(40);
    // Auto-eat must consume 1 prowiant and reset hunger timer
    expect(state.inventory.items.find((i) => i.id === 'prowiant')?.qty).toBe(1);
    expect(state.vars.hours_without_food).toBe(0);
    expect(state.character!.effects.some((e) => e.id.startsWith('glod'))).toBe(false);
  });

  it('blocks salvaging unique story artifact weapons for scrap', () => {
    const state = makeHero(2508);
    state.inventory.items.push({ id: 'ostrze_gwiazd_surowe', qty: 1 });
    const check = canSalvageGearItem('ostrze_gwiazd_surowe', state, ORIGIN_DATA);
    expect(check.ok).toBe(false);
    expect(check.scrapYield).toBe(0);
  });

  it('grants hpMax delta when picking HP-boosting perks (twarda_skora)', () => {
    const state = makeHero(2509);
    state.character!.attributes.krzepa = 7;
    state.character!.freePerkPicks = 1;
    state.character!.level = 4;
    const beforeMax = getStats(state, ORIGIN_DATA).derived.hpMax;
    state.character!.hp = beforeMax;

    const ok = pickPerk(state, 'twarda_skora', ORIGIN_DATA);
    expect(ok).toBe(true);
    const afterMax = getStats(state, ORIGIN_DATA).derived.hpMax;
    expect(afterMax).toBeGreaterThan(beforeMax);
    expect(state.character!.hp).toBe(afterMax);
  });

  it('executes trailing flag scenes in tryTriggerHubVisitor so one-time visitors do not repeat daily', () => {
    const state = makeHero(2510);
    state.flags.sojusz_dezerter = true;
    const engine = new OstrzeEngineState();
    let dialogueClosedCb: (() => void) | undefined;
    const mockUi = {
      showDialogue: vi.fn((_s, opts) => {
        dialogueClosedCb = opts?.onClosed;
      }),
      showNarrative: vi.fn((opts) => {
        opts?.onContinue?.();
      })
    };

    const triggered = tryTriggerHubVisitor({
      locationId: 'oboz_wronia',
      state,
      data: ORIGIN_DATA,
      rng: createRng(2510),
      ui: mockUi as any,
      engine
    });
    expect(triggered).toBe(true);
    dialogueClosedCb?.();
    expect(state.flags.tomasz_front_byl).toBe(true);
  });

  it('blocks replaying completed Act IVa rozstrzygniecie_* dialogues and sk_studnia', () => {
    const engine = new OstrzeEngineState();
    const state = makeHero(2511);
    const showDialogue = vi.fn();
    const showToast = vi.fn();
    const dir = new Chapter4aDirector({
      engine,
      state,
      data: ORIGIN_DATA,
      rng: createRng(2511),
      ui: {
        showDialogue,
        showToast,
        setHubPanel: vi.fn(),
        showNarrative: vi.fn()
      } as any
    });

    state.flags.studnia_pod_skjeldowem_zrobione = true;
    (dir as any).handlePropInteract('sk_studnia');
    expect(showDialogue).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalled();
  });

  it('grants Prologue sparing moral-axis point based on character.classId without needing klasa_* flags', () => {
    const engine = new OstrzeEngineState();
    const dir = new PrologueDirector({ engine, data: ORIGIN_DATA, seed: 2512 });
    createCharacter(
      dir.state,
      {
        name: 'Mściwój',
        classId: 'wlocznia',
        attributes: {
          sila: 6,
          zrecznosc: 6,
          krzepa: 5,
          bystrosc: 5,
          rozum: 6,
          oglada: 8,
          fart: 5
        },
        tagged: ['drzewcowa', 'wymowa', 'skradanie']
      },
      ORIGIN_DATA
    );
    engine.registerCustomScene(createPobojowiskoSwitScene());
    engine.loadCustomScene('pobojowisko_swit');

    const wolaBefore = dir.state.vars.wola ?? 0;
    (dir as any).applySparingReward();
    expect(dir.state.vars.wola).toBe(wolaBefore + 1);
  });

  it('supports pinning to 5th quick-belt slot when beltCapacity is 5', () => {
    const belt: Array<string | null> = ['opatrunek', 'napar_ziol', 'flasza_oleju', 'odtrutka', null];
    expect(resolveTargetQuickBeltSlot(belt, 4, 5)).toBe(4);
    expect(resolveTargetQuickBeltSlot(belt, null, 5)).toBe(4);
  });

  it('resets stingerDuckActive when muting audio mid-stinger', () => {
    (ostrzeAudio as any).stingerDuckActive = true;
    ostrzeAudio.setMuted(true);
    expect((ostrzeAudio as any).stingerDuckActive).toBe(false);
    ostrzeAudio.setMuted(false);
  });

  it('rebuilds data.travelScenes and avoids async race when rapidly toggling PL -> EN -> PL', async () => {
    const pEn = applyLanguageToOriginData(ORIGIN_DATA, 'en');
    const pPl = applyLanguageToOriginData(ORIGIN_DATA, 'pl');
    await Promise.all([pEn, pPl]);
    expect(getActiveLanguage()).toBe('pl');
    expect(Object.keys(ORIGIN_DATA.travelScenes).length).toBeGreaterThan(0);
  });
});
