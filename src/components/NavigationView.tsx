import React, { useState } from 'react';
import {
  Search,
  Fuel,
  Hospital,
  SquareParking,
  Coffee,
  Home,
  Briefcase,
  Plane,
  MapPin,
  X,
  ExternalLink,
  Pencil,
  Check,
} from 'lucide-react';
import type { MapProvider, NavCategory, NavDestination } from '../types/ts10';
import { getExternalMapUrl } from '../data/ts10Data';
import { AutomotiveMap } from './AutomotiveMap';
import { GoogleMapEmbed } from './GoogleMapEmbed';

interface NavigationViewProps {
  darkMode: boolean;
  destinations: NavDestination[];
  activeDestination: NavDestination | null;
  mapProvider?: MapProvider;
  userCoords?: { lat: number; lng: number } | null;
  onChangeMapProvider?: (provider: MapProvider) => void;
  onRequestLocation?: () => void;
  onSelectDestination: (dest: NavDestination) => void;
  onCustomNavigate: (query: string) => void;
  onSavePlaceAddress: (kind: 'home' | 'work', address: string) => void;
  onCancelNavigation: () => void;
}

const CATEGORY_FILTERS: Array<{ id: 'all' | NavCategory; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'fuel', label: 'Benzinlik' },
  { id: 'hospital', label: 'Hastane' },
  { id: 'parking', label: 'Otopark' },
  { id: 'cafe', label: 'Kafe' },
  { id: 'airport', label: 'Havalimanı' },
];

function CategoryIcon({ cat }: { cat: NavCategory }) {
  switch (cat) {
    case 'fuel':
      return <Fuel className="h-4 w-4 text-amber-400" />;
    case 'hospital':
      return <Hospital className="h-4 w-4 text-rose-400" />;
    case 'parking':
      return <SquareParking className="h-4 w-4 text-sky-400" />;
    case 'cafe':
      return <Coffee className="h-4 w-4 text-amber-300" />;
    case 'home':
      return <Home className="h-4 w-4 text-sky-300" />;
    case 'work':
      return <Briefcase className="h-4 w-4 text-slate-300" />;
    case 'airport':
      return <Plane className="h-4 w-4 text-sky-400" />;
    default:
      return <MapPin className="h-4 w-4 text-sky-400" />;
  }
}

export const NavigationView: React.FC<NavigationViewProps> = ({
  darkMode,
  destinations,
  activeDestination,
  mapProvider = 'google',
  userCoords = null,
  onChangeMapProvider,
  onRequestLocation,
  onSelectDestination,
  onCustomNavigate,
  onSavePlaceAddress,
  onCancelNavigation,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | NavCategory>('all');
  const [editingPlace, setEditingPlace] = useState<'home' | 'work' | null>(null);
  const [addressDraft, setAddressDraft] = useState('');

  const surface = darkMode
    ? 'bg-[#121821] border-white/[0.08] text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';
  const muted = darkMode ? 'text-slate-400' : 'text-slate-500';

  const homeDest = destinations.find((d) => d.category === 'home');
  const workDest = destinations.find((d) => d.category === 'work');

  const startEditingPlace = (kind: 'home' | 'work') => {
    const current = kind === 'home' ? homeDest : workDest;
    setEditingPlace(kind);
    setAddressDraft(current?.address || '');
  };

  const handleSavePlace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPlace || !addressDraft.trim()) return;
    onSavePlaceAddress(editingPlace, addressDraft.trim());
    setEditingPlace(null);
    setAddressDraft('');
  };

  const filtered = destinations.filter((d) => {
    const matchCat = filter === 'all' || d.category === filter;
    const q = query.trim().toLocaleLowerCase('tr');
    const matchQ =
      !q ||
      d.name.toLocaleLowerCase('tr').includes(q) ||
      d.address.toLocaleLowerCase('tr').includes(q);
    return matchCat && matchQ;
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    onCustomNavigate(query.trim());
    setQuery('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* Left: Search, Saved Home/Work Addresses & Destination List */}
      <div className={`lg:col-span-5 flex flex-col rounded-2xl border p-5 ${surface}`}>
        <form onSubmit={handleSearchSubmit} className="relative">
          <Search className={`h-4 w-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${muted}`} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Adres veya yer ara (örn. Ankara, Beşiktaş)..."
            className={`w-full min-h-[46px] pl-10 pr-24 rounded-xl border text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/50 ${
              darkMode
                ? 'bg-[#0A0D12] border-white/10 text-slate-100 placeholder:text-slate-500'
                : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
            }`}
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[34px] px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold cursor-pointer"
          >
            Rota
          </button>
        </form>

        {/* Saved Home & Work quick cards with inline address entry */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(
            [
              { kind: 'home' as const, label: 'Ev', dest: homeDest, icon: Home, iconClass: 'text-sky-400' },
              { kind: 'work' as const, label: 'İş Yeri', dest: workDest, icon: Briefcase, iconClass: 'text-amber-400' },
            ]
          ).map(({ kind, label, dest, icon: Icon, iconClass }) => {
            const isSelected = Boolean(dest && activeDestination?.id === dest.id);
            return (
              <div
                key={kind}
                className={`rounded-xl border p-2.5 flex items-center justify-between gap-1.5 transition-colors ${
                  isSelected
                    ? darkMode
                      ? 'bg-sky-500/15 border-sky-400/40'
                      : 'bg-sky-50 border-sky-300'
                    : darkMode
                      ? 'bg-white/[0.03] border-white/[0.08]'
                      : 'bg-slate-50 border-slate-200'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (dest) onSelectDestination(dest);
                    else startEditingPlace(kind);
                  }}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <Icon className={`h-4 w-4 shrink-0 ${iconClass}`} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{label}</p>
                    <p className={`text-[10px] truncate ${muted}`}>
                      {dest?.address || 'Adres girin'}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => startEditingPlace(kind)}
                  className={`h-7 w-7 shrink-0 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                    darkMode ? 'hover:bg-white/[0.1] text-slate-400' : 'hover:bg-slate-200 text-slate-500'
                  }`}
                  title={`${label} adresini düzenle`}
                  aria-label={`${label} adresini düzenle`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Inline Editor Form for Home or Work Address */}
        {editingPlace && (
          <form
            onSubmit={handleSavePlace}
            className={`mt-2.5 rounded-xl border p-3 space-y-2 ${
              darkMode
                ? 'bg-[#0A0E14] border-sky-400/35'
                : 'bg-sky-50/70 border-sky-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold">
                {editingPlace === 'home' ? 'Ev Adresini Kaydet' : 'İş Yeri Adresini Kaydet'}
              </span>
              <button
                type="button"
                onClick={() => setEditingPlace(null)}
                className={`h-6 w-6 rounded-md flex items-center justify-center cursor-pointer ${muted}`}
                aria-label="Düzenlemeyi iptal et"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                autoFocus
                value={addressDraft}
                onChange={(e) => setAddressDraft(e.target.value)}
                placeholder={
                  editingPlace === 'home'
                    ? 'Örn. Bağdat Cad. No: 42, Kadıköy'
                    : 'Örn. Büyükdere Cad. No: 120, Levent'
                }
                className={`flex-1 min-h-[38px] px-3 rounded-lg border text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/50 ${
                  darkMode
                    ? 'bg-[#121821] border-white/15 text-slate-100 placeholder:text-slate-500'
                    : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                }`}
              />
              <button
                type="submit"
                disabled={!addressDraft.trim()}
                className="min-h-[38px] px-3 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Kaydet</span>
              </button>
            </div>
          </form>
        )}

        {/* Filter buttons */}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                filter === cat.id
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : darkMode
                    ? 'bg-white/[0.05] hover:bg-white/[0.1] text-slate-300'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-2 ts10-scroll overflow-y-auto max-h-[310px]">
          {filtered.map((dest) => {
            const active = activeDestination?.id === dest.id;
            return (
              <button
                key={dest.id}
                type="button"
                onClick={() => onSelectDestination(dest)}
                className={`w-full flex items-center gap-3 rounded-xl p-3 text-left transition-colors cursor-pointer ${
                  active
                    ? darkMode
                      ? 'bg-sky-500/15 border border-sky-400/35'
                      : 'bg-sky-50 border border-sky-300'
                    : darkMode
                      ? 'hover:bg-white/[0.05] border border-transparent'
                      : 'hover:bg-slate-50 border border-transparent'
                }`}
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    darkMode ? 'bg-white/[0.06]' : 'bg-slate-100'
                  }`}
                >
                  <CategoryIcon cat={dest.category} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{dest.name}</p>
                  <p className={`truncate text-xs ${muted}`}>{dest.address}</p>
                </div>
                <div className="text-right shrink-0 font-mono">
                  <p className="text-xs font-semibold tabular-nums">{dest.etaMin} dk</p>
                  <p className={`text-[11px] tabular-nums ${muted}`}>{dest.distanceKm.toFixed(1)} km</p>
                </div>
              </button>
            );
          })}
          {filtered.length === 0 && (
            <div className={`rounded-xl p-4 text-center text-xs ${muted}`}>
              Eşleşen kayıtlı nokta yok. Enter veya &quot;Rota&quot; tuşuna basarak yeni hedef oluşturabilirsiniz.
            </div>
          )}
        </div>
      </div>

      {/* Right: Interactive Map + Android External App Launchers */}
      <div className={`lg:col-span-7 flex flex-col gap-3 rounded-2xl border p-4 ${surface}`}>
        {onChangeMapProvider && (
          <div className="flex items-center justify-between gap-2">
            <span className={`text-xs font-semibold ${muted}`}>
              {mapProvider === 'google' ? 'Google Maps Görünümü' : 'TS10 Vektör Harita'}
            </span>
            <div className={`flex items-center gap-1 p-0.5 rounded-lg ${darkMode ? 'bg-black/35' : 'bg-slate-100'}`}>
              <button
                type="button"
                onClick={() => onChangeMapProvider('google')}
                className={`h-7 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                  mapProvider === 'google'
                    ? 'bg-sky-500 text-slate-950'
                    : muted
                }`}
              >
                Google Maps
              </button>
              <button
                type="button"
                onClick={() => onChangeMapProvider('vector')}
                className={`h-7 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                  mapProvider === 'vector'
                    ? 'bg-sky-500 text-slate-950'
                    : muted
                }`}
              >
                TS10 Harita
              </button>
            </div>
          </div>
        )}
        <div className="h-[340px] lg:h-[380px] w-full">
          {mapProvider === 'google' ? (
            <GoogleMapEmbed
              destination={activeDestination}
              userCoords={userCoords}
              darkMode={darkMode}
              onRouteHome={homeDest ? () => onSelectDestination(homeDest) : undefined}
              onRouteWork={workDest ? () => onSelectDestination(workDest) : undefined}
              onRequestLocation={onRequestLocation}
            />
          ) : (
            <AutomotiveMap
              destination={activeDestination}
              allDestinations={destinations}
              onSelectDestination={onSelectDestination}
              darkMode={darkMode}
            />
          )}
        </div>

        {activeDestination ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{activeDestination.name}</p>
              <p className={`truncate text-xs ${muted}`}>
                {activeDestination.address} · {activeDestination.etaMin} dk ({activeDestination.distanceKm.toFixed(1)} km)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={getExternalMapUrl('google_maps', activeDestination)}
                target="_blank"
                rel="noopener noreferrer"
                className={`min-h-[40px] px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  darkMode
                    ? 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-300'
                    : 'bg-sky-100 hover:bg-sky-200 text-sky-800'
                }`}
              >
                <span>Google Maps</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={getExternalMapUrl('yandex', activeDestination)}
                target="_blank"
                rel="noopener noreferrer"
                className={`min-h-[40px] px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  darkMode
                    ? 'bg-white/[0.06] hover:bg-white/[0.12] text-slate-200'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                }`}
              >
                <span>Yandex</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={getExternalMapUrl('waze', activeDestination)}
                target="_blank"
                rel="noopener noreferrer"
                className={`min-h-[40px] px-3.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  darkMode
                    ? 'bg-white/[0.06] hover:bg-white/[0.12] text-slate-200'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                }`}
              >
                <span>Waze</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={onCancelNavigation}
                className="min-h-[40px] px-3 rounded-xl inline-flex items-center gap-1 text-xs font-medium bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 cursor-pointer"
                aria-label="Rotayı iptal et"
              >
                <X className="h-3.5 w-3.5" />
                <span>İptal</span>
              </button>
            </div>
          </div>
        ) : (
          <p className={`text-xs ${muted} px-1`}>
            TS10 cihazınızda bir hedef seçildiğinde Google Maps, Yandex Navigasyon veya Waze doğrudan açılabilir.
          </p>
        )}
      </div>
    </div>
  );
};
