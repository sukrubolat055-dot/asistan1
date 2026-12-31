import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Mic,
  Home,
  Music,
  Navigation,
  Radio,
  Phone,
  Thermometer,
  Keyboard,
  CheckCircle2,
  PlaySquare,
  Bluetooth,
  Wifi,
  Satellite,
  Palette,
  Volume2,
  VolumeX,
  Minus,
  Plus,
  AlertTriangle,
  Fuel,
  Settings,
} from 'lucide-react';
import type {
  AssistantLogEntry,
  BluetoothDeviceEntry,
  BluetoothDeviceType,
  ClimateState,
  Contact,
  EqPreset,
  GaugeStyle,
  MapProvider,
  MusicTrack,
  NavCategory,
  NavDestination,
  PermissionStateSummary,
  PermissionStatusKind,
  PhoneState,
  RadioStation,
  ScreenId,
  SwcActionId,
  SwcBinding,
  Ts10ThemeId,
  VoiceStatus,
  YouTubeMusicTrack,
  FuelEntry,
  ObdConnectionMode,
  ObdTelemetry,
} from './types/ts10';
import {
  DEFAULT_SWC_BINDINGS,
  INITIAL_CONTACTS,
  INITIAL_TRACKS,
  PRESET_DESTINATIONS,
  RADIO_STATIONS,
  TS10_THEMES,
  TS10_THEME_LIST,
  VOICE_OPTIONS,
  getExternalMapUrl,
  RADARBOT_ANDROID_INTENT,
  RADARBOT_GOLD_INTENT,
  PLAY_STORE_ANDROID_INTENT,
} from './data/ts10Data';
import { audioEngine } from './lib/audioEngine';
import { Elm327BleClient, createDemoObdSnapshot } from './lib/obdClient';
import { GeminiLiveClient, type NoiseSuppressionMode } from './lib/geminiLiveClient';
import { Ts10LauncherHome } from './components/Ts10LauncherHome';
import { MediaView } from './components/MediaView';
import { NavigationView } from './components/NavigationView';
import { ClimateView, PhoneView, RadioView } from './components/RadioPhoneClimate';
import { SteeringSetupView } from './components/SteeringSetupView';
import { VoiceOverlay } from './components/VoiceOverlay';
import { YouTubeMusicView } from './components/YouTubeMusicView';
import { VehicleObdView } from './components/VehicleObdView';
import { SettingsView } from './components/SettingsView';
import { DeviceSetupModal } from './components/DeviceSetupModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  detectDeviceProfile,
  getResolutionFrameStyle,
  requestScreenWakeLock,
  type DeviceProfile,
  type ResolutionPreset,
} from './lib/deviceOptimizer';

const STORAGE_SWC_KEY = 'ts10_swc_bindings_v1';
const STORAGE_VOICE_KEY = 'ts10_voice_name_v1';
const STORAGE_THEME_KEY = 'ts10_theme_mode_v1';
const STORAGE_TS10_THEME_KEY = 'ts10_launcher_theme_v1';
const STORAGE_YT_SAVED_KEY = 'ts10_yt_saved_v1';
const STORAGE_SPEED_LIMIT_KEY = 'ts10_speed_limit_v1';
const STORAGE_SPEED_ALERT_KEY = 'ts10_speed_alert_v1';
const STORAGE_FUEL_ENTRIES_KEY = 'ts10_fuel_entries_v1';
const STORAGE_TANK_LITERS_KEY = 'ts10_tank_liters_v1';
const STORAGE_AVG_CONSUMPTION_KEY = 'ts10_avg_consumption_v1';
const STORAGE_NOISE_MODE_KEY = 'ts10_noise_mode_v1';
const STORAGE_SHUFFLE_KEY = 'ts10_shuffle_v1';
const STORAGE_SAVED_ADDRESSES_KEY = 'ts10_saved_addresses_v1';
const STORAGE_YT_LAST_TRACK_KEY = 'ts10_yt_last_track_v1';
const STORAGE_YT_PROGRESS_KEY = 'ts10_yt_progress_sec_v1';
const STORAGE_AUTO_YT_KEY = 'ts10_auto_yt_v1';
const STORAGE_AUTO_RADARBOT_KEY = 'ts10_auto_radarbot_v1';
const STORAGE_AUTO_HOME_KEY = 'ts10_auto_home_after_assistant_v1';
const STORAGE_CONTACTS_KEY = 'ts10_contacts_v1';
const STORAGE_BT_DEVICES_KEY = 'ts10_bt_devices_v1';
const STORAGE_GAUGE_STYLE_KEY = 'ts10_gauge_style_v1';
const STORAGE_MAP_PROVIDER_KEY = 'ts10_map_provider_v1';
const STORAGE_RESOLUTION_KEY = 'ts10_resolution_preset_v2';
const STORAGE_DEVICE_SETUP_KEY = 'ts10_device_setup_done_v1';

function pickRandomIndex(length: number, excludeIndex: number): number {
  if (length <= 1) return 0;
  let next = Math.floor(Math.random() * length);
  if (next === excludeIndex) {
    next = (next + 1 + Math.floor(Math.random() * (length - 1))) % length;
  }
  return next;
}

const INITIAL_FUEL_ENTRIES: FuelEntry[] = [
  {
    id: 'fuel-seed-1',
    date: '14.12.2026',
    odometerKm: 47780,
    liters: 38.5,
    pricePerLiter: 43.9,
    totalCost: 1690.15,
    station: 'Opet',
    fuelType: 'Benzin',
    fullTank: true,
  },
  {
    id: 'fuel-seed-2',
    date: '24.12.2026',
    odometerKm: 48310,
    liters: 35.2,
    pricePerLiter: 44.5,
    totalCost: 1566.4,
    station: 'Shell',
    fuelType: 'Benzin',
    fullTank: true,
  },
];

const NAV_ITEMS: Array<{ id: ScreenId; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Ana Ekran', icon: Home },
  { id: 'music', label: 'Müzik', icon: Music },
  { id: 'youtube_music', label: 'YT Müzik', icon: PlaySquare },
  { id: 'navigation', label: 'Navigasyon', icon: Navigation },
  { id: 'vehicle', label: 'OBD / Yakıt', icon: Fuel },
  { id: 'radio', label: 'Radyo', icon: Radio },
  { id: 'phone', label: 'Telefon', icon: Phone },
  { id: 'climate', label: 'Klima', icon: Thermometer },
  { id: 'steering', label: 'Direksiyon', icon: Keyboard },
  { id: 'settings', label: 'Ayarlar', icon: Settings },
];

function nowTimeStr(): string {
  return new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
}

function keyCodeToLabel(code: string, key: string): string {
  if (code === 'Space') return 'Space (Konuşma Tuşu)';
  if (code === 'ArrowRight') return 'Sağ Ok (Next)';
  if (code === 'ArrowLeft') return 'Sol Ok (Prev)';
  if (code === 'ArrowUp') return 'Yukarı Ok (Vol+)';
  if (code === 'ArrowDown') return 'Aşağı Ok (Vol-)';
  if (code.startsWith('Key')) return `${code.slice(3)} Tuşu`;
  if (key && key.length === 1) return `${key.toUpperCase()} Tuşu`;
  return code || key || 'Özel Tuş';
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY);
      return saved ? saved === 'dark' : true;
    } catch {
      return true;
    }
  });
  const [ts10ThemeId, setTs10ThemeId] = useState<Ts10ThemeId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_TS10_THEME_KEY) as Ts10ThemeId | null;
      if (saved && saved in TS10_THEMES) return saved;
    } catch {
      // ignore
    }
    return 'obsidian';
  });
  const [themePickerOpen, setThemePickerOpen] = useState<boolean>(false);
  const [screen, setScreen] = useState<ScreenId>('home');
  const [brightness, setBrightness] = useState<number>(100);
  const [clock, setClock] = useState<string>(nowTimeStr());
  const dateLabel = new Date().toLocaleDateString('tr-TR', { weekday: 'short', day: 'numeric', month: 'short' });
  const activeTheme = TS10_THEMES[ts10ThemeId];

  // Speed limit & live overspeed state
  const [speedLimit, setSpeedLimit] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_SPEED_LIMIT_KEY));
      if (Number.isFinite(saved) && saved >= 30 && saved <= 180) return saved;
    } catch {
      // ignore
    }
    return 90;
  });
  const [speedAlertEnabled, setSpeedAlertEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SPEED_ALERT_KEY);
      return saved ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const [liveSpeedInfo, setLiveSpeedInfo] = useState<{ speed: number; isOver: boolean }>({
    speed: 0,
    isOver: false,
  });

  // Vehicle OBD-II & Fuel tracking state
  const [vehicleTab, setVehicleTab] = useState<'obd' | 'fuel' | 'radarbot'>('obd');
  const [obdMode, setObdMode] = useState<ObdConnectionMode>('disconnected');
  const [obdError, setObdError] = useState<string | null>(null);
  const [obdData, setObdData] = useState<ObdTelemetry>({
    rpm: 0,
    speedKmh: 0,
    coolantTempC: 88,
    fuelLevelPct: 58,
    batteryVoltage: 12.6,
    engineLoadPct: 0,
    throttlePct: 0,
    intakeTempC: 24,
    instantConsumptionL100: 0,
    dtcCodes: [],
    lastUpdatedAt: '--:--',
    protocol: 'ISO 15765-4 CAN',
    deviceName: 'Bağlı değil',
  });
  const [tankCapacityLiters, setTankCapacityLiters] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_TANK_LITERS_KEY));
      if (Number.isFinite(saved) && saved >= 20 && saved <= 120) return saved;
    } catch {
      // ignore
    }
    return 50;
  });
  const [avgConsumptionL100, setAvgConsumptionL100] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_AVG_CONSUMPTION_KEY));
      if (Number.isFinite(saved) && saved >= 2 && saved <= 25) return saved;
    } catch {
      // ignore
    }
    return 6.6;
  });
  const [fuelEntries, setFuelEntries] = useState<FuelEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_FUEL_ENTRIES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FuelEntry[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_FUEL_ENTRIES;
  });
  const obdClientRef = useRef<Elm327BleClient | null>(null);
  const obdPollRef = useRef<number | null>(null);

  // Media & Radio state
  const [tracks, setTracks] = useState<MusicTrack[]>(INITIAL_TRACKS);
  const [activeTrackIndex, setActiveTrackIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioSource, setAudioSource] = useState<'music' | 'radio' | 'youtube_music'>('music');
  const [progressSec, setProgressSec] = useState<number>(0);
  const [volume, setVolume] = useState<number>(60);
  const [muted, setMuted] = useState<boolean>(false);
  const [eqPreset, setEqPreset] = useState<EqPreset>('Normal');
  const [shuffleEnabled, setShuffleEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_SHUFFLE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [radioFrequency, setRadioFrequency] = useState<number>(100.0);
  const [radioOn, setRadioOn] = useState<boolean>(false);

  // YouTube Music state (persists last track & resume position)
  const [ytSearchResults, setYtSearchResults] = useState<YouTubeMusicTrack[]>([]);
  const [ytSavedTracks, setYtSavedTracks] = useState<YouTubeMusicTrack[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_YT_SAVED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as YouTubeMusicTrack[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [ytActiveTrack, setYtActiveTrack] = useState<YouTubeMusicTrack | null>(() => {
    try {
      const rawLast = localStorage.getItem(STORAGE_YT_LAST_TRACK_KEY);
      if (rawLast) {
        const parsed = JSON.parse(rawLast) as YouTubeMusicTrack;
        if (parsed && parsed.id) return parsed;
      }
      const rawSaved = localStorage.getItem(STORAGE_YT_SAVED_KEY);
      if (rawSaved) {
        const list = JSON.parse(rawSaved) as YouTubeMusicTrack[];
        if (Array.isArray(list) && list[0]?.id) return list[0];
      }
    } catch {
      // ignore
    }
    return null;
  });
  const [ytResumeStartSec, setYtResumeStartSec] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(STORAGE_YT_PROGRESS_KEY));
      if (Number.isFinite(saved) && saved > 0) return Math.floor(saved);
    } catch {
      // ignore
    }
    return 0;
  });
  const [ytIsSearching, setYtIsSearching] = useState<boolean>(false);
  const [ytSearchError, setYtSearchError] = useState<string | null>(null);
  const [ytLastQuery, setYtLastQuery] = useState<string>('');

  // TS10 Startup & Assistant Automation Toggles (default ON per driver request)
  const [autoYtMusic, setAutoYtMusic] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_AUTO_YT_KEY);
      return saved ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const [autoRadarbot, setAutoRadarbot] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_AUTO_RADARBOT_KEY);
      return saved ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const [autoHomeAfterAssistant, setAutoHomeAfterAssistant] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_AUTO_HOME_KEY);
      return saved ? saved === 'true' : true;
    } catch {
      return true;
    }
  });
  const ytProgressRef = useRef<number>(ytResumeStartSec);
  const autoHomeTimerRef = useRef<number | null>(null);
  const startupInitDoneRef = useRef<boolean>(false);

  // Navigation state (apply saved custom Ev / İş Yeri addresses)
  const [destinations, setDestinations] = useState<NavDestination[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_ADDRESSES_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { home?: string; work?: string };
        return PRESET_DESTINATIONS.map((d) => {
          if (d.category === 'home' && saved.home?.trim()) {
            return { ...d, address: saved.home.trim() };
          }
          if (d.category === 'work' && saved.work?.trim()) {
            return { ...d, address: saved.work.trim() };
          }
          return d;
        });
      }
    } catch {
      // ignore
    }
    return PRESET_DESTINATIONS;
  });
  const [activeDestination, setActiveDestination] = useState<NavDestination | null>(
    PRESET_DESTINATIONS[0]
  );

  // Climate state
  const [climate, setClimate] = useState<ClimateState>({
    driverTemp: 22,
    passengerTemp: 22,
    fanSpeed: 3,
    acOn: true,
    autoMode: true,
    recirculate: false,
    defrostFront: false,
    defrostRear: false,
    seatHeaterDriver: 0,
    seatHeaterPassenger: 0,
  });

  // Phone contacts (persisted in localStorage) & call state
  const [contacts, setContacts] = useState<Contact[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CONTACTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Contact[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_CONTACTS;
  });
  const [phoneState, setPhoneState] = useState<PhoneState>({
    activeCall: null,
    recentCalls: [
      { id: 'r1', name: 'Eşim (Ayşe)', phone: '+90 532 410 18 24', time: '09:15', type: 'incoming' },
      { id: 'r2', name: 'Ahmet Yılmaz', phone: '+90 533 219 45 90', time: 'Dün', type: 'outgoing' },
    ],
  });

  // Gauge style, Map provider (Google Maps default), Bluetooth devices & Permissions
  const [gaugeStyle, setGaugeStyle] = useState<GaugeStyle>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_GAUGE_STYLE_KEY) as GaugeStyle | null;
      if (saved === 'oled' || saved === 'classic' || saved === 'sport' || saved === 'hud') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'oled';
  });
  const [mapProvider, setMapProvider] = useState<MapProvider>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_MAP_PROVIDER_KEY) as MapProvider | null;
      if (saved === 'google' || saved === 'vector') return saved;
    } catch {
      // ignore
    }
    return 'google';
  });
  const [btDevices, setBtDevices] = useState<BluetoothDeviceEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_BT_DEVICES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as BluetoothDeviceEntry[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [
      {
        id: 'bt-seed-1',
        name: 'TS10 Car Audio',
        type: 'audio',
        connected: true,
        lastConnectedAt: 'Bugün',
      },
    ];
  });
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [permissions, setPermissions] = useState<PermissionStateSummary>({
    microphone:
      typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'
        ? 'prompt'
        : 'unsupported',
    geolocation:
      typeof navigator !== 'undefined' && 'geolocation' in navigator ? 'prompt' : 'unsupported',
    contacts:
      typeof navigator !== 'undefined' && 'contacts' in navigator ? 'prompt' : 'unsupported',
  });

  // Dynamic device profile, adaptive resolution & first-run hardware setup
  const [deviceProfile, setDeviceProfile] = useState<DeviceProfile>(() => detectDeviceProfile());
  const [resolutionPreset, setResolutionPreset] = useState<ResolutionPreset>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_RESOLUTION_KEY) as ResolutionPreset | null;
      if (
        saved === 'auto' ||
        saved === '1024x600' ||
        saved === '1280x720' ||
        saved === '1920x1080' ||
        saved === '2000x1200'
      ) {
        return saved;
      }
    } catch {
      // ignore
    }
    return '1280x720';
  });
  const [audioReady, setAudioReady] = useState<boolean>(false);
  const [wakeLockActive, setWakeLockActive] = useState<boolean>(false);
  const [deviceSetupOpen, setDeviceSetupOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_DEVICE_SETUP_KEY) !== '1';
    } catch {
      return false;
    }
  });

  // Track real viewport/screen resize and apply eco/density attributes dynamically
  useEffect(() => {
    const updateProfile = () => {
      const next = detectDeviceProfile();
      setDeviceProfile(next);
      document.documentElement.setAttribute('data-perf', next.perfProfile);
      document.documentElement.setAttribute('data-density', next.density);
    };
    updateProfile();
    window.addEventListener('resize', updateProfile);
    window.addEventListener('orientationchange', updateProfile);
    window.visualViewport?.addEventListener('resize', updateProfile);
    return () => {
      window.removeEventListener('resize', updateProfile);
      window.removeEventListener('orientationchange', updateProfile);
      window.visualViewport?.removeEventListener('resize', updateProfile);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_RESOLUTION_KEY, resolutionPreset);
    } catch {
      // ignore
    }
  }, [resolutionPreset]);

  // Steering wheel (SWC) bindings
  const [swcBindings, setSwcBindings] = useState<SwcBinding[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SWC_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SwcBinding[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_SWC_BINDINGS;
  });
  const [learningAction, setLearningAction] = useState<SwcActionId | null>(null);
  const [lastPressedKey, setLastPressedKey] = useState<string | null>(null);

  // Gemini Live voice state
  const [selectedVoice, setSelectedVoice] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_VOICE_KEY) || 'Zephyr';
    } catch {
      return 'Zephyr';
    }
  });
  const [voiceOpen, setVoiceOpen] = useState<boolean>(false);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('idle');
  const [voiceLevel, setVoiceLevel] = useState<number>(0);
  const [speechDetected, setSpeechDetected] = useState<boolean>(false);
  const [noiseMode, setNoiseMode] = useState<NoiseSuppressionMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_NOISE_MODE_KEY) as NoiseSuppressionMode | null;
      if (saved === 'high' || saved === 'normal' || saved === 'off') return saved;
    } catch {
      // ignore
    }
    return 'high';
  });
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [liveInputText, setLiveInputText] = useState<string>('');
  const [liveOutputText, setLiveOutputText] = useState<string>('');
  const [logs, setLogs] = useState<AssistantLogEntry[]>([]);
  const [isSendingText, setIsSendingText] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const liveClientRef = useRef<GeminiLiveClient | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const inputBufferRef = useRef<string>('');
  const outputBufferRef = useRef<string>('');

  // State mirror ref for zero-stale-closure callbacks (tool execution & key events)
  const stateRef = useRef({
    tracks,
    activeTrackIndex,
    isPlaying,
    audioSource,
    volume,
    muted,
    radioFrequency,
    radioOn,
    destinations,
    activeDestination,
    climate,
    contacts,
    phoneState,
    swcBindings,
    learningAction,
    selectedVoice,
    voiceStatus,
    darkMode,
    screen,
    ytActiveTrack,
    ytSearchResults,
    ytSavedTracks,
    speedLimit,
    speedAlertEnabled,
    obdMode,
    obdData,
    tankCapacityLiters,
    avgConsumptionL100,
    shuffleEnabled,
  });
  stateRef.current = {
    tracks,
    activeTrackIndex,
    isPlaying,
    audioSource,
    volume,
    muted,
    radioFrequency,
    radioOn,
    destinations,
    activeDestination,
    climate,
    contacts,
    phoneState,
    swcBindings,
    learningAction,
    selectedVoice,
    voiceStatus,
    darkMode,
    screen,
    ytActiveTrack,
    ytSearchResults,
    ytSavedTracks,
    speedLimit,
    speedAlertEnabled,
    obdMode,
    obdData,
    tankCapacityLiters,
    avgConsumptionL100,
    shuffleEnabled,
  };

  const showToast = useCallback((text: string) => {
    setToast(text);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const addLog = useCallback((role: AssistantLogEntry['role'], text: string, actionName?: string) => {
    setLogs((prev) => [
      ...prev.slice(-18),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role,
        text,
        timestamp: nowTimeStr(),
        actionName,
      },
    ]);
  }, []);

  // Theme sync with <html> class for Tailwind v4 @custom-variant dark
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(STORAGE_THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  // Persist SWC & voice settings
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SWC_KEY, JSON.stringify(swcBindings));
    } catch {
      // ignore
    }
  }, [swcBindings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VOICE_KEY, selectedVoice);
    } catch {
      // ignore
    }
  }, [selectedVoice]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_YT_SAVED_KEY, JSON.stringify(ytSavedTracks));
    } catch {
      // ignore
    }
  }, [ytSavedTracks]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TS10_THEME_KEY, ts10ThemeId);
    } catch {
      // ignore
    }
    const nextDark = TS10_THEMES[ts10ThemeId].isDark;
    setDarkMode(nextDark);
  }, [ts10ThemeId]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SPEED_LIMIT_KEY, String(speedLimit));
    } catch {
      // ignore
    }
  }, [speedLimit]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SPEED_ALERT_KEY, String(speedAlertEnabled));
    } catch {
      // ignore
    }
  }, [speedAlertEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FUEL_ENTRIES_KEY, JSON.stringify(fuelEntries));
    } catch {
      // ignore
    }
  }, [fuelEntries]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TANK_LITERS_KEY, String(tankCapacityLiters));
    } catch {
      // ignore
    }
  }, [tankCapacityLiters]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AVG_CONSUMPTION_KEY, String(avgConsumptionL100));
    } catch {
      // ignore
    }
  }, [avgConsumptionL100]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_NOISE_MODE_KEY, noiseMode);
    } catch {
      // ignore
    }
    liveClientRef.current?.setNoiseMode(noiseMode);
  }, [noiseMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SHUFFLE_KEY, String(shuffleEnabled));
    } catch {
      // ignore
    }
  }, [shuffleEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AUTO_YT_KEY, String(autoYtMusic));
    } catch {
      // ignore
    }
  }, [autoYtMusic]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AUTO_RADARBOT_KEY, String(autoRadarbot));
    } catch {
      // ignore
    }
  }, [autoRadarbot]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AUTO_HOME_KEY, String(autoHomeAfterAssistant));
    } catch {
      // ignore
    }
  }, [autoHomeAfterAssistant]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONTACTS_KEY, JSON.stringify(contacts));
    } catch {
      // ignore
    }
  }, [contacts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BT_DEVICES_KEY, JSON.stringify(btDevices));
    } catch {
      // ignore
    }
  }, [btDevices]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MAP_PROVIDER_KEY, mapProvider);
    } catch {
      // ignore
    }
  }, [mapProvider]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GAUGE_STYLE_KEY, gaugeStyle);
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent('ts10-gauge-style', { detail: gaugeStyle }));
  }, [gaugeStyle]);

  // Listen for gauge style changes dispatched from DrivingCluster directly
  useEffect(() => {
    const onSync = (e: Event) => {
      const next = (e as CustomEvent<GaugeStyle>).detail;
      if (next === 'oled' || next === 'classic' || next === 'sport' || next === 'hud') {
        setGaugeStyle(next);
      }
    };
    window.addEventListener('ts10-gauge-style', onSync);
    return () => window.removeEventListener('ts10-gauge-style', onSync);
  }, []);

  // Query live browser permission states for microphone & geolocation
  useEffect(() => {
    if (!('permissions' in navigator) || !navigator.permissions?.query) return;
    let active = true;
    const watchPerm = async (
      name: 'microphone' | 'geolocation',
      key: keyof PermissionStateSummary
    ) => {
      try {
        const res = await navigator.permissions.query({ name: name as PermissionName });
        if (!active) return;
        const mapState = (s: PermissionState): PermissionStatusKind =>
          s === 'granted' ? 'granted' : s === 'denied' ? 'denied' : 'prompt';
        setPermissions((prev) => ({ ...prev, [key]: mapState(res.state) }));
        res.onchange = () => {
          setPermissions((prev) => ({ ...prev, [key]: mapState(res.state) }));
        };
      } catch {
        // Browser may not support querying this permission name
      }
    };
    void watchPerm('microphone', 'microphone');
    void watchPerm('geolocation', 'geolocation');
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ytActiveTrack) return;
    try {
      localStorage.setItem(STORAGE_YT_LAST_TRACK_KEY, JSON.stringify(ytActiveTrack));
    } catch {
      // ignore
    }
  }, [ytActiveTrack]);

  // Continuously save YouTube Music approximate playback position for resume
  useEffect(() => {
    if (audioSource !== 'youtube_music' || !isPlaying || !ytActiveTrack) return;
    const id = window.setInterval(() => {
      ytProgressRef.current += 1;
      if (ytProgressRef.current % 3 === 0) {
        try {
          localStorage.setItem(STORAGE_YT_PROGRESS_KEY, String(ytProgressRef.current));
        } catch {
          // ignore
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [audioSource, isPlaying, ytActiveTrack]);

  const cancelAutoHome = useCallback(() => {
    if (autoHomeTimerRef.current) {
      window.clearTimeout(autoHomeTimerRef.current);
      autoHomeTimerRef.current = null;
    }
  }, []);

  const scheduleAutoHome = useCallback(
    (delayMs = 1600) => {
      if (!autoHomeAfterAssistant) return;
      cancelAutoHome();
      autoHomeTimerRef.current = window.setTimeout(() => {
        setScreen('home');
        setVoiceOpen(false);
        autoHomeTimerRef.current = null;
      }, delayMs);
    },
    [autoHomeAfterAssistant, cancelAutoHome]
  );

  const toggleShuffle = useCallback(() => {
    setShuffleEnabled((prev) => {
      const next = !prev;
      showToast(next ? 'Karışık çalma açıldı' : 'Karışık çalma kapatıldı');
      return next;
    });
  }, [showToast]);

  const handleSavePlaceAddress = useCallback(
    (kind: 'home' | 'work', rawAddress: string) => {
      const cleaned = rawAddress.trim();
      if (!cleaned) return;
      try {
        const raw = localStorage.getItem(STORAGE_SAVED_ADDRESSES_KEY);
        const existing = raw ? (JSON.parse(raw) as { home?: string; work?: string }) : {};
        existing[kind] = cleaned;
        localStorage.setItem(STORAGE_SAVED_ADDRESSES_KEY, JSON.stringify(existing));
      } catch {
        // ignore
      }
      setDestinations((prev) =>
        prev.map((d) =>
          d.category === kind
            ? { ...d, address: cleaned, nextTurn: `${cleaned} yönüne ilerleyin` }
            : d
        )
      );
      setActiveDestination((prev) =>
        prev && prev.category === kind
          ? { ...prev, address: cleaned, nextTurn: `${cleaned} yönüne ilerleyin` }
          : prev
      );
      showToast(`${kind === 'home' ? 'Ev' : 'İş Yeri'} adresi kaydedildi`);
    },
    [showToast]
  );

  // Real browser Microphone permission request
  const requestMicrophonePermission = useCallback(async () => {
    if (typeof navigator.mediaDevices?.getUserMedia !== 'function') {
      setPermissions((p) => ({ ...p, microphone: 'unsupported' }));
      showToast('Bu tarayıcı mikrofon erişimini desteklemiyor');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setPermissions((p) => ({ ...p, microphone: 'granted' }));
      showToast('Mikrofon izni verildi');
    } catch (err) {
      const denied =
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
      setPermissions((p) => ({ ...p, microphone: denied ? 'denied' : 'prompt' }));
      showToast(
        denied
          ? 'Mikrofon izni reddedildi · Tarayıcı ayarlarından açabilirsiniz'
          : 'Mikrofon erişimi alınamadı'
      );
    }
  }, [showToast]);

  // Real browser Location / GPS permission request
  const requestLocationPermission = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setPermissions((p) => ({ ...p, geolocation: 'unsupported' }));
      showToast('Bu cihaz konum servisini desteklemiyor');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setPermissions((p) => ({ ...p, geolocation: 'granted' }));
        showToast('Konum izni verildi · Google Maps güncellendi');
      },
      (err) => {
        const denied = err.code === err.PERMISSION_DENIED;
        setPermissions((p) => ({ ...p, geolocation: denied ? 'denied' : 'prompt' }));
        showToast(
          denied
            ? 'Konum izni reddedildi · Tarayıcı ayarlarından açabilirsiniz'
            : 'Konum bilgisi şu an alınamadı'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  }, [showToast]);

  // Contacts CRUD + real Android Web Contact Picker import
  const handleAddContact = useCallback(
    (name: string, phone: string, relation: string) => {
      const entry: Contact = {
        id: `c-${Date.now()}`,
        name: name.trim(),
        phone: phone.trim(),
        relation: relation || 'Diğer',
      };
      setContacts((prev) => [entry, ...prev]);
      showToast(`Rehbere eklendi · ${entry.name}`);
    },
    [showToast]
  );

  const handleDeleteContact = useCallback(
    (id: string) => {
      setContacts((prev) => prev.filter((c) => c.id !== id));
      showToast('Kişi rehberden silindi');
    },
    [showToast]
  );

  const importContactsFromDevice = useCallback(async () => {
    const nav = navigator as Navigator & {
      contacts?: {
        select: (
          props: string[],
          options?: { multiple?: boolean }
        ) => Promise<Array<{ name?: string[]; tel?: string[] }>>;
      };
    };
    if (!nav.contacts?.select) {
      setPermissions((p) => ({ ...p, contacts: 'unsupported' }));
      showToast('Rehber aktarımı Android Chrome / TS10 cihazda desteklenir · Manuel ekleyebilirsiniz');
      return;
    }
    try {
      const picked = await nav.contacts.select(['name', 'tel'], { multiple: true });
      setPermissions((p) => ({ ...p, contacts: 'granted' }));
      if (!picked || picked.length === 0) return;
      const imported: Contact[] = picked
        .filter((item) => item.name?.[0] || item.tel?.[0])
        .map((item, idx) => ({
          id: `imp-${Date.now()}-${idx}`,
          name: item.name?.[0] || 'Kişi',
          phone: item.tel?.[0] || '',
          relation: 'Telefon',
        }));
      if (imported.length > 0) {
        setContacts((prev) => [...imported, ...prev]);
        showToast(`${imported.length} kişi rehbere aktarıldı`);
      }
    } catch {
      showToast('Rehber izni iptal edildi veya kullanılamıyor');
    }
  }, [showToast]);

  // Bluetooth pairing via Web Bluetooth API + manual management
  const pairBluetoothDevice = useCallback(async () => {
    const nav = navigator as Navigator & {
      bluetooth?: {
        requestDevice: (opts: Record<string, unknown>) => Promise<{ id: string; name?: string }>;
      };
    };
    if (!nav.bluetooth?.requestDevice) {
      showToast('Bu tarayıcı Web Bluetooth taramasını desteklemiyor · Aşağıdan manuel ekleyin');
      return;
    }
    try {
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          'battery_service',
          'device_information',
          '0000110b-0000-1000-8000-00805f9b34fb',
          '0000fff0-0000-1000-8000-00805f9b34fb',
        ],
      });
      const name = device.name || 'Bluetooth Cihaz';
      const entry: BluetoothDeviceEntry = {
        id: device.id || `bt-${Date.now()}`,
        name,
        type: /obd|elm/i.test(name) ? 'obd' : /audio|head|bud|jbl|sony/i.test(name) ? 'audio' : 'phone',
        connected: true,
        lastConnectedAt: nowTimeStr(),
      };
      setBtDevices((prev) => [entry, ...prev.filter((d) => d.id !== entry.id)]);
      showToast(`Bluetooth eşleştirildi · ${name}`);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotFoundError') {
        showToast('Bluetooth cihaz seçimi iptal edildi');
      } else {
        showToast('Bluetooth taraması başlatılamadı · Manuel ekleyebilirsiniz');
      }
    }
  }, [showToast]);

  const addManualBluetoothDevice = useCallback(
    (name: string, type: BluetoothDeviceType) => {
      const entry: BluetoothDeviceEntry = {
        id: `bt-${Date.now()}`,
        name,
        type,
        connected: true,
        lastConnectedAt: nowTimeStr(),
      };
      setBtDevices((prev) => [entry, ...prev]);
      showToast(`Bluetooth cihaz eklendi · ${name}`);
    },
    [showToast]
  );

  const toggleBluetoothConnect = useCallback(
    (id: string) => {
      setBtDevices((prev) =>
        prev.map((d) => {
          if (d.id !== id) return d;
          const next = !d.connected;
          showToast(next ? `Bağlandı · ${d.name}` : `Bağlantı kesildi · ${d.name}`);
          return { ...d, connected: next, lastConnectedAt: nowTimeStr() };
        })
      );
    },
    [showToast]
  );

  const deleteBluetoothDevice = useCallback(
    (id: string) => {
      setBtDevices((prev) => prev.filter((d) => d.id !== id));
      showToast('Bluetooth cihaz silindi');
    },
    [showToast]
  );

  const stopObdPolling = useCallback(() => {
    if (obdPollRef.current) {
      window.clearInterval(obdPollRef.current);
      obdPollRef.current = null;
    }
  }, []);

  const disconnectObd = useCallback(() => {
    stopObdPolling();
    obdClientRef.current?.disconnect();
    setObdMode('disconnected');
    setObdError(null);
    showToast('OBD bağlantısı kesildi');
  }, [showToast, stopObdPolling]);

  const startDemoObd = useCallback(() => {
    stopObdPolling();
    obdClientRef.current?.disconnect();
    setObdError(null);
    setObdMode('demo');
    setObdData((prev) => createDemoObdSnapshot(prev));
    obdPollRef.current = window.setInterval(() => {
      setObdData((prev) => createDemoObdSnapshot(prev));
    }, 2000);
    showToast('Demo OBD-II verileri başlatıldı');
  }, [showToast, stopObdPolling]);

  const refreshObdOnce = useCallback(async () => {
    const mode = stateRef.current.obdMode;
    if (mode === 'demo') {
      setObdData((prev) => createDemoObdSnapshot(prev));
      return;
    }
    if (mode === 'ble' && obdClientRef.current?.isConnected()) {
      try {
        const next = await obdClientRef.current.readTelemetry(stateRef.current.obdData);
        setObdData(next);
      } catch (err) {
        setObdError(err instanceof Error ? err.message : 'OBD verisi okunamadı.');
      }
    }
  }, []);

  const connectObdBle = useCallback(async () => {
    stopObdPolling();
    setObdError(null);
    setObdMode('connecting');
    try {
      if (!obdClientRef.current) obdClientRef.current = new Elm327BleClient();
      const name = await obdClientRef.current.connect(() => {
        stopObdPolling();
        setObdMode('disconnected');
        showToast('OBD cihaz bağlantısı koptu');
      });
      setObdMode('ble');
      const snap = await obdClientRef.current.readTelemetry(stateRef.current.obdData);
      setObdData(snap);
      obdPollRef.current = window.setInterval(() => {
        void (async () => {
          if (!obdClientRef.current?.isConnected()) return;
          try {
            const next = await obdClientRef.current.readTelemetry(stateRef.current.obdData);
            setObdData(next);
          } catch {
            // keep polling quietly until disconnect
          }
        })();
      }, 2200);
      showToast(`OBD Bağlandı · ${name}`);
    } catch (err) {
      setObdMode('disconnected');
      setObdError(
        err instanceof Error
          ? err.message
          : 'ELM327 Bluetooth bağlantısı kurulamadı. Demo Mod deneyebilirsiniz.'
      );
    }
  }, [showToast, stopObdPolling]);

  const readObdDtc = useCallback(async () => {
    const mode = stateRef.current.obdMode;
    if (mode === 'ble' && obdClientRef.current?.isConnected()) {
      try {
        const codes = await obdClientRef.current.readDtcCodes();
        setObdData((prev) => ({ ...prev, dtcCodes: codes }));
        showToast(codes.length ? `${codes.length} arıza kodu bulundu` : 'Arıza kodu yok');
      } catch {
        setObdError('Arıza kodları okunamadı.');
      }
      return;
    }
    if (mode === 'demo') {
      setObdData((prev) => ({ ...prev, dtcCodes: prev.dtcCodes.length ? prev.dtcCodes : ['P0420'] }));
      showToast('Demo arıza kodu tarandı');
      return;
    }
    setObdError('Arıza kodu okumak için önce OBD bağlayın veya Demo Mod başlatın.');
  }, [showToast]);

  const clearObdDtc = useCallback(async () => {
    const mode = stateRef.current.obdMode;
    if (mode === 'ble' && obdClientRef.current?.isConnected()) {
      try {
        const ok = await obdClientRef.current.clearDtcCodes();
        if (ok) {
          setObdData((prev) => ({ ...prev, dtcCodes: [] }));
          showToast('Arıza kodları temizlendi');
        }
      } catch {
        setObdError('Arıza kodları temizlenemedi.');
      }
      return;
    }
    setObdData((prev) => ({ ...prev, dtcCodes: [] }));
    showToast('Arıza kodları temizlendi');
  }, [showToast]);

  const launchRadarbot = useCallback(
    (variant: 'free' | 'gold' = 'free') => {
      const intentUrl = variant === 'gold' ? RADARBOT_GOLD_INTENT : RADARBOT_ANDROID_INTENT;
      const isAndroid = /Android/i.test(navigator.userAgent);
      setVehicleTab('radarbot');
      setScreen('vehicle');
      if (isAndroid) {
        const anchor = document.createElement('a');
        anchor.href = intentUrl;
        anchor.rel = 'noopener noreferrer';
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        showToast(variant === 'gold' ? 'Radarbot Gold başlatılıyor...' : 'Radarbot başlatılıyor...');
      } else {
        showToast('Radarbot başlatma ekranı açıldı (Android TS10 gerekli)');
      }
    },
    [showToast]
  );

  const launchPlayStore = useCallback(() => {
    const isAndroid = /Android/i.test(navigator.userAgent);
    if (isAndroid) {
      const anchor = document.createElement('a');
      anchor.href = PLAY_STORE_ANDROID_INTENT;
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      showToast('Google Play Store başlatılıyor...');
    } else {
      showToast('Google Play Store açılıyor...');
    }
  }, [showToast]);

  // Cleanup OBD on unmount
  useEffect(() => {
    return () => {
      stopObdPolling();
      obdClientRef.current?.disconnect();
    };
  }, [stopObdPolling]);

  // Clock update
  useEffect(() => {
    const id = window.setInterval(() => setClock(nowTimeStr()), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Audio volume / ducking sync
  useEffect(() => {
    audioEngine.setVolume(volume, muted);
  }, [volume, muted]);

  useEffect(() => {
    audioEngine.setEqPreset(eqPreset);
  }, [eqPreset]);

  useEffect(() => {
    const shouldDuck = voiceStatus === 'listening' || voiceStatus === 'speaking' || voiceStatus === 'connecting';
    audioEngine.setDucking(shouldDuck);
  }, [voiceStatus]);

  // Track progress timer
  useEffect(() => {
    if (!isPlaying || audioSource !== 'music') return;
    const id = window.setInterval(() => {
      setProgressSec((prev) => {
        const dur = stateRef.current.tracks[stateRef.current.activeTrackIndex]?.durationSec ?? 200;
        if (prev + 1 >= dur) {
          const sNow = stateRef.current;
          const nextIdx = sNow.shuffleEnabled
            ? pickRandomIndex(sNow.tracks.length, sNow.activeTrackIndex)
            : (sNow.activeTrackIndex + 1) % sNow.tracks.length;
          setActiveTrackIndex(nextIdx);
          audioEngine.startTrack(sNow.tracks[nextIdx]);
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying, audioSource]);

  const buildVehicleContext = useCallback(() => {
    const s = stateRef.current;
    const activeTrack = s.tracks[s.activeTrackIndex];
    const matchedStation = RADIO_STATIONS.find((st) => Math.abs(st.frequency - s.radioFrequency) < 0.06);
    return {
      screen: s.screen,
      audioSource: s.audioSource,
      playing: s.isPlaying,
      track:
        s.audioSource === 'youtube_music' && s.ytActiveTrack
          ? `YouTube Music: ${s.ytActiveTrack.title} - ${s.ytActiveTrack.artist}`
          : activeTrack
            ? `${activeTrack.title} - ${activeTrack.artist}`
            : null,
      radioFrequency: s.radioFrequency,
      radioStation: matchedStation?.name ?? null,
      volume: s.volume,
      muted: s.muted,
      destination: s.activeDestination?.name ?? null,
      climate: {
        driverTemp: s.climate.driverTemp,
        passengerTemp: s.climate.passengerTemp,
        fanSpeed: s.climate.fanSpeed,
        acOn: s.climate.acOn,
      },
      activeCall: s.phoneState.activeCall?.contactName ?? null,
      speedLimit: s.speedLimit,
      speedAlertEnabled: s.speedAlertEnabled,
      obd: {
        mode: s.obdMode,
        rpm: s.obdData.rpm,
        speedKmh: s.obdData.speedKmh,
        coolantTempC: s.obdData.coolantTempC,
        fuelLevelPct: s.obdData.fuelLevelPct,
        batteryVoltage: s.obdData.batteryVoltage,
        estimatedRangeKm:
          s.avgConsumptionL100 > 0
            ? Math.round((((s.tankCapacityLiters * s.obdData.fuelLevelPct) / 100) / s.avgConsumptionL100) * 100)
            : 0,
        dtcCodes: s.obdData.dtcCodes,
      },
    };
  }, []);

  // Playback actions
  const playTrackByIndex = useCallback((idx: number) => {
    const list = stateRef.current.tracks;
    if (!list.length) return;
    const safeIdx = ((idx % list.length) + list.length) % list.length;
    setActiveTrackIndex(safeIdx);
    setAudioSource('music');
    setRadioOn(false);
    setIsPlaying(true);
    setProgressSec(0);
    audioEngine.startTrack(list[safeIdx]);
  }, []);

  const playYtTrack = useCallback((ytTrack: YouTubeMusicTrack, resumeSec = 0) => {
    audioEngine.stop();
    setRadioOn(false);
    setAudioSource('youtube_music');
    setYtActiveTrack(ytTrack);
    setYtResumeStartSec(resumeSec);
    ytProgressRef.current = resumeSec;
    try {
      localStorage.setItem(STORAGE_YT_LAST_TRACK_KEY, JSON.stringify(ytTrack));
      localStorage.setItem(STORAGE_YT_PROGRESS_KEY, String(Math.floor(resumeSec)));
    } catch {
      // ignore
    }
    setIsPlaying(true);
  }, []);

  const searchYouTubeMusic = useCallback(
    async (query: string, autoPlayFirst = false) => {
      const cleaned = query.trim();
      if (!cleaned) return;
      setYtLastQuery(cleaned);
      setYtIsSearching(true);
      setYtSearchError(null);
      try {
        const res = await fetch('/api/youtube-music/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: cleaned }),
        });
        const data = (await res.json()) as {
          tracks?: YouTubeMusicTrack[];
          error?: string;
        };
        if (!res.ok) {
          setYtSearchError(data.error || 'YouTube Müzik araması başarısız oldu.');
          return;
        }
        const list = Array.isArray(data.tracks) ? data.tracks : [];
        setYtSearchResults(list);
        if (list.length === 0) {
          setYtSearchError(`"${cleaned}" için gömülebilir parça bulunamadı.`);
          return;
        }
        if (autoPlayFirst) {
          playYtTrack(list[0]);
          showToast(`YouTube Müzik · ${list[0].title}`);
        }
      } catch {
        setYtSearchError('YouTube Müzik araması sırasında bağlantı hatası oluştu.');
      } finally {
        setYtIsSearching(false);
      }
    },
    [playYtTrack, showToast]
  );

  const togglePlay = useCallback(() => {
    const s = stateRef.current;
    if (s.audioSource === 'youtube_music') {
      setIsPlaying((p) => !p);
      return;
    }
    if (s.audioSource === 'radio') {
      if (s.isPlaying) {
        audioEngine.stop();
        setIsPlaying(false);
        setRadioOn(false);
      } else {
        audioEngine.startRadioAmbience(s.radioFrequency);
        setIsPlaying(true);
        setRadioOn(true);
      }
      return;
    }

    if (s.isPlaying) {
      audioEngine.stop();
      setIsPlaying(false);
    } else {
      const tr = s.tracks[s.activeTrackIndex];
      if (tr) {
        audioEngine.startTrack(tr);
        setIsPlaying(true);
      }
    }
  }, []);

  const tuneRadio = useCallback((freq: number, playNow = true) => {
    const clamped = Math.max(87.5, Math.min(108.0, Number(freq.toFixed(1))));
    setRadioFrequency(clamped);
    setAudioSource('radio');
    if (playNow) {
      setRadioOn(true);
      setIsPlaying(true);
      audioEngine.startRadioAmbience(clamped);
    }
  }, []);

  const handleNext = useCallback(() => {
    const s = stateRef.current;
    if (s.audioSource === 'youtube_music') {
      const pool = s.ytSearchResults.length > 0 ? s.ytSearchResults : s.ytSavedTracks;
      if (pool.length === 0) return;
      const curIdx = pool.findIndex((t) => t.id === s.ytActiveTrack?.id);
      const nextIdx = s.shuffleEnabled
        ? pickRandomIndex(pool.length, curIdx)
        : (curIdx + 1) % pool.length;
      const next = pool[nextIdx];
      playYtTrack(next);
      showToast(`YT Müzik · ${next.title}`);
    } else if (s.audioSource === 'radio') {
      const curIdx = RADIO_STATIONS.findIndex((st) => Math.abs(st.frequency - s.radioFrequency) < 0.06);
      const nextStation = RADIO_STATIONS[(curIdx + 1) % RADIO_STATIONS.length];
      tuneRadio(nextStation.frequency, true);
      showToast(`Radyo · ${nextStation.name} (${nextStation.frequency.toFixed(1)} MHz)`);
    } else {
      const nextIdx = s.shuffleEnabled
        ? pickRandomIndex(s.tracks.length, s.activeTrackIndex)
        : (s.activeTrackIndex + 1) % s.tracks.length;
      playTrackByIndex(nextIdx);
      showToast(`Müzik · ${s.tracks[nextIdx].title}`);
    }
  }, [playTrackByIndex, playYtTrack, showToast, tuneRadio]);

  const handlePrev = useCallback(() => {
    const s = stateRef.current;
    if (s.audioSource === 'youtube_music') {
      const pool = s.ytSearchResults.length > 0 ? s.ytSearchResults : s.ytSavedTracks;
      if (pool.length === 0) return;
      const curIdx = pool.findIndex((t) => t.id === s.ytActiveTrack?.id);
      const prevIdx = s.shuffleEnabled
        ? pickRandomIndex(pool.length, curIdx)
        : (curIdx - 1 + pool.length) % pool.length;
      const prev = pool[prevIdx];
      playYtTrack(prev);
      showToast(`YT Müzik · ${prev.title}`);
    } else if (s.audioSource === 'radio') {
      const curIdx = RADIO_STATIONS.findIndex((st) => Math.abs(st.frequency - s.radioFrequency) < 0.06);
      const prevStation = RADIO_STATIONS[(curIdx - 1 + RADIO_STATIONS.length) % RADIO_STATIONS.length];
      tuneRadio(prevStation.frequency, true);
      showToast(`Radyo · ${prevStation.name} (${prevStation.frequency.toFixed(1)} MHz)`);
    } else {
      const prevIdx = s.shuffleEnabled
        ? pickRandomIndex(s.tracks.length, s.activeTrackIndex)
        : (s.activeTrackIndex - 1 + s.tracks.length) % s.tracks.length;
      playTrackByIndex(prevIdx);
      showToast(`Müzik · ${s.tracks[prevIdx].title}`);
    }
  }, [playTrackByIndex, playYtTrack, showToast, tuneRadio]);

  const navigateToQuery = useCallback(
    (destinationQuery: string, category?: NavCategory): NavDestination => {
      const q = destinationQuery.toLocaleLowerCase('tr');
      const existing = stateRef.current.destinations.find(
        (d) =>
          d.name.toLocaleLowerCase('tr').includes(q) ||
          (category && category !== 'address' && d.category === category) ||
          (q.includes('benzin') && d.category === 'fuel') ||
          (q.includes('hastane') && d.category === 'hospital') ||
          (q.includes('otopark') && d.category === 'parking') ||
          (q.includes('havaliman') && d.category === 'airport') ||
          (q.includes('kafe') && d.category === 'cafe') ||
          (q === 'ev' && d.category === 'home') ||
          ((q === 'iş' || q === 'iş yeri') && d.category === 'work')
      );
      if (existing) {
        setActiveDestination(existing);
        return existing;
      }

      const newDest: NavDestination = {
        id: `custom-${Date.now()}`,
        name: destinationQuery,
        address: 'Rota oluşturuldu · Sesli hedef',
        category: category || 'address',
        distanceKm: 6.4,
        etaMin: 14,
        lat: 41.0082,
        lng: 28.9784,
        nextTurn: `${destinationQuery} yönüne ana arterden ilerleyin`,
        nextTurnDistM: 500,
        mapX: 30 + Math.floor(Math.random() * 52),
        mapY: 22 + Math.floor(Math.random() * 54),
      };
      setDestinations((prev) => [newDest, ...prev.slice(0, 14)]);
      setActiveDestination(newDest);
      return newDest;
    },
    []
  );

  const startCall = useCallback((contactName: string, phone: string) => {
    setPhoneState((prev) => ({
      activeCall: { contactName, phone, startedAt: Date.now(), status: 'calling' },
      recentCalls: [
        { id: `call-${Date.now()}`, name: contactName, phone, time: nowTimeStr(), type: 'outgoing' },
        ...prev.recentCalls.slice(0, 6),
      ],
    }));
    window.setTimeout(() => {
      setPhoneState((prev) =>
        prev.activeCall && prev.activeCall.contactName === contactName
          ? { ...prev, activeCall: { ...prev.activeCall, status: 'connected' } }
          : prev
      );
    }, 1600);
  }, []);

  const hangupCall = useCallback(() => {
    setPhoneState((prev) => ({ ...prev, activeCall: null }));
  }, []);

  // Central tool dispatcher used by BOTH Gemini Live WebSocket AND /api/command
  const executeToolCall = useCallback(
    (name: string, args: Record<string, unknown>): Record<string, unknown> => {
      const s = stateRef.current;

      if (name === 'control_music') {
        const action = String(args.action || 'play').toLowerCase();
        const query = args.track_query ? String(args.track_query).toLocaleLowerCase('tr') : '';

        if (action === 'select_track' && query) {
          const foundIdx = s.tracks.findIndex(
            (t) =>
              t.title.toLocaleLowerCase('tr').includes(query) ||
              t.artist.toLocaleLowerCase('tr').includes(query) ||
              t.genre.toLocaleLowerCase('tr').includes(query) ||
              t.keywords.some((k) => query.includes(k))
          );
          const idx = foundIdx >= 0 ? foundIdx : 0;
          playTrackByIndex(idx);
          setScreen('music');
          const msg = `Müzik · ${s.tracks[idx].title} çalıyor`;
          addLog('action', msg, name);
          showToast(msg);
          return { ok: true, track: s.tracks[idx].title, playing: true };
        }
        if (action === 'play') {
          if (query) {
            const foundIdx = s.tracks.findIndex(
              (t) =>
                t.title.toLocaleLowerCase('tr').includes(query) ||
                t.genre.toLocaleLowerCase('tr').includes(query) ||
                t.keywords.some((k) => query.includes(k))
            );
            playTrackByIndex(foundIdx >= 0 ? foundIdx : s.activeTrackIndex);
          } else {
            playTrackByIndex(s.activeTrackIndex);
          }
          const t = stateRef.current.tracks[stateRef.current.activeTrackIndex];
          addLog('action', `Müzik başlatıldı · ${t.title}`, name);
          showToast(`Müzik · ${t.title} oynatılıyor`);
          return { ok: true, playing: true, track: t.title };
        }
        if (action === 'pause') {
          audioEngine.stop();
          setIsPlaying(false);
          addLog('action', 'Müzik duraklatıldı', name);
          showToast('Müzik duraklatıldı');
          return { ok: true, playing: false };
        }
        if (action === 'toggle') {
          togglePlay();
          addLog('action', s.isPlaying ? 'Medya duraklatıldı' : 'Medya başlatıldı', name);
          return { ok: true, playing: !s.isPlaying };
        }
        if (action === 'next') {
          handleNext();
          addLog('action', 'Sonraki parçaya geçildi', name);
          return { ok: true };
        }
        if (action === 'prev') {
          handlePrev();
          addLog('action', 'Önceki parçaya geçildi', name);
          return { ok: true };
        }
        if (action === 'shuffle' || action === 'shuffle_on' || action === 'shuffle_off') {
          const nextShuffle =
            action === 'shuffle_on'
              ? true
              : action === 'shuffle_off'
                ? false
                : !s.shuffleEnabled;
          setShuffleEnabled(nextShuffle);
          if (nextShuffle && !s.isPlaying) {
            const idx = pickRandomIndex(s.tracks.length, s.activeTrackIndex);
            playTrackByIndex(idx);
          }
          const msg = nextShuffle ? 'Karışık çalma açıldı' : 'Karışık çalma kapatıldı';
          addLog('action', msg, name);
          showToast(msg);
          return { ok: true, shuffle: nextShuffle };
        }
      }

      if (name === 'control_youtube_music') {
        const action = String(args.action || 'open').toLowerCase();
        const query = args.query ? String(args.query).trim() : '';

        setScreen('youtube_music');
        if (action === 'search_play' && query) {
          void searchYouTubeMusic(query, true);
          const msg = `YouTube Müzik · "${query}" aranıyor`;
          addLog('action', msg, name);
          showToast(msg);
          return { ok: true, searching: query, playing: true };
        }
        if (action === 'play') {
          if (query) {
            void searchYouTubeMusic(query, true);
          } else {
            audioEngine.stop();
            setAudioSource('youtube_music');
            setIsPlaying(true);
          }
          addLog('action', 'YouTube Müzik oynatılıyor', name);
          return { ok: true, playing: true };
        }
        if (action === 'pause') {
          setIsPlaying(false);
          addLog('action', 'YouTube Müzik duraklatıldı', name);
          showToast('YouTube Müzik duraklatıldı');
          return { ok: true, playing: false };
        }
        if (action === 'next') {
          setAudioSource('youtube_music');
          handleNext();
          addLog('action', 'YouTube Müzik sonraki parça', name);
          return { ok: true };
        }
        if (action === 'prev') {
          setAudioSource('youtube_music');
          handlePrev();
          addLog('action', 'YouTube Müzik önceki parça', name);
          return { ok: true };
        }
        if (action === 'shuffle' || action === 'shuffle_on' || action === 'shuffle_off') {
          const nextShuffle =
            action === 'shuffle_on'
              ? true
              : action === 'shuffle_off'
                ? false
                : !s.shuffleEnabled;
          setShuffleEnabled(nextShuffle);
          if (nextShuffle) {
            const pool = s.ytSearchResults.length > 0 ? s.ytSearchResults : s.ytSavedTracks;
            if (pool.length > 0) {
              const curIdx = pool.findIndex((t) => t.id === s.ytActiveTrack?.id);
              const pick = pool[pickRandomIndex(pool.length, curIdx)];
              playYtTrack(pick);
            }
          }
          const msg = nextShuffle ? 'YouTube Müzik karışık açıldı' : 'YouTube Müzik karışık kapatıldı';
          addLog('action', msg, name);
          showToast(msg);
          return { ok: true, shuffle: nextShuffle };
        }
        if (action === 'open_external') {
          const url = query
            ? `https://music.youtube.com/search?q=${encodeURIComponent(query)}`
            : s.ytActiveTrack?.url || 'https://music.youtube.com';
          addLog('action', `YouTube Music bağlantısı hazır`, name);
          return { ok: true, url };
        }
        addLog('action', 'YouTube Müzik ekranı açıldı', name);
        showToast('YouTube Müzik açıldı');
        return { ok: true, screen: 'youtube_music' };
      }

      if (name === 'set_volume') {
        if (typeof args.mute === 'boolean') {
          setMuted(args.mute);
          const msg = args.mute ? 'Ses kapatıldı' : 'Ses açıldı';
          addLog('action', msg, name);
          showToast(msg);
          return { ok: true, muted: args.mute, volume: s.volume };
        }
        let nextVol = s.volume;
        if (typeof args.level === 'number') {
          nextVol = Math.round(Math.max(0, Math.min(100, args.level)));
        } else if (typeof args.delta === 'number') {
          nextVol = Math.round(Math.max(0, Math.min(100, s.volume + args.delta)));
        }
        setMuted(false);
        setVolume(nextVol);
        const msg = `Ses seviyesi %${nextVol}`;
        addLog('action', msg, name);
        showToast(msg);
        return { ok: true, volume: nextVol, muted: false };
      }

      if (name === 'navigate_to') {
        const destination = String(args.destination || 'Merkez');
        const category = args.category ? (String(args.category) as NavCategory) : undefined;
        const dest = navigateToQuery(destination, category);
        setScreen('navigation');
        const external = String(args.open_external || 'none');
        const externalUrl =
          external === 'google_maps' || external === 'yandex' || external === 'waze'
            ? getExternalMapUrl(external, dest)
            : null;
        const msg = `Rota · ${dest.name} (${dest.etaMin} dk)`;
        addLog('action', msg, name);
        showToast(msg);
        return {
          ok: true,
          destination: dest.name,
          etaMin: dest.etaMin,
          distanceKm: dest.distanceKm,
          externalUrl,
        };
      }

      if (name === 'cancel_navigation') {
        setActiveDestination(null);
        addLog('action', 'Aktif rota iptal edildi', name);
        showToast('Navigasyon rotası iptal edildi');
        return { ok: true, activeDestination: null };
      }

      if (name === 'control_radio') {
        const action = String(args.action || 'on').toLowerCase();
        if (action === 'off') {
          setRadioOn(false);
          if (s.audioSource === 'radio') {
            audioEngine.stop();
            setIsPlaying(false);
          }
          addLog('action', 'Radyo kapatıldı', name);
          showToast('Radyo kapatıldı');
          return { ok: true, radioOn: false };
        }
        if (typeof args.frequency === 'number') {
          tuneRadio(args.frequency, true);
          setScreen('radio');
          const msg = `Radyo · ${args.frequency.toFixed(1)} MHz`;
          addLog('action', msg, name);
          showToast(msg);
          return { ok: true, frequency: args.frequency };
        }
        if (args.station_name) {
          const sq = String(args.station_name).toLocaleLowerCase('tr');
          const st =
            RADIO_STATIONS.find((item) => item.name.toLocaleLowerCase('tr').includes(sq)) ||
            RADIO_STATIONS[0];
          tuneRadio(st.frequency, true);
          setScreen('radio');
          const msg = `Radyo · ${st.name} (${st.frequency.toFixed(1)} MHz)`;
          addLog('action', msg, name);
          showToast(msg);
          return { ok: true, station: st.name, frequency: st.frequency };
        }
        if (action === 'next' || action === 'prev') {
          setAudioSource('radio');
          setScreen('radio');
          if (action === 'next') handleNext();
          else handlePrev();
          return { ok: true };
        }
        tuneRadio(s.radioFrequency, true);
        setScreen('radio');
        addLog('action', `Radyo açıldı · ${s.radioFrequency.toFixed(1)} MHz`, name);
        showToast(`Radyo · ${s.radioFrequency.toFixed(1)} MHz`);
        return { ok: true, frequency: s.radioFrequency };
      }

      if (name === 'control_climate') {
        const patch: Partial<ClimateState> = {};
        if (typeof args.temperature === 'number') {
          const clamped = Math.max(16, Math.min(30, Math.round(args.temperature)));
          patch.driverTemp = clamped;
          patch.passengerTemp = clamped;
        }
        if (typeof args.fan_speed === 'number') {
          patch.fanSpeed = Math.max(0, Math.min(7, Math.round(args.fan_speed)));
        }
        if (typeof args.ac_on === 'boolean') patch.acOn = args.ac_on;
        if (typeof args.auto_mode === 'boolean') patch.autoMode = args.auto_mode;
        if (typeof args.defrost_front === 'boolean') patch.defrostFront = args.defrost_front;
        if (typeof args.defrost_rear === 'boolean') patch.defrostRear = args.defrost_rear;
        if (typeof args.seat_heater_driver === 'number') {
          patch.seatHeaterDriver = Math.max(0, Math.min(3, Math.round(args.seat_heater_driver)));
        }
        if (typeof args.seat_heater_passenger === 'number') {
          patch.seatHeaterPassenger = Math.max(0, Math.min(3, Math.round(args.seat_heater_passenger)));
        }
        setClimate((prev) => ({ ...prev, ...patch }));
        setScreen('climate');
        const msg = patch.driverTemp
          ? `Klima · ${patch.driverTemp}°C olarak ayarlandı`
          : 'Klima ayarları güncellendi';
        addLog('action', msg, name);
        showToast(msg);
        return { ok: true, applied: patch };
      }

      if (name === 'control_phone') {
        const action = String(args.action || 'call').toLowerCase();
        if (action === 'hangup') {
          hangupCall();
          addLog('action', 'Arama sonlandırıldı', name);
          showToast('Arama kapatıldı');
          return { ok: true, activeCall: null };
        }
        const query = String(args.contact_or_number || '').trim();
        const q = query.toLocaleLowerCase('tr');
        const matched = s.contacts.find(
          (c) =>
            c.name.toLocaleLowerCase('tr').includes(q) ||
            (q.includes('eş') && c.name.toLocaleLowerCase('tr').includes('eş')) ||
            (q.includes('anne') && c.name.toLocaleLowerCase('tr').includes('anne'))
        );
        const targetName = matched ? matched.name : query || 'Bilinmeyen Numara';
        const targetPhone = matched ? matched.phone : query || '+90 500 000 00 00';
        startCall(targetName, targetPhone);
        setScreen('phone');
        const msg = `Aranıyor · ${targetName}`;
        addLog('action', msg, name);
        showToast(msg);
        return { ok: true, calling: targetName, phone: targetPhone };
      }

      if (name === 'switch_screen') {
        const target = String(args.screen || 'home') as ScreenId;
        const valid: ScreenId[] = [
          'home',
          'music',
          'youtube_music',
          'navigation',
          'radio',
          'phone',
          'climate',
          'vehicle',
          'steering',
          'settings',
        ];
        const chosen = valid.includes(target) ? target : 'home';
        setScreen(chosen);
        const label = NAV_ITEMS.find((n) => n.id === chosen)?.label || chosen;
        addLog('action', `Ekran · ${label}`, name);
        showToast(`${label} ekranı açıldı`);
        return { ok: true, screen: chosen };
      }

      if (name === 'set_display') {
        if (typeof args.brightness === 'number') {
          const b = Math.max(25, Math.min(100, Math.round(args.brightness)));
          setBrightness(b);
          showToast(`Ekran parlaklığı %${b}`);
        }
        if (args.theme === 'dark' || args.theme === 'light') {
          setDarkMode(args.theme === 'dark');
          showToast(args.theme === 'dark' ? 'Gece modu açıldı' : 'Gündüz modu açıldı');
        }
        addLog('action', 'Ekran ayarları güncellendi', name);
        return { ok: true };
      }

      if (name === 'set_speed_limit') {
        let nextLimit = s.speedLimit;
        let nextAlert = s.speedAlertEnabled;
        if (typeof args.limit === 'number' && Number.isFinite(args.limit)) {
          nextLimit = Math.max(30, Math.min(180, Math.round(args.limit)));
          setSpeedLimit(nextLimit);
        }
        if (typeof args.alert_enabled === 'boolean') {
          nextAlert = args.alert_enabled;
          setSpeedAlertEnabled(nextAlert);
        }
        const msg =
          typeof args.limit === 'number'
            ? `Hız limiti ${nextLimit} km/h`
            : nextAlert
              ? 'Sesli hız uyarısı açıldı'
              : 'Sesli hız uyarısı kapatıldı';
        addLog('action', msg, name);
        showToast(msg);
        return { ok: true, speedLimit: nextLimit, alertEnabled: nextAlert };
      }

      if (name === 'control_vehicle_obd') {
        const action = String(args.action || 'open').toLowerCase();
        setVehicleTab('obd');
        setScreen('vehicle');
        if (action === 'connect_ble') {
          void connectObdBle();
          addLog('action', 'ELM327 Bluetooth bağlantısı başlatıldı', name);
          return { ok: true, action: 'connecting_ble' };
        }
        if (action === 'start_demo' || (action === 'read' && s.obdMode === 'disconnected')) {
          startDemoObd();
          addLog('action', 'OBD-II verileri getirildi (Demo)', name);
          return { ok: true, mode: 'demo', data: stateRef.current.obdData };
        }
        if (action === 'disconnect') {
          disconnectObd();
          addLog('action', 'OBD bağlantısı kesildi', name);
          return { ok: true, mode: 'disconnected' };
        }
        if (action === 'read_dtc') {
          void readObdDtc();
          addLog('action', 'Arıza kodları (DTC) tarandı', name);
          return { ok: true, dtcCodes: stateRef.current.obdData.dtcCodes };
        }
        if (action === 'clear_dtc') {
          void clearObdDtc();
          addLog('action', 'Arıza kodları temizlendi', name);
          return { ok: true, cleared: true };
        }
        void refreshObdOnce();
        addLog('action', 'OBD-II araç ekranı açıldı', name);
        return { ok: true, data: stateRef.current.obdData, mode: s.obdMode };
      }

      if (name === 'check_fuel') {
        const action = String(args.action || 'status').toLowerCase();
        if (action === 'nearest_station') {
          const dest = navigateToQuery('En Yakın Benzinlik', 'fuel');
          setScreen('navigation');
          addLog('action', `Rota · ${dest.name}`, name);
          showToast(`Rota · ${dest.name}`);
          return { ok: true, destination: dest.name, etaMin: dest.etaMin };
        }
        setVehicleTab('fuel');
        setScreen('vehicle');
        const remainingL = Number(
          ((s.tankCapacityLiters * s.obdData.fuelLevelPct) / 100).toFixed(1)
        );
        const rangeKm =
          s.avgConsumptionL100 > 0
            ? Math.round((remainingL / s.avgConsumptionL100) * 100)
            : 0;
        const msg = `Yakıt %${s.obdData.fuelLevelPct} (~${remainingL} L · ${rangeKm} km menzil)`;
        addLog('action', msg, name);
        showToast(msg);
        return {
          ok: true,
          fuelLevelPct: s.obdData.fuelLevelPct,
          remainingLiters: remainingL,
          estimatedRangeKm: rangeKm,
          avgConsumptionL100: s.avgConsumptionL100,
        };
      }

      if (name === 'launch_app') {
        const appId = String(args.app || 'radarbot').toLowerCase();
        if (appId === 'radarbot' || appId === 'radarbot_gold') {
          launchRadarbot(appId === 'radarbot_gold' ? 'gold' : 'free');
          addLog('action', 'Radarbot uygulaması başlatıldı', name);
          return { ok: true, launched: appId };
        }
        if (appId === 'youtube_music') {
          setScreen('youtube_music');
          addLog('action', 'YouTube Müzik açıldı', name);
          return { ok: true, screen: 'youtube_music' };
        }
        if (appId === 'google_maps' || appId === 'yandex' || appId === 'waze') {
          const dest = s.activeDestination || s.destinations[0];
          const url = getExternalMapUrl(appId, dest);
          setScreen('navigation');
          addLog('action', `${appId} bağlantısı hazır`, name);
          showToast(`${appId} başlatma ekranı açıldı`);
          return { ok: true, url };
        }
        if (appId === 'play_store' || appId === 'playstore' || appId === 'google_play') {
          launchPlayStore();
          addLog('action', 'Google Play Store açıldı', name);
          return { ok: true, launched: 'play_store' };
        }
      }

      return { ok: false, error: `Bilinmeyen araç komutu: ${name}` };
    },
    [
      addLog,
      clearObdDtc,
      connectObdBle,
      disconnectObd,
      handleNext,
      handlePrev,
      hangupCall,
      launchPlayStore,
      launchRadarbot,
      navigateToQuery,
      playTrackByIndex,
      readObdDtc,
      refreshObdOnce,
      searchYouTubeMusic,
      showToast,
      startCall,
      startDemoObd,
      togglePlay,
      tuneRadio,
    ]
  );

  // Stop / start Gemini Live voice session
  const stopVoice = useCallback(() => {
    liveClientRef.current?.stop();
    audioEngine.playChime('close');
    setLiveInputText('');
    setLiveOutputText('');
  }, []);

  const toggleVoice = useCallback(async () => {
    cancelAutoHome();
    setVoiceOpen(true);
    setVoiceError(null);

    if (liveClientRef.current?.isActive()) {
      stopVoice();
      return;
    }

    audioEngine.playChime('activate');

    if (!liveClientRef.current) {
      liveClientRef.current = new GeminiLiveClient(
        {
          onStatus: (status, detail) => {
            setVoiceStatus(status);
            if (status === 'error' && detail) {
              setVoiceError(detail);
            }
            if (status === 'listening') {
              setVoiceError(null);
            }
          },
          onInputTranscript: (text) => {
            inputBufferRef.current += text;
            setLiveInputText(inputBufferRef.current);
          },
          onOutputTranscript: (text) => {
            if (inputBufferRef.current.trim()) {
              addLog('user', inputBufferRef.current.trim());
              inputBufferRef.current = '';
              setLiveInputText('');
            }
            outputBufferRef.current += text;
            setLiveOutputText(outputBufferRef.current);
          },
          onAudioLevel: (lvl) => {
            setVoiceLevel(lvl);
          },
          onSpeechActive: (active) => {
            setSpeechDetected(active);
          },
          onToolCall: (name, args) => {
            const result = executeToolCall(name, args);
            audioEngine.playChime('confirm');
            const staysOnScreen =
              name === 'switch_screen' &&
              typeof args.screen === 'string' &&
              args.screen !== 'home';
            if (!staysOnScreen) {
              scheduleAutoHome(1700);
            }
            return result;
          },
        },
        noiseMode
      );
    }

    // Flush buffers on fresh session
    inputBufferRef.current = '';
    outputBufferRef.current = '';
    setLiveInputText('');
    setLiveOutputText('');

    liveClientRef.current.setNoiseMode(noiseMode);
    await liveClientRef.current.start(stateRef.current.selectedVoice, buildVehicleContext());
  }, [addLog, buildVehicleContext, cancelAutoHome, executeToolCall, noiseMode, scheduleAutoHome, stopVoice]);

  // Send typed text command (uses active Live session OR /api/command)
  const sendTextCommand = useCallback(
    async (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      cancelAutoHome();
      setVoiceOpen(true);
      setVoiceError(null);
      addLog('user', cleaned);

      if (liveClientRef.current?.isActive()) {
        liveClientRef.current.sendText(cleaned);
        return;
      }

      setIsSendingText(true);
      try {
        const res = await fetch('/api/command', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: cleaned,
            vehicleContext: buildVehicleContext(),
          }),
        });
        const data = (await res.json()) as {
          reply?: string;
          toolCalls?: Array<{ name: string; args: Record<string, unknown> }>;
          error?: string;
        };

        if (!res.ok) {
          setVoiceError(data.error || 'Komut işlenemedi.');
          return;
        }

        if (Array.isArray(data.toolCalls) && data.toolCalls.length > 0) {
          let stayOnTarget = false;
          for (const call of data.toolCalls) {
            executeToolCall(call.name, call.args || {});
            if (
              call.name === 'switch_screen' &&
              typeof call.args?.screen === 'string' &&
              call.args.screen !== 'home'
            ) {
              stayOnTarget = true;
            }
          }
          audioEngine.playChime('confirm');
          if (!stayOnTarget) {
            scheduleAutoHome(1700);
          }
        }
        if (data.reply) {
          addLog('assistant', data.reply);
          setLiveOutputText(data.reply);
        }
      } catch {
        setVoiceError('Sunucuya ulaşılamadı. Lütfen bağlantınızı kontrol edin.');
      } finally {
        setIsSendingText(false);
      }
    },
    [addLog, buildVehicleContext, cancelAutoHome, executeToolCall, scheduleAutoHome]
  );

  // Flush final transcript line when live speaking ends
  useEffect(() => {
    if (voiceStatus === 'listening' && outputBufferRef.current.trim()) {
      addLog('assistant', outputBufferRef.current.trim());
      outputBufferRef.current = '';
    }
  }, [addLog, voiceStatus]);

  // Global Steering Wheel Key (SWC) listener + Key Learning mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTypingField =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

      const s = stateRef.current;

      // Capture mode for TS10 KeyStudy screen
      if (s.learningAction) {
        e.preventDefault();
        const code = e.code || e.key;
        const label = keyCodeToLabel(e.code, e.key);
        setLastPressedKey(`${code} (${label})`);
        setSwcBindings((prev) =>
          prev.map((b) => (b.action === s.learningAction ? { ...b, keyCode: code, keyLabel: label } : b))
        );
        setLearningAction(null);
        showToast(`Direksiyon tuşu kaydedildi: ${label}`);
        audioEngine.playChime('confirm');
        return;
      }

      if (isTypingField) return;

      const pressedCode = e.code || e.key;
      setLastPressedKey(pressedCode);

      // Hardware media keys work out of the box too
      const match = s.swcBindings.find((b) => b.keyCode === pressedCode);
      const action =
        match?.action ||
        (pressedCode === 'MediaPlayPause'
          ? 'play_pause'
          : pressedCode === 'MediaTrackNext'
            ? 'track_next'
            : pressedCode === 'MediaTrackPrevious'
              ? 'track_prev'
              : null);

      if (!action) return;
      e.preventDefault();

      switch (action) {
        case 'voice_toggle':
          void toggleVoice();
          break;
        case 'track_next':
          handleNext();
          break;
        case 'track_prev':
          handlePrev();
          break;
        case 'play_pause':
          togglePlay();
          break;
        case 'volume_up':
          setMuted(false);
          setVolume((v) => {
            const next = Math.min(100, v + 10);
            showToast(`Ses %${next}`);
            return next;
          });
          break;
        case 'volume_down':
          setMuted(false);
          setVolume((v) => {
            const next = Math.max(0, v - 10);
            showToast(`Ses %${next}`);
            return next;
          });
          break;
        case 'mute_toggle':
          setMuted((m) => {
            showToast(!m ? 'Ses kapatıldı' : 'Ses açıldı');
            return !m;
          });
          break;
        case 'open_nav':
          setScreen('navigation');
          break;
        case 'open_radio':
          setScreen('radio');
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, showToast, togglePlay, toggleVoice]);

  // Support `?voice=1` and `?screen=...` deep links (TS10 MacroDroid/Tasker & PWA shortcuts)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedScreen = params.get('screen') as ScreenId | null;
    if (requestedScreen && NAV_ITEMS.some((n) => n.id === requestedScreen)) {
      setScreen(requestedScreen);
    }
    if (params.get('voice') === '1') {
      setVoiceOpen(true);
      const timer = window.setTimeout(() => {
        void toggleVoice();
      }, 450);
      return () => window.clearTimeout(timer);
    }
  }, [toggleVoice]);

  // Startup automation: auto-resume YouTube Music + auto-launch Radarbot once per session
  useEffect(() => {
    if (startupInitDoneRef.current) return;
    startupInitDoneRef.current = true;

    const timer = window.setTimeout(() => {
      // 1) Auto-resume YouTube Music from where it left off
      if (autoYtMusic) {
        const last = stateRef.current.ytActiveTrack || stateRef.current.ytSavedTracks[0];
        if (last) {
          setAudioSource('youtube_music');
          setYtActiveTrack(last);
          setIsPlaying(true);
          showToast(
            ytProgressRef.current > 3
              ? `YT Müzik devam ediyor · ${last.title}`
              : `YT Müzik başlatılıyor · ${last.title}`
          );
        } else {
          void searchYouTubeMusic('Türkçe yol şarkıları mix', true);
        }
      }

      // 2) Auto-launch Radarbot once per session (real intent on Android TS10)
      if (autoRadarbot) {
        let alreadyLaunched = false;
        try {
          alreadyLaunched = sessionStorage.getItem('ts10_radarbot_auto_done') === '1';
          if (!alreadyLaunched) sessionStorage.setItem('ts10_radarbot_auto_done', '1');
        } catch {
          // ignore
        }
        if (!alreadyLaunched) {
          const isAndroid = /Android/i.test(navigator.userAgent);
          if (isAndroid) {
            const anchor = document.createElement('a');
            anchor.href = RADARBOT_ANDROID_INTENT;
            anchor.rel = 'noopener noreferrer';
            document.body.appendChild(anchor);
            anchor.click();
            document.body.removeChild(anchor);
            showToast('Radarbot otomatik başlatılıyor...');
          }
        }
      }
    }, 650);

    return () => window.clearTimeout(timer);
  }, [autoRadarbot, autoYtMusic, searchYouTubeMusic, showToast]);

  // Cleanup audio, auto-home timer & WS on unmount
  useEffect(() => {
    return () => {
      cancelAutoHome();
      liveClientRef.current?.stop();
      audioEngine.stop();
    };
  }, [cancelAutoHome]);

  const handleUploadAudio = (file: File) => {
    const url = URL.createObjectURL(file);
    const cleanTitle = file.name.replace(/\.[^.]+$/, '');
    const newTrack: MusicTrack = {
      id: `local-${Date.now()}`,
      title: cleanTitle,
      artist: 'Cihaz Belleği',
      album: 'Yüklenen Ses',
      genre: 'Yerel MP3 / WAV',
      durationSec: 210,
      coverUrl: INITIAL_TRACKS[0].coverUrl,
      cropBorder: true,
      bpm: 100,
      chordRoots: [65.41],
      keywords: [cleanTitle.toLocaleLowerCase('tr')],
      localObjectUrl: url,
    };
    setTracks((prev) => {
      const next = [newTrack, ...prev];
      setActiveTrackIndex(0);
      setAudioSource('music');
      setIsPlaying(true);
      setProgressSec(0);
      audioEngine.startTrack(newTrack);
      return next;
    });
    showToast(`Eklendi · ${cleanTitle}`);
  };

  const activeTrack = tracks[activeTrackIndex] ?? tracks[0];
  const activeStation =
    RADIO_STATIONS.find((s) => Math.abs(s.frequency - radioFrequency) < 0.06) ?? RADIO_STATIONS[0];
  const voiceKeyLabel =
    swcBindings.find((b) => b.action === 'voice_toggle')?.keyLabel || 'Space';

  return (
    <div className="h-[100dvh] w-screen overflow-hidden flex items-center justify-center bg-[#020408]">
      <div
        style={getResolutionFrameStyle(resolutionPreset)}
        className={`relative overflow-hidden flex flex-col transition-colors duration-200 ${activeTheme.canvasBg} ${activeTheme.textPrimary} ${
          resolutionPreset !== 'auto'
            ? `border shadow-2xl ${activeTheme.borderClass}`
            : ''
        }`}
      >
        {/* Dimmer overlay controlled by TS10 display brightness */}
        <div
          className="pointer-events-none absolute inset-0 z-40 bg-black transition-opacity duration-200"
          style={{ opacity: Math.max(0, (100 - brightness) / 145) }}
        />

        {/* Authentic Slim TS10 Top Status Bar */}
        <header
          className={`relative z-30 h-10 shrink-0 border-b px-3 flex items-center justify-between gap-3 ${activeTheme.chromeBg} ${activeTheme.borderClass}`}
        >
        {/* Left: Brand & Active Screen */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setScreen('home')}
            className="font-display text-sm font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
          >
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: activeTheme.accentHex }}
            />
            <span>TS10</span>
          </button>
          <span className={`text-xs ${activeTheme.textMuted}`}>·</span>
          <span className={`text-xs font-medium truncate ${activeTheme.textMuted}`}>
            {NAV_ITEMS.find((n) => n.id === screen)?.label || 'Ana Ekran'}
          </span>
        </div>

        {/* Center: Date & Clock */}
        <div className="hidden sm:flex items-center gap-2.5 font-mono text-xs tabular-nums">
          <span className="font-semibold">{clock}</span>
          <span className={`opacity-50 ${activeTheme.textMuted}`}>·</span>
          <span className={activeTheme.textMuted}>{dateLabel}</span>
        </div>

        {/* Right: Overspeed badge, Head unit status icons & Theme Picker */}
        <div className="flex items-center gap-2.5 shrink-0">
          {liveSpeedInfo.isOver && (
            <button
              type="button"
              onClick={() => setScreen('home')}
              className="min-h-[28px] px-2.5 rounded-lg inline-flex items-center gap-1.5 bg-red-600 text-white text-xs font-mono font-bold tabular-nums shadow-sm cursor-pointer whitespace-nowrap"
              title="Hız limiti aşıldı"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>
                {liveSpeedInfo.speed} / {speedLimit}
              </span>
            </button>
          )}
          <div className={`hidden md:flex items-center gap-2 ${activeTheme.textMuted}`}>
            <button
              type="button"
              onClick={() => setScreen('settings')}
              title="Bluetooth ayarları"
              className="cursor-pointer hover:opacity-100"
            >
              <Bluetooth
                className={`h-3.5 w-3.5 ${
                  btDevices.some((d) => d.connected) ? 'text-sky-400' : ''
                }`}
              />
            </button>
            <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
            <button
              type="button"
              onClick={requestLocationPermission}
              title={userCoords ? 'GPS konumu aktif' : 'Konum izni iste'}
              className="cursor-pointer"
            >
              <Satellite
                className={`h-3.5 w-3.5 ${
                  permissions.geolocation === 'granted' ? 'text-emerald-400' : ''
                }`}
              />
            </button>
          </div>

          <PWAInstallButton theme={activeTheme} onNotify={showToast} />

          <div className="relative">
            <button
              type="button"
              onClick={() => setThemePickerOpen((o) => !o)}
              className={`min-h-[30px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap cursor-pointer border transition-colors ${activeTheme.borderClass} ${
                activeTheme.isDark ? 'bg-white/[0.04] hover:bg-white/[0.1]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label="TS10 Tema Seç"
            >
              <Palette className="h-3.5 w-3.5" style={{ color: activeTheme.accentHex }} />
              <span>{activeTheme.name}</span>
            </button>

            {themePickerOpen && (
              <div
                className={`absolute right-0 top-10 z-50 w-56 rounded-2xl border p-2 shadow-2xl ${activeTheme.chromeBg} ${activeTheme.borderClass}`}
              >
                <p className={`px-2.5 py-1.5 text-[11px] font-semibold ${activeTheme.textMuted}`}>
                  TS10 Tema Görünümü
                </p>
                <div className="space-y-1">
                  {TS10_THEME_LIST.map((t) => {
                    const selected = t.id === ts10ThemeId;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setTs10ThemeId(t.id);
                          setThemePickerOpen(false);
                          showToast(`Tema · ${t.name}`);
                        }}
                        className={`w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          selected
                            ? `${t.accentSoft} border`
                            : activeTheme.isDark
                              ? 'hover:bg-white/[0.06] border border-transparent'
                              : 'hover:bg-slate-100 border border-transparent'
                        }`}
                      >
                        <span
                          className="h-4 w-4 rounded-full shrink-0 border border-white/20"
                          style={{ backgroundColor: t.swatchHex }}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{t.name}</p>
                          <p className={`text-[10px] truncate ${activeTheme.textMuted}`}>{t.subtitle}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Startup & Assistant Automation toggles */}
                <div className={`mt-2 pt-2 border-t space-y-1 ${activeTheme.borderClass}`}>
                  <p className={`px-2.5 py-1 text-[11px] font-semibold ${activeTheme.textMuted}`}>
                    Otomatik Başlatma
                  </p>
                  {[
                    {
                      label: 'Oto YouTube Müzik',
                      sub: 'Kaldığı yerden çal',
                      checked: autoYtMusic,
                      toggle: () => {
                        setAutoYtMusic((v) => {
                          showToast(!v ? 'Oto YouTube Müzik açıldı' : 'Oto YouTube Müzik kapatıldı');
                          return !v;
                        });
                      },
                    },
                    {
                      label: 'Oto Radarbot',
                      sub: 'Açılışta çalıştır',
                      checked: autoRadarbot,
                      toggle: () => {
                        setAutoRadarbot((v) => {
                          showToast(!v ? 'Oto Radarbot açıldı' : 'Oto Radarbot kapatıldı');
                          return !v;
                        });
                      },
                    },
                    {
                      label: 'İşlem → Ana Ekran',
                      sub: 'Asistan sonrası dön',
                      checked: autoHomeAfterAssistant,
                      toggle: () => {
                        setAutoHomeAfterAssistant((v) => {
                          showToast(!v ? 'Otomatik ana ekran dönüşü açıldı' : 'Otomatik ana ekran dönüşü kapatıldı');
                          return !v;
                        });
                      },
                    },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={opt.toggle}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                        activeTheme.isDark ? 'hover:bg-white/[0.06]' : 'hover:bg-slate-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{opt.label}</p>
                        <p className={`text-[10px] truncate ${activeTheme.textMuted}`}>{opt.sub}</p>
                      </div>
                      <span
                        className={`h-5 w-9 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                          opt.checked ? '' : activeTheme.isDark ? 'bg-white/15' : 'bg-slate-300'
                        }`}
                        style={opt.checked ? { backgroundColor: activeTheme.accentHex } : undefined}
                      >
                        <span
                          className={`h-4 w-4 rounded-full bg-white shadow transition-transform ${
                            opt.checked ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Center TS10 Body: Left Vertical Driver Dock + Screen Viewport */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Authentic TS10 Left Vertical Driver Dock */}
        <aside
          className={`hidden md:flex w-[70px] shrink-0 flex-col items-center justify-between py-1.5 border-r ${activeTheme.chromeBg} ${activeTheme.borderClass}`}
          aria-label="TS10 Sürücü Menüsü"
        >
          <div className="flex flex-col items-center gap-1 w-full px-1 overflow-y-auto ts10-scroll">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    cancelAutoHome();
                    setScreen(item.id);
                  }}
                  className={`w-full min-h-[46px] rounded-xl flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer border ${
                    active
                      ? `${activeTheme.accentSoft} border`
                      : 'border-transparent hover:bg-white/[0.06]'
                  }`}
                  title={item.label}
                >
                  <Icon
                    className="h-[17px] w-[17px]"
                    style={{
                      color: active
                        ? item.id === 'youtube_music'
                          ? '#E11D48'
                          : activeTheme.accentHex
                        : undefined,
                    }}
                  />
                  <span
                    className={`text-[9.5px] font-medium leading-none truncate max-w-[58px] ${
                      active ? '' : activeTheme.textMuted
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Active Infotainment Screen Container */}
        <main
          className={`flex-1 min-w-0 min-h-0 ts10-scroll p-2.5 ${
            screen === 'home' ? 'overflow-hidden' : 'overflow-y-auto'
          } ${voiceOpen ? 'pb-48' : ''}`}
          onClick={() => {
            if (themePickerOpen) setThemePickerOpen(false);
          }}
        >
          {/* Mobile horizontal navigation bar */}
          <div className="flex md:hidden items-center gap-1.5 overflow-x-auto pb-3 mb-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    cancelAutoHome();
                    setScreen(item.id);
                  }}
                  className={`min-h-[38px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border ${
                    active
                      ? `${activeTheme.accentSoft} border`
                      : `${activeTheme.borderClass} ${activeTheme.surfaceBg}`
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active TS10 View */}
          {screen === 'home' && (
            <Ts10LauncherHome
              theme={activeTheme}
              isYtPlaying={isPlaying && audioSource === 'youtube_music'}
              activeYtTrack={ytActiveTrack}
              hasYtQueue={ytSearchResults.length > 0 || ytSavedTracks.length > 0}
              activeDestination={activeDestination}
              allDestinations={destinations}
              voiceStatus={voiceStatus}
              voiceKeyLabel={voiceKeyLabel}
              speedLimit={speedLimit}
              speedAlertEnabled={speedAlertEnabled}
              onChangeSpeedLimit={(limit) => {
                const clamped = Math.max(30, Math.min(180, Math.round(limit)));
                setSpeedLimit(clamped);
                showToast(`Hız limiti ${clamped} km/h`);
              }}
              onToggleSpeedAlert={() => {
                setSpeedAlertEnabled((prev) => {
                  showToast(!prev ? 'Hız uyarısı açıldı' : 'Hız uyarısı kapatıldı');
                  return !prev;
                });
              }}
              onSpeedStateChange={(speed, isOver) => {
                setLiveSpeedInfo((prev) =>
                  prev.speed === speed && prev.isOver === isOver ? prev : { speed, isOver }
                );
              }}
              onToggleYtPlay={() => {
                if (audioSource !== 'youtube_music') {
                  const pool = ytSearchResults.length > 0 ? ytSearchResults : ytSavedTracks;
                  const target = ytActiveTrack || pool[0];
                  if (target) {
                    playYtTrack(target);
                  } else {
                    setScreen('youtube_music');
                  }
                } else if (ytActiveTrack) {
                  togglePlay();
                } else {
                  setScreen('youtube_music');
                }
              }}
              onNextYtTrack={() => {
                const pool = ytSearchResults.length > 0 ? ytSearchResults : ytSavedTracks;
                if (pool.length === 0) {
                  setScreen('youtube_music');
                  return;
                }
                const curIdx = pool.findIndex((t) => t.id === ytActiveTrack?.id);
                const nextIdx = shuffleEnabled
                  ? pickRandomIndex(pool.length, curIdx)
                  : (curIdx + 1) % pool.length;
                const next = pool[nextIdx];
                playYtTrack(next);
                showToast(`YT Müzik · ${next.title}`);
              }}
              onPrevYtTrack={() => {
                const pool = ytSearchResults.length > 0 ? ytSearchResults : ytSavedTracks;
                if (pool.length === 0) {
                  setScreen('youtube_music');
                  return;
                }
                const curIdx = pool.findIndex((t) => t.id === ytActiveTrack?.id);
                const prevIdx = shuffleEnabled
                  ? pickRandomIndex(pool.length, curIdx)
                  : (curIdx - 1 + pool.length) % pool.length;
                const prev = pool[prevIdx];
                playYtTrack(prev);
                showToast(`YT Müzik · ${prev.title}`);
              }}
              onSwitchScreen={setScreen}
              onSelectDestination={(dest) => {
                setActiveDestination(dest);
                showToast(`Rota · ${dest.name} (${dest.etaMin} dk)`);
              }}
              onTriggerVoice={() => void toggleVoice()}
              volume={volume}
              muted={muted}
              eqPreset={eqPreset}
              shuffleEnabled={shuffleEnabled}
              onToggleShuffle={toggleShuffle}
              voiceDucking={
                voiceStatus === 'listening' ||
                voiceStatus === 'speaking' ||
                voiceStatus === 'connecting'
              }
              gaugeStyle={gaugeStyle}
              mapProvider={mapProvider}
              userCoords={userCoords}
              onChangeGaugeStyle={(style) => {
                setGaugeStyle(style);
                showToast(`Kadran · ${style.toUpperCase()}`);
              }}
              onChangeMapProvider={(provider) => {
                setMapProvider(provider);
                showToast(provider === 'google' ? 'Google Maps seçildi' : 'TS10 Harita seçildi');
              }}
              onRequestLocationPermission={requestLocationPermission}
            />
          )}

        {screen === 'music' && (
          <MediaView
            darkMode={darkMode}
            tracks={tracks}
            activeTrackIndex={activeTrackIndex}
            isPlaying={isPlaying && audioSource === 'music'}
            progressSec={progressSec}
            volume={volume}
            muted={muted}
            eqPreset={eqPreset}
            shuffleEnabled={shuffleEnabled}
            onSelectTrack={(idx) => playTrackByIndex(idx)}
            onTogglePlay={() => {
              if (audioSource !== 'music') playTrackByIndex(activeTrackIndex);
              else togglePlay();
            }}
            onNext={handleNext}
            onPrev={handlePrev}
            onToggleShuffle={toggleShuffle}
            onSeek={(sec) => setProgressSec(sec)}
            onVolumeChange={(val) => {
              setMuted(false);
              setVolume(val);
            }}
            onToggleMute={() => setMuted((m) => !m)}
            onEqChange={setEqPreset}
            onUploadFile={handleUploadAudio}
          />
        )}

        {/* Keep YouTube Music mounted while active so audio keeps playing across tabs */}
        <div className={screen === 'youtube_music' ? 'block' : 'hidden'}>
          <YouTubeMusicView
            darkMode={darkMode}
            activeTrack={ytActiveTrack}
            searchResults={ytSearchResults}
            savedTracks={ytSavedTracks}
            isPlaying={isPlaying && audioSource === 'youtube_music'}
            isSearching={ytIsSearching}
            searchError={ytSearchError}
            lastSearchQuery={ytLastQuery}
            volume={volume}
            muted={muted}
            shuffleEnabled={shuffleEnabled}
            startSec={ytResumeStartSec}
            voiceDucking={
              voiceStatus === 'listening' ||
              voiceStatus === 'speaking' ||
              voiceStatus === 'connecting'
            }
            onSearch={(q) => void searchYouTubeMusic(q, true)}
            onPlayTrack={(t) => playYtTrack(t)}
            onTogglePlay={() => {
              if (audioSource !== 'youtube_music' && ytActiveTrack) {
                playYtTrack(ytActiveTrack);
              } else {
                setIsPlaying((p) => !p);
              }
            }}
            onNext={handleNext}
            onPrev={handlePrev}
            onToggleShuffle={toggleShuffle}
            onToggleSave={(track) => {
              setYtSavedTracks((prev) => {
                const exists = prev.some((t) => t.id === track.id);
                if (exists) {
                  showToast('Kayıtlı listeden çıkarıldı');
                  return prev.filter((t) => t.id !== track.id);
                }
                showToast('YouTube Müzik listesine eklendi');
                return [{ ...track, source: 'saved' }, ...prev];
              });
            }}
            onRemoveSaved={(id) => {
              setYtSavedTracks((prev) => prev.filter((t) => t.id !== id));
              showToast('Kayıtlı listeden çıkarıldı');
            }}
            onVolumeChange={(val) => {
              setMuted(false);
              setVolume(val);
            }}
            onToggleMute={() => setMuted((m) => !m)}
          />
        </div>

        {screen === 'navigation' && (
          <NavigationView
            darkMode={darkMode}
            destinations={destinations}
            activeDestination={activeDestination}
            mapProvider={mapProvider}
            userCoords={userCoords}
            onChangeMapProvider={setMapProvider}
            onRequestLocation={requestLocationPermission}
            onSelectDestination={(dest) => {
              setActiveDestination(dest);
              showToast(`Rota · ${dest.name}`);
            }}
            onCustomNavigate={(q) => {
              const dest = navigateToQuery(q);
              showToast(`Rota · ${dest.name}`);
            }}
            onSavePlaceAddress={handleSavePlaceAddress}
            onCancelNavigation={() => {
              setActiveDestination(null);
              showToast('Rota iptal edildi');
            }}
          />
        )}

        {screen === 'radio' && (
          <RadioView
            darkMode={darkMode}
            stations={RADIO_STATIONS}
            frequency={radioFrequency}
            isOn={radioOn && isPlaying && audioSource === 'radio'}
            onTogglePower={() => {
              if (radioOn && isPlaying && audioSource === 'radio') {
                setRadioOn(false);
                setIsPlaying(false);
                audioEngine.stop();
              } else {
                tuneRadio(radioFrequency, true);
              }
            }}
            onTune={(freq) => tuneRadio(freq, true)}
            onSelectStation={(st) => {
              tuneRadio(st.frequency, true);
              showToast(`Radyo · ${st.name}`);
            }}
            onStep={(dir) => {
              const nextFreq = Math.max(87.5, Math.min(108.0, Number((radioFrequency + dir * 0.2).toFixed(1))));
              tuneRadio(nextFreq, true);
            }}
          />
        )}

        {screen === 'phone' && (
          <PhoneView
            darkMode={darkMode}
            contacts={contacts}
            phoneState={phoneState}
            contactsPermissionState={permissions.contacts}
            onCall={(name, phone) => {
              startCall(name, phone);
              showToast(`Aranıyor · ${name}`);
            }}
            onHangup={() => {
              hangupCall();
              showToast('Arama kapatıldı');
            }}
            onAddContact={handleAddContact}
            onDeleteContact={handleDeleteContact}
            onImportContactsFromDevice={() => void importContactsFromDevice()}
          />
        )}

        {screen === 'climate' && (
          <ClimateView
            darkMode={darkMode}
            climate={climate}
            brightness={brightness}
            onUpdateClimate={(patch) => setClimate((prev) => ({ ...prev, ...patch }))}
            onBrightnessChange={setBrightness}
            onToggleTheme={() => setTs10ThemeId((prev) => (prev === 'daylight' ? 'obsidian' : 'daylight'))}
          />
        )}

        {screen === 'vehicle' && (
          <VehicleObdView
            theme={activeTheme}
            obdMode={obdMode}
            obdError={obdError}
            obdData={obdData}
            tankCapacityLiters={tankCapacityLiters}
            avgConsumptionL100={avgConsumptionL100}
            fuelEntries={fuelEntries}
            speedLimit={speedLimit}
            activeTab={vehicleTab}
            onTabChange={setVehicleTab}
            onConnectBle={() => void connectObdBle()}
            onStartDemo={startDemoObd}
            onDisconnectObd={disconnectObd}
            onRefreshObd={() => void refreshObdOnce()}
            onReadDtc={() => void readObdDtc()}
            onClearDtc={() => void clearObdDtc()}
            onTankCapacityChange={setTankCapacityLiters}
            onAvgConsumptionChange={setAvgConsumptionL100}
            onAddFuelEntry={(entry) => {
              setFuelEntries((prev) => [{ ...entry, id: `fuel-${Date.now()}` }, ...prev]);
              showToast(`Yakıt kaydı eklendi · ${entry.liters} L`);
            }}
            onDeleteFuelEntry={(id) => {
              setFuelEntries((prev) => prev.filter((e) => e.id !== id));
              showToast('Yakıt kaydı silindi');
            }}
            onLaunchRadarbot={launchRadarbot}
            onFindNearestFuel={() => {
              const dest = navigateToQuery('En Yakın Benzinlik', 'fuel');
              setScreen('navigation');
              showToast(`Rota · ${dest.name}`);
            }}
          />
        )}

        {screen === 'steering' && (
          <SteeringSetupView
            darkMode={darkMode}
            bindings={swcBindings}
            learningAction={learningAction}
            selectedVoice={selectedVoice}
            voiceOptions={VOICE_OPTIONS}
            lastPressedKey={lastPressedKey}
            onStartLearn={setLearningAction}
            onResetBindings={() => {
              setSwcBindings(DEFAULT_SWC_BINDINGS);
              showToast('Direksiyon tuşları varsayılana sıfırlandı');
            }}
            onSelectVoice={(voiceId) => {
              setSelectedVoice(voiceId);
              showToast(`Ses tonu · ${voiceId}`);
            }}
          />
        )}

        {screen === 'settings' && (
          <SettingsView
            theme={activeTheme}
            themeId={ts10ThemeId}
            gaugeStyle={gaugeStyle}
            mapProvider={mapProvider}
            brightness={brightness}
            permissions={permissions}
            userCoords={userCoords}
            btDevices={btDevices}
            homeAddress={destinations.find((d) => d.category === 'home')?.address || ''}
            workAddress={destinations.find((d) => d.category === 'work')?.address || ''}
            autoYtMusic={autoYtMusic}
            autoRadarbot={autoRadarbot}
            autoHomeAfterAssistant={autoHomeAfterAssistant}
            speedLimit={speedLimit}
            speedAlertEnabled={speedAlertEnabled}
            selectedVoice={selectedVoice}
            voiceOptions={VOICE_OPTIONS}
            noiseMode={noiseMode}
            deviceProfile={deviceProfile}
            resolutionPreset={resolutionPreset}
            onSelectResolution={(preset) => {
              setResolutionPreset(preset);
              showToast(preset === 'auto' ? 'Çözünürlük · Cihaza göre otomatik' : `Çözünürlük · ${preset.replace('x', '×')}`);
            }}
            onOpenHardwareSetup={() => setDeviceSetupOpen(true)}
            onSelectTheme={(id) => {
              setTs10ThemeId(id);
              showToast(`Tema · ${TS10_THEMES[id].name}`);
            }}
            onChangeGaugeStyle={(style) => {
              setGaugeStyle(style);
              showToast(`Kadran · ${style.toUpperCase()}`);
            }}
            onChangeMapProvider={(provider) => {
              setMapProvider(provider);
              showToast(provider === 'google' ? 'Google Maps seçildi' : 'TS10 Harita seçildi');
            }}
            onBrightnessChange={setBrightness}
            onRequestMicrophone={() => void requestMicrophonePermission()}
            onRequestLocation={requestLocationPermission}
            onImportContacts={() => void importContactsFromDevice()}
            onPairBluetooth={() => void pairBluetoothDevice()}
            onAddManualBluetooth={addManualBluetoothDevice}
            onToggleBluetoothConnect={toggleBluetoothConnect}
            onDeleteBluetooth={deleteBluetoothDevice}
            onSavePlaceAddress={handleSavePlaceAddress}
            onToggleAutoYt={() =>
              setAutoYtMusic((v) => {
                showToast(!v ? 'Oto YouTube Müzik açıldı' : 'Oto YouTube Müzik kapatıldı');
                return !v;
              })
            }
            onToggleAutoRadarbot={() =>
              setAutoRadarbot((v) => {
                showToast(!v ? 'Oto Radarbot açıldı' : 'Oto Radarbot kapatıldı');
                return !v;
              })
            }
            onToggleAutoHome={() =>
              setAutoHomeAfterAssistant((v) => {
                showToast(!v ? 'Otomatik ana ekran dönüşü açıldı' : 'Otomatik ana ekran dönüşü kapatıldı');
                return !v;
              })
            }
            onChangeSpeedLimit={(limit) => {
              setSpeedLimit(Math.max(30, Math.min(180, Math.round(limit))));
            }}
            onToggleSpeedAlert={() =>
              setSpeedAlertEnabled((v) => {
                showToast(!v ? 'Hız uyarısı açıldı' : 'Hız uyarısı kapatıldı');
                return !v;
              })
            }
            onSelectVoice={(voiceId) => {
              setSelectedVoice(voiceId);
              showToast(`Ses tonu · ${voiceId}`);
            }}
            onChangeNoiseMode={(mode) => {
              setNoiseMode(mode);
              showToast(`Gürültü engelleme · ${mode === 'high' ? 'Yüksek' : mode === 'normal' ? 'Normal' : 'Kapalı'}`);
            }}
          />
        )}
        </main>
      </div>

      {/* Persistent TS10 Bottom Climate, Volume & Steering Wheel Gemini Live Dock */}
      <footer
        className={`relative z-30 h-14 shrink-0 border-t px-3 sm:px-4 flex items-center justify-between gap-2 ${activeTheme.chromeBg} ${activeTheme.borderClass}`}
        aria-label="TS10 Alt Kontrol Çubuğu"
      >
        {/* Driver Temp */}
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() =>
              setClimate((prev) => ({
                ...prev,
                driverTemp: Math.max(16, prev.driverTemp - 1),
                autoMode: false,
              }))
            }
            className={`h-10 w-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              activeTheme.isDark ? 'hover:bg-white/[0.08]' : 'hover:bg-slate-200'
            }`}
            aria-label="Sürücü sıcaklığını düşür"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setScreen('climate')}
            className="font-mono text-base sm:text-lg font-semibold tabular-nums min-w-[42px] text-center cursor-pointer"
          >
            {climate.driverTemp}°
          </button>
          <button
            type="button"
            onClick={() =>
              setClimate((prev) => ({
                ...prev,
                driverTemp: Math.min(30, prev.driverTemp + 1),
                autoMode: false,
              }))
            }
            className={`h-10 w-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              activeTheme.isDark ? 'hover:bg-white/[0.08]' : 'hover:bg-slate-200'
            }`}
            aria-label="Sürücü sıcaklığını artır"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {/* Center-Left: Volume Controls */}
        <div className="hidden sm:flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className={`h-10 w-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              activeTheme.isDark ? 'hover:bg-white/[0.08]' : 'hover:bg-slate-200'
            }`}
            aria-label={muted ? 'Sesi aç' : 'Sessize al'}
          >
            {muted || volume === 0 ? (
              <VolumeX className="h-4 w-4 text-amber-400" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setMuted(false);
              setVolume((v) => Math.max(0, v - 5));
            }}
            className={`h-9 w-9 rounded-lg flex items-center justify-center text-sm cursor-pointer ${
              activeTheme.isDark ? 'bg-white/[0.05] hover:bg-white/[0.11]' : 'bg-slate-200 hover:bg-slate-300'
            }`}
            aria-label="Sesi azalt"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <span className="font-mono text-xs font-semibold tabular-nums w-9 text-center">
            %{muted ? 0 : volume}
          </span>
          <button
            type="button"
            onClick={() => {
              setMuted(false);
              setVolume((v) => Math.min(100, v + 5));
            }}
            className={`h-9 w-9 rounded-lg flex items-center justify-center text-sm cursor-pointer ${
              activeTheme.isDark ? 'bg-white/[0.05] hover:bg-white/[0.11]' : 'bg-slate-200 hover:bg-slate-300'
            }`}
            aria-label="Sesi artır"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Center Prominent Steering Wheel / Gemini Live Trigger */}
        <button
          type="button"
          onClick={() => void toggleVoice()}
          className={`min-h-[44px] px-5 sm:px-7 rounded-2xl inline-flex items-center gap-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            voiceStatus === 'listening' || voiceStatus === 'speaking'
              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
              : `${activeTheme.accentBg} ${activeTheme.accentButtonText}`
          }`}
        >
          <Mic className="h-4 w-4" />
          <span>
            {voiceStatus === 'listening'
              ? 'Dinliyor...'
              : voiceStatus === 'speaking'
                ? 'Yanıtlıyor...'
                : 'Gemini Live'}
          </span>
        </button>

        {/* Center-Right: Quick A/C toggle */}
        <button
          type="button"
          onClick={() => setClimate((prev) => ({ ...prev, acOn: !prev.acOn }))}
          className={`hidden md:inline-flex min-h-[38px] px-3.5 rounded-xl items-center text-xs font-semibold cursor-pointer border transition-colors ${
            climate.acOn
              ? `${activeTheme.accentSoft} border ${activeTheme.accentText}`
              : `${activeTheme.borderClass} ${activeTheme.textMuted}`
          }`}
        >
          A/C
        </button>

        {/* Passenger Temp */}
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() =>
              setClimate((prev) => ({
                ...prev,
                passengerTemp: Math.max(16, prev.passengerTemp - 1),
                autoMode: false,
              }))
            }
            className={`h-10 w-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              activeTheme.isDark ? 'hover:bg-white/[0.08]' : 'hover:bg-slate-200'
            }`}
            aria-label="Yolcu sıcaklığını düşür"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setScreen('climate')}
            className="font-mono text-base sm:text-lg font-semibold tabular-nums min-w-[42px] text-center cursor-pointer"
          >
            {climate.passengerTemp}°
          </button>
          <button
            type="button"
            onClick={() =>
              setClimate((prev) => ({
                ...prev,
                passengerTemp: Math.min(30, prev.passengerTemp + 1),
                autoMode: false,
              }))
            }
            className={`h-10 w-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              activeTheme.isDark ? 'hover:bg-white/[0.08]' : 'hover:bg-slate-200'
            }`}
            aria-label="Yolcu sıcaklığını artır"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </footer>

      {/* Action toast confirmation */}
      {toast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
          <div
            className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-xs font-semibold shadow-xl backdrop-blur-md ${activeTheme.chromeBg} ${activeTheme.accentSoft}`}
          >
            <CheckCircle2 className="h-4 w-4" style={{ color: activeTheme.accentHex }} />
            <span>{toast}</span>
          </div>
        </div>
      )}

      {/* Gemini Live Voice Overlay */}
      <VoiceOverlay
        darkMode={darkMode}
        isOpen={voiceOpen}
        voiceStatus={voiceStatus}
        voiceLevel={voiceLevel}
        errorMessage={voiceError}
        liveInputText={liveInputText}
        liveOutputText={liveOutputText}
        logs={logs}
        isSendingText={isSendingText}
        voiceKeyLabel={voiceKeyLabel}
        noiseMode={noiseMode}
        speechDetected={speechDetected}
        onNoiseModeChange={setNoiseMode}
        onToggleMic={() => void toggleVoice()}
        onSendTextCommand={(text) => void sendTextCommand(text)}
        onClose={() => {
          stopVoice();
          setVoiceOpen(false);
        }}
      />

      {/* First-run / on-demand Device Optimization & Hardware Setup Wizard */}
      {deviceSetupOpen && (
        <DeviceSetupModal
          theme={activeTheme}
          profile={deviceProfile}
          resolutionPreset={resolutionPreset}
          permissions={permissions}
          audioReady={audioReady}
          wakeLockActive={wakeLockActive}
          onSelectResolution={(preset) => {
            setResolutionPreset(preset);
            showToast(preset === 'auto' ? 'Çözünürlük · Cihaza göre otomatik' : `Çözünürlük · ${preset.replace('x', '×')}`);
          }}
          onInitializeAudio={() => {
            const ok = audioEngine.unlock();
            setAudioReady(ok);
            if (ok) showToast('Ses sistemi hazırlandı');
            return ok;
          }}
          onRequestMicrophone={requestMicrophonePermission}
          onRequestLocation={requestLocationPermission}
          onRequestWakeLock={async () => {
            const ok = await requestScreenWakeLock();
            setWakeLockActive(ok);
            showToast(ok ? 'Sürüşte ekran açık tutma aktif' : 'Wake Lock bu cihazda desteklenmiyor');
            return ok;
          }}
          onPairBluetooth={() => void pairBluetoothDevice()}
          onImportContacts={() => void importContactsFromDevice()}
          onComplete={() => {
            try {
              localStorage.setItem(STORAGE_DEVICE_SETUP_KEY, '1');
            } catch {
              // ignore
            }
            setDeviceSetupOpen(false);
            showToast(`${deviceProfile.platformLabel} için optimize edildi`);
          }}
        />
      )}

      {/* Offline status indicator */}
      <OfflineIndicator />
      </div>
    </div>
  );
}
