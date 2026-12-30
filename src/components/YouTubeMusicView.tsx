import React, { useEffect, useRef, useState } from 'react';
import {
  Search,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ExternalLink,
  Bookmark,
  BookmarkCheck,
  Trash2,
  Volume2,
  VolumeX,
  Loader2,
  Music2,
  AlertCircle,
  Shuffle,
} from 'lucide-react';
import type { YouTubeMusicTrack } from '../types/ts10';
import { YOUTUBE_MUSIC_MOODS, getYouTubeMusicSearchUrl } from '../data/ts10Data';
import { EqualizerVisualizer } from './EqualizerVisualizer';

interface YouTubeMusicViewProps {
  darkMode: boolean;
  activeTrack: YouTubeMusicTrack | null;
  searchResults: YouTubeMusicTrack[];
  savedTracks: YouTubeMusicTrack[];
  isPlaying: boolean;
  isSearching: boolean;
  searchError: string | null;
  lastSearchQuery: string;
  volume: number;
  muted: boolean;
  voiceDucking: boolean;
  shuffleEnabled: boolean;
  startSec?: number;
  onSearch: (query: string) => void;
  onPlayTrack: (track: YouTubeMusicTrack) => void;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onToggleShuffle: () => void;
  onToggleSave: (track: YouTubeMusicTrack) => void;
  onRemoveSaved: (id: string) => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
}

export const YouTubeMusicView: React.FC<YouTubeMusicViewProps> = ({
  darkMode,
  activeTrack,
  searchResults,
  savedTracks,
  isPlaying,
  isSearching,
  searchError,
  lastSearchQuery,
  volume,
  muted,
  voiceDucking,
  shuffleEnabled,
  startSec = 0,
  onSearch,
  onPlayTrack,
  onTogglePlay,
  onNext,
  onPrev,
  onToggleShuffle,
  onToggleSave,
  onRemoveSaved,
  onVolumeChange,
  onToggleMute,
}) => {
  const [queryInput, setQueryInput] = useState('');
  const [panelTab, setPanelTab] = useState<'results' | 'saved'>('results');
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const surface = darkMode
    ? 'bg-[#121821] border-white/[0.08] text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const mutedText = darkMode ? 'text-slate-400' : 'text-slate-500';

  const sendPlayerCmd = (func: string, args: unknown[] = []) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      JSON.stringify({ event: 'command', func, args }),
      '*'
    );
  };

  // Sync play/pause & ducked volume with embedded YouTube player
  useEffect(() => {
    if (!activeTrack) return;
    sendPlayerCmd(isPlaying ? 'playVideo' : 'pauseVideo');
  }, [activeTrack, isPlaying]);

  useEffect(() => {
    if (!activeTrack) return;
    const effectiveVol = muted ? 0 : voiceDucking ? Math.round(volume * 0.16) : volume;
    sendPlayerCmd('setVolume', [effectiveVol]);
  }, [activeTrack, muted, voiceDucking, volume]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = queryInput.trim();
    if (!q) return;
    setPanelTab('results');
    onSearch(q);
  };

  const isSaved = (id: string) => savedTracks.some((t) => t.id === id);
  const displayedList = panelTab === 'saved' ? savedTracks : searchResults;

  return (
    <div className="space-y-5">
      {/* Search + Mood Selector */}
      <div className={`rounded-2xl border p-5 space-y-4 ${surface}`}>
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className={`h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${mutedText}`} />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Şarkı, sanatçı arayın veya YouTube Music bağlantısı yapıştırın..."
              className={`w-full min-h-[46px] pl-10 pr-4 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/45 ${
                darkMode
                  ? 'bg-[#0A0D12] border-white/10 text-slate-100 placeholder:text-slate-500'
                  : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
              }`}
            />
          </div>
          <button
            type="submit"
            disabled={isSearching || !queryInput.trim()}
            className="min-h-[46px] px-6 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-45 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            <span>{isSearching ? 'Aranıyor...' : 'Ara / Çal'}</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          {YOUTUBE_MUSIC_MOODS.map((mood) => (
            <button
              key={mood.label}
              type="button"
              onClick={() => {
                setQueryInput(mood.label);
                setPanelTab('results');
                onSearch(mood.query);
              }}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                darkMode
                  ? 'bg-white/[0.05] hover:bg-white/[0.11] text-slate-200 border border-white/[0.06]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200'
              }`}
            >
              {mood.label}
            </button>
          ))}
        </div>

        {searchError && (
          <div className="flex items-start justify-between gap-3 rounded-xl bg-rose-500/12 border border-rose-500/30 px-4 py-3 text-xs text-rose-300">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{searchError}</span>
            </div>
            {lastSearchQuery && (
              <a
                href={getYouTubeMusicSearchUrl(lastSearchQuery)}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 inline-flex items-center gap-1 font-semibold text-rose-200 hover:underline"
              >
                <span>Uygulamada Ara</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}
      </div>

      {/* Main 2-column player + queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Embedded YouTube Music Player & Controls */}
        <div className={`lg:col-span-7 flex flex-col rounded-2xl border p-5 ${surface}`}>
          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#070A0E] border border-white/[0.08]">
            {activeTrack ? (
              <iframe
                key={activeTrack.id}
                ref={iframeRef}
                src={`https://www.youtube-nocookie.com/embed/${activeTrack.id}?autoplay=${
                  isPlaying ? 1 : 0
                }&start=${Math.max(0, Math.floor(startSec))}&enablejsapi=1&rel=0&modestbranding=1&playsinline=1`}
                title={activeTrack.title}
                onLoad={() => {
                  const effectiveVol = muted ? 0 : voiceDucking ? Math.round(volume * 0.16) : volume;
                  sendPlayerCmd('setVolume', [effectiveVol]);
                  if (isPlaying) {
                    sendPlayerCmd('playVideo');
                  }
                }}
                className="h-full w-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center space-y-3">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-600/20 text-rose-400">
                  <Music2 className="h-8 w-8" />
                </div>
                <div className="max-w-sm space-y-1">
                  <p className="text-base font-semibold">YouTube Müzik Hazır</p>
                  <p className={`text-xs leading-relaxed ${mutedText}`}>
                    Yukarıdan bir şarkı arayın, bağlantı yapıştırın veya direksiyon tuşuna basıp{' '}
                    &quot;YouTube Müzik&apos;te Tarkan aç&quot; deyin.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Track details & Save / External App actions */}
          <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className={`text-xs font-medium ${mutedText}`}>
                YouTube Music {voiceDucking && activeTrack ? '· Asistan konuşurken kısıldı' : ''}
              </p>
              <h2 className="truncate text-lg font-semibold tracking-tight">
                {activeTrack ? activeTrack.title : 'Parça seçilmedi'}
              </h2>
              <p className={`truncate text-sm ${mutedText}`}>
                {activeTrack ? activeTrack.artist : 'Bir şarkı arayın veya listeden seçin'}
              </p>
            </div>

            {activeTrack && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleSave(activeTrack)}
                  className={`min-h-[42px] px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isSaved(activeTrack.id)
                      ? 'bg-sky-500/20 text-sky-400 border border-sky-400/35'
                      : darkMode
                        ? 'bg-white/[0.06] hover:bg-white/[0.12] text-slate-200'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                  }`}
                >
                  {isSaved(activeTrack.id) ? (
                    <BookmarkCheck className="h-4 w-4" />
                  ) : (
                    <Bookmark className="h-4 w-4" />
                  )}
                  <span>{isSaved(activeTrack.id) ? 'Kaydedildi' : 'Listeye Ekle'}</span>
                </button>

                <a
                  href={activeTrack.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`min-h-[42px] px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    darkMode
                      ? 'bg-rose-600/20 hover:bg-rose-600/30 text-rose-300'
                      : 'bg-rose-50 hover:bg-rose-100 text-rose-700'
                  }`}
                >
                  <span>Uygulamada Aç</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>

          {/* Automotive Equalizer Visualizer synced with YouTube Music playback */}
          <div className="mt-4">
            <EqualizerVisualizer
              darkMode={darkMode}
              isPlaying={Boolean(activeTrack && isPlaying)}
              volume={volume}
              muted={muted}
              accentHex="#F43F5E"
              secondaryHex="#BE123C"
              useRealAnalyser={false}
              seedKey={activeTrack?.id || 'youtube-idle'}
              label="YouTube Müzik Ekolayzır"
              heightClass="h-[92px]"
              voiceDucking={voiceDucking}
            />
          </div>

          {/* Transport + Volume bar */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onPrev}
                disabled={searchResults.length === 0 && savedTracks.length === 0}
                className={`min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl disabled:opacity-35 transition-colors cursor-pointer ${
                  darkMode ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
                }`}
                aria-label="Önceki parça"
              >
                <SkipBack className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                disabled={!activeTrack}
                className="min-h-[48px] min-w-[126px] px-5 flex items-center justify-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                <span>{isPlaying ? 'Duraklat' : 'Oynat'}</span>
              </button>
              <button
                type="button"
                onClick={onNext}
                disabled={searchResults.length === 0 && savedTracks.length === 0}
                className={`min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl disabled:opacity-35 transition-colors cursor-pointer ${
                  darkMode ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
                }`}
                aria-label="Sonraki parça"
              >
                <SkipForward className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={onToggleShuffle}
                className={`min-h-[46px] px-3.5 flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                  shuffleEnabled
                    ? 'bg-rose-500/20 border-rose-400/50 text-rose-400'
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
                {muted || volume === 0 ? (
                  <VolumeX className="h-4 w-4 text-amber-400" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={muted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="ts10-slider flex-1"
                style={{
                  background: `linear-gradient(to right, #e11d48 ${muted ? 0 : volume}%, ${
                    darkMode ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)'
                  } 0%)`,
                  borderRadius: '9999px',
                  height: '6px',
                }}
                aria-label="YouTube Müzik ses seviyesi"
              />
              <span className="w-9 text-right text-xs font-mono tabular-nums">
                {muted ? 0 : volume}%
              </span>
            </div>
          </div>
        </div>

        {/* Right: Results / Saved Playlist */}
        <div className={`lg:col-span-5 flex flex-col rounded-2xl border p-5 ${surface}`}>
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className={`flex items-center gap-1 p-1 rounded-xl ${darkMode ? 'bg-[#0A0D12]' : 'bg-slate-100'}`}>
              <button
                type="button"
                onClick={() => setPanelTab('results')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  panelTab === 'results'
                    ? darkMode
                      ? 'bg-[#1B2432] text-white'
                      : 'bg-white text-slate-900 shadow-sm'
                    : mutedText
                }`}
              >
                Arama ({searchResults.length})
              </button>
              <button
                type="button"
                onClick={() => setPanelTab('saved')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  panelTab === 'saved'
                    ? darkMode
                      ? 'bg-[#1B2432] text-white'
                      : 'bg-white text-slate-900 shadow-sm'
                    : mutedText
                }`}
              >
                Kayıtlı ({savedTracks.length})
              </button>
            </div>

            {lastSearchQuery && panelTab === 'results' && (
              <a
                href={getYouTubeMusicSearchUrl(lastSearchQuery)}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap ${mutedText} hover:text-rose-400`}
              >
                <span>Tümünü Aç</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          <div className="space-y-2 ts10-scroll overflow-y-auto max-h-[410px] pr-1">
            {displayedList.map((item) => {
              const active = activeTrack?.id === item.id;
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-3 rounded-xl p-2 transition-colors ${
                    active
                      ? darkMode
                        ? 'bg-rose-600/15 border border-rose-500/35'
                        : 'bg-rose-50 border border-rose-200'
                      : darkMode
                        ? 'hover:bg-white/[0.05] border border-transparent'
                        : 'hover:bg-slate-50 border border-transparent'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onPlayTrack(item)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-800 flex items-center justify-center">
                      {!brokenThumbs[item.id] ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenThumbs((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Music2 className="h-5 w-5 text-rose-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-semibold ${active ? 'text-rose-400' : ''}`}>
                        {item.title}
                      </p>
                      <p className={`truncate text-xs ${mutedText}`}>{item.artist}</p>
                    </div>
                  </button>

                  {panelTab === 'saved' ? (
                    <button
                      type="button"
                      onClick={() => onRemoveSaved(item.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      aria-label="Listeden kaldır"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onToggleSave(item)}
                      className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg cursor-pointer ${
                        isSaved(item.id)
                          ? 'text-sky-400 hover:bg-sky-500/10'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]'
                      }`}
                      aria-label={isSaved(item.id) ? 'Kayıtlı' : 'Kaydet'}
                    >
                      {isSaved(item.id) ? (
                        <BookmarkCheck className="h-4 w-4" />
                      ) : (
                        <Bookmark className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
              );
            })}

            {displayedList.length === 0 && !isSearching && (
              <div className={`rounded-xl p-6 text-center text-xs leading-relaxed ${mutedText}`}>
                {panelTab === 'saved'
                  ? 'Henüz kayıtlı şarkınız yok. Beğendiğiniz parçaların yanındaki yer imi simgesine dokunarak listenize ekleyin.'
                  : 'Yukarıdan bir sanatçı, şarkı adı veya ruh hali seçin; bulunan YouTube Music parçaları burada listelenir.'}
              </div>
            )}

            {isSearching && (
              <div className={`rounded-xl p-6 flex items-center justify-center gap-2 text-xs ${mutedText}`}>
                <Loader2 className="h-4 w-4 animate-spin text-rose-400" />
                <span>YouTube Music parçaları aranıyor...</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
