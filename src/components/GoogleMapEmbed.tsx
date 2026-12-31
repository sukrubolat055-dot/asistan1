import React from 'react';
import { ExternalLink, Home, Briefcase, Navigation, LocateFixed } from 'lucide-react';
import type { NavDestination } from '../types/ts10';
import { getExternalMapUrl } from '../data/ts10Data';

interface GoogleMapEmbedProps {
  destination: NavDestination | null;
  userCoords: { lat: number; lng: number } | null;
  darkMode: boolean;
  compact?: boolean;
  onRouteHome?: () => void;
  onRouteWork?: () => void;
  onRequestLocation?: () => void;
}

export const GoogleMapEmbed: React.FC<GoogleMapEmbedProps> = ({
  destination,
  userCoords,
  darkMode,
  compact = false,
  onRouteHome,
  onRouteWork,
  onRequestLocation,
}) => {
  // Prefer specific custom address text for Home/Work if user entered one, else lat/lng
  const queryTarget = (() => {
    if (destination) {
      const addr = destination.address?.trim();
      if (
        addr &&
        addr !== 'Rota oluşturuldu · Sesli hedef' &&
        (destination.category === 'home' ||
          destination.category === 'work' ||
          destination.category === 'address')
      ) {
        return addr;
      }
      if (Number.isFinite(destination.lat) && Number.isFinite(destination.lng)) {
        return `${destination.lat},${destination.lng}`;
      }
      return destination.name;
    }
    if (userCoords) {
      return `${userCoords.lat},${userCoords.lng}`;
    }
    return 'İstanbul, Türkiye';
  })();

  const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(queryTarget)}&hl=tr&z=${
    destination ? 14 : 13
  }&output=embed`;

  const externalTarget = destination
    ? destination
    : userCoords
      ? { name: 'Konumum', lat: userCoords.lat, lng: userCoords.lng }
      : { name: 'İstanbul' };

  return (
    <div
      className={`relative h-full w-full overflow-hidden rounded-2xl border ${
        darkMode ? 'bg-[#0B0F17] border-white/[0.08]' : 'bg-slate-100 border-slate-300'
      }`}
    >
      <iframe
        title="Google Maps Navigasyon"
        src={embedUrl}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
        className="h-full w-full border-0"
        style={
          darkMode
            ? { filter: 'invert(90%) hue-rotate(180deg) brightness(95%) contrast(92%)' }
            : undefined
        }
      />

      {/* Overlaid quick Home / Work icon buttons directly on the Google Maps view */}
      {(onRouteHome || onRouteWork) && (
        <div className="absolute left-2.5 top-2.5 z-10 flex items-center gap-1.5">
          {onRouteHome && (
            <button
              type="button"
              onClick={onRouteHome}
              title="Eve Git"
              aria-label="Ev konumuna rota başlat"
              className={`h-9 w-9 rounded-xl border flex items-center justify-center shadow-lg backdrop-blur-md transition-transform active:scale-95 cursor-pointer ${
                destination?.category === 'home'
                  ? 'bg-sky-500 border-sky-300 text-slate-950'
                  : 'bg-slate-950/80 border-white/20 text-sky-400 hover:bg-slate-900'
              }`}
            >
              <Home className="h-4 w-4" />
            </button>
          )}
          {onRouteWork && (
            <button
              type="button"
              onClick={onRouteWork}
              title="İş Yerine Git"
              aria-label="İş yeri konumuna rota başlat"
              className={`h-9 w-9 rounded-xl border flex items-center justify-center shadow-lg backdrop-blur-md transition-transform active:scale-95 cursor-pointer ${
                destination?.category === 'work'
                  ? 'bg-amber-500 border-amber-300 text-slate-950'
                  : 'bg-slate-950/80 border-white/20 text-amber-400 hover:bg-slate-900'
              }`}
            >
              <Briefcase className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Top-right live location & open Google Maps buttons */}
      <div className="absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5">
        {onRequestLocation && (
          <button
            type="button"
            onClick={onRequestLocation}
            title="Konumumu Al"
            aria-label="Konum izni iste ve konumumu bul"
            className={`h-9 w-9 rounded-xl border flex items-center justify-center shadow-lg backdrop-blur-md cursor-pointer transition-colors ${
              userCoords
                ? 'bg-emerald-500/90 border-emerald-300 text-slate-950'
                : 'bg-slate-950/80 border-white/20 text-white hover:bg-slate-900'
            }`}
          >
            <LocateFixed className="h-4 w-4" />
          </button>
        )}
        <a
          href={getExternalMapUrl('google_maps', externalTarget)}
          target="_blank"
          rel="noopener noreferrer"
          className="h-9 px-2.5 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-white/20 text-white inline-flex items-center gap-1 text-[11px] font-semibold shadow-lg backdrop-blur-md whitespace-nowrap"
          title="Google Maps uygulamasında aç"
        >
          {!compact && <span>Google Maps</span>}
          <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
        </a>
      </div>

      {/* Bottom slim route strip */}
      {!compact && destination && (
        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 z-10 flex items-center justify-between gap-2 rounded-xl bg-slate-950/82 border border-white/15 px-3 py-2 backdrop-blur-md text-white">
          <div className="flex items-center gap-2 min-w-0">
            <Navigation className="h-4 w-4 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold truncate">{destination.name}</p>
              <p className="text-[10px] text-slate-300 truncate">{destination.address}</p>
            </div>
          </div>
          <span className="font-mono text-xs font-bold text-sky-400 shrink-0 tabular-nums">
            {destination.etaMin} dk
          </span>
        </div>
      )}
    </div>
  );
};
