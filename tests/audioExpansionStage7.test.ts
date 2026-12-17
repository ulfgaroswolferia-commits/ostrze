import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ostrzeAudio, type OstrzeMusicTheme } from '../src/game/audio/ostrzeAudio';

function createFakeAudioContext() {
  let startedSources = 0;
  let startedOscillators = 0;
  let createdFilters = 0;

  const makeParam = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn()
  });

  class FakeAudioContext {
    public state: AudioContextState = 'running';
    public sampleRate = 44100;
    public currentTime = 1.0;
    public destination = {};

    resume = vi.fn().mockResolvedValue(undefined);

    createBuffer(_ch: number, length: number) {
      const buf = new Float32Array(length);
      return { getChannelData: () => buf };
    }

    createBufferSource() {
      return {
        buffer: null,
        loop: false,
        connect: vi.fn(),
        start: vi.fn(() => {
          startedSources++;
        }),
        stop: vi.fn()
      };
    }

    createOscillator() {
      return {
        type: 'sine' as OscillatorType,
        frequency: makeParam(),
        connect: vi.fn(),
        start: vi.fn(() => {
          startedOscillators++;
        }),
        stop: vi.fn()
      };
    }

    createBiquadFilter() {
      createdFilters++;
      return {
        type: 'lowpass' as BiquadFilterType,
        frequency: makeParam(),
        Q: makeParam(),
        connect: vi.fn()
      };
    }

    createGain() {
      return {
        gain: makeParam(),
        connect: vi.fn(),
        disconnect: vi.fn()
      };
    }
  }

  return {
    FakeAudioContext,
    counts: () => ({ startedSources, startedOscillators, createdFilters }),
    resetCounts: () => {
      startedSources = 0;
      startedOscillators = 0;
      createdFilters = 0;
    }
  };
}

describe('Stage 7 Audio Expansion — Act III–VI Regional Themes & SFX', () => {
  const prevWindow = (globalThis as unknown as { window?: unknown }).window;
  const prevStorage = (globalThis as unknown as { localStorage?: unknown }).localStorage;
  const fake = createFakeAudioContext();

  beforeEach(() => {
    vi.useFakeTimers();
    fake.resetCounts();
    const store = new Map<string, string>();
    (globalThis as unknown as { localStorage: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v)
    };
    (globalThis as unknown as { window: unknown }).window = {
      AudioContext: fake.FakeAudioContext
    };
    ostrzeAudio.setVolume('music', 0.75);
    ostrzeAudio.setVolume('ambient', 0.85);
    ostrzeAudio.setVolume('sfx', 1.0);
  });

  afterEach(() => {
    ostrzeAudio.stopAmbience();
    ostrzeAudio.stopPhenomenonAudio();
    ostrzeAudio.setMuted(false);
    vi.useRealTimers();
    (globalThis as unknown as { window?: unknown }).window = prevWindow;
    (globalThis as unknown as { localStorage?: unknown }).localStorage = prevStorage;
  });

  it('synthesizes multi-voice filtered Web Audio phrases for all 5 Act III–VI regional music themes without leaks', () => {
    const regionalThemes: OstrzeMusicTheme[] = [
      'astral',
      'war_front',
      'capital',
      'sea_harbor',
      'vortex_finale'
    ];

    for (const theme of regionalThemes) {
      fake.resetCounts();
      ostrzeAudio.setMusicTheme(theme);
      expect(ostrzeAudio.getMusicTheme()).toBe(theme);

      vi.advanceTimersByTime(5000);
      const mid = fake.counts();
      expect(mid.startedOscillators, `${theme} should spawn multi-voice oscillators`).toBeGreaterThanOrEqual(2);
      expect(mid.createdFilters, `${theme} should route voices through lowpass filters`).toBeGreaterThanOrEqual(2);

      ostrzeAudio.stopMusic();
      expect(ostrzeAudio.getMusicTheme()).toBe('none');
      const afterStop = fake.counts().startedOscillators;
      vi.advanceTimersByTime(15000);
      expect(fake.counts().startedOscillators).toBe(afterStop);
    }
  });

  it('auto-maps Act IVa–VI ambience moods to regional themes and restores them after combat', () => {
    ostrzeAudio.setAmbience('war_camp');
    expect(ostrzeAudio.getMusicTheme()).toBe('war_front');

    ostrzeAudio.setAmbience('sea_coast');
    expect(ostrzeAudio.getMusicTheme()).toBe('sea_harbor');

    ostrzeAudio.setAmbience('void_vortex');
    expect(ostrzeAudio.getMusicTheme()).toBe('vortex_finale');

    ostrzeAudio.setMusicTheme('combat');
    expect(ostrzeAudio.getMusicTheme()).toBe('combat');

    ostrzeAudio.restoreExplorationMusic();
    expect(ostrzeAudio.getMusicTheme()).toBe('vortex_finale');
  });

  it('synthesizes musket volley, star-glass shatter, and Vortex pulse SFX and respects SFX channel volume', () => {
    const before = fake.counts();
    ostrzeAudio.playMusketVolleySfx(3);
    ostrzeAudio.playStarGlassShatterSfx(1.0);
    ostrzeAudio.playVortexPulseSfx(1.1);
    const after = fake.counts();

    expect(after.startedOscillators).toBeGreaterThan(before.startedOscillators + 8);
    expect(after.startedSources).toBeGreaterThan(before.startedSources + 6);

    // Muting SFX channel suppresses all 3 regional SFX
    ostrzeAudio.setVolume('sfx', 0);
    const mutedBefore = fake.counts();
    ostrzeAudio.playMusketVolleySfx(3);
    ostrzeAudio.playStarGlassShatterSfx(1.0);
    ostrzeAudio.playVortexPulseSfx(1.0);
    expect(fake.counts()).toEqual(mutedBefore);
  });
});
