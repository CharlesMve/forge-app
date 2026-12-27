// ============================================================================
// THE TAB BAR: a capsule of liquid glass, and a flat plate on the tab you're on.
// Tap a tab, or put a finger on the bar and drag: the plate lifts off as a thick,
// clear lens that hangs over the edges of the bar and bends the tabs under it.
// It stretches with your speed and sets itself down on the tab it lands on.
//
//   under  the plain tabs and the bar's edge, with a hole where the lens is
//   hot    the same tabs in colour, only seen through the plate
//   lens   the lifted lens (lib/glass/lens.js), drawn only while it's up
// draw() places all of it from one number, every frame, without React.
// ============================================================================
import { memo, useEffect, useRef } from 'react';
import { triggerHaptic } from '../lib/feedback.js';
import { Bend } from '../lib/glass/bend.jsx';
import { onInk } from '../lib/glass/ink.js';
import { makeLens, pictureOf } from '../lib/glass/lens.js';
import { Haptic } from './Haptic.jsx';

const LENS = { w: 212, h: 136, padX: 44, padY: 34 }; // the sheet it's drawn on, and how far past the bar it can see
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// the outline of the lens, as a hole to cut
function capsule(cx, cy, a, b) {
  const r = Math.min(a, b);
  const pts = [];
  for (let i = 0; i <= 28; i++) {
    const t = (i / 28) * Math.PI * 2;
    const c = Math.cos(t);
    const n = Math.sin(t);
    pts.push(`${(cx + c * r + (c >= 0 ? 1 : -1) * (a - r)).toFixed(1)}px ${(cy + n * r + (n >= 0 ? 1 : -1) * (b - r)).toFixed(1)}px`);
  }
  return pts;
}

const Cells = memo(function Cells({ tabs, badge, ink }) {
  return tabs.map(({ id, label, icon: Icon }) => (
    <span key={id} className="tb-cell" data-cell={id}>
      <span className="tb-icon" data-ink={ink}>
        <Icon className="w-[23px] h-[23px]" />
        {badge?.[id] > 0 && <span className="forge-tab-badge">{badge[id] > 9 ? '9+' : badge[id]}</span>}
      </span>
      <span className="tb-label" data-ink={ink}>{label}</span>
    </span>
  ));
});

export const TabBar = memo(function TabBar({ tabs, active, badge, pager, onTap, look = '' }) {
  const barRef = useRef(null);
  const dropRef = useRef(null);
  const underRef = useRef(null);
  const hotRef = useRef(null);
  const plateRef = useRef(null);
  const lensRef = useRef(null);
  const glowRef = useRef(null);
  const size = useRef({ w: 0, h: 0, left: 0 });
  const onTapRef = useRef(onTap);
  onTapRef.current = onTap;
  const again = useRef(null); // redraws the picture the lens looks at

  // ---- drawing (called by the pager, every frame it moves)
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || !pager) return undefined;
    const box = lensRef.current;
    let lens = null;
    let up = false;
    let day = 0;
    const measure = () => {
      const r = bar.getBoundingClientRect();
      const pad = parseFloat(getComputedStyle(bar).paddingLeft) || 0;
      // (its laid-out width: the box on screen can be mid-zoom)
      size.current = { w: (bar.offsetWidth - 2 * pad) / tabs.length, h: bar.offsetHeight - 2 * pad, pad, bw: bar.offsetWidth, bh: bar.offsetHeight, left: r.left + pad };
      pager.place();
    };
    const draw = (p, lift, stretch) => {
      const { w, h, pad, bw, bh } = size.current;
      if (!w || !dropRef.current) return;
      const max = tabs.length - 1;
      const over = p < 0 ? p : p > max ? p - max : 0;
      const x = p * w;
      const q = Math.min(1, Math.abs(stretch));
      const raised = Boolean(lens?.ready) && lift > 0.03;
      const s = 1 + lift * 0.3;
      const half = { a: (w / 2) * (1 + lift * 0.27) * (1 + q * 0.2), b: (h / 2) * (1 + lift * 0.36) * (1 - q * 0.13) };
      const cx = pad + x + w / 2;
      const cy = bh / 2;
      // pulled past an end, the whole bar gives a little
      bar.style.setProperty('--over', `${(over * 26).toFixed(2)}px`);

      const drop = dropRef.current.style;
      drop.transform = `translate3d(${x.toFixed(2)}px,0,0)${raised || lens?.ready ? '' : ` scale(${(s * (1 + q * 0.16)).toFixed(4)},${(s * (1 - q * 0.12)).toFixed(4)})`}`;
      plateRef.current.style.opacity = (1 - smooth(0.02, 0.5, lift)).toFixed(3);
      // what you see through it stands still while the plate moves over it
      hotRef.current.style.transform = `translate3d(${(-x).toFixed(2)}px,0,0)`;
      if (raised !== up) {
        up = raised;
        bar.classList.toggle('up', up);
        if (!up) lens?.clear();
      }
      if (raised) {
        lens.draw({ x: cx + LENS.padX, y: cy + LENS.padY, a: half.a, b: half.b, lift: Math.min(1.12, lift), day, lean: Math.max(-1, Math.min(1, stretch)) });
        box.style.transform = `translate3d(${(cx - LENS.w / 2).toFixed(2)}px,${(cy - LENS.h / 2).toFixed(2)}px,0)`;
      }
      const hole = capsule(cx, cy, half.a - 0.5, half.b - 0.5);
      underRef.current.style.clipPath = `polygon(evenodd,-20px -20px,${bw + 20}px -20px,${bw + 20}px ${bh + 20}px,-20px ${bh + 20}px,-20px -20px,${hole.join(',')},${hole[0]},-20px -20px)`;
    };
    // the lens is made once things have settled, and gets a new picture whenever the tabs look different
    let gone = false;
    const still = matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const shoot = async () => {
      const { bw, bh } = size.current;
      if (gone || still || !bw || !hotRef.current) return;
      try {
        lens = lens || makeLens(box, { width: LENS.w, height: LENS.h });
        if (!lens) return;
        const light = Boolean(bar.closest('.forge-light'));
        const pic = await pictureOf(hotRef.current, { barW: bw, barH: bh, padX: LENS.padX, padY: LENS.padY, dpr: lens.dpr, day: light });
        if (gone || !pic) return;
        day = light ? 1 : 0;
        lens.load(pic);
        pager.place();
      } catch {
        lens = null; // (no lens on this phone: the plate itself lifts instead)
      }
    };
    let timer = setTimeout(shoot, 700);
    again.current = () => {
      clearTimeout(timer);
      timer = setTimeout(shoot, 90);
    };
    pager.setBar({ draw });
    measure();
    const fit = () => {
      const was = size.current.bw;
      measure();
      if (was && was !== size.current.bw) again.current();
    };
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    ro?.observe(bar);
    window.addEventListener('resize', fit);
    return () => {
      gone = true;
      clearTimeout(timer);
      ro?.disconnect();
      window.removeEventListener('resize', fit);
      pager.setBar(null);
      lens?.destroy();
    };
  }, [pager, tabs]);
  useEffect(() => again.current?.(), [badge, look]);
  // the coloured tabs and the plate suit what's behind them too
  useEffect(
    () =>
      onInk(() => {
        const base = underRef.current?.querySelectorAll('.tb-icon, .tb-label');
        const hot = hotRef.current?.querySelectorAll('.tb-icon, .tb-label');
        if (!base || !hot) return;
        let changed = false;
        base.forEach((c, i) => {
          const v = c.dataset.ground;
          if (!v || hot[i].dataset.ground === v) return;
          hot[i].dataset.ground = v;
          changed = true;
        });
        const mine = base[Math.round(pager.bubble) * 2]?.dataset.ground;
        if (mine) dropRef.current.dataset.ground = mine;
        if (changed) again.current?.();
      }),
    [pager]
  );

  // ---- a finger on the bar
  useEffect(() => {
    const bar = barRef.current;
    if (!bar || !pager) return undefined;
    let g = null;
    const at = (x) => (x - size.current.left) / size.current.w - 0.5;
    const glow = (x, y) => {
      const r = g.box;
      glowRef.current.style.transform = `translate3d(${(x - r.left).toFixed(1)}px,${(y - r.top).toFixed(1)}px,0)`;
    };
    const down = (x, y) => {
      const r = bar.getBoundingClientRect();
      size.current.left = r.left + (r.width - size.current.w * tabs.length) / 2;
      const p = at(x);
      const onDrop = Math.abs(p - pager.bubble) < 0.62;
      g = { box: r, x0: x, y0: y, pos0: pager.pos, onDrop, on: false, cell: Math.round(pager.pos), seen: [{ x, t: performance.now() }] };
      // pressed: the bar lights up under the finger, and the plate starts to lift straight away
      glow(x, y);
      bar.classList.add('lit');
      if (onDrop) pager.setLift(0.72);
    };
    const move = (x, y, e) => {
      if (!g) return;
      glow(x, y);
      const dx = x - g.x0;
      if (!g.on) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(y - g.y0) * 0.8) return;
        g.on = true;
        // from where the finger is now, so it doesn't jump by the slop
        g.x0 = x;
        pager.grab();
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
      bar.classList.remove('held', 'lit');
      // (let go of a drag and it stays up until it's over the tab: the pager sets it down)
      if (!was.on) {
        pager.setLift(0);
        return;
      }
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
      <div ref={barRef} className="glass cap forge-tabbar tb">
        <Bend deep={0.34} far={0.36} />
        <span className="tb-light" aria-hidden="true">
          <i ref={glowRef} />
        </span>
        <div ref={underRef} className="tb-under" aria-hidden="true">
          <i className="tb-rim" />
          <div className="tb-row tb-base">
            <Cells tabs={tabs} badge={badge} ink="" />
          </div>
        </div>
        <div className="tb-stage">
          <div ref={dropRef} className="tb-drop" aria-hidden="true">
            <span ref={plateRef} className="tb-plate" />
            <span className="tb-see">
              <span ref={hotRef} className="tb-row tb-hot">
                <Cells tabs={tabs} badge={badge} />
              </span>
            </span>
          </div>
          <div className="tb-row tb-hits">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                data-tab={t.id}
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
        <canvas ref={lensRef} className="tb-lens" aria-hidden="true" />
      </div>
    </nav>
  );
});
