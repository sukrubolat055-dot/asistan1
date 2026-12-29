import React from 'react';
import { Navigation2, Flag, Compass } from 'lucide-react';
import type { NavDestination } from '../types/ts10';

interface AutomotiveMapProps {
  destination: NavDestination | null;
  allDestinations: NavDestination[];
  onSelectDestination?: (dest: NavDestination) => void;
  compact?: boolean;
  darkMode: boolean;
}

const VEHICLE_POS = { x: 24, y: 74 };

export const AutomotiveMap: React.FC<AutomotiveMapProps> = ({
  destination,
  allDestinations,
  onSelectDestination,
  compact = false,
  darkMode,
}) => {
  // Smooth curved arterial path between vehicle and destination
  const routePath = destination
    ? `M ${VEHICLE_POS.x} ${VEHICLE_POS.y} Q ${(VEHICLE_POS.x + destination.mapX) / 2 - 4} ${
        Math.min(VEHICLE_POS.y, destination.mapY) + 8
      } ${destination.mapX} ${destination.mapY}`
    : '';

  const bgClass = darkMode ? 'bg-[#0D131C]' : 'bg-[#E6ECF3]';
  const roadMain = darkMode ? '#1E293B' : '#CBD5E1';
  const roadMinor = darkMode ? '#162030' : '#DCE4EE';
  const waterFill = darkMode ? '#091525' : '#BDD5EE';
  const landLabel = darkMode ? '#64748B' : '#64748B';

  return (
    <div
      className={`relative w-full h-full overflow-hidden rounded-2xl border ${
        darkMode ? 'border-white/10' : 'border-slate-300'
      } ${bgClass}`}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label="Araç navigasyon haritası"
      >
        {/* Subtle terrain blocks */}
        <path
          d="M 48 0 C 46 20, 56 32, 52 50 C 48 68, 54 84, 46 100 L 60 100 C 66 80, 60 66, 62 48 C 64 30, 58 18, 61 0 Z"
          fill={waterFill}
        />

        {/* Secondary grid streets */}
        <g stroke={roadMinor} strokeWidth="0.6" fill="none">
          <path d="M 0 18 L 100 22" />
          <path d="M 0 38 L 100 35" />
          <path d="M 0 58 L 100 62" />
          <path d="M 0 82 L 100 78" />
          <path d="M 18 0 L 22 100" />
          <path d="M 38 0 L 34 100" />
          <path d="M 72 0 L 76 100" />
          <path d="M 88 0 L 85 100" />
        </g>

        {/* Primary highways */}
        <g stroke={roadMain} strokeWidth="1.5" strokeLinecap="round" fill="none">
          <path d="M -2 76 Q 28 66, 56 50 T 104 28" />
          <path d="M 8 10 Q 34 40, 58 58 T 102 82" />
          <path d="M 42 -2 Q 46 38, 40 62 T 32 102" />
          <path d="M 66 -2 Q 70 42, 68 72 T 72 102" />
        </g>

        {/* Bridge crossings */}
        <line x1="50" y1="36" x2="62" y2="38" stroke={darkMode ? '#334155' : '#94A3B8'} strokeWidth="1.8" />
        <line x1="51" y1="53" x2="61" y2="55" stroke={darkMode ? '#334155' : '#94A3B8'} strokeWidth="1.8" />

        {/* Map district labels */}
        <g fill={landLabel} fontSize="2.7" fontFamily="Manrope, sans-serif" fontWeight="600">
          <text x="10" y="29">Şişli</text>
          <text x="27" y="47">Beşiktaş</text>
          <text x="74" y="45">Üsküdar</text>
          <text x="73" y="88">Ataşehir</text>
          <text x="14" y="90">Bakırköy</text>
        </g>

        {/* Active route path */}
        {destination && (
          <g>
            <path
              d={routePath}
              fill="none"
              stroke="#38BDF8"
              strokeWidth="2.8"
              strokeOpacity="0.28"
              strokeLinecap="round"
            />
            <path
              d={routePath}
              fill="none"
              stroke="#38BDF8"
              strokeWidth="1.35"
              strokeLinecap="round"
              strokeDasharray="2.5 1.8"
            />
          </g>
        )}

        {/* Clickable POI markers */}
        {!compact &&
          allDestinations.map((d) => {
            const isActive = destination?.id === d.id;
            if (isActive) return null;
            return (
              <g
                key={d.id}
                transform={`translate(${d.mapX}, ${d.mapY})`}
                onClick={() => onSelectDestination?.(d)}
                className="cursor-pointer"
              >
                <circle r="3.4" fill="transparent" />
                <circle
                  r="1.5"
                  fill={darkMode ? '#94A3B8' : '#475569'}
                  stroke={darkMode ? '#0D131C' : '#FFFFFF'}
                  strokeWidth="0.6"
                />
              </g>
            );
          })}

        {/* Active destination marker */}
        {destination && (
          <g transform={`translate(${destination.mapX}, ${destination.mapY})`}>
            <circle r="4.6" fill="#F59E0B" fillOpacity="0.22" />
            <circle r="2.2" fill="#F59E0B" stroke="#0A0D12" strokeWidth="0.7" />
          </g>
        )}

        {/* Vehicle location arrow */}
        <g transform={`translate(${VEHICLE_POS.x}, ${VEHICLE_POS.y})`}>
          <circle r="4.2" fill="#38BDF8" fillOpacity="0.2" />
          <path
            d="M 0 -2.6 L 2.2 2.2 L 0 1.2 L -2.2 2.2 Z"
            fill="#38BDF8"
            stroke="#0A0D12"
            strokeWidth="0.45"
            transform="rotate(38)"
          />
        </g>
      </svg>

      {/* Top Turn-by-turn / Compass overlay */}
      <div className="pointer-events-none absolute top-3 left-3 right-3 flex items-start justify-between gap-3">
        {destination ? (
          <div
            className={`pointer-events-auto flex items-center gap-3 rounded-xl px-3.5 py-2.5 backdrop-blur-md border ${
              darkMode
                ? 'bg-[#0A0D12]/82 border-white/12 text-slate-100'
                : 'bg-white/88 border-slate-300/80 text-slate-900'
            }`}
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-400">
              <Navigation2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-sky-400 tabular-nums">
                {destination.nextTurnDistM} m · {destination.name}
              </p>
              <p className="truncate text-sm font-semibold">{destination.nextTurn}</p>
            </div>
          </div>
        ) : (
          <div
            className={`inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium backdrop-blur-md border ${
              darkMode
                ? 'bg-[#0A0D12]/78 border-white/10 text-slate-300'
                : 'bg-white/85 border-slate-300/80 text-slate-700'
            }`}
          >
            <Compass className="h-4 w-4 text-sky-400" />
            <span>Aktif rota yok</span>
          </div>
        )}

        {destination && (
          <div
            className={`hidden sm:flex items-center gap-2 rounded-xl px-3 py-2 text-xs backdrop-blur-md border tabular-nums ${
              darkMode
                ? 'bg-[#0A0D12]/82 border-white/12 text-slate-200'
                : 'bg-white/88 border-slate-300/80 text-slate-800'
            }`}
          >
            <Flag className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-semibold">{destination.etaMin} dk</span>
            <span className="opacity-45">·</span>
            <span>{destination.distanceKm.toFixed(1)} km</span>
          </div>
        )}
      </div>
    </div>
  );
};
