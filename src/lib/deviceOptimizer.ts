export type ResolutionPreset = 'auto' | '1024x600' | '1280x720' | '1920x1080' | '2000x1200';
export type DeviceClass = 'headunit' | 'phone' | 'tablet' | 'desktop';
export type UiDensity = 'compact' | 'balanced' | 'spacious';
export type PerfProfile = 'eco' | 'standard';

export interface HardwareCapabilities {
  microphone: boolean;
  geolocation: boolean;
  bluetooth: boolean;
  contacts: boolean;
  audio: boolean;
  touch: boolean;
  wakeLock: boolean;
  memoryGb: number | null;
  cpuCores: number | null;
}

export interface DeviceProfile {
  deviceClass: DeviceClass;
  platformLabel: string;
  viewportWidth: number;
  viewportHeight: number;
  screenWidth: number;
  screenHeight: number;
  dpr: number;
  orientation: 'landscape' | 'portrait';
  density: UiDensity;
  perfProfile: PerfProfile;
  resolutionLabel: string;
  recommendedPreset: ResolutionPreset;
  hardware: HardwareCapabilities;
}

export const RESOLUTION_PRESETS: Array<{
  id: ResolutionPreset;
  label: string;
  width?: number;
  height?: number;
  desc: string;
}> = [
  { id: 'auto', label: 'Otomatik', desc: 'Cihaza tam uyum' },
  { id: '1024x600', label: '1024×600', width: 1024, height: 600, desc: '7"–9" Multimedya' },
  { id: '1280x720', label: '1280×720', width: 1280, height: 720, desc: 'TS10 HD Standart' },
  { id: '1920x1080', label: '1920×1080', width: 1920, height: 1080, desc: 'Full HD Ekran' },
  { id: '2000x1200', label: '2000×1200', width: 2000, height: 1200, desc: '2K TS10 / Tablet' },
];

export function detectHardwareCapabilities(): HardwareCapabilities {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') {
    return {
      microphone: false,
      geolocation: false,
      bluetooth: false,
      contacts: false,
      audio: false,
      touch: false,
      wakeLock: false,
      memoryGb: null,
      cpuCores: null,
    };
  }

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    bluetooth?: unknown;
    contacts?: { select?: unknown };
    wakeLock?: unknown;
  };
  const win = window as Window & { webkitAudioContext?: unknown };

  return {
    microphone: typeof nav.mediaDevices?.getUserMedia === 'function',
    geolocation: 'geolocation' in nav,
    bluetooth: Boolean(nav.bluetooth),
    contacts: Boolean(nav.contacts && typeof nav.contacts.select === 'function'),
    audio: Boolean(window.AudioContext || win.webkitAudioContext),
    touch: nav.maxTouchPoints > 0 || 'ontouchstart' in window,
    wakeLock: Boolean(nav.wakeLock),
    memoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
    cpuCores: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : null,
  };
}

export function detectDeviceProfile(): DeviceProfile {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      deviceClass: 'desktop',
      platformLabel: 'Masaüstü',
      viewportWidth: 1280,
      viewportHeight: 720,
      screenWidth: 1280,
      screenHeight: 720,
      dpr: 1,
      orientation: 'landscape',
      density: 'balanced',
      perfProfile: 'standard',
      resolutionLabel: '1280×720',
      recommendedPreset: 'auto',
      hardware: detectHardwareCapabilities(),
    };
  }

  const vw = Math.round(window.visualViewport?.width || window.innerWidth || 1280);
  const vh = Math.round(window.visualViewport?.height || window.innerHeight || 720);
  const sw = Math.round(window.screen?.width || vw);
  const sh = Math.round(window.screen?.height || vh);
  const dpr = Number((window.devicePixelRatio || 1).toFixed(2));
  const orientation: 'landscape' | 'portrait' = vw >= vh ? 'landscape' : 'portrait';
  const hardware = detectHardwareCapabilities();

  const ua = navigator.userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isIPad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && hardware.touch);
  const isIPhone = /iPhone/i.test(ua);
  const isHeadUnitRatio =
    isAndroid &&
    orientation === 'landscape' &&
    ((sw >= 1000 && sh >= 580 && sh <= 800) || (sw >= 1900 && sh >= 1150) || /TS10|UIS7862|FYT|Car/i.test(ua));

  let deviceClass: DeviceClass = 'desktop';
  let platformLabel = 'Masaüstü Tarayıcı';

  if (isHeadUnitRatio) {
    deviceClass = 'headunit';
    platformLabel = 'Android Araç Multimedya (TS10)';
  } else if (isIPhone || (isAndroid && Math.min(sw, sh) < 600)) {
    deviceClass = 'phone';
    platformLabel = isIPhone ? 'iPhone' : 'Android Telefon';
  } else if (isIPad || (isAndroid && Math.min(sw, sh) >= 600)) {
    deviceClass = 'tablet';
    platformLabel = isIPad ? 'iPad Tablet' : 'Android Tablet';
  } else if (hardware.touch && orientation === 'landscape' && sw <= 1366) {
    deviceClass = 'headunit';
    platformLabel = 'Dokunmatik Multimedya Ekranı';
  }

  let density: UiDensity = 'balanced';
  if (vh <= 630 || vw <= 1060) density = 'compact';
  else if (vh >= 860 && vw >= 1400) density = 'spacious';

  const isLowMemory = hardware.memoryGb !== null && hardware.memoryGb <= 2;
  const isLowCores = hardware.cpuCores !== null && hardware.cpuCores <= 4;
  const perfProfile: PerfProfile = isLowMemory || (deviceClass === 'headunit' && isLowCores) ? 'eco' : 'standard';

  return {
    deviceClass,
    platformLabel,
    viewportWidth: vw,
    viewportHeight: vh,
    screenWidth: sw,
    screenHeight: sh,
    dpr,
    orientation,
    density,
    perfProfile,
    resolutionLabel: `${vw}×${vh}`,
    recommendedPreset: '1280x720',
    hardware,
  };
}

export function getResolutionFrameStyle(
  preset: ResolutionPreset
): { width: string; height: string; maxWidth: string; maxHeight: string } {
  if (preset === 'auto') {
    return {
      width: '100vw',
      height: '100dvh',
      maxWidth: '100vw',
      maxHeight: '100dvh',
    };
  }
  const match = RESOLUTION_PRESETS.find((p) => p.id === preset);
  if (!match?.width || !match?.height) {
    return {
      width: '100vw',
      height: '100dvh',
      maxWidth: '100vw',
      maxHeight: '100dvh',
    };
  }
  return {
    width: `min(100vw, ${match.width}px, calc(100dvh * ${match.width} / ${match.height}))`,
    height: `min(100dvh, ${match.height}px, calc(100vw * ${match.height} / ${match.width}))`,
    maxWidth: `${match.width}px`,
    maxHeight: `${match.height}px`,
  };
}

export async function requestScreenWakeLock(): Promise<boolean> {
  try {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    if (!nav.wakeLock?.request) return false;
    await nav.wakeLock.request('screen');
    return true;
  } catch {
    return false;
  }
}
