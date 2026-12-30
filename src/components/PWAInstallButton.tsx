import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  Maximize2,
  Minimize2,
  MonitorSmartphone,
  Package,
  Smartphone,
  X,
} from 'lucide-react';
import type { Ts10ThemeConfig } from '../types/ts10';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  theme: Ts10ThemeConfig;
  onNotify?: (message: string) => void;
}

export function PWAInstallButton({ theme, onNotify }: PWAInstallButtonProps) {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isFullscreen,
    promptInstall,
    toggleFullscreen,
  } = usePWAInstall();

  const [guideOpen, setGuideOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [apkUrl, setApkUrl] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.location.origin.replace('//ais-dev-', '//ais-pre-');
  });
  const [isBuildingApk, setIsBuildingApk] = useState(false);
  const [apkError, setApkError] = useState<string | null>(null);

  const launchUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const handlePrimaryClick = async () => {
    if (isInstallable) {
      const ok = await promptInstall();
      if (ok) {
        onNotify?.('TS10 Launcher yüklendi');
      }
      return;
    }
    setGuideOpen(true);
  };

  const handleGenerateApk = async () => {
    const target = apkUrl.trim();
    if (!target) {
      setApkError('Lütfen yayınlanmış HTTPS uygulama adresini girin.');
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(target);
    } catch {
      setApkError('Geçerli bir https:// uygulama adresi girin.');
      return;
    }
    if (parsed.protocol !== 'https:') {
      setApkError('APK oluşturmak için HTTPS ile başlayan yayınlanmış bir adres gereklidir.');
      return;
    }
    if (parsed.hostname.startsWith('ais-dev-')) {
      setApkError(
        'Önizleme (ais-dev) adresi oturum açma gerektirir. Önce Publish / Yayınla ile yayına alıp herkese açık HTTPS adresini girin.'
      );
      return;
    }

    setApkError(null);
    setIsBuildingApk(true);
    try {
      const res = await fetch('/api/package/ts10-launcher.apk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: parsed.origin }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setApkError(
          data.error || 'APK oluşturulamadı. Önce uygulamayı yayına alıp tekrar deneyin.'
        );
        return;
      }
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = 'TS10-Gemini-Live-Launcher-APK.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
      onNotify?.('İmzalı Android APK paketi indirildi');
    } catch {
      setApkError('APK servisine bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setIsBuildingApk(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!launchUrl) return;
    try {
      await navigator.clipboard.writeText(launchUrl);
      setCopied(true);
      onNotify?.('Launcher adresi kopyalandı');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      onNotify?.('Adres kopyalanamadı, manuel seçebilirsiniz');
    }
  };

  const handleFullscreenClick = async () => {
    const active = await toggleFullscreen();
    if (active) {
      onNotify?.('Tam ekran moduna geçildi');
    }
  };

  return (
    <>
      <div className="flex items-center gap-1.5">
        {/* Quick Fullscreen button for TS10 cockpit */}
        <button
          type="button"
          onClick={() => void handleFullscreenClick()}
          className={`min-h-[30px] w-[30px] rounded-lg inline-flex items-center justify-center border transition-colors cursor-pointer ${theme.borderClass} ${
            theme.isDark ? 'bg-white/[0.04] hover:bg-white/[0.1]' : 'bg-slate-100 hover:bg-slate-200'
          }`}
          title={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran launcher modu'}
          aria-label={isFullscreen ? 'Tam ekrandan çık' : 'Tam ekran modu'}
        >
          {isFullscreen ? (
            <Minimize2 className="h-3.5 w-3.5" style={{ color: theme.accentHex }} />
          ) : (
            <Maximize2 className="h-3.5 w-3.5" />
          )}
        </button>

        {/* Install / TS10 Launcher Guide button */}
        <button
          type="button"
          onClick={() => void handlePrimaryClick()}
          className={`min-h-[30px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer border transition-colors ${
            isInstalled
              ? `${theme.borderClass} ${
                  theme.isDark ? 'bg-white/[0.04] hover:bg-white/[0.1]' : 'bg-slate-100 hover:bg-slate-200'
                }`
              : `${theme.accentSoft} border`
          }`}
          aria-label={isInstalled ? 'TS10 Launcher Kurulum Bilgisi' : 'TS10 Launcher Olarak Yükle'}
          title={isInstalled ? 'Yüklü Launcher & Ayarlar' : 'TS10 cihaza yükle'}
        >
          {isInstalled ? (
            <MonitorSmartphone className="h-3.5 w-3.5" style={{ color: theme.accentHex }} />
          ) : (
            <Download className="h-3.5 w-3.5" style={{ color: theme.accentHex }} />
          )}
          <span className="hidden sm:inline">
            {isInstalled ? 'Launcher' : isInstallable ? 'Yükle' : 'TS10 Kur'}
          </span>
        </button>
      </div>

      {/* TS10 Android Multimedia Launcher Installation Guide Modal */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ts10-launcher-title"
          onClick={() => setGuideOpen(false)}
        >
          <div
            className={`w-full max-w-xl rounded-3xl border shadow-2xl overflow-hidden ${theme.chromeBg} ${theme.borderClass} ${theme.textPrimary}`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className={`flex items-center justify-between gap-3 px-5 py-4 border-b ${theme.borderClass}`}>
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/pwa-192x192.png"
                  alt="TS10 Live simgesi"
                  className="h-11 w-11 rounded-2xl border border-white/10 shrink-0"
                />
                <div className="min-w-0">
                  <h2 id="ts10-launcher-title" className="font-display text-base font-bold truncate">
                    TS10 Araç Launcher Kurulumu
                  </h2>
                  <p className={`text-xs truncate ${theme.textMuted}`}>
                    Tam ekran, yatay ekran kilidi ve çevrimdışı önbellek hazır
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className={`h-9 w-9 rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                  theme.isDark ? 'hover:bg-white/[0.1]' : 'hover:bg-slate-200'
                }`}
                aria-label="Kapat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto ts10-scroll">
              {/* Install URL copy box */}
              <div
                className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${theme.surfaceBg} ${theme.borderClass}`}
              >
                <div className="min-w-0">
                  <p className={`text-[11px] font-semibold uppercase tracking-wide ${theme.textMuted}`}>
                    TS10 Başlangıç Adresi
                  </p>
                  <p className="font-mono text-xs truncate mt-0.5">{launchUrl}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className={`min-h-[36px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold shrink-0 cursor-pointer border transition-colors ${theme.accentSoft} border`}
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Kopyalandı' : 'Kopyala'}</span>
                </button>
              </div>

              {/* Status badge / Quick actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (isInstallable) {
                      void promptInstall();
                    }
                  }}
                  disabled={!isInstallable}
                  className={`min-h-[46px] rounded-2xl px-4 inline-flex items-center justify-center gap-2 text-xs font-bold transition-colors ${
                    isInstallable
                      ? `${theme.accentBg} ${theme.accentButtonText} cursor-pointer`
                      : `border ${theme.borderClass} ${theme.textMuted} opacity-65 cursor-default`
                  }`}
                >
                  <Download className="h-4 w-4" />
                  <span>
                    {isInstalled
                      ? 'Uygulama Zaten Yüklü'
                      : isInstallable
                        ? 'Şimdi Yükle (PWA)'
                        : 'Tarayıcı Menüsünden Yükle'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleFullscreenClick()}
                  className={`min-h-[46px] rounded-2xl px-4 inline-flex items-center justify-center gap-2 text-xs font-bold border transition-colors cursor-pointer ${theme.borderClass} ${
                    theme.isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
                  }`}
                >
                  {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                  <span>{isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran Aç'}</span>
                </button>
              </div>

              {/* Step 1: Android TS10 .APK Builder (Primary) */}
              <div className={`rounded-2xl border p-4 space-y-3 ${theme.surfaceBg} ${theme.borderClass}`}>
                <div className="flex items-center gap-2">
                  <Package className="h-4 w-4 shrink-0" style={{ color: theme.accentHex }} />
                  <h3 className="text-sm font-bold">Android TS10 .APK Paketi Oluştur</h3>
                </div>
                <p className={`text-xs leading-relaxed ${theme.textMuted}`}>
                  Uygulamayı yayınladıktan (Publish) sonra aşağıdaki alana{' '}
                  <strong className={theme.textPrimary}>herkese açık HTTPS adresini</strong> girip tek
                  tıkla imzalı <strong className={theme.textPrimary}>TS10 Live .APK</strong> paketini
                  indirebilirsiniz.
                </p>

                <input
                  type="url"
                  value={apkUrl}
                  onChange={(e) => {
                    setApkUrl(e.target.value);
                    if (apkError) setApkError(null);
                  }}
                  placeholder="https://uygulama-adresiniz..."
                  className={`w-full min-h-[38px] rounded-xl border px-3 font-mono text-xs outline-none ${theme.borderClass} ${
                    theme.isDark
                      ? 'bg-black/30 text-white placeholder:text-slate-500'
                      : 'bg-white text-slate-900 placeholder:text-slate-400'
                  }`}
                />

                {apkError && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] leading-relaxed text-amber-300 flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
                    <span>{apkError}</span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleGenerateApk()}
                  disabled={isBuildingApk}
                  className={`min-h-[44px] w-full rounded-xl px-4 inline-flex items-center justify-center gap-2 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${theme.accentBg} ${theme.accentButtonText}`}
                >
                  {isBuildingApk ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>İmzalı .APK oluşturuluyor (20-40 sn)...</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" />
                      <span>İmzalı Android .APK Oluştur ve İndir</span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <a
                    href="/api/package/ts10-android-launcher.tar.gz"
                    download="ts10-android-launcher-apk-kit.tar.gz"
                    onClick={() => onNotify?.('Android HOME Launcher projesi indiriliyor...')}
                    className={`min-h-[38px] rounded-xl px-3 inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold border transition-colors ${theme.borderClass} ${
                      theme.isDark ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
                    }`}
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accentHex }} />
                    <span>HOME Launcher Kaynak (.tar.gz)</span>
                  </a>
                  <a
                    href="/api/package/ts10-launcher.ipk"
                    download="ts10-gemini-live-launcher_1.0.0_all.ipk"
                    onClick={() => onNotify?.('IPK paketi indiriliyor...')}
                    className={`min-h-[38px] rounded-xl px-3 inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold border transition-colors ${theme.borderClass} ${
                      theme.isDark ? 'bg-white/[0.04] hover:bg-white/[0.1]' : 'bg-slate-50 hover:bg-slate-200'
                    }`}
                  >
                    <Download className="h-3.5 w-3.5 shrink-0" />
                    <span>.IPK Paketi (Linux / webOS)</span>
                  </a>
                </div>

                <a
                  href="https://www.pwabuilder.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`min-h-[34px] w-full rounded-xl px-3 inline-flex items-center justify-center gap-1.5 text-[11px] font-medium border transition-colors ${theme.borderClass} ${theme.textMuted} hover:opacity-90`}
                >
                  <ExternalLink className="h-3 w-3 shrink-0" />
                  <span>Alternatif: PWABuilder sitesinde manuel .APK oluştur</span>
                </a>
              </div>

              {/* Step 2: Chrome / TS10 direct install */}
              <div className={`rounded-2xl border p-4 space-y-2 ${theme.surfaceBg} ${theme.borderClass}`}>
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 shrink-0" style={{ color: theme.accentHex }} />
                  <h3 className="text-sm font-bold">1. TS10 Chrome ile Uygulama Olarak Yükle</h3>
                </div>
                <ol className={`text-xs space-y-1.5 list-decimal list-inside leading-relaxed ${theme.textMuted}`}>
                  <li>Yukarıdaki başlangıç adresini TS10 cihazdaki Chrome tarayıcısında açın.</li>
                  <li>
                    Sağ üst <strong className={theme.textPrimary}>⋮ menü → Uygulamayı yükle</strong> veya{' '}
                    <strong className={theme.textPrimary}>Ana ekrana ekle</strong> seçeneğine dokunun.
                  </li>
                  <li>Simge üzerinden açıldığında adres çubuğu olmadan yatay tam ekran çalışır.</li>
                </ol>
              </div>

              {/* Step 3: True Default Android Home Launcher */}
              <div className={`rounded-2xl border p-4 space-y-2 ${theme.surfaceBg} ${theme.borderClass}`}>
                <div className="flex items-center gap-2">
                  <MonitorSmartphone className="h-4 w-4 shrink-0" style={{ color: theme.accentHex }} />
                  <h3 className="text-sm font-bold">2. Varsayılan Araç Launcher (HOME) Yapma</h3>
                </div>
                <ol className={`text-xs space-y-1.5 list-decimal list-inside leading-relaxed ${theme.textMuted}`}>
                  <li>
                    TS10 cihazda kontak açıldığında otomatik başlaması için{' '}
                    <strong className={theme.textPrimary}>Android APK Projesi</strong> ile derlenen
                    uygulamayı veya <strong className={theme.textPrimary}>Fully Kiosk Browser</strong> kurun.
                  </li>
                  <li>
                    <strong className={theme.textPrimary}>Start URL</strong> alanına yukarıdaki adresi yapıştırıp
                    tam ekran / yatay kilit ayarını açın.
                  </li>
                  <li>
                    Android <strong className={theme.textPrimary}>Ayarlar → Varsayılan Uygulamalar → Ana Ekran (Launcher)</strong>{' '}
                    kısmından bu uygulamayı seçin.
                  </li>
                </ol>
              </div>

              {/* Step 3: iOS tip if opened on iPhone/iPad */}
              {isIOS && (
                <div className={`rounded-2xl border p-4 space-y-1.5 ${theme.surfaceBg} ${theme.borderClass}`}>
                  <h3 className="text-sm font-bold">iPhone / iPad (Safari)</h3>
                  <p className={`text-xs leading-relaxed ${theme.textMuted}`}>
                    Alt araç çubuğundaki <strong className={theme.textPrimary}>Paylaş</strong> simgesine basıp{' '}
                    <strong className={theme.textPrimary}>Ana Ekrana Ekle</strong> seçeneğini kullanın.
                  </p>
                </div>
              )}

              {/* Shortcuts overview */}
              <div className={`text-[11px] leading-relaxed ${theme.textMuted}`}>
                Hızlı kısayollar dahil: <span className={theme.textPrimary}>Sesli Asistan (/?voice=1)</span> ·{' '}
                <span className={theme.textPrimary}>Navigasyon</span> ·{' '}
                <span className={theme.textPrimary}>YouTube Müzik</span> ·{' '}
                <span className={theme.textPrimary}>OBD & Yakıt</span>.
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
