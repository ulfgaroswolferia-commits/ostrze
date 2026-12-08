import { describe, expect, it } from 'vitest';
import {
  BOSS_PROFILES,
  computeTopielecPhase2Heal,
  findBossPhaseShiftTile,
  findBossReinforcementTiles,
  getReinforcementSpawnCount,
  resolveBossArchetypeId,
  shouldTriggerBossPhase2
} from '../src/game/rules/bossEncounters';
import { createCombatAiSessionState, pickBossTelegraphIntent } from '../src/game/rules/combatAi';

describe('bossEncounters — 5 bosses, Phase II transitions, telegraphs & fair reinforcements', () => {
  it('resolves all 5 narrative bosses from Act I & II actor IDs and names', () => {
    expect(resolveBossArchetypeId('enemy_basior', 'Basior z Wąwozu')).toBe('basior');
    expect(resolveBossArchetypeId('enemy_wilk_trakt_basior', 'Basior Starego Traktu')).toBe('basior');
    expect(resolveBossArchetypeId('enemy_bor_herszt', 'Herszt Zbójców')).toBe('herszt_zbojcow');
    expect(resolveBossArchetypeId('enemy_bagna_topielec', 'Pradawny Topielec')).toBe('pradawny_topielec');
    expect(resolveBossArchetypeId('enemy_oblawa_dowodca', 'Herszt Dowódca Obławy')).toBe('dowodca_oblawy');
    expect(resolveBossArchetypeId('enemy_kopalnia_zmora_boss', 'Zmora z Kopalni')).toBe('zmora_kopalni');
    expect(resolveBossArchetypeId('enemy_wilk_1', 'Wilk Leśny')).toBeNull();
  });

  it('triggers Phase II exactly once at <= 50% HP while boss is alive', () => {
    expect(shouldTriggerBossPhase2({ bossId: 'basior', hp: 51, maxHp: 100, alreadyTriggered: false })).toBe(false);
    expect(shouldTriggerBossPhase2({ bossId: 'basior', hp: 50, maxHp: 100, alreadyTriggered: false })).toBe(true);
    expect(shouldTriggerBossPhase2({ bossId: 'basior', hp: 30, maxHp: 100, alreadyTriggered: true })).toBe(false);
    expect(shouldTriggerBossPhase2({ bossId: 'basior', hp: 0, maxHp: 100, alreadyTriggered: false })).toBe(false);
  });

  it('halves Pradawny Topielec Phase II mud regeneration when burning', () => {
    const normalHeal = computeTopielecPhase2Heal(100, false);
    const burningHeal = computeTopielecPhase2Heal(100, true);
    expect(normalHeal).toBe(15);
    expect(burningHeal).toBe(8);
  });

  it('spawns fair reinforcements 3..6.5 tiles away from player (1 on easy/normal, 2 on hard)', () => {
    expect(getReinforcementSpawnCount('easy')).toBe(1);
    expect(getReinforcementSpawnCount('normal')).toBe(1);
    expect(getReinforcementSpawnCount('hard')).toBe(2);

    const tiles = findBossReinforcementTiles({
      count: 2,
      bossPos: { x: 8, y: 8 },
      playerPos: { x: 7, y: 8 },
      mapWidth: 20,
      mapHeight: 20,
      isWalkable: (x, y) => !(x === 7 && y === 8) && !(x === 8 && y === 8)
    });
    expect(tiles.length).toBe(2);
    for (const t of tiles) {
      const distPlayer = Math.hypot(t.x - 7, t.y - 8);
      expect(distPlayer).toBeGreaterThanOrEqual(3.0);
    }
  });

  it('finds a valid phase-shift tile 2..4 tiles from player for Zmora Phase II', () => {
    const dest = findBossPhaseShiftTile({
      bossPos: { x: 10, y: 10 },
      playerPos: { x: 9, y: 10 },
      mapWidth: 20,
      mapHeight: 20,
      isWalkable: (x, y) => !(x === 9 && y === 10) && !(x === 10 && y === 10)
    });
    expect(dest).not.toBeNull();
    const distPlayer = Math.hypot(dest!.x - 9, dest!.y - 10);
    expect(distPlayer).toBeGreaterThanOrEqual(2.1);
  });

  it('uses distinct Phase I vs Phase II telegraphs and shorter Phase II cooldowns for Zmora', () => {
    const session = createCombatAiSessionState();
    const p1 = pickBossTelegraphIntent({
      enemyId: 'enemy_kopalnia_zmora_boss',
      originId: 'upior_nocy',
      bossArchetypeId: 'zmora_kopalni',
      archetype: 'boss',
      tier: 'boss',
      dazedHeadTurns: 0,
      currentRound: 1,
      session
    });
    expect(p1?.kind).toBe('terror_howl');
    expect(session.telegraphCooldownUntilRound['enemy_kopalnia_zmora_boss']).toBe(
      1 + BOSS_PROFILES.zmora_kopalni.phase1CooldownRounds
    );

    // Transition to Phase II and clear active intent
    delete session.telegraphedIntentByEnemy['enemy_kopalnia_zmora_boss'];
    session.phase2TriggeredByEnemy['enemy_kopalnia_zmora_boss'] = true;
    const p2 = pickBossTelegraphIntent({
      enemyId: 'enemy_kopalnia_zmora_boss',
      originId: 'upior_nocy',
      bossArchetypeId: 'zmora_kopalni',
      archetype: 'boss',
      tier: 'boss',
      dazedHeadTurns: 0,
      currentRound: 4,
      session
    });
    expect(p2?.kind).toBe('astral_rift');
    expect(session.telegraphCooldownUntilRound['enemy_kopalnia_zmora_boss']).toBe(
      4 + BOSS_PROFILES.zmora_kopalni.phase2CooldownRounds
    );
  });
});
