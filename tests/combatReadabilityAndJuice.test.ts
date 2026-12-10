import { describe, expect, it } from 'vitest';
import {
  advanceGhostHpRatio,
  classifyFloatingCombatPopup,
  computeFloatingPopupStagger,
  formatActorCombatStatusStrip
} from '@ulf/renderer/sceneMotion';

describe('Combat 3D AA Readability & Juice Helpers', () => {
  it('classifies floating combat popups into 3 distinct typographic tiers', () => {
    const crit = classifyFloatingCombatPopup('-28 KRYT! 💥');
    expect(crit.tier).toBe('major');
    expect(crit.fontSize).toBe(17);
    expect(crit.isCritical).toBe(true);

    const guardBreak = classifyFloatingCombatPopup('PRZEŁAMANIE GARDY!');
    expect(guardBreak.tier).toBe('major');
    expect(guardBreak.fontSize).toBe(17);

    const normal = classifyFloatingCombatPopup('-14');
    expect(normal.tier).toBe('normal');
    expect(normal.fontSize).toBe(13);
    expect(normal.isCritical).toBe(false);

    const status = classifyFloatingCombatPopup('🩸 KRWAWIENIE');
    expect(status.tier).toBe('subtle');
    expect(status.fontSize).toBe(12);

    const dodge = classifyFloatingCombatPopup('UNIK');
    expect(dodge.tier).toBe('subtle');
    expect(dodge.fontSize).toBe(12);
  });

  it('staggers simultaneous floating popups on the same tile vertically and horizontally', () => {
    const s0 = computeFloatingPopupStagger(0);
    const s1 = computeFloatingPopupStagger(1);
    const s2 = computeFloatingPopupStagger(2);

    expect(s0).toEqual({ offsetX: 0, offsetY: 0 });
    expect(s1.offsetY).toBeLessThan(s0.offsetY);
    expect(s2.offsetY).toBeLessThan(s1.offsetY);
    expect(s1.offsetX).toBeGreaterThan(0);
    expect(s2.offsetX).toBeLessThan(0);
  });

  it('smoothly drains ghost HP bar on damage and snaps immediately on heal or reduced-motion', () => {
    const drained = advanceGhostHpRatio(1.0, 0.5, 0.2, false);
    expect(drained).toBeGreaterThan(0.5);
    expect(drained).toBeLessThan(1.0);

    // Heals snap immediately
    expect(advanceGhostHpRatio(0.4, 0.8, 0.1, false)).toBe(0.8);
    // Reduced motion snaps immediately
    expect(advanceGhostHpRatio(1.0, 0.5, 0.1, true)).toBe(0.5);
  });

  it('formats deduplicated overhead status & Guard icons capped at 4 icons', () => {
    const strip = formatActorCombatStatusStrip({
      defending: true,
      dazedHeadTurns: 1,
      crippledLegsTurns: 2,
      extraIcons: ['🩸', '🔥', '🩸', '😱']
    });
    expect(strip).toBe('🛡️ 💫 🦿 🩸');
  });
});
