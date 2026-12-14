import { describe, expect, it, vi } from 'vitest';
import { FloatingControlsController } from '../src/game/app/FloatingControlsController';
import { ORIGIN_DATA } from '../src/game/data/originData';
import { createEmptyOstrzeState } from '../src/game/rules/character';
import {
  ONBOARDING_TIPS,
  OnboardingController
} from '../src/game/ui/onboardingController';
import { renderHelpModalView } from '../src/game/ui/views/HelpModalView';

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    }
  };
}

function createFakeHost(): { host: HTMLElement; slots: Array<{ innerHTML: string }> } {
  const slots: Array<{ innerHTML: string }> = [];
  const prevDoc = (globalThis as { document?: unknown }).document;
  (globalThis as { document: unknown }).document = {
    createElement: () => {
      const el = {
        className: '',
        innerHTML: '',
        setAttribute: () => {},
        querySelector: () => null,
        querySelectorAll: () => []
      };
      return el;
    }
  };
  const host = {
    appendChild: (el: { innerHTML: string }) => {
      slots.push(el);
      return el;
    }
  } as unknown as HTMLElement;
  // restore helper via closure not needed during sync test; caller restores if desired
  void prevDoc;
  return { host, slots };
}

describe('UI, Mobile HUD, Adaptive Onboarding & Help Modal Audit', () => {
  it('adapts onboarding tips between Desktop and Touch devices and triggers first_stealth_zone', () => {
    const prevDoc = (globalThis as { document?: unknown }).document;
    try {
      const { host, slots } = createFakeHost();
      const ctrl = new OnboardingController(host, createMemoryStorage());

      // 1. Desktop yard tip mentions LPM and [Alt]
      ctrl.sync({
        visible: true,
        inCombat: false,
        hasCharacter: true,
        hasPendingLevelUp: false,
        hasLootedItems: false,
        isFirstYard: true,
        isTouchDevice: false
      });
      expect(ctrl.getActiveTipId()).toBe('yard_controls');
      expect(slots[0].innerHTML).toContain('LPM');
      expect(slots[0].innerHTML).toContain('Alt');

      // 2. Touch yard tip adapts to tap + [✦]
      ctrl.sync({
        visible: true,
        inCombat: false,
        hasCharacter: true,
        hasPendingLevelUp: false,
        hasLootedItems: false,
        isFirstYard: true,
        isTouchDevice: true
      });
      expect(slots[0].innerHTML).toContain('Stuknij');
      expect(slots[0].innerHTML).toContain('✦');

      // 3. Entering a stealth/patrol combat zone triggers first_stealth_zone
      ctrl.sync({
        visible: true,
        inCombat: false,
        hasCharacter: true,
        hasPendingLevelUp: false,
        hasLootedItems: false,
        isFirstYard: false,
        isStealthZone: true,
        isTouchDevice: true
      });
      expect(ctrl.getActiveTipId()).toBe('first_stealth_zone');
      expect(slots[0].innerHTML).toContain('👁️');

      // 4. Completing first_stealth_zone clears it permanently
      ctrl.completeTip('first_stealth_zone');
      expect(ctrl.getActiveTipId()).toBeNull();
      expect(ctrl.getCompletedTips()).toContain('first_stealth_zone');

      // Every tip has both desktop and touch copy
      for (const tip of Object.values(ONBOARDING_TIPS)) {
        expect(tip.touchBody && tip.touchBody.length > 10, `touchBody for ${tip.id}`).toBe(true);
        expect(tip.touchActionHint && tip.touchActionHint.length > 5, `touchActionHint for ${tip.id}`).toBe(true);
      }
    } finally {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  });

  it('renders updated HelpModalView controls (incl. Mobile/Tablet) and all new Act I-VI guide sections', () => {
    const closeSpy = vi.fn();
    const fakeRoot = {
      innerHTML: '',
      querySelectorAll: () => [],
      querySelector: () => null
    } as unknown as HTMLElement;

    renderHelpModalView({ root: fakeRoot, initialTab: 'controls', onClose: closeSpy });
    expect(fakeRoot.innerHTML).toContain('Akt I–VI');
    expect(fakeRoot.innerHTML).toContain('F / Home');
    expect(fakeRoot.innerHTML).toContain('Ctrl + S');
    expect(fakeRoot.innerHTML).toContain('Tab');
    expect(fakeRoot.innerHTML).toContain('QTE');
    expect(fakeRoot.innerHTML).toContain('Sterowanie dotykowe (Mobile / Tablet)');

    renderHelpModalView({ root: fakeRoot, initialTab: 'guide', onClose: closeSpy });
    expect(fakeRoot.innerHTML).toContain('Skradanie [C], patrole, podziemia i Alarm');
    expect(fakeRoot.innerHTML).toContain('Kuźnia (+1 / +2 / +3) i bezpieczna sprzedaż');
    expect(fakeRoot.innerHTML).toContain('Beczki z olejem, Włócznia i Faza 2 bossów');
  });

  it('wires journal, bestiary, attack actions and stealth/alert status badges into FloatingControlsController', () => {
    const prevDoc = (globalThis as { document?: unknown }).document;
    const created: Array<{ className: string; innerHTML: string }> = [];
    const badgesEl = { innerHTML: '' };
    const makeMockEl = (): Record<string, unknown> => {
      const el: Record<string, unknown> = {
        type: '',
        className: '',
        innerHTML: '',
        textContent: '',
        title: '',
        style: {},
        dataset: {},
        disabled: false,
        classList: { toggle: () => {} },
        setAttribute: () => {},
        addEventListener: () => {},
        remove: () => {},
        querySelector: (sel: string) => (sel === '.ostrze-mobile-status-badges' ? badgesEl : null),
        querySelectorAll: () => []
      };
      return el;
    };
    (globalThis as { document: unknown }).document = {
      createElement: () => {
        const el = makeMockEl();
        created.push(el as unknown as { className: string; innerHTML: string });
        return el;
      },
      body: {
        appendChild: () => {},
        classList: { toggle: () => {} }
      },
      documentElement: {},
      fullscreenEnabled: false,
      fullscreenElement: null,
      addEventListener: () => {}
    };

    try {
      const state = createEmptyOstrzeState(ORIGIN_DATA, 42);
      state.vars.ulfgrod_patrol_alert = 2;
      const ctrl = new FloatingControlsController({
        engine: {
          activeCustomSceneId: 'ulfgrod',
          combatState: { active: false },
          isStealthActive: true,
          player: { combat: { hp: 30, maxHp: 30 } },
          map: { name: 'Ulfgród' },
          npcs: []
        } as unknown as ConstructorParameters<typeof FloatingControlsController>[0]['engine'],
        sceneView: {
          isHighlightPinned: false,
          explorationAttackMode: false,
          centerCameraOnPlayer: () => {},
          rotateCamera: () => {}
        } as unknown as ConstructorParameters<typeof FloatingControlsController>[0]['sceneView'],
        modalUi: {
          hasOpenModal: () => false,
          isHelpModalOpen: () => false,
          closeHelpModal: () => {},
          showHelpModal: () => {}
        } as unknown as ConstructorParameters<typeof FloatingControlsController>[0]['modalUi'],
        state,
        hudRoot: { querySelectorAll: () => [] } as unknown as HTMLElement,
        isShowcase3DMode: false,
        onRefreshUi: () => {},
        onOpenCharacterSheet: () => {},
        onOpenWorldMap: () => {},
        onOpenCampfire: () => {},
        onOpenPauseMenu: () => {},
        onToggleChronicle: () => {}
      });

      const drawer = created.find((e) => e.className === 'ostrze-mobile-drawer-backdrop');
      expect(drawer?.innerHTML).toContain('data-mobile-drawer-action="journal"');
      expect(drawer?.innerHTML).toContain('data-mobile-drawer-action="bestiary"');
      expect(drawer?.innerHTML).toContain('data-mobile-drawer-action="attack"');

      ctrl.sync();
      expect(badgesEl.innerHTML).toContain('👁️');
      expect(badgesEl.innerHTML).toContain('🚨 2/3');
      ctrl.dispose();
    } finally {
      (globalThis as { document?: unknown }).document = prevDoc;
    }
  });
});
