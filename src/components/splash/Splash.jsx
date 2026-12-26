// ============================================================================
// SPLASH: a few picture cards you can drag through, on one glass card. Used for
// what's new and for the ? on every tab.
//
// The pictures and the words slide at different speeds under your finger, the
// dots stretch with them, and the card grows out of whatever you tapped (from).
// draw() places everything from one number, every frame, without React.
//   pages  [{ k, title, body, art: (playing) => node, tone }]
//   cta    { label, onClick } on the last card (default: "Got it")
//   must   there's no way round this one: no X, no tapping beside it
// ============================================================================
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X, ArrowRight } from 'lucide-react';
import { Layer } from '../../app/pane.jsx';
import { Haptic } from '../Haptic.jsx';
import { triggerHaptic } from '../../lib/feedback.js';

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));

export function Splash({ pages, label, onClose, cta = null, from = null, badge = null, pixel = false, dismissible = true, must = false }) {
  const [page, setPage] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const card = useRef(null);
  const view = useRef(null);
  const slides = useRef([]);
  const dots = useRef([]);
  const s = useRef({ p: 0, v: 0, to: 0, raf: 0, held: false });
  const last = pages.length - 1;

  const draw = useCallback(() => {
    const { p } = s.current;
    slides.current.forEach((el, i) => {
      if (!el) return;
      const d = i - p;
      const far = Math.abs(d);
      el.style.visibility = far < 0.999 ? 'visible' : 'hidden';
      el.toggleAttribute('data-live', far < 0.9); // (its picture starts moving as it comes in)
      el.style.transform = `translate3d(${(d * 100).toFixed(3)}%,0,0)`;
      const art = el.firstElementChild;
      art.style.transform = `translate3d(${(-d * 46).toFixed(2)}px,0,0) scale(${(1 - Math.min(1, far) * 0.07).toFixed(4)})`;
      el.style.opacity = clamp(1.25 - far * 1.25, 0, 1).toFixed(3);
    });
    dots.current.forEach((el, i) => {
      if (!el) return;
      const near = clamp(1 - Math.abs(i - p), 0, 1);
      el.style.width = `${(7 + near * 17).toFixed(2)}px`;
      el.style.opacity = (0.28 + near * 0.72).toFixed(3);
    });
  }, []);

  // a spring to the page you're heading for: it can be grabbed and turned round mid-flight
  const run = useCallback(() => {
    cancelAnimationFrame(s.current.raf);
    let t = performance.now();
    const step = (now) => {
      const q = s.current;
      if (q.held) return;
      const dt = Math.min(0.032, (now - t) / 1000) || 0.016;
      t = now;
      q.v += (-230 * (q.p - q.to) - 27 * q.v) * dt;
      q.p += q.v * dt;
      if (Math.abs(q.p - q.to) < 0.0006 && Math.abs(q.v) < 0.01) {
        q.p = q.to;
        q.v = 0;
        draw();
        return;
      }
      draw();
      q.raf = requestAnimationFrame(step);
    };
    s.current.raf = requestAnimationFrame(step);
  }, [draw]);
  const go = useCallback(
    (n) => {
      const to = clamp(n, 0, last);
      if (to !== s.current.to) triggerHaptic(6);
      s.current.to = to;
      setPage(to);
      run();
    },
    [last, run]
  );
  useLayoutEffect(() => {
    draw();
    return () => cancelAnimationFrame(s.current.raf);
  }, [draw, mounted]);

  // out of the button that opened it, and back into it
  useLayoutEffect(() => {
    const el = card.current;
    if (!el || !from) return;
    const r = el.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    el.style.transformOrigin = `${from.x - (r.left + r.width / 2 - w / 2)}px ${from.y - (r.top + r.height / 2 - h / 2)}px`;
  }, [from, mounted]);

  const close = useCallback(
    (then) => {
      if (leaving) return;
      triggerHaptic(6);
      setLeaving(true);
      setTimeout(() => {
        onClose?.();
        then?.();
      }, 250);
    },
    [leaving, onClose]
  );
  const next = () => (page < last ? go(page + 1) : close(cta?.onClick));

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !must) close();
      if (e.key === 'ArrowRight') go(s.current.to + 1);
      if (e.key === 'ArrowLeft') go(s.current.to - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [close, go, must]);

  // a finger on the cards
  useEffect(() => {
    const el = view.current;
    if (!el || last < 1) return undefined;
    let g = null;
    const down = (e) => {
      const t = e.touches ? e.touches[0] : e;
      g = { x: t.clientX, y: t.clientY, p0: s.current.p, on: false, w: el.offsetWidth, seen: [{ x: t.clientX, t: performance.now() }] };
    };
    const move = (e) => {
      if (!g) return;
      const t = e.touches ? e.touches[0] : e;
      const dx = t.clientX - g.x;
      if (!g.on) {
        if (Math.abs(dx) < 5 || Math.abs(dx) < Math.abs(t.clientY - g.y)) return;
        g.on = true;
        g.x = t.clientX;
        g.p0 = s.current.p;
        s.current.held = true;
        cancelAnimationFrame(s.current.raf);
      }
      if (e.cancelable) e.preventDefault();
      let p = g.p0 - (t.clientX - g.x) / g.w;
      if (p < 0) p *= 0.32;
      if (p > last) p = last + (p - last) * 0.32;
      s.current.p = p;
      g.seen.push({ x: t.clientX, t: performance.now() });
      if (g.seen.length > 5) g.seen.shift();
      draw();
    };
    const up = () => {
      if (!g) return;
      const was = g;
      g = null;
      if (!was.on) return;
      const a = was.seen[0];
      const b = was.seen[was.seen.length - 1];
      const v = b.t - a.t > 8 && performance.now() - b.t < 80 ? -((b.x - a.x) / (b.t - a.t)) * (1000 / was.w) : 0;
      s.current.held = false;
      s.current.v = clamp(v, -6, 6);
      const from0 = Math.round(was.p0);
      go(clamp(Math.round(s.current.p + v * 0.16), from0 - 1, from0 + 1));
    };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', up);
    el.addEventListener('touchcancel', up);
    const md = (e) => {
      down(e);
      const mu = () => {
        up();
        window.removeEventListener('mousemove', move);
        window.removeEventListener('mouseup', mu);
      };
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', mu);
    };
    el.addEventListener('mousedown', md);
    return () => {
      el.removeEventListener('touchstart', down);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', up);
      el.removeEventListener('touchcancel', up);
      el.removeEventListener('mousedown', md);
    };
  }, [last, go, draw, mounted]);

  return (
    <Layer>
      <div className={`sp ${leaving ? 'out' : ''} ${from ? 'from' : ''} ${pixel ? 'pixel' : ''}`} role="dialog" aria-modal="true" aria-label={label}>
        <div className="sp-shade" onClick={dismissible && !must ? () => close() : undefined} aria-hidden="true" />
        <div ref={card} className="sp-card">
          {!must && (
            <button className="sp-x forge-tap" onClick={() => close()} aria-label="Close">
              <X strokeWidth={2.4} />
            </button>
          )}
          <div ref={view} className="sp-view">
            {pages.map((q, i) => (
              <section key={q.k} ref={(el) => (slides.current[i] = el)} className="sp-page" style={q.tone ? { '--tone': q.tone } : undefined} aria-hidden={i !== page}>
                <div className={`sp-art ${q.bleed ? 'bleed' : ''}`}>{q.art(i === page && !leaving)}</div>
                {(i === 0 && badge) || q.badge ? <span className="sp-badge">{q.badge || badge}</span> : null}
                <h2 className="sp-title">{q.title}</h2>
                <p className="sp-body">{q.body}</p>
              </section>
            ))}
          </div>
          <div className="sp-foot">
            {last > 0 && (
              <div className="sp-dots" aria-hidden="true">
                {pages.map((q, i) => (
                  <i key={q.k} ref={(el) => (dots.current[i] = el)} />
                ))}
              </div>
            )}
            <button className="sp-next forge-tap" onClick={next}>
              <span key={page === last ? 'done' : 'next'} className="sp-next-in">
                {page < last ? pages[page].next || 'Next' : cta?.label || 'Got it'}
                {(page < last || cta?.onClick) && <ArrowRight strokeWidth={2.6} />}
              </span>
              <Haptic />
            </button>
          </div>
        </div>
      </div>
    </Layer>
  );
}

// where a tap came from, for `from`
export const tapPoint = (e) => {
  const r = e?.currentTarget?.getBoundingClientRect?.();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
};
