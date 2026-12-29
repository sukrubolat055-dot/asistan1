import React, { useRef } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  VolumeX,
  Shuffle,
} from 'lucide-react';
import type { EqPreset, MusicTrack } from '../types/ts10';
import { formatSeconds } from '../data/ts10Data';
import { EqualizerVisualizer } from './EqualizerVisualizer';

interface MediaViewProps {
  darkMode: boolean;
  tracks: MusicTrack[];
  activeTrackIndex: number;
  isPlaying: boolean;
  progressSec: number;
  volume: number;
  muted: boolean;
  eqPreset: EqPreset;
  shuffleEnabled: boolean;
  onSelectTrack: (idx: number) => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onToggleShuffle: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onEqChange: (preset: EqPreset) => void;
  onUploadFile: (file: File) => void;
}

const EQ_PRESETS: EqPreset[] = ['Normal', 'Bass Boost', 'Rock', 'Jazz', 'Vokal'];

export const MediaView: React.FC<MediaViewProps> = ({
  darkMode,
  tracks,
  activeTrackIndex,
  isPlaying,
  progressSec,
  volume,
  muted,
  eqPreset,
  shuffleEnabled,
  onSelectTrack,
  onTogglePlay,
  onNext,
  onPrev,
  onToggleShuffle,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onEqChange,
  onUploadFile,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const track = tracks[activeTrackIndex] ?? tracks[0];
  const surface = darkMode
    ? 'bg-[#121821] border-white/[0.08] text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const mutedText = darkMode ? 'text-slate-400' : 'text-slate-500';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Main player */}
      <div className={`lg:col-span-7 flex flex-col justify-between rounded-2xl border p-6 ${surface}`}>
        <div className="flex flex-col sm:flex-row gap-6 items-start sm:items-center">
          <div className="relative h-44 w-44 shrink-0 overflow-hidden rounded-2xl bg-slate-900 shadow-xl">
            <img
              src={track.coverUrl}
              alt={`${track.title} kapak görseli`}
              referrerPolicy="no-referrer"
              className={`h-full w-full object-cover ${track.cropBorder ? 'scale-[1.16]' : ''}`}
            />
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <p className={`text-xs font-medium ${mutedText}`}>
              {track.genre} · {track.album}
            </p>
            <h2 className="text-2xl font-semibold tracking-tight">{track.title}</h2>
            <p className={`text-base ${mutedText}`}>{track.artist}</p>
          </div>
        </div>

        {/* Full-width Automotive Spectrum Equalizer (Live Web Audio FFT) */}
        <div className="mt-5">
          <EqualizerVisualizer
            darkMode={darkMode}
            isPlaying={isPlaying}
            volume={volume}
            muted={muted}
            accentHex="#38BDF8"
            secondaryHex="#0284C7"
            eqPreset={eqPreset}
            useRealAnalyser
            seedKey={track.id}
            label="Canlı Spektrum Ekolayzır"
            heightClass="h-[104px]"
          />
        </div>

        {/* Scrubber */}
        <div className="mt-7">
          <input
            type="range"
            min={0}
            max={track.durationSec}
            value={Math.min(progressSec, track.durationSec)}
            onChange={(e) => onSeek(Number(e.target.value))}
            className="ts10-slider w-full"
            style={{
              background: `linear-gradient(to right, #38bdf8 ${
                (progressSec / Math.max(1, track.durationSec)) * 100
              }%, ${darkMode ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)'} 0%)`,
              borderRadius: '9999px',
              height: '6px',
            }}
            aria-label="Şarkı konumu"
          />
          <div className={`mt-2 flex justify-between text-xs font-mono ${mutedText}`}>
            <span>{formatSeconds(progressSec)}</span>
            <span>{formatSeconds(track.durationSec)}</span>
          </div>
        </div>

        {/* Transport & Volume */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onPrev}
              className={`min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label="Önceki parça"
            >
              <SkipBack className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              className="min-h-[54px] min-w-[128px] px-6 flex items-center justify-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
              <span>{isPlaying ? 'Duraklat' : 'Oynat'}</span>
            </button>
            <button
              type="button"
              onClick={onNext}
              className={`min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label="Sonraki parça"
            >
              <SkipForward className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onToggleShuffle}
              className={`min-h-[48px] px-3.5 flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                shuffleEnabled
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-400'
                  : darkMode
                    ? 'bg-white/[0.06] hover:bg-white/[0.12] border-transparent text-slate-300'
                    : 'bg-slate-100 hover:bg-slate-200 border-transparent text-slate-700'
              }`}
              aria-label="Karışık Çal"
              aria-pressed={shuffleEnabled}
              title={shuffleEnabled ? 'Karışık çalma açık' : 'Karışık çal'}
            >
              <Shuffle className="h-4 w-4" />
              <span className="hidden sm:inline">Karışık</span>
            </button>
          </div>

          <div className="flex items-center gap-3 min-w-[170px]">
            <button
              type="button"
              onClick={onToggleMute}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label={muted ? 'Sesi aç' : 'Sessize al'}
            >
              {muted || volume === 0 ? <VolumeX className="h-4 w-4 text-amber-400" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={muted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="ts10-slider flex-1"
              style={{
                background: `linear-gradient(to right, #38bdf8 ${muted ? 0 : volume}%, ${
                  darkMode ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)'
                } 0%)`,
                borderRadius: '9999px',
                height: '6px',
              }}
              aria-label="Ses seviyesi"
            />
            <span className="w-9 text-right text-xs font-mono tabular-nums">{muted ? 0 : volume}%</span>
          </div>
        </div>

        {/* EQ Preset bar */}
        <div className={`mt-6 pt-5 border-t ${darkMode ? 'border-white/[0.08]' : 'border-slate-200'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className={`text-xs font-medium ${mutedText}`}>Ses Ekolayzırı (DSP)</span>
            <div className="flex flex-wrap gap-1.5">
              {EQ_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onEqChange(preset)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    eqPreset === preset
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : darkMode
                        ? 'bg-white/[0.05] hover:bg-white/[0.1] text-slate-300'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Track list + local upload */}
      <div className={`lg:col-span-5 flex flex-col rounded-2xl border p-5 ${surface}`}>
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-semibold">Çalma Listesi</h3>
            <p className={`text-xs ${mutedText}`}>{tracks.length} parça hazır</p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadFile(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className={`min-h-[40px] px-3.5 rounded-xl inline-flex items-center gap-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              darkMode
                ? 'bg-white/[0.06] hover:bg-white/[0.12] text-slate-200'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>MP3 / Ses Ekle</span>
          </button>
        </div>

        <div className="space-y-2 ts10-scroll overflow-y-auto max-h-[380px]">
          {tracks.map((item, idx) => {
            const active = idx === activeTrackIndex;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTrack(idx)}
                className={`w-full flex items-center gap-3.5 rounded-xl p-2.5 text-left transition-colors cursor-pointer ${
                  active
                    ? darkMode
                      ? 'bg-sky-500/15 border border-sky-400/30'
                      : 'bg-sky-50 border border-sky-200'
                    : darkMode
                      ? 'hover:bg-white/[0.05] border border-transparent'
                      : 'hover:bg-slate-50 border border-transparent'
                }`}
              >
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-slate-800">
                  <img
                    src={item.coverUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className={`h-full w-full object-cover ${item.cropBorder ? 'scale-[1.16]' : ''}`}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`truncate text-sm font-semibold ${active ? 'text-sky-400' : ''}`}>
                    {item.title}
                  </p>
                  <p className={`truncate text-xs ${mutedText}`}>
                    {item.artist} · {item.localObjectUrl ? 'Yerel Dosya' : item.genre}
                  </p>
                </div>
                <span className={`text-xs font-mono shrink-0 ${mutedText}`}>
                  {formatSeconds(item.durationSec)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
