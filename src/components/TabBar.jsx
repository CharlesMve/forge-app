// ============================================================================
// THE TAB BAR: a strip of liquid glass with a drop of thicker glass on it.
// Tap a tab, or put a finger on the bar and drag the drop: it lifts, bends what's
// under it, stretches with your speed, and the pages slide along with it.
//
// Three copies of the row make the glass:
//   base  the grey tabs, with a hole where the drop is
//   hot   the coloured tabs, seen through the drop (and magnified when it lifts)
//   rim   the same again, bigger, only at the drop's edge: that's the bend
// draw() places all of it from one number, every frame, without React.
// ============================================================================
import { memo, useEffect, useRef } from 'react';
import { triggerHaptic } from '../lib/feedback.js';
import { Haptic } from './Haptic.jsx';

const Cells = memo(function Cells({ tabs, badge }) {
  return tabs.map(({ id, label, icon: Icon }) => (
    <span key={id} className="tb-cell">
      <span className="tb-icon">
        <Icon className="w-[23px] h-[23px]" />
        {badge?.[id] > 0 && <span className="forge-tab-badge">{badge[id] > 9 ? '9+' : badge[id]}</span>}
      </span>
      <span className="tb-label">{label}</span>
    </span>
  ));
});

export const TabBar = memo(function TabBar({ tabs, active, badge, pager, onTap }) {
  const barRef = useRef(null);
  const dropRef = useRef(null);
  const baseRef = useRef(null);
  const hotRef = useRef(null);
  const rimRef = useRef(null);
  const size = useRef({ w: 0, h: 0, left: 0 });
  const onTapRef = useRef(onTap);
  onTapRef.current = onTap;

  // ---- drawing (called by the pager, every frame it moves)
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || !pager) return undefined;
    const measure = () => {
      const r = bar.getBoundingClientRect();
      const s = getComputedStyle(bar);
      const pad = parseFloat(s.paddingLeft) || 0;
      const b = parseFloat(s.borderLeftWidth) || 0;
      // (its laid-out width: the box on screen can be mid-zoom)
      size.current = { w: (bar.offsetWidth - 2 * (pad + b)) / tabs.length, h: bar.clientHeight - 2 * pad, left: r.left + pad + b };
      pager.place();
    };
    const draw = (p, lift, stretch) => {
      const { w, h } = size.current;
      if (!w || !dropRef.current) return;
      const x = p * w;
      const s = 1 + lift * 0.2;
      const q = Math.abs(stretch);
      const sx = s * (1 + q * 0.2);
      const sy = s * (1 - q * 0.14);
      dropRef.current.style.transform = `translate3d(${x.toFixed(2)}px,0,0) scale(${sx.toFixed(4)},${sy.toFixed(4)})`;
      dropRef.current.style.setProperty('--lift', lift.toFixed(3));
      // what you see through it stands still while the drop moves over it
      hotRef.current.style.transform = `translate3d(${(-x).toFixed(2)}px,0,0)`;
      const k = 1.3 + lift * 0.3; // (only sideways: that's where things slide in and out of it)
      rimRef.current.style.transform = `translate3d(${(w / 2).toFixed(2)}px,${(h / 2).toFixed(2)}px,0) scale(${k.toFixed(3)},1.04) translate3d(${(-x - w / 2).toFixed(2)}px,${(-h / 2).toFixed(2)}px,0)`;
      // the hole in the grey row
      const half = (w / 2 - 3) * sx;
      const a = (x + w / 2 - half).toFixed(1);
      const b = (x + w / 2 + half).toFixed(1);
      const hole = `polygon(evenodd,-20px -20px,calc(100% + 20px) -20px,calc(100% + 20px) calc(100% + 20px),-20px calc(100% + 20px),-20px -20px,${a}px -20px,${a}px calc(100% + 20px),${b}px calc(100% + 20px),${b}px -20px,${a}px -20px)`;
      baseRef.current.style.clipPath = hole;
    };
    pager.setBar({ draw });
    measure();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    ro?.observe(bar);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measure);
      pager.setBar(null);
    };
  }, [pager, tabs]);

  // ---- a finger on the bar
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || !pager) return undefined;
    let g = null;
    const at = (x) => (x - size.current.left) / size.current.w - 0.5;
    const down = (x, y) => {
      const r = bar.getBoundingClientRect();
      size.current.left = r.left + (r.width - size.current.w * tabs.length) / 2;
      const p = at(x);
      const onDrop = Math.abs(p - pager.bubble) < 0.62;
      g = { x0: x, y0: y, pos0: pager.pos, onDrop, on: false, cell: Math.round(pager.pos), seen: [{ x, t: performance.now() }] };
      // pressed: it starts to lift off the bar straight away
      if (onDrop) pager.setLift(0.6);
    };
    const move = (x, y, e) => {
      if (!g) return;
      const dx = x - g.x0;
      if (!g.on) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(y - g.y0) * 0.8) return;
        g.on = true;
        // from where the finger is now, so it doesn't jump by the slop
        g.x0 = x;
        pager.grab('bar');
        pager.setLift(1);
        bar.classList.add('held');
      }
      if (e?.cancelable) e.preventDefault();
      const to = g.onDrop ? g.pos0 + (x - g.x0) / size.current.w : at(x);
      pager.drag(to);
      const cell = Math.max(0, Math.min(tabs.length - 1, Math.round(to)));
      if (cell !== g.cell) {
        g.cell = cell;
        triggerHaptic(5);
      }
      g.seen.push({ x, t: performance.now() });
      if (g.seen.length > 6) g.seen.shift();
    };
    const up = () => {
      if (!g) return;
      const was = g;
      g = null;
      pager.setLift(0);
      bar.classList.remove('held');
      if (!was.on) return;
      swallow = performance.now();
      const a = was.seen[0];
      const b = was.seen[was.seen.length - 1];
      const v = b.t - a.t > 8 && performance.now() - b.t < 70 ? ((b.x - a.x) / (b.t - a.t)) * 1000 : 0;
      pager.release(v / size.current.w);
    };
    // the click a drag ends with isn't a tap
    let swallow = 0;
    const click = (e) => {
      if (performance.now() - swallow < 380) {
        e.stopPropagation();
        e.preventDefault();
      }
    };
    const ts = (e) => e.touches.length === 1 && down(e.touches[0].clientX, e.touches[0].clientY);
    const tm = (e) => move(e.touches[0].clientX, e.touches[0].clientY, e);
    const md = (e) => {
      if (e.button) return;
      down(e.clientX, e.clientY);
      const mm = (ev) => move(ev.clientX, ev.clientY, ev);
      const mu = () => {
        up();
        window.removeEventListener('mousemove', mm);
        window.removeEventListener('mouseup', mu);
      };
      window.addEventListener('mousemove', mm);
      window.addEventListener('mouseup', mu);
    };
    bar.addEventListener('touchstart', ts, { passive: true });
    bar.addEventListener('touchmove', tm, { passive: false });
    bar.addEventListener('touchend', up);
    bar.addEventListener('touchcancel', up);
    bar.addEventListener('mousedown', md);
    bar.addEventListener('click', click, true);
    return () => {
      bar.removeEventListener('touchstart', ts);
      bar.removeEventListener('touchmove', tm);
      bar.removeEventListener('touchend', up);
      bar.removeEventListener('touchcancel', up);
      bar.removeEventListener('mousedown', md);
      bar.removeEventListener('click', click, true);
    };
  }, [pager, tabs]);

  return (
    <nav className="tb-nav" aria-label="Tabs">
      <div ref={barRef} className="glass forge-tabbar tb">
        <div className="tb-stage">
          <div ref={baseRef} className="tb-row tb-base" aria-hidden="true">
            <Cells tabs={tabs} badge={badge} />
          </div>
          <div ref={dropRef} className="tb-drop" aria-hidden="true">
            <span className="tb-glass" />
            <span className="tb-lens">
              <span ref={hotRef} className="tb-row tb-hot">
                <Cells tabs={tabs} badge={badge} />
              </span>
            </span>
            <span className="tb-lens tb-edge">
              <span ref={rimRef} className="tb-row tb-hot">
                <Cells tabs={tabs} badge={null} />
              </span>
            </span>
            <span className="tb-shine" />
          </div>
          <div className="tb-row tb-hits">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  onTapRef.current(t.id);
                }}
                aria-current={active === t.id ? 'page' : undefined}
                aria-label={badge?.[t.id] > 0 ? `${t.label}, ${badge[t.id]} to collect` : t.label}
              >
                <span className="sr-only">{t.label}</span>
                <Haptic />
              </button>
            ))}
          </div>
        </div>
      </div>
    </nav>
  );
});
