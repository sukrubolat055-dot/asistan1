import { execFile } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

const PKG_NAME = 'ts10-gemini-live-launcher';
const PKG_VERSION = '1.0.0';
const ANDROID_PKG_ID = 'com.ts10.geminilive.launcher';

function resolveBaseUrl(requestOrigin?: string): string {
  const cleaned = (requestOrigin || '').trim().replace(/\/+$/, '');
  if (cleaned.startsWith('https://') || cleaned.startsWith('http://')) {
    return cleaned;
  }
  return 'https://ais-pre-skaee2lhsjxretkoaguwsv-781172855765.europe-west3.run.app';
}

export class ApkPreflightError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApkPreflightError';
  }
}

export interface CloudApkResult {
  buffer: Buffer;
  filename: string;
}

/**
 * Generates a real signed Android `.apk` package (inside PWABuilder's official ZIP containing
 * `.apk`, `.aab`, `signing.keystore`, and `assetlinks.json`) via PWABuilder CloudAPK.
 * Requires the target HTTPS URL to be publicly reachable (e.g. after publishing the app).
 */
export async function buildCloudApk(rawUrl?: string): Promise<CloudApkResult> {
  const baseUrl = resolveBaseUrl(rawUrl);
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new ApkPreflightError('Geçerli bir https:// uygulama adresi girin.');
  }
  if (parsed.protocol !== 'https:') {
    throw new ApkPreflightError('APK oluşturmak için HTTPS ile başlayan yayınlanmış bir adres gereklidir.');
  }
  if (parsed.hostname.startsWith('ais-dev-')) {
    throw new ApkPreflightError(
      'Önizleme (ais-dev) adresi oturum açma gerektirir. Önce uygulamayı Publish / Yayınla ile yayına alıp herkese açık adresi girin.'
    );
  }

  const manifestUrl = `${parsed.origin}/manifest.webmanifest`;
  const iconUrl = `${parsed.origin}/pwa-512x512.png`;
  const maskableIconUrl = `${parsed.origin}/pwa-maskable-512x512.png`;

  // Preflight check so users get a fast, clear Turkish error if the app isn't published yet
  try {
    const check = await fetch(manifestUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(7000),
    });
    if (!check.ok) {
      throw new ApkPreflightError(
        `Yayınlanmış adres dışarıdan erişilemiyor (${check.status}). Önce uygulamayı Publish / Yayınla ile yayına alıp tekrar deneyin.`
      );
    }
    const contentType = check.headers.get('content-type') || '';
    if (contentType.includes('text/html')) {
      throw new ApkPreflightError(
        'Bu adres oturum açma sayfasına yönlendiriyor. Lütfen herkesin erişebildiği yayınlanmış uygulama adresini girin.'
      );
    }
  } catch (err) {
    if (err instanceof ApkPreflightError) throw err;
    throw new ApkPreflightError(
      'Belirtilen adresteki manifest dosyasına ulaşılamadı. Önce uygulamayı yayına alıp tekrar deneyin.'
    );
  }

  const payload = {
    additionalTrustedOrigins: [],
    appVersion: PKG_VERSION,
    appVersionCode: 1,
    backgroundColor: '#050B17',
    display: 'standalone',
    enableSiteSettingsShortcut: true,
    enableNotifications: true,
    includeSourceCode: false,
    fallbackType: 'webview',
    features: {
      locationDelegation: { enabled: true },
      playBilling: { enabled: false },
    },
    host: parsed.host,
    iconUrl,
    maskableIconUrl,
    launcherName: 'TS10 Live',
    name: 'TS10 Gemini Live Launcher',
    navigationColor: '#0A0D12',
    navigationColorDark: '#0A0D12',
    navigationDividerColor: '#1E293B',
    navigationDividerColorDark: '#1E293B',
    orientation: 'landscape',
    packageId: ANDROID_PKG_ID,
    pwaUrl: `${parsed.origin}/`,
    shortcuts: [
      {
        name: 'Sesli Asistan',
        short_name: 'Sesli',
        url: '/?voice=1',
        icons: [{ src: `${parsed.origin}/pwa-192x192.png`, sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'Navigasyon',
        short_name: 'Harita',
        url: '/?screen=navigation',
        icons: [{ src: `${parsed.origin}/pwa-192x192.png`, sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'YouTube Müzik',
        short_name: 'YT Müzik',
        url: '/?screen=youtube_music',
        icons: [{ src: `${parsed.origin}/pwa-192x192.png`, sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'OBD & Yakıt',
        short_name: 'OBD',
        url: '/?screen=vehicle',
        icons: [{ src: `${parsed.origin}/pwa-192x192.png`, sizes: '192x192', type: 'image/png' }],
      },
    ],
    signingMode: 'new',
    signing: {
      file: null,
      alias: 'ts10launcher',
      fullName: 'TS10 Gemini Live Launcher',
      organization: 'TS10 Live',
      organizationalUnit: 'Automotive',
      countryCode: 'TR',
      keyPassword: crypto.randomBytes(12).toString('hex'),
      storePassword: crypto.randomBytes(12).toString('hex'),
    },
    splashScreenFadeOutDuration: 250,
    startUrl: '/',
    themeColor: '#0A0D12',
    themeColorDark: '#0A0D12',
    webManifestUrl: manifestUrl,
  };

  const resp = await fetch('https://pwabuilder-cloudapk.azurewebsites.net/generateAppPackage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(90000),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(
      `APK derleme servisi hata döndürdü (${resp.status}). ${errText.slice(0, 140)}`.trim()
    );
  }

  const arrayBuf = await resp.arrayBuffer();
  return {
    buffer: Buffer.from(arrayBuf),
    filename: 'TS10-Gemini-Live-Launcher-APK.zip',
  };
}

function safeCopy(src: string, dest: string): void {
  if (fs.existsSync(src)) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

/**
 * Generates a real, spec-compliant opkg/Debian-style `.ipk` package (`ar` archive with
 * `debian-binary`, `control.tar.gz`, and `data.tar.gz`) containing the TS10 launcher
 * web assets, desktop launcher entry, and webOS appinfo.json metadata.
 */
export async function buildIpkPackage(
  projectRoot: string,
  launchOrigin?: string
): Promise<Buffer> {
  const appUrl = resolveBaseUrl(launchOrigin);
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ts10-ipk-'));

  try {
    const controlDir = path.join(workDir, 'control');
    const dataDir = path.join(workDir, 'data');
    const outDir = path.join(workDir, 'out');
    const appDir = path.join(dataDir, 'usr', 'share', PKG_NAME);
    const desktopDir = path.join(dataDir, 'usr', 'share', 'applications');
    const webosDir = path.join(dataDir, 'usr', 'palm', 'applications', ANDROID_PKG_ID);
    const binDir = path.join(dataDir, 'usr', 'bin');

    fs.mkdirSync(controlDir, { recursive: true });
    fs.mkdirSync(appDir, { recursive: true });
    fs.mkdirSync(desktopDir, { recursive: true });
    fs.mkdirSync(webosDir, { recursive: true });
    fs.mkdirSync(binDir, { recursive: true });
    fs.mkdirSync(outDir, { recursive: true });

    // debian-binary
    const debianBinaryPath = path.join(outDir, 'debian-binary');
    fs.writeFileSync(debianBinaryPath, '2.0\n', 'utf8');

    // Control metadata (opkg / IPK standard)
    const controlText = [
      `Package: ${PKG_NAME}`,
      `Version: ${PKG_VERSION}`,
      'Section: utils',
      'Priority: optional',
      'Architecture: all',
      'Maintainer: TS10 Live <launcher@ts10.local>',
      'Description: TS10 Gemini Live Arac Multimedya Launcher',
      ' Yatay tam ekran TS10 kokpit arayuzu, Gemini Live sesli asistan,',
      ' muzik/YouTube Muzik ekolayzer, navigasyon, OBD-II ve yakit kontrol.',
      ' NOT: Android TS10 cihazlar .apk kullanir; bu .ipk OpenWrt/Linux/webOS icindir.',
      '',
    ].join('\n');
    fs.writeFileSync(path.join(controlDir, 'control'), controlText, 'utf8');

    const postinst = [
      '#!/bin/sh',
      'echo "TS10 Gemini Live Launcher kuruldu."',
      `echo "Baslangic URL: ${appUrl}"`,
      'exit 0',
      '',
    ].join('\n');
    const postinstPath = path.join(controlDir, 'postinst');
    fs.writeFileSync(postinstPath, postinst, { encoding: 'utf8', mode: 0o755 });

    // Copy launcher icon & web manifest assets
    const publicDir = path.join(projectRoot, 'public');
    const distDir = path.join(projectRoot, 'dist');
    const assetsToCopy = [
      'icon.svg',
      'pwa-192x192.png',
      'pwa-512x512.png',
      'pwa-maskable-512x512.png',
      'apple-touch-icon.png',
    ];
    for (const file of assetsToCopy) {
      safeCopy(path.join(publicDir, file), path.join(appDir, file));
    }
    safeCopy(path.join(distDir, 'manifest.webmanifest'), path.join(appDir, 'manifest.webmanifest'));
    safeCopy(path.join(projectRoot, 'twa-manifest.json'), path.join(appDir, 'twa-manifest.json'));

    // Redirect/launch HTML for local offline shell opening
    const launcherHtml = `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>TS10 Gemini Live Launcher</title>
  <meta http-equiv="refresh" content="0;url=${appUrl}" />
  <style>
    body { margin:0; height:100vh; display:flex; align-items:center; justify-content:center;
      background:#050B17; color:#F1F5F9; font-family:system-ui,sans-serif; text-align:center; }
    a { color:#38BDF8; font-weight:700; }
  </style>
</head>
<body>
  <div>
    <img src="./pwa-192x192.png" width="96" height="96" alt="TS10 Live" style="border-radius:22px" />
    <h2>TS10 Gemini Live Launcher</h2>
    <p>Başlatılıyor... Açılmazsa <a href="${appUrl}">buraya dokunun</a>.</p>
  </div>
</body>
</html>
`;
    fs.writeFileSync(path.join(appDir, 'index.html'), launcherHtml, 'utf8');

    // webOS appinfo.json + icon
    const appInfo = {
      id: ANDROID_PKG_ID,
      version: PKG_VERSION,
      vendor: 'TS10 Live',
      type: 'web',
      main: 'index.html',
      title: 'TS10 Live Launcher',
      icon: 'pwa-192x192.png',
      largeIcon: 'pwa-512x512.png',
      bgColor: '#050B17',
    };
    fs.writeFileSync(path.join(webosDir, 'appinfo.json'), JSON.stringify(appInfo, null, 2), 'utf8');
    safeCopy(path.join(publicDir, 'pwa-192x192.png'), path.join(webosDir, 'pwa-192x192.png'));
    safeCopy(path.join(publicDir, 'pwa-512x512.png'), path.join(webosDir, 'pwa-512x512.png'));
    fs.writeFileSync(path.join(webosDir, 'index.html'), launcherHtml, 'utf8');

    // Linux .desktop entry
    const desktopEntry = [
      '[Desktop Entry]',
      'Type=Application',
      'Name=TS10 Gemini Live Launcher',
      'Comment=TS10 arac multimedya ve Gemini Live sesli asistan arayuzu',
      `Exec=/usr/bin/${PKG_NAME}`,
      `Icon=/usr/share/${PKG_NAME}/pwa-192x192.png`,
      'Terminal=false',
      'Categories=AudioVideo;Utility;',
      '',
    ].join('\n');
    fs.writeFileSync(path.join(desktopDir, `${PKG_NAME}.desktop`), desktopEntry, 'utf8');

    // Launcher shell script
    const binScript = [
      '#!/bin/sh',
      `URL="${appUrl}"`,
      'if command -v chromium >/dev/null 2>&1; then',
      '  exec chromium --kiosk --app="$URL"',
      'elif command -v google-chrome >/dev/null 2>&1; then',
      '  exec google-chrome --kiosk --app="$URL"',
      'elif command -v xdg-open >/dev/null 2>&1; then',
      '  exec xdg-open "$URL"',
      'else',
      '  echo "TS10 Launcher URL: $URL"',
      'fi',
      '',
    ].join('\n');
    const binPath = path.join(binDir, PKG_NAME);
    fs.writeFileSync(binPath, binScript, { encoding: 'utf8', mode: 0o755 });

    // README
    const readme = [
      'TS10 Gemini Live Launcher - IPK Paketi',
      '======================================',
      '',
      'ONEMLI BILGI:',
      '- Android TS10 arac multimedya cihazlari .ipk DEGIL, .apk dosyasi yukler.',
      '- Bu .ipk dosyasi opkg tabanli Linux / OpenWrt / webOS ekranlar icin gecerli bir pakettir.',
      '',
      'Android TS10 icin APK olusturmak uzere:',
      '1. Uygulamadaki "TS10 Kur" penceresinden "Android APK Projesi Indir" secenegini kullanin.',
      `2. Veya https://www.pwabuilder.com adresine gidip su URL\'yi yapistirin: ${appUrl}`,
      '   -> "Package for Stores" -> Android -> APK indirin.',
      '',
    ].join('\n');
    fs.writeFileSync(path.join(appDir, 'README-KURULUM.txt'), readme, 'utf8');

    // Build control.tar.gz and data.tar.gz
    const controlTar = path.join(outDir, 'control.tar.gz');
    const dataTar = path.join(outDir, 'data.tar.gz');
    await execFileAsync('tar', ['-czf', controlTar, '-C', controlDir, '.']);
    await execFileAsync('tar', ['-czf', dataTar, '-C', dataDir, '.']);

    // Assemble standard ar archive (.ipk)
    const ipkPath = path.join(outDir, `${PKG_NAME}_${PKG_VERSION}_all.ipk`);
    await execFileAsync('ar', ['rcs', ipkPath, debianBinaryPath, controlTar, dataTar]);

    return fs.readFileSync(ipkPath);
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

/**
 * Generates a ready-to-compile Android TS10 HOME Launcher project tarball (`.tar.gz`)
 * configured with HOME intent filter, landscape fullscreen immersive mode, mic/GPS/BLE
 * WebView permissions, and steering-wheel key forwarding.
 */
export async function buildAndroidLauncherKit(
  projectRoot: string,
  launchOrigin?: string
): Promise<Buffer> {
  const appUrl = resolveBaseUrl(launchOrigin);
  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ts10-apk-kit-'));

  try {
    const kitDir = path.join(workDir, 'ts10-android-launcher');
    const mainDir = path.join(kitDir, 'app', 'src', 'main');
    const javaDir = path.join(mainDir, 'java', 'com', 'ts10', 'geminilive', 'launcher');
    const resMipmap = path.join(mainDir, 'res', 'mipmap-xxxhdpi');
    const resValues = path.join(mainDir, 'res', 'values');

    fs.mkdirSync(javaDir, { recursive: true });
    fs.mkdirSync(resMipmap, { recursive: true });
    fs.mkdirSync(resValues, { recursive: true });

    // Copy launcher icon & twa-manifest.json
    safeCopy(
      path.join(projectRoot, 'public', 'pwa-512x512.png'),
      path.join(resMipmap, 'ic_launcher.png')
    );
    safeCopy(
      path.join(projectRoot, 'twa-manifest.json'),
      path.join(kitDir, 'twa-manifest.json')
    );

    fs.writeFileSync(
      path.join(kitDir, 'settings.gradle.kts'),
      `pluginManagement {
  repositories {
    google()
    mavenCentral()
    gradlePluginPortal()
  }
}
dependencyResolutionManagement {
  repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
  repositories {
    google()
    mavenCentral()
  }
}
rootProject.name = "TS10GeminiLiveLauncher"
include(":app")
`,
      'utf8'
    );

    fs.writeFileSync(
      path.join(kitDir, 'build.gradle.kts'),
      `plugins {
  id("com.android.application") version "8.7.2" apply false
  id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`,
      'utf8'
    );

    fs.writeFileSync(
      path.join(kitDir, 'app', 'build.gradle.kts'),
      `plugins {
  id("com.android.application")
  id("org.jetbrains.kotlin.android")
}

android {
  namespace = "${ANDROID_PKG_ID}"
  compileSdk = 35

  defaultConfig {
    applicationId = "${ANDROID_PKG_ID}"
    minSdk = 26
    targetSdk = 35
    versionCode = 1
    versionName = "${PKG_VERSION}"
  }

  buildTypes {
    release {
      isMinifyEnabled = false
    }
  }
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
  kotlinOptions {
    jvmTarget = "17"
  }
}

dependencies {
  implementation("androidx.core:core-ktx:1.15.0")
  implementation("androidx.appcompat:appcompat:1.7.0")
  implementation("androidx.webkit:webkit:1.12.1")
}
`,
      'utf8'
    );

    fs.writeFileSync(
      path.join(resValues, 'strings.xml'),
      `<?xml version="1.0" encoding="utf-8"?>
<resources>
  <string name="app_name">TS10 Live</string>
  <string name="launcher_url">${appUrl}</string>
</resources>
`,
      'utf8'
    );

    fs.writeFileSync(
      path.join(mainDir, 'AndroidManifest.xml'),
      `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
  <uses-permission android:name="android.permission.INTERNET" />
  <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
  <uses-permission android:name="android.permission.RECORD_AUDIO" />
  <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
  <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
  <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
  <uses-permission android:name="android.permission.BLUETOOTH" />
  <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" />
  <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
  <uses-permission android:name="android.permission.BLUETOOTH_SCAN" />

  <application
    android:allowBackup="true"
    android:icon="@mipmap/ic_launcher"
    android:label="@string/app_name"
    android:usesCleartextTraffic="true"
    android:hardwareAccelerated="true"
    android:theme="@android:style/Theme.DeviceDefault.NoActionBar.Fullscreen">
    <activity
      android:name=".MainActivity"
      android:exported="true"
      android:launchMode="singleTask"
      android:screenOrientation="sensorLandscape"
      android:configChanges="orientation|screenSize|keyboardHidden|keyboard">
      <intent-filter>
        <action android:name="android.intent.action.MAIN" />
        <category android:name="android.intent.category.LAUNCHER" />
        <category android:name="android.intent.category.HOME" />
        <category android:name="android.intent.category.DEFAULT" />
      </intent-filter>
    </activity>
  </application>
</manifest>
`,
      'utf8'
    );

    fs.writeFileSync(
      path.join(javaDir, 'MainActivity.kt'),
      `package ${ANDROID_PKG_ID}

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.GeolocationPermissions
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient

class MainActivity : Activity() {
  private lateinit var webView: WebView

  @SuppressLint("SetJavaScriptEnabled")
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    enableImmersiveMode()
    requestCarPermissions()

    webView = WebView(this)
    setContentView(webView)

    val s = webView.settings
    s.javaScriptEnabled = true
    s.domStorageEnabled = true
    s.mediaPlaybackRequiresUserGesture = false
    s.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
    s.databaseEnabled = true
    s.setGeolocationEnabled(true)

    webView.webViewClient = object : WebViewClient() {
      override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
        val url = request?.url ?: return false
        val scheme = url.scheme ?: return false
        if (scheme == "intent" || scheme == "geo" || scheme == "tel" || scheme == "mailto") {
          return try {
            val intent = if (scheme == "intent") {
              Intent.parseUri(url.toString(), Intent.URI_INTENT_SCHEME)
            } else {
              Intent(Intent.ACTION_VIEW, url)
            }
            startActivity(intent)
            true
          } catch (_: Exception) {
            true
          }
        }
        return false
      }
    }

    webView.webChromeClient = object : WebChromeClient() {
      override fun onPermissionRequest(request: PermissionRequest?) {
        request?.grant(request.resources)
      }
      override fun onGeolocationPermissionsShowPrompt(
        origin: String?,
        callback: GeolocationPermissions.Callback?
      ) {
        callback?.invoke(origin, true, false)
      }
    }

    webView.loadUrl(getString(R.string.launcher_url))
  }

  private fun enableImmersiveMode() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      window.setDecorFitsSystemWindows(false)
      window.insetsController?.let {
        it.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
        it.systemBarsBehavior = WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
      }
    } else {
      @Suppress("DEPRECATION")
      window.decorView.systemUiVisibility = (
        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
          or View.SYSTEM_UI_FLAG_FULLSCREEN
          or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
          or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
          or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
      )
    }
  }

  private fun requestCarPermissions() {
    val needed = mutableListOf(
      Manifest.permission.RECORD_AUDIO,
      Manifest.permission.ACCESS_FINE_LOCATION
    )
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      needed.add(Manifest.permission.BLUETOOTH_CONNECT)
      needed.add(Manifest.permission.BLUETOOTH_SCAN)
    }
    val missing = needed.filter {
      checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED
    }
    if (missing.isNotEmpty()) {
      requestPermissions(missing.toTypedArray(), 1001)
    }
  }

  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    if (keyCode == KeyEvent.KEYCODE_BACK && webView.canGoBack()) {
      webView.goBack()
      return true
    }
    return super.onKeyDown(keyCode, event)
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) enableImmersiveMode()
  }
}
`,
      'utf8'
    );

    fs.writeFileSync(
      path.join(kitDir, 'README-APK-OLUSTUR.md'),
      `# TS10 Android Multimedya Launcher (APK)

TS10 Android cihazlar **.ipk değil .apk** dosyası yükler.

## Hızlı Yöntem (Kod yazmadan 1 dakikada APK)
1. **https://www.pwabuilder.com** adresini açın.
2. Başlangıç URL'sini yapıştırın:
   \`${appUrl}\`
3. **Package for Stores → Android → Generate Package** seçin.
4. İndirilen \`.apk\` dosyasını USB veya Bluetooth ile TS10 cihaza atıp kurun.

## Tam Android HOME Launcher APK (Android Studio)
Bu klasörü **Android Studio** ile açıp **Build → Build Bundle(s) / APK(s) → Build APK(s)** çalıştırın.
- \`android.intent.category.HOME\` tanımlı olduğu için TS10 açıldığında varsayılan **Ana Ekran (Launcher)** olarak seçilebilir.
- Mikrofon (Gemini Live), GPS hız göstergesi, Bluetooth OBD ve Radarbot \`intent://\` bağlantıları hazır ayarlanmıştır.
- Ekran yatay tam ekran (immersive) modda kilitli çalışır ve kapanmadan açık kalır.
`,
      'utf8'
    );

    const outTar = path.join(workDir, 'ts10-android-launcher-apk-kit.tar.gz');
    await execFileAsync('tar', ['-czf', outTar, '-C', workDir, 'ts10-android-launcher']);
    return fs.readFileSync(outTar);
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}
