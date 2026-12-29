import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  Send,
  X,
  AlertCircle,
  CheckCircle2,
  AudioLines,
  ShieldCheck,
} from 'lucide-react';
import type { AssistantLogEntry, VoiceStatus } from '../types/ts10';
import type { NoiseSuppressionMode } from '../lib/geminiLiveClient';

interface SpeechRecognitionResultEventLike extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((e: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((e: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface WindowWithSpeechRecognition extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
}

interface VoiceOverlayProps {
  darkMode: boolean;
  isOpen: boolean;
  voiceStatus: VoiceStatus;
  voiceLevel: number;
  errorMessage: string | null;
  liveInputText: string;
  liveOutputText: string;
  logs: AssistantLogEntry[];
  isSendingText: boolean;
  voiceKeyLabel: string;
  noiseMode: NoiseSuppressionMode;
  speechDetected: boolean;
  onNoiseModeChange: (mode: NoiseSuppressionMode) => void;
  onToggleMic: () => void;
  onSendTextCommand: (text: string) => void;
  onClose: () => void;
}

export const VoiceOverlay: React.FC<VoiceOverlayProps> = ({
  darkMode,
  isOpen,
  voiceStatus,
  voiceLevel,
  errorMessage,
  liveInputText,
  liveOutputText,
  logs,
  isSendingText,
  voiceKeyLabel,
  noiseMode,
  speechDetected,
  onNoiseModeChange,
  onToggleMic,
  onSendTextCommand,
  onClose,
}) => {
  const [textInput, setTextInput] = useState('');
  const [dictating, setDictating] = useState(false);
  const [dictateError, setDictateError] = useState<string | null>(null);
  const [interimTurkish, setInterimTurkish] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const speechCtor =
    typeof window !== 'undefined'
      ? (window as unknown as WindowWithSpeechRecognition).SpeechRecognition ||
        (window as unknown as WindowWithSpeechRecognition).webkitSpeechRecognition
      : undefined;

  // Cleanup recognition when overlay closes or unmounts
  useEffect(() => {
    if (!isOpen && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setDictating(false);
      setInterimTurkish('');
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  if (!isOpen) return null;

  const stopTurkishDictation = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    setDictating(false);
  };

  const toggleTurkishDictation = () => {
    setDictateError(null);
    if (dictating) {
      stopTurkishDictation();
      return;
    }

    if (!speechCtor) {
      setDictateError(
        'Bu tarayıcı Türkçe konuşma tanımayı desteklemiyor. Android TS10 Chrome kullanın veya yazarak iletin.'
      );
      return;
    }

    // Pause live mic capture while dedicated tr-TR dictation listens so they don't compete
    if (voiceStatus === 'listening' || voiceStatus === 'connecting') {
      onToggleMic();
    }

    try {
      const rec = new speechCtor();
      rec.lang = 'tr-TR';
      rec.interimResults = true;
      rec.continuous = false;
      recognitionRef.current = rec;

      let latestTranscript = '';
      let finalSent = false;

      rec.onstart = () => {
        setDictating(true);
        setInterimTurkish('');
      };

      rec.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const item = event.results[i];
          const text = item[0]?.transcript || '';
          if (item.isFinal) finalText += text;
          else interim += text;
        }
        const display = (finalText || interim).trim();
        latestTranscript = display;
        setInterimTurkish(display);
        setTextInput(display);

        if (finalText.trim() && !finalSent) {
          finalSent = true;
          const cleaned = finalText.trim();
          setInterimTurkish('');
          setTextInput('');
          setDictating(false);
          onSendTextCommand(cleaned);
        }
      };

      rec.onerror = (event) => {
        setDictating(false);
        setInterimTurkish('');
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setDictateError('Mikrofon izni verilmedi. Tarayıcı ayarlarından mikrofonu açın.');
        } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
          setDictateError('Türkçe ses algılanamadı, tekrar deneyin.');
        }
      };

      rec.onend = () => {
        setDictating(false);
        if (!finalSent && latestTranscript.trim()) {
          finalSent = true;
          const fallbackSend = latestTranscript.trim();
          setInterimTurkish('');
          setTextInput('');
          onSendTextCommand(fallbackSend);
        }
      };

      rec.start();
    } catch {
      setDictating(false);
      setDictateError('Türkçe dinleme başlatılamadı. Tekrar deneyin.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = textInput.trim();
    if (!val || isSendingText) return;
    if (dictating) stopTurkishDictation();
    onSendTextCommand(val);
    setTextInput('');
    setInterimTurkish('');
  };

  const statusText = dictating
    ? 'Türkçe dinleniyor (tr-TR) — cümleniz otomatik iletilir'
    : voiceStatus === 'connecting'
      ? 'Gemini Live bağlanıyor...'
      : voiceStatus === 'listening'
        ? 'Sizi dinliyorum — Türkçe konuşabilirsiniz'
        : voiceStatus === 'speaking'
          ? 'Gemini Live yanıtlıyor'
          : voiceStatus === 'error'
            ? 'Bağlantı sorunu · TR Konuş → İlet kullanabilirsiniz'
            : `Hazır · Konuşmak için mikrofon veya ${voiceKeyLabel}`;

  const orbScale = 1 + voiceLevel * 0.28;
  const shownError = dictateError || errorMessage;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 px-3 pb-3 sm:px-6 sm:pb-5 pointer-events-none"
      role="dialog"
      aria-label="Gemini Live Sesli Asistan"
    >
      <div
        className={`pointer-events-auto mx-auto max-w-4xl rounded-3xl border shadow-2xl backdrop-blur-xl overflow-hidden ${
          darkMode
            ? 'bg-[#0F151F]/95 border-white/15 text-slate-100'
            : 'bg-white/95 border-slate-300 text-slate-900'
        }`}
      >
        {/* Top strip */}
        <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (dictating) stopTurkishDictation();
                onToggleMic();
              }}
              className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors cursor-pointer ${
                voiceStatus === 'listening'
                  ? 'bg-sky-500 text-slate-950'
                  : voiceStatus === 'speaking'
                    ? 'bg-amber-400 text-slate-950'
                    : voiceStatus === 'connecting'
                      ? 'bg-sky-500/30 text-sky-300'
                      : darkMode
                        ? 'bg-white/10 hover:bg-white/16 text-slate-100'
                        : 'bg-slate-900 hover:bg-slate-800 text-white'
              }`}
              aria-label={
                voiceStatus === 'listening' || voiceStatus === 'speaking'
                  ? 'Canlı sesi kapat'
                  : 'Canlı sesi aç'
              }
              title="Gemini Live Canlı Ses"
            >
              {(voiceStatus === 'listening' || voiceStatus === 'speaking') && (
                <span
                  className={`absolute inset-0 rounded-full ${
                    voiceStatus === 'speaking' ? 'bg-amber-400/50' : 'bg-sky-400/50'
                  } ring-pulse`}
                />
              )}
              <span
                className="relative flex items-center justify-center transition-transform duration-100"
                style={{ transform: `scale(${voiceStatus === 'listening' ? orbScale : 1})` }}
              >
                {voiceStatus === 'idle' || voiceStatus === 'error' ? (
                  <Mic className="h-5 w-5" />
                ) : (
                  <MicOff className="h-5 w-5" />
                )}
              </span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold whitespace-nowrap">Gemini Live</p>
                <span className={`text-xs ${darkMode ? 'text-slate-400' : 'text-slate-500'}`}>·</span>
                <p
                  className={`truncate text-xs ${
                    dictating
                      ? 'text-emerald-400 font-semibold'
                      : voiceStatus === 'error'
                        ? 'text-rose-400'
                        : darkMode
                          ? 'text-slate-300'
                          : 'text-slate-600'
                  }`}
                >
                  {statusText}
                </p>
              </div>

              {/* Show what user spoke in Turkish AND assistant reply simultaneously */}
              {(interimTurkish || liveInputText) && (
                <p className="mt-0.5 truncate text-xs text-emerald-400 font-medium">
                  Siz (TR): &ldquo;{interimTurkish || liveInputText}&rdquo;
                </p>
              )}
              {liveOutputText && (
                <p className={`mt-0.5 truncate text-xs ${darkMode ? 'text-sky-300' : 'text-sky-700'}`}>
                  Asistan: {liveOutputText}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTurkishDictation}
              className={`min-h-[38px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                dictating
                  ? 'bg-emerald-500 text-slate-950'
                  : darkMode
                    ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/35'
                    : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300'
              }`}
              title="Türkçe konuştuklarınızı yazıya çevirip asistana otomatik iletir"
            >
              <AudioLines className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {dictating ? 'Dinliyor (TR)...' : 'TR Konuş → İlet'}
              </span>
              <span className="sm:hidden">{dictating ? 'TR...' : 'TR'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (dictating) stopTurkishDictation();
                onClose();
              }}
              className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-100 text-slate-600'
              }`}
              aria-label="Asistan panelini kapat"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* In-car DSP noise suppression bar */}
        <div
          className={`mx-5 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px] ${
            darkMode ? 'bg-black/25 border-white/10' : 'bg-slate-50 border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck
              className={`h-3.5 w-3.5 shrink-0 ${
                noiseMode === 'off'
                  ? darkMode
                    ? 'text-slate-500'
                    : 'text-slate-400'
                  : 'text-sky-400'
              }`}
            />
            <span className="font-semibold whitespace-nowrap">Gürültü Engelleme:</span>
            {voiceStatus === 'listening' && noiseMode !== 'off' && (
              <span
                className={`truncate font-medium ${
                  speechDetected
                    ? 'text-emerald-400'
                    : darkMode
                      ? 'text-slate-400'
                      : 'text-slate-500'
                }`}
              >
                {speechDetected ? '· Konuşma net algılanıyor' : '· Kabin gürültüsü filtreleniyor'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'high', label: 'Güçlü' },
                { id: 'normal', label: 'Dengeli' },
                { id: 'off', label: 'Kapalı' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onNoiseModeChange(opt.id)}
                className={`min-h-[26px] px-2.5 rounded-lg font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  noiseMode === opt.id
                    ? 'bg-sky-500 text-slate-950'
                    : darkMode
                      ? 'bg-white/[0.06] hover:bg-white/[0.12] text-slate-300'
                      : 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Error banner */}
        {shownError && (
          <div className="mx-5 mb-3 flex items-start gap-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{shownError}</span>
          </div>
        )}

        {/* Recent transcript / executed commands */}
        {logs.length > 0 && (
          <div className="mx-5 mb-3 max-h-36 overflow-y-auto ts10-scroll space-y-2 pr-1">
            {logs.slice(-5).map((entry) => (
              <div
                key={entry.id}
                className={`flex items-start gap-2 text-xs ${
                  entry.role === 'user'
                    ? darkMode
                      ? 'text-emerald-300'
                      : 'text-emerald-700'
                    : entry.role === 'action'
                      ? 'text-sky-400'
                      : darkMode
                        ? 'text-slate-100 font-medium'
                        : 'text-slate-900 font-medium'
                }`}
              >
                {entry.role === 'action' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-sky-400" />
                ) : (
                  <span
                    className={`font-mono text-[11px] shrink-0 mt-0.5 ${
                      darkMode ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    {entry.role === 'user' ? 'Siz' : 'AI'}
                  </span>
                )}
                <span className="leading-relaxed">{entry.text}</span>
              </div>
            ))}
          </div>
        )}

        {/* Direct typed command input + TR Dictation relay */}
        <form
          onSubmit={handleSubmit}
          className={`flex items-center gap-2 border-t px-4 py-3 ${
            darkMode ? 'border-white/10 bg-black/20' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Türkçe konuşun (TR Konuş → İlet) veya yazın..."
            className={`flex-1 min-h-[42px] bg-transparent px-2 text-sm focus:outline-none ${
              darkMode
                ? 'text-slate-100 placeholder:text-slate-500'
                : 'text-slate-900 placeholder:text-slate-400'
            }`}
          />
          <button
            type="submit"
            disabled={!textInput.trim() || isSendingText}
            className="min-h-[42px] px-4 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isSendingText ? 'İşleniyor...' : 'Gönder'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
