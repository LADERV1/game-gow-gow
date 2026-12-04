import type { ElementType, SimEvent } from '../data/types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicDuckGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private reduceMotion = false;
  private sfxVol = 0.72;
  private musicVol = 0.45;
  private musicInterval: number | null = null;
  private activeVoices = 0;
  private xpPitchStep = 0;
  private lastXpTime = 0;
  private lastHitTime = 0;
  private lastKillTime = 0;
  private musicStep = 0;
  private intensityLevel = 0; // 0: calm, 1: skirmish (percussion), 2: intense/boss (full lead)

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.musicDuckGain = this.ctx.createGain();
      this.musicDuckGain.gain.value = 1;

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.musicDuckGain);
      this.musicDuckGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Shared 1-second noise buffer for zero-alloc filtered transients (whoosh, crackle, sand crunch)
      const length = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  setSettings(muted: boolean, sfxVolume: number, musicVolume: number, reduceMotion = false): void {
    this.muted = muted;
    this.sfxVol = sfxVolume;
    this.musicVol = musicVolume;
    this.reduceMotion = reduceMotion;
    this.applyVolumes();
  }

  setCombatIntensity(enemyCount: number, isBoss: boolean): void {
    if (isBoss || enemyCount >= 14) {
      this.intensityLevel = 2;
    } else if (enemyCount >= 6) {
      this.intensityLevel = 1;
    } else {
      this.intensityLevel = 0;
    }
  }

  private haptic(pattern: number | number[]): void {
    if (this.reduceMotion || typeof navigator === 'undefined') return;
    try {
      if (typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore platforms that disallow vibrate
    }
  }

  private applyVolumes(): void {
    if (!this.masterGain || !this.sfxGain || !this.musicGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol * 0.48, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.musicVol * 0.22, now, 0.06);
  }

  /** Smoothly ducks music ~5 dB during dramatic cues (Signature, Fusion, Level-Up, Boss) */
  private duckMusic(duckTo = 0.42, holdSec = 0.32): void {
    if (!this.ctx || !this.musicDuckGain) return;
    const now = this.ctx.currentTime;
    this.musicDuckGain.gain.cancelScheduledValues(now);
    this.musicDuckGain.gain.setValueAtTime(this.musicDuckGain.gain.value, now);
    this.musicDuckGain.gain.linearRampToValueAtTime(duckTo, now + 0.04);
    this.musicDuckGain.gain.setTargetAtTime(1.0, now + holdSec, 0.16);
  }

  startMusic(): void {
    if (typeof window === 'undefined' || this.musicInterval !== null) return;
    // Adaptive 3-stem Hijaz (Phrygian Dominant) dusk desert score: D, Eb, F#, G, A, Bb, C
    const bassNotes = [146.83, 146.83, 155.56, 146.83, 185.0, 174.61, 155.56, 130.81];
    const leadNotes = [293.66, 311.13, 369.99, 440.0, 466.16, 440.0, 369.99, 311.13];

    this.musicInterval = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted || !this.musicGain) return;
      const now = this.ctx.currentTime;
      const step = this.musicStep++ % 8;

      // Stem 1 (Base): Warm oud / low desert drone pluck
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(bassNotes[step], now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.3, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.42);

      // Stem 2 (Percussion): Darbouka / frame-drum dum-tak rhythm at intensity >= 1
      if (this.intensityLevel >= 1) {
        const isDum = step === 0 || step === 3 || step === 6;
        if (isDum) {
          const drum = this.ctx.createOscillator();
          const dGain = this.ctx.createGain();
          drum.type = 'sine';
          drum.frequency.setValueAtTime(118, now);
          drum.frequency.exponentialRampToValueAtTime(52, now + 0.14);
          dGain.gain.setValueAtTime(0.001, now);
          dGain.gain.linearRampToValueAtTime(0.26, now + 0.008);
          dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
          drum.connect(dGain);
          dGain.connect(this.musicGain);
          drum.start(now);
          drum.stop(now + 0.18);
        } else if (this.noiseBuffer && (step === 2 || step === 4 || step === 7)) {
          const src = this.ctx.createBufferSource();
          src.buffer = this.noiseBuffer;
          const filter = this.ctx.createBiquadFilter();
          filter.type = 'bandpass';
          filter.frequency.value = 2600;
          filter.Q.value = 3.2;
          const tGain = this.ctx.createGain();
          tGain.gain.setValueAtTime(0.001, now);
          tGain.gain.linearRampToValueAtTime(0.11, now + 0.005);
          tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
          src.connect(filter);
          filter.connect(tGain);
          tGain.connect(this.musicGain);
          src.start(now, Math.random() * 0.5, 0.08);
        }
      }

      // Stem 3 (Lead): Hijaz melodic shimmer (subtle on odd beats, soaring at intensity === 2)
      if (step % 2 === 1 || this.intensityLevel >= 2) {
        const lead = this.ctx.createOscillator();
        const lGain = this.ctx.createGain();
        lead.type = this.intensityLevel >= 2 ? 'triangle' : 'sine';
        const note = leadNotes[(step * 3) % leadNotes.length] * (this.intensityLevel >= 2 && step === 7 ? 2 : 1);
        lead.frequency.setValueAtTime(note, now + 0.04);
        const peak = this.intensityLevel >= 2 ? 0.17 : 0.11;
        lGain.gain.setValueAtTime(0.001, now + 0.04);
        lGain.gain.linearRampToValueAtTime(peak, now + 0.08);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
        lead.connect(lGain);
        lGain.connect(this.musicGain);
        lead.start(now + 0.04);
        lead.stop(now + 0.48);
      }
    }, 430);
  }

  stopMusic(): void {
    if (this.musicInterval !== null) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    if (this.activeVoices >= 16) return;
    this.activeVoices++;
    const now = this.ctx.currentTime + delay;
    const gainJitter = 0.92 + Math.random() * 0.16;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(28, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume * gainJitter, now + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** Filtered noise burst for crisp transients (blade air, fire roar, lightning crack, sand shatter) */
  private playNoiseBurst(
    freq: number,
    q: number,
    duration: number,
    volume: number,
    filterType: BiquadFilterType = 'bandpass',
    delay = 0
  ): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted || this.ctx.state !== 'running') return;
    if (this.activeVoices >= 16) return;
    this.activeVoices++;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq * (0.92 + Math.random() * 0.16), now);
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.007);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
    src.start(now, Math.random() * 0.45, duration + 0.02);
  }

  playUiClick(): void {
    this.unlock();
    this.playTone(580, 820, 0.055, 'triangle', 0.2);
    this.playNoiseBurst(3400, 4.0, 0.025, 0.08, 'highpass');
  }

  playElementCue(element?: ElementType): void {
    const jitter = 0.94 + Math.random() * 0.12;
    switch (element) {
      case 'sun':
        // Metallic curved-blade whoosh + golden bell body
        this.playNoiseBurst(2400 * jitter, 2.2, 0.085, 0.14, 'bandpass');
        this.playTone(640 * jitter, 310 * jitter, 0.12, 'triangle', 0.22);
        break;
      case 'fire':
        // Flame ignition whoosh + low crackle body
        this.playNoiseBurst(920 * jitter, 1.4, 0.14, 0.22, 'bandpass');
        this.playTone(220 * jitter, 78 * jitter, 0.16, 'sawtooth', 0.18);
        break;
      case 'shadow':
        // Whisper slice transient + dark sine drop
        this.playNoiseBurst(3800 * jitter, 3.0, 0.07, 0.15, 'highpass');
        this.playTone(480 * jitter, 150 * jitter, 0.1, 'sine', 0.2);
        break;
      case 'storm':
        // Sharp thunder crack + harmonic spark
        this.playNoiseBurst(4600 * jitter, 1.5, 0.065, 0.2, 'highpass');
        this.playTone(1040 * jitter, 380 * jitter, 0.09, 'square', 0.12);
        break;
      case 'nature':
        // Organic wind-leaf rush + warm wood-flute rise
        this.playNoiseBurst(1600 * jitter, 2.5, 0.1, 0.12, 'bandpass');
        this.playTone(390 * jitter, 560 * jitter, 0.12, 'triangle', 0.2);
        break;
      case 'arcane':
        // Crystalline zellige chime + shimmering overtone
        this.playTone(760 * jitter, 1180 * jitter, 0.11, 'sine', 0.18);
        this.playTone(1520 * jitter, 1960 * jitter, 0.09, 'triangle', 0.1, 0.02);
        break;
      default:
        this.playNoiseBurst(2000 * jitter, 2.0, 0.07, 0.12, 'bandpass');
        this.playTone(420 * jitter, 230 * jitter, 0.09, 'triangle', 0.18);
    }
  }

  handleSimEvent(ev: SimEvent): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : 0;

    // Trigger Android micro-haptics even if audio is muted (respects reduceMotion)
    if (ev.type === 'dash') this.haptic(12);
    else if (ev.type === 'signature') this.haptic(28);
    else if (ev.type === 'player_hit') this.haptic(34);
    else if (ev.type === 'level_up') this.haptic([18, 28, 22]);
    else if (ev.type === 'fusion') this.haptic([24, 36, 48]);
    else if (ev.type === 'boss_defeat') this.haptic([30, 40, 60]);

    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    switch (ev.type) {
      case 'slash':
        this.playElementCue(ev.element);
        break;
      case 'hit': {
        if (nowMs - this.lastHitTime < 42) break;
        this.lastHitTime = nowMs;
        const j = 0.94 + Math.random() * 0.12;
        // Subtle tactile thud on every hit, bright metallic ring on crits
        this.playTone(185 * j, 82 * j, 0.055, 'triangle', ev.crit ? 0.22 : 0.13);
        if (ev.crit) {
          this.playNoiseBurst(3400 * j, 2.4, 0.045, 0.14, 'highpass');
          this.playTone(680 * j, 1080 * j, 0.09, 'triangle', 0.2);
        }
        break;
      }
      case 'kill': {
        if (nowMs - this.lastKillTime < 45) break;
        this.lastKillTime = nowMs;
        const j = 0.93 + Math.random() * 0.14;
        // Sand-shatter crunch transient + warm pop body
        this.playNoiseBurst(1450 * j, 1.3, 0.11, 0.19, 'bandpass');
        this.playTone(280 * j, 105 * j, 0.11, 'triangle', 0.2);
        break;
      }
      case 'dash':
        this.playNoiseBurst(1800, 1.6, 0.11, 0.18, 'bandpass');
        this.playTone(300, 760, 0.12, 'sine', 0.22);
        break;
      case 'signature':
        this.duckMusic(0.45, 0.34);
        this.playNoiseBurst(1100, 1.1, 0.26, 0.28, 'bandpass');
        this.playTone(190, 640, 0.26, 'sawtooth', 0.26);
        this.playTone(440, 880, 0.36, 'triangle', 0.26, 0.04);
        break;
      case 'player_hit':
        this.playNoiseBurst(620, 1.0, 0.16, 0.28, 'lowpass');
        this.playTone(155, 56, 0.2, 'sawtooth', 0.34);
        break;
      case 'xp_pickup': {
        if (nowMs - this.lastXpTime > 900) this.xpPitchStep = 0;
        this.lastXpTime = nowMs;
        const scale = [523.25, 587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
        const f = scale[this.xpPitchStep % scale.length];
        this.xpPitchStep++;
        this.playTone(f, f * 1.12, 0.08, 'sine', 0.16);
        break;
      }
      case 'gold_pickup':
        this.playTone(920, 1380, 0.085, 'triangle', 0.18);
        this.playTone(1380, 1760, 0.075, 'sine', 0.12, 0.03);
        break;
      case 'level_up':
        this.duckMusic(0.4, 0.45);
        this.playNoiseBurst(3200, 2.5, 0.16, 0.14, 'highpass');
        this.playTone(392, 392, 0.14, 'triangle', 0.28, 0);
        this.playTone(493.88, 493.88, 0.14, 'triangle', 0.28, 0.07);
        this.playTone(587.33, 587.33, 0.22, 'triangle', 0.3, 0.14);
        this.playTone(783.99, 840, 0.34, 'sine', 0.28, 0.21);
        break;
      case 'fusion':
        this.duckMusic(0.32, 0.55);
        this.playNoiseBurst(1200, 0.9, 0.32, 0.28, 'bandpass');
        this.playTone(293.66, 293.66, 0.22, 'sawtooth', 0.24, 0);
        this.playTone(369.99, 369.99, 0.22, 'triangle', 0.28, 0.09);
        this.playTone(440.0, 440.0, 0.26, 'triangle', 0.3, 0.18);
        this.playTone(587.33, 739.99, 0.48, 'sine', 0.34, 0.27);
        break;
      case 'boss_spawn':
        this.duckMusic(0.35, 0.65);
        this.playNoiseBurst(340, 0.9, 0.5, 0.3, 'lowpass');
        this.playTone(110, 74, 0.58, 'sawtooth', 0.34, 0);
        this.playTone(164.8, 123.5, 0.58, 'triangle', 0.28, 0.12);
        break;
      case 'boss_defeat':
        this.duckMusic(0.3, 0.7);
        this.playNoiseBurst(900, 1.0, 0.4, 0.26, 'bandpass');
        this.playTone(392, 587.33, 0.25, 'triangle', 0.3, 0);
        this.playTone(587.33, 783.99, 0.35, 'triangle', 0.32, 0.15);
        this.playTone(783.99, 1174.6, 0.55, 'sine', 0.32, 0.3);
        break;
      case 'meteor_impact':
        this.playNoiseBurst(460, 0.9, 0.28, 0.32, 'lowpass');
        this.playTone(135, 38, 0.3, 'sawtooth', 0.3);
        this.playTone(95, 34, 0.34, 'triangle', 0.28, 0.03);
        break;
      case 'lightning':
        this.playNoiseBurst(4400, 1.4, 0.075, 0.22, 'highpass');
        this.playTone(960, 320, 0.08, 'square', 0.12);
        break;
      case 'shrine_activate':
        this.duckMusic(0.48, 0.4);
        this.playNoiseBurst(2600, 2.0, 0.2, 0.16, 'bandpass');
        this.playTone(293.66, 440, 0.22, 'triangle', 0.26, 0);
        this.playTone(369.99, 587.33, 0.26, 'sine', 0.26, 0.08);
        this.playTone(587.33, 880, 0.42, 'sine', 0.3, 0.16);
        break;
      case 'attack_swing':
        this.playElementCue(ev.element);
        break;
      default:
        break;
    }
  }
}

export const soundEngine = new SoundEngine();
