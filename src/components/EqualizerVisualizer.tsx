import React, { useEffect, useRef, useState } from 'react';
import type { EqPreset } from '../types/ts10';
import { audioEngine } from '../lib/audioEngine';

export type VisualizerStyle = 'bars' | 'mirror' | 'wave';

interface EqualizerVisualizerProps {
  darkMode: boolean;
  isPlaying: boolean;
  volume: number;
  muted: boolean;
  accentHex?: string;
  secondaryHex?: string;
  eqPreset?: EqPreset;
  useRealAnalyser?: boolean;
  seedKey?: string;
  label?: string;
  heightClass?: string;
  voiceDucking?: boolean;
}

const BAND_LABELS = ['60', '160', '400', '1k', '2.5k', '6k', '14k'];

function getEqCurve(preset: EqPreset, ratio: number): number {
  switch (preset) {
    case 'Bass Boost':
      return ratio < 0.3 ? 1.28 : ratio > 0.7 ? 1.05 : 0.9;
    case 'Rock':
      return ratio < 0.28 || ratio > 0.68 ? 1.22 : 0.88;
    case 'Jazz':
      return ratio < 0.25 ? 1.12 : ratio > 0.6 ? 1.14 : 0.98;
    case 'Vokal':
      return ratio > 0.28 && ratio < 0.72 ? 1.24 : 0.78;
    default:
      return 1.0;
  }
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 1000) / 1000;
}

export const EqualizerVisualizer: React.FC<EqualizerVisualizerProps> = ({
  darkMode,
  isPlaying,
  volume,
  muted,
  accentHex = '#38BDF8',
  secondaryHex = '#0EA5E9',
  eqPreset = 'Normal',
  useRealAnalyser = false,
  seedKey = 'default',
  label = 'Ekolayzır',
  heightClass = 'h-[108px]',
  voiceDucking = false,
}) => {
  const [style, setStyle] = useState<VisualizerStyle>('bars');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const barsRef = useRef<number[]>(new Array(32).fill(0));
  const peaksRef = useRef<number[]>(new Array(32).fill(0));
  const fftBufferRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const barCount = 32;
    const seed = hashSeed(seedKey);
    let rafId = 0;
    let startTime = performance.now();

    if (!fftBufferRef.current) {
      fftBufferRef.current = new Uint8Array(new ArrayBuffer(64));
    }

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(120, Math.round(rect.width * dpr));
      const nextH = Math.max(60, Math.round(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const t = (now - startTime) * 0.001;

      ctx.clearRect(0, 0, w, h);

      // Subtle background grid lines for automotive instrument feel
      ctx.strokeStyle = darkMode ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.07)';
      ctx.lineWidth = Math.max(1, dpr * 0.75);
      for (let g = 1; g <= 3; g++) {
        const gy = Math.round((h / 4) * g) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      const activeGain = muted || volume === 0 ? 0 : voiceDucking ? Math.max(0.2, volume / 100) * 0.35 : Math.max(0.25, volume / 100);
      const fftArr = fftBufferRef.current;
      let hasRealData = false;
      if (isPlaying && useRealAnalyser && fftArr) {
        hasRealData = audioEngine.getFrequencyData(fftArr);
      }

      // Compute smoothed target levels for each frequency band
      let realEnergy = 0;
      if (hasRealData && fftArr) {
        for (let i = 0; i < fftArr.length; i++) realEnergy += fftArr[i];
      }

      const levels = barsRef.current;
      const peaks = peaksRef.current;

      for (let i = 0; i < barCount; i++) {
        const ratio = i / (barCount - 1);
        const eqMul = getEqCurve(eqPreset, ratio);
        let target = 0;

        if (isPlaying && activeGain > 0) {
          if (hasRealData && fftArr && realEnergy > 8) {
            const binIdx = Math.min(fftArr.length - 1, Math.floor(Math.pow(ratio, 1.35) * (fftArr.length - 6)));
            const rawNorm = fftArr[binIdx] / 255;
            // Blend subtle musical floor for quiet synth chords so higher bars remain expressive
            const harmonic =
              (0.18 + 0.22 * Math.sin(t * (3.2 + seed * 1.4) + i * 0.65) +
                0.1 * Math.cos(t * 6.1 - i * 0.4)) *
              (1 - ratio * 0.35);
            target = Math.min(1, Math.max(rawNorm * 1.45, harmonic * 0.58) * eqMul * (0.62 + activeGain * 0.48));
          } else {
            // Smooth multi-harmonic reactive spectrum (used for YouTube Music CORS iframe & gentle synth transitions)
            const bassPulse = Math.pow(0.5 + 0.5 * Math.sin(t * (3.7 + seed * 1.2)), 2.2) * Math.max(0, 1 - ratio * 1.75);
            const midWave =
              (0.5 + 0.5 * Math.sin(t * (2.6 + seed * 1.8) + i * 0.52)) *
              (0.55 + 0.45 * Math.cos(t * (5.3 + i * 0.11)));
            const highSpark =
              (0.5 + 0.5 * Math.sin(t * (8.4 + seed * 2.1) - i * 1.3)) * (0.28 + ratio * 0.5);
            const combined = bassPulse * 0.52 + midWave * 0.44 + highSpark * 0.26;
            const envelope = 0.72 + 0.28 * Math.sin(ratio * Math.PI);
            target = Math.min(0.96, combined * envelope * eqMul * (0.58 + activeGain * 0.52));
          }
        } else {
          // Idle resting micro-level
          target = 0.04;
        }

        // Fast attack, smooth decay
        const smoothing = target > levels[i] ? 0.34 : 0.12;
        levels[i] = levels[i] + (target - levels[i]) * smoothing;

        // Floating peak-hold indicator
        if (levels[i] > peaks[i]) {
          peaks[i] = levels[i];
        } else {
          peaks[i] = Math.max(levels[i], peaks[i] - 0.0085);
        }
      }

      const padX = 4 * dpr;
      const padY = 6 * dpr;
      const usableW = w - padX * 2;
      const usableH = h - padY * 2;

      const grad = ctx.createLinearGradient(0, h, 0, 0);
      grad.addColorStop(0, secondaryHex);
      grad.addColorStop(0.65, accentHex);
      grad.addColorStop(1, '#F59E0B');

      if (style === 'bars') {
        const gap = Math.max(2, dpr * 3);
        const barW = Math.max(3, (usableW - gap * (barCount - 1)) / barCount);
        const segH = Math.max(3, dpr * 4.2);
        const segGap = Math.max(1.5, dpr * 2);

        for (let i = 0; i < barCount; i++) {
          const x = padX + i * (barW + gap);
          const filledH = Math.max(segH, levels[i] * usableH);
          const segCount = Math.max(1, Math.floor(filledH / (segH + segGap)));

          ctx.fillStyle = grad;
          for (let s = 0; s < segCount; s++) {
            const sy = h - padY - (s + 1) * segH - s * segGap;
            if (sy < padY) break;
            ctx.beginPath();
            ctx.roundRect(x, sy, barW, segH, Math.min(2 * dpr, segH / 2));
            ctx.fill();
          }

          // Peak cap
          if (isPlaying && peaks[i] > 0.09) {
            const py = Math.max(padY, h - padY - peaks[i] * usableH - 2 * dpr);
            ctx.fillStyle = peaks[i] > 0.82 ? '#EF4444' : darkMode ? '#FFFFFF' : '#0F172A';
            ctx.globalAlpha = 0.82;
            ctx.fillRect(x, py, barW, Math.max(2, dpr * 2));
            ctx.globalAlpha = 1;
          }
        }
      } else if (style === 'mirror') {
        const gap = Math.max(2, dpr * 3);
        const barW = Math.max(3, (usableW - gap * (barCount - 1)) / barCount);
        const centerY = h / 2;

        ctx.fillStyle = grad;
        for (let i = 0; i < barCount; i++) {
          const x = padX + i * (barW + gap);
          const halfH = Math.max(2 * dpr, levels[i] * (usableH * 0.48));
          ctx.beginPath();
          ctx.roundRect(x, centerY - halfH, barW, halfH * 2, barW / 2);
          ctx.fill();
        }
      } else {
        // Smooth glowing wave / oscilloscope line
        const centerY = h / 2;
        ctx.beginPath();
        for (let i = 0; i < barCount; i++) {
          const x = padX + (i / (barCount - 1)) * usableW;
          const waveSign = Math.sin(t * 7.5 + i * 0.65);
          const y = centerY + waveSign * levels[i] * (usableH * 0.46);
          if (i === 0) ctx.moveTo(x, y);
          else {
            const prevX = padX + ((i - 1) / (barCount - 1)) * usableW;
            const midX = (prevX + x) / 2;
            const prevSign = Math.sin(t * 7.5 + (i - 1) * 0.65);
            const prevY = centerY + prevSign * levels[i - 1] * (usableH * 0.46);
            ctx.quadraticCurveTo(prevX, prevY, midX, (prevY + y) / 2);
          }
        }
        ctx.strokeStyle = accentHex;
        ctx.lineWidth = Math.max(2.5, dpr * 2.8);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Subtle mirrored secondary harmonic trace
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        for (let i = 0; i < barCount; i++) {
          const x = padX + (i / (barCount - 1)) * usableW;
          const waveSign = Math.cos(t * 5.2 + i * 0.48);
          const y = centerY + waveSign * levels[i] * (usableH * 0.32);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = secondaryHex;
        ctx.lineWidth = Math.max(1.5, dpr * 1.6);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [accentHex, darkMode, eqPreset, isPlaying, muted, secondaryHex, seedKey, style, useRealAnalyser, voiceDucking, volume]);

  return (
    <div
      className={`rounded-2xl border p-3 ${
        darkMode ? 'bg-[#080C12] border-white/[0.08]' : 'bg-slate-50 border-slate-200'
      }`}
    >
      {/* Header row with style switcher */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="inline-block h-2 w-2 rounded-full shrink-0"
            style={{
              backgroundColor: isPlaying && !muted && volume > 0 ? accentHex : '#64748B',
            }}
          />
          <span
            className={`text-[11px] font-semibold truncate ${
              darkMode ? 'text-slate-300' : 'text-slate-700'
            }`}
          >
            {label}
          </span>
          <span
            className={`text-[10px] font-mono whitespace-nowrap ${
              darkMode ? 'text-slate-500' : 'text-slate-400'
            }`}
          >
            {muted || volume === 0 ? 'SESSİZ' : isPlaying ? eqPreset.toUpperCase() : 'HAZIR'}
          </span>
        </div>

        <div
          className={`flex items-center gap-0.5 p-0.5 rounded-lg ${
            darkMode ? 'bg-white/[0.05]' : 'bg-slate-200/80'
          }`}
        >
          {(
            [
              { id: 'bars', text: 'Çubuk' },
              { id: 'mirror', text: 'Ayna' },
              { id: 'wave', text: 'Dalga' },
            ] as const
          ).map((item) => {
            const active = style === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setStyle(item.id)}
                className={`min-h-[24px] px-2 rounded-md text-[10px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'text-slate-950'
                    : darkMode
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
                style={active ? { backgroundColor: accentHex } : undefined}
              >
                {item.text}
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Canvas Spectrum */}
      <canvas
        ref={canvasRef}
        className={`w-full block ${heightClass}`}
        aria-label={`${label} görselleştirici`}
      />

      {/* Frequency Band Axis */}
      <div
        className={`mt-1.5 flex items-center justify-between px-1 font-mono text-[9px] tabular-nums ${
          darkMode ? 'text-slate-500' : 'text-slate-400'
        }`}
      >
        {BAND_LABELS.map((b) => (
          <span key={b}>{b}</span>
        ))}
        <span>Hz</span>
      </div>
    </div>
  );
};
