import { afterEach, describe, expect, it } from 'vitest';
import {
  classifyFootstepSurface,
  isWetFootstepPhenomenon,
  ostrzeAudio,
  resolveAcousticSpaceProfile,
  type StoryStingerKind
} from '../src/game/audio/ostrzeAudio';

describe('Reżyseria Audio 2.0', () => {
  afterEach(() => {
    ostrzeAudio.stopAmbience();
    ostrzeAudio.stopPhenomenonAudio();
    ostrzeAudio.setDialogueDucking(false);
    ostrzeAudio.setAcousticProfile('outdoor');
    ostrzeAudio.setBossCombatPhase(1);
    ostrzeAudio.setMuted(false);
  });

  it('classifies all 8 footstep surfaces and wet weather phenomena', () => {
    expect(classifyFootstepSurface('forest_grass')).toBe('grass');
    expect(classifyFootstepSurface('dirt_path')).toBe('dirt');
    expect(classifyFootstepSurface('war_mud')).toBe('mud');
    expect(classifyFootstepSurface('coastal_sand')).toBe('sand');
    expect(classifyFootstepSurface('ash_glass')).toBe('glass_ash');
    expect(classifyFootstepSurface('wood_planks')).toBe('wood');
    expect(classifyFootstepSurface('bridge_wood')).toBe('wood');
    expect(classifyFootstepSurface('capital_cobble')).toBe('stone');
    expect(classifyFootstepSurface('sewer_water')).toBe('water');

    expect(isWetFootstepPhenomenon('ulewa')).toBe(true);
    expect(isWetFootstepPhenomenon('grad')).toBe(true);
    expect(isWetFootstepPhenomenon('mgla_poranna')).toBe(false);
    expect(isWetFootstepPhenomenon(null)).toBe(false);
  });

  it('resolves acoustic space profiles per location, ambience, and outdoor flag', () => {
    expect(resolveAcousticSpaceProfile('brzezina_dziedziniec', 'town', true)).toBe('outdoor');
    expect(resolveAcousticSpaceProfile('ulfgrod', 'town', true)).toBe('stone_hall');
    expect(resolveAcousticSpaceProfile('karczma_wnetrze', 'town', false)).toBe('stone_hall');
    expect(resolveAcousticSpaceProfile('loch_pod_palacem', 'dungeon', false)).toBe('dungeon');
    expect(resolveAcousticSpaceProfile('kopalnia_gluszec', 'creepy_forest', false)).toBe('dungeon');
    expect(resolveAcousticSpaceProfile('obserwatorium', 'dawn', true)).toBe('astral_void');
    expect(resolveAcousticSpaceProfile('wir_lysa_skala', 'void_vortex', true)).toBe('astral_void');
  });

  it('supports two-phase boss_combat music and restores exploration theme afterwards', () => {
    ostrzeAudio.setMusicTheme('town');
    expect(ostrzeAudio.getMusicTheme()).toBe('town');

    ostrzeAudio.setBossCombatPhase(1);
    ostrzeAudio.setMusicTheme('boss_combat');
    expect(ostrzeAudio.getMusicTheme()).toBe('boss_combat');
    expect(ostrzeAudio.getBossCombatPhase()).toBe(1);

    ostrzeAudio.setBossCombatPhase(2);
    expect(ostrzeAudio.getBossCombatPhase()).toBe(2);

    // Ambience changes during boss battle should preserve boss_combat and update exploration fallback
    ostrzeAudio.setAmbience('sea_coast');
    expect(ostrzeAudio.getMusicTheme()).toBe('boss_combat');

    ostrzeAudio.restoreExplorationMusic();
    expect(ostrzeAudio.getMusicTheme()).toBe('sea_harbor');
    expect(ostrzeAudio.getBossCombatPhase()).toBe(1);
  });

  it('handles dialogue ducking, acoustic profile transitions, and all 5 story stingers safely', () => {
    ostrzeAudio.setDialogueDucking(true);
    expect(ostrzeAudio.isDialogueDucked()).toBe(true);
    ostrzeAudio.setDialogueDucking(false);
    expect(ostrzeAudio.isDialogueDucked()).toBe(false);

    ostrzeAudio.setAcousticProfile('dungeon');
    expect(ostrzeAudio.getAcousticProfile()).toBe('dungeon');
    ostrzeAudio.setAcousticProfile('astral_void');
    expect(ostrzeAudio.getAcousticProfile()).toBe('astral_void');

    const stingers: StoryStingerKind[] = [
      'boss_intro',
      'boss_defeat',
      'area_discovery',
      'act_complete',
      'secret_found'
    ];
    for (const kind of stingers) {
      expect(() => ostrzeAudio.playStoryStinger(kind)).not.toThrow();
    }

    expect(() => ostrzeAudio.playFootstep('war_mud', false, true)).not.toThrow();
    expect(() => ostrzeAudio.playFootstep('ash_glass', true, false)).not.toThrow();
    expect(() => ostrzeAudio.playFootstep('wood_planks', false, true)).not.toThrow();
  });

  it('supports early-game music themes (town, forest, creepy) without throwing', () => {
    for (const theme of ['town', 'forest', 'creepy'] as const) {
      expect(() => ostrzeAudio.setMusicTheme(theme)).not.toThrow();
      expect(ostrzeAudio.getMusicTheme()).toBe(theme);
    }
  });
});
