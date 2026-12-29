import type { ObdTelemetry } from '../types/ts10';

// Minimal Web Bluetooth typing so tsc passes without @types/web-bluetooth
interface BleCharacteristicLike {
  properties: { write?: boolean; writeWithoutResponse?: boolean; notify?: boolean };
  startNotifications: () => Promise<BleCharacteristicLike>;
  addEventListener: (event: string, cb: (ev: Event) => void) => void;
  writeValue: (data: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (data: BufferSource) => Promise<void>;
}

interface BleServiceLike {
  getCharacteristics: () => Promise<BleCharacteristicLike[]>;
}

interface BleServerLike {
  connected: boolean;
  getPrimaryService: (uuid: string | number) => Promise<BleServiceLike>;
  disconnect: () => void;
}

interface BleDeviceLike {
  name?: string;
  gatt?: { connect: () => Promise<BleServerLike> };
  addEventListener: (event: string, cb: () => void) => void;
}

interface NavigatorWithBluetooth {
  bluetooth?: {
    requestDevice: (options: {
      acceptAllDevices?: boolean;
      filters?: Array<{ namePrefix?: string; services?: Array<string | number> }>;
      optionalServices: Array<string | number>;
    }) => Promise<BleDeviceLike>;
  };
}

// Common ELM327 BLE UART GATT service UUIDs (Veepeak, OBDLink, generic ELM327 BLE)
const ELM327_SERVICES: Array<string | number> = [
  '0000fff0-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  0xfff0,
  0xffe0,
];

function nowTimeShort(): string {
  return new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function cleanHexBytes(raw: string, pidHex: string): number[] {
  const compact = raw.replace(/[\s>\r\n]/g, '').toUpperCase();
  const idx = compact.indexOf(pidHex.toUpperCase());
  if (idx === -1) return [];
  const after = compact.slice(idx + pidHex.length);
  const bytes: number[] = [];
  for (let i = 0; i + 1 < after.length; i += 2) {
    const val = Number.parseInt(after.slice(i, i + 2), 16);
    if (Number.isNaN(val)) break;
    bytes.push(val);
  }
  return bytes;
}

function parseDtcResponse(raw: string): string[] {
  const compact = raw.replace(/[\s>\r\n]/g, '').toUpperCase();
  if (!compact || compact.includes('NODATA') || compact.includes('4300')) return [];
  const idx = compact.indexOf('43');
  if (idx === -1) return [];
  const body = compact.slice(idx + 2);
  const codes: string[] = [];
  const prefixes = ['P', 'C', 'B', 'U'];
  for (let i = 0; i + 3 < body.length; i += 4) {
    const chunk = body.slice(i, i + 4);
    if (chunk === '0000') continue;
    const firstNibble = Number.parseInt(chunk[0], 16);
    if (Number.isNaN(firstNibble)) continue;
    const prefix = prefixes[(firstNibble >> 2) & 0x03];
    const secondChar = (firstNibble & 0x03).toString();
    codes.push(`${prefix}${secondChar}${chunk.slice(1)}`);
  }
  return Array.from(new Set(codes));
}

export function isWebBluetoothSupported(): boolean {
  const nav = navigator as unknown as NavigatorWithBluetooth;
  return typeof nav.bluetooth?.requestDevice === 'function';
}

export class Elm327BleClient {
  private device: BleDeviceLike | null = null;
  private server: BleServerLike | null = null;
  private writeChar: BleCharacteristicLike | null = null;
  private responseBuffer = '';
  private resolver: ((value: string) => void) | null = null;
  private encoder = new TextEncoder();
  private decoder = new TextDecoder();

  isConnected(): boolean {
    return Boolean(this.server?.connected && this.writeChar);
  }

  getDeviceName(): string {
    return this.device?.name || 'OBD-II ELM327';
  }

  async connect(onDisconnect?: () => void): Promise<string> {
    const nav = navigator as unknown as NavigatorWithBluetooth;
    if (!nav.bluetooth?.requestDevice) {
      throw new Error(
        'Bu tarayıcı Web Bluetooth desteklemiyor. Android TS10 üzerinde Chrome ile bağlanabilir veya Demo Mod kullanabilirsiniz.'
      );
    }

    const device = await nav.bluetooth.requestDevice({
      filters: [
        { namePrefix: 'OBD' },
        { namePrefix: 'ELM' },
        { namePrefix: 'VEEPEAK' },
        { namePrefix: 'V-LINK' },
        { namePrefix: 'IOS-Vlink' },
        { namePrefix: 'KONNWEI' },
        { services: [0xfff0] },
        { services: [0xffe0] },
      ],
      optionalServices: ELM327_SERVICES,
    });

    if (!device.gatt) {
      throw new Error('Seçilen cihaz GATT bağlantısını desteklemiyor.');
    }

    this.device = device;
    device.addEventListener('gattserverdisconnected', () => {
      this.cleanup();
      onDisconnect?.();
    });

    const server = await device.gatt.connect();
    this.server = server;

    let selectedService: BleServiceLike | null = null;
    for (const uuid of ELM327_SERVICES) {
      try {
        selectedService = await server.getPrimaryService(uuid);
        if (selectedService) break;
      } catch {
        // try next common ELM327 UUID
      }
    }
    if (!selectedService) {
      throw new Error('ELM327 UART servisi bulunamadı. Cihazın BLE (Bluetooth 4.0+) uyumlu olduğundan emin olun.');
    }

    const chars = await selectedService.getCharacteristics();
    let notifyChar: BleCharacteristicLike | null = null;
    let writeChar: BleCharacteristicLike | null = null;

    for (const ch of chars) {
      if (ch.properties.notify && !notifyChar) notifyChar = ch;
      if ((ch.properties.write || ch.properties.writeWithoutResponse) && !writeChar) writeChar = ch;
    }
    if (!writeChar || !notifyChar) {
      throw new Error('ELM327 okuma/yazma kanalları bulunamadı.');
    }

    this.writeChar = writeChar;
    await notifyChar.startNotifications();
    notifyChar.addEventListener('characteristicvaluechanged', (ev: Event) => {
      const target = ev.target as unknown as { value?: DataView };
      if (!target?.value) return;
      const text = this.decoder.decode(target.value);
      this.responseBuffer += text;
      if (this.responseBuffer.includes('>') && this.resolver) {
        const out = this.responseBuffer;
        this.responseBuffer = '';
        const fn = this.resolver;
        this.resolver = null;
        fn(out);
      }
    });

    // Standard ELM327 initialization
    await this.sendCommand('ATZ', 1600);
    await this.sendCommand('ATE0', 700);
    await this.sendCommand('ATL0', 700);
    await this.sendCommand('ATS0', 700);
    await this.sendCommand('ATH0', 700);
    await this.sendCommand('ATSP0', 1200);

    return this.getDeviceName();
  }

  private async sendCommand(cmd: string, timeoutMs = 1500): Promise<string> {
    if (!this.writeChar || !this.server?.connected) {
      throw new Error('OBD bağlantısı aktif değil.');
    }
    this.responseBuffer = '';
    const payload = this.encoder.encode(`${cmd}\r`);
    const promise = new Promise<string>((resolve) => {
      const timer = window.setTimeout(() => {
        if (this.resolver) {
          const partial = this.responseBuffer;
          this.responseBuffer = '';
          this.resolver = null;
          resolve(partial);
        }
      }, timeoutMs);
      this.resolver = (val) => {
        window.clearTimeout(timer);
        resolve(val);
      };
    });

    if (this.writeChar.properties.writeWithoutResponse && this.writeChar.writeValueWithoutResponse) {
      await this.writeChar.writeValueWithoutResponse(payload);
    } else {
      await this.writeChar.writeValue(payload);
    }
    return promise;
  }

  async readTelemetry(previous?: Partial<ObdTelemetry>): Promise<ObdTelemetry> {
    const rpmRes = await this.sendCommand('010C');
    const speedRes = await this.sendCommand('010D');
    const coolantRes = await this.sendCommand('0105');
    const fuelRes = await this.sendCommand('012F');
    const loadRes = await this.sendCommand('0104');
    const throttleRes = await this.sendCommand('0111');
    const intakeRes = await this.sendCommand('010F');
    const voltRes = await this.sendCommand('ATRV');

    const rpmBytes = cleanHexBytes(rpmRes, '410C');
    const rpm = rpmBytes.length >= 2 ? Math.round((rpmBytes[0] * 256 + rpmBytes[1]) / 4) : previous?.rpm ?? 0;

    const speedBytes = cleanHexBytes(speedRes, '410D');
    const speedKmh = speedBytes.length >= 1 ? speedBytes[0] : previous?.speedKmh ?? 0;

    const coolBytes = cleanHexBytes(coolantRes, '4105');
    const coolantTempC = coolBytes.length >= 1 ? coolBytes[0] - 40 : previous?.coolantTempC ?? 0;

    const fuelBytes = cleanHexBytes(fuelRes, '412F');
    const fuelLevelPct =
      fuelBytes.length >= 1 ? Math.round((fuelBytes[0] * 100) / 255) : previous?.fuelLevelPct ?? 0;

    const loadBytes = cleanHexBytes(loadRes, '4104');
    const engineLoadPct =
      loadBytes.length >= 1 ? Math.round((loadBytes[0] * 100) / 255) : previous?.engineLoadPct ?? 0;

    const throttleBytes = cleanHexBytes(throttleRes, '4111');
    const throttlePct =
      throttleBytes.length >= 1 ? Math.round((throttleBytes[0] * 100) / 255) : previous?.throttlePct ?? 0;

    const intakeBytes = cleanHexBytes(intakeRes, '410F');
    const intakeTempC = intakeBytes.length >= 1 ? intakeBytes[0] - 40 : previous?.intakeTempC ?? 0;

    const voltMatch = voltRes.match(/(\d{1,2}\.\d)/);
    const batteryVoltage = voltMatch ? Number(voltMatch[1]) : previous?.batteryVoltage ?? 0;

    // Estimate rough instant consumption from load & RPM if MAF isn't polled
    const instantConsumptionL100 =
      speedKmh > 5
        ? Number(Math.max(1.8, Math.min(24, (engineLoadPct * 0.14) + (rpm / 1200) * 1.4)).toFixed(1))
        : Number(Math.max(0.6, (rpm / 1000) * 0.9).toFixed(1));

    return {
      rpm,
      speedKmh,
      coolantTempC,
      fuelLevelPct,
      batteryVoltage,
      engineLoadPct,
      throttlePct,
      intakeTempC,
      instantConsumptionL100,
      dtcCodes: previous?.dtcCodes ?? [],
      lastUpdatedAt: nowTimeShort(),
      protocol: 'ISO 15765-4 (CAN OBD-II)',
      deviceName: this.getDeviceName(),
    };
  }

  async readDtcCodes(): Promise<string[]> {
    const res = await this.sendCommand('03', 2200);
    return parseDtcResponse(res);
  }

  async clearDtcCodes(): Promise<boolean> {
    const res = await this.sendCommand('04', 2200);
    return res.toUpperCase().includes('44') || res.toUpperCase().includes('OK');
  }

  disconnect(): void {
    try {
      this.server?.disconnect();
    } catch {
      // ignore disconnect errors
    }
    this.cleanup();
  }

  private cleanup(): void {
    this.server = null;
    this.writeChar = null;
    this.resolver = null;
    this.responseBuffer = '';
  }
}

export function createDemoObdSnapshot(prev?: ObdTelemetry): ObdTelemetry {
  const baseSpeed = prev ? prev.speedKmh : 62;
  const speedKmh = Math.max(0, Math.min(130, baseSpeed + Math.round((Math.random() - 0.48) * 8)));
  const rpm = speedKmh > 0 ? Math.round(1150 + speedKmh * 28 + (Math.random() - 0.5) * 180) : 780;
  const engineLoadPct = Math.max(14, Math.min(86, Math.round(22 + speedKmh * 0.36 + (Math.random() - 0.5) * 6)));
  const fuelLevelPct = prev ? Math.max(6, prev.fuelLevelPct) : 58;
  const coolantTempC = prev ? Math.min(93, Math.max(86, prev.coolantTempC + Math.round((Math.random() - 0.5) * 2))) : 89;
  const batteryVoltage = Number((13.9 + (Math.random() - 0.5) * 0.3).toFixed(1));
  const throttlePct = Math.max(10, Math.min(72, Math.round(12 + speedKmh * 0.25 + (Math.random() - 0.5) * 5)));
  const intakeTempC = Math.round(26 + (Math.random() - 0.5) * 2);
  const instantConsumptionL100 =
    speedKmh > 5
      ? Number(Math.max(4.1, Math.min(13.8, 4.4 + (engineLoadPct - 20) * 0.095)).toFixed(1))
      : 0.8;

  return {
    rpm,
    speedKmh,
    coolantTempC,
    fuelLevelPct,
    batteryVoltage,
    engineLoadPct,
    throttlePct,
    intakeTempC,
    instantConsumptionL100,
    dtcCodes: prev ? prev.dtcCodes : ['P0420'],
    lastUpdatedAt: nowTimeShort(),
    protocol: 'Demo · ISO 15765-4 CAN',
    deviceName: 'ELM327 BLE Simülasyon',
  };
}
