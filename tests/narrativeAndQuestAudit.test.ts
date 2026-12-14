import { describe, expect, it } from 'vitest';
import { registerChapter3Data } from '../src/game/data/chapter3Data';
import { registerChapter4aData } from '../src/game/data/chapter4aData';
import { registerChapter4bcData } from '../src/game/data/chapter4bcData';
import { registerChapter5Data } from '../src/game/data/chapter5Data';
import { ORIGIN_DATA } from '../src/game/data/originData';
import type { DialogueActionSpec, OstrzeGameState } from '../src/game/data/originTypes';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { getOstrzeDialogueView, startOstrzeDialogue } from '../src/game/rules/dialogueEngine';
import { resolveCampaignEpilogue } from '../src/game/rules/epilogueResolver';
import { archiveActiveQuestsForPointOfNoReturn } from '../src/game/scenes/chapterDirectorHelpers';

function makeState(): OstrzeGameState {
  const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
  createCharacter(
    state,
    {
      name: 'Mściwój',
      classId: 'miecz',
      attributes: { sila: 7, zrecznosc: 7, krzepa: 6, bystrosc: 5, rozum: 6, oglada: 5, fart: 5 },
      tagged: ['sieczna', 'wymowa', 'skradanie']
    },
    ORIGIN_DATA
  );
  return state;
}

describe('Narrative, quests, dialogues & epilogue audit (Prologue + Acts I–VI)', () => {
  registerChapter3Data(ORIGIN_DATA);
  registerChapter4aData(ORIGIN_DATA);
  registerChapter4bcData(ORIGIN_DATA);
  registerChapter5Data(ORIGIN_DATA);

  it('has 0 broken gotos, 0 dead-end nodes, and 0 unknown item/quest/shop/skill/attr refs across all registered dialogues', () => {
    const itemIds = new Set(ORIGIN_DATA.items.map((i) => i.id));
    const questIds = new Set(ORIGIN_DATA.quests.map((q) => q.id));
    const shopIds = new Set(ORIGIN_DATA.shops.map((s) => s.id));
    const skillIds = new Set(ORIGIN_DATA.skills.map((s) => s.id));
    const attrIds = new Set(ORIGIN_DATA.attributes.map((a) => a.id));

    const brokenGotos: string[] = [];
    const deadEnds: string[] = [];
    const unknownRefs: string[] = [];

    const checkActions = (actions: DialogueActionSpec[] | undefined, src: string): void => {
      if (!actions) return;
      for (const act of actions) {
        if (act.giveItem) {
          const id = typeof act.giveItem === 'string' ? act.giveItem : act.giveItem.id;
          if (!itemIds.has(id)) unknownRefs.push(`${src}:giveItem:${id}`);
        }
        const takeItem = (act as { takeItem?: string | { id: string; qty?: number } }).takeItem;
        if (takeItem) {
          const id = typeof takeItem === 'string' ? takeItem : takeItem.id;
          if (!itemIds.has(id)) unknownRefs.push(`${src}:takeItem:${id}`);
        }
        if (act.startQuest && !questIds.has(act.startQuest)) {
          unknownRefs.push(`${src}:startQuest:${act.startQuest}`);
        }
        if (act.completeQuest && !questIds.has(act.completeQuest)) {
          unknownRefs.push(`${src}:completeQuest:${act.completeQuest}`);
        }
        if (act.openShop && !shopIds.has(act.openShop)) {
          unknownRefs.push(`${src}:openShop:${act.openShop}`);
        }
      }
    };

    const dialogueIds = Object.keys(ORIGIN_DATA.prologueDialogues);
    expect(dialogueIds.length).toBeGreaterThanOrEqual(120);

    for (const dId of dialogueIds) {
      const def = ORIGIN_DATA.prologueDialogues[dId];
      const nodeIds = new Set(Object.keys(def.nodes ?? {}));
      if (!nodeIds.has(def.start)) {
        brokenGotos.push(`${dId}:<start>->${def.start}`);
        continue;
      }
      for (const [nId, node] of Object.entries(def.nodes)) {
        checkActions(node.actions, `${dId}:${nId}`);
        const opts = node.options ?? [];
        if (opts.length === 0) {
          deadEnds.push(`${dId}:${nId}`);
        }
        for (const opt of opts) {
          checkActions(opt.actions, `${dId}:${nId}`);
          if (opt.check) {
            if (opt.check.skill && !skillIds.has(opt.check.skill)) {
              unknownRefs.push(`${dId}:${nId}:skill:${opt.check.skill}`);
            }
            if (opt.check.attribute && !attrIds.has(opt.check.attribute)) {
              unknownRefs.push(`${dId}:${nId}:attr:${opt.check.attribute}`);
            }
          }
          const targets = [
            opt.goto,
            opt.success,
            opt.failure
          ].filter((t): t is string => typeof t === 'string' && t.length > 0 && t !== 'end');
          for (const target of targets) {
            if (!nodeIds.has(target)) {
              brokenGotos.push(`${dId}:${nId}->${target}`);
            }
          }
        }
      }
    }

    expect(brokenGotos).toEqual([]);
    expect(deadEnds).toEqual([]);
    expect(unknownRefs).toEqual([]);
  });

  it('gives wilcza_nora explicit objectives with locationHint', () => {
    const wilcza = ORIGIN_DATA.quests.find((q) => q.id === 'wilcza_nora');
    expect(wilcza?.objectives?.length).toBeGreaterThanOrEqual(2);
    expect(wilcza?.objectives?.every((o) => Boolean(o.locationHint || o.at))).toBe(true);
  });

  it('archives unfinished active quests into "archived" when crossing a Point of No Return', () => {
    const state = makeState();
    state.quests.lek_dla_wrzoska = 'active';
    state.quests.dlug_kupca = 'active';
    state.quests.wilcza_nora = 'completed';

    const archived = archiveActiveQuestsForPointOfNoReturn(state);

    expect(archived).toEqual(['lek_dla_wrzoska', 'dlug_kupca']);
    expect(state.quests.lek_dla_wrzoska).toBe('archived');
    expect(state.quests.dlug_kupca).toBe('archived');
    expect(state.quests.wilcza_nora).toBe('completed');
  });

  it('surfaces Act IVc Emperor fate echo in Act V Hetman dialogue', () => {
    const state = makeState();
    state.flags.cesarz_zamach = true;

    const session = startOstrzeDialogue('hetman', state, ORIGIN_DATA);
    const view = getOstrzeDialogueView(session, state, ORIGIN_DATA);
    const echoOpt = view.options.find((o) => o.option.id === 'echo_cesarz_zamach');

    expect(echoOpt).toBeDefined();
    expect(view.options.find((o) => o.option.id === 'echo_cesarz_bunt')).toBeUndefined();
  });

  it('resolves akt6_epilog_studnia from wojna_studnia_czysta and respects akt6_wybor_cisza even when wola >= dlug', () => {
    const state = makeState();
    state.vars.wola = 5;
    state.vars.dlug = 1;
    state.flags.wojna_studnia_czysta = true;
    state.flags.akt6_wybor_cisza = true;
    state.flags.akt6_koniec = true;

    const summary = resolveCampaignEpilogue(state, ORIGIN_DATA);
    expect(summary.endingKind).toBe('cisza_po_wirze');
    const cesarzSlide = summary.slides.find((s) => s.id === 'slide_cesarz');
    expect(cesarzSlide?.paragraphs.some((p) => p.toLowerCase().includes('studni'))).toBe(true);
  });
});
