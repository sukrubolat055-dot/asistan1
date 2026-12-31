export type ScreenId =
  | 'home'
  | 'music'
  | 'youtube_music'
  | 'navigation'
  | 'radio'
  | 'phone'
  | 'climate'
  | 'vehicle'
  | 'steering'
  | 'settings';

export type NavCategory =
  | 'address'
  | 'fuel'
  | 'hospital'
  | 'parking'
  | 'cafe'
  | 'home'
  | 'work'
  | 'airport';

export type VoiceStatus =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'speaking'
  | 'error';

export type EqPreset = 'Normal' | 'Bass Boost' | 'Rock' | 'Jazz' | 'Vokal';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  genre: string;
  durationSec: number;
  coverUrl: string;
  cropBorder?: boolean;
  bpm: number;
  chordRoots: number[];
  keywords: string[];
  localObjectUrl?: string;
}

export interface RadioStation {
  id: string;
  name: string;
  frequency: number;
  genre: string;
  city: string;
}

export interface NavDestination {
  id: string;
  name: string;
  address: string;
  category: NavCategory;
  distanceKm: number;
  etaMin: number;
  lat: number;
  lng: number;
  nextTurn: string;
  nextTurnDistM: number;
  mapX: number; // 0..100 vector map coord
  mapY: number; // 0..100 vector map coord
}

export interface Contact {
  id: string;
  name: string;
  relation: string;
  phone: string;
  favorite?: boolean;
}

export interface ClimateState {
  driverTemp: number;
  passengerTemp: number;
  fanSpeed: number; // 0..7
  acOn: boolean;
  autoMode: boolean;
  recirculate: boolean;
  defrostFront: boolean;
  defrostRear: boolean;
  seatHeaterDriver: number; // 0..3
  seatHeaterPassenger: number; // 0..3
}

export interface PhoneState {
  activeCall: {
    contactName: string;
    phone: string;
    startedAt: number;
    status: 'calling' | 'connected';
  } | null;
  recentCalls: Array<{
    id: string;
    name: string;
    phone: string;
    time: string;
    type: 'outgoing' | 'incoming' | 'missed';
  }>;
}

export type SwcActionId =
  | 'voice_toggle'
  | 'track_next'
  | 'track_prev'
  | 'play_pause'
  | 'volume_up'
  | 'volume_down'
  | 'mute_toggle'
  | 'open_nav'
  | 'open_radio';

export interface SwcBinding {
  action: SwcActionId;
  label: string;
  description: string;
  keyCode: string;
  keyLabel: string;
}

export interface AssistantLogEntry {
  id: string;
  role: 'user' | 'assistant' | 'action';
  text: string;
  timestamp: string;
  actionName?: string;
}

export interface VoiceOption {
  id: string;
  label: string;
  tone: string;
}

export interface YouTubeMusicTrack {
  id: string; // YouTube videoId
  title: string;
  artist: string;
  thumbnailUrl: string;
  url: string; // music.youtube.com URL
  source?: 'search' | 'link' | 'saved';
}

export type Ts10ThemeId = 'obsidian' | 'sport' | 'amber' | 'daylight';

export interface Ts10ThemeConfig {
  id: Ts10ThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  canvasBg: string;
  chromeBg: string;
  surfaceBg: string;
  surfaceHover: string;
  borderClass: string;
  textPrimary: string;
  textMuted: string;
  accentHex: string;
  accentBg: string;
  accentSoft: string;
  accentText: string;
  accentButtonText: string;
  swatchHex: string;
}

export type ObdConnectionMode = 'disconnected' | 'connecting' | 'ble' | 'demo' | 'error';

export interface ObdTelemetry {
  rpm: number;
  speedKmh: number;
  coolantTempC: number;
  fuelLevelPct: number;
  batteryVoltage: number;
  engineLoadPct: number;
  throttlePct: number;
  intakeTempC: number;
  instantConsumptionL100: number;
  dtcCodes: string[];
  lastUpdatedAt: string;
  protocol: string;
  deviceName: string;
}

export interface FuelEntry {
  id: string;
  date: string;
  odometerKm: number;
  liters: number;
  pricePerLiter: number;
  totalCost: number;
  station: string;
  fuelType: 'Benzin' | 'Dizel' | 'LPG';
  fullTank: boolean;
}

export type GaugeStyle = 'oled' | 'classic' | 'sport' | 'hud';

export type MapProvider = 'google' | 'vector';

export type BluetoothDeviceType = 'audio' | 'obd' | 'phone' | 'other';

export interface BluetoothDeviceEntry {
  id: string;
  name: string;
  type: BluetoothDeviceType;
  connected: boolean;
  lastConnectedAt: string;
}

export type PermissionStatusKind = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface PermissionStateSummary {
  microphone: PermissionStatusKind;
  geolocation: PermissionStatusKind;
  contacts: PermissionStatusKind;
}
