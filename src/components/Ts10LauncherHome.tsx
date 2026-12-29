import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Navigation,
  Music,
  PlaySquare,
  Radio,
  Phone,
  Thermometer,
  Keyboard,
  Mic,
  ArrowUpRight,
  Fuel,
  Radar,
  Shuffle,
} from 'lucide-react';
import type {
  ClimateState,
  EqPreset,
  MusicTrack,
  NavDestination,
  RadioStation,
  ScreenId,
  Ts10ThemeConfig,
  VoiceStatus,
  YouTubeMusicTrack,
} from '../types/ts10';
import {
  QUICK_VOICE_PROMPTS,
  formatSeconds,
} from '../data/ts10Data';
import { AutomotiveMap } from './AutomotiveMap';
import { DrivingCluster } from './DrivingCluster';
import { EqualizerVisualizer } from './EqualizerVisualizer';

interface Ts10LauncherHomeProps {
  theme: Ts10ThemeConfig;
  track: MusicTrack;
  isPlaying: boolean;
  audioSource: 'music' | 'radio' | 'youtube_music';
  activeStation: RadioStation;
  activeYtTrack: YouTubeMusicTrack | null;
  progressSec: number;
  activeDestination: NavDestination | null;
  allDestinations: NavDestination[];
  climate: ClimateState;
  voiceStatus: VoiceStatus;
  voiceKeyLabel: string;
  speedLimit: number;
  speedAlertEnabled: boolean;
  volume: number;
  muted: boolean;
  eqPreset: EqPreset;
  voiceDucking: boolean;
  shuffleEnabled: boolean;
  onChangeSpeedLimit: (limit: number) => void;
  onToggleSpeedAlert: () => void;
  onSpeedStateChange: (speed: number, isOver: boolean) => void;
  onTogglePlay: () => void;
  onNextTrack: () => void;
  onPrevTrack: () => void;
  onToggleShuffle: () => void;
  onSwitchScreen: (screen: ScreenId) => void;
  onSelectSource: (source: 'music' | 'radio' | 'youtube_music') => void;
  onSelectDestination: (dest: NavDestination) => void;
  onTriggerVoice: () => void;
  onRunQuickPrompt: (prompt: string) => void;
  onOpenVehicleTab: (tab: 'obd' | 'fuel' | 'radarbot') => void;
  onLaunchRadarbot: () => void;
}

export const Ts10LauncherHome: React.FC<Ts10LauncherHomeProps> = ({
  theme,
  track,
  isPlaying,
  audioSource,
  activeStation,
  activeYtTrack,
  progressSec,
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
  onChangeSpeedLimit,
  onToggleSpeedAlert,
  onSpeedStateChange,
  onTogglePlay,
  onNextTrack,
  onPrevTrack,
  onToggleShuffle,
  onSwitchScreen,
  onSelectSource,
  onSelectDestination,
  onTriggerVoice,
  onRunQuickPrompt,
  onOpenVehicleTab,
  onLaunchRadarbot,
}) => {
  const progressPct =
    track.durationSec > 0 ? Math.min(100, (progressSec / track.durationSec) * 100) : 0;

  const launcherTiles: Array<{
    id: string;
    label: string;
    icon: typeof Navigation;
    accentColor?: string;
    onClick: () => void;
  }> = [
    {
      id: 'navigation',
      label: 'Navigasyon',
      icon: Navigation,
      onClick: () => onSwitchScreen('navigation'),
    },
    {
      id: 'youtube_music',
      label: 'YT Müzik',
      icon: PlaySquare,
      accentColor: '#E11D48',
      onClick: () => onSwitchScreen('youtube_music'),
    },
    {
      id: 'music',
      label: 'Müzik',
      icon: Music,
      onClick: () => onSwitchScreen('music'),
    },
    {
      id: 'radio',
      label: 'Radyo',
      icon: Radio,
      onClick: () => onSwitchScreen('radio'),
    },
    {
      id: 'vehicle',
      label: 'OBD / Yakıt',
      icon: Fuel,
      accentColor: '#10B981',
      onClick: () => onOpenVehicleTab('obd'),
    },
    {
      id: 'radarbot',
      label: 'Radarbot',
      icon: Radar,
      accentColor: '#F97316',
      onClick: onLaunchRadarbot,
    },
    {
      id: 'phone',
      label: 'Telefon',
      icon: Phone,
      onClick: () => onSwitchScreen('phone'),
    },
    {
      id: 'climate',
      label: 'Klima',
      icon: Thermometer,
      onClick: () => onSwitchScreen('climate'),
    },
    {
      id: 'steering',
      label: 'Direksiyon',
      icon: Keyboard,
      onClick: () => onSwitchScreen('steering'),
    },
    {
      id: 'voice',
      label: 'Gemini Live',
      icon: Mic,
      accentColor: theme.accentHex,
      onClick: onTriggerVoice,
    },
  ];

  const activeTitle =
    audioSource === 'radio'
      ? activeStation.name
      : audioSource === 'youtube_music' && activeYtTrack
        ? activeYtTrack.title
        : track.title;

  const activeSubtitle =
    audioSource === 'radio'
      ? `${activeStation.frequency.toFixed(1)} MHz · ${activeStation.genre}`
      : audioSource === 'youtube_music' && activeYtTrack
        ? activeYtTrack.artist
        : `${track.artist} · ${track.album}`;

  return (
    <div className="h-full flex flex-col gap-3.5">
      {/* Main TS10 Launcher Split Widgets */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* LEFT: Digital Speed Cluster + Mini Map Split */}
        <div
          className={`lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 rounded-2xl border overflow-hidden ${theme.surfaceBg} ${theme.borderClass}`}
        >
          {/* Next-gen Digital Speedometer Cluster */}
          <div
            className={`sm:col-span-6 flex flex-col border-b sm:border-b-0 sm:border-r ${theme.borderClass}`}
          >
            <DrivingCluster
              theme={theme}
              speedLimit={speedLimit}
              alertEnabled={speedAlertEnabled}
              voiceStatus={voiceStatus}
              voiceKeyLabel={voiceKeyLabel}
              onChangeSpeedLimit={onChangeSpeedLimit}
              onToggleAlert={onToggleSpeedAlert}
              onSpeedStateChange={onSpeedStateChange}
              onTriggerVoice={onTriggerVoice}
            />
          </div>

          {/* Embedded Mini Map Panel */}
          <div className="sm:col-span-6 flex flex-col p-3.5 gap-2.5 min-h-[240px]">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">
                  {activeDestination ? activeDestination.name : 'Navigasyon'}
                </p>
                <p className={`text-xs truncate ${theme.textMuted}`}>
                  {activeDestination
                    ? `${activeDestination.etaMin} dk · ${activeDestination.distanceKm.toFixed(1)} km`
                    : 'Rota seçin veya sesle söyleyin'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSwitchScreen('navigation')}
                className={`min-h-[36px] px-3 rounded-lg inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  theme.isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
                }`}
              >
                <span>Büyüt</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex-1 min-h-[168px]">
              <AutomotiveMap
                destination={activeDestination}
                allDestinations={allDestinations}
                onSelectDestination={onSelectDestination}
                darkMode={theme.isDark}
                compact
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              {allDestinations.slice(0, 4).map((dest) => {
                const active = activeDestination?.id === dest.id;
                return (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() => onSelectDestination(dest)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? `${theme.accentBg} ${theme.accentButtonText} font-semibold`
                        : theme.isDark
                          ? 'bg-white/[0.05] hover:bg-white/[0.1] text-slate-300'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    {dest.name.replace(' (En Yakın)', '')}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT: Large TS10 Media Center Card */}
        <div
          className={`lg:col-span-5 flex flex-col justify-between rounded-2xl border p-4 gap-3.5 ${theme.surfaceBg} ${theme.borderClass}`}
        >
          {/* Source Switcher Tabs */}
          <div className="flex items-center justify-between gap-2">
            <div
              className={`flex items-center gap-1 p-1 rounded-xl ${
                theme.isDark ? 'bg-black/35' : 'bg-slate-100'
              }`}
            >
              {(
                [
                  { id: 'music', label: 'Müzik' },
                  { id: 'youtube_music', label: 'YT Müzik' },
                  { id: 'radio', label: 'Radyo' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectSource(tab.id)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    audioSource === tab.id
                      ? tab.id === 'youtube_music'
                        ? 'bg-rose-600 text-white'
                        : `${theme.accentBg} ${theme.accentButtonText}`
                      : theme.textMuted
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onSwitchScreen(audioSource)}
              className={`min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg cursor-pointer ${
                theme.isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label="Medya ekranını aç"
            >
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>

          {/* Album Art & Track Metadata */}
          <div className="flex items-center gap-4 my-auto">
            <div className="h-24 w-24 sm:h-28 sm:w-28 shrink-0 overflow-hidden rounded-2xl bg-slate-900 shadow-lg">
              {audioSource === 'youtube_music' && activeYtTrack ? (
                <img
                  src={activeYtTrack.thumbnailUrl}
                  alt={activeYtTrack.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : audioSource === 'radio' ? (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950">
                  <span
                    className="font-mono text-2xl font-bold tabular-nums"
                    style={{ color: theme.accentHex }}
                  >
                    {activeStation.frequency.toFixed(1)}
                  </span>
                  <span className="text-[11px] text-slate-400">FM MHz</span>
                </div>
              ) : (
                <img
                  src={track.coverUrl}
                  alt={track.title}
                  referrerPolicy="no-referrer"
                  className={`h-full w-full object-cover ${track.cropBorder ? 'scale-[1.16]' : ''}`}
                />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <h2 className="text-lg sm:text-xl font-semibold tracking-tight line-clamp-2 leading-tight">
                {activeTitle}
              </h2>
              <p className={`text-xs sm:text-sm truncate ${theme.textMuted}`}>{activeSubtitle}</p>

              {/* Progress bar */}
              <div className="pt-2">
                <div
                  className={`h-1.5 w-full overflow-hidden rounded-full ${
                    theme.isDark ? 'bg-white/10' : 'bg-slate-200'
                  }`}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      backgroundColor: audioSource === 'youtube_music' ? '#E11D48' : theme.accentHex,
                      width:
                        audioSource === 'radio' || audioSource === 'youtube_music'
                          ? isPlaying
                            ? '100%'
                            : '0%'
                          : `${progressPct}%`,
                    }}
                  />
                </div>
                <div className={`mt-1 flex justify-between font-mono text-[11px] ${theme.textMuted}`}>
                  <span>
                    {audioSource === 'radio'
                      ? 'CANLI'
                      : audioSource === 'youtube_music'
                        ? isPlaying
                          ? 'YOUTUBE MUSIC'
                          : 'HAZIR'
                        : formatSeconds(progressSec)}
                  </span>
                  <span>
                    {audioSource === 'radio'
                      ? activeStation.city
                      : audioSource === 'youtube_music'
                        ? 'STREAM'
                        : formatSeconds(track.durationSec)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Reactive Home Screen Equalizer matching active audio source & track */}
          <EqualizerVisualizer
            darkMode={theme.isDark}
            isPlaying={
              audioSource === 'youtube_music' ? Boolean(activeYtTrack && isPlaying) : isPlaying
            }
            volume={volume}
            muted={muted}
            accentHex={audioSource === 'youtube_music' ? '#F43F5E' : theme.accentHex}
            secondaryHex={audioSource === 'youtube_music' ? '#BE123C' : theme.isDark ? '#0369A1' : '#0284C7'}
            eqPreset={eqPreset}
            useRealAnalyser={audioSource !== 'youtube_music'}
            seedKey={
              audioSource === 'youtube_music'
                ? activeYtTrack?.id || 'yt-home'
                : audioSource === 'radio'
                  ? activeStation.id
                  : track.id
            }
            label={
              audioSource === 'youtube_music'
                ? 'YouTube Müzik Ekolayzır'
                : audioSource === 'radio'
                  ? 'Radyo Ekolayzır'
                  : 'Müzik Ekolayzır'
            }
            heightClass="h-[74px]"
            voiceDucking={voiceDucking}
          />

          {/* Tactile Transport Row */}
          <div className="grid grid-cols-12 gap-2">
            <button
              type="button"
              onClick={onPrevTrack}
              className={`col-span-2 min-h-[48px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                theme.isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label="Önceki"
            >
              <SkipBack className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className={`col-span-6 min-h-[48px] flex items-center justify-center gap-2 rounded-xl font-semibold text-sm transition-colors cursor-pointer ${
                audioSource === 'youtube_music'
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : `${theme.accentBg} ${theme.accentButtonText}`
              }`}
            >
              {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              <span>{isPlaying ? 'Duraklat' : 'Oynat'}</span>
            </button>
            <button
              type="button"
              onClick={onNextTrack}
              className={`col-span-2 min-h-[48px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                theme.isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label="Sonraki"
            >
              <SkipForward className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onToggleShuffle}
              className={`col-span-2 min-h-[48px] flex items-center justify-center rounded-xl transition-colors cursor-pointer border ${
                shuffleEnabled
                  ? audioSource === 'youtube_music'
                    ? 'bg-rose-500/20 border-rose-400/50 text-rose-400'
                    : `${theme.accentSoft} border ${theme.accentText}`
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
        </div>
      </div>

      {/* BOTTOM: Classic TS10 App Tile Launcher Row */}
      <div className={`rounded-2xl border p-3.5 ${theme.surfaceBg} ${theme.borderClass}`}>
        <div className="grid grid-cols-5 lg:grid-cols-10 gap-2">
          {launcherTiles.map((tile) => {
            const Icon = tile.icon;
            const iconColor = tile.accentColor || theme.accentHex;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={tile.onClick}
                className={`min-h-[76px] rounded-2xl border flex flex-col items-center justify-center gap-1.5 px-2 transition-colors cursor-pointer ${
                  theme.isDark
                    ? 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.09]'
                    : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-6 w-6" style={{ color: iconColor }} />
                <span className="text-[11px] font-semibold whitespace-nowrap truncate max-w-full">
                  {tile.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* One-line quick voice command chips */}
        <div className={`mt-3 pt-3 border-t flex items-center gap-2 overflow-x-auto ${theme.borderClass}`}>
          <span className={`text-[11px] font-medium whitespace-nowrap shrink-0 pr-1 ${theme.textMuted}`}>
            Hızlı komut:
          </span>
          {QUICK_VOICE_PROMPTS.slice(0, 5).map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => onRunQuickPrompt(prompt)}
              className={`min-h-[32px] px-3 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                theme.isDark
                  ? 'bg-white/[0.05] hover:bg-white/[0.11] text-slate-200'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
              }`}
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
