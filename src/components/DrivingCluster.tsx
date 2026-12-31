import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  AlertTriangle,
  Satellite,
  Gauge,
  Mic,
  Minus,
  Plus,
} from 'lucide-react';
import type { GaugeStyle, Ts10ThemeConfig, VoiceStatus } from '../types/ts10';
import { STEERING_WHEEL_HERO_IMG } from '../data/ts10Data';
import { audioEngine } from '../lib/audioEngine';

interface DrivingClusterProps {
  theme: Ts10ThemeConfig;
  speedLimit: number;
  alertEnabled: boolean;
  voiceStatus: VoiceStatus;
  voiceKeyLabel: string;
  gaugeStyle?: GaugeStyle;
  onChangeGaugeStyle?: (style: GaugeStyle) => void;
  onChangeSpeedLimit: (limit: number) => void;
  onToggleAlert: () => void;
  onSpeedStateChange?: (speed: number, isOver: boolean) => void;
  onTriggerVoice: () => void;
  onRequestLocationPermission?: () => void;
}

export const GAUGE_STYLE_OPTIONS: Array<{ id: GaugeStyle; label: string; desc: string }> = [
  { id: 'oled', label: 'OLED', desc: 'Çift kavisli modern kadran' },
  { id: 'classic', label: 'Klasik', desc: 'Tam analog ibreli kadran' },
  { id: 'sport', label: 'Sport', desc: 'Parçalı yarış devir bandı' },
  { id: 'hud', label: 'HUD', desc: 'Minimal büyük dijital hız' },
];

const STORAGE_GAUGE_STYLE_KEY = 'ts10_gauge_style_v1';
const SPEED_LIMIT_PRESETS = [30, 50, 70, 82, 90, 110, 120, 140];
const MAX_SPEED = 220;
const START_ANGLE = -215;
const END_ANGLE = 35;
const TOTAL_SWEEP = END_ANGLE - START_ANGLE;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export const DrivingCluster: React.FC<DrivingClusterProps> = ({
  theme,
  speedLimit,
  alertEnabled,
  voiceStatus,
  voiceKeyLabel,
  gaugeStyle: controlledStyle,
  onChangeGaugeStyle,
  onChangeSpeedLimit,
  onToggleAlert,
  onSpeedStateChange,
  onTriggerVoice,
  onRequestLocationPermission,
}) => {
  const [internalStyle, setInternalStyle] = useState<GaugeStyle>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_GAUGE_STYLE_KEY) as GaugeStyle | null;
      if (saved === 'oled' || saved === 'classic' || saved === 'sport' || saved === 'hud') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'oled';
  });

  const activeStyle = controlledStyle ?? internalStyle;

  useEffect(() => {
    const onStyleSync = (e: Event) => {
      const next = (e as CustomEvent<GaugeStyle>).detail;
      if (next === 'oled' || next === 'classic' || next === 'sport' || next === 'hud') {
        setInternalStyle(next);
      }
    };
    window.addEventListener('ts10-gauge-style', onStyleSync);
    return () => window.removeEventListener('ts10-gauge-style', onStyleSync);
  }, []);

  const selectGaugeStyle = (next: GaugeStyle) => {
    setInternalStyle(next);
    try {
      localStorage.setItem(STORAGE_GAUGE_STYLE_KEY, next);
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent('ts10-gauge-style', { detail: next }));
    onChangeGaugeStyle?.(next);
  };

  const [gear, setGear] = useState<'P' | 'R' | 'N' | 'D'>('D');
  const [driveMode, setDriveMode] = useState<'ECO' | 'STD' | 'SPT'>('STD');
  const [useGps, setUseGps] = useState<boolean>(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [simSpeed, setSimSpeed] = useState<number>(68);
  const [gpsSpeed, setGpsSpeed] = useState<number>(0);
  const [manualOverride, setManualOverride] = useState<boolean>(false);
  const [tripKm, setTripKm] = useState<number>(14.6);

  const lastWarnTimeRef = useRef<number>(0);
  const wasOverLimitRef = useRef<boolean>(false);

  const currentSpeed = useGps ? gpsSpeed : simSpeed;
  const isNearLimit = currentSpeed >= speedLimit - 8 && currentSpeed <= speedLimit;
  const isOverLimit = currentSpeed > speedLimit;
  const excessKmh = Math.max(0, Math.round(currentSpeed - speedLimit));

  useEffect(() => {
    if (!useGps) {
      setGpsStatus(null);
      return;
    }
    if (!('geolocation' in navigator)) {
      setGpsStatus('GPS desteklenmiyor');
      setUseGps(false);
      return;
    }
    setGpsStatus('GPS aranıyor...');
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const mps = pos.coords.speed;
        if (typeof mps === 'number' && mps >= 0) {
          setGpsSpeed(Math.round(mps * 3.6));
          setGpsStatus('GPS aktif');
        } else {
          setGpsSpeed(0);
          setGpsStatus('Sabit / sinyal zayıf');
        }
      },
      () => {
        setGpsStatus('Konum izni yok');
        setUseGps(false);
      },
      { enableHighAccuracy: true, maximumAge: 1000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [useGps]);

  useEffect(() => {
    if (useGps) return;
    if (gear === 'P' || gear === 'N') {
      setSimSpeed(0);
      setManualOverride(false);
      return;
    }
    if (gear === 'R') {
      setSimSpeed(9);
      setManualOverride(false);
      return;
    }
    if (manualOverride) return;

    const id = window.setInterval(() => {
      setSimSpeed((prev) => {
        const jitter = Math.random() > 0.48 ? 1 : -1;
        const base = driveMode === 'SPT' ? 96 : driveMode === 'ECO' ? 58 : 74;
        const target = Math.max(
          30,
          Math.min(180, prev === 0 ? base : prev + jitter * (driveMode === 'SPT' ? 3 : 1))
        );
        const pulled = Math.round(target * 0.92 + base * 0.08);
        return Math.max(0, Math.min(MAX_SPEED, pulled));
      });
    }, 1100);
    return () => window.clearInterval(id);
  }, [driveMode, gear, manualOverride, useGps]);

  useEffect(() => {
    if (currentSpeed <= 0) return;
    const id = window.setInterval(() => {
      setTripKm((prev) => Number((prev + currentSpeed / 3600).toFixed(2)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [currentSpeed]);

  useEffect(() => {
    onSpeedStateChange?.(currentSpeed, isOverLimit);
    const now = Date.now();
    if (isOverLimit && alertEnabled) {
      const crossedJustNow = !wasOverLimitRef.current;
      if (crossedJustNow || now - lastWarnTimeRef.current > 4500) {
        audioEngine.playSpeedWarning();
        lastWarnTimeRef.current = now;
      }
    }
    wasOverLimitRef.current = isOverLimit;
  }, [alertEnabled, currentSpeed, isOverLimit, onSpeedStateChange]);

  const cx = 140;
  const cy = 128;
  const outerR = 104;
  const trackR = 94;
  const innerR = 76;

  const speedClamped = Math.min(MAX_SPEED, Math.max(0, currentSpeed));
  const speedAngle = START_ANGLE + (speedClamped / MAX_SPEED) * TOTAL_SWEEP;
  const limitAngle = START_ANGLE + (Math.min(MAX_SPEED, Math.max(0, speedLimit)) / MAX_SPEED) * TOTAL_SWEEP;

  const rpmRatio =
    currentSpeed === 0
      ? 0.12
      : Math.min(
          0.98,
          ((currentSpeed % 48) / 48) * 0.54 +
            (currentSpeed / MAX_SPEED) * 0.36 +
            (driveMode === 'SPT' ? 0.14 : driveMode === 'ECO' ? -0.06 : 0)
        );
  const rpmValue = Math.round(750 + rpmRatio * 5600);
  const rpmAngle = START_ANGLE + Math.max(0.06, rpmRatio) * TOTAL_SWEEP;

  const activeColor = isOverLimit ? '#EF4444' : isNearLimit ? '#F59E0B' : theme.accentHex;
  const secondaryColor = isOverLimit
    ? '#B91C1C'
    : isNearLimit
      ? '#D97706'
      : driveMode === 'ECO'
        ? '#10B981'
        : driveMode === 'SPT'
          ? '#F43F5E'
          : theme.isDark
            ? '#0284C7'
            : '#0369A1';

  const instantEconomy =
    currentSpeed === 0
      ? '0.0'
      : (
          (driveMode === 'ECO' ? 4.8 : driveMode === 'SPT' ? 8.6 : 6.2) +
          (currentSpeed / 120) * 1.9
        ).toFixed(1);

  const cycleLimit = () => {
    const idx = SPEED_LIMIT_PRESETS.findIndex((x) => x >= speedLimit);
    const next = SPEED_LIMIT_PRESETS[(idx + 1) % SPEED_LIMIT_PRESETS.length];
    onChangeSpeedLimit(next);
  };

  // OLED outer ticks
  const renderOledDial = () => {
    const ticks = [];
    for (let v = 0; v <= MAX_SPEED; v += 5) {
      const angle = START_ANGLE + (v / MAX_SPEED) * TOTAL_SWEEP;
      const isMajor = v % 20 === 0;
      const isMid = v % 10 === 0;
      const p1 = polarToCartesian(cx, cy, outerR + (isMajor ? 6 : isMid ? 3 : 1), angle);
      const p2 = polarToCartesian(cx, cy, outerR - (isMajor ? 6 : isMid ? 3 : 1), angle);
      const labelPos = polarToCartesian(cx, cy, innerR - 14, angle);
      const isPassed = v <= speedClamped;
      const isLimitZone = v >= speedLimit;

      ticks.push(
        <g key={v}>
          <line
            x1={p1.x}
            y1={p1.y}
            x2={p2.x}
            y2={p2.y}
            stroke={
              isPassed
                ? activeColor
                : isLimitZone
                  ? 'rgba(239,68,68,0.58)'
                  : theme.isDark
                    ? isMajor
                      ? 'rgba(255,255,255,0.34)'
                      : 'rgba(255,255,255,0.12)'
                    : isMajor
                      ? 'rgba(15,23,42,0.32)'
                      : 'rgba(15,23,42,0.12)'
            }
            strokeWidth={isMajor ? 2.4 : isMid ? 1.4 : 0.9}
            strokeLinecap="round"
          />
          {v % 40 === 0 && (
            <text
              x={labelPos.x}
              y={labelPos.y + 3.2}
              textAnchor="middle"
              fontSize="8.8"
              fontWeight="700"
              className="font-mono tabular-nums"
              fill={
                isPassed
                  ? theme.isDark
                    ? '#F8FAFC'
                    : '#0F172A'
                  : isLimitZone
                    ? '#F87171'
                    : theme.isDark
                      ? '#64748B'
                      : '#475569'
              }
            >
              {v}
            </text>
          )}
        </g>
      );
    }
    const needleTip = polarToCartesian(cx, cy, outerR + 7, speedAngle);
    const needleTail = polarToCartesian(cx, cy, trackR - 14, speedAngle);
    const limitOuter = polarToCartesian(cx, cy, outerR + 9, limitAngle);
    const limitInner = polarToCartesian(cx, cy, trackR - 8, limitAngle);

    return (
      <svg
        viewBox="0 0 280 218"
        className="w-full max-w-[248px] max-h-[178px] h-auto overflow-visible"
        role="img"
        aria-label={`OLED gösterge ${currentSpeed} km/h`}
      >
        <defs>
          <radialGradient id="clusterDialBg" cx="50%" cy="46%" r="54%">
            <stop offset="0%" stopColor={theme.isDark ? '#151E2E' : '#FFFFFF'} stopOpacity="0.95" />
            <stop offset="75%" stopColor={theme.isDark ? '#0B101A' : '#F1F5F9'} stopOpacity="0.9" />
            <stop offset="100%" stopColor={theme.isDark ? '#06090F' : '#E2E8F0'} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="speedArcGradPro" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={secondaryColor} stopOpacity="0.85" />
            <stop offset="65%" stopColor={activeColor} stopOpacity="1" />
            <stop offset="100%" stopColor={isOverLimit ? '#FCA5A5' : '#E0F2FE'} stopOpacity="1" />
          </linearGradient>
          <linearGradient id="rpmArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.8" />
            <stop offset="60%" stopColor={activeColor} stopOpacity="0.9" />
            <stop offset="100%" stopColor="#EF4444" stopOpacity="0.95" />
          </linearGradient>
          <filter id="glowArcPro" x="-25%" y="-25%" width="150%" height="150%">
            <feGaussianBlur stdDeviation="4.2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="needleGlow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2.6" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <circle cx={cx} cy={cy} r={outerR + 2} fill="url(#clusterDialBg)" />
        <circle
          cx={cx}
          cy={cy}
          r={innerR - 4}
          fill="none"
          stroke={theme.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)'}
          strokeWidth="1"
          strokeDasharray="3 5"
        />
        <path
          d={describeArc(cx, cy, outerR + 10, START_ANGLE, END_ANGLE)}
          fill="none"
          stroke={theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)'}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d={describeArc(cx, cy, trackR, START_ANGLE, END_ANGLE)}
          fill="none"
          stroke={theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.09)'}
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d={describeArc(cx, cy, trackR, limitAngle, END_ANGLE)}
          fill="none"
          stroke="rgba(239,68,68,0.28)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        {speedClamped > 0 && (
          <path
            d={describeArc(cx, cy, trackR, START_ANGLE, Math.max(START_ANGLE + 1, speedAngle))}
            fill="none"
            stroke={activeColor}
            strokeOpacity="0.28"
            strokeWidth="17"
            strokeLinecap="round"
          />
        )}
        {speedClamped > 0 && (
          <path
            d={describeArc(cx, cy, trackR, START_ANGLE, Math.max(START_ANGLE + 1, speedAngle))}
            fill="none"
            stroke="url(#speedArcGradPro)"
            strokeWidth="11.5"
            strokeLinecap="round"
            filter="url(#glowArcPro)"
          />
        )}
        <path
          d={describeArc(cx, cy, innerR, START_ANGLE, END_ANGLE)}
          fill="none"
          stroke={theme.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.07)'}
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <path
          d={describeArc(cx, cy, innerR, START_ANGLE, Math.max(START_ANGLE + 2, rpmAngle))}
          fill="none"
          stroke="url(#rpmArcGrad)"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        {ticks}
        <line
          x1={limitInner.x}
          y1={limitInner.y}
          x2={limitOuter.x}
          y2={limitOuter.y}
          stroke="#EF4444"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <line
          x1={needleTail.x}
          y1={needleTail.y}
          x2={needleTip.x}
          y2={needleTip.y}
          stroke={isOverLimit ? '#FFFFFF' : theme.isDark ? '#F8FAFC' : '#0F172A'}
          strokeWidth="3.2"
          strokeLinecap="round"
          filter="url(#needleGlow)"
        />
        <circle cx={needleTip.x} cy={needleTip.y} r="3.2" fill={activeColor} filter="url(#needleGlow)" />

        <text
          x={cx}
          y={cy + 6}
          textAnchor="middle"
          fontSize="58"
          fontWeight="800"
          letterSpacing="-2"
          className="font-mono tabular-nums"
          fill={isOverLimit ? '#EF4444' : theme.isDark ? '#F8FAFC' : '#0F172A'}
        >
          {Math.round(currentSpeed)}
        </text>
        <text
          x={cx}
          y={cy + 27}
          textAnchor="middle"
          fontSize="10.5"
          fontWeight="700"
          letterSpacing="2.4"
          className="font-mono"
          fill={isOverLimit ? '#FCA5A5' : theme.isDark ? '#94A3B8' : '#64748B'}
        >
          KM/H
        </text>
        <g transform={`translate(${cx}, ${cy + 58})`}>
          <text x="-52" y="0" textAnchor="middle" fontSize="7.5" className="font-mono" fill={theme.isDark ? '#64748B' : '#94A3B8'}>
            DEVİR
          </text>
          <text x="-52" y="12" textAnchor="middle" fontSize="10" fontWeight="700" className="font-mono tabular-nums" fill={theme.isDark ? '#E2E8F0' : '#0F172A'}>
            {(rpmValue / 1000).toFixed(1)}k
          </text>
          <text x="0" y="0" textAnchor="middle" fontSize="7.5" className="font-mono" fill={theme.isDark ? '#64748B' : '#94A3B8'}>
            TÜKETİM
          </text>
          <text x="0" y="12" textAnchor="middle" fontSize="10" fontWeight="700" className="font-mono tabular-nums" fill={driveMode === 'ECO' ? '#34D399' : theme.isDark ? '#E2E8F0' : '#0F172A'}>
            {instantEconomy} L
          </text>
          <text x="52" y="0" textAnchor="middle" fontSize="7.5" className="font-mono" fill={theme.isDark ? '#64748B' : '#94A3B8'}>
            MESAFE
          </text>
          <text x="52" y="12" textAnchor="middle" fontSize="10" fontWeight="700" className="font-mono tabular-nums" fill={theme.isDark ? '#E2E8F0' : '#0F172A'}>
            {tripKm.toFixed(1)}
          </text>
        </g>
      </svg>
    );
  };

  // Classic full circular analog gauge with sweeping physical needle
  const renderClassicDial = () => {
    const startA = -225;
    const endA = 45;
    const sweep = endA - startA;
    const needleAngle = startA + (speedClamped / MAX_SPEED) * sweep;
    const cCy = 114;
    const r = 98;
    const tip = polarToCartesian(cx, cCy, r - 18, needleAngle);
    const tail = polarToCartesian(cx, cCy, 18, needleAngle + 180);
    const leftSide = polarToCartesian(cx, cCy, 5, needleAngle - 90);
    const rightSide = polarToCartesian(cx, cCy, 5, needleAngle + 90);

    const marks = [];
    for (let v = 0; v <= MAX_SPEED; v += 10) {
      const a = startA + (v / MAX_SPEED) * sweep;
      const major = v % 20 === 0;
      const pOut = polarToCartesian(cx, cCy, r - 4, a);
      const pIn = polarToCartesian(cx, cCy, r - (major ? 14 : 9), a);
      const lbl = polarToCartesian(cx, cCy, r - 25, a);
      marks.push(
        <g key={v}>
          <line
            x1={pIn.x}
            y1={pIn.y}
            x2={pOut.x}
            y2={pOut.y}
            stroke={
              v >= speedLimit
                ? '#EF4444'
                : theme.isDark
                  ? major
                    ? '#F1F5F9'
                    : 'rgba(255,255,255,0.3)'
                  : major
                    ? '#0F172A'
                    : 'rgba(15,23,42,0.3)'
            }
            strokeWidth={major ? 2.4 : 1.1}
          />
          {v % 40 === 0 && (
            <text
              x={lbl.x}
              y={lbl.y + 3}
              textAnchor="middle"
              fontSize="9"
              fontWeight="700"
              className="font-mono tabular-nums"
              fill={v >= speedLimit ? '#F87171' : theme.isDark ? '#CBD5E1' : '#334155'}
            >
              {v}
            </text>
          )}
        </g>
      );
    }

    return (
      <svg viewBox="0 0 280 218" className="w-full max-w-[248px] max-h-[178px] h-auto overflow-visible" role="img" aria-label={`Klasik ibreli gösterge ${currentSpeed} km/h`}>
        <circle
          cx={cx}
          cy={cCy}
          r={r + 4}
          fill={theme.isDark ? '#0B0F17' : '#F8FAFC'}
          stroke={theme.isDark ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.22)'}
          strokeWidth="3"
        />
        <circle
          cx={cx}
          cy={cCy}
          r={r - 1}
          fill="none"
          stroke={activeColor}
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />
        {marks}
        {/* Digital inset inside bottom of analog dial */}
        <rect
          x={cx - 34}
          y={cCy + 34}
          width="68"
          height="28"
          rx="6"
          fill={theme.isDark ? '#05080E' : '#E2E8F0'}
          stroke={theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)'}
        />
        <text
          x={cx}
          y={cCy + 52}
          textAnchor="middle"
          fontSize="15"
          fontWeight="800"
          className="font-mono tabular-nums"
          fill={isOverLimit ? '#EF4444' : activeColor}
        >
          {Math.round(currentSpeed)}
        </text>
        <text
          x={cx}
          y={cCy - 24}
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="700"
          letterSpacing="2"
          fill={theme.isDark ? '#64748B' : '#94A3B8'}
        >
          KM/H · {(rpmValue / 1000).toFixed(1)}K
        </text>
        {/* Physical tapered pointer needle */}
        <polygon
          points={`${tip.x},${tip.y} ${leftSide.x},${leftSide.y} ${tail.x},${tail.y} ${rightSide.x},${rightSide.y}`}
          fill={isOverLimit ? '#EF4444' : theme.id === 'amber' ? '#F59E0B' : '#F43F5E'}
        />
        <circle cx={cx} cy={cCy} r="10" fill={theme.isDark ? '#1E293B' : '#334155'} stroke={activeColor} strokeWidth="2" />
        <circle cx={cx} cy={cCy} r="3.5" fill="#F8FAFC" />
      </svg>
    );
  };

  // Sport segmented racing tachometer + aggressive numeric display
  const renderSportDial = () => {
    const segCount = 24;
    const filled = Math.round(rpmRatio * segCount);
    return (
      <div className="w-full max-w-[260px] py-1 space-y-2">
        <div className="flex items-end gap-[3px] h-12 px-1">
          {Array.from({ length: segCount }).map((_, idx) => {
            const pct = idx / (segCount - 1);
            const active = idx < filled;
            const barH = 38 + Math.sin(pct * Math.PI * 0.65) * 62;
            const color =
              pct > 0.78 ? '#EF4444' : pct > 0.56 ? '#F59E0B' : activeColor;
            return (
              <div
                key={idx}
                className="flex-1 rounded-sm transition-all duration-150"
                style={{
                  height: `${barH}%`,
                  backgroundColor: active
                    ? color
                    : theme.isDark
                      ? 'rgba(255,255,255,0.08)'
                      : 'rgba(15,23,42,0.1)',
                  boxShadow: active && pct > 0.78 ? '0 0 8px rgba(239,68,68,0.6)' : undefined,
                  transform: 'skewX(-12deg)',
                }}
              />
            );
          })}
        </div>

        <div className="flex items-baseline justify-between px-1">
          <div>
            <span className={`font-mono text-[10px] font-bold tracking-widest ${theme.textMuted}`}>
              DEVİR · RPM
            </span>
            <p className="font-mono text-lg font-extrabold tabular-nums" style={{ color: rpmRatio > 0.78 ? '#EF4444' : activeColor }}>
              {rpmValue}
            </p>
          </div>
          <div className="text-right">
            <span
              className="font-mono text-6xl font-black italic tracking-tighter leading-none tabular-nums"
              style={{ color: isOverLimit ? '#EF4444' : theme.isDark ? '#F8FAFC' : '#0F172A' }}
            >
              {Math.round(currentSpeed)}
            </span>
            <p className={`font-mono text-[10px] font-bold tracking-[0.25em] ${theme.textMuted}`}>
              KM/H
            </p>
          </div>
        </div>

        <div className={`grid grid-cols-3 gap-2 pt-2 border-t ${theme.borderClass} font-mono text-center`}>
          <div>
            <p className={`text-[9px] ${theme.textMuted}`}>MOD</p>
            <p className="text-xs font-extrabold">{driveMode}</p>
          </div>
          <div>
            <p className={`text-[9px] ${theme.textMuted}`}>TÜKETİM</p>
            <p className="text-xs font-extrabold tabular-nums">{instantEconomy} L</p>
          </div>
          <div>
            <p className={`text-[9px] ${theme.textMuted}`}>MESAFE</p>
            <p className="text-xs font-extrabold tabular-nums">{tripKm.toFixed(1)} km</p>
          </div>
        </div>
      </div>
    );
  };

  // Minimal ultra-clean windshield HUD numeral
  const renderHudDial = () => {
    const pct = Math.min(100, (speedClamped / MAX_SPEED) * 100);
    const limitPct = Math.min(100, (speedLimit / MAX_SPEED) * 100);
    return (
      <div className="w-full max-w-[260px] py-1.5 flex flex-col items-center justify-center gap-2">
        <div className="text-center">
          <span
            className="font-mono text-[68px] font-extralight leading-none tracking-tight tabular-nums block"
            style={{ color: isOverLimit ? '#EF4444' : activeColor }}
          >
            {Math.round(currentSpeed)}
          </span>
          <span className={`font-mono text-xs font-semibold tracking-[0.35em] ${theme.textMuted}`}>
            KM / SAAT
          </span>
        </div>

        <div className="w-full space-y-1.5 px-1">
          <div className={`relative h-2.5 w-full rounded-full overflow-hidden ${theme.isDark ? 'bg-white/10' : 'bg-slate-200'}`}>
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{ width: `${pct}%`, backgroundColor: activeColor }}
            />
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-red-500"
              style={{ left: `${limitPct}%` }}
            />
          </div>
          <div className={`flex justify-between font-mono text-[10px] tabular-nums ${theme.textMuted}`}>
            <span>0</span>
            <span>{(rpmValue / 1000).toFixed(1)}k RPM</span>
            <span>{instantEconomy} L/100</span>
            <span>{tripKm.toFixed(1)} km</span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`relative flex flex-col justify-between h-full p-2.5 gap-1.5 overflow-hidden transition-colors duration-300 ${
        isOverLimit ? 'bg-red-950/35' : ''
      }`}
    >
      <div
        className="pointer-events-none absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 h-56 w-56 rounded-full blur-3xl transition-colors duration-500"
        style={{
          backgroundColor: activeColor,
          opacity: isOverLimit ? 0.24 : theme.isDark ? 0.14 : 0.1,
        }}
      />

      {/* Top cluster bar: Gear + Style switcher + GPS/Alert controls */}
      <div className="relative z-10 flex items-center justify-between gap-1.5">
        <div
          className={`flex items-center gap-0.5 p-0.5 rounded-xl border ${theme.borderClass} ${
            theme.isDark ? 'bg-black/35' : 'bg-slate-100'
          }`}
        >
          {(['P', 'R', 'N', 'D'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                setGear(g);
                setUseGps(false);
              }}
              className={`h-7 w-7 rounded-lg font-mono text-xs font-extrabold transition-all cursor-pointer ${
                gear === g
                  ? isOverLimit
                    ? 'bg-red-500 text-white shadow-sm'
                    : `${theme.accentBg} ${theme.accentButtonText} shadow-sm`
                  : `${theme.textMuted} hover:bg-white/[0.07]`
              }`}
              aria-label={`Vites ${g}`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              const next = !useGps;
              setUseGps(next);
              if (next) onRequestLocationPermission?.();
            }}
            className={`h-7 px-2 rounded-lg inline-flex items-center gap-1 text-[10px] font-bold cursor-pointer border transition-colors ${
              useGps
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-400'
                : `${theme.borderClass} ${theme.textMuted} hover:bg-white/[0.06]`
            }`}
            title="Gerçek GPS hızı veya simülasyon"
          >
            <Satellite className="h-3 w-3" />
            <span>{useGps ? 'GPS' : 'SIM'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleAlert}
            className={`h-7 w-7 rounded-lg flex items-center justify-center cursor-pointer border transition-colors ${
              alertEnabled
                ? isOverLimit
                  ? 'bg-red-500 border-red-400 text-white animate-pulse'
                  : 'bg-amber-500/15 border-amber-400/40 text-amber-400'
                : `${theme.borderClass} ${theme.textMuted}`
            }`}
            title={alertEnabled ? 'Hız limit sesli uyarısı açık' : 'Hız limit sesli uyarısı kapalı'}
            aria-label="Hız limit uyarısı sesi"
          >
            {alertEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Gauge Style Selector Strip */}
      <div className="relative z-10 flex items-center justify-center gap-1">
        {GAUGE_STYLE_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => selectGaugeStyle(opt.id)}
            className={`h-6 px-2.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer border ${
              activeStyle === opt.id
                ? `${theme.accentSoft} border ${theme.accentText}`
                : `${theme.borderClass} ${theme.textMuted} hover:bg-white/[0.05]`
            }`}
            title={opt.desc}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Active Dial Variant + Turkish Circular Speed Limit Sign */}
      <div className="relative z-10 flex flex-col items-center justify-center my-auto min-h-[155px]">
        {activeStyle === 'oled' && renderOledDial()}
        {activeStyle === 'classic' && renderClassicDial()}
        {activeStyle === 'sport' && renderSportDial()}
        {activeStyle === 'hud' && renderHudDial()}

        <button
          type="button"
          onClick={cycleLimit}
          className={`absolute top-0 right-0 h-11 w-11 rounded-full bg-white text-slate-950 flex items-center justify-center border-[4px] border-red-600 shadow-lg cursor-pointer transition-transform active:scale-95 ${
            isOverLimit ? 'ring-4 ring-red-500/50 scale-105' : ''
          }`}
          title="Hız limitini değiştir (tıkla)"
          aria-label={`Hız limiti ${speedLimit} km/sa, değiştirmek için dokunun`}
        >
          <span className="font-mono text-xs font-extrabold tracking-tight tabular-nums leading-none">
            {speedLimit}
          </span>
        </button>

        {isOverLimit && (
          <div className="mt-1 w-full flex items-center justify-between gap-2 rounded-xl bg-red-600 text-white px-3 py-1.5 shadow-lg">
            <div className="flex items-center gap-1.5 min-w-0">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span className="text-xs font-bold truncate">Hız Limiti Aşıldı!</span>
            </div>
            <span className="font-mono text-xs font-bold tabular-nums shrink-0">
              +{excessKmh} km/h
            </span>
          </div>
        )}
      </div>

      {/* Controls: Drive Modes, Limit +/- & Simulation Slider */}
      <div className="relative z-10 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {(['ECO', 'STD', 'SPT'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setDriveMode(m);
                  setManualOverride(false);
                }}
                className={`h-7 px-2.5 rounded-lg font-mono text-[10px] font-bold cursor-pointer transition-colors ${
                  driveMode === m
                    ? m === 'SPT'
                      ? 'bg-red-500/20 text-red-400 border border-red-400/40'
                      : m === 'ECO'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-400/40'
                        : `${theme.accentSoft} border ${theme.accentText}`
                    : `${theme.textMuted} border border-transparent hover:bg-white/[0.06]`
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <span className={`text-[10px] font-medium mr-0.5 ${theme.textMuted}`}>Limit</span>
            <button
              type="button"
              onClick={() => onChangeSpeedLimit(Math.max(30, speedLimit - 10))}
              className={`h-6 w-6 rounded-md flex items-center justify-center cursor-pointer ${
                theme.isDark ? 'bg-white/[0.07] hover:bg-white/[0.14]' : 'bg-slate-200 hover:bg-slate-300'
              }`}
              aria-label="Hız limitini azalt"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="font-mono text-xs font-bold tabular-nums w-7 text-center">
              {speedLimit}
            </span>
            <button
              type="button"
              onClick={() => onChangeSpeedLimit(Math.min(180, speedLimit + 10))}
              className={`h-6 w-6 rounded-md flex items-center justify-center cursor-pointer ${
                theme.isDark ? 'bg-white/[0.07] hover:bg-white/[0.14]' : 'bg-slate-200 hover:bg-slate-300'
              }`}
              aria-label="Hız limitini artır"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
        </div>

        {!useGps ? (
          <div className="flex items-center gap-2">
            <Gauge
              className={`h-3.5 w-3.5 shrink-0 ${isOverLimit ? 'text-red-400' : theme.textMuted}`}
            />
            <input
              type="range"
              min={0}
              max={180}
              value={simSpeed}
              onChange={(e) => {
                setGear('D');
                setManualOverride(true);
                setSimSpeed(Number(e.target.value));
              }}
              className="ts10-slider flex-1"
              style={{
                background: `linear-gradient(to right, ${activeColor} ${(simSpeed / 180) * 100}%, ${
                  theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)'
                } 0%)`,
                borderRadius: '9999px',
                height: '5px',
              }}
              aria-label="Simülasyon hız testi"
            />
            <span
              className={`font-mono text-[10px] w-12 text-right tabular-nums ${
                isOverLimit ? 'text-red-400 font-bold' : theme.textMuted
              }`}
            >
              {simSpeed} test
            </span>
          </div>
        ) : (
          <p className={`text-[11px] font-mono text-center ${theme.textMuted}`}>
            {gpsStatus || 'GPS aktif'}
          </p>
        )}

        <button
          type="button"
          onClick={onTriggerVoice}
          className={`relative w-full h-9 overflow-hidden rounded-xl border text-left cursor-pointer group ${theme.borderClass}`}
        >
          <img
            src={STEERING_WHEEL_HERO_IMG}
            alt="Direksiyon tuşu"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/55 to-black/25 px-3 flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[10px] font-medium text-white/75 truncate">
                Direksiyon Tuşu · {voiceKeyLabel}
              </p>
              <p className="text-xs font-semibold text-white truncate">
                {voiceStatus === 'listening'
                  ? 'Dinliyor...'
                  : voiceStatus === 'speaking'
                    ? 'Yanıtlıyor...'
                    : 'Gemini Live Başlat'}
              </p>
            </div>
            <Mic className="h-4 w-4 shrink-0" style={{ color: theme.accentHex }} />
          </div>
        </button>
      </div>
    </div>
  );
};
