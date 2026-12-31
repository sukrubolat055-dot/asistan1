import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  PlaySquare,
  ArrowUpRight,
  Shuffle,
  Home,
  Briefcase,
} from 'lucide-react';
import type {
  EqPreset,
  GaugeStyle,
  MapProvider,
  NavDestination,
  ScreenId,
  Ts10ThemeConfig,
  VoiceStatus,
  YouTubeMusicTrack,
} from '../types/ts10';
import { AutomotiveMap } from './AutomotiveMap';
import { GoogleMapEmbed } from './GoogleMapEmbed';
import { DrivingCluster } from './DrivingCluster';
import { EqualizerVisualizer } from './EqualizerVisualizer';

interface Ts10LauncherHomeProps {
  theme: Ts10ThemeConfig;
  isYtPlaying: boolean;
  activeYtTrack: YouTubeMusicTrack | null;
  hasYtQueue: boolean;
  activeDestination: NavDestination | null;
  allDestinations: NavDestination[];
  voiceStatus: VoiceStatus;
  voiceKeyLabel: string;
  speedLimit: number;
  speedAlertEnabled: boolean;
  volume: number;
  muted: boolean;
  eqPreset: EqPreset;
  voiceDucking: boolean;
  shuffleEnabled: boolean;
  gaugeStyle: GaugeStyle;
  mapProvider: MapProvider;
  userCoords: { lat: number; lng: number } | null;
  onChangeGaugeStyle: (style: GaugeStyle) => void;
  onChangeMapProvider: (provider: MapProvider) => void;
  onRequestLocationPermission: () => void;
  onChangeSpeedLimit: (limit: number) => void;
  onToggleSpeedAlert: () => void;
  onSpeedStateChange: (speed: number, isOver: boolean) => void;
  onToggleYtPlay: () => void;
  onNextYtTrack: () => void;
  onPrevYtTrack: () => void;
  onToggleShuffle: () => void;
  onSwitchScreen: (screen: ScreenId) => void;
  onSelectDestination: (dest: NavDestination) => void;
  onTriggerVoice: () => void;
}

export const Ts10LauncherHome: React.FC<Ts10LauncherHomeProps> = ({
  theme,
  isYtPlaying,
  activeYtTrack,
  hasYtQueue,
  activeDestination,
  allDestinations,
  voiceStatus,
  voiceKeyLabel,
  speedLimit,
  speedAlertEnabled,
  volume,
  muted,
  eqPreset,
  voiceDucking,
  shuffleEnabled,
  gaugeStyle,
  mapProvider,
  userCoords,
  onChangeGaugeStyle,
  onChangeMapProvider,
  onRequestLocationPermission,
  onChangeSpeedLimit,
  onToggleSpeedAlert,
  onSpeedStateChange,
  onToggleYtPlay,
  onNextYtTrack,
  onPrevYtTrack,
  onToggleShuffle,
  onSwitchScreen,
  onSelectDestination,
  onTriggerVoice,
}) => {
  const homeDest = allDestinations.find((d) => d.category === 'home');
  const workDest = allDestinations.find((d) => d.category === 'work');

  return (
    <div className="h-full min-h-0 grid grid-cols-1 sm:grid-cols-3 gap-2.5 overflow-hidden">
      {/* 1. KADRAN (Digital Speedometer Cluster) */}
      <section
        className={`flex flex-col min-w-0 min-h-0 rounded-2xl border overflow-hidden ${theme.surfaceBg} ${theme.borderClass}`}
        aria-label="Kadran"
      >
        <DrivingCluster
          theme={theme}
          speedLimit={speedLimit}
          alertEnabled={speedAlertEnabled}
          voiceStatus={voiceStatus}
          voiceKeyLabel={voiceKeyLabel}
          gaugeStyle={gaugeStyle}
          onChangeGaugeStyle={onChangeGaugeStyle}
          onChangeSpeedLimit={onChangeSpeedLimit}
          onToggleAlert={onToggleSpeedAlert}
          onSpeedStateChange={onSpeedStateChange}
          onTriggerVoice={onTriggerVoice}
          onRequestLocationPermission={onRequestLocationPermission}
        />
      </section>

      {/* 2. HARİTA (Google Maps / TS10 Map) */}
      <section
        className={`flex flex-col p-2.5 gap-2 min-w-0 min-h-0 rounded-2xl border overflow-hidden ${theme.surfaceBg} ${theme.borderClass}`}
        aria-label="Harita"
      >
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate flex items-center gap-1.5">
              {activeDestination?.category === 'home' && (
                <Home className="h-3.5 w-3.5 text-sky-400 shrink-0" />
              )}
              {activeDestination?.category === 'work' && (
                <Briefcase className="h-3.5 w-3.5 text-amber-400 shrink-0" />
              )}
              <span className="truncate">
                {activeDestination ? activeDestination.name : mapProvider === 'google' ? 'Google Maps' : 'Harita'}
              </span>
            </p>
            <p className={`text-[11px] truncate ${theme.textMuted}`}>
              {activeDestination
                ? `${activeDestination.etaMin} dk · ${activeDestination.distanceKm.toFixed(1)} km`
                : userCoords
                  ? 'Canlı GPS konumu aktif'
                  : 'Harita ve rota'}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onChangeMapProvider(mapProvider === 'google' ? 'vector' : 'google')}
              className={`h-7 px-2.5 rounded-lg text-[11px] font-bold cursor-pointer border ${theme.borderClass} ${
                theme.isDark ? 'bg-white/[0.04] hover:bg-white/[0.1]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              title="Google Maps / TS10 Harita değiştir"
            >
              {mapProvider === 'google' ? 'G-Maps' : 'TS10'}
            </button>
            <button
              type="button"
              onClick={() => onSwitchScreen('navigation')}
              className={`h-7 px-2 rounded-lg inline-flex items-center gap-0.5 text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                theme.isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label="Haritayı büyüt"
            >
              <span>Büyüt</span>
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-[200px]">
          {mapProvider === 'google' ? (
            <GoogleMapEmbed
              destination={activeDestination}
              userCoords={userCoords}
              darkMode={theme.isDark}
              compact
              onRouteHome={homeDest ? () => onSelectDestination(homeDest) : undefined}
              onRouteWork={workDest ? () => onSelectDestination(workDest) : undefined}
              onRequestLocation={onRequestLocationPermission}
            />
          ) : (
            <AutomotiveMap
              destination={activeDestination}
              allDestinations={allDestinations}
              onSelectDestination={onSelectDestination}
              darkMode={theme.isDark}
              compact
            />
          )}
        </div>
      </section>

      {/* 3. YOUTUBE MÜZİK (Dedicated Home Player) */}
      <section
        className={`flex flex-col justify-between p-3.5 gap-3 min-w-0 min-h-0 rounded-2xl border overflow-hidden ${theme.surfaceBg} ${theme.borderClass}`}
        aria-label="YouTube Müzik"
      >
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-8 w-8 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <PlaySquare className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">YouTube Müzik</p>
              <p className={`text-[11px] truncate ${theme.textMuted}`}>
                {isYtPlaying ? 'Çalıyor' : activeYtTrack ? 'Hazır' : 'Parça seçin'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSwitchScreen('youtube_music')}
            className={`h-8 px-2.5 inline-flex items-center gap-1 rounded-lg text-[11px] font-medium cursor-pointer shrink-0 ${
              theme.isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
            }`}
            aria-label="YouTube Müzik ekranını aç"
          >
            <span>Aç</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex flex-col items-center justify-center text-center gap-3 my-auto min-h-0">
          <button
            type="button"
            onClick={() => onSwitchScreen('youtube_music')}
            className="w-32 h-32 sm:w-36 sm:h-36 overflow-hidden rounded-2xl bg-slate-900 shadow-lg border border-white/10 cursor-pointer shrink-0 transition-transform active:scale-95"
            aria-label="YouTube Müzik listesini aç"
          >
            {activeYtTrack ? (
              <img
                src={activeYtTrack.thumbnailUrl}
                alt={activeYtTrack.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-rose-950 via-slate-900 to-slate-950 text-rose-400">
                <PlaySquare className="h-10 w-10" />
                <span className="text-[11px] font-semibold text-white/80">Parça Seç</span>
              </div>
            )}
          </button>

          <div className="w-full min-w-0 space-y-1 px-1">
            <h2 className="text-base sm:text-lg font-semibold tracking-tight line-clamp-2 leading-tight">
              {activeYtTrack ? activeYtTrack.title : 'YouTube Müzik'}
            </h2>
            <p className={`text-xs truncate ${theme.textMuted}`}>
              {activeYtTrack ? activeYtTrack.artist : 'Aramak veya liste açmak için dokunun'}
            </p>
          </div>

          <div className="w-full px-1">
            <div
              className={`h-1.5 w-full overflow-hidden rounded-full ${
                theme.isDark ? 'bg-white/10' : 'bg-slate-200'
              }`}
            >
              <div
                className="h-full rounded-full bg-rose-600 transition-all duration-300"
                style={{ width: isYtPlaying ? '100%' : '0%' }}
              />
            </div>
            <div className={`mt-1 flex justify-between font-mono text-[10px] ${theme.textMuted}`}>
              <span>{isYtPlaying ? 'CANLI OYNATMA' : activeYtTrack ? 'DURAKLATILDI' : 'HAZIR'}</span>
              <span>STREAM</span>
            </div>
          </div>
        </div>

        <EqualizerVisualizer
          darkMode={theme.isDark}
          isPlaying={Boolean(activeYtTrack && isYtPlaying)}
          volume={volume}
          muted={muted}
          accentHex="#F43F5E"
          secondaryHex="#BE123C"
          eqPreset={eqPreset}
          useRealAnalyser={false}
          seedKey={activeYtTrack?.id || 'yt-home'}
          label="YouTube Müzik Ekolayzır"
          heightClass="h-[74px]"
          voiceDucking={voiceDucking}
        />

        <div className="grid grid-cols-12 gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onPrevYtTrack}
            disabled={!hasYtQueue && !activeYtTrack}
            className={`col-span-2 min-h-[46px] flex items-center justify-center rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              theme.isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
            }`}
            aria-label="Önceki parça"
          >
            <SkipBack className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleYtPlay}
            className="col-span-6 min-h-[46px] flex items-center justify-center gap-2 rounded-xl font-semibold text-sm bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
          >
            {isYtPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>{isYtPlaying ? 'Duraklat' : activeYtTrack ? 'Oynat' : 'YouTube Aç'}</span>
          </button>
          <button
            type="button"
            onClick={onNextYtTrack}
            disabled={!hasYtQueue && !activeYtTrack}
            className={`col-span-2 min-h-[46px] flex items-center justify-center rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              theme.isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
            }`}
            aria-label="Sonraki parça"
          >
            <SkipForward className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleShuffle}
            className={`col-span-2 min-h-[46px] flex items-center justify-center rounded-xl transition-colors cursor-pointer border ${
              shuffleEnabled
                ? 'bg-rose-500/20 border-rose-400/50 text-rose-400'
                : theme.isDark
                  ? 'bg-white/[0.06] hover:bg-white/[0.12] border-transparent text-slate-300'
                  : 'bg-slate-100 hover:bg-slate-200 border-transparent text-slate-700'
            }`}
            aria-label="Karışık Çal"
            aria-pressed={shuffleEnabled}
            title={shuffleEnabled ? 'Karışık çalma açık' : 'Karışık çal'}
          >
            <Shuffle className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
};
