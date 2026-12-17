import React, { useEffect, useRef, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';

export const ConnectionStatusBanner: React.FC = () => {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [showRestored, setShowRestored] = useState<boolean>(false);
  const wasOfflineRef = useRef<boolean>(isOffline);
  const restoredTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const clearTimer = () => {
      if (restoredTimerRef.current !== null) {
        window.clearTimeout(restoredTimerRef.current);
        restoredTimerRef.current = null;
      }
    };

    const handleOffline = () => {
      clearTimer();
      wasOfflineRef.current = true;
      setShowRestored(false);
      setIsOffline(true);
    };

    const handleOnline = () => {
      setIsOffline(false);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setShowRestored(true);
        clearTimer();
        restoredTimerRef.current = window.setTimeout(() => {
          setShowRestored(false);
          restoredTimerRef.current = null;
        }, 3500);
      }
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      clearTimer();
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (!isOffline && !showRestored) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-0 inset-x-0 z-[9998] print:hidden px-4 py-2 text-xs sm:text-sm font-medium border-b shadow-sm transition-colors duration-200 ${
        isOffline
          ? 'bg-gradient-to-r from-amber-600 to-rose-600 text-white border-rose-700/40'
          : 'bg-emerald-600 text-white border-emerald-700/30'
      }`}
    >
      <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-center">
        {isOffline ? (
          <>
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>İnternet bağlantısı kesildi — yaptığınız değişiklikler kaydedilemeyebilir.</span>
          </>
        ) : (
          <>
            <Wifi className="w-4 h-4 shrink-0" />
            <span>Bağlantı yeniden kuruldu</span>
          </>
        )}
      </div>
    </div>
  );
};

export default ConnectionStatusBanner;
