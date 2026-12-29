import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Radio,
  Navigation,
  Thermometer,
  Mic,
  Keyboard,
  ArrowUpRight,
} from 'lucide-react';
import type {
  ClimateState,
  MusicTrack,
  NavDestination,
  RadioStation,
  ScreenId,
  VoiceStatus,
  YouTubeMusicTrack,
} from '../types/ts10';
import {
  QUICK_VOICE_PROMPTS,
  STEERING_WHEEL_HERO_IMG,
  formatSeconds,
} from '../data/ts10Data';
import { AutomotiveMap } from './AutomotiveMap';

interface HomeCockpitProps {
  darkMode: boolean;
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
  onTogglePlay: () => void;
  onNextTrack: () => void;
  onPrevTrack: () => void;
  onSwitchScreen: (screen: ScreenId) => void;
  onSelectDestination: (dest: NavDestination) => void;
  onTriggerVoice: () => void;
  onRunQuickPrompt: (prompt: string) => void;
}

export const HomeCockpit: React.FC<HomeCockpitProps> = ({
  darkMode,
  track,
  isPlaying,
  audioSource,
  activeStation,
  activeYtTrack,
  progressSec,
  activeDestination,
  allDestinations,
  climate,
  voiceStatus,
  voiceKeyLabel,
  onTogglePlay,
  onNextTrack,
  onPrevTrack,
  onSwitchScreen,
  onSelectDestination,
  onTriggerVoice,
  onRunQuickPrompt,
}) => {
  const surface = darkMode
    ? 'bg-[#121821] border-white/[0.08] text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';
  const progressPct = track.durationSec > 0 ? Math.min(100, (progressSec / track.durationSec) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* Main 2-column split cockpit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Live Navigation Card */}
        <div className={`lg:col-span-7 flex flex-col rounded-2xl border p-4 ${surface}`}>
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <h2 className="text-base font-semibold tracking-tight">Navigasyon</h2>
              <p className={`text-xs ${muted}`}>
                {activeDestination
                  ? `${activeDestination.name} · ${activeDestination.etaMin} dk · ${activeDestination.distanceKm.toFixed(1)} km`
                  : 'Hedef seçin veya direksiyon tuşuna basıp söyleyin'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSwitchScreen('navigation')}
              className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-white/[0.06] hover:bg-white/[0.11] text-slate-200'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
              }`}
            >
              <span>Haritayı Aç</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="relative h-[250px] lg:h-[280px] w-full flex-1">
            <AutomotiveMap
              destination={activeDestination}
              allDestinations={allDestinations}
              onSelectDestination={onSelectDestination}
              darkMode={darkMode}
              compact
            />
          </div>

          {/* Quick destination buttons */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {allDestinations.slice(0, 4).map((dest) => {
              const active = activeDestination?.id === dest.id;
              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => onSelectDestination(dest)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : darkMode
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

        {/* Right: Media + Cabin quick cards */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Now Playing card */}
          <div className={`flex-1 flex flex-col justify-between rounded-2xl border p-5 ${surface}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className={`text-xs font-medium ${muted}`}>
                  {audioSource === 'radio'
                    ? `FM Radyo · ${activeStation.frequency.toFixed(1)} MHz`
                    : audioSource === 'youtube_music' && activeYtTrack
                      ? 'YouTube Music'
                      : `Müzik · ${track.genre}`}
                </p>
                <h2 className="mt-1 truncate text-xl font-semibold tracking-tight">
                  {audioSource === 'radio'
                    ? activeStation.name
                    : audioSource === 'youtube_music' && activeYtTrack
                      ? activeYtTrack.title
                      : track.title}
                </h2>
                <p className={`truncate text-sm ${muted}`}>
                  {audioSource === 'radio'
                    ? activeStation.genre
                    : audioSource === 'youtube_music' && activeYtTrack
                      ? activeYtTrack.artist
                      : `${track.artist} · ${track.album}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onSwitchScreen(
                    audioSource === 'radio'
                      ? 'radio'
                      : audioSource === 'youtube_music'
                        ? 'youtube_music'
                        : 'music'
                  )
                }
                className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                  darkMode
                    ? 'bg-white/[0.06] hover:bg-white/[0.12] text-slate-300'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
                aria-label="Medya ekranına geç"
              >
                {audioSource === 'radio' ? <Radio className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
              </button>
            </div>

            <div className="my-4 flex items-center gap-4">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-800">
                {audioSource === 'youtube_music' && activeYtTrack ? (
                  <img
                    src={activeYtTrack.thumbnailUrl}
                    alt={activeYtTrack.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                ) : audioSource === 'music' ? (
                  <img
                    src={track.coverUrl}
                    alt={`${track.title} albüm kapağı`}
                    referrerPolicy="no-referrer"
                    className={`h-full w-full object-cover ${track.cropBorder ? 'scale-[1.16]' : ''}`}
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-sky-900/60 to-slate-900 text-sky-300">
                    <span className="font-mono text-lg font-semibold">
                      {activeStation.frequency.toFixed(1)}
                    </span>
                    <span className="text-[11px] text-slate-400">MHz</span>
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                {/* Audio progress */}
                <div className={`h-1.5 w-full overflow-hidden rounded-full ${darkMode ? 'bg-white/10' : 'bg-slate-200'}`}>
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      audioSource === 'youtube_music' ? 'bg-rose-500' : 'bg-sky-400'
                    }`}
                    style={{
                      width:
                        audioSource === 'radio' || audioSource === 'youtube_music'
                          ? isPlaying
                            ? '100%'
                            : '0%'
                          : `${progressPct}%`,
                    }}
                  />
                </div>
                <div className={`mt-1.5 flex items-center justify-between text-xs font-mono ${muted}`}>
                  <span>
                    {audioSource === 'radio'
                      ? 'CANLI'
                      : audioSource === 'youtube_music'
                        ? isPlaying
                          ? 'YOUTUBE'
                          : 'DURAKLATILDI'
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

                {/* Transport buttons */}
                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onPrevTrack}
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                      darkMode ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
                    }`}
                    aria-label="Önceki"
                  >
                    <SkipBack className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePlay}
                    className="min-h-[44px] flex-1 flex items-center justify-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
                  >
                    {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                    <span>{isPlaying ? 'Duraklat' : 'Oynat'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onNextTrack}
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                      darkMode ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
                    }`}
                    aria-label="Sonraki"
                  >
                    <SkipForward className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Compact cabin & quick shortcuts */}
          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => onSwitchScreen('climate')}
              className={`flex flex-col items-start justify-between rounded-2xl border p-4 text-left transition-colors cursor-pointer ${surface} ${
                darkMode ? 'hover:bg-[#171F2B]' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <Thermometer className="h-4 w-4 text-amber-400" />
                <span className={`text-xs ${muted}`}>{climate.acOn ? 'A/C Açık' : 'A/C Kapalı'}</span>
              </div>
              <div className="mt-3">
                <p className="font-mono text-2xl font-semibold tabular-nums">
                  {climate.driverTemp}°<span className={`text-sm font-normal ${muted}`}> / {climate.passengerTemp}°</span>
                </p>
                <p className={`text-xs ${muted}`}>Kabin · Fan {climate.fanSpeed}</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onSwitchScreen('steering')}
              className={`flex flex-col items-start justify-between rounded-2xl border p-4 text-left transition-colors cursor-pointer ${surface} ${
                darkMode ? 'hover:bg-[#171F2B]' : 'hover:bg-slate-50'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <Keyboard className="h-4 w-4 text-sky-400" />
                <span className={`text-xs ${muted}`}>SWC</span>
              </div>
              <div className="mt-3 min-w-0 w-full">
                <p className="truncate text-base font-semibold">{voiceKeyLabel}</p>
                <p className={`text-xs ${muted}`}>Direksiyon Tuş Ataması</p>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Steering Wheel Gemini Live Control Bar */}
      <div className={`grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-2xl border ${surface}`}>
        <div className="relative lg:col-span-4 min-h-[168px] overflow-hidden bg-slate-900">
          <img
            src={STEERING_WHEEL_HERO_IMG}
            alt="Direksiyon üzeri sesli komut tuşu"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex flex-col justify-end p-4">
            <p className="text-xs text-sky-300 font-medium">Atanan Tuş · {voiceKeyLabel}</p>
            <p className="text-sm font-semibold text-white">Direksiyon Konuşma Kontrolü</p>
          </div>
        </div>

        <div className="lg:col-span-8 flex flex-col justify-between gap-4 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold tracking-tight">Gemini Live Sesli Kontrol</h3>
              <p className={`text-sm ${muted}`}>
                Direksiyon tuşuna basın veya hızlı komutlardan birine dokunun. Müzik, navigasyon, radyo, klima ve telefon sesle yönetilir.
              </p>
            </div>
            <button
              type="button"
              onClick={onTriggerVoice}
              className={`min-h-[48px] px-5 rounded-xl inline-flex items-center justify-center gap-2.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                voiceStatus === 'listening' || voiceStatus === 'speaking'
                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
              }`}
            >
              <Mic className="h-4 w-4" />
              <span>
                {voiceStatus === 'listening'
                  ? 'Dinliyor · Durdur'
                  : voiceStatus === 'speaking'
                    ? 'Yanıtlıyor · Durdur'
                    : voiceStatus === 'connecting'
                      ? 'Bağlanıyor...'
                      : 'Sesli Komut Başlat'}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {QUICK_VOICE_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => onRunQuickPrompt(prompt)}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  darkMode
                    ? 'bg-white/[0.05] hover:bg-white/[0.11] text-slate-200 border border-white/[0.06]'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200'
                }`}
              >
                <Navigation className="h-3 w-3 text-sky-400 opacity-80" />
                <span>{prompt}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
