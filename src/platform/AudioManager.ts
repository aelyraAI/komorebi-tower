import type { FxEvent, GamePhase } from '@core/types';

export type SfxName =
  | 'elevator_ding'
  | 'coin'
  | 'build_thud'
  | 'upgrade_chime'
  | 'ui_tap';

export type BgmMode = 'day' | 'night';

const AUDIO_BASE_PATH = './assets/audio';

const SFX_FILES: Record<SfxName, string> = {
  elevator_ding: `${AUDIO_BASE_PATH}/elevator_ding.wav`,
  coin: `${AUDIO_BASE_PATH}/coin.wav`,
  build_thud: `${AUDIO_BASE_PATH}/build_thud.wav`,
  upgrade_chime: `${AUDIO_BASE_PATH}/upgrade_chime.wav`,
  ui_tap: `${AUDIO_BASE_PATH}/ui_tap.wav`,
};

const BGM_FILES: Record<BgmMode, string> = {
  day: `${AUDIO_BASE_PATH}/bgm_day.wav`,
  night: `${AUDIO_BASE_PATH}/bgm_night.wav`,
};

/**
 * Maps a linear 0..1 UI volume slider to perceptual gain using a squared curve
 * per audio-design best practices (true 0 at muted floor).
 */
export function sliderToGain(slider01: number): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(slider01) ? slider01 : 0));
  if (clamped <= 0) return 0;
  return clamped * clamped;
}

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private dayGain: GainNode | null = null;
  private nightGain: GainNode | null = null;

  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly pendingLoads = new Map<string, Promise<AudioBuffer | null>>();

  private daySource: AudioBufferSourceNode | null = null;
  private nightSource: AudioBufferSourceNode | null = null;
  private bgmStarted = false;
  private currentMode: BgmMode = 'day';

  private bgmVolume = 0.65;
  private sfxVolume = 0.8;
  private muted = false;
  private unlocked = false;
  private disposed = false;

  private activeSfxVoices = 0;
  private readonly maxSfxVoices = 10;
  private readonly lastPlayedAt = new Map<SfxName, number>();
  private readonly minCooldownMs: Record<SfxName, number> = {
    coin: 75,
    elevator_ding: 180,
    build_thud: 80,
    upgrade_chime: 120,
    ui_tap: 35,
  };

  private unlockListenerAttached = false;
  private readonly boundUnlockHandler = (): void => {
    void this.unlock();
  };

  constructor() {
    this.attachUnlockListeners();
  }

  private attachUnlockListeners(): void {
    if (this.unlockListenerAttached || typeof window === 'undefined') return;
    this.unlockListenerAttached = true;
    const opts: AddEventListenerOptions = { passive: true };
    window.addEventListener('pointerdown', this.boundUnlockHandler, opts);
    window.addEventListener('touchstart', this.boundUnlockHandler, opts);
    window.addEventListener('keydown', this.boundUnlockHandler, opts);
  }

  private detachUnlockListeners(): void {
    if (!this.unlockListenerAttached || typeof window === 'undefined') return;
    this.unlockListenerAttached = false;
    window.removeEventListener('pointerdown', this.boundUnlockHandler);
    window.removeEventListener('touchstart', this.boundUnlockHandler);
    window.removeEventListener('keydown', this.boundUnlockHandler);
  }

  private ensureContext(): AudioContext | null {
    if (this.disposed || typeof window === 'undefined') return null;
    if (this.ctx) return this.ctx;

    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;

    try {
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 1;

      // Safety limiter on master bus so summed voices never clip > 0 dBFS.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -2;
      limiter.knee.value = 6;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.15;

      const bgmBus = ctx.createGain();
      bgmBus.gain.value = sliderToGain(this.bgmVolume);

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = sliderToGain(this.sfxVolume);

      const dayGain = ctx.createGain();
      dayGain.gain.value = this.currentMode === 'day' ? 1 : 0;

      const nightGain = ctx.createGain();
      nightGain.gain.value = this.currentMode === 'night' ? 1 : 0;

      dayGain.connect(bgmBus);
      nightGain.connect(bgmBus);
      bgmBus.connect(master);
      sfxBus.connect(master);
      master.connect(limiter);
      limiter.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = master;
      this.bgmBus = bgmBus;
      this.sfxBus = sfxBus;
      this.dayGain = dayGain;
      this.nightGain = nightGain;
      return ctx;
    } catch {
      return null;
    }
  }

  async unlock(): Promise<void> {
    if (this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }
      if (ctx.state === 'running') {
        this.unlocked = true;
        this.detachUnlockListeners();
        if (!this.bgmStarted) {
          void this.startBgm(this.currentMode);
        }
      }
    } catch {
      // Ignore autoplay errors until next gesture
    }
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  private async loadBuffer(url: string): Promise<AudioBuffer | null> {
    const cached = this.buffers.get(url);
    if (cached) return cached;

    const inflight = this.pendingLoads.get(url);
    if (inflight) return inflight;

    const ctx = this.ensureContext();
    if (!ctx || typeof fetch !== 'function') return null;

    const promise = (async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arrayBuf = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrayBuf);
        this.buffers.set(url, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        this.pendingLoads.delete(url);
      }
    })();

    this.pendingLoads.set(url, promise);
    return promise;
  }

  async preloadAll(): Promise<void> {
    const urls = [...Object.values(SFX_FILES), ...Object.values(BGM_FILES)];
    await Promise.all(urls.map((u) => this.loadBuffer(u)));
  }

  async startBgm(mode: BgmMode = this.currentMode): Promise<void> {
    this.currentMode = mode;
    if (this.disposed) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dayGain || !this.nightGain) return;

    const [dayBuf, nightBuf] = await Promise.all([
      this.loadBuffer(BGM_FILES.day),
      this.loadBuffer(BGM_FILES.night),
    ]);
    if (this.disposed) return;

    if (!this.bgmStarted && (dayBuf || nightBuf)) {
      this.bgmStarted = true;
      if (dayBuf) {
        const src = ctx.createBufferSource();
        src.buffer = dayBuf;
        src.loop = true;
        src.connect(this.dayGain);
        src.start(0);
        this.daySource = src;
      }
      if (nightBuf) {
        const src = ctx.createBufferSource();
        src.buffer = nightBuf;
        src.loop = true;
        src.connect(this.nightGain);
        src.start(0);
        this.nightSource = src;
      }
    }

    this.applyCrossfade(mode);
  }

  setPhase(phase: GamePhase): void {
    const mode: BgmMode = phase === 'night' ? 'night' : 'day';
    this.setBgmMode(mode);
  }

  setBgmMode(mode: BgmMode): void {
    if (this.currentMode === mode) return;
    this.currentMode = mode;
    this.applyCrossfade(mode);
  }

  getBgmMode(): BgmMode {
    return this.currentMode;
  }

  private applyCrossfade(mode: BgmMode): void {
    if (!this.ctx || !this.dayGain || !this.nightGain) return;
    const now = this.ctx.currentTime;
    const fadeSec = 1.25;
    const dayTarget = mode === 'day' ? 1 : 0;
    const nightTarget = mode === 'night' ? 1 : 0;

    this.dayGain.gain.cancelScheduledValues(now);
    this.dayGain.gain.setValueAtTime(this.dayGain.gain.value, now);
    this.dayGain.gain.linearRampToValueAtTime(dayTarget, now + fadeSec);

    this.nightGain.gain.cancelScheduledValues(now);
    this.nightGain.gain.setValueAtTime(this.nightGain.gain.value, now);
    this.nightGain.gain.linearRampToValueAtTime(nightTarget, now + fadeSec);
  }

  setBgmVolume(volume01: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, Number.isFinite(volume01) ? volume01 : 0));
    if (this.ctx && this.bgmBus) {
      this.bgmBus.gain.setValueAtTime(sliderToGain(this.bgmVolume), this.ctx.currentTime);
    }
  }

  getBgmVolume(): number {
    return this.bgmVolume;
  }

  setSfxVolume(volume01: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, Number.isFinite(volume01) ? volume01 : 0));
    if (this.ctx && this.sfxBus) {
      this.sfxBus.gain.setValueAtTime(sliderToGain(this.sfxVolume), this.ctx.currentTime);
    }
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : 1, this.ctx.currentTime);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  playSfx(name: SfxName): void {
    if (this.disposed || this.muted || this.sfxVolume <= 0) return;

    const nowMs = Date.now();
    const lastMs = this.lastPlayedAt.get(name) ?? 0;
    if (nowMs - lastMs < this.minCooldownMs[name]) {
      return;
    }
    this.lastPlayedAt.set(name, nowMs);

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || ctx.state !== 'running') return;
    if (this.activeSfxVoices >= this.maxSfxVoices) return;

    const url = SFX_FILES[name];
    const cached = this.buffers.get(url);
    if (!cached) {
      void this.loadBuffer(url);
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = cached;
    // ±6% pitch variation (0.94..1.06) and slight gain variation to prevent repetitive fatigue
    const pitchJitter = 1 + (Math.random() * 2 - 1) * 0.06;
    src.playbackRate.value = pitchJitter;

    const voiceGain = ctx.createGain();
    voiceGain.gain.value = 0.88 + Math.random() * 0.14;

    src.connect(voiceGain);
    voiceGain.connect(this.sfxBus);

    this.activeSfxVoices++;
    src.onended = () => {
      this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
      src.disconnect();
      voiceGain.disconnect();
    };
    src.start(0);
  }

  handleFxEvents(events: readonly FxEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'coin') {
        this.playSfx('coin');
      } else if (ev.type === 'star') {
        this.playSfx('upgrade_chime');
      } else if (ev.type === 'scaffolding') {
        this.playSfx('build_thud');
      } else if (ev.type === 'alert') {
        this.playSfx('elevator_ding');
      }
    }
  }

  dispose(): void {
    this.disposed = true;
    this.detachUnlockListeners();
    try {
      this.daySource?.stop();
      this.nightSource?.stop();
    } catch {
      // Ignore already stopped sources
    }
    this.daySource = null;
    this.nightSource = null;
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
