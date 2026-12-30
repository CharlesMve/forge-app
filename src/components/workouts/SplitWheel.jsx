// ============================================================================
// SPLIT WHEEL: your rotation as an old prize wheel, bolted to the wall. It spins in
// to "up next" when the tab opens (at most once every 2 hours) and spins to any day
// you tap or flick. The bulbs only run while it turns, and they light the bricks;
// the flapper ticks on every slice. Whatever it points at opens underneath (onPick).
// Put another plan up and it takes a proper spin: the flapper wipes the old slices off
// and leaves the new ones behind it, then it lands on that plan's next day (onTurn).
// ============================================================================
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { triggerHaptic, playWheelClick, playWheelLand } from '../../lib/feedback.js';
import { wheelAutoSpinDue, markWheelAutoSpin } from '../../lib/storage.js';
import { usePane } from '../../app/pane.jsx';
import { Lamp } from '../../app/Wall.jsx';
import { pixelIcon } from '../../lib/pixelIcons.js';
import { DayIcon, PixelPaths } from '../DayIcon.jsx';

const VB = 340;
const C = VB / 2;
const R_OUT = 148;
const R_IN = 88;
const BULBS = 28;

const pt = (deg, rad) => {
  const a = (deg * Math.PI) / 180;
  return [C + rad * Math.sin(a), C - rad * Math.cos(a)];
};
const arc = (a0, a1) => {
  const large = a1 - a0 > 180 ? 1 : 0;
  const [x0, y0] = pt(a0, R_OUT);
  const [x1, y1] = pt(a1, R_OUT);
  const [x2, y2] = pt(a1, R_IN);
  const [x3, y3] = pt(a0, R_IN);
  return `M${x0} ${y0} A${R_OUT} ${R_OUT} 0 ${large} 1 ${x1} ${y1} L${x2} ${y2} A${R_IN} ${R_IN} 0 ${large} 0 ${x3} ${y3} Z`;
};
const ring = () =>
  `M${C} ${C - R_OUT} A${R_OUT} ${R_OUT} 0 1 1 ${C} ${C + R_OUT} A${R_OUT} ${R_OUT} 0 1 1 ${C} ${C - R_OUT} Z ` +
  `M${C} ${C - R_IN} A${R_IN} ${R_IN} 0 1 0 ${C} ${C + R_IN} A${R_IN} ${R_IN} 0 1 0 ${C} ${C - R_IN} Z`;

const shortName = (name, n) => {
  const max = n <= 2 ? 16 : n <= 4 ? 11 : n <= 6 ? 9 : 7;
  const clean = String(name || '').split(/\s[—–-]\s/)[0];
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
};

// the slice of the wheel from a0 round to a1, as big as it goes
const wedge = (a0, a1) => {
  if (a1 - a0 >= 359.9) return `M0 0H${VB}V${VB}H0Z`;
  const [x0, y0] = pt(a0, 200);
  const [x1, y1] = pt(a1, 200);
  return `M${C} ${C}L${x0} ${y0}A200 200 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}Z`;
};
const REPAINT_MS = 2200;

// one plan's slices. `shown`: the one that's sticking out
function Slices({ routines, colors, identities, rot, shown, moving }) {
  const n = routines.length;
  const seg = 360 / n;
  const segments = useMemo(
    () =>
      routines.map((r, i) => {
        const mid = i * seg;
        const gap = n > 1 ? Math.min(1.4, seg * 0.04) : 0;
        return { r, i, mid, d: n === 1 ? ring() : arc(mid - seg / 2 + gap, mid + seg / 2 - gap) };
      }),
    [routines, seg, n]
  );
  const labelSize = n <= 3 ? 14 : n <= 5 ? 12.5 : 10.5;
  return (
    <>
      {segments.map(({ r, i, mid, d }) => {
        const active = i === shown;
        const off = active && n > 1 ? 5 : 0;
        const a = (mid * Math.PI) / 180;
        const art = pixelIcon(identities[r.id]?.emoji);
        const px = n <= 4 ? 24 : n <= 6 ? 21 : 18;
        // keep labels the right way up wherever the slice ends up
        const under = (((mid + rot) % 360) + 360) % 360;
        return (
          <g
            key={r.id}
            style={{
              transform: `translate(${Math.sin(a) * off}px, ${-Math.cos(a) * off}px)`,
              transition: 'transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)',
              cursor: 'pointer',
            }}
          >
            <path d={d} fillRule="evenodd" style={{ '--day': colors[r.id] }} className={`wheel-seg ${active || moving ? 'on' : ''}`} />
            <g transform={`rotate(${mid} ${C} ${C})${under > 90 && under < 270 ? ` rotate(180 ${C} ${C - 113})` : ''}`} pointerEvents="none" className={`wheel-paint ${active || moving ? 'on' : ''}`}>
              {art ? (
                <g transform={`translate(${C - px / 2} ${C - 124 - px / 2}) scale(${px / 16})`} shapeRendering="crispEdges">
                  <PixelPaths art={art} />
                </g>
              ) : (
                <text x={C} y={C - 123} textAnchor="middle" dominantBaseline="middle" fontSize={px * 0.85}>
                  {identities[r.id]?.emoji}
                </text>
              )}
              <text x={C} y={C - 100} textAnchor="middle" dominantBaseline="middle" fontSize={labelSize} fontWeight="800" className="wheel-label">
                {shortName(r.name, n)}
              </text>
            </g>
          </g>
        );
      })}
    </>
  );
}

export function SplitWheel({ routines, colors, identities, planId = null, nextId, picked, onPick, onTurn = null, soundEnabled, corner = null }) {
  const pane = usePane();
  const n = routines.length;
  const seg = 360 / n;
  const nextIdx = Math.max(0, routines.findIndex((r) => r.id === nextId));
  const startIdx = picked && picked !== nextId ? Math.max(0, routines.findIndex((r) => r.id === picked)) : nextIdx;
  const [selIdx, setSelIdx] = useState(startIdx);
  // Only the first visit in a 2-hour window gets the spin-in; otherwise the
  // wheel is already sitting on "up next" when the tab opens.
  const [autoSpin] = useState(() => startIdx === nextIdx && wheelAutoSpinDue());
  const [rot, setRot] = useState(() => -startIdx * seg - (autoSpin ? 720 : 0));
  const [animMs, setAnimMs] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [settleKey, setSettleKey] = useState(0);
  const rotRef = useRef(rot);
  const timers = useRef([]);
  const [cheer, setCheer] = useState(false); // it landed: the bulbs blink twice and go out
  const flapper = useRef(null);
  const tick = (dir = 1) => flapper.current?.animate?.([{ transform: `rotate(${-20 * dir}deg)` }, { transform: 'rotate(0deg)' }], { duration: 130, easing: 'ease-out' });
  rotRef.current = rot;

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const spinTo = (targetRot, ms, idx) => {
    clearTimers();
    const fromRot = rotRef.current;
    const delta = Math.abs(targetRot - fromRot);
    const crossings = Math.floor(delta / Math.min(seg, 45));
    for (let j = 1; j <= crossings; j++) {
      const p = (j * Math.min(seg, 45)) / delta;
      const t = 1 - Math.pow(1 - p, 1 / 3);
      timers.current.push(
        setTimeout(() => {
          if (soundEnabled) playWheelClick(j % 2 === 0);
          triggerHaptic(4);
          tick(targetRot >= fromRot ? 1 : -1);
        }, t * ms)
      );
    }
    timers.current.push(
      setTimeout(() => {
        setSpinning(false);
        setCheer(true);
        timers.current.push(setTimeout(() => setCheer(false), 900));
        setSettleKey((k) => k + 1);
        if (soundEnabled) playWheelLand();
        triggerHaptic([10, 40, 14]);
      }, ms + 40)
    );
    setSpinning(true);
    setCheer(false);
    setAnimMs(ms);
    setRot(targetRot);
    setSelIdx(idx);
  };

  // Spin in to "up next" the first time you see the wheel (if it's been 2+ hours)
  const spunIn = useRef(false);
  useEffect(() => {
    if (!autoSpin || !pane.active || spunIn.current) return undefined;
    spunIn.current = true;
    markWheelAutoSpin();
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => spinTo(-nextIdx * seg, 1800, nextIdx));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [pane.active]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => clearTimers, []);

  // Split changed (reordered / added / removed): settle on the same day quietly.
  // Another plan altogether: repaint it (below)
  const idsKey = routines.map((r) => r.id).join('|');
  const selIdRef = useRef(routines[selIdx]?.id);
  const was = useRef({ planId, routines, colors, identities });
  const [swap, setSwap] = useState(null); // { old, from, done }: a new plan going up
  const turnRef = useRef(onTurn);
  turnRef.current = onTurn;
  const raf = useRef(0);
  useEffect(() => {
    turnRef.current?.(false);
    return () => cancelAnimationFrame(raf.current);
  }, []);
  useLayoutEffect(() => {
    const old = was.current;
    was.current = { planId, routines, colors, identities };
    if (old.planId !== planId && old.routines.length) repaint(old);
  }, [planId, routines, colors, identities]); // eslint-disable-line react-hooks/exhaustive-deps
  function repaint(old) {
    clearTimers();
    cancelAnimationFrame(raf.current);
    drag.current = null;
    setDragging(false);
    setAnimMs(0);
    setCheer(false);
    const from = rotRef.current;
    const base = -nextIdx * seg;
    // at least two turns, and it lands right on the next day
    const to = base + Math.ceil((from + 720 - base) / 360) * 360;
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !pane.active;
    const land = () => {
      setSwap(null);
      setSpinning(false);
      setRot(to);
      setSettleKey((k) => k + 1);
      turnRef.current?.(false);
      if (calm) return;
      setCheer(true);
      timers.current.push(setTimeout(() => setCheer(false), 900));
      if (soundEnabled) playWheelLand();
      triggerHaptic([10, 40, 14]);
    };
    setSelIdx(nextIdx);
    if (calm) {
      land();
      return;
    }
    setSpinning(true);
    turnRef.current?.(true);
    setSwap({ old, from: -from, done: 0 });
    // a short wind-up, then a long run down (the speed matches where the two meet)
    const W = 0.18;
    const P = 2.4;
    const top = P / (W * P + 2 * (1 - W)); // how far the wind-up gets it
    const ease = (t) => (t < W ? W * top * (t / W) ** 2 : 1 - (1 - W * top) * ((1 - t) / (1 - W)) ** P);
    let t0 = 0;
    let clicks = 0;
    const step = (now) => {
      t0 = t0 || now;
      const t = Math.min(1, (now - t0) / REPAINT_MS);
      const at = from + (to - from) * ease(t);
      rotRef.current = at;
      setRot(at);
      setSwap((s) => s && { ...s, done: Math.min(360, at - from) });
      const k = Math.floor((at - from) / 45);
      if (k > clicks) {
        clicks = k;
        if (soundEnabled) playWheelClick(k % 2 === 0);
        triggerHaptic(4);
        tick(1);
      }
      if (t < 1) raf.current = requestAnimationFrame(step);
      else land();
    };
    raf.current = requestAnimationFrame(step);
  }
  const quiet = useRef(planId);
  useEffect(() => {
    if (quiet.current !== planId) {
      quiet.current = planId; // (the repaint sees to where it stops)
      return;
    }
    const keepIdx = routines.findIndex((r) => r.id === selIdRef.current);
    const idx = keepIdx === -1 ? nextIdx : keepIdx;
    const base = -idx * seg;
    const turns = Math.round((rotRef.current - base) / 360);
    setAnimMs(500);
    setRot(base + turns * 360);
    setSelIdx(idx);
  }, [idsKey, planId]); // eslint-disable-line react-hooks/exhaustive-deps
  selIdRef.current = routines[selIdx]?.id;
  // a workout moved "up next" along: follow it, unless you're looking at another day
  const nextRef = useRef(nextId);
  useEffect(() => {
    if (nextRef.current === nextId) return;
    const old = nextRef.current;
    nextRef.current = nextId;
    if (selIdRef.current === old && !swap) goTo(nextIdx);
  }, [nextId]); // eslint-disable-line react-hooks/exhaustive-deps

  const goTo = (idx) => {
    if (idx === selIdx && !spinning) return;
    const base = -idx * seg;
    let target = base + Math.round((rotRef.current - base) / 360) * 360;
    if (Math.abs(target - rotRef.current) < 1) target = rotRef.current;
    spinTo(target, 650 + Math.min(600, Math.abs(target - rotRef.current) * 3), idx);
  };

  // ---------- finger spinning ----------
  const wrapRef = useRef(null);
  const drag = useRef(null);
  const geom = (clientX, clientY) => {
    const rect = wrapRef.current.getBoundingClientRect();
    const scale = rect.width / VB;
    const dx = (clientX - rect.left) / scale - C;
    const dy = (clientY - rect.top) / scale - C;
    return { r: Math.hypot(dx, dy), a: (Math.atan2(dx, -dy) * 180) / Math.PI };
  };
  const inRing = (r) => r >= R_IN - 6 && r <= R_OUT + 18;

  useEffect(() => {
    // iOS Safari: a finger on the ring spins the wheel instead of scrolling the page
    const el = wrapRef.current;
    if (!el) return undefined;
    const ts = (e) => {
      const t = e.touches[0];
      if (t && inRing(geom(t.clientX, t.clientY).r) && e.cancelable) e.preventDefault();
    };
    const tm = (e) => {
      if (drag.current && e.cancelable) e.preventDefault();
    };
    el.addEventListener('touchstart', ts, { passive: false });
    el.addEventListener('touchmove', tm, { passive: false });
    return () => {
      el.removeEventListener('touchstart', ts);
      el.removeEventListener('touchmove', tm);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onPointerDown = (e) => {
    if (swap) return;
    const g = geom(e.clientX, e.clientY);
    if (!inRing(g.r)) return;
    clearTimers();
    wrapRef.current.setPointerCapture?.(e.pointerId);
    drag.current = { a: g.a, t: performance.now(), t0: performance.now(), v: 0, moved: 0, rot0: rotRef.current, seg: Math.round(rotRef.current / seg) };
    setAnimMs(0);
    setDragging(true);
    // freeze wherever an in-flight spin currently is
    const g2 = wrapRef.current.querySelector('[data-wheel-rot]');
    if (g2) {
      const m = getComputedStyle(g2).transform;
      if (m && m !== 'none') {
        const [a, b] = m.slice(m.indexOf('(') + 1, -1).split(',').map(Number);
        let cur = (Math.atan2(b, a) * 180) / Math.PI;
        const base = rotRef.current;
        cur += Math.round((base - cur) / 360) * 360;
        setRot(cur);
        rotRef.current = cur;
        drag.current.rot0 = cur;
      }
    }
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const g = geom(e.clientX, e.clientY);
    let delta = g.a - d.a;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    const now = performance.now();
    const dt = Math.max(1, now - d.t);
    d.v = d.v * 0.6 + (delta / dt) * 0.4;
    d.a = g.a;
    d.t = now;
    d.moved += Math.abs(delta);
    const next = rotRef.current + delta;
    rotRef.current = next;
    setRot(next);
    const segNow = Math.round(next / seg);
    if (segNow !== d.seg) {
      d.seg = segNow;
      if (soundEnabled) playWheelClick(false);
      triggerHaptic(4);
      tick(delta >= 0 ? 1 : -1);
    }
  };
  const onPointerUp = (e) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    setDragging(false);
    const quick = performance.now() - d.t0 < 350;
    if (d.moved < 6 && quick) {
      // a tap on a slice
      const g = geom(e.clientX, e.clientY);
      const local = (((g.a - rotRef.current) % 360) + 360) % 360;
      const idx = Math.round(local / seg) % n;
      triggerHaptic(8);
      goTo(idx);
      return;
    }
    const v = Math.abs(d.v) < 0.05 ? 0 : d.v;
    const projected = rotRef.current + Math.max(-1800, Math.min(1800, v * 900));
    const target = Math.round(projected / seg) * seg;
    const idx = (((Math.round(-target / seg) % n) + n) % n);
    const dist = Math.abs(target - rotRef.current);
    spinTo(target, Math.max(380, Math.min(2800, 380 + dist * 2.4)), idx);
  };

  const liveIdx = (((Math.round(-rot / seg) % n) + n) % n);
  const shownIdx = dragging ? liveIdx : selIdx;
  const sel = routines[shownIdx] || routines[0];
  const isNext = sel.id === nextId;
  // tell the card underneath, as slices go by under your finger and when a spin lands
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  useEffect(() => {
    if (!spinning) pickRef.current(sel.id);
  }, [sel.id, spinning]);
  const moving = spinning || dragging;
  const turn = (transformOrigin) => ({
    transform: `rotate(${rot}deg)`,
    transformOrigin,
    transition: animMs ? `transform ${animMs}ms cubic-bezier(0.17, 0.89, 0.24, 1.03)` : 'none',
  });

  return (
    <section className="relative wheel-card" data-no-swipe>
      {corner}
      <div
        ref={wrapRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="relative mx-auto w-full max-w-[320px] aspect-square select-none vexel-wheel-wrap"
      >
        <Lamp color="#FFB347" w={620} h={620} power={moving ? 0.85 : cheer ? 0.6 : 0} className="ease" />
        <span className="wheel-grease" aria-hidden="true" />
        {[45, 135, 225, 315].map((a) => (
          <span key={a} className="wheel-foot" style={{ '--a': `${a}deg` }} aria-hidden="true">
            <i className="bolt" style={{ '--r': `${a * 1.7}deg` }} />
          </span>
        ))}
        <span className="wheel-shadow" aria-hidden="true" />
        <svg viewBox={`0 0 ${VB} ${VB}`} className="absolute inset-0 w-full h-full overflow-visible">
          {/* the rim the bulbs are screwed into */}
          <circle cx={C} cy={C} r={R_OUT + 11.5} className="wheel-rim" />
          <circle cx={C} cy={C} r={R_OUT + 20} className="wheel-rim-edge" />
          <circle cx={C} cy={C} r={(R_OUT + R_IN) / 2} className="wheel-back" style={{ strokeWidth: R_OUT - R_IN + 8 }} />
          {Array.from({ length: BULBS }, (_, i) => {
            const [x, y] = pt((360 / BULBS) * i, R_OUT + 12);
            return <circle key={i} cx={x} cy={y} r="3.6" className={`wheel-bulb ${moving ? 'run' : cheer ? 'cheer' : ''}`} style={moving ? { animationDelay: `${(i % 4) * 75}ms` } : undefined} />;
          })}

          <g data-wheel-rot style={turn(`${C}px ${C}px`)}>
            {swap ? (
              <>
                <defs>
                  <clipPath id="wheel-old">
                    <path d={wedge(swap.from - 360, swap.from - swap.done)} />
                  </clipPath>
                  <clipPath id="wheel-new">
                    <path d={wedge(swap.from - swap.done, swap.from)} />
                  </clipPath>
                </defs>
                {swap.done < 360 && (
                  <g clipPath="url(#wheel-old)">
                    <Slices {...swap.old} rot={rot} shown={-1} moving />
                  </g>
                )}
                {swap.done > 0 && (
                  <g clipPath="url(#wheel-new)">
                    <Slices routines={routines} colors={colors} identities={identities} rot={rot} shown={-1} moving />
                  </g>
                )}
              </>
            ) : (
              <Slices routines={routines} colors={colors} identities={identities} rot={rot} shown={spinning ? -1 : shownIdx} moving={moving} />
            )}
          </g>
        </svg>
        {/* years of hands on it */}
        <span className="wheel-wear" style={turn('50% 50%')} aria-hidden="true" />
        <svg viewBox={`0 0 ${VB} ${VB}`} className="absolute inset-0 w-full h-full overflow-visible pointer-events-none">
          <g key={settleKey} className="vexel-wheel-pointer" style={{ transformOrigin: `${C}px 2px` }}>
            <g ref={flapper} style={{ transformOrigin: `${C}px 2px` }}>
              <path d={`M${C - 12} -7 Q${C} -13 ${C + 12} -7 L${C + 2.5} 24 Q${C} 28 ${C - 2.5} 24 Z`} className="wheel-flapper" />
              <circle cx={C} cy="0" r="4.4" className="wheel-pin" />
            </g>
          </g>
        </svg>

        {/* hub */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="wheel-hub">
            {spinning ? (
              <svg viewBox="0 0 48 48" className="wheel-nut" style={turn('50% 50%')} aria-hidden="true">
                <path d="M14 4h20l12 20-12 20H14L2 24z" />
                <circle cx="24" cy="24" r="9" />
              </svg>
            ) : (
              <div key={sel.id} className="flex flex-col items-center vexel-pop-in">
                <DayIcon emoji={identities[sel.id]?.emoji} size={48} />
                <span className="text-[16.5px] font-extrabold leading-[1.15] line-clamp-2 mt-1.5 text-balance">{sel.name.split(/\s[—–-]\s/)[0]}</span>
                <span className={`text-[13px] font-bold mt-0.5 ${isNext ? 'accent-text' : 'text-zinc-400'}`}>{isNext ? 'Up next' : `Day ${shownIdx + 1}`}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
