// ============================================================================
// A NEW VERSION IS OUT. The service worker (vite.config.js) fetches it quietly;
// once all of it is on the phone it waits, and the app won't go on without it
// (components/MustUpdate.jsx). It's looked for on opening the app, every time you
// come back to it, and every few minutes while it's open.
// ============================================================================
import { useCallback, useEffect, useRef, useState } from 'react';

const EVERY = 5 * 60 * 1000;
const sw = () => (typeof navigator !== 'undefined' && window.isSecureContext ? navigator.serviceWorker : null);

export function useNewVersion() {
  const [ready, setReady] = useState(false);
  const reg = useRef(null);
  useEffect(() => {
    if (import.meta.env.DEV || import.meta.env.VITE_VEXEL_PREVIEW || !sw()) return undefined;
    let live = true;
    let asked = 0;
    const waiting = () => {
      // (no controller: this is the first time it's ever been opened, there's nothing older)
      if (live && reg.current?.waiting && sw().controller) setReady(true);
    };
    const look = () => {
      waiting();
      if (!reg.current || document.visibilityState !== 'visible' || Date.now() - asked < 20000) return;
      asked = Date.now();
      reg.current.update().then(waiting, () => {}); // (no signal: next time)
    };
    const start = async () => {
      try {
        const r = await sw().register('/sw.js', { updateViaCache: 'none' });
        if (!live) return;
        reg.current = r;
        const follow = (w) => w?.addEventListener('statechange', waiting);
        follow(r.installing);
        r.addEventListener('updatefound', () => follow(r.installing));
        asked = Date.now();
        waiting();
      } catch {
        // no offline copy this time; the app works without one
      }
    };
    if (document.readyState === 'complete') start();
    else window.addEventListener('load', start, { once: true });
    const iv = setInterval(look, EVERY);
    document.addEventListener('visibilitychange', look);
    window.addEventListener('online', look);
    return () => {
      live = false;
      clearInterval(iv);
      window.removeEventListener('load', start);
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('online', look);
    };
  }, []);

  const go = useCallback(() => {
    let done = false;
    const again = () => {
      if (done) return;
      done = true;
      window.location.reload();
    };
    sw()?.addEventListener('controllerchange', again, { once: true });
    reg.current?.waiting?.postMessage({ type: 'SKIP_WAITING' });
    setTimeout(again, 5000); // (it never answered: start over anyway)
  }, []);
  const out = { ready, go };
  return out;
}
