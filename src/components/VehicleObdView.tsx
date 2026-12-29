import React, { useMemo, useState } from 'react';
import {
  Bluetooth,
  BluetoothOff,
  Fuel,
  Gauge,
  Thermometer,
  BatteryCharging,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Plus,
  Radar,
  ExternalLink,
  RefreshCw,
  Activity,
  Navigation,
} from 'lucide-react';
import type {
  FuelEntry,
  ObdConnectionMode,
  ObdTelemetry,
  Ts10ThemeConfig,
} from '../types/ts10';
import {
  DTC_DESCRIPTIONS,
  RADARBOT_ANDROID_INTENT,
  RADARBOT_GOLD_INTENT,
  RADARBOT_PLAY_STORE_URL,
} from '../data/ts10Data';
import { isWebBluetoothSupported } from '../lib/obdClient';

interface VehicleObdViewProps {
  theme: Ts10ThemeConfig;
  obdMode: ObdConnectionMode;
  obdError: string | null;
  obdData: ObdTelemetry;
  tankCapacityLiters: number;
  avgConsumptionL100: number;
  fuelEntries: FuelEntry[];
  speedLimit: number;
  activeTab: 'obd' | 'fuel' | 'radarbot';
  onTabChange: (tab: 'obd' | 'fuel' | 'radarbot') => void;
  onConnectBle: () => void;
  onStartDemo: () => void;
  onDisconnectObd: () => void;
  onRefreshObd: () => void;
  onReadDtc: () => void;
  onClearDtc: () => void;
  onTankCapacityChange: (liters: number) => void;
  onAvgConsumptionChange: (val: number) => void;
  onAddFuelEntry: (entry: Omit<FuelEntry, 'id'>) => void;
  onDeleteFuelEntry: (id: string) => void;
  onLaunchRadarbot: (variant: 'free' | 'gold') => void;
  onFindNearestFuel: () => void;
}

export const VehicleObdView: React.FC<VehicleObdViewProps> = ({
  theme,
  obdMode,
  obdError,
  obdData,
  tankCapacityLiters,
  avgConsumptionL100,
  fuelEntries,
  speedLimit,
  activeTab,
  onTabChange,
  onConnectBle,
  onStartDemo,
  onDisconnectObd,
  onRefreshObd,
  onReadDtc,
  onClearDtc,
  onTankCapacityChange,
  onAvgConsumptionChange,
  onAddFuelEntry,
  onDeleteFuelEntry,
  onLaunchRadarbot,
  onFindNearestFuel,
}) => {
  const bleSupported = isWebBluetoothSupported();

  // New fuel entry form state
  const [litersInput, setLitersInput] = useState<string>('32');
  const [priceInput, setPriceInput] = useState<string>('44.50');
  const [odoInput, setOdoInput] = useState<string>(() =>
    String((fuelEntries[0]?.odometerKm ?? 48200) + 420)
  );
  const [stationInput, setStationInput] = useState<string>('Opet');
  const [fuelTypeInput, setFuelTypeInput] = useState<'Benzin' | 'Dizel' | 'LPG'>('Benzin');
  const [fullTankInput, setFullTankInput] = useState<boolean>(true);

  const remainingLiters = Math.max(0, (tankCapacityLiters * obdData.fuelLevelPct) / 100);
  const estimatedRangeKm =
    avgConsumptionL100 > 0 ? Math.round((remainingLiters / avgConsumptionL100) * 100) : 0;

  // Derived fuel stats from saved fill-up history
  const fuelStats = useMemo(() => {
    const totalSpent = fuelEntries.reduce((sum, e) => sum + e.totalCost, 0);
    const totalLiters = fuelEntries.reduce((sum, e) => sum + e.liters, 0);
    let calculatedL100: number | null = null;
    let costPerKm: number | null = null;
    if (fuelEntries.length >= 2) {
      const sorted = [...fuelEntries].sort((a, b) => a.odometerKm - b.odometerKm);
      const kmDiff = sorted[sorted.length - 1].odometerKm - sorted[0].odometerKm;
      const usedLiters = sorted.slice(1).reduce((s, e) => s + e.liters, 0);
      const spentAfterFirst = sorted.slice(1).reduce((s, e) => s + e.totalCost, 0);
      if (kmDiff > 0) {
        calculatedL100 = Number(((usedLiters / kmDiff) * 100).toFixed(1));
        costPerKm = Number((spentAfterFirst / kmDiff).toFixed(2));
      }
    }
    return { totalSpent, totalLiters, calculatedL100, costPerKm };
  }, [fuelEntries]);

  const handleSubmitFuel = (e: React.FormEvent) => {
    e.preventDefault();
    const liters = Number(litersInput.replace(',', '.'));
    const pricePerLiter = Number(priceInput.replace(',', '.'));
    const odometerKm = Number(odoInput);
    if (!Number.isFinite(liters) || liters <= 0) return;
    if (!Number.isFinite(pricePerLiter) || pricePerLiter <= 0) return;
    if (!Number.isFinite(odometerKm) || odometerKm <= 0) return;

    onAddFuelEntry({
      date: new Date().toLocaleDateString('tr-TR'),
      odometerKm: Math.round(odometerKm),
      liters: Number(liters.toFixed(1)),
      pricePerLiter: Number(pricePerLiter.toFixed(2)),
      totalCost: Number((liters * pricePerLiter).toFixed(2)),
      station: stationInput.trim() || 'İstasyon',
      fuelType: fuelTypeInput,
      fullTank: fullTankInput,
    });
    setOdoInput(String(Math.round(odometerKm) + 400));
  };

  const fuelLow = obdData.fuelLevelPct <= 18;
  const coolantHot = obdData.coolantTempC >= 102;
  const batteryLow = obdData.batteryVoltage > 0 && obdData.batteryVoltage < 12.1;

  const isConnected = obdMode === 'ble' || obdMode === 'demo';

  const cardSurface = `rounded-2xl border p-4 ${theme.surfaceBg} ${theme.borderClass}`;
  const mutedChip = theme.isDark
    ? 'bg-white/[0.06] hover:bg-white/[0.12] text-slate-200'
    : 'bg-slate-100 hover:bg-slate-200 text-slate-800';
  const inputClass = `w-full min-h-[40px] rounded-xl border px-3 text-sm outline-none ${theme.borderClass} ${
    theme.isDark ? 'bg-black/30 text-white placeholder-slate-500' : 'bg-slate-50 text-slate-900 placeholder-slate-400'
  }`;

  return (
    <div className="space-y-3.5 max-w-[1440px] mx-auto">
      {/* Header & Mode Switcher */}
      <div className={`${cardSurface} flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`h-11 w-11 rounded-2xl flex items-center justify-center shrink-0 ${theme.accentSoft} border`}
          >
            <Gauge className="h-5 w-5" style={{ color: theme.accentHex }} />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg font-bold tracking-tight truncate">
              Araç, OBD-II &amp; Yakıt Kontrol
            </h1>
            <p className={`text-xs truncate ${theme.textMuted}`}>
              {obdMode === 'ble'
                ? `Canlı BLE · ${obdData.deviceName} · ${obdData.lastUpdatedAt}`
                : obdMode === 'demo'
                  ? `Simülasyon · ${obdData.protocol} · ${obdData.lastUpdatedAt}`
                  : obdMode === 'connecting'
                    ? 'ELM327 Bluetooth bağlantısı kuruluyor...'
                    : 'OBD bağlı değil · Gerçek ELM327 BLE veya Demo Mod seçin'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`flex items-center gap-1 p-1 rounded-xl ${
              theme.isDark ? 'bg-black/35' : 'bg-slate-100'
            }`}
          >
            {(
              [
                { id: 'obd', label: 'OBD-II Veri', icon: Activity },
                { id: 'fuel', label: 'Yakıt Kontrol', icon: Fuel },
                { id: 'radarbot', label: 'Radarbot', icon: Radar },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`min-h-[36px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? tab.id === 'radarbot'
                        ? 'bg-orange-500 text-white'
                        : `${theme.accentBg} ${theme.accentButtonText}`
                      : theme.textMuted
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onLaunchRadarbot('free')}
            className="min-h-[40px] px-3.5 rounded-xl inline-flex items-center gap-1.5 bg-orange-500 hover:bg-orange-400 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
          >
            <Radar className="h-4 w-4" />
            <span>Radarbot Aç</span>
          </button>
        </div>
      </div>

      {/* OBD Error banner */}
      {obdError && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 flex items-center gap-2.5 text-xs text-amber-300">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{obdError}</span>
        </div>
      )}

      {/* TAB 1: OBD-II TELEMETRY */}
      {activeTab === 'obd' && (
        <div className="space-y-3.5">
          {/* Connection bar */}
          <div className={`${cardSurface} flex flex-wrap items-center justify-between gap-3`}>
            <div className="flex flex-wrap items-center gap-2">
              {!isConnected ? (
                <>
                  <button
                    type="button"
                    onClick={onConnectBle}
                    disabled={obdMode === 'connecting'}
                    className={`min-h-[42px] px-4 rounded-xl inline-flex items-center gap-2 text-xs font-semibold cursor-pointer transition-colors ${theme.accentBg} ${theme.accentButtonText} disabled:opacity-60`}
                  >
                    <Bluetooth className="h-4 w-4" />
                    <span>
                      {obdMode === 'connecting'
                        ? 'Bağlanıyor...'
                        : 'ELM327 Bluetooth Bağla'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onStartDemo}
                    className={`min-h-[42px] px-4 rounded-xl inline-flex items-center gap-2 text-xs font-semibold cursor-pointer transition-colors ${mutedChip}`}
                  >
                    <Activity className="h-4 w-4" />
                    <span>Demo OBD Başlat</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onRefreshObd}
                    className={`min-h-[40px] px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors ${theme.accentBg} ${theme.accentButtonText}`}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Verileri Yenile</span>
                  </button>
                  <button
                    type="button"
                    onClick={onReadDtc}
                    className={`min-h-[40px] px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors ${mutedChip}`}
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Arıza Kodu Oku</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDisconnectObd}
                    className="min-h-[40px] px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold bg-red-500/15 hover:bg-red-500/25 text-red-400 cursor-pointer transition-colors"
                  >
                    <BluetoothOff className="h-3.5 w-3.5" />
                    <span>Bağlantıyı Kes</span>
                  </button>
                </>
              )}
            </div>

            <span className={`text-[11px] font-medium ${theme.textMuted}`}>
              {bleSupported
                ? 'Web Bluetooth hazır (BLE 4.0+ ELM327)'
                : 'Tarayıcı Web Bluetooth desteklemiyor · Demo Mod kullanılabilir'}
            </span>
          </div>

          {/* 8 OBD Live Metrics Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              {
                label: 'Motor Devri',
                value: `${obdData.rpm}`,
                unit: 'RPM',
                icon: Gauge,
                warn: obdData.rpm > 5200,
                pct: Math.min(100, (obdData.rpm / 7000) * 100),
              },
              {
                label: 'OBD Hız',
                value: `${obdData.speedKmh}`,
                unit: 'km/h',
                icon: Activity,
                warn: obdData.speedKmh > speedLimit,
                pct: Math.min(100, (obdData.speedKmh / 220) * 100),
              },
              {
                label: 'Yakıt Seviyesi',
                value: `${obdData.fuelLevelPct}`,
                unit: '%',
                icon: Fuel,
                warn: fuelLow,
                pct: Math.min(100, obdData.fuelLevelPct),
              },
              {
                label: 'Soğutma Suyu',
                value: `${obdData.coolantTempC}`,
                unit: '°C',
                icon: Thermometer,
                warn: coolantHot,
                pct: Math.min(100, Math.max(0, ((obdData.coolantTempC - 40) / 80) * 100)),
              },
              {
                label: 'Akü Voltajı',
                value: obdData.batteryVoltage.toFixed(1),
                unit: 'V',
                icon: BatteryCharging,
                warn: batteryLow,
                pct: Math.min(100, Math.max(0, ((obdData.batteryVoltage - 10) / 5) * 100)),
              },
              {
                label: 'Motor Yükü',
                value: `${obdData.engineLoadPct}`,
                unit: '%',
                icon: Activity,
                warn: obdData.engineLoadPct > 85,
                pct: Math.min(100, obdData.engineLoadPct),
              },
              {
                label: 'Gaz Kelebeği',
                value: `${obdData.throttlePct}`,
                unit: '%',
                icon: Gauge,
                warn: false,
                pct: Math.min(100, obdData.throttlePct),
              },
              {
                label: 'Anlık Tüketim',
                value: obdData.instantConsumptionL100.toFixed(1),
                unit: 'L/100',
                icon: Fuel,
                warn: obdData.instantConsumptionL100 > 11,
                pct: Math.min(100, (obdData.instantConsumptionL100 / 20) * 100),
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className={`rounded-2xl border p-3.5 transition-colors ${
                    item.warn
                      ? 'border-red-500/50 bg-red-500/10'
                      : `${theme.surfaceBg} ${theme.borderClass}`
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className={`text-xs font-medium truncate ${theme.textMuted}`}>
                      {item.label}
                    </span>
                    <Icon
                      className="h-4 w-4 shrink-0"
                      style={{ color: item.warn ? '#EF4444' : theme.accentHex }}
                    />
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="font-mono text-2xl font-bold tabular-nums">
                      {item.value}
                    </span>
                    <span className={`font-mono text-xs ${theme.textMuted}`}>{item.unit}</span>
                  </div>
                  <div
                    className={`mt-2.5 h-1.5 w-full overflow-hidden rounded-full ${
                      theme.isDark ? 'bg-white/10' : 'bg-slate-200'
                    }`}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${item.pct}%`,
                        backgroundColor: item.warn ? '#EF4444' : theme.accentHex,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* DTC Trouble Codes Panel */}
          <div className={cardSurface}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-sm font-semibold">Arıza Kodları (DTC · Mod 03)</h2>
                <p className={`text-xs ${theme.textMuted}`}>
                  Motor kontrol ünitesindeki kayıtlı hata kodlarını okuyun veya temizleyin.
                </p>
              </div>
              {obdData.dtcCodes.length > 0 && (
                <button
                  type="button"
                  onClick={onClearDtc}
                  className="min-h-[36px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold bg-red-500/15 hover:bg-red-500/25 text-red-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Arızaları Temizle</span>
                </button>
              )}
            </div>

            {obdData.dtcCodes.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-3 text-xs text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Kayıtlı arıza kodu bulunmuyor. Motor ve sensörler normal.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {obdData.dtcCodes.map((code) => (
                  <div
                    key={code}
                    className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold text-amber-300">{code}</p>
                        <p className={`text-xs truncate ${theme.textMuted}`}>
                          {DTC_DESCRIPTIONS[code] || 'Tanımlı OBD-II arıza kodu'}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] font-semibold text-amber-400 whitespace-nowrap">
                      Kayıtlı
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: FUEL CONTROL */}
      {activeTab === 'fuel' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          {/* Fuel overview KPIs */}
          <div className="lg:col-span-5 space-y-3.5">
            <div className={cardSurface}>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold">Depo &amp; Menzil Durumu</h2>
                <button
                  type="button"
                  onClick={onFindNearestFuel}
                  className={`min-h-[34px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${mutedChip}`}
                >
                  <Navigation className="h-3.5 w-3.5" style={{ color: theme.accentHex }} />
                  <span>En Yakın İstasyon</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-4">
                <div
                  className={`rounded-xl border p-3 ${
                    fuelLow ? 'border-red-500/50 bg-red-500/10' : theme.borderClass
                  }`}
                >
                  <p className={`text-[11px] ${theme.textMuted}`}>Kalan Yakıt</p>
                  <p className="font-mono text-2xl font-bold tabular-nums mt-0.5">
                    %{obdData.fuelLevelPct}
                  </p>
                  <p className={`text-[11px] font-mono ${theme.textMuted}`}>
                    ~{remainingLiters.toFixed(1)} L / {tankCapacityLiters} L
                  </p>
                </div>

                <div className={`rounded-xl border p-3 ${theme.borderClass}`}>
                  <p className={`text-[11px] ${theme.textMuted}`}>Tahmini Menzil</p>
                  <p
                    className="font-mono text-2xl font-bold tabular-nums mt-0.5"
                    style={{ color: fuelLow ? '#EF4444' : theme.accentHex }}
                  >
                    {estimatedRangeKm}
                  </p>
                  <p className={`text-[11px] font-mono ${theme.textMuted}`}>km kalan</p>
                </div>
              </div>

              {/* Fuel level bar */}
              <div className="mb-4">
                <div
                  className={`h-3 w-full overflow-hidden rounded-full ${
                    theme.isDark ? 'bg-white/10' : 'bg-slate-200'
                  }`}
                >
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(100, obdData.fuelLevelPct)}%`,
                      backgroundColor: fuelLow ? '#EF4444' : theme.accentHex,
                    }}
                  />
                </div>
                {fuelLow && (
                  <p className="mt-2 text-xs font-semibold text-red-400 flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Yakıt seviyesi düşük! En yakın istasyona rota oluşturabilirsiniz.</span>
                  </p>
                )}
              </div>

              {/* Calibration controls */}
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label className="space-y-1">
                  <span className={theme.textMuted}>Depo Hacmi (L)</span>
                  <input
                    type="number"
                    min={20}
                    max={120}
                    value={tankCapacityLiters}
                    onChange={(e) => onTankCapacityChange(Math.max(20, Math.min(120, Number(e.target.value) || 50)))}
                    className={inputClass}
                  />
                </label>
                <label className="space-y-1">
                  <span className={theme.textMuted}>Ort. Tüketim (L/100)</span>
                  <input
                    type="number"
                    min={2}
                    max={25}
                    step={0.1}
                    value={avgConsumptionL100}
                    onChange={(e) =>
                      onAvgConsumptionChange(Math.max(2, Math.min(25, Number(e.target.value) || 6.5)))
                    }
                    className={inputClass}
                  />
                </label>
              </div>
            </div>

            {/* Summary Metrics */}
            <div className={`${cardSurface} grid grid-cols-2 gap-3`}>
              <div>
                <p className={`text-[11px] ${theme.textMuted}`}>Toplam Yakıt Harcaması</p>
                <p className="font-mono text-lg font-bold tabular-nums mt-0.5">
                  {fuelStats.totalSpent.toLocaleString('tr-TR', { maximumFractionDigits: 0 })} TL
                </p>
              </div>
              <div>
                <p className={`text-[11px] ${theme.textMuted}`}>Toplam Alınan</p>
                <p className="font-mono text-lg font-bold tabular-nums mt-0.5">
                  {fuelStats.totalLiters.toFixed(1)} L
                </p>
              </div>
              <div>
                <p className={`text-[11px] ${theme.textMuted}`}>Hesaplanan Ort.</p>
                <p className="font-mono text-lg font-bold tabular-nums mt-0.5">
                  {fuelStats.calculatedL100 !== null ? `${fuelStats.calculatedL100} L/100` : '—'}
                </p>
              </div>
              <div>
                <p className={`text-[11px] ${theme.textMuted}`}>Km Başı Maliyet</p>
                <p className="font-mono text-lg font-bold tabular-nums mt-0.5">
                  {fuelStats.costPerKm !== null ? `${fuelStats.costPerKm.toFixed(2)} TL` : '—'}
                </p>
              </div>
            </div>
          </div>

          {/* Add Fill-up Form & History */}
          <div className="lg:col-span-7 space-y-3.5">
            <form onSubmit={handleSubmitFuel} className={`${cardSurface} space-y-3`}>
              <h2 className="text-sm font-semibold">Yeni Yakıt Dolum Kaydı</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <label className="space-y-1 text-xs">
                  <span className={theme.textMuted}>Litre</span>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    value={litersInput}
                    onChange={(e) => setLitersInput(e.target.value)}
                    className={inputClass}
                    required
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className={theme.textMuted}>TL / Litre</span>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    value={priceInput}
                    onChange={(e) => setPriceInput(e.target.value)}
                    className={inputClass}
                    required
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className={theme.textMuted}>Kilometre</span>
                  <input
                    type="number"
                    min="1"
                    value={odoInput}
                    onChange={(e) => setOdoInput(e.target.value)}
                    className={inputClass}
                    required
                  />
                </label>
                <label className="space-y-1 text-xs">
                  <span className={theme.textMuted}>İstasyon</span>
                  <input
                    type="text"
                    value={stationInput}
                    onChange={(e) => setStationInput(e.target.value)}
                    className={inputClass}
                    placeholder="Opet / Shell"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  {(['Benzin', 'Dizel', 'LPG'] as const).map((ft) => (
                    <button
                      key={ft}
                      type="button"
                      onClick={() => setFuelTypeInput(ft)}
                      className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                        fuelTypeInput === ft
                          ? `${theme.accentBg} ${theme.accentButtonText}`
                          : mutedChip
                      }`}
                    >
                      {ft}
                    </button>
                  ))}
                  <label className="inline-flex items-center gap-1.5 text-xs ml-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={fullTankInput}
                      onChange={(e) => setFullTankInput(e.target.checked)}
                    />
                    <span className={theme.textMuted}>Tam depo</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className={`min-h-[40px] px-4 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${theme.accentBg} ${theme.accentButtonText}`}
                >
                  <Plus className="h-4 w-4" />
                  <span>Kaydet</span>
                </button>
              </div>
            </form>

            {/* Saved History */}
            <div className={cardSurface}>
              <h2 className="text-sm font-semibold mb-3">Dolum Geçmişi</h2>
              {fuelEntries.length === 0 ? (
                <p className={`text-xs ${theme.textMuted}`}>Henüz yakıt dolum kaydı yok.</p>
              ) : (
                <div className="space-y-2 max-h-[260px] overflow-y-auto ts10-scroll pr-1">
                  {fuelEntries.map((entry) => (
                    <div
                      key={entry.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2.5 ${theme.borderClass}`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">
                          {entry.station} · {entry.fuelType}
                          {entry.fullTank ? ' (Tam)' : ''}
                        </p>
                        <p className={`text-[11px] font-mono ${theme.textMuted}`}>
                          {entry.date} · {entry.odometerKm.toLocaleString('tr-TR')} km · {entry.liters} L × {entry.pricePerLiter.toFixed(2)} TL
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs font-bold tabular-nums">
                          {entry.totalCost.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} TL
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteFuelEntry(entry.id)}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-red-400 hover:bg-red-500/15 cursor-pointer"
                          aria-label="Kaydı sil"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RADARBOT LAUNCHER */}
      {activeTab === 'radarbot' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          <div className={`${cardSurface} md:col-span-7 space-y-4`}>
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-2xl bg-orange-500/15 border border-orange-500/40 flex items-center justify-center shrink-0">
                <Radar className="h-6 w-6 text-orange-400" />
              </div>
              <div>
                <h2 className="text-base font-bold">Radarbot Hız Kamerası &amp; Radar Uyarı</h2>
                <p className={`text-xs ${theme.textMuted}`}>
                  TS10 Android multimedya cihazınızda yüklü Radarbot uygulamasını tek dokunuşla başlatır.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <a
                href={RADARBOT_ANDROID_INTENT}
                onClick={(e) => {
                  e.preventDefault();
                  onLaunchRadarbot('free');
                }}
                className="min-h-[54px] px-4 rounded-2xl bg-orange-500 hover:bg-orange-400 text-white font-semibold text-sm flex items-center justify-between gap-2 transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Radar className="h-5 w-5" />
                  <span>Radarbot Başlat</span>
                </span>
                <ExternalLink className="h-4 w-4 shrink-0" />
              </a>

              <a
                href={RADARBOT_GOLD_INTENT}
                onClick={(e) => {
                  e.preventDefault();
                  onLaunchRadarbot('gold');
                }}
                className={`min-h-[54px] px-4 rounded-2xl border font-semibold text-sm flex items-center justify-between gap-2 transition-colors ${mutedChip} ${theme.borderClass}`}
              >
                <span>Radarbot Gold Başlat</span>
                <ExternalLink className="h-4 w-4 shrink-0" />
              </a>
            </div>

            <div className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${theme.borderClass}`}>
              <p className="font-semibold">TS10 Android Başlatma Notu</p>
              <p className={theme.textMuted}>
                Android Chrome / WebView üzerinden <span className="font-mono">com.vialsoft.radarbot_free</span> paketi doğrudan açılır. Uygulama kurulu değilse Google Play sayfasından yükleyebilirsiniz.
              </p>
              <a
                href={RADARBOT_PLAY_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-orange-400 hover:text-orange-300 pt-1"
              >
                <span>Google Play&apos;de Radarbot</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className={`${cardSurface} md:col-span-5 flex flex-col justify-between gap-3`}>
            <div>
              <h3 className="text-sm font-semibold mb-1.5">Yerleşik Hız Limiti Koruması</h3>
              <p className={`text-xs ${theme.textMuted}`}>
                Radarbot arka planda çalışırken TS10 sürüş göstergesindeki hız limiti uyarısı da aktif kalır.
              </p>
            </div>
            <div className={`rounded-xl border p-4 flex items-center justify-between ${theme.borderClass}`}>
              <div>
                <p className={`text-[11px] ${theme.textMuted}`}>Aktif Hız Limiti</p>
                <p className="font-mono text-3xl font-bold tabular-nums">{speedLimit} km/h</p>
              </div>
              <div className="h-14 w-14 rounded-full border-[5px] border-red-600 bg-white text-slate-950 font-mono font-black text-lg flex items-center justify-center tabular-nums">
                {speedLimit}
              </div>
            </div>
            <p className={`text-[11px] ${theme.textMuted}`}>
              Sesli komut örneği: &quot;Radarbot uygulamasını çalıştır&quot;, &quot;Hız limitini 82 yap&quot;.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
