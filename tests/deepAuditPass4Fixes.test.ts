import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { registerChapter4bcData } from '../src/game/data/chapter4bcData';
import { evaluateAchievements } from '../src/game/rules/achievements';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { setOstrzeDifficulty } from '../src/game/rules/difficulty';
import {
  getEnemyDamageMultiplier,
  resolveEnemyOriginId,
  resolveEnemyPixArtId
} from '../src/game/rules/combatEnemyMeta';
import {
  executeDialogueActions,
  getOstrzeDialogueView,
  startOstrzeDialogue
} from '../src/game/rules/dialogueEngine';
import { createRng } from '../src/game/rules/dice';
import { resolveCampaignEpilogue } from '../src/game/rules/epilogueResolver';
import { Chapter3Director } from '../src/game/scenes/Chapter3Director';
import { buildOriginBoardNoticeEntries } from '../src/game/scenes/chapterDirectorHelpers';

const BASE_ATTRS = { sila: 6, zrecznosc: 6, krzepa: 6, bystrosc: 6, rozum: 6, oglada: 6, fart: 5 };
const BASE_TAGGED = ['sieczna', 'skradanie', 'medycyna'] as const;

describe('Deep Audit Pass 4 — 100% Campaign Quests, Epilogues, Dialogues, Bosses & Achievements', () => {
  it('starts przyjecie_w_obserwatorium on entering Act III so Brygida intro option is unlocked', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 101);
    createCharacter(state, { name: 'Adept', classId: 'miecz', attributes: BASE_ATTRS, tagged: [...BASE_TAGGED] }, ORIGIN_DATA);
    const engine = new OstrzeEngineState();
    const dir = new Chapter3Director({ engine, state, rng: createRng(101), data: ORIGIN_DATA });
    dir.enterObserwatorium(false);

    expect(state.quests.przyjecie_w_obserwatorium).toBe('active');
    expect(state.quests.watek_obserwatorium).toBe('active');

    state.flags.hieronim_przyjal = true;
    const session = startOstrzeDialogue('brygida', state, ORIGIN_DATA);
    const view = getOstrzeDialogueView(session, state, ORIGIN_DATA);
    expect(view.options.some((o) => o.option.text.includes('Hieronim kazał'))).toBe(true);
  });

  it('auto-completes takeItem + setFlag quests (szklo_z_krateru & wrak_maszyny) and pays rewards', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 102);
    createCharacter(state, { name: 'Adept', classId: 'miecz', attributes: BASE_ATTRS, tagged: [...BASE_TAGGED] }, ORIGIN_DATA);
    const moneyBefore = state.character!.money;

    state.quests.szklo_z_krateru = 'active';
    state.inventory.items.push({ id: 'odlamek_krateru', qty: 3 });
    executeDialogueActions(
      [{ takeItem: { id: 'odlamek_krateru', qty: 3 } } as any, { setFlag: 'szklo_oddane' }],
      state,
      ORIGIN_DATA
    );
    expect(state.quests.szklo_z_krateru).toBe('completed');
    expect(state.character!.money).toBeGreaterThan(moneyBefore);

    state.quests.wrak_maszyny = 'active';
    state.inventory.items.push({ id: 'rdzen_maszyny', qty: 1 });
    executeDialogueActions(
      [{ takeItem: 'rdzen_maszyny' } as any, { setFlag: 'rdzen_oddany' }],
      state,
      ORIGIN_DATA
    );
    expect(state.quests.wrak_maszyny).toBe('completed');
  });

  it('exposes all 19 Act IVa, IVb, and V board quests via buildOriginBoardNoticeEntries', () => {
    const state = createEmptyOstrzeState(ORIGIN_DATA, 103);
    createCharacter(state, { name: 'Adept', classId: 'miecz', attributes: BASE_ATTRS, tagged: [...BASE_TAGGED] }, ORIGIN_DATA);
    const ch4a = buildOriginBoardNoticeEntries({ hubId: 'oboz_wronia', author: 'Kapitan', state, data: ORIGIN_DATA, onAccepted: () => {} });
    const ch4b = buildOriginBoardNoticeEntries({ hubId: 'ulfgrod', author: 'Pisarz', state, data: ORIGIN_DATA, onAccepted: () => {} });
    const ch5 = buildOriginBoardNoticeEntries({ hubId: 'przystan_jarnowo', author: 'Wars', state, data: ORIGIN_DATA, onAccepted: () => {} });
    expect(ch4a.length).toBe(6);
    expect(ch4b.length).toBe(8);
    expect(ch5.length).toBe(5);
  });

  it('honors dialogue returnStart on subsequent visits to NPCs', () => {
    registerChapter4bcData(ORIGIN_DATA);
    const state = createEmptyOstrzeState(ORIGIN_DATA, 104);
    const first = startOstrzeDialogue('hjalmar', state, ORIGIN_DATA);
    const second = startOstrzeDialogue('hjalmar', state, ORIGIN_DATA);
    expect(second.nodeId).not.toBe(first.nodeId);
  });

  it('maps rzezimieszek_z_portu and all 4 Act III–VI bosses to valid enemies.json IDs, pix art, and astral multipliers', () => {
    const portId = resolveEnemyOriginId('enemy_port_1', 'Rzezimieszek z Portu');
    expect(portId).toBe('rzezimieszek_z_portu');
    expect(ORIGIN_DATA.enemies.find((e) => e.id === portId)).toBeDefined();

    const bossPairs: Array<[string, string, string]> = [
      ['boss_pelnomocnik_rdzenia', 'Pełnomocnik Rdzenia', 'pelnomocnik'],
      ['boss_niespiacy_straznik', 'Nieśpiący', 'niespiacy'],
      ['boss_straznik_czarnego_szkla', 'Strażnik Czarnego Szkła', 'straznik_wiru'],
      ['boss_istota_wir', 'Istota zza Gwiazd', 'istota_szklanna']
    ];
    for (const [actorId, actorName, originId] of bossPairs) {
      expect(resolveEnemyPixArtId(actorId, actorName)).not.toBeNull();
      expect(getEnemyDamageMultiplier(originId, 'gwiezdne', ORIGIN_DATA)).toBeGreaterThanOrEqual(1.35);
    }
  });

  it('does not invert well/bridge epilogues and unlocks hart_wyzwania only after Act II or Finale', () => {
    const cleanState = createEmptyOstrzeState(ORIGIN_DATA, 105);
    cleanState.flags.wojna_studnia_czysta = true;
    const cleanEpilogue = resolveCampaignEpilogue(cleanState, ORIGIN_DATA);
    const cleanSlide2 = cleanEpilogue.slides.find((s) => s.id === 'slide_cesarz')!;
    expect(cleanSlide2.paragraphs.join(' ')).not.toContain('pozostała zatruta');

    const poisonedState = createEmptyOstrzeState(ORIGIN_DATA, 106);
    poisonedState.flags.wojna_studnia_zatruta = true;
    const poisonedEpilogue = resolveCampaignEpilogue(poisonedState, ORIGIN_DATA);
    const poisonedSlide2 = poisonedEpilogue.slides.find((s) => s.id === 'slide_cesarz')!;
    expect(poisonedSlide2.paragraphs.join(' ')).toContain('zatruta');

    const achState = createEmptyOstrzeState(ORIGIN_DATA, 107);
    setOstrzeDifficulty(achState, 'challenge');
    achState.flags.akt2_koniec = true; // Act I end
    expect(evaluateAchievements(achState, ORIGIN_DATA).find((a) => a.id === 'hart_wyzwania')?.unlocked).toBe(false);
    achState.flags.akt3a_koniec = true; // Act II end
    expect(evaluateAchievements(achState, ORIGIN_DATA).find((a) => a.id === 'hart_wyzwania')?.unlocked).toBe(true);
  });
});
