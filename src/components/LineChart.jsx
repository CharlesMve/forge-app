// ============================================================================
// LINE CHART: small, quick, and you can run a finger along it. (Replaces the
// chart library, which was a third of what the app had to load.)
//   points: [{ t: ms, v: number, label?: 'extra line', star?: true, dim?: true }]
//   goal:   a dashed line to aim at        avg: draws `points` as faint dots
//                                               under a smoother line
// ============================================================================
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { triggerHaptic } from '../lib/feedback.js';
import { dateText } from '../lib/textFormat.js';

const PAD = { l: 38, r: 14, t: 16, b: 24 };
const nice = (span) => {
  const p = Math.pow(10, Math.floor(Math.log10(span)));
  const m = span / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
};
// a smooth line that never overshoots a point (monotone cubic)
const path = (p) => {
  if (p.length < 2) return '';
  const n = p.length;
  const d = [];
  const m = [];
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1].y - p[i].y) / Math.max(1e-6, p[i + 1].x - p[i].x));
  m.push(d[0]);
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  m.push(d[n - 2]);
  let s = `M${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (p[i + 1].x - p[i].x) / 3;
    s += `C${(p[i].x + h).toFixed(1)} ${(p[i].y + m[i] * h).toFixed(1)} ${(p[i + 1].x - h).toFixed(1)} ${(p[i + 1].y - m[i + 1] * h).toFixed(1)} ${p[i + 1].x.toFixed(1)} ${p[i + 1].y.toFixed(1)}`;
  }
  return s;
};
const day = (t) => dateText(new Date(t), 'en-US', { month: 'short', day: 'numeric' });

export function LineChart({ points, dots = null, goal = null, height = 208, format = (v) => String(Math.round(v)), unit = '', label = 'Chart' }) {
  const box = useRef(null);
  const [w, setW] = useState(340);
  const [at, setAt] = useState(null); // the point under your finger
  const gid = useId().replace(/:/g, '');
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => el.clientWidth && setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const c = useMemo(() => {
    const all = [...points, ...(dots || [])].map((p) => p.v).concat(goal ? [goal] : []);
    let lo = Math.min(...all);
    let hi = Math.max(...all);
    const pad = Math.max((hi - lo) * 0.14, hi * 0.012, 0.6);
    lo = lo >= 0 ? Math.max(0, lo - pad) : lo - pad; // (nothing on these goes under zero)
    hi += pad;
    const step = nice((hi - lo) / 3);
    const ticks = [];
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
    const t0 = Math.min(...points.map((p) => p.t), ...(dots || []).map((p) => p.t));
    const t1 = Math.max(...points.map((p) => p.t), ...(dots || []).map((p) => p.t));
    const X = (t) => PAD.l + ((w - PAD.l - PAD.r) * (t - t0)) / Math.max(1, t1 - t0);
    const Y = (v) => PAD.t + ((height - PAD.t - PAD.b) * (hi - v)) / Math.max(1e-6, hi - lo);
    const line = points.map((p) => ({ ...p, x: X(p.t), y: Y(p.v) }));
    return { ticks, line, dots: (dots || []).map((p) => ({ ...p, x: X(p.t), y: Y(p.v) })), goalY: goal ? Y(goal) : null, d: path(line), t0, t1, Y };
  }, [points, dots, goal, w, height]);

  // ---- run a finger along it
  const pick = (clientX) => {
    const r = box.current.getBoundingClientRect();
    const x = clientX - r.left;
    let best = 0;
    c.line.forEach((p, i) => {
      if (Math.abs(p.x - x) < Math.abs(c.line[best].x - x)) best = i;
    });
    setAt((cur) => {
      if (cur !== best) triggerHaptic(3);
      return best;
    });
  };
  const last = c.line[c.line.length - 1];
  const on = at !== null ? c.line[at] : null;
  const first = c.line[0];
  const area = c.d ? `${c.d}L${last.x.toFixed(1)} ${height - PAD.b}L${first.x.toFixed(1)} ${height - PAD.b}Z` : '';
  const tipW = 118;
  return (
    <div
      ref={box}
      data-no-swipe
      className="relative select-none vexel-chart"
      style={{ height, touchAction: 'pan-y' }}
      onPointerDown={(e) => pick(e.clientX)}
      onPointerMove={(e) => (e.pointerType !== 'mouse' || e.buttons || at !== null) && pick(e.clientX)}
      onPointerUp={(e) => e.pointerType !== 'mouse' && setAt(null)}
      onPointerCancel={() => setAt(null)}
      onPointerLeave={() => setAt(null)}
      role="img"
      aria-label={`${label}: ${format(first.v)} ${unit} on ${day(first.t)} to ${format(last.v)} ${unit} on ${day(last.t)}`}
    >
      <svg width={w} height={height} className="block overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`a${gid}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {c.ticks.map((v) => {
          const yy = c.Y(v);
          return (
            <g key={v}>
              <line x1={PAD.l} x2={w - PAD.r} y1={yy} y2={yy} className="vexel-chart-grid" />
              <text x={PAD.l - 8} y={yy + 4} textAnchor="end" className="vexel-chart-tick">
                {format(v)}
              </text>
            </g>
          );
        })}
        {c.goalY !== null && (
          <g>
            <line x1={PAD.l} x2={w - PAD.r} y1={c.goalY} y2={c.goalY} className="vexel-chart-goal" />
            <text x={PAD.l + 2} y={c.goalY - 6} className="vexel-chart-goal-text">
              goal {format(goal)}
            </text>
          </g>
        )}
        {area && <path d={area} fill={`url(#a${gid})`} className="vexel-chart-area" />}
        {c.dots.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="2.6" className="vexel-chart-dot" />
        ))}
        {c.d && <path d={c.d} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength="1" className="vexel-chart-line" />}
        {c.line.map((p, i) => (p.star ? <circle key={i} cx={p.x} cy={p.y} r="4.2" className="vexel-chart-star" /> : c.line.length <= 14 && !dots ? <circle key={i} cx={p.x} cy={p.y} r="3.2" fill="var(--accent)" /> : null))}
        {!on && <circle cx={last.x} cy={last.y} r="5.5" className="vexel-chart-now" />}
        <text x={PAD.l} y={height - 5} className="vexel-chart-tick">
          {day(c.t0)}
        </text>
        <text x={w - PAD.r} y={height - 5} textAnchor="end" className="vexel-chart-tick">
          {day(c.t1)}
        </text>
        {on && (
          <g>
            <line x1={on.x} x2={on.x} y1={PAD.t - 6} y2={height - PAD.b} className="vexel-chart-hair" />
            <circle cx={on.x} cy={on.y} r="7" className="vexel-chart-now" />
          </g>
        )}
      </svg>
      {on && (
        <div className="vexel-chart-tip" style={{ width: tipW, transform: `translate3d(${Math.max(0, Math.min(w - tipW, on.x - tipW / 2)).toFixed(1)}px,0,0)` }}>
          <b>
            {format(on.v)} {unit}
          </b>
          <span>{on.label || day(on.t)}</span>
          {on.label && <span>{day(on.t)}</span>}
        </div>
      )}
    </div>
  );
}
