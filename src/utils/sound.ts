export type SoundSettings = {
  muted: boolean;
  masterVolume: number; // 0..1
  ambientVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  reducedAudio: boolean;
};

const STORAGE_KEY = 'bureau_sound_settings_v2';

const DEFAULT_SETTINGS: SoundSettings = {
  muted: false,
  masterVolume: 0.55,
  ambientVolume: 0.35,
  sfxVolume: 0.58,
  musicVolume: 0.25,
  reducedAudio: false,
};

function loadSavedSettings(): SoundSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<SoundSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

class BureauSoundManager {
  private settings: SoundSettings = loadSavedSettings();
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientRunning = false;
  private ambientTimer: number | null = null;
  private interferenceTimer: number | null = null;
  private lastHoverAt = 0;
  private lastSearchAt = 0;
  private listeners = new Set<(s: SoundSettings) => void>();

  getSettings(): SoundSettings {
    return { ...this.settings };
  }

  isUnlocked(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  subscribe(fn: (s: SoundSettings) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    const snap = this.getSettings();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
    } catch {
      // Ignore storage quota issues
    }
    this.listeners.forEach((fn) => fn(snap));
  }

  updateSettings(partial: Partial<SoundSettings>) {
    this.settings = { ...this.settings, ...partial };
    this.applyVolumes();
    this.emit();
    if (!this.settings.muted && !this.settings.reducedAudio && this.ctx) {
      this.startAmbienceIfNeeded();
    }
  }

  /**
   * Must be called inside a user gesture handler (click/keydown) to comply with browser autoplay policies.
   */
  unlockAudio(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.ambientGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyVolumes();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    this.startAmbienceIfNeeded();
    return this.ctx;
  }

  private applyVolumes() {
    if (!this.ctx || !this.masterGain || !this.ambientGain || !this.musicGain || !this.sfxGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const effectiveMaster = this.settings.muted ? 0 : this.settings.masterVolume;
    const ambScale = this.settings.reducedAudio ? 0 : this.settings.ambientVolume;
    const musScale = this.settings.reducedAudio ? 0 : this.settings.musicVolume;
    const sfxScale = this.settings.reducedAudio
      ? this.settings.sfxVolume * 0.45
      : this.settings.sfxVolume;

    this.masterGain.gain.setTargetAtTime(effectiveMaster, now, 0.05);
    this.ambientGain.gain.setTargetAtTime(ambScale * 0.14, now, 0.16);
    this.musicGain.gain.setTargetAtTime(musScale * 0.1, now, 0.25);
    this.sfxGain.gain.setTargetAtTime(sfxScale, now, 0.02);
  }

  private startAmbienceIfNeeded() {
    if (this.ambientRunning || !this.ctx || !this.ambientGain || !this.musicGain) return;
    this.ambientRunning = true;

    // 1. Quiet server-room fan / low filtered brown-noise air bed
    const bufferSize = this.ctx.sampleRate * 4;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.1;
    }

    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 165;

    noiseSource.connect(lowpass);
    lowpass.connect(this.ambientGain);
    noiseSource.start();

    // 2. Soft 58Hz electronic room hum
    const hum = this.ctx.createOscillator();
    const humGain = this.ctx.createGain();
    hum.type = 'sine';
    hum.frequency.value = 58;
    humGain.gain.value = 0.065;
    hum.connect(humGain);
    humGain.connect(this.ambientGain);
    hum.start();

    // 3. Soft electronic drones / atmospheric voicings (non-repetitive organic intervals)
    const schedulePulse = () => {
      if (!this.ctx || !this.musicGain) return;
      if (!this.settings.muted && !this.settings.reducedAudio && this.settings.musicVolume > 0.02) {
        const notes = [110.0, 146.83, 174.61, 220.0, 261.63, 329.63];
        const base = notes[Math.floor(Math.random() * notes.length)];
        const now = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        const padGain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(base, now);
        filter.type = 'lowpass';
        filter.frequency.value = 460;

        padGain.gain.setValueAtTime(0.0001, now);
        padGain.gain.linearRampToValueAtTime(0.18, now + 2.2);
        padGain.gain.exponentialRampToValueAtTime(0.0001, now + 7.2);

        osc.connect(filter);
        filter.connect(padGain);
        padGain.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 7.4);
      }

      this.ambientTimer = window.setTimeout(schedulePulse, 8500 + Math.random() * 6500);
    };

    // 4. Distant digital interference / subtle radio static whispers
    const scheduleInterference = () => {
      if (!this.ctx || !this.ambientGain) return;
      if (
        !this.settings.muted &&
        !this.settings.reducedAudio &&
        this.settings.ambientVolume > 0.05 &&
        this.ctx.state === 'running'
      ) {
        const now = this.ctx.currentTime;
        const len = Math.floor(this.ctx.sampleRate * 0.22);
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          const env = Math.sin((i / len) * Math.PI);
          ch[i] = (Math.random() * 2 - 1) * env * 0.14;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1200 + Math.random() * 1400;
        bp.Q.value = 4.5;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.08, now);
        src.connect(bp);
        bp.connect(g);
        g.connect(this.ambientGain);
        src.start(now);
      }
      this.interferenceTimer = window.setTimeout(scheduleInterference, 14000 + Math.random() * 12000);
    };

    this.ambientTimer = window.setTimeout(schedulePulse, 2000);
    this.interferenceTimer = window.setTimeout(scheduleInterference, 6500);
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    peak = 0.1,
    delaySec = 0,
    endFreq?: number
  ) {
    if (this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain || ctx.state !== 'running') return;

    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  }

  private playStaticBurst(durationSec: number, peak = 0.07, filterFreq = 1800) {
    if (this.settings.muted || this.settings.reducedAudio || this.settings.sfxVolume <= 0.01) {
      return;
    }
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain || ctx.state !== 'running') return;

    const len = Math.floor(ctx.sampleRate * durationSec);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = filterFreq;
    bp.Q.value = 1.8;

    const g = ctx.createGain();
    g.gain.value = peak;

    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start();
  }

  /** Game startup: deep cinematic electronic boot-up */
  playBoot() {
    this.unlockAudio();
    this.playTone(72, 0.55, 'sine', 0.16, 0, 145);
    this.playTone(110, 0.45, 'triangle', 0.08, 0.08, 165);
    this.playTone(392, 0.09, 'triangle', 0.055, 0.34);
    this.playTone(523.25, 0.11, 'triangle', 0.055, 0.5);
    this.playTone(659.25, 0.22, 'sine', 0.07, 0.68);
  }

  /** Dramatic confirmation for BEGIN INVESTIGATION */
  playBeginInvestigation() {
    this.unlockAudio();
    this.playTone(110, 0.45, 'triangle', 0.12, 0, 164.81);
    this.playTone(220, 0.35, 'sine', 0.11, 0.08);
    this.playTone(329.63, 0.4, 'sine', 0.09, 0.16);
    this.playTone(440, 0.55, 'sine', 0.09, 0.24);
  }

  /** Terminal mechanical typing */
  playType() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const jitter = 640 + Math.random() * 210;
    this.playTone(jitter, 0.017, 'square', 0.018);
  }

  /** Very subtle electronic hover tick */
  playHover() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (now - this.lastHoverAt < 55) return;
    this.lastHoverAt = now;
    this.playTone(980, 0.014, 'sine', 0.012, 0, 820);
  }

  /** Crisp futuristic button confirmation */
  playClick() {
    this.unlockAudio();
    this.playTone(540, 0.036, 'triangle', 0.055, 0, 360);
  }

  playNav() {
    this.unlockAudio();
    this.playTone(410, 0.055, 'sine', 0.048, 0, 500);
  }

  /** Opening a website: short digital connection sound */
  playBrowserLoad() {
    this.unlockAudio();
    this.playTone(590, 0.05, 'sine', 0.045, 0, 760);
    this.playStaticBurst(0.045, 0.018, 2400);
  }

  /** Searching: scanning / data processing chirp */
  playSearchScan() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = performance.now();
    if (now - this.lastSearchAt < 110) return;
    this.lastSearchAt = now;
    this.playTone(760, 0.035, 'sine', 0.025, 0, 1080);
  }

  playFileOpen() {
    this.unlockAudio();
    this.playTone(330, 0.075, 'triangle', 0.055, 0, 440);
  }

  /** Finding evidence: distinctive discovery sound */
  playClueLogged() {
    this.unlockAudio();
    this.playTone(523.25, 0.11, 'sine', 0.085, 0);
    this.playTone(659.25, 0.13, 'sine', 0.09, 0.085);
    this.playTone(783.99, 0.24, 'sine', 0.105, 0.17);
  }

  /** Unlocking hidden website: mysterious low-frequency reveal */
  playUnlockSuccess() {
    this.unlockAudio();
    this.playTone(98, 0.42, 'sine', 0.11, 0, 146.83);
    this.playTone(440, 0.14, 'triangle', 0.065, 0.1);
    this.playTone(587.33, 0.3, 'sine', 0.085, 0.22);
  }

  /** Receiving a message: soft notification pulse */
  playIncomingMessage() {
    this.unlockAudio();
    this.playTone(840, 0.075, 'sine', 0.065, 0);
    this.playTone(1120, 0.14, 'sine', 0.065, 0.09);
  }

  /** Interrogating a suspect: subtle atmospheric tension pulse */
  playInterrogationTension() {
    this.unlockAudio();
    this.playTone(82.41, 0.48, 'triangle', 0.085, 0, 73.42);
    this.playTone(164.81, 0.36, 'sine', 0.045, 0.06, 155.56);
  }

  /** Connecting clues on board */
  playBoardConnect() {
    this.unlockAudio();
    this.playTone(349.23, 0.07, 'triangle', 0.065, 0, 440);
    this.playTone(523.25, 0.11, 'sine', 0.065, 0.05);
  }

  /** Correct deduction: strong confirmation */
  playCorrectDeduction() {
    this.unlockAudio();
    this.playTone(440, 0.11, 'triangle', 0.085, 0);
    this.playTone(554.37, 0.12, 'triangle', 0.09, 0.09);
    this.playTone(659.25, 0.16, 'sine', 0.1, 0.18);
    this.playTone(880, 0.28, 'sine', 0.1, 0.27);
  }

  /** Wrong accusation / contradiction mismatch: subtle unsettling sound */
  playWrongAccusation() {
    this.unlockAudio();
    this.playTone(146.83, 0.22, 'sawtooth', 0.065, 0, 110);
    this.playTone(138.59, 0.28, 'triangle', 0.06, 0.14, 98);
  }

  playErrorBuzz() {
    this.unlockAudio();
    this.playTone(135, 0.13, 'sawtooth', 0.07, 0, 95);
    this.playTone(120, 0.15, 'sawtooth', 0.065, 0.11, 85);
  }

  /** Case completed: cinematic resolution sound */
  playCaseComplete() {
    this.unlockAudio();
    this.playTone(293.66, 0.35, 'triangle', 0.09, 0);
    this.playTone(369.99, 0.35, 'triangle', 0.09, 0.15);
    this.playTone(440.0, 0.45, 'sine', 0.105, 0.3);
    this.playTone(587.33, 0.75, 'sine', 0.115, 0.45);
  }

  playAlert() {
    this.unlockAudio();
    this.playTone(220, 0.18, 'sawtooth', 0.06, 0, 180);
  }

  /** Project Null discovery: distinctive unsettling audio cue */
  playProjectNullGlitch() {
    this.unlockAudio();
    this.playStaticBurst(0.28, 0.12, 1400);
    this.playTone(98, 0.34, 'sawtooth', 0.08, 0.02, 62);
    this.playTone(103, 0.32, 'square', 0.045, 0.05, 140);
  }
}

export const soundFx = new BureauSoundManager();
