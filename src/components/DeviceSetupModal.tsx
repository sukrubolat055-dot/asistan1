import React, { useState } from 'react';
import {
  Cpu,
  MonitorSmartphone,
  Mic,
  MapPin,
  Bluetooth,
  Contact2,
  Volume2,
  Sun,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Play,
  X,
} from 'lucide-react';
import type { PermissionStateSummary, Ts10ThemeConfig } from '../types/ts10';
import {
  RESOLUTION_PRESETS,
  type DeviceProfile,
  type ResolutionPreset,
} from '../lib/deviceOptimizer';

interface DeviceSetupModalProps {
  theme: Ts10ThemeConfig;
  profile: DeviceProfile;
  resolutionPreset: ResolutionPreset;
  permissions: PermissionStateSummary;
  audioReady: boolean;
  wakeLockActive: boolean;
  onSelectResolution: (preset: ResolutionPreset) => void;
  onInitializeAudio: () => boolean;
  onRequestMicrophone: () => Promise<void>;
  onRequestLocation: () => void;
  onRequestWakeLock: () => Promise<boolean>;
  onPairBluetooth: () => void;
  onImportContacts: () => void;
  onComplete: () => void;
}

const DENSITY_LABELS = {
  compact: 'Kompakt (Küçük Ekran)',
  balanced: 'Dengeli (Standart HD)',
  spacious: 'Geniş (Yüksek Çözünürlük)',
};

export const DeviceSetupModal: React.FC<DeviceSetupModalProps> = ({
  theme,
  profile,
  resolutionPreset,
  permissions,
  audioReady,
  wakeLockActive,
  onSelectResolution,
  onInitializeAudio,
  onRequestMicrophone,
  onRequestLocation,
  onRequestWakeLock,
  onPairBluetooth,
  onImportContacts,
  onComplete,
}) => {
  const [runningAll, setRunningAll] = useState(false);

  const items = [
    {
      id: 'audio',
      label: 'Ses Sistemi (Web Audio)',
      desc: profile.hardware.audio ? 'Müzik, ekolayzır ve sesli uyarı motoru' : 'Desteklenmiyor',
      icon: Volume2,
      ready: audioReady,
      supported: profile.hardware.audio,
      actionLabel: audioReady ? 'Hazır' : 'Başlat',
      onAction: () => onInitializeAudio(),
    },
    {
      id: 'microphone',
      label: 'Mikrofon Erişimi',
      desc: profile.hardware.microphone ? 'Gemini Live sesli komut için gerekli' : 'Donanım bulunamadı',
      icon: Mic,
      ready: permissions.microphone === 'granted',
      denied: permissions.microphone === 'denied',
      supported: profile.hardware.microphone,
      actionLabel: permissions.microphone === 'granted' ? 'Verildi' : 'İzin Ver',
      onAction: () => void onRequestMicrophone(),
    },
    {
      id: 'geolocation',
      label: 'GPS / Canlı Konum',
      desc: profile.hardware.geolocation ? 'Google Maps ve canlı hız ölçümü için' : 'Desteklenmiyor',
      icon: MapPin,
      ready: permissions.geolocation === 'granted',
      denied: permissions.geolocation === 'denied',
      supported: profile.hardware.geolocation,
      actionLabel: permissions.geolocation === 'granted' ? 'Verildi' : 'İzin Ver',
      onAction: () => onRequestLocation(),
    },
    {
      id: 'wakelock',
      label: 'Sürüşte Ekranı Açık Tut',
      desc: profile.hardware.wakeLock ? 'Ekran uyku moduna geçmez' : 'Tarayıcı desteklemiyor',
      icon: Sun,
      ready: wakeLockActive,
      supported: profile.hardware.wakeLock,
      actionLabel: wakeLockActive ? 'Aktif' : 'Etkinleştir',
      onAction: () => void onRequestWakeLock(),
    },
    {
      id: 'bluetooth',
      label: 'Bluetooth / OBD-II',
      desc: profile.hardware.bluetooth ? 'Telefon ve ELM327 cihaz taraması hazır' : 'Web Bluetooth yok (Manuel ekleme açık)',
      icon: Bluetooth,
      ready: false,
      supported: profile.hardware.bluetooth,
      actionLabel: profile.hardware.bluetooth ? 'Cihaz Tara' : 'Manuel',
      onAction: onPairBluetooth,
    },
    {
      id: 'contacts',
      label: 'Telefon Rehberi',
      desc: profile.hardware.contacts ? 'Cihazdan kişi aktarma hazır' : 'Manuel kişi ekleme açık',
      icon: Contact2,
      ready: permissions.contacts === 'granted',
      supported: profile.hardware.contacts,
      actionLabel: profile.hardware.contacts ? 'İçe Aktar' : 'Manuel',
      onAction: onImportContacts,
    },
  ];

  const readyCount = items.filter((i) => i.ready).length;
  const pct = Math.round((readyCount / Math.max(1, items.filter((i) => i.supported).length)) * 100);

  const handlePrepareAll = async () => {
    setRunningAll(true);
    try {
      onInitializeAudio();
      if (profile.hardware.wakeLock) {
        await onRequestWakeLock();
      }
      if (profile.hardware.microphone && permissions.microphone !== 'granted') {
        await onRequestMicrophone();
      }
      if (profile.hardware.geolocation && permissions.geolocation !== 'granted') {
        onRequestLocation();
      }
    } finally {
      setRunningAll(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-3">
      <div
        className={`w-full max-w-3xl max-h-[94dvh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${theme.chromeBg} ${theme.borderClass} ${theme.textPrimary}`}
      >
        {/* Header */}
        <div className={`flex items-center justify-between gap-3 px-5 py-3.5 border-b ${theme.borderClass}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${theme.accentHex}22` }}
            >
              <Cpu className="h-5 w-5" style={{ color: theme.accentHex }} />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">Cihaz Optimizasyonu & Donanım Kurulumu</h2>
              <p className={`text-xs truncate ${theme.textMuted}`}>
                {profile.platformLabel} · Algılanan ekran {profile.resolutionLabel} ({profile.dpr}x DPR)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onComplete}
            className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer ${theme.textMuted} hover:bg-white/[0.08]`}
            aria-label="Kurulumu kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto ts10-scroll p-5 space-y-4">
          {/* Detected profile summary */}
          <div className={`grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-xl border p-3 ${theme.surfaceBg} ${theme.borderClass}`}>
            <div>
              <p className={`text-[10px] ${theme.textMuted}`}>Cihaz Ekranı</p>
              <p className="font-mono text-xs font-bold tabular-nums">{profile.resolutionLabel}</p>
            </div>
            <div>
              <p className={`text-[10px] ${theme.textMuted}`}>Yerleşim</p>
              <p className="text-xs font-bold truncate">{DENSITY_LABELS[profile.density]}</p>
            </div>
            <div>
              <p className={`text-[10px] ${theme.textMuted}`}>Performans</p>
              <p className="text-xs font-bold">
                {profile.perfProfile === 'eco' ? 'Eko (Hafif Efekt)' : 'Standart (Tam Efekt)'}
              </p>
            </div>
            <div>
              <p className={`text-[10px] ${theme.textMuted}`}>Donanım</p>
              <p className="font-mono text-xs font-bold tabular-nums">
                {profile.hardware.cpuCores ? `${profile.hardware.cpuCores} Çek.` : '—'}
                {profile.hardware.memoryGb ? ` · ${profile.hardware.memoryGb} GB` : ''}
              </p>
            </div>
          </div>

          {/* Dynamic Resolution Selector */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <MonitorSmartphone className="h-4 w-4" style={{ color: theme.accentHex }} />
              <span>Ekran Çözünürlük Modu</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {RESOLUTION_PRESETS.map((p) => {
                const active = resolutionPreset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectResolution(p.id)}
                    className={`rounded-xl border p-2.5 text-left cursor-pointer transition-colors ${
                      active
                        ? `${theme.accentSoft} border`
                        : `${theme.surfaceBg} ${theme.borderClass} hover:bg-white/[0.06]`
                    }`}
                  >
                    <p className="font-mono text-xs font-bold">{p.label}</p>
                    <p className={`text-[10px] truncate ${theme.textMuted}`}>{p.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hardware checklist */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Gerekli Donanımlar & İzinler</span>
              <span className="font-mono font-bold tabular-nums" style={{ color: theme.accentHex }}>
                %{Math.min(100, pct)} Hazır
              </span>
            </div>
            <div className={`h-1.5 w-full rounded-full overflow-hidden ${theme.isDark ? 'bg-white/10' : 'bg-slate-200'}`}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, pct)}%`, backgroundColor: theme.accentHex }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${theme.surfaceBg} ${theme.borderClass}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                          item.ready
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : item.denied
                              ? 'bg-rose-500/15 text-rose-400'
                              : theme.isDark
                                ? 'bg-white/[0.06] text-slate-300'
                                : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{item.label}</p>
                        <p className={`text-[10px] truncate ${theme.textMuted}`}>{item.desc}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={item.onAction}
                      className={`h-7 px-2.5 rounded-lg text-[10px] font-bold whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1 ${
                        item.ready
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-400/35'
                          : item.denied
                            ? 'bg-rose-500/15 text-rose-400 border border-rose-400/35'
                            : `${theme.accentSoft} border ${theme.accentText}`
                      }`}
                    >
                      {item.ready ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : item.denied ? (
                        <AlertCircle className="h-3 w-3" />
                      ) : null}
                      <span>{item.actionLabel}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className={`flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t ${theme.borderClass}`}>
          <button
            type="button"
            disabled={runningAll}
            onClick={() => void handlePrepareAll()}
            className={`min-h-[40px] px-4 rounded-xl inline-flex items-center gap-2 text-xs font-bold cursor-pointer disabled:opacity-60 border ${theme.borderClass} ${
              theme.isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
            }`}
          >
            {runningAll ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            <span>Tüm Donanımları Hazırla</span>
          </button>

          <button
            type="button"
            onClick={onComplete}
            className={`min-h-[40px] px-5 rounded-xl text-xs font-bold cursor-pointer ${theme.accentBg} ${theme.accentButtonText}`}
          >
            Kaydet ve Başlat
          </button>
        </div>
      </div>
    </div>
  );
};
