import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Power,
  Phone,
  PhoneOff,
  Delete,
  Minus,
  Plus,
  Wind,
  Snowflake,
  Sun,
  Moon,
  Flame,
  Repeat,
  UserPlus,
  Trash2,
  Contact2,
  X,
  Check,
} from 'lucide-react';
import type { ClimateState, Contact, PermissionStatusKind, PhoneState, RadioStation } from '../types/ts10';

/* ================= RADIO VIEW ================= */
interface RadioViewProps {
  darkMode: boolean;
  stations: RadioStation[];
  frequency: number;
  isOn: boolean;
  onTogglePower: () => void;
  onTune: (freq: number) => void;
  onSelectStation: (station: RadioStation) => void;
  onStep: (dir: 1 | -1) => void;
}

export const RadioView: React.FC<RadioViewProps> = ({
  darkMode,
  stations,
  frequency,
  isOn,
  onTogglePower,
  onTune,
  onSelectStation,
  onStep,
}) => {
  const surface = darkMode
    ? 'bg-[#121821] border-white/[0.08] text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';
  const matchedStation = stations.find((s) => Math.abs(s.frequency - frequency) < 0.06);

  return (
    <div className="space-y-5">
      <div className={`rounded-2xl border p-6 ${surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className={`text-xs font-medium ${muted}`}>
              FM Stereo · {isOn ? 'Aktif' : 'Kapalı'}
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-mono text-5xl font-semibold tracking-tight tabular-nums">
                {frequency.toFixed(1)}
              </span>
              <span className={`font-mono text-lg ${muted}`}>MHz</span>
            </div>
            <p className="mt-1 text-base font-medium text-sky-400">
              {matchedStation ? `${matchedStation.name} · ${matchedStation.genre}` : 'Manuel Frekans'}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onStep(-1)}
              className={`min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label="Önceki frekans"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={onTogglePower}
              className={`min-h-[48px] px-5 rounded-xl inline-flex items-center gap-2 text-sm font-semibold transition-colors cursor-pointer ${
                isOn
                  ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                  : darkMode
                    ? 'bg-white/[0.08] hover:bg-white/[0.14] text-slate-200'
                    : 'bg-slate-200 hover:bg-slate-300 text-slate-900'
              }`}
            >
              <Power className="h-4 w-4" />
              <span>{isOn ? 'Radyoyu Kapat' : 'Radyoyu Aç'}</span>
            </button>
            <button
              type="button"
              onClick={() => onStep(1)}
              className={`min-h-[48px] min-w-[48px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode ? 'bg-white/[0.06] hover:bg-white/[0.12]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label="Sonraki frekans"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tactile frequency dial slider */}
        <div className="mt-7">
          <input
            type="range"
            min={87.5}
            max={108.0}
            step={0.1}
            value={frequency}
            onChange={(e) => onTune(Number(Number(e.target.value).toFixed(1)))}
            className="ts10-slider w-full"
            style={{
              background: `linear-gradient(to right, #38bdf8 ${((frequency - 87.5) / 20.5) * 100}%, ${
                darkMode ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)'
              } 0%)`,
              borderRadius: '9999px',
              height: '8px',
            }}
            aria-label="FM frekans kadranı"
          />
          <div className={`mt-2 flex justify-between font-mono text-xs ${muted}`}>
            <span>87.5</span>
            <span>92.5</span>
            <span>98.0</span>
            <span>103.0</span>
            <span>108.0</span>
          </div>
        </div>
      </div>

      {/* Presets grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-3.5">
        {stations.map((station) => {
          const active = Math.abs(station.frequency - frequency) < 0.06;
          return (
            <button
              key={station.id}
              type="button"
              onClick={() => onSelectStation(station)}
              className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-sky-500/15 border-sky-400/50 text-sky-100'
                  : `${surface} ${darkMode ? 'hover:bg-[#171F2B]' : 'hover:bg-slate-50'}`
              }`}
            >
              <span className="font-mono text-lg font-semibold tabular-nums text-sky-400">
                {station.frequency.toFixed(1)}
              </span>
              <span className={`mt-1 text-sm font-semibold ${active && !darkMode ? 'text-slate-900' : ''}`}>
                {station.name}
              </span>
              <span className={`text-xs ${muted}`}>{station.genre}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ================= PHONE VIEW ================= */
interface PhoneViewProps {
  darkMode: boolean;
  contacts: Contact[];
  phoneState: PhoneState;
  contactsPermissionState: PermissionStatusKind;
  onCall: (name: string, number: string) => void;
  onHangup: () => void;
  onAddContact: (name: string, phone: string, relation: string) => void;
  onDeleteContact: (id: string) => void;
  onImportContactsFromDevice: () => void;
}

export const PhoneView: React.FC<PhoneViewProps> = ({
  darkMode,
  contacts,
  phoneState,
  contactsPermissionState,
  onCall,
  onHangup,
  onAddContact,
  onDeleteContact,
  onImportContactsFromDevice,
}) => {
  const [dial, setDial] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRelation, setNewRelation] = useState('Aile');

  const surface = darkMode
    ? 'bg-[#121821] border-white/[0.08] text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';
  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    onAddContact(newName.trim(), newPhone.trim(), newRelation);
    setNewName('');
    setNewPhone('');
    setNewRelation('Aile');
    setShowAddForm(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Contacts */}
      <div className={`lg:col-span-7 flex flex-col rounded-2xl border p-5 ${surface}`}>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2.5">
          <div>
            <h2 className="text-base font-semibold">Rehber ve Hızlı Arama</h2>
            <p className={`text-xs ${muted}`}>
              Cihaz rehberinden kişi aktarın veya manuel yeni kişi ekleyin
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onImportContactsFromDevice}
              className={`min-h-[38px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold border cursor-pointer transition-colors ${
                contactsPermissionState === 'granted'
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-400'
                  : darkMode
                    ? 'bg-white/[0.05] hover:bg-white/[0.11] border-white/10 text-slate-200'
                    : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
              }`}
              title="Telefon rehberine erişim izni iste ve kişi içe aktar"
            >
              <Contact2 className="h-3.5 w-3.5" />
              <span>Rehber İzni</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="min-h-[38px] px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Kişi Ekle</span>
            </button>
          </div>
        </div>

        {/* Add contact inline form */}
        {showAddForm && (
          <form
            onSubmit={handleAddSubmit}
            className={`mb-4 rounded-xl border p-3.5 space-y-2.5 ${
              darkMode ? 'bg-[#0A0E14] border-sky-400/35' : 'bg-sky-50/70 border-sky-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">Yeni Rehber Kaydı</span>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className={`h-6 w-6 rounded-md flex items-center justify-center cursor-pointer ${muted}`}
                aria-label="Formu kapat"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                autoFocus
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ad Soyad"
                className={`min-h-[40px] px-3 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/50 ${
                  darkMode
                    ? 'bg-[#121821] border-white/15 text-slate-100 placeholder:text-slate-500'
                    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                }`}
              />
              <input
                type="tel"
                required
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="+90 5xx xxx xx xx"
                className={`min-h-[40px] px-3 rounded-lg border text-xs font-mono focus:outline-none focus:ring-2 focus:ring-sky-500/50 ${
                  darkMode
                    ? 'bg-[#121821] border-white/15 text-slate-100 placeholder:text-slate-500'
                    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                }`}
              />
              <select
                value={newRelation}
                onChange={(e) => setNewRelation(e.target.value)}
                className={`min-h-[40px] px-3 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/50 ${
                  darkMode
                    ? 'bg-[#121821] border-white/15 text-slate-100'
                    : 'bg-white border-slate-300 text-slate-900'
                }`}
              >
                <option value="Aile">Aile</option>
                <option value="İş">İş</option>
                <option value="Arkadaş">Arkadaş</option>
                <option value="Araç">Araç / Servis</option>
                <option value="Diğer">Diğer</option>
              </select>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="min-h-[38px] px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Rehbere Kaydet</span>
              </button>
            </div>
          </form>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[320px] overflow-y-auto ts10-scroll pr-0.5">
          {contacts.map((c) => (
            <div
              key={c.id}
              className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors ${
                darkMode
                  ? 'bg-white/[0.03] border-white/[0.06] hover:bg-white/[0.08]'
                  : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <button
                type="button"
                onClick={() => onCall(c.name, c.phone)}
                className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
                  <Phone className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{c.name}</p>
                  <p className={`truncate text-xs font-mono ${muted}`}>
                    {c.relation} · {c.phone}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => onDeleteContact(c.id)}
                className={`h-8 w-8 shrink-0 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                  darkMode ? 'text-slate-500 hover:text-rose-400 hover:bg-rose-500/10' : 'text-slate-400 hover:text-rose-600 hover:bg-rose-50'
                }`}
                title={`${c.name} kişisini sil`}
                aria-label={`${c.name} kişisini sil`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        {phoneState.recentCalls.length > 0 && (
          <div className={`mt-5 pt-4 border-t ${darkMode ? 'border-white/[0.08]' : 'border-slate-200'}`}>
            <p className={`text-xs font-medium mb-2 ${muted}`}>Son Aramalar</p>
            <div className="space-y-1.5">
              {phoneState.recentCalls.slice(0, 4).map((call) => (
                <div key={call.id} className="flex items-center justify-between text-xs py-1">
                  <span className="font-medium">{call.name}</span>
                  <span className={`font-mono ${muted}`}>
                    {call.phone} · {call.time}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Dialpad or Active call */}
      <div className={`lg:col-span-5 flex flex-col justify-between rounded-2xl border p-5 ${surface}`}>
        {phoneState.activeCall ? (
          <div className="flex flex-col items-center justify-center text-center py-10 space-y-4">
            <div className="h-20 w-20 rounded-full bg-sky-500/20 flex items-center justify-center text-sky-400 ring-pulse">
              <Phone className="h-8 w-8" />
            </div>
            <div>
              <p className="text-xs font-medium text-sky-400">
                {phoneState.activeCall.status === 'calling' ? 'Aranıyor...' : 'Görüşme Sürüyor'}
              </p>
              <h3 className="mt-1 text-2xl font-semibold">{phoneState.activeCall.contactName}</h3>
              <p className={`mt-1 font-mono text-sm ${muted}`}>{phoneState.activeCall.phone}</p>
            </div>
            <button
              type="button"
              onClick={onHangup}
              className="mt-4 min-h-[52px] px-8 rounded-xl inline-flex items-center gap-2 bg-rose-500 hover:bg-rose-400 text-white font-semibold text-sm cursor-pointer"
            >
              <PhoneOff className="h-5 w-5" />
              <span>Aramayı Kapat</span>
            </button>
          </div>
        ) : (
          <div>
            <div
              className={`min-h-[54px] flex items-center justify-between rounded-xl border px-4 mb-4 ${
                darkMode ? 'bg-[#0A0D12] border-white/10' : 'bg-slate-50 border-slate-200'
              }`}
            >
              <span className="font-mono text-xl tracking-wider truncate">
                {dial || <span className={`text-sm font-sans ${muted}`}>Numara çevirin</span>}
              </span>
              {dial && (
                <button
                  type="button"
                  onClick={() => setDial((d) => d.slice(0, -1))}
                  className="p-2 text-slate-400 hover:text-slate-200 cursor-pointer"
                  aria-label="Sil"
                >
                  <Delete className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {digits.map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => setDial((d) => (d.length < 16 ? d + digit : d))}
                  className={`min-h-[52px] rounded-xl font-mono text-lg font-semibold transition-colors cursor-pointer ${
                    darkMode
                      ? 'bg-white/[0.05] hover:bg-white/[0.11]'
                      : 'bg-slate-100 hover:bg-slate-200'
                  }`}
                >
                  {digit}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={!dial.trim()}
              onClick={() => {
                if (!dial.trim()) return;
                onCall(dial.trim(), dial.trim());
                setDial('');
              }}
              className="mt-4 w-full min-h-[50px] rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Phone className="h-4 w-4" />
              <span>Ara</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ================= CLIMATE VIEW ================= */
interface ClimateViewProps {
  darkMode: boolean;
  climate: ClimateState;
  brightness: number;
  onUpdateClimate: (patch: Partial<ClimateState>) => void;
  onBrightnessChange: (val: number) => void;
  onToggleTheme: () => void;
}

export const ClimateView: React.FC<ClimateViewProps> = ({
  darkMode,
  climate,
  brightness,
  onUpdateClimate,
  onBrightnessChange,
  onToggleTheme,
}) => {
  const surface = darkMode
    ? 'bg-[#121821] border-white/[0.08] text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';

  const clampTemp = (t: number) => Math.max(16, Math.min(30, t));

  return (
    <div className="space-y-5">
      {/* Dual zone temperature */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className={`rounded-2xl border p-6 flex items-center justify-between ${surface}`}>
          <div>
            <p className={`text-xs font-medium ${muted}`}>Sürücü Tarafı</p>
            <p className="mt-1 font-mono text-5xl font-semibold tabular-nums">
              {climate.driverTemp}°<span className={`text-xl ${muted}`}>C</span>
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onUpdateClimate({ driverTemp: clampTemp(climate.driverTemp - 1), autoMode: false })}
              className={`min-h-[52px] min-w-[52px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode ? 'bg-white/[0.07] hover:bg-white/[0.14]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label="Sürücü sıcaklığını azalt"
            >
              <Minus className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateClimate({ driverTemp: clampTemp(climate.driverTemp + 1), autoMode: false })}
              className={`min-h-[52px] min-w-[52px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode ? 'bg-white/[0.07] hover:bg-white/[0.14]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label="Sürücü sıcaklığını artır"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className={`rounded-2xl border p-6 flex items-center justify-between ${surface}`}>
          <div>
            <p className={`text-xs font-medium ${muted}`}>Yolcu Tarafı</p>
            <p className="mt-1 font-mono text-5xl font-semibold tabular-nums">
              {climate.passengerTemp}°<span className={`text-xl ${muted}`}>C</span>
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onUpdateClimate({ passengerTemp: clampTemp(climate.passengerTemp - 1), autoMode: false })}
              className={`min-h-[52px] min-w-[52px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode ? 'bg-white/[0.07] hover:bg-white/[0.14]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label="Yolcu sıcaklığını azalt"
            >
              <Minus className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateClimate({ passengerTemp: clampTemp(climate.passengerTemp + 1), autoMode: false })}
              className={`min-h-[52px] min-w-[52px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                darkMode ? 'bg-white/[0.07] hover:bg-white/[0.14]' : 'bg-slate-100 hover:bg-slate-200'
              }`}
              aria-label="Yolcu sıcaklığını artır"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Fan + Quick Toggles */}
      <div className={`rounded-2xl border p-6 space-y-5 ${surface}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Wind className="h-5 w-5 text-sky-400" />
            <div>
              <p className="text-sm font-semibold">Fan Hızı</p>
              <p className={`text-xs ${muted}`}>Kademe {climate.fanSpeed} / 7</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onUpdateClimate({ fanSpeed: lvl })}
                className={`min-h-[42px] min-w-[36px] sm:min-w-[42px] rounded-xl font-mono text-xs font-semibold transition-colors cursor-pointer ${
                  climate.fanSpeed >= lvl && lvl > 0
                    ? 'bg-sky-500 text-slate-950'
                    : climate.fanSpeed === 0 && lvl === 0
                      ? 'bg-slate-600 text-white'
                      : darkMode
                        ? 'bg-white/[0.06] hover:bg-white/[0.12] text-slate-300'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            {
              label: 'A/C',
              active: climate.acOn,
              icon: Snowflake,
              onClick: () => onUpdateClimate({ acOn: !climate.acOn }),
            },
            {
              label: 'Otomatik',
              active: climate.autoMode,
              icon: Wind,
              onClick: () => onUpdateClimate({ autoMode: !climate.autoMode, fanSpeed: 3, acOn: true }),
            },
            {
              label: 'İç Sirkülasyon',
              active: climate.recirculate,
              icon: Repeat,
              onClick: () => onUpdateClimate({ recirculate: !climate.recirculate }),
            },
            {
              label: 'Ön Buğu',
              active: climate.defrostFront,
              icon: Flame,
              onClick: () => onUpdateClimate({ defrostFront: !climate.defrostFront }),
            },
            {
              label: `Sürücü Isıt. (${climate.seatHeaterDriver})`,
              active: climate.seatHeaterDriver > 0,
              icon: Flame,
              onClick: () =>
                onUpdateClimate({ seatHeaterDriver: (climate.seatHeaterDriver + 1) % 4 }),
            },
            {
              label: `Yolcu Isıt. (${climate.seatHeaterPassenger})`,
              active: climate.seatHeaterPassenger > 0,
              icon: Flame,
              onClick: () =>
                onUpdateClimate({ seatHeaterPassenger: (climate.seatHeaterPassenger + 1) % 4 }),
            },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.label}
                type="button"
                onClick={btn.onClick}
                className={`min-h-[56px] rounded-xl border px-3 flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors cursor-pointer ${
                  btn.active
                    ? 'bg-sky-500/20 border-sky-400/50 text-sky-400'
                    : darkMode
                      ? 'bg-white/[0.04] border-white/[0.07] hover:bg-white/[0.09] text-slate-300'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="whitespace-nowrap">{btn.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Display brightness & Theme */}
      <div className={`rounded-2xl border p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5 ${surface}`}>
        <div className="flex-1">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold">TS10 Ekran Parlaklığı</span>
            <span className="font-mono text-xs tabular-nums text-sky-400">{brightness}%</span>
          </div>
          <input
            type="range"
            min={25}
            max={100}
            value={brightness}
            onChange={(e) => onBrightnessChange(Number(e.target.value))}
            className="ts10-slider w-full"
            style={{
              background: `linear-gradient(to right, #38bdf8 ${((brightness - 25) / 75) * 100}%, ${
                darkMode ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)'
              } 0%)`,
              borderRadius: '9999px',
              height: '6px',
            }}
            aria-label="Ekran parlaklığı"
          />
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className={`min-h-[46px] px-5 rounded-xl inline-flex items-center justify-center gap-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            darkMode
              ? 'bg-white/[0.07] hover:bg-white/[0.13] text-slate-100'
              : 'bg-slate-900 hover:bg-slate-800 text-white'
          }`}
        >
          {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-sky-300" />}
          <span>{darkMode ? 'Gündüz Moduna Geç' : 'Gece Moduna Geç'}</span>
        </button>
      </div>
    </div>
  );
};
