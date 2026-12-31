import type { EqPreset, MusicTrack } from '../types/ts10';

/**
 * Web Audio API engine powering:
 * 1. Pleasant synthesized ambient loops for built-in tracks (zero external audio dependencies)
 * 2. Local MP3/WAV/M4A playback via HTMLAudioElement routed through EQ + gain nodes
 * 3. Crisp OEM automotive activation chimes when the steering wheel button is pressed
 * 4. Smooth automatic audio ducking when Gemini Live listens or speaks
 */
export class Ts10AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private bassFilter: BiquadFilterNode | null = null;
  private trebleFilter: BiquadFilterNode | null = null;
  private analyser: AnalyserNode | null = null;
  private synthTimer: number | null = null;
  private chordStep = 0;
  private localAudioEl: HTMLAudioElement | null = null;
  private localSource: MediaElementAudioSourceNode | null = null;
  private currentVolume = 0.6;
  private isMuted = false;
  private isDucked = false;
  private mode: 'none' | 'synth' | 'local' | 'radio' = 'none';
  private activeTrack: MusicTrack | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.bassFilter = this.ctx.createBiquadFilter();
      this.bassFilter.type = 'lowshelf';
      this.bassFilter.frequency.value = 180;

      this.trebleFilter = this.ctx.createBiquadFilter();
      this.trebleFilter.type = 'highshelf';
      this.trebleFilter.frequency.value = 3400;

      this.duckGain = this.ctx.createGain();
      this.duckGain.gain.value = 1;

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;
      this.analyser.minDecibels = -92;
      this.analyser.maxDecibels = -18;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0 : this.currentVolume * 0.45;

      this.bassFilter.connect(this.trebleFilter);
      this.trebleFilter.connect(this.analyser);
      this.analyser.connect(this.duckGain);
      this.duckGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): boolean {
    try {
      const ctx = this.ensureContext();
      return ctx.state === 'running' || ctx.state === 'suspended';
    } catch {
      return false;
    }
  }

  public setVolume(levelPercent: number, muted: boolean): void {
    this.currentVolume = Math.max(0, Math.min(1, levelPercent / 100));
    this.isMuted = muted;
    if (this.masterGain && this.ctx) {
      const target = muted ? 0 : this.currentVolume * 0.45;
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
    }
  }

  public setDucking(ducked: boolean): void {
    this.isDucked = ducked;
    if (this.duckGain && this.ctx) {
      const target = ducked ? 0.14 : 1;
      this.duckGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.duckGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  public setEqPreset(preset: EqPreset): void {
    if (!this.bassFilter || !this.trebleFilter || !this.ctx) return;
    const settings: Record<EqPreset, [number, number]> = {
      Normal: [0, 0],
      'Bass Boost': [7, 1.5],
      Rock: [4.5, 4],
      Jazz: [2.5, 3],
      Vokal: [-2, 4.5],
    };
    const [bass, treble] = settings[preset];
    this.bassFilter.gain.setTargetAtTime(bass, this.ctx.currentTime, 0.08);
    this.trebleFilter.gain.setTargetAtTime(treble, this.ctx.currentTime, 0.08);
  }

  public playChime(kind: 'activate' | 'confirm' | 'close'): void {
    try {
      const ctx = this.ensureContext();
      const now = ctx.currentTime;
      const notes =
        kind === 'activate'
          ? [523.25, 659.25, 783.99]
          : kind === 'confirm'
            ? [659.25, 880]
            : [523.25, 392.0];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.06);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.06 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.06);
        osc.stop(now + idx * 0.06 + 0.26);
      });
    } catch {
      // Ignore audio unlock errors before user gesture
    }
  }

  public playSpeedWarning(): void {
    try {
      const ctx = this.ensureContext();
      const now = ctx.currentTime;
      // Distinct crisp dual-tone automotive overspeed chime
      const tones = [
        { freq: 880, offset: 0, dur: 0.14 },
        { freq: 698.46, offset: 0.16, dur: 0.16 },
        { freq: 880, offset: 0.36, dur: 0.18 },
      ];
      tones.forEach(({ freq, offset, dur }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + offset);
        gain.gain.setValueAtTime(0.0001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.11, now + offset + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + dur + 0.02);
      });
    } catch {
      // Ignore before user gesture
    }
  }

  public playRadioTuneBlip(): void {
    try {
      const ctx = this.ensureContext();
      const bufferSize = Math.floor(ctx.sampleRate * 0.14);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.18 * (1 - i / bufferSize);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1800;
      filter.Q.value = 2.2;
      noise.connect(filter);
      if (this.bassFilter) {
        filter.connect(this.bassFilter);
      } else {
        filter.connect(ctx.destination);
      }
      noise.start();
    } catch {
      // ignore
    }
  }

  public startTrack(track: MusicTrack): void {
    this.stop();
    this.activeTrack = track;
    const ctx = this.ensureContext();
    this.setVolume(this.currentVolume * 100, this.isMuted);
    this.setDucking(this.isDucked);

    if (track.localObjectUrl) {
      this.mode = 'local';
      if (!this.localAudioEl) {
        this.localAudioEl = new Audio();
        this.localAudioEl.crossOrigin = 'anonymous';
        this.localAudioEl.loop = true;
        this.localSource = ctx.createMediaElementSource(this.localAudioEl);
        if (this.bassFilter) {
          this.localSource.connect(this.bassFilter);
        }
      }
      this.localAudioEl.src = track.localObjectUrl;
      void this.localAudioEl.play().catch(() => {});
      return;
    }

    this.mode = 'synth';
    this.chordStep = 0;
    const playStep = () => {
      if (this.mode !== 'synth' || !this.activeTrack || !this.ctx || !this.bassFilter) return;
      const root = this.activeTrack.chordRoots[this.chordStep % this.activeTrack.chordRoots.length];
      this.chordStep++;
      const now = this.ctx.currentTime;
      const barSec = (60 / this.activeTrack.bpm) * 4;

      // Soft warm automotive pad chord (root, fifth, octave, minor/major tint)
      const ratios = [1, 1.5, 2, 2.378];
      ratios.forEach((ratio, idx) => {
        if (!this.ctx || !this.bassFilter) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(root * ratio, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(520 + idx * 180, now);

        const peak = idx === 0 ? 0.14 : 0.055;
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + barSec);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.bassFilter);

        osc.start(now);
        osc.stop(now + barSec + 0.05);
      });

      // Gentle rhythmic bass pulse
      const beatSec = 60 / this.activeTrack.bpm;
      for (let b = 0; b < 4; b++) {
        if (!this.ctx || !this.bassFilter) break;
        const t = now + b * beatSec;
        const pulse = this.ctx.createOscillator();
        const pGain = this.ctx.createGain();
        pulse.type = 'sine';
        pulse.frequency.setValueAtTime(b % 2 === 0 ? root * 2 : root * 3, t);
        pGain.gain.setValueAtTime(0.0001, t);
        pGain.gain.linearRampToValueAtTime(0.032, t + 0.04);
        pGain.gain.exponentialRampToValueAtTime(0.0001, t + beatSec * 0.65);
        pulse.connect(pGain);
        pGain.connect(this.bassFilter);
        pulse.start(t);
        pulse.stop(t + beatSec * 0.7);
      }
    };

    playStep();
    const intervalMs = Math.max(1200, Math.round((60 / track.bpm) * 4 * 1000));
    this.synthTimer = window.setInterval(playStep, intervalMs);
  }

  public startRadioAmbience(frequency: number): void {
    this.stop();
    this.playRadioTuneBlip();
    this.mode = 'radio';
    const ctx = this.ensureContext();
    const baseRoot = 52 + ((frequency - 87.5) / 20.5) * 28;
    const playBar = () => {
      if (this.mode !== 'radio' || !this.ctx || !this.bassFilter) return;
      const now = this.ctx.currentTime;
      const notes = [baseRoot, baseRoot * 1.25, baseRoot * 1.5];
      notes.forEach((f, idx) => {
        if (!this.ctx || !this.bassFilter) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f * (idx === 2 ? 2 : 1), now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.05, now + 0.4);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
        osc.connect(gain);
        gain.connect(this.bassFilter);
        osc.start(now);
        osc.stop(now + 2.9);
      });
    };
    playBar();
    this.synthTimer = window.setInterval(playBar, 2600);
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
  }

  public getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (!this.analyser || this.mode === 'none') return false;
    this.analyser.getByteFrequencyData(target);
    return true;
  }

  public getMode(): 'none' | 'synth' | 'local' | 'radio' {
    return this.mode;
  }

  public stop(): void {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
    if (this.localAudioEl) {
      this.localAudioEl.pause();
    }
    this.mode = 'none';
  }
}

export const audioEngine = new Ts10AudioEngine();
