import { useEffect } from 'react';

// ============================================================================
// ROOT ERROR BOUNDARY (BULLETPROOF CRASH RECOVERY)
// ============================================================================
// ============================================================================
// SCREEN WAKE LOCK (KEEPS THE SCREEN ON DURING A WORKOUT)
// ============================================================================
// Also stops iOS from backgrounding the app between sets. The lock is dropped
// whenever the app is hidden, so it's re-requested each time it comes back.
export const useWakeLock = (enabled) => {
  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || !navigator.wakeLock) return;
    let lock = null;
    let cancelled = false;

    const acquire = async () => {
      if (cancelled || document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        lock = await navigator.wakeLock.request('screen');
        if (cancelled) lock.release().catch(() => {});
      } catch {
        // Denied (e.g. low power mode) — the workout still works normally
      }
    };

    acquire();
    document.addEventListener('visibilitychange', acquire);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', acquire);
      if (lock && !lock.released) lock.release().catch(() => {});
    };
  }, [enabled]);
};
