import type {
  Contact,
  MusicTrack,
  NavDestination,
  RadioStation,
  SwcBinding,
  Ts10ThemeConfig,
  Ts10ThemeId,
  VoiceOption,
} from '../types/ts10';

export const TS10_THEMES: Record<Ts10ThemeId, Ts10ThemeConfig> = {
  obsidian: {
    id: 'obsidian',
    name: 'TS10 Gece',
    subtitle: 'Obsidian & Buz Mavisi',
    isDark: true,
    canvasBg: 'bg-[#06090F]',
    chromeBg: 'bg-[#0A0E16]',
    surfaceBg: 'bg-[#101622]',
    surfaceHover: 'hover:bg-[#161F30]',
    borderClass: 'border-white/[0.08]',
    textPrimary: 'text-[#F1F5F9]',
    textMuted: 'text-slate-400',
    accentHex: '#38BDF8',
    accentBg: 'bg-sky-500 hover:bg-sky-400',
    accentSoft: 'bg-sky-500/15 border-sky-400/35',
    accentText: 'text-sky-400',
    accentButtonText: 'text-slate-950',
    swatchHex: '#38BDF8',
  },
  sport: {
    id: 'sport',
    name: 'Sport Karbon',
    subtitle: 'Karbon & Kırmızı',
    isDark: true,
    canvasBg: 'bg-[#090708]',
    chromeBg: 'bg-[#110C0E]',
    surfaceBg: 'bg-[#171013]',
    surfaceHover: 'hover:bg-[#22161B]',
    borderClass: 'border-red-400/[0.12]',
    textPrimary: 'text-[#FAF5F5]',
    textMuted: 'text-stone-400',
    accentHex: '#EF4444',
    accentBg: 'bg-red-500 hover:bg-red-400',
    accentSoft: 'bg-red-500/15 border-red-400/40',
    accentText: 'text-red-400',
    accentButtonText: 'text-white',
    swatchHex: '#EF4444',
  },
  amber: {
    id: 'amber',
    name: 'Amber Klasik',
    subtitle: 'Koyu Antrasit & Kehribar',
    isDark: true,
    canvasBg: 'bg-[#0A0907]',
    chromeBg: 'bg-[#12100C]',
    surfaceBg: 'bg-[#181510]',
    surfaceHover: 'hover:bg-[#221E16]',
    borderClass: 'border-amber-300/[0.11]',
    textPrimary: 'text-[#FAF7F0]',
    textMuted: 'text-stone-400',
    accentHex: '#F59E0B',
    accentBg: 'bg-amber-500 hover:bg-amber-400',
    accentSoft: 'bg-amber-500/15 border-amber-400/35',
    accentText: 'text-amber-400',
    accentButtonText: 'text-slate-950',
    swatchHex: '#F59E0B',
  },
  daylight: {
    id: 'daylight',
    name: 'Gündüz Net',
    subtitle: 'Parlak Gün Işığı Modu',
    isDark: false,
    canvasBg: 'bg-[#E9EEF4]',
    chromeBg: 'bg-[#F8FAFC]',
    surfaceBg: 'bg-white',
    surfaceHover: 'hover:bg-slate-50',
    borderClass: 'border-slate-300/80',
    textPrimary: 'text-slate-900',
    textMuted: 'text-slate-500',
    accentHex: '#0284C7',
    accentBg: 'bg-sky-600 hover:bg-sky-500',
    accentSoft: 'bg-sky-50 border-sky-300',
    accentText: 'text-sky-600',
    accentButtonText: 'text-white',
    swatchHex: '#0284C7',
  },
};

export const TS10_THEME_LIST: Ts10ThemeConfig[] = [
  TS10_THEMES.obsidian,
  TS10_THEMES.sport,
  TS10_THEMES.amber,
  TS10_THEMES.daylight,
];

export const STEERING_WHEEL_HERO_IMG =
  '/src/assets/images/ts10_steering_wheel_1798545104812.jpg';

export const INITIAL_TRACKS: MusicTrack[] = [
  {
    id: 'night-drive',
    title: 'Gece Otoyolu',
    artist: 'Marmara Ses',
    album: 'Gece Sürüşü',
    genre: 'Elektronik / Ambient',
    durationSec: 234,
    coverUrl: '/src/assets/images/album_night_drive_1798545103332.jpg',
    cropBorder: true,
    bpm: 96,
    chordRoots: [55, 65.41, 49, 61.74], // A1-ish moody progression
    keywords: ['gece', 'otoyol', 'elektronik', 'ambient', 'sürüş', 'night', 'drive'],
  },
  {
    id: 'bosphorus-acoustic',
    title: 'Boğazda Akşamüstü',
    artist: 'Kerem Aksoy',
    album: 'Kıyı Yolu',
    genre: 'Akustik',
    durationSec: 208,
    coverUrl: '/src/assets/images/album_bosphorus_acoustic_1798545103275.jpg',
    bpm: 82,
    chordRoots: [65.41, 58.27, 51.91, 49],
    keywords: ['boğaz', 'akşam', 'akustik', 'sakin', 'yavaş', 'bosphorus', 'acoustic'],
  },
  {
    id: 'anatolian-synth',
    title: 'Anadolu Rüzgarı',
    artist: 'Kuzey Hattı',
    album: 'Analog Doğu',
    genre: 'Anadolu Synth',
    durationSec: 262,
    coverUrl: '/src/assets/images/album_anatolian_synth_1798545103477.jpg',
    bpm: 108,
    chordRoots: [73.42, 65.41, 58.27, 73.42],
    keywords: ['anadolu', 'synth', 'hareketli', 'türkçe', 'rock', 'doğu', 'rüzgar'],
  },
  {
    id: 'rainy-jazz',
    title: 'Yağmurlu Bulvar',
    artist: 'Pera Quartet',
    album: 'Son Durak',
    genre: 'Gece Cazı',
    durationSec: 245,
    coverUrl: '/src/assets/images/album_rainy_jazz_1798545103717.jpg',
    bpm: 74,
    chordRoots: [61.74, 55, 65.41, 49],
    keywords: ['yağmur', 'caz', 'jazz', 'lounge', 'rahat', 'pera', 'gece'],
  },
];

export const RADIO_STATIONS: RadioStation[] = [
  { id: 'power-fm', name: 'Power FM', frequency: 100.0, genre: 'Pop / Hit', city: 'Ulusal' },
  { id: 'kral-pop', name: 'Kral Pop', frequency: 94.7, genre: 'Türkçe Pop', city: 'Ulusal' },
  { id: 'joyturk', name: 'JoyTürk', frequency: 89.0, genre: 'Türkçe Slow', city: 'Ulusal' },
  { id: 'super-fm', name: 'Süper FM', frequency: 90.8, genre: 'Pop / Güncel', city: 'Ulusal' },
  { id: 'metro-fm', name: 'Metro FM', frequency: 97.2, genre: 'Yabancı Hit', city: 'Ulusal' },
  { id: 'trt-fm', name: 'TRT FM', frequency: 91.4, genre: 'Haber / Müzik', city: 'Ulusal' },
  { id: 'virgin', name: 'Virgin Radio', frequency: 106.2, genre: 'Yabancı Pop', city: 'İstanbul' },
  { id: 'number-one', name: 'Number One', frequency: 102.4, genre: 'Dans / Elektronik', city: 'Ulusal' },
  { id: 'best-fm', name: 'Best FM', frequency: 98.4, genre: 'Türkçe Karma', city: 'Ulusal' },
];

export const PRESET_DESTINATIONS: NavDestination[] = [
  {
    id: 'kadikoy',
    name: 'Kadıköy İskele',
    address: 'Rıhtım Cad., Kadıköy, İstanbul',
    category: 'address',
    distanceKm: 12.4,
    etaMin: 24,
    lat: 40.9904,
    lng: 29.0238,
    nextTurn: 'D100 güney çıkışından sağa dönün',
    nextTurnDistM: 450,
    mapX: 66,
    mapY: 62,
  },
  {
    id: 'taksim',
    name: 'Taksim Meydanı',
    address: 'Gümüşsuyu, Beyoğlu, İstanbul',
    category: 'address',
    distanceKm: 8.2,
    etaMin: 19,
    lat: 41.037,
    lng: 28.985,
    nextTurn: 'Dolmabahçe Tüneli yönünde ilerleyin',
    nextTurnDistM: 600,
    mapX: 44,
    mapY: 38,
  },
  {
    id: 'sabiha',
    name: 'Sabiha Gökçen Havalimanı',
    address: 'Sanayi Mah., Pendik, İstanbul',
    category: 'airport',
    distanceKm: 36.8,
    etaMin: 41,
    lat: 40.8986,
    lng: 29.3092,
    nextTurn: 'TEM otoyolu Ankara yönüne bağlanın',
    nextTurnDistM: 1200,
    mapX: 84,
    mapY: 74,
  },
  {
    id: 'fuel-nearest',
    name: 'Opet İstasyonu (En Yakın)',
    address: 'Atatürk Bulvarı No: 42',
    category: 'fuel',
    distanceKm: 1.8,
    etaMin: 5,
    lat: 41.0151,
    lng: 28.9795,
    nextTurn: 'İlk kavşaktan U dönüşü yapın',
    nextTurnDistM: 320,
    mapX: 52,
    mapY: 50,
  },
  {
    id: 'hospital-nearest',
    name: 'Şehir Hastanesi Acil',
    address: 'Sağlık Cad., Merkez',
    category: 'hospital',
    distanceKm: 4.5,
    etaMin: 11,
    lat: 41.0422,
    lng: 29.007,
    nextTurn: 'Barbaros Bulvarı üzerinden düz devam edin',
    nextTurnDistM: 800,
    mapX: 58,
    mapY: 28,
  },
  {
    id: 'home',
    name: 'Ev',
    address: 'Moda Cad., Kadıköy',
    category: 'home',
    distanceKm: 14.1,
    etaMin: 27,
    lat: 40.9845,
    lng: 29.0292,
    nextTurn: 'Bağdat Caddesi sapından devam edin',
    nextTurnDistM: 950,
    mapX: 70,
    mapY: 68,
  },
  {
    id: 'work',
    name: 'İş Yeri',
    address: 'Büyükdere Cad., Levent',
    category: 'work',
    distanceKm: 9.6,
    etaMin: 22,
    lat: 41.0782,
    lng: 29.0114,
    nextTurn: 'Levent sapağından sağa ayrılın',
    nextTurnDistM: 540,
    mapX: 48,
    mapY: 22,
  },
  {
    id: 'parking-nearest',
    name: 'Katlı Otopark (İSPARK)',
    address: 'Merkez Meydan Altı',
    category: 'parking',
    distanceKm: 2.3,
    etaMin: 7,
    lat: 41.0255,
    lng: 28.9741,
    nextTurn: 'İstasyon Caddesine sola dönün',
    nextTurnDistM: 280,
    mapX: 36,
    mapY: 56,
  },
  {
    id: 'cafe-nearest',
    name: 'Sahil Kahve Evi',
    address: 'Sahil Yolu Park İçi',
    category: 'cafe',
    distanceKm: 3.1,
    etaMin: 9,
    lat: 40.9965,
    lng: 29.016,
    nextTurn: 'Sahil şeridine bağlanın',
    nextTurnDistM: 410,
    mapX: 60,
    mapY: 58,
  },
];

export const INITIAL_CONTACTS: Contact[] = [
  { id: 'c1', name: 'Eşim (Ayşe)', relation: 'Aile', phone: '+90 532 410 18 24', favorite: true },
  { id: 'c2', name: 'Ahmet Yılmaz', relation: 'İş', phone: '+90 533 219 45 90', favorite: true },
  { id: 'c3', name: 'Mehmet Kaya', relation: 'Arkadaş', phone: '+90 505 882 11 03', favorite: true },
  { id: 'c4', name: 'Annem', relation: 'Aile', phone: '+90 536 301 77 52', favorite: true },
  { id: 'c5', name: 'Servis Danışma', relation: 'Araç', phone: '+90 216 444 09 10' },
  { id: 'c6', name: 'Zeynep Demir', relation: 'Aile', phone: '+90 542 618 33 14' },
];

export const DEFAULT_SWC_BINDINGS: SwcBinding[] = [
  {
    action: 'voice_toggle',
    label: 'Gemini Live Sesli Asistan',
    description: 'Direksiyon konuşma tuşuna basınca sesli asistanı açar / kapatır',
    keyCode: 'Space',
    keyLabel: 'Space (Konuşma Tuşu)',
  },
  {
    action: 'track_next',
    label: 'Sonraki Parça / İstasyon',
    description: 'Müziği veya radyoyu bir sonraki seçeneğe geçirir',
    keyCode: 'ArrowRight',
    keyLabel: 'Sağ Ok (Next)',
  },
  {
    action: 'track_prev',
    label: 'Önceki Parça / İstasyon',
    description: 'Müziği veya radyoyu bir önceki seçeneğe geçirir',
    keyCode: 'ArrowLeft',
    keyLabel: 'Sol Ok (Prev)',
  },
  {
    action: 'play_pause',
    label: 'Oynat / Duraklat',
    description: 'Çalan medyayı duraklatır veya devam ettirir',
    keyCode: 'KeyP',
    keyLabel: 'P Tuşu',
  },
  {
    action: 'volume_up',
    label: 'Sesi Artır (+10)',
    description: 'Multimedya sesini 10 birim artırır',
    keyCode: 'ArrowUp',
    keyLabel: 'Yukarı Ok (Vol+)',
  },
  {
    action: 'volume_down',
    label: 'Sesi Azalt (-10)',
    description: 'Multimedya sesini 10 birim azaltır',
    keyCode: 'ArrowDown',
    keyLabel: 'Aşağı Ok (Vol-)',
  },
  {
    action: 'mute_toggle',
    label: 'Sessize Al / Aç',
    description: 'Anında sesi kapatır veya geri açar',
    keyCode: 'KeyM',
    keyLabel: 'M Tuşu (Mute)',
  },
  {
    action: 'open_nav',
    label: 'Navigasyona Geç',
    description: 'Harita ve rota ekranını açar',
    keyCode: 'KeyN',
    keyLabel: 'N Tuşu (Navi)',
  },
  {
    action: 'open_radio',
    label: 'Radyoya Geç',
    description: 'FM radyo ekranını açar',
    keyCode: 'KeyR',
    keyLabel: 'R Tuşu (Radyo)',
  },
];

export const VOICE_OPTIONS: VoiceOption[] = [
  { id: 'Zephyr', label: 'Zephyr', tone: 'Dengeli ve modern' },
  { id: 'Kore', label: 'Kore', tone: 'Sıcak ve net' },
  { id: 'Puck', label: 'Puck', tone: 'Canlı ve dinamik' },
  { id: 'Charon', label: 'Charon', tone: 'Tok ve sakin' },
  { id: 'Fenrir', label: 'Fenrir', tone: 'Güçlü ve kararlı' },
];

export const QUICK_VOICE_PROMPTS = [
  'Yakıt kontrol yap',
  'OBD araç bilgilerini getir',
  'Radarbot uygulamasını çalıştır',
  'YouTube Müzik\'te Tarkan aç',
  'Kadıköy İskele\'ye navigasyon aç',
  'En yakın benzinliği bul',
  'Radyoyu 98.4 frekansına al',
  'Klima sıcaklığını 21 derece yap',
];

export const RADARBOT_ANDROID_INTENT =
  'intent://#Intent;package=com.vialsoft.radarbot_free;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;end';
export const RADARBOT_GOLD_INTENT =
  'intent://#Intent;package=com.vialsoft.radarbot_gold;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;end';
export const RADARBOT_PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.vialsoft.radarbot_free';
export const PLAY_STORE_ANDROID_INTENT =
  'intent://#Intent;package=com.android.vending;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;end';
export const PLAY_STORE_WEB_URL = 'https://play.google.com/store';

export const DTC_DESCRIPTIONS: Record<string, string> = {
  P0101: 'Hava Akış Sensörü (MAF) aralık/performans',
  P0171: 'Sistem çok fakir (Banka 1)',
  P0300: 'Rastgele / çoklu silindir tekleme',
  P0420: 'Katalitik konvertör verimi düşük (Banka 1)',
  P0500: 'Araç hız sensörü arızası',
  P0115: 'Motor soğutma suyu sıcaklık sensörü devresi',
};

export const YOUTUBE_MUSIC_MOODS = [
  { label: 'Türkçe Pop', query: 'Türkçe Pop hit şarkılar 2025' },
  { label: 'Anadolu Rock', query: 'Barış Manço Cem Karaca Anadolu Rock' },
  { label: '90\'lar Türkçe', query: '90lar Türkçe pop nostalji' },
  { label: 'Slow / Akustik', query: 'Türkçe akustik slow şarkılar' },
  { label: 'Yabancı Hit', query: 'Global top hits music' },
  { label: 'Gece Sürüşü', query: 'night drive synthwave mix' },
  { label: 'Türkçe Rap', query: 'Türkçe rap en iyiler' },
  { label: 'Lofi Odak', query: 'lofi hip hop chill drive' },
];

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    const v = u.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    if (u.hostname.includes('youtu.be')) {
      const seg = u.pathname.replace('/', '').slice(0, 11);
      if (/^[a-zA-Z0-9_-]{11}$/.test(seg)) return seg;
    }
    const embedMatch = u.pathname.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
    if (embedMatch) return embedMatch[1];
  } catch {
    const rawMatch = trimmed.match(/(?:v=|youtu\.be\/|\/embed\/)([a-zA-Z0-9_-]{11})/);
    if (rawMatch) return rawMatch[1];
  }
  return null;
}

export function getYouTubeMusicSearchUrl(query: string): string {
  return `https://music.youtube.com/search?q=${encodeURIComponent(query)}`;
}

export function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function getExternalMapUrl(
  app: 'google_maps' | 'yandex' | 'waze',
  dest: { name: string; lat?: number; lng?: number }
): string {
  const q = encodeURIComponent(dest.name);
  if (app === 'yandex') {
    return dest.lat && dest.lng
      ? `https://yandex.com.tr/maps/?rtext=~${dest.lat},${dest.lng}&rtt=auto`
      : `https://yandex.com.tr/maps/?text=${q}`;
  }
  if (app === 'waze') {
    return dest.lat && dest.lng
      ? `https://www.waze.com/ul?ll=${dest.lat},${dest.lng}&navigate=yes`
      : `https://www.waze.com/ul?q=${q}&navigate=yes`;
  }
  return dest.lat && dest.lng
    ? `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}`
    : `https://www.google.com/maps/dir/?api=1&destination=${q}`;
}
