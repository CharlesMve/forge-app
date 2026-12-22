// ============================================================================
// THE CLOCK. Only the little pieces that show a running time re-render as it
// ticks (the workout clock, the rest bar), never the whole app.
// ============================================================================
import { useEffect, useState } from 'react';

// Date.now(), refreshed every `ms` while `on` (and the moment you come back to the app)
export function useNow(ms = 1000, on = true) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return undefined;
    let t = 0;
    const tick = () => {
      setNow(Date.now());
      clearTimeout(t);
      // land just after each boundary, so seconds never skip
      t = setTimeout(tick, ms - (Date.now() % ms) + 8);
    };
    tick();
    const onVis = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [ms, on]);
  return now;
}
export const useElapsed = (startedAt, on = true) => {
  const now = useNow(1000, on && Boolean(startedAt));
  return startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
};
export const useCountdown = (endsAt) => {
  const now = useNow(250, Boolean(endsAt));
  return endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
};
