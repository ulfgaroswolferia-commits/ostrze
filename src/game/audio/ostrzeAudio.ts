import { CombatAudioEngine } from '@ulf/audio/combatAudio';

/**
 * Audio facade for Ostrze 2.5D.
 * Provides procedural Web Audio UI/dialogue/quest chimes, beast/creature SFX,
 * looping location ambiences with subtle accents, and a parallel atmospheric phenomenon layer.
 * Respects `ulf_crpg_audio_muted`.
 */
export type OstrzeAmbienceMood =
  | 'none'
  | 'town'
  | 'dawn'
  | 'forest'
  | 'creepy_forest'
  | 'night_storm'
  | 'dungeon'
  | 'war_camp'
  | 'sea_coast'
  | 'void_vortex';
export type OstrzeMusicTheme =
  | 'none'
  | 'town'
  | 'forest'
  | 'creepy'
  | 'combat'
  | 'boss_combat'
  | 'astral'
  | 'war_front'
  | 'capital'
  | 'sea_harbor'
  | 'vortex_finale';
export type AcousticSpaceProfile = 'outdoor' | 'stone_hall' | 'dungeon' | 'astral_void';
export type StoryStingerKind =
  | 'boss_intro'
  | 'boss_defeat'
  | 'area_discovery'
  | 'act_complete'
  | 'secret_found';
export type FootstepSurfaceKind =
  | 'grass'
  | 'dirt'
  | 'mud'
  | 'sand'
  | 'glass_ash'
  | 'wood'
  | 'stone'
  | 'water';
export type AudioVolumeChannel = 'music' | 'ambient' | 'sfx';

const AUDIO_VOLUMES_KEY = 'ulf_crpg_audio_volumes';
const DEFAULT_AUDIO_VOLUMES: Record<AudioVolumeChannel, number> = {
  music: 0.75,
  ambient: 0.85,
  sfx: 1.0
};

export function classifyFootstepSurface(terrain: string): FootstepSurfaceKind {
  if (terrain === 'abyss_water' || terrain === 'sewer_water') return 'water';
  if (terrain === 'war_mud') return 'mud';
  if (terrain === 'coastal_sand') return 'sand';
  if (terrain === 'ash_glass') return 'glass_ash';
  if (
    terrain === 'wood_planks' ||
    terrain === 'bridge_wood' ||
    terrain === 'dock_wood' ||
    terrain === 'tavern_floor' ||
    terrain.includes('wood') ||
    terrain.includes('plank') ||
    terrain.includes('bridge')
  ) {
    return 'wood';
  }
  if (terrain === 'forest_grass' || terrain === 'forest_soil') return 'grass';
  if (terrain === 'dirt_path' || terrain === 'scorched_earth') return 'dirt';
  return 'stone';
}

export function isWetFootstepPhenomenon(phenomenonId: string | null | undefined): boolean {
  return phenomenonId === 'ulewa' || phenomenonId === 'grad';
}

export function resolveAcousticSpaceProfile(
  sceneOrMapId: string | null | undefined,
  mood: OstrzeAmbienceMood = 'none',
  isOutdoor = true
): AcousticSpaceProfile {
  const id = (sceneOrMapId ?? '').toLowerCase();
  if (
    mood === 'void_vortex' ||
    id.includes('obserwatorium') ||
    id.includes('wieza_gwiazd') ||
    id.includes('rdzen') ||
    id.includes('wir_') ||
    id.includes('lysa_skala') ||
    id.includes('astral') ||
    id.includes('czarne_szklo')
  ) {
    return 'astral_void';
  }
  if (
    mood === 'dungeon' ||
    id.includes('loch') ||
    id.includes('krypta') ||
    id.includes('kopalnia') ||
    id.includes('piwnic') ||
    id.includes('kanal') ||
    id.includes('podziem') ||
    id.includes('jaskini')
  ) {
    return 'dungeon';
  }
  if (
    !isOutdoor ||
    id.includes('karczma') ||
    id.includes('palac') ||
    id.includes('zamek') ||
    id.includes('twierdz') ||
    id.includes('kuznia') ||
    id.includes('swiatynia') ||
    id.includes('sala') ||
    id.includes('ulfgrod') ||
    id.includes('cytadel')
  ) {
    return 'stone_hall';
  }
  return 'outdoor';
}

export type OstrzeCreatureSoundKind =
  | 'witch_cackle'
  | 'wraith_moan'
  | 'ghost_breath'
  | 'wolf_growl'
  | 'boar_grunt'
  | 'viper_hiss'
  | 'utopiec_gurgle'
  | 'blednik_chime'
  | 'skrzat_snicker';

const ORIGIN_ENEMY_VOICE_MAP: Record<string, OstrzeCreatureSoundKind> = {
  wilk: 'wolf_growl',
  dzik: 'boar_grunt',
  zmija_lesna: 'viper_hiss',
  utopiec: 'utopiec_gurgle',
  blednik: 'blednik_chime',
  skrzat_zlosnik: 'skrzat_snicker',
  upior_nocy: 'wraith_moan',
  upior_zwiadowca: 'wraith_moan',
  // Akt III–VI przeciwnicy i bossowie (obie formy ID: kanoniczne i z prefixem boss_)
  straz_szklanna: 'blednik_chime',
  straznik_progu: 'wraith_moan',
  szeptacz: 'ghost_breath',
  kustosz_kabli: 'blednik_chime',
  pelnomocnik_rdzenia: 'wraith_moan',
  boss_pelnomocnik_rdzenia: 'wraith_moan',
  upior_schodow: 'wraith_moan',
  niespiacy_straznik: 'ghost_breath',
  boss_niespiacy_straznik: 'ghost_breath',
  sluga_wiru: 'ghost_breath',
  straznik_czarnego_szkla: 'blednik_chime',
  boss_straznik_czarnego_szkla: 'blednik_chime',
  istota_wir: 'wraith_moan',
  boss_istota_wir: 'wraith_moan'
};

class OstrzeAudioManager {
  private ctx: AudioContext | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private musicBus: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private reverbSend: GainNode | null = null;
  private reverbWet: GainNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbDelay: DelayNode | null = null;
  private reverbDelayFeedback: GainNode | null = null;
  private reverbDelayFilter: BiquadFilterNode | null = null;
  private acousticProfile: AcousticSpaceProfile = 'outdoor';
  private mobileLowPowerAudio = false;
  private dialogueDucked = false;
  private stingerDuckActive = false;
  private stingerDuckTimer: ReturnType<typeof setTimeout> | null = null;
  private bossCombatPhase: 1 | 2 = 1;

  private ambienceGain: GainNode | null = null;
  private ambienceSource: AudioBufferSourceNode | null = null;
  private ambienceAccentTimer: ReturnType<typeof setInterval> | null = null;
  private currentMood: OstrzeAmbienceMood = 'none';

  private phenomenonGain: GainNode | null = null;
  private phenomenonSource: AudioBufferSourceNode | null = null;
  private phenomenonOsc: OscillatorNode | null = null;
  private phenomenonAccentTimer: ReturnType<typeof setInterval> | null = null;
  private currentPhenomenonId: string | null = null;
  private backgroundSuspended = false;

  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private currentMusicTheme: OstrzeMusicTheme = 'none';
  private explorationMusicTheme: OstrzeMusicTheme = 'none';
  private musicStep = 0;
  private lastFootstepMs = 0;
  private baseAmbienceVolume = 0.03;
  private basePhenomenonVolume = 0.025;
  private volumes: Record<AudioVolumeChannel, number> = this.loadVolumes();

  private loadVolumes(): Record<AudioVolumeChannel, number> {
    try {
      if (typeof localStorage === 'undefined') return { ...DEFAULT_AUDIO_VOLUMES };
      const raw = localStorage.getItem(AUDIO_VOLUMES_KEY);
      if (!raw) return { ...DEFAULT_AUDIO_VOLUMES };
      const parsed = JSON.parse(raw) as Partial<Record<AudioVolumeChannel, number>>;
      return {
        music: this.clampVol(parsed.music, DEFAULT_AUDIO_VOLUMES.music),
        ambient: this.clampVol(parsed.ambient, DEFAULT_AUDIO_VOLUMES.ambient),
        sfx: this.clampVol(parsed.sfx, DEFAULT_AUDIO_VOLUMES.sfx)
      };
    } catch {
      return { ...DEFAULT_AUDIO_VOLUMES };
    }
  }

  private clampVol(v: unknown, fallback: number): number {
    if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
    return Math.max(0, Math.min(1, Number(v.toFixed(2))));
  }

  public getVolume(channel: AudioVolumeChannel): number {
    return this.volumes[channel];
  }

  public setVolume(channel: AudioVolumeChannel, value: number): number {
    const clamped = this.clampVol(value, DEFAULT_AUDIO_VOLUMES[channel]);
    this.volumes[channel] = clamped;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(AUDIO_VOLUMES_KEY, JSON.stringify(this.volumes));
      }
    } catch {
      // ignore storage errors
    }
    if (channel === 'ambient' && this.ctx) {
      const now = this.ctx.currentTime;
      if (this.ambienceGain) {
        this.ambienceGain.gain.setTargetAtTime(this.baseAmbienceVolume * clamped, now, 0.08);
      }
      if (this.phenomenonGain) {
        this.phenomenonGain.gain.setTargetAtTime(this.basePhenomenonVolume * clamped, now, 0.08);
      }
    }
    if (channel === 'sfx') {
      CombatAudioEngine.getInstance().setSfxVolume(clamped);
    }
    return clamped;
  }

  public suspendForBackground(): void {
    this.backgroundSuspended = true;
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => undefined);
    }
  }

  public resumeFromBackground(): void {
    this.backgroundSuspended = false;
    if (this.isMuted()) return;
    if (this.ctx && (this.ctx.state as string) !== 'running') {
      this.ctx.resume().catch(() => undefined);
    }
    if (this.currentMood !== 'none' && !this.ambienceSource) {
      this.setAmbience(this.currentMood, { preserveMusicTheme: true });
    }
    if (this.currentPhenomenonId && !this.phenomenonSource && !this.phenomenonOsc) {
      this.setPhenomenonAudio(this.currentPhenomenonId);
    }
  }

  public playStealthToggleSfx(entering: boolean): void {
    if (this.isMuted()) return;
    if (entering) {
      this.playNoiseBurst(0.14, 'bandpass', 620, 1.8, 0.024, 0, 'sfx');
      this.playTone(210, 0.12, 'sine', 0.016, 0.02, 138, 'sfx');
    } else {
      this.playNoiseBurst(0.1, 'bandpass', 880, 1.6, 0.02, 0, 'sfx');
      this.playTone(165, 0.1, 'sine', 0.014, 0.01, 240, 'sfx');
    }
  }

  private isMuted(): boolean {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem('ulf_crpg_audio_muted') === 'true';
    } catch {
      return false;
    }
  }

  private detectMobileLowPower(): boolean {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    return (navigator.maxTouchPoints ?? 0) > 0 && window.innerWidth <= 960;
  }

  public setMobileAudioProfile(isMobile: boolean): void {
    this.mobileLowPowerAudio = isMobile;
  }

  public getAcousticProfile(): AcousticSpaceProfile {
    return this.acousticProfile;
  }

  public isDialogueDucked(): boolean {
    return this.dialogueDucked;
  }

  public getBossCombatPhase(): 1 | 2 {
    return this.bossCombatPhase;
  }

  public setBossCombatPhase(phase: 1 | 2): void {
    this.bossCombatPhase = phase;
  }

  private getChannelDestination(ctx: AudioContext, channel: AudioVolumeChannel): AudioNode {
    if (channel === 'music' && this.musicBus) return this.musicBus;
    if (channel === 'ambient' && this.ambientBus) return this.ambientBus;
    if (channel === 'sfx' && this.sfxBus) return this.sfxBus;
    return this.masterCompressor ?? ctx.destination;
  }

  private createProceduralImpulseResponse(
    ctx: AudioContext,
    durationSec: number,
    decay: number,
    highCutAlpha: number
  ): AudioBuffer {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.max(512, Math.floor(sampleRate * durationSec));
    const buffer = ctx.createBuffer(2, length, sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        const white = Math.random() * 2 - 1;
        lp = lp + highCutAlpha * (white - lp);
        data[i] = lp * env;
      }
    }
    return buffer;
  }

  private initAudioGraph(ctx: AudioContext): void {
    if (this.musicBus && this.ambientBus && this.sfxBus) return;
    this.mobileLowPowerAudio = this.detectMobileLowPower();

    const masterOut: AudioNode =
      typeof ctx.createDynamicsCompressor === 'function'
        ? (() => {
            const comp = ctx.createDynamicsCompressor();
            comp.threshold.setValueAtTime(-14, ctx.currentTime);
            comp.knee.setValueAtTime(18, ctx.currentTime);
            comp.ratio.setValueAtTime(4, ctx.currentTime);
            comp.attack.setValueAtTime(0.006, ctx.currentTime);
            comp.release.setValueAtTime(0.18, ctx.currentTime);
            comp.connect(ctx.destination);
            this.masterCompressor = comp;
            return comp;
          })()
        : ctx.destination;

    this.musicBus = ctx.createGain();
    this.ambientBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(masterOut);
    this.ambientBus.connect(masterOut);
    this.sfxBus.connect(masterOut);

    // Spatial reverb send (desktop: procedural ConvolverNode; mobile: lightweight filtered DelayNode)
    try {
      this.reverbSend = ctx.createGain();
      this.reverbWet = ctx.createGain();
      this.reverbWet.gain.setValueAtTime(0.0001, ctx.currentTime);
      this.reverbWet.connect(masterOut);

      if (!this.mobileLowPowerAudio && typeof ctx.createConvolver === 'function') {
        this.reverbConvolver = ctx.createConvolver();
        this.reverbSend.connect(this.reverbConvolver);
        this.reverbConvolver.connect(this.reverbWet);
      } else if (typeof ctx.createDelay === 'function') {
        this.reverbDelay = ctx.createDelay(0.5);
        this.reverbDelayFilter = ctx.createBiquadFilter();
        this.reverbDelayFilter.type = 'lowpass';
        this.reverbDelayFilter.frequency.setValueAtTime(1800, ctx.currentTime);
        this.reverbDelayFeedback = ctx.createGain();
        this.reverbDelayFeedback.gain.setValueAtTime(0.22, ctx.currentTime);

        this.reverbSend.connect(this.reverbDelay);
        this.reverbDelay.connect(this.reverbDelayFilter);
        this.reverbDelayFilter.connect(this.reverbWet);
        this.reverbDelayFilter.connect(this.reverbDelayFeedback);
        this.reverbDelayFeedback.connect(this.reverbDelay);
      }

      // Route SFX fully and music subtly into spatial reverb send
      this.sfxBus.connect(this.reverbSend);
      const musicRevSend = ctx.createGain();
      musicRevSend.gain.setValueAtTime(0.22, ctx.currentTime);
      this.musicBus.connect(musicRevSend);
      musicRevSend.connect(this.reverbSend);
    } catch {
      // Graceful fallback to dry output in minimal AudioContext mocks
      this.reverbSend = null;
      this.reverbWet = null;
    }

    this.applyAcousticProfileNodes();
    this.updateBusDucking(0.05);
  }

  private applyAcousticProfileNodes(): void {
    if (!this.ctx || !this.reverbWet) return;
    const now = this.ctx.currentTime;
    const profile = this.acousticProfile;
    const wetTarget =
      profile === 'outdoor'
        ? 0.0001
        : profile === 'stone_hall'
          ? 0.2
          : profile === 'dungeon'
            ? 0.34
            : 0.4;
    if (typeof this.reverbWet.gain.setTargetAtTime === 'function') {
      this.reverbWet.gain.setTargetAtTime(wetTarget, now, 0.14);
    } else {
      this.reverbWet.gain.setValueAtTime?.(wetTarget, now);
    }

    if (this.reverbConvolver && profile !== 'outdoor') {
      const cfg =
        profile === 'stone_hall'
          ? { dur: 0.95, decay: 2.8, alpha: 0.32 }
          : profile === 'dungeon'
            ? { dur: 1.55, decay: 2.3, alpha: 0.22 }
            : { dur: 1.85, decay: 2.0, alpha: 0.52 };
      try {
        this.reverbConvolver.buffer = this.createProceduralImpulseResponse(
          this.ctx,
          cfg.dur,
          cfg.decay,
          cfg.alpha
        );
      } catch {
        // ignore if mock convolver rejects buffer
      }
    } else if (this.reverbDelay && this.reverbDelayFeedback && this.reverbDelayFilter && profile !== 'outdoor') {
      const cfg =
        profile === 'stone_hall'
          ? { delay: 0.11, fb: 0.24, lp: 1900 }
          : profile === 'dungeon'
            ? { delay: 0.175, fb: 0.36, lp: 1350 }
            : { delay: 0.21, fb: 0.42, lp: 2800 };
      this.reverbDelay.delayTime.setTargetAtTime(cfg.delay, now, 0.12);
      this.reverbDelayFeedback.gain.setTargetAtTime(cfg.fb, now, 0.12);
      this.reverbDelayFilter.frequency.setTargetAtTime(cfg.lp, now, 0.12);
    }
  }

  public setAcousticProfile(profile: AcousticSpaceProfile): void {
    if (this.acousticProfile === profile) return;
    this.acousticProfile = profile;
    this.applyAcousticProfileNodes();
  }

  private updateBusDucking(rampSec = 0.35): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const tc = Math.max(0.02, rampSec * 0.35);
    const musicMult = this.stingerDuckActive ? 0.28 : this.dialogueDucked ? 0.55 : 1.0;
    const ambientMult = this.stingerDuckActive ? 0.65 : this.dialogueDucked ? 0.75 : 1.0;
    if (this.musicBus) {
      if (typeof this.musicBus.gain.setTargetAtTime === 'function') {
        this.musicBus.gain.setTargetAtTime(musicMult, now, tc);
      } else {
        this.musicBus.gain.setValueAtTime?.(musicMult, now);
      }
    }
    if (this.ambientBus) {
      if (typeof this.ambientBus.gain.setTargetAtTime === 'function') {
        this.ambientBus.gain.setTargetAtTime(ambientMult, now, tc);
      } else {
        this.ambientBus.gain.setValueAtTime?.(ambientMult, now);
      }
    }
  }

  public setDialogueDucking(active: boolean): void {
    if (this.dialogueDucked === active) return;
    this.dialogueDucked = active;
    this.updateBusDucking(0.32);
  }

  private triggerStingerDuck(durationMs: number): void {
    this.stingerDuckActive = true;
    this.updateBusDucking(0.14);
    if (this.stingerDuckTimer !== null) {
      clearTimeout(this.stingerDuckTimer);
    }
    this.stingerDuckTimer = setTimeout(() => {
      this.stingerDuckTimer = null;
      this.stingerDuckActive = false;
      this.updateBusDucking(0.55);
    }, durationMs);
  }

  private ensureContext(): AudioContext | null {
    if (
      typeof window === 'undefined' ||
      this.isMuted() ||
      this.backgroundSuspended ||
      (typeof document !== 'undefined' && document.hidden)
    ) {
      return null;
    }
    try {
      if (!this.ctx) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!Ctx) return null;
        this.ctx = new Ctx();
        this.initAudioGraph(this.ctx);
      }
      if ((this.ctx.state as string) !== 'running') {
        this.ctx.resume().catch(() => undefined);
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playFilteredTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    gainPeak: number,
    filterFreq: number,
    delaySec = 0,
    endFreq?: number,
    channel: AudioVolumeChannel = 'music',
    attackSec = 0.08
  ): void {
    const scaledPeak = gainPeak * this.volumes[channel];
    if (
      scaledPeak <= 0.0002 ||
      !Number.isFinite(freq) ||
      freq <= 0 ||
      !Number.isFinite(durationSec) ||
      durationSec <= 0
    ) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (typeof endFreq === 'number' && Number.isFinite(endFreq)) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + durationSec);
    }
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(0.9, now);

    const safeAttack = Math.min(attackSec, durationSec * 0.4);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(scaledPeak, now + safeAttack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.getChannelDestination(ctx, channel));
    osc.start(now);
    osc.stop(now + durationSec + 0.04);
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.08,
    delaySec = 0,
    endFreq?: number,
    channel: AudioVolumeChannel = 'sfx'
  ): void {
    const scaledPeak = gainPeak * this.volumes[channel];
    if (
      scaledPeak <= 0.0002 ||
      !Number.isFinite(freq) ||
      freq <= 0 ||
      !Number.isFinite(durationSec) ||
      durationSec <= 0
    ) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (typeof endFreq === 'number' && Number.isFinite(endFreq)) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    }
    const safeAttack = Math.min(0.015, durationSec * 0.4);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(scaledPeak, now + safeAttack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(this.getChannelDestination(ctx, channel));
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playNoiseBurst(
    durationSec: number,
    filterType: BiquadFilterType,
    filterFreq: number,
    q = 1.0,
    gainPeak = 0.04,
    delaySec = 0,
    channel: AudioVolumeChannel = 'sfx'
  ): void {
    if (!Number.isFinite(durationSec) || durationSec <= 0) return;
    const scaledPeak = gainPeak * this.volumes[channel];
    if (scaledPeak <= 0.0002) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime + delaySec;
      const sampleRate = ctx.sampleRate || 44100;
      const length = Math.max(256, Math.floor(sampleRate * durationSec));
      const buffer = ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, now);
      filter.Q.setValueAtTime(q, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(scaledPeak, now + Math.min(0.02, durationSec * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.getChannelDestination(ctx, channel));
      src.start(now);
      src.stop(now + durationSec + 0.02);
    } catch {
      // Ignore transient WebAudio scheduling errors
    }
  }

  private createFilteredNoiseBuffer(ctx: AudioContext, seconds: number, smoothFactor: number, scale: number): AudioBuffer {
    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.max(1024, Math.floor(sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + smoothFactor * white) / (1 + smoothFactor);
      data[i] = last * scale;
    }
    return buffer;
  }

  public getMuted(): boolean {
    return this.isMuted();
  }

  public getActiveAmbience(): OstrzeAmbienceMood {
    return this.currentMood;
  }

  public getActivePhenomenonAudio(): string | null {
    return this.currentPhenomenonId;
  }

  public toggleMute(): boolean {
    const next = !this.isMuted();
    this.setMuted(next);
    return next;
  }

  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.currentMood !== 'none' && !this.ambienceSource) {
      const mood = this.currentMood;
      this.currentMood = 'none';
      this.setAmbience(mood, { preserveMusicTheme: true });
    }
    if (this.currentPhenomenonId && !this.phenomenonSource && !this.phenomenonOsc) {
      const ph = this.currentPhenomenonId;
      this.currentPhenomenonId = null;
      this.setPhenomenonAudio(ph);
    }
  }

  public playUiClick(): void {
    this.playTone(320, 0.055, 'triangle', 0.045, 0, 190);
  }

  public playDialogueCheck(success: boolean): void {
    if (success) {
      this.playTone(440, 0.14, 'triangle', 0.06, 0);
      this.playTone(659.25, 0.22, 'sine', 0.06, 0.07);
    } else {
      this.playTone(190, 0.18, 'sawtooth', 0.04, 0, 115);
    }
  }

  public playShopCoin(): void {
    this.playTone(1320, 0.08, 'sine', 0.045, 0);
    this.playTone(1760, 0.12, 'sine', 0.04, 0.05);
  }

  public playQuestEvent(kind: 'accept' | 'complete' | 'levelup' | 'save'): void {
    if (kind === 'save') {
      this.playTone(392, 0.12, 'sine', 0.04, 0);
      return;
    }
    if (kind === 'accept') {
      this.playTone(293.66, 0.16, 'triangle', 0.055, 0);
      this.playTone(440, 0.24, 'triangle', 0.055, 0.09);
      return;
    }
    if (kind === 'complete') {
      this.playTone(293.66, 0.18, 'triangle', 0.06, 0);
      this.playTone(369.99, 0.18, 'triangle', 0.06, 0.09);
      this.playTone(587.33, 0.34, 'sine', 0.07, 0.18);
      return;
    }
    // levelup
    this.playTone(261.63, 0.18, 'triangle', 0.06, 0);
    this.playTone(329.63, 0.18, 'triangle', 0.06, 0.08);
    this.playTone(392.0, 0.2, 'triangle', 0.065, 0.16);
    this.playTone(523.25, 0.42, 'sine', 0.075, 0.24);
  }

  public playCreatureSound(kind: OstrzeCreatureSoundKind, pitchMod = 1.0): void {
    if (this.isMuted()) return;
    switch (kind) {
      case 'witch_cackle':
        this.playTone(520 * pitchMod, 0.12, 'sawtooth', 0.045, 0, 680 * pitchMod);
        this.playTone(620 * pitchMod, 0.12, 'sawtooth', 0.045, 0.11, 460 * pitchMod);
        this.playTone(580 * pitchMod, 0.16, 'sawtooth', 0.04, 0.22, 390 * pitchMod);
        return;
      case 'wraith_moan':
        this.playTone(165 * pitchMod, 0.55, 'sine', 0.06, 0, 110 * pitchMod);
        this.playTone(247 * pitchMod, 0.48, 'triangle', 0.035, 0.05, 145 * pitchMod);
        return;
      case 'ghost_breath':
        this.playTone(210 * pitchMod, 0.36, 'sine', 0.04, 0, 130 * pitchMod);
        return;
      case 'wolf_growl':
        this.playTone(118 * pitchMod, 0.26, 'sawtooth', 0.055, 0, 74 * pitchMod);
        this.playNoiseBurst(0.22, 'bandpass', 420 * pitchMod, 2.2, 0.03, 0.02);
        return;
      case 'boar_grunt':
        this.playTone(135 * pitchMod, 0.14, 'sawtooth', 0.06, 0, 82 * pitchMod);
        this.playTone(96 * pitchMod, 0.16, 'triangle', 0.05, 0.09, 64 * pitchMod);
        return;
      case 'viper_hiss':
        this.playNoiseBurst(0.32, 'highpass', 3200 * pitchMod, 2.5, 0.042, 0);
        this.playNoiseBurst(0.18, 'bandpass', 4800 * pitchMod, 3.2, 0.026, 0.08);
        return;
      case 'utopiec_gurgle':
        this.playTone(142 * pitchMod, 0.14, 'sine', 0.05, 0, 196 * pitchMod);
        this.playTone(188 * pitchMod, 0.18, 'triangle', 0.045, 0.1, 108 * pitchMod);
        this.playNoiseBurst(0.24, 'bandpass', 620 * pitchMod, 4.0, 0.032, 0.04);
        return;
      case 'blednik_chime':
        this.playTone(880 * pitchMod, 0.34, 'sine', 0.04, 0, 660 * pitchMod);
        this.playTone(1318.5 * pitchMod, 0.28, 'sine', 0.028, 0.06, 987.8 * pitchMod);
        return;
      case 'skrzat_snicker':
        this.playTone(540 * pitchMod, 0.08, 'triangle', 0.045, 0, 720 * pitchMod);
        this.playTone(680 * pitchMod, 0.08, 'triangle', 0.045, 0.07, 490 * pitchMod);
        this.playTone(610 * pitchMod, 0.1, 'sawtooth', 0.035, 0.14, 790 * pitchMod);
        return;
    }
  }

  public playEnemyAttackVoice(originId: string | null): boolean {
    if (!originId) return false;
    if (originId === 'jarnowski_strzelec' || originId === 'setnik_hauk') {
      this.playMusketVolleySfx(1);
      return true;
    }
    const voice = ORIGIN_ENEMY_VOICE_MAP[originId];
    if (!voice) return false;
    const jitter = 0.94 + Math.random() * 0.12;
    this.playCreatureSound(voice, jitter);
    return true;
  }

  public playBeltItemSfx(kind: 'heal' | 'oil' | 'fire' | 'smoke' | 'throw'): void {
    if (this.isMuted()) return;
    switch (kind) {
      case 'heal':
        this.playTone(392, 0.12, 'sine', 0.045, 0, 523.25);
        this.playTone(587.33, 0.18, 'triangle', 0.04, 0.08, 659.25);
        return;
      case 'oil':
        this.playNoiseBurst(0.18, 'bandpass', 1850, 2.0, 0.036, 0);
        this.playTone(320, 0.12, 'triangle', 0.03, 0.04, 480);
        return;
      case 'fire':
        this.playNoiseBurst(0.32, 'lowpass', 620, 0.9, 0.065, 0);
        this.playNoiseBurst(0.24, 'highpass', 2200, 1.8, 0.04, 0.03);
        return;
      case 'smoke':
        this.playNoiseBurst(0.42, 'bandpass', 920, 1.4, 0.05, 0);
        return;
      case 'throw':
        this.playTone(460, 0.09, 'sine', 0.04, 0, 190);
        this.playNoiseBurst(0.12, 'bandpass', 1200, 1.5, 0.035, 0.06);
        return;
    }
  }

  public playCombatSfx(kind: 'start' | 'hit' | 'crit' | 'miss' | 'victory' | 'defeat'): void {
    if (this.isMuted()) return;
    switch (kind) {
      case 'start':
        // Steel unsheathe + low war drum call
        this.playNoiseBurst(0.16, 'highpass', 2400, 1.8, 0.04, 0);
        this.playTone(146.83, 0.24, 'sawtooth', 0.06, 0, 92);
        this.playTone(220, 0.28, 'triangle', 0.055, 0.08, 196);
        break;
      case 'hit':
        // Layered blade whoosh + meaty body thump + crisp steel bite
        this.playNoiseBurst(0.055, 'bandpass', 1850, 1.4, 0.048, 0);
        this.playTone(150, 0.095, 'sawtooth', 0.072, 0.005, 56);
        this.playTone(95, 0.11, 'sine', 0.078, 0.005, 42);
        this.playNoiseBurst(0.045, 'highpass', 2900, 1.8, 0.036, 0.012);
        break;
      case 'crit':
        // Heavy sub-bass punch + shattering steel chord + resonant shimmer
        this.playTone(115, 0.19, 'sine', 0.11, 0, 38);
        this.playTone(165, 0.15, 'sawtooth', 0.085, 0, 58);
        this.playNoiseBurst(0.11, 'bandpass', 1600, 1.5, 0.07, 0.008);
        this.playTone(740, 0.22, 'triangle', 0.065, 0.02, 1110);
        this.playTone(1180, 0.26, 'sine', 0.052, 0.05, 1480);
        break;
      case 'miss':
        // Airy blade whistle
        this.playNoiseBurst(0.11, 'bandpass', 1450, 2.4, 0.038, 0);
        this.playTone(480, 0.085, 'sine', 0.024, 0, 230);
        break;
      case 'victory':
        this.playTone(329.63, 0.14, 'triangle', 0.06, 0);
        this.playTone(440, 0.16, 'triangle', 0.06, 0.09);
        this.playTone(659.25, 0.34, 'sine', 0.07, 0.18);
        break;
      case 'defeat':
        this.playTone(220, 0.22, 'sawtooth', 0.05, 0, 174.6);
        this.playTone(146.83, 0.42, 'sine', 0.06, 0.16, 98);
        break;
    }
  }

  public playPlayerHurt(): void {
    if (this.isMuted()) return;
    // Heavy dull impact thud on hero armor/body
    this.playTone(108, 0.16, 'sine', 0.095, 0, 44);
    this.playTone(175, 0.11, 'sawtooth', 0.052, 0, 72);
    this.playNoiseBurst(0.08, 'lowpass', 780, 1.1, 0.06, 0);
  }

  public playExecutionKill(): void {
    if (this.isMuted()) return;
    // Dramatic war-drum slam + steel finishing ring
    this.playTone(96, 0.28, 'sine', 0.12, 0, 36);
    this.playNoiseBurst(0.14, 'bandpass', 1200, 1.2, 0.075, 0);
    this.playTone(587.33, 0.22, 'triangle', 0.06, 0.03, 880);
    this.playTone(1174.66, 0.34, 'sine', 0.05, 0.07, 1318.5);
  }

  public playTimedStrike(grade: 'perfect' | 'good' | 'miss'): void {
    if (this.isMuted()) return;
    if (grade === 'perfect') {
      // Crisp radiant steel lock-in chime
      this.playTone(880, 0.11, 'triangle', 0.07, 0, 1318.5);
      this.playTone(1318.5, 0.22, 'sine', 0.065, 0.04, 1760);
      this.playNoiseBurst(0.06, 'highpass', 3200, 2.2, 0.045, 0);
      return;
    }
    if (grade === 'good') {
      this.playTone(587.33, 0.09, 'triangle', 0.05, 0, 740);
      return;
    }
    this.playTone(210, 0.07, 'sine', 0.025, 0, 155);
  }

  public playMomentumTierUp(tier: 1 | 2): void {
    if (this.isMuted()) return;
    if (tier === 2) {
      // Fierce Szał Ostrza war-chord
      this.playTone(146.83, 0.24, 'sawtooth', 0.055, 0, 220);
      this.playTone(440, 0.22, 'triangle', 0.06, 0.04, 587.33);
      this.playTone(880, 0.28, 'sine', 0.055, 0.09, 1174.66);
      return;
    }
    this.playTone(329.63, 0.14, 'triangle', 0.048, 0, 440);
    this.playTone(493.88, 0.18, 'sine', 0.042, 0.06, 587.33);
  }

  private clearAmbienceNodes(fadeOutSec = 0): void {
    if (this.ambienceAccentTimer !== null) {
      clearInterval(this.ambienceAccentTimer);
      this.ambienceAccentTimer = null;
    }
    const oldSrc = this.ambienceSource;
    const oldGain = this.ambienceGain;
    this.ambienceSource = null;
    this.ambienceGain = null;

    if (fadeOutSec > 0 && this.ctx && oldGain && oldSrc) {
      try {
        const now = this.ctx.currentTime;
        oldGain.gain.cancelScheduledValues?.(now);
        oldGain.gain.setTargetAtTime(0.0001, now, fadeOutSec * 0.28);
        oldSrc.stop(now + fadeOutSec + 0.05);
        setTimeout(() => {
          try {
            oldGain.disconnect();
          } catch {
            // ignore
          }
        }, Math.round((fadeOutSec + 0.12) * 1000));
        return;
      } catch {
        // fall through to immediate stop
      }
    }

    try {
      oldSrc?.stop();
    } catch {
      // ignore if already stopped
    }
    oldGain?.disconnect();
  }

  private clearPhenomenonNodes(fadeOutSec = 0): void {
    if (this.phenomenonAccentTimer !== null) {
      clearInterval(this.phenomenonAccentTimer);
      this.phenomenonAccentTimer = null;
    }
    const oldSrc = this.phenomenonSource;
    const oldOsc = this.phenomenonOsc;
    const oldGain = this.phenomenonGain;
    this.phenomenonSource = null;
    this.phenomenonOsc = null;
    this.phenomenonGain = null;

    if (fadeOutSec > 0 && this.ctx && oldGain && (oldSrc || oldOsc)) {
      try {
        const now = this.ctx.currentTime;
        oldGain.gain.cancelScheduledValues?.(now);
        oldGain.gain.setTargetAtTime(0.0001, now, fadeOutSec * 0.28);
        oldSrc?.stop(now + fadeOutSec + 0.05);
        oldOsc?.stop(now + fadeOutSec + 0.05);
        setTimeout(() => {
          try {
            oldGain.disconnect();
          } catch {
            // ignore
          }
        }, Math.round((fadeOutSec + 0.12) * 1000));
        return;
      } catch {
        // fall through to immediate stop
      }
    }

    try {
      oldSrc?.stop();
    } catch {
      // ignore if already stopped
    }
    try {
      oldOsc?.stop();
    } catch {
      // ignore if already stopped
    }
    oldGain?.disconnect();
  }

  public setAmbience(
    mood: OstrzeAmbienceMood,
    opts?: { preserveMusicTheme?: boolean }
  ): void {
    const isSameActiveMood =
      this.currentMood === mood && (mood === 'none' || Boolean(this.ambienceSource));
    if (!opts?.preserveMusicTheme && !isSameActiveMood) {
      const mappedMusic: OstrzeMusicTheme =
        mood === 'none'
          ? 'none'
          : mood === 'town'
            ? 'town'
            : mood === 'war_camp'
              ? 'war_front'
              : mood === 'sea_coast'
                ? 'sea_harbor'
                : mood === 'void_vortex'
                  ? 'vortex_finale'
                  : mood === 'creepy_forest' || mood === 'night_storm' || mood === 'dungeon'
                    ? 'creepy'
                    : 'forest';
      if (this.currentMusicTheme !== 'combat' && this.currentMusicTheme !== 'boss_combat') {
        this.setMusicTheme(mappedMusic);
      } else {
        this.explorationMusicTheme = mappedMusic;
      }
    }

    if (isSameActiveMood) return;
    this.currentMood = mood;
    if (mood === 'none') {
      this.clearAmbienceNodes(0.45);
      return;
    }
    if (this.isMuted()) {
      this.clearAmbienceNodes(0);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) {
      this.clearAmbienceNodes(0);
      return;
    }

    this.clearAmbienceNodes(0.55);

    const buffer = this.createFilteredNoiseBuffer(ctx, 3, 0.045, 1.9);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value =
      mood === 'night_storm'
        ? 460
        : mood === 'dungeon'
          ? 210
          : mood === 'void_vortex'
            ? 260
            : mood === 'sea_coast'
              ? 520
              : mood === 'war_camp'
                ? 410
                : mood === 'creepy_forest'
                  ? 290
                  : mood === 'town'
                    ? 360
                    : 390;

    const gain = ctx.createGain();
    const volume =
      mood === 'night_storm'
        ? 0.088
        : mood === 'sea_coast'
          ? 0.072
          : mood === 'void_vortex'
            ? 0.068
            : mood === 'war_camp'
              ? 0.056
              : mood === 'dungeon'
                ? 0.044
                : mood === 'town'
                  ? 0.048
                  : mood === 'creepy_forest'
                    ? 0.064
                    : 0.062;
    this.baseAmbienceVolume = volume;
    const targetVolume = Math.max(0.0001, volume * this.volumes.ambient);
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(targetVolume, now + 0.75);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.getChannelDestination(ctx, 'ambient'));
    src.start();

    this.ambienceSource = src;
    this.ambienceGain = gain;

    // Rich organic world soundscape accents (routed on the 'ambient' volume channel)
    const accentIntervalMs =
      mood === 'town'
        ? 5400
        : mood === 'night_storm' || mood === 'sea_coast'
          ? 6200
          : mood === 'dungeon' || mood === 'void_vortex'
            ? 6600
            : 5800;
    this.ambienceAccentTimer = setInterval(() => {
      if (this.isMuted() || this.currentMood !== mood) return;
      const roll = Math.random();
      if (mood === 'dawn' || mood === 'forest') {
        if (roll < 0.55) {
          // Natural varied woodland birdsong trill
          const base = 1480 + Math.random() * 680;
          this.playTone(base, 0.085, 'sine', 0.015, 0, base * (1.12 + Math.random() * 0.14), 'ambient');
          this.playTone(base * 1.16, 0.1, 'sine', 0.013, 0.1, base * 0.94, 'ambient');
          if (Math.random() < 0.45) {
            this.playTone(base * 1.06, 0.075, 'sine', 0.01, 0.24, base * 1.24, 'ambient');
          }
        } else {
          // Soft pine-canopy wind gust + subtle leaf rustle
          this.playNoiseBurst(0.85, 'bandpass', 520 + Math.random() * 240, 1.8, 0.022, 0, 'ambient');
          this.playTone(210 + Math.random() * 45, 0.45, 'sine', 0.006, 0.05, 165, 'ambient');
        }
      } else if (mood === 'town') {
        if (roll < 0.45) {
          // Distant blacksmith anvil clink
          const ring = 980 + Math.random() * 220;
          this.playTone(ring, 0.28, 'triangle', 0.012, 0, ring * 0.985, 'ambient');
          this.playNoiseBurst(0.035, 'highpass', 2600, 2.4, 0.012, 0, 'ambient');
        } else if (roll < 0.78) {
          // Subtle courtyard breeze & distant hearth crackle
          this.playNoiseBurst(0.42, 'bandpass', 920 + Math.random() * 480, 1.6, 0.014, 0, 'ambient');
          this.playCampfireCrackle(0.45);
        } else {
          // Distant bird over village roofs
          const base = 1720 + Math.random() * 400;
          this.playTone(base, 0.07, 'sine', 0.01, 0, base * 1.15, 'ambient');
        }
      } else if (mood === 'dungeon') {
        if (roll < 0.58) {
          // Underground water drop echo
          const dropFreq = 1120 + Math.random() * 420;
          this.playTone(dropFreq, 0.055, 'sine', 0.014, 0, dropFreq * 1.38, 'ambient');
          this.playTone(dropFreq * 0.92, 0.07, 'sine', 0.006, 0.14, dropFreq * 1.18, 'ambient');
        } else {
          // Deep subterranean stone draft
          this.playNoiseBurst(1.05, 'lowpass', 190 + Math.random() * 70, 1.5, 0.02, 0, 'ambient');
          this.playTone(84, 0.6, 'sine', 0.009, 0.05, 68, 'ambient');
        }
      } else if (mood === 'war_camp') {
        if (roll < 0.45) {
          // Distant campfires & dry steppe wind
          this.playCampfireCrackle(0.55);
          this.playNoiseBurst(0.75, 'bandpass', 460 + Math.random() * 220, 1.9, 0.02, 0, 'ambient');
        } else if (roll < 0.78) {
          // Faint distant steel clink / armor shift
          const clink = 1240 + Math.random() * 340;
          this.playTone(clink, 0.14, 'triangle', 0.009, 0, clink * 0.94, 'ambient');
          this.playNoiseBurst(0.03, 'highpass', 2900, 2.2, 0.009, 0.02, 'ambient');
        } else {
          // Low muffled war-drum / distant rumble
          this.playTone(76, 0.35, 'sine', 0.014, 0, 58, 'ambient');
        }
      } else if (mood === 'sea_coast') {
        if (roll < 0.65) {
          // Rhythmic surf wave washing against quay / reefs
          this.playNoiseBurst(1.6, 'bandpass', 380 + Math.random() * 190, 1.1, 0.034, 0, 'ambient');
          this.playNoiseBurst(0.85, 'highpass', 1400, 0.9, 0.012, 0.45, 'ambient');
        } else {
          // Distant gull cry & rigging creak
          const gull = 1320 + Math.random() * 260;
          this.playTone(gull, 0.22, 'sine', 0.012, 0, gull * 0.78, 'ambient');
          this.playTone(gull * 0.92, 0.18, 'sine', 0.009, 0.28, gull * 0.72, 'ambient');
        }
      } else if (mood === 'void_vortex') {
        if (roll < 0.55) {
          // Pulsing crystalline Vortex resonance
          const base = 116 + Math.random() * 24;
          this.playTone(base, 0.95, 'sine', 0.016, 0, base * 0.86, 'ambient');
          this.playTone(base * 3.01, 0.65, 'triangle', 0.008, 0.12, base * 2.88, 'ambient');
        } else {
          // High-altitude glass-shard static whisper
          this.playNoiseBurst(0.9, 'bandpass', 1650 + Math.random() * 650, 3.2, 0.018, 0, 'ambient');
        }
      } else if (mood === 'creepy_forest') {
        if (roll < 0.5) {
          // Hollow owl hoot in the mist
          this.playTone(385, 0.28, 'sine', 0.02, 0, 310, 'ambient');
          this.playTone(320, 0.38, 'sine', 0.018, 0.34, 265, 'ambient');
        } else {
          // Eerie wind sigh through dead branches
          this.playNoiseBurst(1.1, 'bandpass', 360 + Math.random() * 180, 2.8, 0.024, 0, 'ambient');
          this.playTone(148, 0.65, 'sine', 0.008, 0.08, 118, 'ambient');
        }
      } else if (mood === 'night_storm') {
        if (roll < 0.55) {
          // Distant rolling thunder rumble
          this.playNoiseBurst(1.2, 'lowpass', 150, 0.85, 0.058, 0, 'ambient');
          this.playTone(68, 0.75, 'sine', 0.018, 0.04, 42, 'ambient');
        } else {
          // Howling night wind swell
          this.playNoiseBurst(0.95, 'bandpass', 480 + Math.random() * 260, 2.2, 0.034, 0, 'ambient');
        }
      }
    }, accentIntervalMs);
  }

  /**
   * Parallel procedural audio layer for Ostrze's 9 atmospheric & magical phenomena.
   */
  public setPhenomenonAudio(phenomenonId: string | null): void {
    if (this.currentPhenomenonId === phenomenonId && (!phenomenonId || this.phenomenonSource || this.phenomenonOsc)) {
      return;
    }
    this.currentPhenomenonId = phenomenonId;
    if (!phenomenonId || this.isMuted()) {
      this.clearPhenomenonNodes(this.isMuted() ? 0 : 0.45);
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) {
      this.clearPhenomenonNodes(0);
      return;
    }

    this.clearPhenomenonNodes(0.5);

    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.connect(this.getChannelDestination(ctx, 'ambient'));
    this.phenomenonGain = gain;

    const startNoiseBed = (
      smooth: number,
      filterType: BiquadFilterType,
      freq: number,
      q: number,
      vol: number
    ): void => {
      const buf = this.createFilteredNoiseBuffer(ctx, 2, smooth, 1.5);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      filter.Q.value = q;
      src.connect(filter);
      filter.connect(gain);
      src.start();
      this.phenomenonSource = src;
      this.basePhenomenonVolume = vol;
      gain.gain.linearRampToValueAtTime(Math.max(0.0001, vol * this.volumes.ambient), now + 0.7);
    };

    const startDrone = (freq: number, type: OscillatorType, vol: number): void => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(gain);
      osc.start();
      this.phenomenonOsc = osc;
      this.basePhenomenonVolume = vol;
      gain.gain.linearRampToValueAtTime(Math.max(0.0001, vol * this.volumes.ambient), now + 0.8);
    };

    switch (phenomenonId) {
      case 'burza_iskier':
        startDrone(92, 'sine', 0.028);
        this.phenomenonAccentTimer = setInterval(() => {
          if (this.isMuted() || this.currentPhenomenonId !== 'burza_iskier') return;
          this.playNoiseBurst(0.07, 'highpass', 3600 + Math.random() * 1400, 3.0, 0.032, 0, 'ambient');
          this.playTone(1480 + Math.random() * 620, 0.06, 'sawtooth', 0.018, 0.02, 740, 'ambient');
        }, 2800);
        break;
      case 'ulewa':
        startNoiseBed(0.35, 'bandpass', 1450, 0.7, 0.055);
        break;
      case 'grad':
        startNoiseBed(0.45, 'bandpass', 1950, 0.9, 0.052);
        this.phenomenonAccentTimer = setInterval(() => {
          if (this.isMuted() || this.currentPhenomenonId !== 'grad') return;
          this.playNoiseBurst(0.035, 'highpass', 2600, 2.2, 0.032, 0, 'ambient');
          this.playNoiseBurst(0.03, 'highpass', 3100, 2.5, 0.026, 0.09, 'ambient');
        }, 1600);
        break;
      case 'wichura':
        startNoiseBed(0.12, 'bandpass', 540, 2.4, 0.062);
        this.phenomenonAccentTimer = setInterval(() => {
          if (this.isMuted() || this.currentPhenomenonId !== 'wichura') return;
          this.playNoiseBurst(0.75, 'bandpass', 420 + Math.random() * 280, 3.2, 0.038, 0, 'ambient');
        }, 4200);
        break;
      case 'mgla_ciszy':
        startDrone(68, 'sine', 0.034);
        break;
      case 'mgla_poranna':
        startNoiseBed(0.05, 'lowpass', 240, 0.8, 0.026);
        break;
      case 'noc_bez_gwiazd':
        startDrone(54, 'triangle', 0.026);
        this.phenomenonAccentTimer = setInterval(() => {
          if (this.isMuted() || this.currentPhenomenonId !== 'noc_bez_gwiazd') return;
          this.playTone(112, 0.65, 'sine', 0.018, 0, 82, 'ambient');
        }, 7200);
        break;
      case 'przymrozek':
        startNoiseBed(0.09, 'highpass', 1650, 1.4, 0.02);
        this.phenomenonAccentTimer = setInterval(() => {
          if (this.isMuted() || this.currentPhenomenonId !== 'przymrozek') return;
          this.playTone(1760 + Math.random() * 440, 0.24, 'sine', 0.014, 0, 1320, 'ambient');
        }, 5600);
        break;
      case 'upal':
        startNoiseBed(0.06, 'bandpass', 620, 1.2, 0.018);
        break;
      default:
        startNoiseBed(0.08, 'lowpass', 320, 1.0, 0.022);
        break;
    }
  }

  public setMuted(muted: boolean): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('ulf_crpg_audio_muted', muted ? 'true' : 'false');
      }
    } catch {
      // ignore storage errors
    }
    CombatAudioEngine.getInstance().setMuted(muted);
    if (muted) {
      if (this.stingerDuckTimer !== null) {
        clearTimeout(this.stingerDuckTimer);
        this.stingerDuckTimer = null;
      }
      this.stingerDuckActive = false;
      this.clearAmbienceNodes(0);
      this.clearPhenomenonNodes(0);
      this.clearMusicNodes();
      if (this.ctx) {
        const now = this.ctx.currentTime;
        for (const bus of [this.musicBus, this.ambientBus, this.sfxBus, this.reverbWet]) {
          if (bus) {
            bus.gain.cancelScheduledValues?.(now);
            bus.gain.setValueAtTime(0, now);
          }
        }
        if (this.ctx.state === 'running' && typeof this.ctx.suspend === 'function') {
          this.ctx.suspend().catch(() => undefined);
        }
      }
    } else {
      if (this.ctx) {
        const now = this.ctx.currentTime;
        if (this.sfxBus) {
          this.sfxBus.gain.cancelScheduledValues?.(now);
          this.sfxBus.gain.setValueAtTime?.(1.0, now);
        }
        this.updateBusDucking(0.05);
        this.applyAcousticProfileNodes();
        if (
          !this.backgroundSuspended &&
          (this.ctx.state as string) !== 'running' &&
          typeof this.ctx.resume === 'function'
        ) {
          this.ctx.resume().catch(() => undefined);
        }
      }
      if (this.currentMood !== 'none') {
        const mood = this.currentMood;
        this.currentMood = 'none';
        this.setAmbience(mood, { preserveMusicTheme: true });
      }
      if (this.currentPhenomenonId) {
        const ph = this.currentPhenomenonId;
        this.currentPhenomenonId = null;
        this.setPhenomenonAudio(ph);
      }
      if (this.currentMusicTheme !== 'none') {
        const theme = this.currentMusicTheme;
        this.currentMusicTheme = 'none';
        this.setMusicTheme(theme);
      }
    }
  }

  private clearMusicNodes(): void {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public getMusicTheme(): OstrzeMusicTheme {
    return this.currentMusicTheme;
  }

  /**
   * Procedural multi-voice Web Audio music layer.
   * - Early-game exploration (`town`, `forest`, `creepy`) uses sparse, breathing Slavic folk/ambient
   *   phrases with generous silences so organic world ambience stays front-and-center.
   * - Act III–VI regional themes (`astral`, `war_front`, `capital`, `sea_harbor`, `vortex_finale`)
   *   weave subtle, low-pass filtered multi-voice modal harmonies on the `'music'` channel.
   * - Active `combat` and two-phase `boss_combat` layer frame-drum pulses and war-drone foundations.
   */
  public setMusicTheme(theme: OstrzeMusicTheme): void {
    if (theme !== 'combat' && theme !== 'boss_combat') {
      this.explorationMusicTheme = theme;
      this.bossCombatPhase = 1;
    }
    if (this.currentMusicTheme === theme && (theme === 'none' || this.musicTimer !== null)) {
      return;
    }
    this.clearMusicNodes();
    this.currentMusicTheme = theme;
    this.musicStep = 0;

    if (this.isMuted() || typeof window === 'undefined') return;

    if (theme === 'town') {
      // Prolog & Act I–II settlements: warm breathing D-Dorian Slavic lyre/lute with gentle fifth pad & rests
      const lyreCycle = [293.66, 0, 349.23, 440.0, 0, 329.63, 392.0, 0, 329.63, 293.66, 0, 0];
      this.musicTimer = setInterval(() => {
        if (this.isMuted() || this.currentMusicTheme !== 'town') return;
        const step = this.musicStep++ % 12;
        if (step === 0 || step === 6) {
          this.playFilteredTone(73.42, 4.0, 'sine', 0.015, 260, 0, 73.42, 'music', 0.55);
          this.playFilteredTone(110.0, 3.5, 'triangle', 0.01, 360, 0.14, 110.0, 'music', 0.5);
        }
        const note = lyreCycle[step];
        if (note > 0) {
          this.playFilteredTone(note, 1.45, 'triangle', 0.014, 1250, 0.04, note * 0.996, 'music', 0.025);
          if (step === 3 || step === 6 || step === 9) {
            this.playFilteredTone(note * 1.5, 1.2, 'sine', 0.008, 1450, 0.18, note * 1.495, 'music', 0.03);
          }
        }
      }, 1950);
      return;
    }

    if (theme === 'forest') {
      // Prolog & Act I–II wilds: warm melancholic E-minor flute & soft string fifths with natural breaths
      const fluteCycle = [329.63, 0, 293.66, 392.0, 369.99, 0, 0, 329.63, 293.66, 0, 329.63, 0];
      this.musicTimer = setInterval(() => {
        if (this.isMuted() || this.currentMusicTheme !== 'forest') return;
        const step = this.musicStep++ % 12;
        if (step === 0 || step === 6) {
          const root = step === 0 ? 82.41 : 73.42;
          this.playFilteredTone(root, 4.6, 'sine', 0.015, 230, 0, root, 'music', 0.65);
          this.playFilteredTone(root * 1.5, 4.2, 'triangle', 0.009, 320, 0.22, root * 1.5, 'music', 0.7);
        }
        const note = fluteCycle[step];
        if (note > 0) {
          this.playFilteredTone(note, 2.25, 'sine', 0.013, 980, 0.1, note * 1.003, 'music', 0.3);
        }
      }, 2250);
      return;
    }

    if (theme === 'creepy') {
      // Dark woods / ruins / dungeons: resonant low drone + brooding minor-second sighs
      const eerieCycle = [146.83, 0, 0, 155.56, 0, 130.81, 138.59, 0, 0, 0];
      this.musicTimer = setInterval(() => {
        if (this.isMuted() || this.currentMusicTheme !== 'creepy') return;
        const step = this.musicStep++ % 10;
        if (step === 0 || step === 5) {
          this.playFilteredTone(65.41, 4.4, 'sawtooth', 0.013, 195, 0, 61.74, 'music', 0.6);
          this.playFilteredTone(98.0, 3.8, 'triangle', 0.008, 260, 0.18, 92.5, 'music', 0.65);
        }
        const note = eerieCycle[step];
        if (note > 0) {
          this.playFilteredTone(note, 2.6, 'triangle', 0.012, 480, 0.14, note * 0.985, 'music', 0.42);
        }
      }, 2400);
      return;
    }

    if (theme === 'boss_combat') {
      // Two-phase boss battle theme: heavy D-Phrygian war-drums + brass drone; Phase 2 escalates rhythm & tension
      const phrygianBass = [73.42, 73.42, 77.78, 73.42, 65.41, 73.42, 82.41, 77.78];
      this.musicTimer = setInterval(() => {
        if (this.isMuted() || this.currentMusicTheme !== 'boss_combat') return;
        const step = this.musicStep++ % 8;
        const barStep = step % 4;
        const phase2 = this.bossCombatPhase === 2;
        const root = phrygianBass[step];

        if (step === 0 || step === 4) {
          this.playFilteredTone(root, 2.1, 'sawtooth', phase2 ? 0.024 : 0.019, phase2 ? 320 : 250, 0, root, 'music', 0.12);
          this.playFilteredTone(root * 1.5, 1.8, 'triangle', phase2 ? 0.016 : 0.012, 420, 0.04, root * 1.5, 'music', 0.12);
        }
        if (barStep === 0) {
          // Heavy war-kettle downbeat
          this.playTone(68, 0.22, 'sine', phase2 ? 0.046 : 0.04, 0, 36, 'music');
          this.playNoiseBurst(0.065, 'lowpass', 260, 1.0, 0.02, 0, 'music');
        } else if (barStep === 2) {
          // Syncopated double war-drum pulse
          this.playTone(76, 0.15, 'sine', 0.032, 0, 44, 'music');
          this.playTone(62, 0.18, 'sine', 0.028, 0.14, 38, 'music');
        } else if (barStep === 3) {
          this.playNoiseBurst(0.035, 'bandpass', 1250, 2.0, phase2 ? 0.016 : 0.011, 0, 'music');
        }

        if (phase2) {
          // Phase 2 escalation: urgent off-beat percussion + high tension minor-second string swell
          if (barStep === 1 || barStep === 3) {
            this.playTone(94, 0.1, 'sine', 0.024, 0.12, 54, 'music');
          }
          if (step === 2 || step === 6) {
            const tensionNote = step === 2 ? 311.13 : 293.66;
            this.playFilteredTone(tensionNote, 1.25, 'sawtooth', 0.013, 880, 0.05, tensionNote * 0.99, 'music', 0.16);
          }
        }
      }, 540);
      return;
    }

    if (theme === 'combat') {
      this.musicTimer = setInterval(() => {
        if (this.isMuted() || this.currentMusicTheme !== 'combat') return;
        const step = this.musicStep++ % 8;
        const barStep = step % 4;
        if (step === 0) {
          // Deep Slavic war-drone foundation on bar 1
          this.playFilteredTone(73.42, 1.9, 'sawtooth', 0.015, 220, 0, 73.42, 'music', 0.14);
          this.playFilteredTone(110.0, 1.6, 'triangle', 0.012, 300, 0.04, 110.0, 'music', 0.12);
        }
        if (barStep === 0) {
          // Deep frame-drum downbeat
          this.playTone(76, 0.18, 'sine', 0.036, 0, 44, 'music');
          this.playNoiseBurst(0.05, 'lowpass', 240, 1.0, 0.014, 0, 'music');
        } else if (barStep === 2) {
          // Double heartbeat pulse
          this.playTone(82, 0.13, 'sine', 0.026, 0, 48, 'music');
          this.playTone(68, 0.16, 'sine', 0.022, 0.16, 42, 'music');
        } else if (barStep === 3) {
          // Subtle dry rim/shaker accent
          this.playNoiseBurst(0.028, 'bandpass', 1100, 2.2, 0.009, 0, 'music');
        }
      }, 640);
      return;
    }

    if (theme === 'astral') {
      // Akt III (Gwiazdy): ethereal D-Lydian crystalline pad + glass-bell fifths
      const bassCycle = [73.42, 73.42, 110.0, 110.0, 98.0, 98.0, 82.41, 73.42];
      const chimeCycle = [587.33, 0, 739.99, 880.0, 0, 659.25, 987.77, 0];
      this.musicTimer = setInterval(() => {
        if (this.isMuted() || this.currentMusicTheme !== 'astral') return;
        const step = this.musicStep++ % 8;
        const bass = bassCycle[step];
        if (step % 2 === 0) {
          this.playFilteredTone(bass, 3.6, 'sine', 0.02, 340, 0, bass, 'music', 0.45);
          this.playFilteredTone(bass * 1.5, 3.2, 'triangle', 0.012, 460, 0.18, bass * 1.5, 'music', 0.5);
        }
        const chime = chimeCycle[step];
        if (chime > 0) {
          this.playFilteredTone(chime, 1.9, 'sine', 0.013, 1800, 0.08, chime * 0.996, 'music', 0.06);
          this.playFilteredTone(chime * 2, 1.1, 'sine', 0.005, 2400, 0.14, chime * 1.99, 'music', 0.05);
        }
      }, 2200);
      return;
    }

    if (theme === 'war_front') {
      // Akt IVa (Front): grim E-Phrygian war-camp march + low brass fifths
      const hornCycle = [164.81, 0, 174.61, 0, 146.83, 0, 164.81, 130.81];
      this.musicTimer = setInterval(() => {
        if (this.isMuted() || this.currentMusicTheme !== 'war_front') return;
        const step = this.musicStep++ % 8;
        if (step % 2 === 0) {
          // Muffled distant marching drum
          this.playTone(68, 0.22, 'sine', 0.024, 0, 42, 'music');
          this.playNoiseBurst(0.06, 'lowpass', 260, 1.1, 0.01, 0, 'music');
        } else {
          // Soft snare brush cadence
          this.playNoiseBurst(0.05, 'bandpass', 1200, 1.8, 0.007, 0, 'music');
        }
        if (step === 0 || step === 4) {
          // Low war-horn fifth drone (E2 + B2)
          this.playFilteredTone(82.41, 2.5, 'sawtooth', 0.014, 320, 0.04, 82.41, 'music', 0.28);
          this.playFilteredTone(123.47, 2.3, 'triangle', 0.011, 380, 0.08, 123.47, 'music', 0.28);
        }
        const horn = hornCycle[step];
        if (horn > 0) {
          this.playFilteredTone(horn, 1.25, 'triangle', 0.012, 520, 0.12, horn * 0.985, 'music', 0.14);
        }
      }, 1350);
      return;
    }

    if (theme === 'capital') {
      // Akt IVb (Ulfgród): austere C-minor imperial strings & plucked court lute motif
      const bassCycle = [65.41, 65.41, 98.0, 98.0, 103.83, 103.83, 98.0, 73.42];
      const luteCycle = [261.63, 311.13, 392.0, 311.13, 349.23, 311.13, 293.66, 246.94];
      this.musicTimer = setInterval(() => {
        if (this.isMuted() || this.currentMusicTheme !== 'capital') return;
        const step = this.musicStep++ % 8;
        if (step % 2 === 0) {
          const bass = bassCycle[step];
          this.playFilteredTone(bass, 2.9, 'sawtooth', 0.013, 290, 0, bass, 'music', 0.32);
          this.playFilteredTone(bass * 2, 2.5, 'triangle', 0.01, 420, 0.1, bass * 2, 'music', 0.3);
        }
        const lute = luteCycle[step];
        this.playFilteredTone(lute, 0.72, 'triangle', 0.014, 1450, 0.04, lute * 0.995, 'music', 0.02);
        if (step === 0 || step === 4) {
          this.playFilteredTone(lute * 1.5, 0.9, 'sine', 0.008, 1600, 0.22, lute * 1.495, 'music', 0.03);
        }
      }, 1650);
      return;
    }

    if (theme === 'sea_harbor') {
      // Akt V (Przystań Jarnowo): rolling D-Dorian northern sea-shanty drone & fiddle motif
      const droneCycle = [73.42, 73.42, 65.41, 65.41, 73.42, 73.42, 55.0, 65.41];
      const fiddleCycle = [293.66, 349.23, 440.0, 392.0, 329.63, 261.63, 293.66, 0];
      this.musicTimer = setInterval(() => {
        if (this.isMuted() || this.currentMusicTheme !== 'sea_harbor') return;
        const step = this.musicStep++ % 8;
        if (step % 2 === 0) {
          const root = droneCycle[step];
          this.playFilteredTone(root, 3.3, 'sawtooth', 0.014, 340, 0, root, 'music', 0.4);
          this.playFilteredTone(root * 1.5, 3.0, 'triangle', 0.011, 460, 0.12, root * 1.5, 'music', 0.42);
        }
        const note = fiddleCycle[step];
        if (note > 0) {
          this.playFilteredTone(note, 1.35, 'triangle', 0.013, 980, 0.08, note * 1.004, 'music', 0.16);
        }
      }, 1850);
      return;
    }

    if (theme === 'vortex_finale') {
      // Akt VI (Wir na Łysej Skale): dark cosmic B-Phrygian sub-drone, choir pad & crystalline pulse
      const chordCycle = [246.94, 261.63, 329.63, 246.94, 293.66, 261.63, 220.0, 246.94];
      this.musicTimer = setInterval(() => {
        if (this.isMuted() || this.currentMusicTheme !== 'vortex_finale') return;
        const step = this.musicStep++ % 8;
        if (step === 0 || step === 4) {
          // Deep Vortex sub-bass pulse + fifth overtone
          this.playFilteredTone(61.74, 3.2, 'sine', 0.026, 180, 0, 58.27, 'music', 0.35);
          this.playFilteredTone(92.5, 2.9, 'sawtooth', 0.014, 280, 0.08, 92.5, 'music', 0.38);
          this.playTone(72, 0.24, 'sine', 0.022, 0, 38, 'music');
        }
        const pad = chordCycle[step];
        this.playFilteredTone(pad, 2.1, 'triangle', 0.012, 620, 0.1, pad * 0.994, 'music', 0.26);
        if (step === 2 || step === 6) {
          this.playFilteredTone(pad * 3, 1.2, 'sine', 0.007, 2200, 0.16, pad * 2.98, 'music', 0.06);
        }
      }, 1550);
    }
  }

  public restoreExplorationMusic(): void {
    this.bossCombatPhase = 1;
    this.setMusicTheme(this.explorationMusicTheme);
  }

  public stopMusic(): void {
    this.currentMusicTheme = 'none';
    this.explorationMusicTheme = 'none';
    this.bossCombatPhase = 1;
    this.clearMusicNodes();
  }

  /**
   * Narrative musical stingers with automatic brief ducking of background music & ambience.
   */
  public playStoryStinger(kind: StoryStingerKind): void {
    if (this.isMuted()) return;
    if (this.getVolume('music') <= 0.001 && this.getVolume('sfx') <= 0.001) return;

    if (kind === 'boss_intro') {
      this.triggerStingerDuck(2200);
      // Low war-horn swell + kettle-drum slam + steel chime
      this.playTone(64, 0.42, 'sine', 0.1, 0, 34, 'sfx');
      this.playNoiseBurst(0.18, 'lowpass', 320, 1.0, 0.055, 0, 'sfx');
      this.playFilteredTone(73.42, 1.85, 'sawtooth', 0.048, 360, 0.04, 73.42, 'sfx', 0.16);
      this.playFilteredTone(110.0, 1.7, 'triangle', 0.036, 480, 0.12, 103.83, 'sfx', 0.2);
      this.playTone(440, 0.75, 'triangle', 0.028, 0.18, 415.3, 'sfx');
      return;
    }

    if (kind === 'boss_defeat') {
      this.triggerStingerDuck(2400);
      // Solemn Slavic resolution: D-minor -> D-major fifth with resonant bronze bell
      this.playFilteredTone(146.83, 2.0, 'triangle', 0.045, 520, 0, 146.83, 'sfx', 0.12);
      this.playTone(293.66, 0.48, 'triangle', 0.055, 0.04, 293.66, 'sfx');
      this.playTone(349.23, 0.44, 'triangle', 0.048, 0.24, 369.99, 'sfx');
      this.playTone(440.0, 0.85, 'sine', 0.052, 0.48, 440.0, 'sfx');
      this.playTone(587.33, 1.35, 'sine', 0.058, 0.72, 585.0, 'sfx');
      return;
    }

    if (kind === 'area_discovery') {
      this.triggerStingerDuck(1500);
      // Airy open fifth + ninth discovery motif (D4 -> A4 -> E5)
      this.playFilteredTone(293.66, 0.95, 'sine', 0.036, 1200, 0, 293.66, 'sfx', 0.06);
      this.playFilteredTone(440.0, 1.05, 'triangle', 0.034, 1500, 0.18, 440.0, 'sfx', 0.06);
      this.playFilteredTone(659.25, 1.25, 'sine', 0.032, 1800, 0.36, 656.0, 'sfx', 0.08);
      return;
    }

    if (kind === 'act_complete') {
      this.triggerStingerDuck(2800);
      // Ceremonial 5-note chapter cadence with deep bass foundation
      this.playFilteredTone(73.42, 2.5, 'sine', 0.05, 280, 0, 73.42, 'sfx', 0.22);
      this.playTone(293.66, 0.38, 'triangle', 0.05, 0.04, 293.66, 'sfx');
      this.playTone(329.63, 0.38, 'triangle', 0.05, 0.26, 329.63, 'sfx');
      this.playTone(440.0, 0.46, 'triangle', 0.055, 0.5, 440.0, 'sfx');
      this.playTone(587.33, 0.9, 'sine', 0.06, 0.78, 587.33, 'sfx');
      this.playTone(880.0, 1.5, 'sine', 0.042, 1.05, 876.0, 'sfx');
      return;
    }

    // secret_found
    this.triggerStingerDuck(1100);
    this.playTone(523.25, 0.22, 'triangle', 0.045, 0, 587.33, 'sfx');
    this.playTone(659.25, 0.28, 'sine', 0.048, 0.11, 783.99, 'sfx');
    this.playTone(1046.5, 0.52, 'sine', 0.04, 0.22, 1040.0, 'sfx');
  }

  public playWeaponAttackSfx(
    kind: 'slash' | 'thrust' | 'claw' | 'projectile',
    impact: 'dodge' | 'parry' | 'hit' | 'critical'
  ): void {
    if (this.isMuted()) return;
    if (kind === 'projectile') {
      // Elastic bowstring twang + high arrow whistle
      this.playTone(235, 0.09, 'triangle', 0.055, 0, 145, 'sfx');
      this.playNoiseBurst(0.14, 'bandpass', 2600, 3.0, 0.032, 0.02, 'sfx');
    } else if (kind === 'thrust') {
      // Sharp spear thrust air cut
      this.playNoiseBurst(0.11, 'highpass', 2400, 2.2, 0.04, 0, 'sfx');
      this.playTone(340, 0.08, 'sine', 0.028, 0, 180, 'sfx');
    } else if (kind === 'claw') {
      // Raspy beast claw swipe
      this.playNoiseBurst(0.09, 'bandpass', 1100, 1.4, 0.045, 0, 'sfx');
      this.playTone(190, 0.08, 'sawtooth', 0.036, 0, 95, 'sfx');
    }

    if (impact === 'parry') {
      // Crisp crossed-steel parry ring + spark snap
      this.playTone(1480, 0.14, 'triangle', 0.055, 0.02, 1120, 'sfx');
      this.playTone(2210, 0.18, 'sine', 0.04, 0.025, 1860, 'sfx');
      this.playNoiseBurst(0.06, 'highpass', 3600, 2.5, 0.038, 0.02, 'sfx');
    }
  }

  public playWeatherFlashSfx(kind: 'thunder' | 'spark'): void {
    if (this.isMuted()) return;
    if (kind === 'thunder') {
      // Delayed deep distant storm thunder rumble
      this.playNoiseBurst(1.35, 'lowpass', 210, 0.7, 0.068, 0.32, 'ambient');
      this.playTone(72, 0.95, 'sine', 0.055, 0.32, 34, 'ambient');
      return;
    }
    // Silvery-amber falling star spark crackle
    this.playNoiseBurst(0.16, 'highpass', 3400, 2.0, 0.024, 0, 'ambient');
    this.playTone(1620, 0.14, 'sine', 0.022, 0.02, 920, 'ambient');
  }

  public playManeuverSfx(): void {
    // Steel whoosh + sharp resonant chime for [R] weapon maneuvers
    this.playNoiseBurst(0.14, 'bandpass', 1800, 1.4, 0.055, 0);
    this.playTone(520, 0.14, 'triangle', 0.06, 0.02, 780);
    this.playTone(220, 0.18, 'sawtooth', 0.04, 0.05, 110);
  }

  public playExplosionSfx(): void {
    // Deep barrel blast + fiery crackle
    this.playTone(130, 0.42, 'sine', 0.11, 0, 36);
    this.playNoiseBurst(0.38, 'lowpass', 720, 0.9, 0.09, 0);
    this.playNoiseBurst(0.24, 'bandpass', 2400, 1.8, 0.045, 0.08);
  }

  public playLevelUpFanfare(): void {
    // Warm ascending 4-note Slavic brass/harp arpeggio (D4 -> F#4 -> A4 -> D5)
    this.playTone(293.66, 0.16, 'triangle', 0.055, 0);
    this.playTone(369.99, 0.16, 'triangle', 0.06, 0.09);
    this.playTone(440.0, 0.2, 'triangle', 0.065, 0.18);
    this.playTone(587.33, 0.38, 'triangle', 0.075, 0.28);
    this.playTone(293.66, 0.36, 'sine', 0.04, 0.28);
  }

  public playPerkPick(): void {
    // Crisp noble two-note chime (E5 -> B5)
    this.playTone(659.25, 0.12, 'triangle', 0.055, 0);
    this.playTone(987.77, 0.24, 'triangle', 0.065, 0.08);
  }

  public playGuardBreak(): void {
    // Heavy shield shatter: low thud + metallic crunch
    this.playTone(145, 0.22, 'sawtooth', 0.075, 0, 52);
    this.playNoiseBurst(0.16, 'bandpass', 1450, 2.2, 0.07, 0);
    this.playTone(880, 0.14, 'triangle', 0.045, 0.03, 420);
  }

  public playRiposte(): void {
    // Quick sharp steel parry-counter glint
    this.playTone(1680, 0.09, 'triangle', 0.05, 0, 2420);
    this.playNoiseBurst(0.07, 'highpass', 2600, 1.5, 0.045, 0.02);
  }

  public playSynergyProc(): void {
    // Resonant combo flare (G4 -> D5 -> G5)
    this.playTone(392.0, 0.12, 'triangle', 0.05, 0, 587.33);
    this.playTone(783.99, 0.2, 'sine', 0.05, 0.06);
    this.playNoiseBurst(0.1, 'bandpass', 2100, 2.0, 0.03, 0.03);
  }

  public playFootstep(terrain: string, isStealth = false, isWet = false): void {
    if (this.isMuted()) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastFootstepMs < 290) return;
    this.lastFootstepMs = nowMs;

    const surface = classifyFootstepSurface(terrain);
    const vol = isStealth ? 0.42 : 1.0;
    const jitter = 0.92 + Math.random() * 0.16;

    if (surface === 'grass') {
      this.playNoiseBurst(0.055, 'bandpass', 1050 * jitter, 1.4, 0.022 * vol, 0);
      this.playTone(95 * jitter, 0.04, 'sine', 0.014 * vol, 0, 62);
    } else if (surface === 'dirt') {
      this.playNoiseBurst(0.05, 'bandpass', 1750 * jitter, 1.8, 0.026 * vol, 0);
      this.playTone(112 * jitter, 0.042, 'triangle', 0.015 * vol, 0, 70);
    } else if (surface === 'mud') {
      // Soft squelchy mud step
      this.playNoiseBurst(0.075, 'bandpass', 440 * jitter, 2.1, 0.03 * vol, 0);
      this.playNoiseBurst(0.055, 'bandpass', 1050 * jitter, 2.8, 0.018 * vol, 0.025);
      this.playTone(86 * jitter, 0.05, 'sine', 0.016 * vol, 0, 52);
    } else if (surface === 'sand') {
      // Soft grainy coastal sand shuffle
      this.playNoiseBurst(0.085, 'bandpass', 2350 * jitter, 1.3, 0.022 * vol, 0);
      this.playTone(88 * jitter, 0.036, 'sine', 0.01 * vol, 0, 58);
    } else if (surface === 'glass_ash') {
      // Ash crunch + crisp black-glass micro-shard tinkle
      this.playNoiseBurst(0.065, 'bandpass', 1900 * jitter, 1.6, 0.024 * vol, 0);
      this.playNoiseBurst(0.038, 'highpass', 3500 * jitter, 2.4, 0.018 * vol, 0.012);
      this.playTone(2480 * jitter, 0.045, 'sine', 0.008 * vol, 0.015, 2150 * jitter);
    } else if (surface === 'wood') {
      // Hollow resonant plank thump
      this.playTone(168 * jitter, 0.06, 'triangle', 0.026 * vol, 0, 92 * jitter);
      this.playNoiseBurst(0.04, 'bandpass', 720 * jitter, 1.8, 0.02 * vol, 0);
    } else if (surface === 'water') {
      this.playNoiseBurst(0.085, 'bandpass', 680 * jitter, 2.2, 0.028 * vol, 0);
      this.playNoiseBurst(0.065, 'highpass', 1850 * jitter, 1.6, 0.014 * vol, 0.02);
    } else {
      // stone / cobble / marble / dungeon
      this.playNoiseBurst(0.032, 'highpass', 1900 * jitter, 1.2, 0.026 * vol, 0);
      this.playTone(155 * jitter, 0.048, 'triangle', 0.02 * vol, 0, 76);
    }

    if (isWet && surface !== 'water' && surface !== 'wood') {
      // Rain-slick splash overlay during ulewa / grad
      this.playNoiseBurst(0.065, 'bandpass', 1350 * jitter, 2.0, 0.016 * vol, 0.015);
    }
  }

  public playCampfireCrackle(proximity01 = 1): void {
    if (this.isMuted()) return;
    const scale = Math.max(0.15, Math.min(1, proximity01));
    const f1 = 2600 + Math.random() * 1600;
    this.playNoiseBurst(0.022, 'bandpass', f1, 3.2, 0.022 * scale, 0, 'ambient');
    if (Math.random() < 0.65) {
      const f2 = 2200 + Math.random() * 1900;
      this.playNoiseBurst(0.018, 'bandpass', f2, 3.6, 0.016 * scale, 0.08 + Math.random() * 0.14, 'ambient');
    }
  }

  public playNocturnalAccent(kind: 'owl' | 'crickets'): void {
    if (this.isMuted()) return;
    if (kind === 'owl') {
      this.playTone(368, 0.24, 'sine', 0.022, 0, 338, 'ambient');
      this.playTone(352, 0.36, 'sine', 0.02, 0.34, 286, 'ambient');
      return;
    }
    // crickets: 3 soft rapid high-pitched chirps
    this.playTone(4180, 0.028, 'sine', 0.01, 0, 4240, 'ambient');
    this.playTone(4210, 0.028, 'sine', 0.01, 0.06, 4260, 'ambient');
    this.playTone(4170, 0.03, 'sine', 0.009, 0.12, 4220, 'ambient');
  }

  /**
   * Raspy raven caw + rapid wing-flap rustle when a perched fence crow takes flight.
   */
  public playCrowTakeoff(): void {
    if (this.isMuted()) return;
    if (this.getVolume('sfx') <= 0.001) return;
    const jitter = 0.92 + Math.random() * 0.16;
    // Rapid wing-flap noise bursts
    this.playNoiseBurst(0.085, 'bandpass', 420 * jitter, 1.4, 0.032, 0.0);
    this.playNoiseBurst(0.08, 'bandpass', 390 * jitter, 1.4, 0.026, 0.11);
    this.playNoiseBurst(0.075, 'bandpass', 360 * jitter, 1.5, 0.02, 0.22);
    // Raspy double raven caw
    this.playTone(640 * jitter, 0.14, 'sawtooth', 0.022, 0.03, 460 * jitter);
    this.playTone(610 * jitter, 0.16, 'sawtooth', 0.018, 0.21, 410 * jitter);
  }

  /**
   * Procedural WebAudio SFX when ambient ground fauna (chicken, rat, deer) is startled by the player.
   */
  public playFaunaSpooked(kind: 'chicken' | 'rat' | 'deer'): void {
    if (this.isMuted()) return;
    if (this.getVolume('sfx') <= 0.001) return;
    const jitter = 0.92 + Math.random() * 0.16;

    if (kind === 'chicken') {
      // Brisk startled cluck + soft wing flutter
      this.playTone(760 * jitter, 0.07, 'triangle', 0.026, 0, 1080 * jitter);
      this.playTone(980 * jitter, 0.09, 'sawtooth', 0.018, 0.08, 610 * jitter);
      this.playNoiseBurst(0.09, 'bandpass', 540 * jitter, 1.4, 0.024, 0.02);
      this.playNoiseBurst(0.08, 'bandpass', 490 * jitter, 1.5, 0.018, 0.12);
      return;
    }

    if (kind === 'rat') {
      // Sharp double squeak + quick skitter
      this.playTone(2350 * jitter, 0.045, 'sine', 0.018, 0, 3050 * jitter);
      this.playTone(2600 * jitter, 0.05, 'sine', 0.015, 0.065, 2100 * jitter);
      this.playNoiseBurst(0.06, 'highpass', 2400 * jitter, 1.6, 0.014, 0.02);
      return;
    }

    // deer: soft bounding hoofbeats + brush rustle
    this.playTone(135 * jitter, 0.08, 'triangle', 0.028, 0, 68 * jitter);
    this.playTone(125 * jitter, 0.08, 'triangle', 0.022, 0.13, 62 * jitter);
    this.playNoiseBurst(0.24, 'bandpass', 920 * jitter, 1.3, 0.024, 0.02);
  }

  /**
   * Distance-scaled hub life & craft accents (blacksmith anvil, tavern murmur/wood, whetstone scrape).
   */
  public playHubAmbientAccent(kind: 'anvil' | 'tavern' | 'whetstone', proximity01 = 1): void {
    if (this.isMuted()) return;
    if (this.getVolume('ambient') <= 0.001) return;
    const scale = Math.max(0.15, Math.min(1, proximity01));
    const jitter = 0.96 + Math.random() * 0.08;

    if (kind === 'anvil') {
      // Iconic Slavic smithy metallic hammer-on-anvil ring
      this.playTone(1320 * jitter, 0.28, 'sine', 0.026 * scale, 0, 1305 * jitter, 'ambient');
      this.playTone(2640 * jitter, 0.18, 'triangle', 0.015 * scale, 0.005, 2610 * jitter, 'ambient');
      this.playTone(3960 * jitter, 0.11, 'sine', 0.009 * scale, 0.008, 3920 * jitter, 'ambient');
      return;
    }

    if (kind === 'tavern') {
      // Warm muffled wood creak + low indoor tavern warmth
      this.playNoiseBurst(0.22, 'bandpass', 380 * jitter, 2.2, 0.016 * scale, 0, 'ambient');
      this.playTone(175 * jitter, 0.18, 'sine', 0.012 * scale, 0.04, 152 * jitter, 'ambient');
      return;
    }

    // whetstone: crisp blade sharpening scrape
    this.playNoiseBurst(0.16, 'bandpass', 2900 * jitter, 3.0, 0.016 * scale, 0, 'ambient');
    this.playNoiseBurst(0.14, 'bandpass', 3300 * jitter, 3.2, 0.012 * scale, 0.22, 'ambient');
  }

  /**
   * Gentle Slavic shrine chime & wind shimmer when lighting a brazier or receiving a deity blessing.
   */
  public playShrineBlessingSfx(): void {
    if (this.isMuted()) return;
    if (this.getVolume('sfx') <= 0.001) return;
    // Soft bronze bell harmonic fifth (D5 -> A5 -> D6) + whisper of wind
    this.playTone(587.33, 0.65, 'sine', 0.042, 0, 585);
    this.playTone(880.0, 0.72, 'triangle', 0.028, 0.09, 876);
    this.playTone(1174.66, 0.55, 'sine', 0.018, 0.19, 1170);
    this.playNoiseBurst(0.45, 'bandpass', 620, 1.8, 0.016, 0.04);
  }

  /**
   * Weapon swing / anticipation sound fired at frame 0 of a 3D attack animation (before the Impact Frame).
   */
  public playWeaponSwing(
    kind: 'sword' | 'spear' | 'axe' | 'bow' | 'beast',
    heavy = false
  ): void {
    if (this.isMuted()) return;
    if (this.getVolume('sfx') <= 0.001) return;
    const jitter = 0.94 + Math.random() * 0.12;
    const gainMult = heavy ? 1.22 : 1.0;
    if (kind === 'bow') {
      // Taut bowstring twang + arrow release whistle
      this.playTone(230 * jitter, 0.13, 'triangle', 0.048 * gainMult, 0, 140 * jitter);
      this.playNoiseBurst(0.11, 'highpass', 2400 * jitter, 2.2, 0.028 * gainMult, 0.02);
      return;
    }
    if (kind === 'spear') {
      // Crisp shaft whoosh cutting air linearly
      this.playNoiseBurst(0.14, 'bandpass', 1480 * jitter, 2.4, 0.038 * gainMult, 0.02);
      this.playTone(340 * jitter, 0.09, 'sine', 0.018 * gainMult, 0.03, 195 * jitter);
      return;
    }
    if (kind === 'axe') {
      // Heavy low-pitched wind cleave
      this.playNoiseBurst(0.22, 'bandpass', 620 * jitter, 1.5, 0.052 * gainMult, 0.02);
      this.playTone(145 * jitter, 0.15, 'triangle', 0.028 * gainMult, 0.02, 82 * jitter);
      return;
    }
    if (kind === 'beast') {
      // Snarling lunge rush
      this.playNoiseBurst(0.16, 'bandpass', 780 * jitter, 1.8, 0.042 * gainMult, 0);
      this.playTone(165 * jitter, 0.14, 'sawtooth', 0.026 * gainMult, 0.01, 95 * jitter);
      return;
    }
    // Sword slash whoosh
    this.playNoiseBurst(heavy ? 0.2 : 0.15, 'bandpass', (heavy ? 1120 : 1380) * jitter, 1.9, 0.042 * gainMult, 0.02);
    this.playTone((heavy ? 240 : 310) * jitter, 0.1, 'triangle', 0.02 * gainMult, 0.02, 145 * jitter);
  }

  /**
   * Metallic steel-on-steel clang for parries and full armor blocks at the Impact Frame.
   */
  public playParryClang(heavy = false): void {
    if (this.isMuted()) return;
    if (this.getVolume('sfx') <= 0.001) return;
    const jitter = 0.94 + Math.random() * 0.12;
    const g = heavy ? 1.2 : 1.0;
    this.playTone(1420 * jitter, 0.24, 'triangle', 0.055 * g, 0, 1180 * jitter);
    this.playTone(2340 * jitter, 0.18, 'sine', 0.038 * g, 0.01, 1890 * jitter);
    this.playNoiseBurst(0.085, 'highpass', 3100 * jitter, 2.0, 0.042 * g, 0);
  }

  /**
   * Light air-slip rustle for clean dodges / misses (no hitstop).
   */
  public playDodgeWhoosh(): void {
    if (this.isMuted()) return;
    if (this.getVolume('sfx') <= 0.001) return;
    const jitter = 0.92 + Math.random() * 0.16;
    this.playNoiseBurst(0.13, 'bandpass', 1750 * jitter, 2.6, 0.034, 0);
    this.playTone(280 * jitter, 0.08, 'sine', 0.014, 0, 165 * jitter);
  }

  /**
   * Weighty cinematic sub-bass thump + steel ring for critical hits and lethal executions.
   */
  public playFinisherImpact(isKill: boolean): void {
    if (this.isMuted()) return;
    if (this.getVolume('sfx') <= 0.001) return;
    const g = isKill ? 1.25 : 1.0;
    this.playTone(96, 0.28, 'sine', 0.085 * g, 0, 42);
    this.playNoiseBurst(0.14, 'bandpass', 980, 1.4, 0.06 * g, 0);
    if (isKill) {
      this.playTone(196, 0.34, 'triangle', 0.042, 0.04, 110);
    }
  }

  /**
   * Staggered black-powder matchlock/musket volley SFX for Act IVa Front & Act V Jarnowo.
   */
  public playMusketVolleySfx(shots = 3): void {
    if (this.isMuted()) return;
    if (this.getVolume('sfx') <= 0.001) return;
    const count = Math.max(1, Math.min(5, Math.round(shots)));
    for (let i = 0; i < count; i++) {
      const delay = i === 0 ? 0 : i * 0.075 + (i % 2) * 0.022;
      const jitter = 0.92 + Math.random() * 0.16;
      // Sharp black-powder muzzle crack
      this.playNoiseBurst(0.085, 'highpass', 2100 * jitter, 1.3, 0.062, delay, 'sfx');
      // Low barrel boom
      this.playTone(145 * jitter, 0.22, 'sine', 0.085, delay, 38, 'sfx');
      this.playNoiseBurst(0.24, 'lowpass', 640 * jitter, 0.9, 0.068, delay + 0.01, 'sfx');
      // Smoky echo tail
      this.playNoiseBurst(0.32, 'bandpass', 980 * jitter, 1.5, 0.026, delay + 0.09, 'sfx');
    }
  }

  /**
   * Crystalline star-glass shatter & resonance shimmer SFX for Act III Gwiazdy & Act V Black Glass.
   */
  public playStarGlassShatterSfx(intensity = 1): void {
    if (this.isMuted()) return;
    if (this.getVolume('sfx') <= 0.001) return;
    const g = Math.max(0.4, Math.min(1.4, intensity));
    const jitter = 0.95 + Math.random() * 0.1;
    // Crisp glass-fracture transient
    this.playNoiseBurst(0.12, 'highpass', 3600 * jitter, 2.2, 0.055 * g, 0, 'sfx');
    // Sparkling crystalline shard partials
    const partials = [1760, 2349.32, 3135.96, 3951.07];
    partials.forEach((freq, idx) => {
      this.playTone(
        freq * jitter,
        0.32 - idx * 0.04,
        idx % 2 === 0 ? 'sine' : 'triangle',
        (0.036 - idx * 0.005) * g,
        idx * 0.028,
        freq * jitter * 0.96,
        'sfx'
      );
    });
    // Resonant astral harmonic undertone
    this.playFilteredTone(293.66 * jitter, 0.65, 'triangle', 0.035 * g, 900, 0.02, 277.18 * jitter, 'sfx', 0.04);
  }

  /**
   * Deep reality-warping Vortex pulse SFX for Act VI thresholds & final encounter.
   */
  public playVortexPulseSfx(intensity = 1): void {
    if (this.isMuted()) return;
    if (this.getVolume('sfx') <= 0.001) return;
    const g = Math.max(0.4, Math.min(1.4, intensity));
    // Sub-bass gravity swell & drop
    this.playTone(98, 0.72, 'sine', 0.095 * g, 0, 34, 'sfx');
    this.playFilteredTone(123.47, 0.85, 'sawtooth', 0.042 * g, 340, 0.04, 61.74, 'sfx', 0.14);
    // Ethereal void halo overtones
    this.playFilteredTone(493.88, 0.9, 'triangle', 0.024 * g, 1400, 0.08, 466.16, 'sfx', 0.18);
    this.playFilteredTone(739.99, 0.75, 'sine', 0.018 * g, 1800, 0.14, 698.46, 'sfx', 0.16);
    // Airy dimensional suction sweep
    this.playNoiseBurst(0.58, 'bandpass', 540, 2.4, 0.038 * g, 0.05, 'sfx');
  }

  public stopAmbience(): void {
    this.currentMood = 'none';
    this.clearAmbienceNodes();
    this.stopMusic();
  }

  public stopPhenomenonAudio(): void {
    this.currentPhenomenonId = null;
    this.clearPhenomenonNodes();
  }
}

export const ostrzeAudio = new OstrzeAudioManager();
