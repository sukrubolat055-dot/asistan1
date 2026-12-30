import React, { useEffect, useRef, useState } from 'react';
import type { EqPreset } from '../types/ts10';
import { audioEngine } from '../lib/audioEngine';

export type VisualizerStyle = 'bars' | 'mirror' | 'wave' | 'radial' | 'spectrum' | 'vu';

const STORAGE_EQ_STYLE_KEY = 'ts10_eq_style_v1';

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

const STYLE_OPTIONS: Array<{ id: VisualizerStyle; text: string }> = [
  { id: 'bars', text: 'Çubuk' },
  { id: 'mirror', text: 'Ayna' },
  { id: 'wave', text: 'Dalga' },
  { id: 'radial', text: 'Halka' },
  { id: 'spectrum', text: 'Tepe' },
  { id: 'vu', text: 'VU' },
];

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

function readSavedStyle(): VisualizerStyle {
  try {
    const saved = localStorage.getItem(STORAGE_EQ_STYLE_KEY) as VisualizerStyle | null;
    if (saved && STYLE_OPTIONS.some((o) => o.id === saved)) return saved;
  } catch {
    // ignore
  }
  return 'bars';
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
  const [style, setStyle] = useState<VisualizerStyle>(() => readSavedStyle());
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const barsRef = useRef<number[]>(new Array(32).fill(0));
  const peaksRef = useRef<number[]>(new Array(32).fill(0));
  const fftBufferRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  const selectStyle = (next: VisualizerStyle) => {
    setStyle(next);
    try {
      localStorage.setItem(STORAGE_EQ_STYLE_KEY, next);
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent('ts10-eq-style', { detail: next }));
  };

  // Sync style across Home / Music / YouTube Music visualizers
  useEffect(() => {
    const onStyleSync = (e: Event) => {
      const next = (e as CustomEvent<VisualizerStyle>).detail;
      if (next && STYLE_OPTIONS.some((o) => o.id === next)) {
        setStyle(next);
      }
    };
    window.addEventListener('ts10-eq-style', onStyleSync);
    return () => window.removeEventListener('ts10-eq-style', onStyleSync);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const barCount = 32;
    const seed = hashSeed(seedKey);
    let rafId = 0;
    const startTime = performance.now();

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

      // Subtle background grid lines for non-radial modes
      if (style !== 'radial') {
        ctx.strokeStyle = darkMode ? 'rgba(255,255,255,0.05)' : 'rgba(15,23,42,0.07)';
        ctx.lineWidth = Math.max(1, dpr * 0.75);
        for (let g = 1; g <= 3; g++) {
          const gy = Math.round((h / 4) * g) + 0.5;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(w, gy);
          ctx.stroke();
        }
      }

      const activeGain =
        muted || volume === 0
          ? 0
          : voiceDucking
            ? Math.max(0.2, volume / 100) * 0.35
            : Math.max(0.25, volume / 100);

      const fftArr = fftBufferRef.current;
      let hasRealData = false;
      if (isPlaying && useRealAnalyser && fftArr) {
        hasRealData = audioEngine.getFrequencyData(fftArr);
      }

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
            const binIdx = Math.min(
              fftArr.length - 1,
              Math.floor(Math.pow(ratio, 1.35) * (fftArr.length - 6))
            );
            const rawNorm = fftArr[binIdx] / 255;
            const harmonic =
              (0.18 +
                0.22 * Math.sin(t * (3.2 + seed * 1.4) + i * 0.65) +
                0.1 * Math.cos(t * 6.1 - i * 0.4)) *
              (1 - ratio * 0.35);
            target = Math.min(
              1,
              Math.max(rawNorm * 1.45, harmonic * 0.58) * eqMul * (0.62 + activeGain * 0.48)
            );
          } else {
            const bassPulse =
              Math.pow(0.5 + 0.5 * Math.sin(t * (3.7 + seed * 1.2)), 2.2) *
              Math.max(0, 1 - ratio * 1.75);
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
          target = 0.04;
        }

        const smoothing = target > levels[i] ? 0.34 : 0.12;
        levels[i] = levels[i] + (target - levels[i]) * smoothing;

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
      } else if (style === 'wave') {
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
      } else if (style === 'radial') {
        // 360-degree subwoofer / turbine ring equalizer
        const cx = w / 2;
        const cy = h / 2;
        const avgBass = (levels[0] + levels[1] + levels[2] + levels[3]) / 4;
        const baseR = Math.min(w, h) * 0.24 + avgBass * Math.min(w, h) * 0.045;
        const maxLen = Math.min(w, h) * 0.23;

        // Soft glowing core ring
        ctx.beginPath();
        ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
        ctx.strokeStyle = accentHex;
        ctx.globalAlpha = 0.28 + avgBass * 0.4;
        ctx.lineWidth = Math.max(2, dpr * 2.4);
        ctx.stroke();
        ctx.globalAlpha = 1;

        const spokes = 40;
        for (let i = 0; i < spokes; i++) {
          const angle = (i / spokes) * Math.PI * 2 - Math.PI / 2 + t * 0.18;
          const lvl = levels[i % barCount];
          const len = Math.max(3 * dpr, lvl * maxLen);
          const x1 = cx + Math.cos(angle) * (baseR + 2 * dpr);
          const y1 = cy + Math.sin(angle) * (baseR + 2 * dpr);
          const x2 = cx + Math.cos(angle) * (baseR + len);
          const y2 = cy + Math.sin(angle) * (baseR + len);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.strokeStyle = lvl > 0.72 ? '#F59E0B' : i % 2 === 0 ? accentHex : secondaryHex;
          ctx.lineWidth = Math.max(2, dpr * 2.6);
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      } else if (style === 'spectrum') {
        // Silky filled gradient area curve with bright peak ridge
        ctx.beginPath();
        ctx.moveTo(padX, h - padY);
        for (let i = 0; i < barCount; i++) {
          const x = padX + (i / (barCount - 1)) * usableW;
          const y = h - padY - levels[i] * usableH * 0.94;
          if (i === 0) ctx.lineTo(x, y);
          else {
            const prevX = padX + ((i - 1) / (barCount - 1)) * usableW;
            const prevY = h - padY - levels[i - 1] * usableH * 0.94;
            const midX = (prevX + x) / 2;
            ctx.quadraticCurveTo(prevX, prevY, midX, (prevY + y) / 2);
          }
        }
        ctx.lineTo(padX + usableW, h - padY);
        ctx.closePath();

        const areaGrad = ctx.createLinearGradient(0, padY, 0, h - padY);
        areaGrad.addColorStop(0, `${accentHex}CC`);
        areaGrad.addColorStop(0.55, `${secondaryHex}66`);
        areaGrad.addColorStop(1, `${secondaryHex}08`);
        ctx.fillStyle = areaGrad;
        ctx.fill();

        // Bright crest stroke
        ctx.beginPath();
        for (let i = 0; i < barCount; i++) {
          const x = padX + (i / (barCount - 1)) * usableW;
          const y = h - padY - levels[i] * usableH * 0.94;
          if (i === 0) ctx.moveTo(x, y);
          else {
            const prevX = padX + ((i - 1) / (barCount - 1)) * usableW;
            const prevY = h - padY - levels[i - 1] * usableH * 0.94;
            const midX = (prevX + x) / 2;
            ctx.quadraticCurveTo(prevX, prevY, midX, (prevY + y) / 2);
          }
        }
        ctx.strokeStyle = darkMode ? '#F8FAFC' : accentHex;
        ctx.lineWidth = Math.max(1.8, dpr * 2.1);
        ctx.lineCap = 'round';
        ctx.stroke();
      } else {
        // Dual stereo LED VU meter (L / R channels)
        let leftEnergy = 0;
        let rightEnergy = 0;
        for (let i = 0; i < barCount; i++) {
          if (i < barCount / 2) leftEnergy += levels[i];
          else rightEnergy += levels[i];
        }
        const leftLvl = Math.min(1, (leftEnergy / (barCount / 2)) * 1.45);
        const rightLvl = Math.min(1, (rightEnergy / (barCount / 2)) * 1.55);

        const segs = 28;
        const labelW = 20 * dpr;
        const meterW = usableW - labelW - 6 * dpr;
        const segGap = Math.max(2, dpr * 2.5);
        const segW = Math.max(3, (meterW - segGap * (segs - 1)) / segs);
        const rowH = Math.min(usableH * 0.32, 22 * dpr);
        const rows = [
          { tag: 'L', level: leftLvl, y: h * 0.33 - rowH / 2 },
          { tag: 'R', level: rightLvl, y: h * 0.67 - rowH / 2 },
        ];

        ctx.font = `700 ${Math.round(10 * dpr)}px ui-monospace, monospace`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';

        for (const row of rows) {
          ctx.fillStyle = darkMode ? '#94A3B8' : '#475569';
          ctx.fillText(row.tag, padX + 2 * dpr, row.y + rowH / 2);

          const litCount = Math.round(row.level * segs);
          for (let s = 0; s < segs; s++) {
            const x = padX + labelW + s * (segW + segGap);
            const lit = s < litCount;
            const ratio = s / (segs - 1);
            const color =
              ratio > 0.84 ? '#EF4444' : ratio > 0.66 ? '#F59E0B' : accentHex;
            ctx.fillStyle = lit
              ? color
              : darkMode
                ? 'rgba(255,255,255,0.08)'
                : 'rgba(15,23,42,0.09)';
            ctx.beginPath();
            ctx.roundRect(x, row.y, segW, rowH, Math.min(3 * dpr, segW / 2));
            ctx.fill();
          }
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [
    accentHex,
    darkMode,
    eqPreset,
    isPlaying,
    muted,
    secondaryHex,
    seedKey,
    style,
    useRealAnalyser,
    voiceDucking,
    volume,
  ]);

  return (
    <div
      className={`rounded-2xl border p-3 ${
        darkMode ? 'bg-[#080C12] border-white/[0.08]' : 'bg-slate-50 border-slate-200'
      }`}
    >
      {/* Header row with synced 6-style switcher */}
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
            className={`hidden sm:inline text-[10px] font-mono whitespace-nowrap ${
              darkMode ? 'text-slate-500' : 'text-slate-400'
            }`}
          >
            {muted || volume === 0 ? 'SESSİZ' : isPlaying ? eqPreset.toUpperCase() : 'HAZIR'}
          </span>
        </div>

        <div
          className={`flex items-center gap-0.5 p-0.5 rounded-lg overflow-x-auto max-w-[65%] ${
            darkMode ? 'bg-white/[0.05]' : 'bg-slate-200/80'
          }`}
        >
          {STYLE_OPTIONS.map((item) => {
            const active = style === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectStyle(item.id)}
                className={`min-h-[24px] px-2 rounded-md text-[10px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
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
      {style !== 'radial' && style !== 'vu' && (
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
      )}
    </div>
  );
};
