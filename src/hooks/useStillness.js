// ============================================================================
// STILLNESS: decoration only moves when it can be seen and you're around.
//  · nothing touched for 15 seconds: the endless little loops hold still
//    (html.vexel-calm); the next touch wakes them
//  · sections scrolled out of view never animate (.vexel-away)
// Both save a surprising amount of battery over a 90-minute session.
// ============================================================================
import { useEffect } from 'react';

const CALM_MS = 15000;

export function useStillness(ready = true) {
  useEffect(() => {
    const root = document.documentElement;
    let t = 0;
    const wake = () => {
      clearTimeout(t);
      root.classList.remove('vexel-calm');
      t = setTimeout(() => root.classList.add('vexel-calm'), CALM_MS);
    };
    wake();
    const opts = { passive: true, capture: true };
    const on = ['touchstart', 'pointerdown', 'scroll', 'keydown', 'mousemove'];
    on.forEach((e) => window.addEventListener(e, wake, opts));
    document.addEventListener('visibilitychange', wake);
    return () => {
      clearTimeout(t);
      root.classList.remove('vexel-calm');
      on.forEach((e) => window.removeEventListener(e, wake, opts));
      document.removeEventListener('visibilitychange', wake);
    };
  }, []);

  useEffect(() => {
    if (!ready || typeof IntersectionObserver !== 'function') return undefined;
    const io = new IntersectionObserver((list) => list.forEach((e) => e.target.classList.toggle('vexel-away', !e.isIntersecting)), { rootMargin: '80px 0px' });
    const known = new Set();
    const scan = () => {
      document.querySelectorAll('.vexel-pane section, .vexel-pane [data-still]').forEach((el) => {
        if (known.has(el) || el.parentElement?.closest('section:not(.vexel-pane)')) return;
        known.add(el);
        io.observe(el);
      });
      known.forEach((el) => {
        if (!el.isConnected) {
          io.unobserve(el);
          known.delete(el);
        }
      });
    };
    let queued = 0;
    const mo = new MutationObserver(() => {
      if (queued) return;
      queued = setTimeout(() => {
        queued = 0;
        scan();
      }, 400);
    });
    const host = document.querySelector('.vexel-pages');
    if (!host) return undefined;
    scan();
    mo.observe(host, { childList: true, subtree: true });
    return () => {
      clearTimeout(queued);
      mo.disconnect();
      io.disconnect();
    };
  }, [ready]);
}
