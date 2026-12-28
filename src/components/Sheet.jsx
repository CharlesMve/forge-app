// ============================================================================
// SHEET: the one bottom sheet every modal uses. Springs up, fades the page,
// closes with an animation, and can be swiped down to dismiss (like iOS).
// Children can be a function: (close) => ..., so buttons inside animate out too.
// `wall`: not a sheet but another stretch of the wall, the whole screen of it (what's in it scrolls with the brick).
// ============================================================================
import { useCallback, useEffect, useRef, useState } from 'react';
import { Layer } from '../app/pane.jsx';

const DISMISS_PX = 110;
const DISMISS_VELOCITY = 0.55; // px per ms

// Find the scroll container a touch started in (inside the sheet), if any
const scrollParentWithin = (el, stop) => {
  let n = el;
  while (n && n !== stop) {
    if (n.scrollHeight > n.clientHeight + 2) {
      const oy = getComputedStyle(n).overflowY;
      if (oy === 'auto' || oy === 'scroll') return n;
    }
    n = n.parentElement;
  }
  return stop && stop.scrollHeight > stop.clientHeight + 2 ? stop : null;
};

export function Sheet({
  onClose,
  children,
  className = '',
  maxWidth = 440,
  z = 50,
  dismissible = true,
  center = true,
  wall = false,
  label,
  style = undefined,
}) {
  const [closing, setClosing] = useState(false);
  const panelRef = useRef(null);
  // (the sheet is drawn in the app's top layer, which can be a beat later than this component)
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const drag = useRef(null);
  const closingRef = useRef(false);

  const close = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    setClosing(true);
    setTimeout(() => onClose?.(), 230);
  }, [onClose]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && dismissible) close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, dismissible]);

  // Swipe down to dismiss. Native (non-passive) listeners so iOS Safari lets us
  // stop the page from rubber-banding while the sheet follows the finger.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || !dismissible) return undefined;
    const setY = (y, animate) => {
      panel.style.transition = animate ? 'transform 380ms cubic-bezier(0.34, 1.4, 0.64, 1)' : 'none';
      panel.style.transform = y ? `translateY(${y}px)` : '';
    };
    const start = (y, target) => {
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.closest?.('[data-no-sheet-drag]')) return;
      const scroller = scrollParentWithin(target, panel);
      drag.current = { y0: y, last: y, t: performance.now(), v: 0, scroller, active: false };
    };
    const move = (y, e) => {
      const d = drag.current;
      if (!d) return;
      const dy = y - d.y0;
      if (!d.active) {
        const atTop = !d.scroller || d.scroller.scrollTop <= 0;
        if (dy > 6 && atTop) d.active = true;
        else if (Math.abs(dy) > 6) {
          drag.current = null;
          return;
        } else return;
      }
      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      d.v = (y - d.last) / Math.max(1, now - d.t);
      d.last = y;
      d.t = now;
      setY(Math.max(0, dy) + Math.min(0, dy) * 0.2, false);
    };
    const end = (y) => {
      const d = drag.current;
      drag.current = null;
      if (!d || !d.active) return;
      const dy = y - d.y0;
      if (dy > DISMISS_PX || d.v > DISMISS_VELOCITY) {
        panel.style.transition = 'transform 220ms cubic-bezier(0.4, 0, 1, 1)';
        panel.style.transform = 'translateY(110%)';
        closingRef.current = true;
        setClosing(true);
        setTimeout(() => onClose?.(), 200);
      } else setY(0, true);
    };
    const ts = (e) => start(e.touches[0].clientY, e.target);
    const tm = (e) => move(e.touches[0].clientY, e);
    const te = (e) => end(e.changedTouches[0].clientY);
    // mouse: only from the grabber, so text selection still works on desktop
    const md = (e) => {
      if (!e.target.closest('[data-sheet-grabber]')) return;
      start(e.clientY, e.target);
      const mm = (ev) => move(ev.clientY, ev);
      const mu = (ev) => {
        end(ev.clientY);
        window.removeEventListener('mousemove', mm);
        window.removeEventListener('mouseup', mu);
      };
      window.addEventListener('mousemove', mm);
      window.addEventListener('mouseup', mu);
    };
    panel.addEventListener('touchstart', ts, { passive: true });
    panel.addEventListener('touchmove', tm, { passive: false });
    panel.addEventListener('touchend', te);
    panel.addEventListener('touchcancel', te);
    panel.addEventListener('mousedown', md);
    return () => {
      panel.removeEventListener('touchstart', ts);
      panel.removeEventListener('touchmove', tm);
      panel.removeEventListener('touchend', te);
      panel.removeEventListener('touchcancel', te);
      panel.removeEventListener('mousedown', md);
    };
  }, [dismissible, onClose, mounted]);

  return (
    <Layer>
    <div
      className={`fixed inset-0 flex items-end ${center && !wall ? 'sm:items-center' : ''} justify-center ${wall ? '' : 'p-3'}`}
      style={{ zIndex: z }}
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <div
        className={`absolute inset-0 bg-black/70 backdrop-blur-[6px] ${closing ? 'forge-backdrop-out' : 'forge-backdrop-in'}`}
        onClick={dismissible ? close : undefined}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        style={wall ? style : { maxWidth, paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 14px), 20px)' }}
        className={`relative w-full ${wall ? 'wall-sheet h-full' : 'rounded-[28px] glass-sheet border border-white/10'} ${closing ? 'forge-sheet-out' : 'forge-sheet'} ${className}`}
      >
        {dismissible && !wall && (
          <div data-sheet-grabber className="absolute top-0 inset-x-0 h-6 flex justify-center pt-2 cursor-grab z-[2]" aria-hidden="true">
            <span className="w-10 h-[5px] rounded-full bg-white/25 forge-grabber" />
          </div>
        )}
        {typeof children === 'function' ? children(close) : children}
      </div>
    </div>
    </Layer>
  );
}
