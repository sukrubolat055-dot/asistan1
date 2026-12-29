import React, { useState } from 'react';
import { Keyboard, RotateCcw, Copy, Check, Volume2, Smartphone } from 'lucide-react';
import type { SwcActionId, SwcBinding, VoiceOption } from '../types/ts10';
import { STEERING_WHEEL_HERO_IMG } from '../data/ts10Data';

interface SteeringSetupViewProps {
  darkMode: boolean;
  bindings: SwcBinding[];
  learningAction: SwcActionId | null;
  selectedVoice: string;
  voiceOptions: VoiceOption[];
  lastPressedKey: string | null;
  onStartLearn: (action: SwcActionId | null) => void;
  onResetBindings: () => void;
  onSelectVoice: (voiceId: string) => void;
}

export const SteeringSetupView: React.FC<SteeringSetupViewProps> = ({
  darkMode,
  bindings,
  learningAction,
  selectedVoice,
  voiceOptions,
  lastPressedKey,
  onStartLearn,
  onResetBindings,
  onSelectVoice,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const surface = darkMode
    ? 'bg-[#121821] border-white/[0.08] text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';

  const autoVoiceUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?voice=1`
      : 'https://uygulama-adresiniz/?voice=1';

  const macroDroidIntent = `Action: android.intent.action.VIEW\nData: ${autoVoiceUrl}\nPackage: com.android.chrome`;

  const copyText = (id: string, text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Banner */}
      <div className={`grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-2xl border ${surface}`}>
        <div className="lg:col-span-5 relative min-h-[190px] bg-slate-900">
          <img
            src={STEERING_WHEEL_HERO_IMG}
            alt="TS10 direksiyon tuşu yapılandırması"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex flex-col justify-end p-5">
            <p className="text-xs text-sky-300 font-medium">SWC · KeyStudy</p>
            <h2 className="text-xl font-semibold text-white">Direksiyon Tuş Öğrenme</h2>
          </div>
        </div>
        <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <p className="text-sm leading-relaxed">
              TS10 cihazınızdaki direksiyon kumandasını veya Bluetooth/USB HID tuşlarını doğrudan bu ekrandan eşleştirin.
              Bir satırdaki <span className="font-semibold text-sky-400">Tuş Öğren</span> düğmesine basıp ardından direksiyon tuşuna basın.
            </p>
            {lastPressedKey && (
              <p className={`text-xs font-mono ${muted}`}>
                Son algılanan tuş kodu: <span className="text-sky-400">{lastPressedKey}</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
            <div>
              <p className="text-xs font-medium">Gemini Live Asistan Sesi</p>
              <p className={`text-xs ${muted}`}>Sesli yanıt verirken kullanılacak ses tonu</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {voiceOptions.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectVoice(v.id)}
                  className={`min-h-[36px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    selectedVoice === v.id
                      ? 'bg-sky-500 text-slate-950 font-semibold'
                      : darkMode
                        ? 'bg-white/[0.05] hover:bg-white/[0.11] text-slate-300'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                  title={v.tone}
                >
                  <Volume2 className="h-3 w-3" />
                  <span>{v.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* SWC Key Mapping Table */}
      <div className={`rounded-2xl border p-5 ${surface}`}>
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-5 w-5 text-sky-400" />
            <div>
              <h3 className="text-base font-semibold">Tuş Atamaları</h3>
              <p className={`text-xs ${muted}`}>Ayarlar cihazınızda otomatik olarak saklanır</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onResetBindings}
            className={`min-h-[40px] px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              darkMode
                ? 'bg-white/[0.06] hover:bg-white/[0.12] text-slate-200'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Varsayılana Sıfırla</span>
          </button>
        </div>

        <div className={`divide-y ${darkMode ? 'divide-white/[0.07]' : 'divide-slate-200'}`}>
          {bindings.map((b) => {
            const isLearning = learningAction === b.action;
            return (
              <div
                key={b.action}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{b.label}</p>
                  <p className={`text-xs ${muted}`}>{b.description}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`font-mono text-xs px-3 py-1.5 rounded-lg border ${
                      darkMode
                        ? 'bg-[#0A0D12] border-white/10 text-slate-200'
                        : 'bg-slate-50 border-slate-300 text-slate-800'
                    }`}
                  >
                    {b.keyLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartLearn(isLearning ? null : b.action)}
                    className={`min-h-[40px] min-w-[112px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      isLearning
                        ? 'bg-amber-400 text-slate-950'
                        : darkMode
                          ? 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-300'
                          : 'bg-sky-100 hover:bg-sky-200 text-sky-800'
                    }`}
                  >
                    {isLearning ? 'Tuşa Basın...' : 'Tuş Öğren'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Real TS10 Android Integration Guide */}
      <div className={`rounded-2xl border p-6 space-y-5 ${surface}`}>
        <div className="flex items-center gap-2.5">
          <Smartphone className="h-5 w-5 text-amber-400" />
          <div>
            <h3 className="text-base font-semibold">Gerçek TS10 Cihazda Kurulum Rehberi</h3>
            <p className={`text-xs ${muted}`}>
              Direksiyon tuşunuzun bu ekranı ve mikrofonu doğrudan açması için 3 kısa adım
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className={`rounded-xl border p-4 space-y-2 ${darkMode ? 'bg-white/[0.02] border-white/[0.07]' : 'bg-slate-50 border-slate-200'}`}>
            <p className="text-xs font-semibold text-sky-400">01. TS10 SWC Ayarı</p>
            <p className="text-sm font-medium">Direksiyon Tuşunu Atayın</p>
            <p className={`text-xs leading-relaxed ${muted}`}>
              Ayarlar → Araç Ayarları → Direksiyon Öğrenme (SWC / KeyStudy) bölümüne girin. Konuşma tuşunu{' '}
              <strong className="text-slate-200">Sesli Asistan (Voice)</strong> veya{' '}
              <strong className="text-slate-200">Kısa Yol Uygulaması</strong> olarak kaydedin.
            </p>
          </div>

          <div className={`rounded-xl border p-4 space-y-2 ${darkMode ? 'bg-white/[0.02] border-white/[0.07]' : 'bg-slate-50 border-slate-200'}`}>
            <p className="text-xs font-semibold text-sky-400">02. Otomatik Başlatma Linki</p>
            <p className="text-sm font-medium">Tek Dokunuşla Canlı Mod</p>
            <p className={`text-xs leading-relaxed ${muted}`}>
              MacroDroid veya Tasker üzerinden direksiyon tuşuna (KeyEvent Voice / Media Button) basıldığında aşağıdaki adresi açtırın;{' '}
              <code className="font-mono text-sky-400">?voice=1</code> parametresi Gemini Live mikrofonunu otomatik başlatır.
            </p>
          </div>

          <div className={`rounded-xl border p-4 space-y-2 ${darkMode ? 'bg-white/[0.02] border-white/[0.07]' : 'bg-slate-50 border-slate-200'}`}>
            <p className="text-xs font-semibold text-sky-400">03. Ana Ekrana Sabitle</p>
            <p className="text-sm font-medium">Tam Ekran Araç Modu</p>
            <p className={`text-xs leading-relaxed ${muted}`}>
              TS10 Chrome tarayıcısında menüden <strong className="text-slate-200">Ana ekrana ekle</strong> seçeneğini seçin ve mikrofon iznine sürekli izin verin.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={`rounded-xl border p-3.5 ${darkMode ? 'bg-[#0A0D12] border-white/10' : 'bg-slate-50 border-slate-200'}`}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className={`text-xs font-medium ${muted}`}>Otomatik Dinleme Bağlantısı</span>
              <button
                type="button"
                onClick={() => copyText('url', autoVoiceUrl)}
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                {copiedId === 'url' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === 'url' ? 'Kopyalandı' : 'Kopyala'}</span>
              </button>
            </div>
            <p className="font-mono text-xs break-all select-all">{autoVoiceUrl}</p>
          </div>

          <div className={`rounded-xl border p-3.5 ${darkMode ? 'bg-[#0A0D12] border-white/10' : 'bg-slate-50 border-slate-200'}`}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className={`text-xs font-medium ${muted}`}>MacroDroid / Tasker Intent Örneği</span>
              <button
                type="button"
                onClick={() => copyText('intent', macroDroidIntent)}
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300 cursor-pointer"
              >
                {copiedId === 'intent' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedId === 'intent' ? 'Kopyalandı' : 'Kopyala'}</span>
              </button>
            </div>
            <pre className="font-mono text-[11px] whitespace-pre-wrap break-all select-all">{macroDroidIntent}</pre>
          </div>
        </div>
      </div>
    </div>
  );
};
