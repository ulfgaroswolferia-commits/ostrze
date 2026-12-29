import { describe, expect, it } from 'vitest';
import {
  getCombatShockwavePalette,
  getTelegraphVisualStyle,
  isFirearmAttacker
} from '@ulf/renderer/isoSceneView';
import { registerOstrzeEngineDomainHooks } from '../src/engine-bridge/ostrzeEngineDomainHooks';

registerOstrzeEngineDomainHooks();

describe('Walka & Czytelność Taktyczna 2.0 (Combat VFX)', () => {
  it('distinguishes black-powder firearm attackers from bows and melee weapons', () => {
    expect(isFirearmAttacker({ id: 'enemy_jarnowski_strzelec', name: 'Jarnowski Strzelec' })).toBe(true);
    expect(isFirearmAttacker({ id: 'boss_setnik_hauk', name: 'Setnik Hauk' })).toBe(true);
    expect(isFirearmAttacker({ id: 'hero', mainHand: 'muszkiet_lontowy' })).toBe(true);
    expect(isFirearmAttacker({ id: 'hero', mainHand: 'rusznica_szkarada' })).toBe(true);

    expect(isFirearmAttacker({ id: 'enemy_bandyta_lucznik', name: 'Łucznik', mainHand: 'luk_krotki' })).toBe(false);
    expect(isFirearmAttacker({ id: 'hero', mainHand: 'miecz_ostrza' })).toBe(false);
  });

  it('provides distinct elemental color palettes for boss telegraph ground zones', () => {
    const bog = getTelegraphVisualStyle('bog_surge');
    const astral = getTelegraphVisualStyle('astral_rift');
    const terror = getTelegraphVisualStyle('terror_howl');
    const rally = getTelegraphVisualStyle('rally_order');
    const cleave = getTelegraphVisualStyle('heavy_cleave');

    expect(bog.fillColor).not.toBe(cleave.fillColor);
    expect(astral.fillColor).toBe(terror.fillColor);
    expect(astral.fillColor).not.toBe(cleave.fillColor);
    expect(rally.fillColor).not.toBe(cleave.fillColor);
  });

  it('defines distinct shockwave palettes for synergy, guard_break, and execution', () => {
    const syn = getCombatShockwavePalette('synergy');
    const gb = getCombatShockwavePalette('guard_break');
    const exec = getCombatShockwavePalette('execution');

    expect(syn.ringColor).not.toBe(gb.ringColor);
    expect(gb.ringColor).not.toBe(exec.ringColor);
    expect(exec.maxRadiusPx).toBeGreaterThan(gb.maxRadiusPx);
    expect(syn.particleColors.length).toBeGreaterThanOrEqual(3);
    expect(gb.particleColors.length).toBeGreaterThanOrEqual(3);
    expect(exec.particleColors.length).toBeGreaterThanOrEqual(3);
  });
});
