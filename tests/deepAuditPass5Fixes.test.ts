import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { recordBestiaryKill, resolveCanonicalBestiaryId } from '../src/game/rules/bestiary';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { resolveEnemyOriginId } from '../src/game/rules/combatEnemyMeta';
import {
  createCombatStatusSessionState,
  tickPlayerCombatStatuses,
  tryApplyPlayerCombatStatus
} from '../src/game/rules/combatStatuses';
import { createRng } from '../src/game/rules/dice';
import { getStats } from '../src/game/rules/stats';
import { Chapter4cDirector } from '../src/game/scenes/Chapter4cDirector';

const BASE_ATTRS = { sila: 6, zrecznosc: 6, krzepa: 6, bystrosc: 6, rozum: 6, oglada: 6, fart: 5 };
const BASE_TAGGED = ['sieczna', 'skradanie', 'medycyna'] as const;

describe('Deep Audit Pass 5 — Static Set Items, Full Statuses, Setnik Hauk, Bestiary Aliases & Entity Stance', () => {
  it('bundles all 12 Act III–V set items statically in ORIGIN_DATA.items so save/reload in Act VI preserves stats', () => {
    const setIds = [
      'plaszcz_obserwatora',
      'rekawice_szklane',
      'helm_astrolabium',
      'helm_pikiniera',
      'plaszcz_sapera',
      'napiersnik_chorazego',
      'kaptur_cienia_ulfgrodu',
      'rekawice_szklarza',
      'plaszcz_wodociagow',
      'kurtka_szypra',
      'buty_morskie_jarnowa',
      'pas_kapitana_floty'
    ];
    for (const id of setIds) {
      expect(ORIGIN_DATA.items.find((it) => it.id === id), `Missing static item ${id}`).toBeDefined();
    }

    const state = createEmptyOstrzeState(ORIGIN_DATA, 501);
    createCharacter(state, { name: 'Tester', classId: 'miecz', attributes: BASE_ATTRS, tagged: [...BASE_TAGGED] }, ORIGIN_DATA);
    const baseArmor = getStats(state, ORIGIN_DATA).derived.armor;
    state.inventory.equipped.tulow = 'napiersnik_chorazego';
    expect(getStats(state, ORIGIN_DATA).derived.armor).toBeGreaterThan(baseArmor);
  });

  it('supports and ticks oslepienie, rozkojarzenie, podpalenie, and spowolnienie combat statuses', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 502);
    createCharacter(state, { name: 'Tester', classId: 'miecz', attributes: BASE_ATTRS, tagged: [...BASE_TAGGED] }, ORIGIN_DATA);
    const session = createCombatStatusSessionState();

    for (const st of ['oslepienie', 'rozkojarzenie', 'podpalenie', 'spowolnienie'] as const) {
      const res = tryApplyPlayerCombatStatus({
        state,
        session,
        statusId: st,
        chancePct: 100,
        currentRound: 1,
        allowStatusEffects: true,
        sourceName: 'Test Enemy',
        rng: () => 0
      });
      expect(res.applied, `Status ${st} should apply`).toBe(true);
    }

    const tick = tickPlayerCombatStatuses({ state, session, currentRound: 2, rng: () => 0 });
    expect(tick.totalDamage).toBeGreaterThanOrEqual(2); // podpalenie
    expect(tick.apPenalty).toBeGreaterThanOrEqual(1); // spowolnienie
    expect(tick.expiredTurnHitPenaltyPct).toBeGreaterThanOrEqual(25); // oslepienie (15) + rozkojarzenie (10)
  });

  it('defines setnik_hauk in ORIGIN_DATA.enemies and resolves road/bestiary IDs cleanly', () => {
    const hauk = ORIGIN_DATA.enemies.find((e) => e.id === 'setnik_hauk');
    expect(hauk).toBeDefined();
    expect(hauk!.attacks?.length ?? 0).toBeGreaterThan(0);

    expect(resolveEnemyOriginId('travel_enemy_sierzant_pogranicza_0', 'Sierżant pogranicza')).toBe('sierzant_pogranicza');
    expect(resolveEnemyOriginId('travel_enemy_zolnierz_pogranicza_0', 'Żołnierz pogranicza')).toBe('zolnierz_pogranicza');
    expect(resolveEnemyOriginId('travel_enemy_zwiadowca_cesarski_0', 'Zwiadowca cesarski')).toBe('zwiadowca_cesarski');
    expect(resolveEnemyOriginId('travel_enemy_istota_szklanna_0', 'Istota')).toBe('istota_szklanna');
    expect(resolveEnemyOriginId('enemy_upior_zwiadowca_1', 'Upiór zwiadowca')).toBe('upior_zwiadowca');

    const state = createEmptyOstrzeState(ORIGIN_DATA, 503);
    for (const alias of ['pelnomocnik', 'rzezimieszek_z_portu', 'niespiacy', 'straznik_wiru', 'istota_szklanna']) {
      expect(resolveCanonicalBestiaryId(alias)).not.toBeNull();
      const killRes = recordBestiaryKill(state, alias);
      expect(killRes.newKillCount).toBe(1);
    }
  });

  it('sets Entity stance flag (istota_wyrok/przetarg/zwloka) on Act IVc resolution for Act V Hetman branches', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 504);
    createCharacter(state, { name: 'Tester', classId: 'miecz', attributes: BASE_ATTRS, tagged: [...BASE_TAGGED] }, ORIGIN_DATA);
    state.vars.wola = 5;
    state.vars.dlug = 1;
    const dir = new Chapter4cDirector({ engine: new OstrzeEngineState(), state, rng: createRng(504), data: ORIGIN_DATA });
    dir.resolveEmperorFate('bunt');
    expect(state.flags.istota_wyrok).toBe(true);
    expect(state.flags.istota_przetarg).toBe(false);
    expect(state.flags.istota_zwloka).toBe(false);
  });
});
