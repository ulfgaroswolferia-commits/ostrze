import { describe, expect, it } from 'vitest';
import helpModalRaw from '../src/game/ui/views/HelpModalView.ts?raw';
import combatOverlayRaw from '../src/game/ui/combatTargetOverlay.ts?raw';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { describeItemStatsAndComparison } from '../src/game/rules/itemComparison';
import { getActiveQuestPins } from '../src/game/data/worldMapData';

function makeHero(seed = 141) {
  const state = createEmptyOstrzeState(ORIGIN_DATA, seed);
  createCharacter(
    state,
    {
      name: 'Wędrowiec',
      classId: 'miecz',
      attributes: {
        sila: 6,
        zrecznosc: 7,
        krzepa: 6,
        bystrosc: 6,
        rozum: 6,
        oglada: 5,
        fart: 5
      },
      tagged: ['sieczna', 'medycyna', 'skradanie']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Pass 14 UX/UI Polish & Regression Guards', () => {
  it('shows weight pills for normal gear and 0 kg unburdened badge for Star-Iron artifacts', () => {
    const state = makeHero(1);
    const sword = ORIGIN_DATA.items.find((i) => i.id === 'miecz_mistrza')!;
    const starSword = ORIGIN_DATA.items.find((i) => i.id === 'ostrze_gwiazd_bogdana')!;

    const swordInfo = describeItemStatsAndComparison(sword, state, ORIGIN_DATA);
    expect(swordInfo.statBadges.some((b) => b.includes('⚖️') && b.includes('kg'))).toBe(true);

    const starInfo = describeItemStatsAndComparison(starSword, state, ORIGIN_DATA);
    expect(starInfo.statBadges).toContain('✨ 0 kg');
  });

  it('resolves dotted obj.at quest pins and ignores already-completed objectives', () => {
    const state = makeHero(2);
    // wilcza_nora has 2 objectives: wilcza_nora (flag: nora_wykonana) -> wilczy_brod (flag: nora_rozliczona)
    state.quests.wilcza_nora = 'active';
    const beforeClear = getActiveQuestPins(state, ORIGIN_DATA);
    expect(beforeClear.has('wilcza_nora')).toBe(true);

    // Once nora_wykonana is set, only the return objective at wilczy_brod should remain pinned
    state.flags.nora_wykonana = true;
    const afterClear = getActiveQuestPins(state, ORIGIN_DATA);
    expect(afterClear.has('wilczy_brod')).toBe(true);
    expect(afterClear.has('wilcza_nora')).toBe(false);
  });

  it('documents [8]/[9] artifact abilities, weapon mastery, and carry weight in HelpModalView', () => {
    expect(helpModalRaw).toContain('8 / 9');
    expect(helpModalRaw).toContain('Biegłość broni');
    expect(helpModalRaw).toContain('Porzuć');
    expect(helpModalRaw).toContain('150%');
  });

  it('never triggers performPlayerArtifactAbility inside pointerover listener in CombatTargetOverlay', () => {
    const pointerOverStart = combatOverlayRaw.indexOf("'pointerover'");
    expect(pointerOverStart).toBeGreaterThan(-1);
    const pointerOverSlice = combatOverlayRaw.slice(pointerOverStart, pointerOverStart + 900);
    expect(pointerOverSlice).not.toContain('performPlayerArtifactAbility');
    expect(combatOverlayRaw).not.toContain('Garda [G]');
  });
});
