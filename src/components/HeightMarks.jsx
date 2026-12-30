// ============================================================================
// HEIGHT MARKS: how strong you've got, the way a kid's height goes up a door
// frame. A plank on the wall with a pencil line for every new best, dated, and
// you standing against it. Run a finger down the marks (or tap one) and you're
// as tall as you were that day. With `every`, it's not the bests but your last
// workouts, each one where it came to, and you start on the latest.
//   points: [{ t, v, label, star }]   the same ones LineChart takes
// ============================================================================
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { triggerHaptic } from '../lib/feedback.js';
import { usePane } from '../app/pane.jsx';
import { OnWall } from '../app/Wall.jsx';
import { useCutOuts } from './PasteUp.jsx';
import { dateText } from '../lib/textFormat.js';

const nice = (span) => {
  const p = Math.pow(10, Math.floor(Math.log10(span)));
  const m = span / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
};
const day = (t) => {
  const d = new Date(t);
  return dateText(d, 'en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : '2-digit' });
};
const PLANK = 46;
const TOP = 40; // where the tallest mark is
const FOOT = 10; // under your feet
const GAP = 27; // between two labels
const HEAD = 62; // the mark you're on takes this much (with what the number is under it, a line more)
const NAME = 25;

export function HeightMarks({ points, unit, format, look, build, label, name = '', every = false }) {
  const head = HEAD + (name ? NAME : every ? 12 : 0);
  const box = useRef(null);
  const pane = usePane();
  const [w, setW] = useState(358);
  const [inked, setInked] = useState(false);
  const [sel, setSel] = useState(null);
  const [flex, setFlex] = useState(false);
  const [idle, flexed] = useCutOuts([{ look, build }, { look, build, pose: 'flex', frame: 2 }]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => el.clientWidth && setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!pane.active || inked) return undefined;
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && setInked(true), { threshold: 0.35 });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, [pane.active, inked]);

  const H = w < 330 ? 296 : 332;
  const feet = H - FOOT;
  const m = useMemo(() => {
    const fit = Math.max(2, Math.floor((H - TOP - head - 14) / GAP));
    const shown = every ? points.slice(-fit) : points;
    const vs = shown.map((p) => p.v);
    const lo = Math.min(...vs);
    const hi = Math.max(...vs);
    // a small gain is a small step up the plank, not the whole wall
    const reach = (feet - TOP) * 0.6 * Math.min(1, (hi - lo) / Math.max(1e-6, hi * 0.05));
    const Y = (v) => TOP + (hi === lo ? 0 : ((hi - v) / (hi - lo)) * reach);
    let best = -Infinity;
    const grew = points.filter((p) => {
      if (Math.round(p.v) <= Math.round(best)) return false;
      best = p.v;
      return true;
    });
    // the first one, and as many of the newest as fit
    const marks = every ? shown.map((p) => ({ ...p, y: Y(p.v) })).sort((a, b) => b.v - a.v || b.t - a.t) : (grew.length > fit ? [grew[0], ...grew.slice(1 - fit)] : grew).map((p) => ({ ...p, y: Y(p.v) })).reverse();
    const step = hi === lo ? 5 : nice(Math.max(1, (hi - lo) / 3));
    const perStep = hi === lo ? 40 : (step / (hi - lo)) * reach;
    const ticks = [];
    if (perStep > 13) for (let v = Math.ceil((hi + (step * (TOP - 12)) / perStep) / step) * step, i = 0; i < 60; i++, v -= step) {
      const y = hi === lo ? TOP + ((hi - v) / step) * 40 : Y(v);
      if (y > H - 14 || v <= 0) break;
      if (y > 12) ticks.push({ v, y });
    }
    return { marks, ticks, latest: every ? marks.findIndex((k) => k.t === shown[shown.length - 1].t) : 0, tries: every ? [] : points.map((p) => ({ y: Y(p.v), t: p.t })), minor: perStep / 5 };
  }, [points, feet, H, head, every]);

  const at = sel === null || sel >= m.marks.length ? m.latest : sel;
  const on = m.marks[at];
  // labels keep out of each other's way; the one you're on is bigger
  const labels = useMemo(() => {
    const size = (i) => (i === at ? head : GAP);
    const ys = m.marks.map((k, i) => k.y - (i === at ? 27 : 13));
    for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + size(i - 1));
    const over = ys.length ? ys[ys.length - 1] + size(ys.length - 1) - H : 0;
    if (over > 0) {
      ys[ys.length - 1] -= over;
      for (let i = ys.length - 2; i >= 0; i--) ys[i] = Math.min(ys[i], ys[i + 1] - size(i));
    }
    return ys.map((y, i) => ({ y, mid: y + (i === at ? 27 : 13) }));
  }, [m, at, H, head]);

  const px = (feet - TOP) / (idle ? idle.b - idle.t - 3 : 60); // sprite pixels to screen
  const guyW = idle ? (idle.r - idle.l) * px : 0;
  const guyCol = Math.round(Math.min(w * 0.42, Math.max(w * 0.34, guyW * 0.94)));
  // the whole thing sits in the middle: you, the plank and the widest thing written next to it
  const words = useMemo(() => Math.max(...m.marks.map((k) => Math.max((day(k.t).length + (k.label ? k.label.length : 0)) * 7.9 + (k.label ? 8 : 0), format(k.v).length * 23 + 30))), [m, format]);
  const spare = Math.max(0, w - (guyCol + PLANK + 17 + words));
  const plankX = guyCol + Math.round(spare / 2);
  const guyX = plankX - guyCol;
  const tall = (feet - on.y) / (feet - TOP);

  const pick = (e) => {
    const r = box.current.getBoundingClientRect();
    if (e.clientX - r.left < plankX - 6) return;
    const y = ((e.clientY - r.top) * H) / r.height;
    let near = 0;
    labels.forEach((l, i) => {
      if (Math.abs(l.mid - y) < Math.abs(labels[near].mid - y)) near = i;
    });
    if (near !== at) {
      triggerHaptic(5);
      setSel(near);
    }
  };
  const pose = flex && flexed ? flexed : idle;
  return (
    <div
      ref={box}
      className={`marks ${inked ? 'inked' : ''}`}
      style={{ height: H }}
      onPointerDown={pick}
      onPointerMove={(e) => (e.pointerType !== 'mouse' || e.buttons) && pick(e)}
      role="group"
      aria-label={every ? `${label}: your last ${m.marks.length} workouts, ${format(m.marks[m.latest].v)} ${unit} the last time` : `${label}: ${m.marks.length} best${m.marks.length === 1 ? '' : 's'}, now ${format(m.marks[0].v)} ${unit}`}
    >
      {/* you */}
      {pose && (
        <OnWall
          as="button"
          className="marks-you"
          aria-label="You"
          onClick={() => {
            triggerHaptic([8, 40, 14]);
            setFlex(true);
            setTimeout(() => setFlex(false), 900);
          }}
          style={{ left: guyX, width: guyCol, height: H }}
        >
          <img
            src={pose.url}
            alt=""
            draggable="false"
            style={{
              width: pose.w * px,
              height: pose.h * px,
              left: guyCol * 0.5 - ((idle.l + idle.r) / 2) * px,
              top: feet - idle.b * px + 2 * px,
              transformOrigin: `${((idle.l + idle.r) / 2) * px}px ${(idle.b - 2) * px}px`,
              transform: `scale(${tall.toFixed(4)})`,
            }}
          />
        </OnWall>
      )}
      {/* the plank */}
      <div className="plank" style={{ left: plankX, width: PLANK }} aria-hidden="true">
        <i className="bolt" style={{ '--r': '31deg' }} />
        <i className="bolt low" style={{ '--r': '118deg' }} />
        <svg width={PLANK} height={H}>
          {m.ticks.map((t) => (
            <g key={t.v}>
              <line x1="0" x2="13" y1={t.y} y2={t.y} />
              {[1, 2, 3, 4].map((k) => (t.y + k * m.minor < H - 6 && m.minor > 3.4 ? <line key={k} x1="0" x2="7" y1={t.y + k * m.minor} y2={t.y + k * m.minor} className="s" /> : null))}
              <text x="17" y={t.y + 4.5}>{format(t.v)}</text>
            </g>
          ))}
        </svg>
      </div>
      {/* the marks */}
      <svg className="marks-ink" width={w} height={H} aria-hidden="true">
        <g className="ink tries">
          {m.tries.map((t, i) => (
            <path key={i} d={`M${plankX + PLANK - 9} ${t.y.toFixed(1)} h7`} pathLength="1" style={{ '--i': i }} />
          ))}
        </g>
        {m.marks.map((k, i) => {
          // (the same weight again shares a line: the one you're on, or the newest)
          if (every && i !== at && (m.marks[at].v === k.v || m.marks[i - 1]?.v === k.v)) return null;
          const x0 = i === at ? guyX + guyCol * 0.34 : plankX + 3;
          const x1 = plankX + PLANK + 13;
          const ly = labels[i].mid;
          return (
            <g key={k.t} className={`ink mark ${i === at ? 'on' : ''}`}>
              <path d={`M${x0.toFixed(1)} ${(k.y + 1.2).toFixed(1)} C${(x0 + (x1 - x0) * 0.4).toFixed(1)} ${(k.y - 1.4).toFixed(1)} ${(x0 + (x1 - x0) * 0.7).toFixed(1)} ${(k.y + 0.8).toFixed(1)} ${(plankX + PLANK - 2).toFixed(1)} ${(k.y - 0.4).toFixed(1)} L${x1} ${ly.toFixed(1)}`} pathLength="1" style={{ '--i': (m.marks.length - i) * 5 }} />
            </g>
          );
        })}
      </svg>
      <OnWall as="ol" className="marks-list" style={{ left: plankX + PLANK + 17 }}>
        {m.marks.map((k, i) => (
          <li key={k.t} className={i === at ? 'on' : ''} style={{ transform: `translateY(${labels[i].y.toFixed(1)}px)` }}>
            <button onClick={() => setSel(i)} aria-pressed={i === at}>
              <b>
                {format(k.v)}
                {i === at && unit ? <small> {unit}</small> : null}
              </b>
              {i === at && name ? <span className="nm">{name}</span> : null}
              <span>
                {day(k.t)}
                {i === at && k.label ? <em>{k.label}</em> : null}
              </span>
            </button>
          </li>
        ))}
      </OnWall>
    </div>
  );
}
