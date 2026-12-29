export type NoiseSuppressionMode = 'high' | 'normal' | 'off';

export interface LiveClientCallbacks {
  onStatus: (status: 'connecting' | 'listening' | 'speaking' | 'idle' | 'error', detail?: string) => void;
  onInputTranscript: (text: string) => void;
  onOutputTranscript: (text: string) => void;
  onAudioLevel: (level: number) => void;
  onSpeechActive?: (active: boolean) => void;
  onToolCall: (name: string, args: Record<string, unknown>) => Record<string, unknown>;
}

function downsampleTo16kHz(buffer: Float32Array, inputSampleRate: number): Float32Array {
  const targetRate = 16000;
  if (inputSampleRate === targetRate || inputSampleRate <= 0) {
    return buffer;
  }
  const ratio = inputSampleRate / targetRate;
  const newLength = Math.max(1, Math.round(buffer.length / ratio));
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

function floatTo16BitPcmBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

export class GeminiLiveClient {
  private ws: WebSocket | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private highPassFilter: BiquadFilterNode | null = null;
  private lowPassFilter: BiquadFilterNode | null = null;
  private presenceFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private nextStartTime = 0;
  private scheduledSources: AudioBufferSourceNode[] = [];
  private active = false;
  private serverReady = false;
  private speakingResetTimer: number | null = null;
  private noiseMode: NoiseSuppressionMode = 'high';
  // Adaptive cabin noise gate state
  private noiseFloor = 0.008;
  private gateGain = 0;
  private hangoverFrames = 0;
  private lastSpeechState = false;
  private callbacks: LiveClientCallbacks;

  constructor(callbacks: LiveClientCallbacks, initialNoiseMode: NoiseSuppressionMode = 'high') {
    this.callbacks = callbacks;
    this.noiseMode = initialNoiseMode;
  }

  public isActive(): boolean {
    return this.active;
  }

  public setNoiseMode(mode: NoiseSuppressionMode): void {
    this.noiseMode = mode;
    this.applyFilterParameters();
  }

  private applyFilterParameters(): void {
    const ctx = this.inputCtx;
    if (!ctx || !this.highPassFilter || !this.lowPassFilter || !this.presenceFilter || !this.compressor) {
      return;
    }
    const now = ctx.currentTime;
    if (this.noiseMode === 'high') {
      // Strong in-car cabin suppression: cuts engine rumble (<145Hz) & wind/AC hiss (>4.2kHz), boosts Turkish speech consonants
      this.highPassFilter.frequency.setTargetAtTime(145, now, 0.04);
      this.lowPassFilter.frequency.setTargetAtTime(4200, now, 0.04);
      this.presenceFilter.gain.setTargetAtTime(3.8, now, 0.04);
      this.compressor.threshold.setTargetAtTime(-24, now, 0.04);
      this.compressor.ratio.setTargetAtTime(4.5, now, 0.04);
    } else if (this.noiseMode === 'normal') {
      // Balanced suppression for quiet cabin
      this.highPassFilter.frequency.setTargetAtTime(85, now, 0.04);
      this.lowPassFilter.frequency.setTargetAtTime(6800, now, 0.04);
      this.presenceFilter.gain.setTargetAtTime(1.8, now, 0.04);
      this.compressor.threshold.setTargetAtTime(-20, now, 0.04);
      this.compressor.ratio.setTargetAtTime(3.0, now, 0.04);
    } else {
      // Flat pass-through
      this.highPassFilter.frequency.setTargetAtTime(20, now, 0.04);
      this.lowPassFilter.frequency.setTargetAtTime(20000, now, 0.04);
      this.presenceFilter.gain.setTargetAtTime(0, now, 0.04);
      this.compressor.threshold.setTargetAtTime(0, now, 0.04);
      this.compressor.ratio.setTargetAtTime(1, now, 0.04);
    }
  }

  public async start(voiceName: string, vehicleContext: Record<string, unknown>): Promise<void> {
    if (this.active) return;
    this.active = true;
    this.noiseFloor = 0.008;
    this.gateGain = 0;
    this.hangoverFrames = 0;
    this.lastSpeechState = false;
    this.callbacks.onStatus('connecting');

    try {
      // Request microphone with hardware AEC, NS, and AGC enabled
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: this.noiseMode !== 'off',
          autoGainControl: true,
        },
      });
    } catch {
      this.active = false;
      this.callbacks.onStatus(
        'error',
        'Mikrofon izni alınamadı. Tarayıcı ayarlarından mikrofon izni verin veya TR Konuş → İlet kullanın.'
      );
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/live`;

    try {
      this.ws = new WebSocket(wsUrl);
    } catch {
      this.stop();
      this.callbacks.onStatus('error', 'Canlı ses bağlantısı kurulamadı.');
      return;
    }

    this.ws.onopen = () => {
      this.ws?.send(
        JSON.stringify({
          type: 'init',
          voiceName,
          vehicleContext,
        })
      );
      this.startAudioCapture();
    };

    this.ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as {
          type?: string;
          audio?: string;
          text?: string;
          id?: string;
          name?: string;
          args?: Record<string, unknown>;
          message?: string;
        };

        if (msg.type === 'ready') {
          this.serverReady = true;
          this.callbacks.onStatus('listening');
          return;
        }

        if (msg.type === 'input_transcript' && msg.text) {
          this.callbacks.onInputTranscript(msg.text);
          return;
        }

        if (msg.type === 'output_transcript' && msg.text) {
          this.callbacks.onOutputTranscript(msg.text);
          return;
        }

        if (msg.type === 'audio' && msg.audio) {
          this.callbacks.onStatus('speaking');
          this.playOutputChunk(msg.audio);
          return;
        }

        if (msg.type === 'interrupted') {
          this.clearScheduledAudio();
          this.callbacks.onStatus('listening');
          return;
        }

        if (msg.type === 'turn_complete') {
          if (this.speakingResetTimer) window.clearTimeout(this.speakingResetTimer);
          const remainingMs = this.outputCtx
            ? Math.max(120, (this.nextStartTime - this.outputCtx.currentTime) * 1000)
            : 120;
          this.speakingResetTimer = window.setTimeout(() => {
            if (this.active) {
              this.callbacks.onStatus('listening');
            }
          }, remainingMs);
          return;
        }

        if (msg.type === 'tool_call' && msg.id && msg.name) {
          const result = this.callbacks.onToolCall(msg.name, msg.args ?? {});
          this.ws?.send(
            JSON.stringify({
              type: 'tool_response',
              id: msg.id,
              name: msg.name,
              result,
            })
          );
          return;
        }

        if (msg.type === 'error') {
          this.callbacks.onStatus('error', msg.message || 'Gemini Live hatası oluştu.');
          this.stop(true);
          return;
        }

        if (msg.type === 'closed') {
          if (this.active) {
            this.stop();
          }
        }
      } catch {
        // ignore malformed message
      }
    };

    this.ws.onerror = () => {
      this.callbacks.onStatus('error', 'Sunucu WebSocket bağlantısı kesildi.');
      this.stop(true);
    };

    this.ws.onclose = () => {
      if (this.active) {
        this.stop();
      }
    };
  }

  public sendText(text: string): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'text', text }));
    }
  }

  public sendContextUpdate(vehicleContext: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'context_update', vehicleContext }));
    }
  }

  private startAudioCapture(): void {
    if (!this.stream) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    this.inputCtx = new AudioCtx();
    this.outputCtx = new AudioCtx({ sampleRate: 24000 });
    if (this.inputCtx.state === 'suspended') void this.inputCtx.resume();
    if (this.outputCtx.state === 'suspended') void this.outputCtx.resume();
    this.nextStartTime = this.outputCtx.currentTime;

    const actualSampleRate = this.inputCtx.sampleRate || 48000;

    // Build real-time in-car DSP noise suppression chain:
    // Mic -> HighPass (rumble cut) -> LowPass (wind/hiss cut) -> Presence Peak (Turkish clarity) -> Compressor (leveling) -> Processor (Adaptive Gate + 16kHz resample)
    this.sourceNode = this.inputCtx.createMediaStreamSource(this.stream);

    this.highPassFilter = this.inputCtx.createBiquadFilter();
    this.highPassFilter.type = 'highpass';
    this.highPassFilter.Q.value = 0.707;

    this.lowPassFilter = this.inputCtx.createBiquadFilter();
    this.lowPassFilter.type = 'lowpass';
    this.lowPassFilter.Q.value = 0.707;

    this.presenceFilter = this.inputCtx.createBiquadFilter();
    this.presenceFilter.type = 'peaking';
    this.presenceFilter.frequency.value = 1900;
    this.presenceFilter.Q.value = 0.9;

    this.compressor = this.inputCtx.createDynamicsCompressor();
    this.compressor.knee.value = 12;
    this.compressor.attack.value = 0.006;
    this.compressor.release.value = 0.16;

    this.applyFilterParameters();

    this.processor = this.inputCtx.createScriptProcessor(2048, 1, 1);

    // Silence sink node keeps processor alive without echoing user voice back to speakers
    const silentGain = this.inputCtx.createGain();
    silentGain.gain.value = 0;

    this.processor.onaudioprocess = (e) => {
      if (!this.active || !this.serverReady || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return;
      }
      const rawPcm = e.inputBuffer.getChannelData(0);

      // Compute RMS energy after analog-style DSP filters
      let sum = 0;
      for (let i = 0; i < rawPcm.length; i++) {
        sum += rawPcm[i] * rawPcm[i];
      }
      const rms = Math.sqrt(sum / rawPcm.length);

      let frameToSend: Float32Array = rawPcm;
      let speechNow = true;

      if (this.noiseMode !== 'off') {
        const multiplier = this.noiseMode === 'high' ? 2.6 : 1.9;
        const minThreshold = this.noiseMode === 'high' ? 0.017 : 0.011;
        const openThreshold = Math.max(minThreshold, this.noiseFloor * multiplier);
        const holdFrames = Math.ceil((0.36 * actualSampleRate) / rawPcm.length); // ~360ms hangover

        if (rms >= openThreshold) {
          this.hangoverFrames = holdFrames;
          speechNow = true;
        } else {
          // Track ambient cabin noise floor slowly when not speaking
          this.noiseFloor = this.noiseFloor * 0.94 + rms * 0.06;
          if (this.hangoverFrames > 0) {
            this.hangoverFrames--;
            speechNow = true;
          } else {
            speechNow = false;
          }
        }

        const targetGain = speechNow ? 1.0 : this.noiseMode === 'high' ? 0.04 : 0.14;
        const gated = new Float32Array(rawPcm.length);
        // Smooth per-sample ramp prevents audible gate clicks on Turkish consonants
        const step = (targetGain - this.gateGain) / rawPcm.length;
        for (let i = 0; i < rawPcm.length; i++) {
          this.gateGain += step;
          gated[i] = rawPcm[i] * this.gateGain;
        }
        this.gateGain = targetGain;
        frameToSend = gated;
      }

      if (speechNow !== this.lastSpeechState) {
        this.lastSpeechState = speechNow;
        this.callbacks.onSpeechActive?.(speechNow);
      }

      this.callbacks.onAudioLevel(speechNow ? Math.min(1, rms * 5.8) : Math.min(0.12, rms * 2.0));

      // Downsample reliably to exact 16kHz PCM so Gemini Live hears Turkish speech at true pitch/speed
      const pcm16k = downsampleTo16kHz(frameToSend, actualSampleRate);
      const base64 = floatTo16BitPcmBase64(pcm16k);
      this.ws.send(JSON.stringify({ type: 'audio', audio: base64 }));
    };

    this.sourceNode.connect(this.highPassFilter);
    this.highPassFilter.connect(this.lowPassFilter);
    this.lowPassFilter.connect(this.presenceFilter);
    this.presenceFilter.connect(this.compressor);
    this.compressor.connect(this.processor);
    this.processor.connect(silentGain);
    silentGain.connect(this.inputCtx.destination);
  }

  private playOutputChunk(base64Pcm: string): void {
    if (!this.outputCtx) return;
    if (this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume();
    }

    const floatData = base64PcmToFloat32(base64Pcm);
    const buffer = this.outputCtx.createBuffer(1, floatData.length, 24000);
    buffer.getChannelData(0).set(floatData);

    const source = this.outputCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.outputCtx.destination);

    const now = this.outputCtx.currentTime;
    if (this.nextStartTime < now) {
      this.nextStartTime = now + 0.02;
    }

    source.start(this.nextStartTime);
    this.nextStartTime += buffer.duration;
    this.scheduledSources.push(source);
    source.onended = () => {
      this.scheduledSources = this.scheduledSources.filter((s) => s !== source);
    };
  }

  private clearScheduledAudio(): void {
    for (const s of this.scheduledSources) {
      try {
        s.stop();
      } catch {
        // ignore
      }
    }
    this.scheduledSources = [];
    if (this.outputCtx) {
      this.nextStartTime = this.outputCtx.currentTime;
    }
  }

  public stop(keepErrorStatus = false): void {
    this.active = false;
    this.serverReady = false;
    this.lastSpeechState = false;
    this.callbacks.onSpeechActive?.(false);
    if (this.speakingResetTimer) {
      window.clearTimeout(this.speakingResetTimer);
      this.speakingResetTimer = null;
    }

    this.clearScheduledAudio();

    if (this.processor) {
      this.processor.disconnect();
      this.processor.onaudioprocess = null;
      this.processor = null;
    }
    if (this.compressor) {
      this.compressor.disconnect();
      this.compressor = null;
    }
    if (this.presenceFilter) {
      this.presenceFilter.disconnect();
      this.presenceFilter = null;
    }
    if (this.lowPassFilter) {
      this.lowPassFilter.disconnect();
      this.lowPassFilter = null;
    }
    if (this.highPassFilter) {
      this.highPassFilter.disconnect();
      this.highPassFilter = null;
    }
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.inputCtx) {
      void this.inputCtx.close();
      this.inputCtx = null;
    }
    if (this.outputCtx) {
      void this.outputCtx.close();
      this.outputCtx = null;
    }
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'close' }));
        }
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    this.callbacks.onAudioLevel(0);
    if (!keepErrorStatus) {
      this.callbacks.onStatus('idle');
    }
  }
}
