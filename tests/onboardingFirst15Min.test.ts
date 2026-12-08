import { describe, expect, it } from 'vitest';
import { OstrzeEngineState } from '../src/engine-bridge/OstrzeEngineState';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createCharacter, createEmptyOstrzeState } from '../src/game/rules/character';
import { PrologueDirector } from '../src/game/scenes/PrologueDirector';
import {
  applyQuickStartPreset,
  buildInitialCreatorAttrs,
  getRemainingCreatorAttrPoints,
  type CharacterCreatorDraftState
} from '../src/game/ui/views/CharacterCreatorView';
import {
  loadOnboardingPrefs,
  ONBOARDING_STORAGE_KEY,
  OnboardingController
} from '../src/game/ui/onboardingController';
import type { HubPanelData, NarrativeCardData, OstrzeModalUi } from '../src/game/ui/OstrzeModalUi';

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem'> & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    }
  };
}

function createFakeDomHost(): { host: HTMLElement; children: Array<{ innerHTML: string }> } {
  const children: Array<{ innerHTML: string }> = [];
  const makeEl = () => ({
    className: '',
    innerHTML: '',
    setAttribute: () => {},
    querySelector: () => null,
    querySelectorAll: () => []
  });
  (globalThis as unknown as { document?: unknown }).document = {
    createElement: () => {
      const el = makeEl();
      children.push(el);
      return el;
    }
  };
  const host = {
    appendChild: () => {}
  } as unknown as HTMLElement;
  return { host, children };
}

describe('Onboarding & First 15 Minutes UX', () => {
  it('applyQuickStartPreset builds valid ready-to-play characters for both miecz and wlocznia', () => {
    for (const cls of ORIGIN_DATA.classes) {
      const state = createEmptyOstrzeState(ORIGIN_DATA, 2026);
      const draft: CharacterCreatorDraftState = {
        name: '',
        classId: cls.id,
        attrs: buildInitialCreatorAttrs(ORIGIN_DATA),
        tagged: [cls.taggedSkill],
        error: null
      };

      applyQuickStartPreset(draft, ORIGIN_DATA);

      expect(getRemainingCreatorAttrPoints(ORIGIN_DATA, draft.attrs)).toBe(0);
      expect(draft.tagged.length).toBe(ORIGIN_DATA.rules.creator.taggedCount);
      expect(draft.tagged).toContain(cls.taggedSkill);
      expect(draft.name.length).toBeGreaterThanOrEqual(ORIGIN_DATA.rules.creator.nameMin);

      expect(() =>
        createCharacter(
          state,
          {
            name: draft.name,
            classId: draft.classId,
            attributes: { ...draft.attrs },
            tagged: [...draft.tagged]
          },
          ORIGIN_DATA
        )
      ).not.toThrow();
      expect(state.character?.classId).toBe(cls.id);
    }
  });

  it('OnboardingController shows Just-in-Time tips, auto-completes, persists to storage, and supports toggle/reset', () => {
    const { host, children } = createFakeDomHost();
    const storage = createMemoryStorage();
    const ctrl = new OnboardingController(host, storage);

    expect(ctrl.isEnabled()).toBe(true);
    expect(ctrl.isLegendCollapsed()).toBe(false);

    // 1. Yard controls tip appears in Brzezina yard
    ctrl.sync({
      visible: true,
      inCombat: false,
      hasCharacter: true,
      hasPendingLevelUp: false,
      hasLootedItems: false,
      isFirstYard: true
    });
    expect(ctrl.getActiveTipId()).toBe('yard_controls');
    expect(children[0].innerHTML).toContain('data-onboarding-tip="yard_controls"');
    expect(children[1].innerHTML).toContain('data-keybind-legend="true"');

    // 2. Completing yard_controls hides tip and persists to storage
    ctrl.completeTip('yard_controls');
    expect(ctrl.getActiveTipId()).toBeNull();
    expect(storage.map.has(ONBOARDING_STORAGE_KEY)).toBe(true);

    // 3. Entering combat shows first_combat tip & combat keybinds
    ctrl.sync({
      visible: true,
      inCombat: true,
      hasCharacter: true,
      hasPendingLevelUp: false,
      hasLootedItems: false,
      isFirstYard: true
    });
    expect(ctrl.getActiveTipId()).toBe('first_combat');
    expect(children[1].innerHTML).toContain('Koniec tury');

    // 4. Collapsing legend and disabling tips persists across reloads
    ctrl.toggleLegendCollapsed();
    ctrl.setEnabled(false);
    expect(ctrl.getActiveTipId()).toBeNull();

    const reloaded = loadOnboardingPrefs(storage);
    expect(reloaded.enabled).toBe(false);
    expect(reloaded.legendCollapsed).toBe(true);
    expect(reloaded.completedTips).toContain('yard_controls');

    // 5. Resetting tips re-enables and clears completedTips
    ctrl.resetTips();
    expect(ctrl.isEnabled()).toBe(true);
    expect(ctrl.getCompletedTips()).toEqual([]);
    expect(ctrl.getActiveTipId()).toBe('first_combat');
  });

  it('PrologueDirector exposes Skip Intro to Creator and clickable focusTargetId on objective tracker', () => {
    const engine = new OstrzeEngineState();
    const captured = {
      narrative: null as NarrativeCardData | null,
      creatorOpened: false,
      hub: null as HubPanelData | null
    };

    const fakeUi = {
      showNarrative: (card: NarrativeCardData) => {
        captured.narrative = card;
      },
      showCharacterCreator: () => {
        captured.creatorOpened = true;
      },
      setHubPanel: (panel: HubPanelData | null) => {
        captured.hub = panel;
      }
    } as unknown as OstrzeModalUi;

    const director = new PrologueDirector({ engine, ui: fakeUi, data: ORIGIN_DATA });
    const startMinutes = director.state.time.minutes;
    director.startPrologue();

    expect(captured.narrative).not.toBeNull();
    expect(typeof captured.narrative?.onSkip).toBe('function');
    captured.narrative?.onSkip?.();
    expect(captured.creatorOpened).toBe(true);
    expect(director.state.time.minutes).toBe(startMinutes + 30);

    // Objective tracker exposes focusTargetId for camera centering
    const draft: CharacterCreatorDraftState = {
      name: 'Mściwój',
      classId: 'miecz',
      attrs: buildInitialCreatorAttrs(ORIGIN_DATA),
      tagged: ['sieczna'],
      error: null
    };
    applyQuickStartPreset(draft, ORIGIN_DATA);
    createCharacter(
      director.state,
      { name: draft.name, classId: draft.classId, attributes: draft.attrs, tagged: draft.tagged },
      ORIGIN_DATA
    );
    director.enterBrzezinaSparingPhase();
    expect(captured.hub?.focusTargetId).toBe('npc_gnieworad');
  });
});
