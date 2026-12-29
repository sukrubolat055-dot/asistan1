import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export function OfflineIndicator() {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[74px] left-1/2 -translate-x-1/2 z-50 pointer-events-none"
    >
      <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-500/40 bg-amber-950/95 px-4 py-2 text-xs font-semibold text-amber-200 shadow-2xl backdrop-blur-md">
        <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-400" />
        <span>Çevrimdışı mod — önbellek sürümü çalışıyor</span>
      </div>
    </div>
  );
}
