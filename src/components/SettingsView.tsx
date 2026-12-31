import React, { useState } from 'react';
import {
  Mic,
  MapPin,
  Contact2,
  Bluetooth,
  BluetoothConnected,
  Plus,
  Trash2,
  Check,
  Home,
  Briefcase,
  Gauge,
  Palette,
  Sun,
  Bell,
  ShieldCheck,
  Map,
  Volume2,
  Cpu,
  MonitorSmartphone,
} from 'lucide-react';
import {
  RESOLUTION_PRESETS,
  type DeviceProfile,
  type ResolutionPreset,
} from '../lib/deviceOptimizer';
import type {
  BluetoothDeviceEntry,
  BluetoothDeviceType,
  GaugeStyle,
  MapProvider,
  PermissionStateSummary,
  PermissionStatusKind,
  Ts10ThemeConfig,
  Ts10ThemeId,
  VoiceOption,
} from '../types/ts10';
import { TS10_THEME_LIST } from '../data/ts10Data';
import { GAUGE_STYLE_OPTIONS } from './DrivingCluster';
import type { NoiseSuppressionMode } from '../lib/geminiLiveClient';

interface SettingsViewProps {
  theme: Ts10ThemeConfig;
  themeId: Ts10ThemeId;
  gaugeStyle: GaugeStyle;
  mapProvider: MapProvider;
  brightness: number;
  permissions: PermissionStateSummary;
  userCoords: { lat: number; lng: number } | null;
  btDevices: BluetoothDeviceEntry[];
  homeAddress: string;
  workAddress: string;
  autoYtMusic: boolean;
  autoRadarbot: boolean;
  autoHomeAfterAssistant: boolean;
  speedLimit: number;
  speedAlertEnabled: boolean;
  selectedVoice: string;
  voiceOptions: VoiceOption[];
  noiseMode: NoiseSuppressionMode;
  deviceProfile: DeviceProfile;
  resolutionPreset: ResolutionPreset;
  onSelectResolution: (preset: ResolutionPreset) => void;
  onOpenHardwareSetup: () => void;
  onSelectTheme: (id: Ts10ThemeId) => void;
  onChangeGaugeStyle: (style: GaugeStyle) => void;
  onChangeMapProvider: (provider: MapProvider) => void;
  onBrightnessChange: (val: number) => void;
  onRequestMicrophone: () => void;
  onRequestLocation: () => void;
  onImportContacts: () => void;
  onPairBluetooth: () => void;
  onAddManualBluetooth: (name: string, type: BluetoothDeviceType) => void;
  onToggleBluetoothConnect: (id: string) => void;
  onDeleteBluetooth: (id: string) => void;
  onSavePlaceAddress: (kind: 'home' | 'work', address: string) => void;
  onToggleAutoYt: () => void;
  onToggleAutoRadarbot: () => void;
  onToggleAutoHome: () => void;
  onChangeSpeedLimit: (limit: number) => void;
  onToggleSpeedAlert: () => void;
  onSelectVoice: (voiceId: string) => void;
  onChangeNoiseMode: (mode: NoiseSuppressionMode) => void;
}

const STATUS_LABELS: Record<PermissionStatusKind, { text: string; cls: string }> = {
  granted: { text: 'İzin Verildi', cls: 'text-emerald-400' },
  denied: { text: 'Reddedildi', cls: 'text-rose-400' },
  prompt: { text: 'İzin Bekliyor', cls: 'text-amber-400' },
  unsupported: { text: 'Cihaz Gerekli', cls: 'text-slate-400' },
};

const BT_TYPE_LABELS: Record<BluetoothDeviceType, string> = {
  audio: 'Ses / Müzik',
  obd: 'OBD-II',
  phone: 'Telefon',
  other: 'Diğer',
};

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  themeId,
  gaugeStyle,
  mapProvider,
  brightness,
  permissions,
  userCoords,
  btDevices,
  homeAddress,
  workAddress,
  autoYtMusic,
  autoRadarbot,
  autoHomeAfterAssistant,
  speedLimit,
  speedAlertEnabled,
  selectedVoice,
  voiceOptions,
  noiseMode,
  deviceProfile,
  resolutionPreset,
  onSelectResolution,
  onOpenHardwareSetup,
  onSelectTheme,
  onChangeGaugeStyle,
  onChangeMapProvider,
  onBrightnessChange,
  onRequestMicrophone,
  onRequestLocation,
  onImportContacts,
  onPairBluetooth,
  onAddManualBluetooth,
  onToggleBluetoothConnect,
  onDeleteBluetooth,
  onSavePlaceAddress,
  onToggleAutoYt,
  onToggleAutoRadarbot,
  onToggleAutoHome,
  onChangeSpeedLimit,
  onToggleSpeedAlert,
  onSelectVoice,
  onChangeNoiseMode,
}) => {
  const [btName, setBtName] = useState('');
  const [btType, setBtType] = useState<BluetoothDeviceType>('phone');
  const [homeDraft, setHomeDraft] = useState(homeAddress);
  const [workDraft, setWorkDraft] = useState(workAddress);

  const cardCls = `rounded-2xl border p-5 space-y-4 ${theme.surfaceBg} ${theme.borderClass}`;
  const inputCls = `min-h-[40px] px-3 rounded-xl border text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/50 ${
    theme.isDark
      ? 'bg-[#0A0E14] border-white/15 text-slate-100 placeholder:text-slate-500'
      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
  }`;

  const handleManualBt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!btName.trim()) return;
    onAddManualBluetooth(btName.trim(), btType);
    setBtName('');
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto pb-4">
      {/* Device Optimization & Auto Resolution */}
      <section className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MonitorSmartphone className="h-5 w-5 shrink-0" style={{ color: theme.accentHex }} />
            <div className="min-w-0">
              <h2 className="text-base font-semibold truncate">Cihaz Optimizasyonu & Çözünürlük</h2>
              <p className={`text-xs truncate ${theme.textMuted}`}>
                {deviceProfile.platformLabel} · {deviceProfile.resolutionLabel} ({deviceProfile.dpr}x DPR) ·{' '}
                {deviceProfile.perfProfile === 'eco' ? 'Eko Performans' : 'Tam Kalite'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenHardwareSetup}
            className={`min-h-[38px] px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${theme.accentBg} ${theme.accentButtonText}`}
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>Donanım Kurulumunu Aç</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {RESOLUTION_PRESETS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onSelectResolution(opt.id)}
              className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                resolutionPreset === opt.id
                  ? `${theme.accentSoft} border`
                  : `${theme.borderClass} ${theme.isDark ? 'bg-white/[0.02]' : 'bg-slate-50'}`
              }`}
            >
              <p className="font-mono text-xs font-bold">{opt.label}</p>
              <p className={`text-[10px] truncate ${theme.textMuted}`}>{opt.desc}</p>
            </button>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Permissions Panel */}
        <section className={cardCls}>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5" style={{ color: theme.accentHex }} />
            <div>
              <h2 className="text-base font-semibold">Cihaz İzinleri</h2>
              <p className={`text-xs ${theme.textMuted}`}>
                Mikrofon, canlı konum ve rehber erişim izinlerini buradan yönetin
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {[
              {
                key: 'microphone' as const,
                title: 'Mikrofon İzni',
                desc: 'Gemini Live sesli komut için gerekli',
                icon: Mic,
                actionLabel: permissions.microphone === 'granted' ? 'Tekrar Kontrol Et' : 'İzin Ver',
                onClick: onRequestMicrophone,
              },
              {
                key: 'geolocation' as const,
                title: 'Konum İzni (GPS)',
                desc: userCoords
                  ? `Aktif · ${userCoords.lat.toFixed(4)}, ${userCoords.lng.toFixed(4)}`
                  : 'Google Maps ve canlı GPS hızı için gerekli',
                icon: MapPin,
                actionLabel: permissions.geolocation === 'granted' ? 'Konumu Güncelle' : 'İzin Ver',
                onClick: onRequestLocation,
              },
              {
                key: 'contacts' as const,
                title: 'Rehber İzni',
                desc: 'Telefondan kişileri içe aktarma (Android Chrome)',
                icon: Contact2,
                actionLabel: 'Rehberden Al',
                onClick: onImportContacts,
              },
            ].map((item) => {
              const Icon = item.icon;
              const status = STATUS_LABELS[permissions[item.key]];
              return (
                <div
                  key={item.key}
                  className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${theme.borderClass} ${
                    theme.isDark ? 'bg-white/[0.02]' : 'bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                        theme.isDark ? 'bg-white/[0.06]' : 'bg-slate-200'
                      }`}
                    >
                      <Icon className="h-4 w-4" style={{ color: theme.accentHex }} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{item.title}</p>
                      <p className={`text-[11px] truncate ${theme.textMuted}`}>{item.desc}</p>
                      <p className={`text-[10px] font-semibold mt-0.5 ${status.cls}`}>{status.text}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={item.onClick}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                      permissions[item.key] === 'granted'
                        ? theme.isDark
                          ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-400/35'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                        : `${theme.accentBg} ${theme.accentButtonText}`
                    }`}
                  >
                    {item.actionLabel}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Bluetooth Device Pairing & Saved List */}
        <section className={cardCls}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Bluetooth className="h-5 w-5 shrink-0" style={{ color: theme.accentHex }} />
              <div className="min-w-0">
                <h2 className="text-base font-semibold truncate">Bluetooth Cihazları</h2>
                <p className={`text-xs truncate ${theme.textMuted}`}>
                  Telefon, kulaklık veya ELM327 OBD-II eşleştirin
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onPairBluetooth}
              className={`min-h-[38px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${theme.accentBg} ${theme.accentButtonText}`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Cihaz Tara</span>
            </button>
          </div>

          <form onSubmit={handleManualBt} className="flex flex-wrap sm:flex-nowrap gap-2">
            <input
              type="text"
              value={btName}
              onChange={(e) => setBtName(e.target.value)}
              placeholder="Manuel cihaz adı (örn. iPhone 15, OBDII)"
              className={`${inputCls} flex-1 min-w-[160px]`}
            />
            <select
              value={btType}
              onChange={(e) => setBtType(e.target.value as BluetoothDeviceType)}
              className={inputCls}
            >
              <option value="phone">Telefon</option>
              <option value="audio">Ses</option>
              <option value="obd">OBD-II</option>
              <option value="other">Diğer</option>
            </select>
            <button
              type="submit"
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border whitespace-nowrap cursor-pointer ${theme.borderClass} ${
                theme.isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-200 hover:bg-slate-300'
              }`}
            >
              Ekle
            </button>
          </form>

          <div className="space-y-2 max-h-[210px] overflow-y-auto ts10-scroll">
            {btDevices.length === 0 ? (
              <p className={`text-xs py-6 text-center ${theme.textMuted}`}>
                Henüz kayıtlı Bluetooth cihazı yok. &quot;Cihaz Tara&quot; ile eşleştirin.
              </p>
            ) : (
              btDevices.map((dev) => (
                <div
                  key={dev.id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${theme.borderClass} ${
                    dev.connected
                      ? theme.isDark
                        ? 'bg-sky-500/10 border-sky-400/35'
                        : 'bg-sky-50 border-sky-300'
                      : theme.isDark
                        ? 'bg-white/[0.02]'
                        : 'bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {dev.connected ? (
                      <BluetoothConnected className="h-4 w-4 text-sky-400 shrink-0" />
                    ) : (
                      <Bluetooth className={`h-4 w-4 shrink-0 ${theme.textMuted}`} />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{dev.name}</p>
                      <p className={`text-[10px] ${theme.textMuted}`}>
                        {BT_TYPE_LABELS[dev.type]} · {dev.connected ? 'Bağlı' : `Son: ${dev.lastConnectedAt}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleBluetoothConnect(dev.id)}
                      className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        dev.connected
                          ? 'bg-rose-500/15 text-rose-400 hover:bg-rose-500/25'
                          : theme.isDark
                            ? 'bg-white/[0.08] hover:bg-white/[0.14]'
                            : 'bg-slate-200 hover:bg-slate-300'
                      }`}
                    >
                      {dev.connected ? 'Kes' : 'Bağlan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBluetooth(dev.id)}
                      className={`h-8 w-8 rounded-lg flex items-center justify-center cursor-pointer ${
                        theme.isDark ? 'text-slate-500 hover:text-rose-400' : 'text-slate-400 hover:text-rose-600'
                      }`}
                      aria-label={`${dev.name} cihazını sil`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* 3. Map Provider & Saved Home / Work Locations */}
        <section className={cardCls}>
          <div className="flex items-center gap-2.5">
            <Map className="h-5 w-5" style={{ color: theme.accentHex }} />
            <div>
              <h2 className="text-base font-semibold">Navigasyon & Kayıtlı Adresler</h2>
              <p className={`text-xs ${theme.textMuted}`}>
                Ana ekran harita sağlayıcısı ile Ev / İş Yeri konumlarını ayarlayın
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'google' as const, label: 'Google Maps', sub: 'Canlı web haritası' },
                { id: 'vector' as const, label: 'TS10 Harita', sub: 'Hızlı çevrimdışı görünüm' },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeMapProvider(opt.id)}
                className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  mapProvider === opt.id
                    ? `${theme.accentSoft} border`
                    : `${theme.borderClass} ${theme.isDark ? 'bg-white/[0.02]' : 'bg-slate-50'}`
                }`}
              >
                <p className="text-sm font-semibold">{opt.label}</p>
                <p className={`text-[11px] ${theme.textMuted}`}>{opt.sub}</p>
              </button>
            ))}
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold mb-1.5">
                <Home className="h-3.5 w-3.5 text-sky-400" />
                <span>Ev Adresi</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={homeDraft}
                  onChange={(e) => setHomeDraft(e.target.value)}
                  placeholder="Örn. Moda Cad. No: 18, Kadıköy"
                  className={`${inputCls} flex-1`}
                />
                <button
                  type="button"
                  onClick={() => onSavePlaceAddress('home', homeDraft)}
                  className={`min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1 text-xs font-semibold cursor-pointer ${theme.accentBg} ${theme.accentButtonText}`}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Kaydet</span>
                </button>
              </div>
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold mb-1.5">
                <Briefcase className="h-3.5 w-3.5 text-amber-400" />
                <span>İş Yeri Adresi</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={workDraft}
                  onChange={(e) => setWorkDraft(e.target.value)}
                  placeholder="Örn. Büyükdere Cad., Levent"
                  className={`${inputCls} flex-1`}
                />
                <button
                  type="button"
                  onClick={() => onSavePlaceAddress('work', workDraft)}
                  className={`min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1 text-xs font-semibold cursor-pointer ${theme.accentBg} ${theme.accentButtonText}`}
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Kaydet</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Gauge Styles, Theme & Display Brightness */}
        <section className={cardCls}>
          <div className="flex items-center gap-2.5">
            <Palette className="h-5 w-5" style={{ color: theme.accentHex }} />
            <div>
              <h2 className="text-base font-semibold">Kadran Stili & Tema</h2>
              <p className={`text-xs ${theme.textMuted}`}>
                Hız göstergesi tasarımını ve TS10 ekran temasını seçin
              </p>
            </div>
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold mb-2">
              <Gauge className="h-3.5 w-3.5" style={{ color: theme.accentHex }} />
              <span>Kadran Görseli</span>
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {GAUGE_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeGaugeStyle(opt.id)}
                  className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                    gaugeStyle === opt.id
                      ? `${theme.accentSoft} border`
                      : `${theme.borderClass} ${theme.isDark ? 'bg-white/[0.02]' : 'bg-slate-50'}`
                  }`}
                >
                  <p className="text-xs font-bold">{opt.label}</p>
                  <p className={`text-[10px] leading-snug mt-0.5 ${theme.textMuted}`}>{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold mb-2">Renk Teması</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {TS10_THEME_LIST.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTheme(t.id)}
                  className={`flex items-center gap-2 rounded-xl border p-2.5 cursor-pointer transition-colors ${
                    themeId === t.id
                      ? `${t.accentSoft} border`
                      : `${theme.borderClass} ${theme.isDark ? 'bg-white/[0.02]' : 'bg-slate-50'}`
                  }`}
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full shrink-0 border border-white/20"
                    style={{ backgroundColor: t.swatchHex }}
                  />
                  <span className="text-xs font-semibold truncate">{t.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold">
                <Sun className="h-3.5 w-3.5 text-amber-400" />
                Ekran Parlaklığı
              </span>
              <span className="font-mono text-xs font-bold tabular-nums" style={{ color: theme.accentHex }}>
                %{brightness}
              </span>
            </div>
            <input
              type="range"
              min={25}
              max={100}
              value={brightness}
              onChange={(e) => onBrightnessChange(Number(e.target.value))}
              className="ts10-slider w-full"
              style={{
                background: `linear-gradient(to right, ${theme.accentHex} ${((brightness - 25) / 75) * 100}%, ${
                  theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)'
                } 0%)`,
                borderRadius: '9999px',
                height: '6px',
              }}
              aria-label="Ekran parlaklığı"
            />
          </div>
        </section>
      </div>

      {/* 5. Automation & Voice Assistant Preferences */}
      <section className={cardCls}>
        <div className="flex items-center gap-2.5">
          <Bell className="h-5 w-5" style={{ color: theme.accentHex }} />
          <div>
            <h2 className="text-base font-semibold">Otomatik Başlatma & Sürüş Asistanı</h2>
            <p className={`text-xs ${theme.textMuted}`}>
              Açılış davranışları, hız uyarısı ve Gemini Live ses ayarları
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              label: 'Oto YouTube Müzik',
              sub: 'Açılışta kaldığı yerden çal',
              checked: autoYtMusic,
              toggle: onToggleAutoYt,
            },
            {
              label: 'Oto Radarbot',
              sub: 'TS10 açılışında başlat',
              checked: autoRadarbot,
              toggle: onToggleAutoRadarbot,
            },
            {
              label: 'Asistan → Ana Ekran',
              sub: 'İşlem bitince ana ekrana dön',
              checked: autoHomeAfterAssistant,
              toggle: onToggleAutoHome,
            },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={opt.toggle}
              className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 text-left cursor-pointer ${theme.borderClass} ${
                theme.isDark ? 'bg-white/[0.02] hover:bg-white/[0.05]' : 'bg-slate-50 hover:bg-slate-100'
              }`}
            >
              <div>
                <p className="text-sm font-semibold">{opt.label}</p>
                <p className={`text-[11px] ${theme.textMuted}`}>{opt.sub}</p>
              </div>
              <span
                className={`h-5 w-9 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                  opt.checked ? '' : theme.isDark ? 'bg-white/15' : 'bg-slate-300'
                }`}
                style={opt.checked ? { backgroundColor: theme.accentHex } : undefined}
              >
                <span
                  className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${
                    opt.checked ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t" style={{ borderColor: theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.1)' }}>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Hız Limiti Uyarısı</span>
              <button
                type="button"
                onClick={onToggleSpeedAlert}
                className={`cursor-pointer ${speedAlertEnabled ? 'text-emerald-400' : theme.textMuted}`}
              >
                {speedAlertEnabled ? 'Ses Açık' : 'Ses Kapalı'}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={30}
                max={180}
                step={5}
                value={speedLimit}
                onChange={(e) => onChangeSpeedLimit(Number(e.target.value))}
                className="ts10-slider flex-1"
                aria-label="Varsayılan hız limiti"
              />
              <span className="font-mono text-xs font-bold w-14 text-right tabular-nums">
                {speedLimit} km/h
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold">
              <Volume2 className="h-3.5 w-3.5" style={{ color: theme.accentHex }} />
              <span>Asistan Ses Tonu</span>
            </label>
            <select
              value={selectedVoice}
              onChange={(e) => onSelectVoice(e.target.value)}
              className={`${inputCls} w-full`}
            >
              {voiceOptions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} — {v.tone}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold block">Gürültü Engelleme</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'high', label: 'Yüksek' },
                  { id: 'normal', label: 'Normal' },
                  { id: 'off', label: 'Kapalı' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeNoiseMode(m.id)}
                  className={`min-h-[38px] rounded-xl text-xs font-semibold border cursor-pointer ${
                    noiseMode === m.id
                      ? `${theme.accentSoft} border ${theme.accentText}`
                      : `${theme.borderClass} ${theme.isDark ? 'bg-white/[0.02]' : 'bg-slate-50'}`
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
