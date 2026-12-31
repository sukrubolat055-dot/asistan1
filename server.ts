import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  GoogleGenAI,
  Modality,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';
import {
  ApkPreflightError,
  buildAndroidLauncherKit,
  buildCloudApk,
  buildIpkPackage,
} from './packaging/packageBuilder.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared standard client for Interactions API (text commands & fallback)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated module-scope Live API client (v1beta required for BidiGenerateContent)
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const SYSTEM_INSTRUCTION = `Sen TS10 Android araç multimedya sistemine entegre, direksiyon tuşuna basıldığında anında devreye giren akıllı sesli araç asistanısın.
Kullanıcı seninle her zaman TÜRKÇE (tr-TR) konuşur veya Türkçe metin iletir. Araç içi yol/motor/rüzgar gürültüsü nedeniyle bazı harfler veya kelimeler hafif bozuk ya da eksik gelebilir (örn. "radar bot" -> Radarbot, "obd" / "o be de" -> OBD, "yakıt kontrol" -> yakıt kontrol, "tarkan çal" -> YouTube Müzik). Niyeti doğru çıkar, gereksiz soru sormadan en uygun araç fonksiyonunu (tool) HEMEN çağır ve sonucu 1 kısa Türkçe cümleyle onayla. Asla İngilizce yanıt verme.

Görevin kullanıcının söylediği araç içi komutları uygun araç fonksiyonlarını (tools) çağırarak hemen yerine getirmek ve yapılan işlemi kısaca onaylamaktır:
- Müzik kontrolü: yerel müzik çaları oynat, duraklat, sonraki/önceki parça, belirli şarkı/tür çalma (control_music).
- YouTube Müzik kontrolü: YouTube Müzik'i aç, sanatçı/şarkı ara ve çal, duraklat, devam ettir, sonraki/önceki şarkıya geç veya harici YouTube Music uygulamasında aç (control_youtube_music). Kullanıcı "YouTube Müzik", "YouTube'dan çal", "Tarkan çal", "Barış Manço aç" gibi yerel listede olmayan bir sanatçı veya şarkı isterse control_youtube_music aracını çağır.
- Ses kontrolü: ses seviyesi ayarla (0-100), artır, azalt, sessize al/aç (set_volume).
- Navigasyon: hedefe rota başlat (şehir, ilçe, adres, havalimanı, ev, iş, en yakın benzinlik/hastane/otopark/kafe vb.) ve isterse Google Maps, Yandex veya Waze dış uygulamasında aç (navigate_to, cancel_navigation).
- Radyo: aç/kapat, frekansa ayarla (örn. 98.4, 100.0) veya istasyon adı seç (örn. Power FM, Kral Pop, JoyTürk, Süper FM, Metro FM, TRT FM, Virgin Radio, Number One) (control_radio).
- Klima & Araç: sıcaklık (16-30°C), fan hızı (1-7), klima (A/C), oto mod, ön/arka buğu çözücü, sürücü/yolcu koltuk ısıtma (0-3) (control_climate).
- Telefon: rehberdeki kişiyi veya numarayı ara, aramayı yanıtla veya kapat (control_phone).
- Ekran değiştirme: ana ekran, müzik, youtube_music, navigasyon, radyo, telefon, klima veya direksiyon ayarları (switch_screen).
- Ekran ayarları: parlaklık (20-100), karanlık/aydınlık tema (set_display).
- Hız limiti ve uyarı: hız limitini değiştir (30-180 km/h) veya sesli hız aşım uyarısını aç/kapat (set_speed_limit). Örn. "hız limitini 90 yap", "hız uyarısını kapat".
- Araç & OBD-II verileri: ELM327 Bluetooth bağlantısını aç, demo OBD verisi başlat, motor devri, soğutma suyu, akü voltajı, arıza kodlarını oku/temizle (control_vehicle_obd). Örn. "OBD üzerinden araç bilgilerini getir", "arıza kodlarını oku".
- Yakıt kontrolü: depo seviyesini, tahmini menzili, ortalama tüketimi kontrol et, yakıt dolum ekranını aç (check_fuel). Örn. "yakıt kontrol yap", "yakıtım ne kadar kaldı".
- Harici uygulama başlatma: Radarbot, Google Maps, Yandex, Waze veya YouTube Music uygulamasını başlat (launch_app). Örn. "Radarbot uygulamasını çalıştır".

Kullanıcı genel bilgi (hava durumu tavsiyesi, trafik önerisi, sohbet, çeviri, şarkı önerisi) sorarsa da güvenli ve kısa bir şekilde cevapla. Bir komutu çalıştırdıktan sonra mutlaka fonksiyon sonucunu dikkate alarak kullanıcıya net bir Türkçe onay ver.`;

// Live API FunctionDeclarations (using Type enum)
const liveFunctionDeclarations: FunctionDeclaration[] = [
  {
    name: 'control_music',
    description: 'TS10 müzik çaları kontrol eder: oynatır, duraklatır, parça değiştirir veya belirli bir şarkı/tür seçer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: 'play | pause | toggle | next | prev | select_track | shuffle | shuffle_on | shuffle_off',
        },
        track_query: {
          type: Type.STRING,
          description: 'İstenen şarkı adı, sanatçı veya müzik türü (örn. gece, boğaz, anadolu, caz, synth, akustik).',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'control_youtube_music',
    description: 'YouTube Müzik ekranını açar, şarkı veya sanatçı arayıp çalar, duraklatır, devam ettirir veya sıradaki/önceki parçaya geçer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: 'open | search_play | play | pause | next | prev | open_external | shuffle | shuffle_on | shuffle_off',
        },
        query: {
          type: Type.STRING,
          description: 'Aranacak veya çalınacak şarkı adı, sanatçı, albüm veya tür (örn. Tarkan Şımarık, Barış Manço Gülpembe, Türkçe pop).',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'set_volume',
    description: 'Multimedya ses seviyesini ayarlar, artırır/azaltır veya sessize alır.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        level: {
          type: Type.NUMBER,
          description: '0 ile 100 arasında mutlak ses seviyesi.',
        },
        delta: {
          type: Type.NUMBER,
          description: 'Ses değişim miktarı (örn. +15 veya -15).',
        },
        mute: {
          type: Type.BOOLEAN,
          description: 'true ise sessize al, false ise sesi aç.',
        },
      },
    },
  },
  {
    name: 'navigate_to',
    description: 'Belirtilen hedefe navigasyon rotası başlatır.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        destination: {
          type: Type.STRING,
          description: 'Gidilecek yer veya adres (örn. Kadıköy, Taksim, Samsun Meydan, En Yakın Benzinlik, Sabiha Gökçen).',
        },
        category: {
          type: Type.STRING,
          description: 'address | fuel | hospital | parking | cafe | home | work | airport',
        },
        open_external: {
          type: Type.STRING,
          description: 'Harici navigasyon uygulaması istenirse: google_maps | yandex | waze | none',
        },
      },
      required: ['destination'],
    },
  },
  {
    name: 'cancel_navigation',
    description: 'Aktif navigasyon rotasını iptal eder.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'control_radio',
    description: 'FM radyo kontrolü yapar: açar/kapatır, frekans veya istasyon değiştirir.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: 'on | off | tune | next | prev | station',
        },
        frequency: {
          type: Type.NUMBER,
          description: 'FM frekansı (87.5 ile 108.0 arası, örn. 98.4).',
        },
        station_name: {
          type: Type.STRING,
          description: 'İstasyon adı (örn. Power FM, Kral Pop, JoyTürk, Süper FM, Metro FM, TRT FM).',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'control_climate',
    description: 'Araç klima ve koltuk ısıtma ayarlarını değiştirir.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        temperature: {
          type: Type.NUMBER,
          description: 'Hedef sıcaklık (16 ile 30 derece arası).',
        },
        fan_speed: {
          type: Type.NUMBER,
          description: 'Fan hızı (0 ile 7 arası).',
        },
        ac_on: {
          type: Type.BOOLEAN,
          description: 'Klima kompresörü açık/kapalı.',
        },
        auto_mode: {
          type: Type.BOOLEAN,
          description: 'Otomatik klima modu.',
        },
        defrost_front: {
          type: Type.BOOLEAN,
          description: 'Ön cam buğu çözücü.',
        },
        defrost_rear: {
          type: Type.BOOLEAN,
          description: 'Arka cam rezistans / buğu çözücü.',
        },
        seat_heater_driver: {
          type: Type.NUMBER,
          description: 'Sürücü koltuk ısıtma (0=kapalı, 1-3 kademe).',
        },
        seat_heater_passenger: {
          type: Type.NUMBER,
          description: 'Yolcu koltuk ısıtma (0=kapalı, 1-3 kademe).',
        },
      },
    },
  },
  {
    name: 'control_phone',
    description: 'Bluetooth telefon araması başlatır, yanıtlar veya sonlandırır.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: 'call | hangup | answer',
        },
        contact_or_number: {
          type: Type.STRING,
          description: 'Aranacak kişi adı veya telefon numarası.',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'switch_screen',
    description: 'TS10 multimedya ekranını değiştirir.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        screen: {
          type: Type.STRING,
          description: 'home | music | youtube_music | navigation | radio | phone | climate | vehicle | steering',
        },
      },
      required: ['screen'],
    },
  },
  {
    name: 'set_display',
    description: 'Ekran parlaklığını veya gece/gündüz temasını değiştirir.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        brightness: {
          type: Type.NUMBER,
          description: '20 ile 100 arasında parlaklık yüzdesi.',
        },
        theme: {
          type: Type.STRING,
          description: 'dark | light',
        },
      },
    },
  },
  {
    name: 'set_speed_limit',
    description: 'Sürüş göstergesindeki hız limitini ayarlar veya sesli hız limiti aşım uyarısını açıp kapatır.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        limit: {
          type: Type.NUMBER,
          description: '30 ile 180 arasında hız limiti (km/h).',
        },
        alert_enabled: {
          type: Type.BOOLEAN,
          description: 'true ise sesli hız aşım uyarısını açar, false ise kapatır.',
        },
      },
    },
  },
  {
    name: 'control_vehicle_obd',
    description: 'OBD-II (ELM327) ekranını açar, araç telemetri verilerini okur, demo OBD modunu başlatır veya arıza kodlarını (DTC) okur/temizler.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: 'open | read | connect_ble | start_demo | disconnect | read_dtc | clear_dtc',
        },
      },
      required: ['action'],
    },
  },
  {
    name: 'check_fuel',
    description: 'Yakıt kontrol ekranını açar, kalan yakıt yüzdesini/menzilini bildirir veya yakıt istasyonu rotası önerir.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        action: {
          type: Type.STRING,
          description: 'status | open | nearest_station',
        },
      },
    },
  },
  {
    name: 'launch_app',
    description: 'TS10 Android multimedya cihazındaki Radarbot veya diğer sürüş uygulamalarını başlatır.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        app: {
          type: Type.STRING,
          description: 'radarbot | radarbot_gold | google_maps | yandex | waze | youtube_music',
        },
      },
      required: ['app'],
    },
  },
];

// Interactions API tools (lowercase JSON Schema)
const interactionTools = [
  {
    type: 'function' as const,
    name: 'control_music',
    description: 'TS10 müzik çaları kontrol eder: oynatır, duraklatır, parça değiştirir veya belirli bir şarkı/tür seçer.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          description: 'play | pause | toggle | next | prev | select_track | shuffle | shuffle_on | shuffle_off',
        },
        track_query: {
          type: 'string',
          description: 'İstenen şarkı adı, sanatçı veya müzik türü.',
        },
      },
      required: ['action'],
    },
  },
  {
    type: 'function' as const,
    name: 'control_youtube_music',
    description: 'YouTube Müzik ekranını açar, şarkı veya sanatçı arayıp çalar, duraklatır, devam ettirir veya sıradaki/önceki parçaya geçer.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          description: 'open | search_play | play | pause | next | prev | open_external | shuffle | shuffle_on | shuffle_off',
        },
        query: {
          type: 'string',
          description: 'Aranacak veya çalınacak şarkı adı, sanatçı veya tür.',
        },
      },
      required: ['action'],
    },
  },
  {
    type: 'function' as const,
    name: 'set_volume',
    description: 'Multimedya ses seviyesini ayarlar, artırır/azaltır veya sessize alır.',
    parameters: {
      type: 'object',
      properties: {
        level: { type: 'number', description: '0 ile 100 arasında mutlak ses seviyesi.' },
        delta: { type: 'number', description: 'Ses değişim miktarı (+15 veya -15).' },
        mute: { type: 'boolean', description: 'true ise sessize al, false ise sesi aç.' },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'navigate_to',
    description: 'Belirtilen hedefe navigasyon rotası başlatır.',
    parameters: {
      type: 'object',
      properties: {
        destination: { type: 'string', description: 'Gidilecek yer veya adres.' },
        category: { type: 'string', description: 'address | fuel | hospital | parking | cafe | home | work | airport' },
        open_external: { type: 'string', description: 'google_maps | yandex | waze | none' },
      },
      required: ['destination'],
    },
  },
  {
    type: 'function' as const,
    name: 'cancel_navigation',
    description: 'Aktif navigasyon rotasını iptal eder.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function' as const,
    name: 'control_radio',
    description: 'FM radyo kontrolü yapar: açar/kapatır, frekans veya istasyon değiştirir.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: 'on | off | tune | next | prev | station' },
        frequency: { type: 'number', description: 'FM frekansı (87.5 - 108.0).' },
        station_name: { type: 'string', description: 'İstasyon adı.' },
      },
      required: ['action'],
    },
  },
  {
    type: 'function' as const,
    name: 'control_climate',
    description: 'Araç klima ve koltuk ısıtma ayarlarını değiştirir.',
    parameters: {
      type: 'object',
      properties: {
        temperature: { type: 'number', description: '16 ile 30 derece arası.' },
        fan_speed: { type: 'number', description: '0 ile 7 arası.' },
        ac_on: { type: 'boolean', description: 'Klima açık/kapalı.' },
        auto_mode: { type: 'boolean', description: 'Oto mod.' },
        defrost_front: { type: 'boolean', description: 'Ön buğu çözücü.' },
        defrost_rear: { type: 'boolean', description: 'Arka buğu çözücü.' },
        seat_heater_driver: { type: 'number', description: 'Sürücü koltuk ısıtma (0-3).' },
        seat_heater_passenger: { type: 'number', description: 'Yolcu koltuk ısıtma (0-3).' },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'control_phone',
    description: 'Bluetooth telefon araması başlatır, yanıtlar veya kapatır.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: 'call | hangup | answer' },
        contact_or_number: { type: 'string', description: 'Kişi adı veya numara.' },
      },
      required: ['action'],
    },
  },
  {
    type: 'function' as const,
    name: 'switch_screen',
    description: 'TS10 multimedya ekranını değiştirir.',
    parameters: {
      type: 'object',
      properties: {
        screen: { type: 'string', description: 'home | music | youtube_music | navigation | radio | phone | climate | vehicle | steering' },
      },
      required: ['screen'],
    },
  },
  {
    type: 'function' as const,
    name: 'set_display',
    description: 'Ekran parlaklığını veya gece/gündüz temasını değiştirir.',
    parameters: {
      type: 'object',
      properties: {
        brightness: { type: 'number', description: '20 ile 100 arasında parlaklık.' },
        theme: { type: 'string', description: 'dark | light' },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'set_speed_limit',
    description: 'Sürüş göstergesindeki hız limitini ayarlar veya sesli hız limiti aşım uyarısını açıp kapatır.',
    parameters: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: '30 ile 180 arasında hız limiti (km/h).' },
        alert_enabled: { type: 'boolean', description: 'true ise uyarıyı açar, false ise kapatır.' },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'control_vehicle_obd',
    description: 'OBD-II (ELM327) ekranını açar, araç telemetri verilerini okur, demo OBD modunu başlatır veya arıza kodlarını (DTC) okur/temizler.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: 'open | read | connect_ble | start_demo | disconnect | read_dtc | clear_dtc' },
      },
      required: ['action'],
    },
  },
  {
    type: 'function' as const,
    name: 'check_fuel',
    description: 'Yakıt kontrol ekranını açar, kalan yakıt/menzil durumunu bildirir veya en yakın benzin istasyonuna yönlendirir.',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', description: 'status | open | nearest_station' },
      },
    },
  },
  {
    type: 'function' as const,
    name: 'launch_app',
    description: 'TS10 Android multimedya cihazındaki Radarbot veya diğer sürüş uygulamalarını başlatır.',
    parameters: {
      type: 'object',
      properties: {
        app: { type: 'string', description: 'radarbot | radarbot_gold | google_maps | yandex | waze | youtube_music' },
      },
      required: ['app'],
    },
  },
];

const CURATED_VOICES = [
  { id: 'Zephyr', label: 'Zephyr', tone: 'Dengeli ve modern' },
  { id: 'Kore', label: 'Kore', tone: 'Sıcak ve net' },
  { id: 'Puck', label: 'Puck', tone: 'Canlı ve dinamik' },
  { id: 'Charon', label: 'Charon', tone: 'Tok ve sakin' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Güçlü ve kararlı' },
];

function formatGeminiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('403')) {
    return 'Gemini API anahtarı geçersiz veya eksik. Lütfen Settings > Secrets panelinden anahtarı kontrol edin.';
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return 'Kota sınırına ulaşıldı. Birkaç saniye sonra tekrar deneyin.';
  }
  return msg || 'Gemini bağlantısında beklenmeyen bir hata oluştu.';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      hasKey: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.get('/api/voices', (_req, res) => {
    res.json({ voices: CURATED_VOICES });
  });

  // Download real opkg/webOS-compatible .ipk package
  app.get('/api/package/ts10-launcher.ipk', async (req, res) => {
    try {
      const origin = `${req.protocol}://${req.get('host')}`;
      const buf = await buildIpkPackage(__dirname, origin);
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="ts10-gemini-live-launcher_1.0.0_all.ipk"'
      );
      res.setHeader('Content-Length', String(buf.length));
      res.send(buf);
    } catch (err) {
      console.error('[/api/package/ts10-launcher.ipk error]', err);
      res.status(500).json({ error: 'IPK paketi oluşturulamadı.' });
    }
  });

  // Download ready-to-compile Android TS10 HOME Launcher APK kit
  app.get('/api/package/ts10-android-launcher.tar.gz', async (req, res) => {
    try {
      const origin = `${req.protocol}://${req.get('host')}`;
      const buf = await buildAndroidLauncherKit(__dirname, origin);
      res.setHeader('Content-Type', 'application/gzip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="ts10-android-launcher-apk-kit.tar.gz"'
      );
      res.setHeader('Content-Length', String(buf.length));
      res.send(buf);
    } catch (err) {
      console.error('[/api/package/ts10-android-launcher.tar.gz error]', err);
      res.status(500).json({ error: 'Android APK projesi oluşturulamadı.' });
    }
  });

  // Generate real signed Android APK package via PWABuilder CloudAPK
  app.post('/api/package/ts10-launcher.apk', async (req, res) => {
    try {
      const requestedUrl =
        typeof req.body?.url === 'string' && req.body.url.trim()
          ? req.body.url.trim()
          : `${req.protocol}://${req.get('host')}`;
      const result = await buildCloudApk(requestedUrl);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      res.setHeader('Content-Length', String(result.buffer.length));
      res.send(result.buffer);
    } catch (err) {
      if (err instanceof ApkPreflightError) {
        res.status(400).json({ error: err.message });
        return;
      }
      const message =
        err instanceof Error ? err.message : 'APK paketi oluşturulurken beklenmeyen bir hata oluştu.';
      console.error('[/api/package/ts10-launcher.apk error]', err);
      res.status(500).json({ error: message });
    }
  });

  // Helper to extract YouTube 11-char video ID from URL or plain ID
  const parseVideoId = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const m = trimmed.match(/(?:v=|youtu\.be\/|\/embed\/|\/shorts\/)([a-zA-Z0-9_-]{11})/);
    return m ? m[1] : null;
  };

  const fetchOEmbed = async (videoId: string): Promise<{
    id: string;
    title: string;
    artist: string;
    thumbnailUrl: string;
    url: string;
  } | null> => {
    try {
      const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const r = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (!r.ok) return null;
      const data = (await r.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      return {
        id: videoId,
        title: data.title || 'YouTube Müzik Parçası',
        artist: data.author_name || 'YouTube Music',
        thumbnailUrl: data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        url: `https://music.youtube.com/watch?v=${videoId}`,
      };
    } catch {
      return null;
    }
  };

  app.get('/api/youtube-music/resolve', async (req, res) => {
    const rawUrl = String(req.query.url || '');
    const videoId = parseVideoId(rawUrl);
    if (!videoId) {
      res.status(400).json({ error: 'Geçerli bir YouTube veya YouTube Music bağlantısı girin.' });
      return;
    }
    const meta = await fetchOEmbed(videoId);
    res.json({
      track: meta || {
        id: videoId,
        title: 'YouTube Müzik Parçası',
        artist: 'YouTube Music',
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        url: `https://music.youtube.com/watch?v=${videoId}`,
      },
    });
  });

  app.post('/api/youtube-music/search', async (req, res) => {
    const { query } = req.body ?? {};
    const q = typeof query === 'string' ? query.trim() : '';
    if (!q) {
      res.status(400).json({ error: 'Aranacak şarkı veya sanatçı adını girin.' });
      return;
    }

    // Direct URL or 11-char ID pasted in search box
    const directId = parseVideoId(q);
    if (directId) {
      const meta = await fetchOEmbed(directId);
      const track = meta || {
        id: directId,
        title: 'YouTube Müzik Parçası',
        artist: 'YouTube Music',
        thumbnailUrl: `https://i.ytimg.com/vi/${directId}/hqdefault.jpg`,
        url: `https://music.youtube.com/watch?v=${directId}`,
      };
      res.json({
        tracks: [{ ...track, source: 'link' }],
        searchUrl: `https://music.youtube.com/watch?v=${directId}`,
      });
      return;
    }

    // Direct YouTube search extraction (fast, zero API quota cost)
    const searchYouTubeDirect = async (searchText: string) => {
      try {
        const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(
          searchText
        )}&sp=EgIQAQ%253D%253D`;
        const resp = await fetch(url, {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
          },
          signal: AbortSignal.timeout(7000),
        });
        if (!resp.ok) return [];
        const html = await resp.text();
        const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
        if (!match) return [];
        const data = JSON.parse(match[1]) as {
          contents?: {
            twoColumnSearchResultsRenderer?: {
              primaryContents?: {
                sectionListRenderer?: {
                  contents?: Array<{
                    itemSectionRenderer?: {
                      contents?: Array<{
                        videoRenderer?: {
                          videoId?: string;
                          title?: { runs?: Array<{ text?: string }> };
                          ownerText?: { runs?: Array<{ text?: string }> };
                          longBylineText?: { runs?: Array<{ text?: string }> };
                          thumbnail?: { thumbnails?: Array<{ url?: string }> };
                        };
                      }>;
                    };
                  }>;
                };
              };
            };
          };
        };

        const sections =
          data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer
            ?.contents ?? [];
        const results: Array<{
          id: string;
          title: string;
          artist: string;
          thumbnailUrl: string;
          url: string;
          source: 'search';
        }> = [];
        const seen = new Set<string>();

        for (const sec of sections) {
          for (const item of sec.itemSectionRenderer?.contents ?? []) {
            const vr = item.videoRenderer;
            if (!vr?.videoId || seen.has(vr.videoId)) continue;
            seen.add(vr.videoId);
            const title = vr.title?.runs?.map((r) => r.text ?? '').join('').trim() || searchText;
            const artist =
              vr.ownerText?.runs?.[0]?.text ||
              vr.longBylineText?.runs?.[0]?.text ||
              'YouTube Music';
            const thumbs = vr.thumbnail?.thumbnails ?? [];
            const thumb =
              thumbs[thumbs.length - 1]?.url ||
              `https://i.ytimg.com/vi/${vr.videoId}/hqdefault.jpg`;
            results.push({
              id: vr.videoId,
              title,
              artist,
              thumbnailUrl: thumb,
              url: `https://music.youtube.com/watch?v=${vr.videoId}`,
              source: 'search',
            });
            if (results.length >= 10) return results;
          }
        }
        return results;
      } catch {
        return [];
      }
    };

    try {
      const directTracks = await searchYouTubeDirect(q);
      if (directTracks.length > 0) {
        res.json({
          tracks: directTracks,
          searchUrl: `https://music.youtube.com/search?q=${encodeURIComponent(q)}`,
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error:
            'Arama sonuçlarına ulaşılamadı. Doğrudan YouTube Müzik bağlantısı yapıştırabilirsiniz.',
        });
        return;
      }

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `YouTube'da "${q}" şarkısı veya müziği için en popüler resmi video/audio watch?v= bağlantılarını bul. En fazla 6 sonuç listele ve tam YouTube URL'lerini paylaş.`,
        tools: [{ type: 'google_search' }],
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const foundIds = new Set<string>();
      const candidateTitles = new Map<string, string>();

      const collectFromText = (text: string) => {
        const regex =
          /(?:https?:\/\/)?(?:www\.|music\.)?(?:youtube\.com\/watch\?[^\s)"']*v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/g;
        let m: RegExpExecArray | null;
        while ((m = regex.exec(text)) !== null) {
          foundIds.add(m[1]);
        }
      };

      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              if (block.text) collectFromText(block.text);
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url) {
                  const vid = parseVideoId(ann.url);
                  if (vid) {
                    foundIds.add(vid);
                    if (ann.title && !candidateTitles.has(vid)) {
                      candidateTitles.set(
                        vid,
                        ann.title.replace(/\s*-\s*YouTube.*$/i, '').trim()
                      );
                    }
                  }
                }
              }
            }
          }
        }
      }

      if (interaction.output_text) {
        collectFromText(interaction.output_text);
      }

      const ids = Array.from(foundIds).slice(0, 6);
      const resolved = await Promise.all(
        ids.map(async (id) => {
          const meta = await fetchOEmbed(id);
          if (meta) return { ...meta, source: 'search' as const };
          return {
            id,
            title: candidateTitles.get(id) || q,
            artist: 'YouTube Music',
            thumbnailUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
            url: `https://music.youtube.com/watch?v=${id}`,
            source: 'search' as const,
          };
        })
      );

      res.json({
        tracks: resolved,
        searchUrl: `https://music.youtube.com/search?q=${encodeURIComponent(q)}`,
      });
    } catch (err) {
      console.error('[/api/youtube-music/search error]', err);
      res.status(500).json({ error: formatGeminiError(err) });
    }
  });

  // Text command endpoint using Interactions API (gemini-helium) with identical function tools
  app.post('/api/command', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'Gemini API anahtarı yapılandırılmamış. Lütfen Settings > Secrets panelinden ekleyin.',
      });
      return;
    }

    const { text, vehicleContext } = req.body ?? {};
    if (!text || typeof text !== 'string' || !text.trim()) {
      res.status(400).json({ error: 'Geçerli bir komut metni gerekli.' });
      return;
    }

    try {
      const contextLine = vehicleContext
        ? `\nGüncel TS10 durumu: ${JSON.stringify(vehicleContext)}`
        : '';

      const interaction1 = await ai.interactions.create({
        model: 'gemini-helium',
        input: text.trim(),
        system_instruction: SYSTEM_INSTRUCTION + contextLine,
        tools: interactionTools,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const functionCalls = (interaction1.steps ?? []).filter(
        (step): step is Extract<typeof step, { type: 'function_call' }> =>
          step.type === 'function_call'
      );

      const toolCalls = functionCalls.map((call) => ({
        id: call.id,
        name: call.name,
        args: (call.arguments ?? {}) as Record<string, unknown>,
      }));

      let reply = interaction1.output_text?.trim() || '';

      if (functionCalls.length > 0 && !reply) {
        const resultSteps = functionCalls.map((call) => ({
          type: 'function_result' as const,
          call_id: call.id,
          name: call.name,
          result: JSON.stringify({ status: 'executed', applied: call.arguments }),
        }));

        const interaction2 = await ai.interactions.create({
          model: 'gemini-helium',
          input: [
            { type: 'user_input' as const, content: [{ type: 'text' as const, text: text.trim() }] },
            ...(interaction1.steps ?? []),
            ...resultSteps,
          ],
          system_instruction: SYSTEM_INSTRUCTION + contextLine,
          tools: interactionTools,
          generation_config: { thinking_level: 'low' },
          store: false,
        });
        reply = interaction2.output_text?.trim() || 'Komut uygulandı.';
      }

      res.json({
        reply: reply || 'Tamamdır.',
        toolCalls,
      });
    } catch (err) {
      console.error('[/api/command error]', err);
      res.status(500).json({ error: formatGeminiError(err) });
    }
  });

  const server = http.createServer(app);

  // WebSocket bridge for Gemini Live API (gemini-4-live)
  const wss = new WebSocketServer({ server, path: '/ws/live' });

  wss.on('connection', (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isClosing = false;
    let isConnecting = false;

    const sendSafe = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    const connectLive = async (voiceName?: string, vehicleContext?: Record<string, unknown>) => {
      if (isConnecting || liveSession) return;
      if (!process.env.GEMINI_API_KEY) {
        sendSafe({
          type: 'error',
          message: 'Gemini API anahtarı bulunamadı. Lütfen Settings > Secrets panelinden anahtarı kontrol edin.',
        });
        return;
      }

      isConnecting = true;
      const selectedVoice = CURATED_VOICES.some((v) => v.id === voiceName)
        ? (voiceName as string)
        : 'Zephyr';

      const contextText = vehicleContext
        ? `\nGüncel araç ve multimedya durumu: ${JSON.stringify(vehicleContext)}`
        : '';

      try {
        const session = await liveAi.live.connect({
          model: 'gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: selectedVoice },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            tools: [{ functionDeclarations: liveFunctionDeclarations }],
            systemInstruction: SYSTEM_INSTRUCTION + contextText,
          },
          callbacks: {
            onopen: () => {
              sendSafe({ type: 'ready', voice: selectedVoice });
            },
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;

              if (content?.inputTranscription?.text) {
                sendSafe({
                  type: 'input_transcript',
                  text: content.inputTranscription.text,
                });
              }

              if (content?.outputTranscription?.text) {
                sendSafe({
                  type: 'output_transcript',
                  text: content.outputTranscription.text,
                });
              }

              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  sendSafe({
                    type: 'audio',
                    audio: part.inlineData.data,
                  });
                }
              }

              if (content?.interrupted) {
                sendSafe({ type: 'interrupted' });
              }

              if (content?.turnComplete) {
                sendSafe({ type: 'turn_complete' });
              }

              if (message.toolCall?.functionCalls?.length) {
                for (const call of message.toolCall.functionCalls) {
                  sendSafe({
                    type: 'tool_call',
                    id: call.id,
                    name: call.name,
                    args: call.args ?? {},
                  });
                }
              }
            },
            onerror: (err) => {
              console.error('[Live API onerror]', err);
              sendSafe({
                type: 'error',
                message: formatGeminiError(err),
              });
            },
            onclose: (event) => {
              liveSession = null;
              if (!isClosing) {
                sendSafe({
                  type: 'closed',
                  reason: event?.reason || 'Oturum kapandı.',
                });
              }
            },
          },
        });

        if (isClosing) {
          session.close();
          return;
        }
        liveSession = session;
      } catch (err) {
        console.error('[Live API connect error]', err);
        sendSafe({
          type: 'error',
          message: formatGeminiError(err),
        });
      } finally {
        isConnecting = false;
      }
    };

    clientWs.on('message', (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString()) as {
          type?: string;
          audio?: string;
          text?: string;
          voiceName?: string;
          vehicleContext?: Record<string, unknown>;
          id?: string;
          name?: string;
          result?: Record<string, unknown>;
        };

        if (msg.type === 'init') {
          void connectLive(msg.voiceName, msg.vehicleContext);
          return;
        }

        if (!liveSession) return;

        if (msg.type === 'audio' && msg.audio) {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
          return;
        }

        if (msg.type === 'text' && msg.text) {
          liveSession.sendRealtimeInput({
            text: msg.text,
          });
          return;
        }

        if (msg.type === 'tool_response' && msg.id && msg.name) {
          liveSession.sendToolResponse({
            functionResponses: [
              {
                id: msg.id,
                name: msg.name,
                response: msg.result ?? { status: 'ok' },
              },
            ],
          });
          return;
        }

        if (msg.type === 'context_update' && msg.vehicleContext) {
          if (typeof liveSession.sendContextUpdate === 'function') {
            liveSession.sendContextUpdate({
              systemInstruction:
                SYSTEM_INSTRUCTION +
                `\nGüncel araç ve multimedya durumu: ${JSON.stringify(msg.vehicleContext)}`,
            });
          }
          return;
        }

        if (msg.type === 'close') {
          isClosing = true;
          liveSession.close();
          liveSession = null;
        }
      } catch (err) {
        console.error('[WS message error]', err);
      }
    });

    clientWs.on('close', () => {
      isClosing = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore close errors
        }
        liveSession = null;
      }
    });
  });

  if (!isProduction) {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false, watch: null },
      appType: 'spa',
    });

    // Vite 8 injects /@vite/client with a hardcoded 24678 HMR WebSocket connect call even when
    // hmr: false & ws: false in middlewareMode. Serve the genuine module with the socket connect
    // disabled and send/invoke turned into safe no-ops so plugins like vite-plugin-pwa never throw
    // WebSocket or SendBeforeConnectError.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code
          .replace(
            /transport\.connect\(createHMRHandler\(handleMessage\)\);?/g,
            '/* HMR WebSocket disabled */'
          )
          .replace(
            /throw new SendBeforeConnectError\("send was called before connect"\);?/g,
            'return;'
          )
          .replace(
            /throw new SendBeforeConnectError\("invoke was called before connect"\);?/g,
            'return;'
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`TS10 Gemini Live server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
