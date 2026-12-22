// ============================================================================
// SPLIT WHEEL: your rotation as a prize wheel. It spins in to "up next" when the
// tab opens (at most once every 2 hours) and spins to any day you tap or flick.
// Whatever it points at opens underneath (onPick).
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { triggerHaptic, playWheelClick, playWheelLand } from '../../lib/feedback.js';
import { wheelAutoSpinDue, markWheelAutoSpin } from '../../lib/storage.js';
import { usePane } from '../../app/pane.jsx';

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

export function SplitWheel({ routines, colors, identities, nextId, picked, onPick, soundEnabled, corner = null }) {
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
  rotRef.current = rot;

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const spinTo = (targetRot, ms, idx) => {
    clearTimers();
    const delta = Math.abs(targetRot - rotRef.current);
    const crossings = Math.floor(delta / Math.min(seg, 45));
    for (let j = 1; j <= crossings; j++) {
      const p = (j * Math.min(seg, 45)) / delta;
      const t = 1 - Math.pow(1 - p, 1 / 3);
      timers.current.push(
        setTimeout(() => {
          if (soundEnabled) playWheelClick(j % 2 === 0);
          triggerHaptic(4);
        }, t * ms)
      );
    }
    timers.current.push(
      setTimeout(() => {
        setSpinning(false);
        setSettleKey((k) => k + 1);
        if (soundEnabled) playWheelLand();
        triggerHaptic([10, 40, 14]);
      }, ms + 40)
    );
    setSpinning(true);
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

  // Split changed (reordered / added / removed): settle on the same day quietly
  const idsKey = routines.map((r) => r.id).join('|');
  const selIdRef = useRef(routines[selIdx]?.id);
  useEffect(() => {
    const keepIdx = routines.findIndex((r) => r.id === selIdRef.current);
    const idx = keepIdx === -1 ? nextIdx : keepIdx;
    const base = -idx * seg;
    const turns = Math.round((rotRef.current - base) / 360);
    setAnimMs(500);
    setRot(base + turns * 360);
    setSelIdx(idx);
  }, [idsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  selIdRef.current = routines[selIdx]?.id;
  // a workout moved "up next" along: follow it, unless you're looking at another day
  const nextRef = useRef(nextId);
  useEffect(() => {
    if (nextRef.current === nextId) return;
    const was = nextRef.current;
    nextRef.current = nextId;
    if (selIdRef.current === was) goTo(nextIdx);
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
  const labelSize = n <= 3 ? 13 : n <= 5 ? 11.5 : 10;

  const segments = useMemo(
    () =>
      routines.map((r, i) => {
        const mid = i * seg;
        const gap = n > 1 ? Math.min(1.4, seg * 0.04) : 0;
        return { r, i, mid, d: n === 1 ? ring() : arc(mid - seg / 2 + gap, mid + seg / 2 - gap) };
      }),
    [routines, seg, n]
  );

  return (
    <section className="relative forge-wheel-card" data-no-swipe>
      {corner}
      <div
        ref={wrapRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="relative mx-auto w-full max-w-[320px] aspect-square select-none forge-wheel-wrap"
      >
        <svg viewBox={`0 0 ${VB} ${VB}`} className="absolute inset-0 w-full h-full overflow-visible">
          <defs>
            <radialGradient id="forge-wheel-shine" cx="50%" cy="30%" r="70%">
              <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
              <stop offset="0.6" stopColor="#fff" stopOpacity="0.03" />
              <stop offset="1" stopColor="#000" stopOpacity="0.18" />
            </radialGradient>
          </defs>

          {/* marquee bulbs */}
          {Array.from({ length: BULBS }, (_, i) => {
            const [x, y] = pt((360 / BULBS) * i, R_OUT + 11);
            const moving = spinning || dragging;
            return <circle key={i} cx={x} cy={y} r="3.2" className={`forge-bulb ${moving ? 'forge-bulb-fast' : ''} ${i % 2 ? 'dim' : ''}`} style={moving ? { animationDelay: `${(i % 4) * 70}ms` } : undefined} />;
          })}

          <g
            data-wheel-rot
            style={{
              transform: `rotate(${rot}deg)`,
              transformOrigin: `${C}px ${C}px`,
              transition: animMs ? `transform ${animMs}ms cubic-bezier(0.17, 0.89, 0.24, 1.03)` : 'none',
            }}
          >
            {segments.map(({ r, i, mid, d }) => {
              const active = i === shownIdx && !spinning;
              const off = active && n > 1 ? 7 : 0;
              const a = (mid * Math.PI) / 180;
              return (
                <g
                  key={r.id}
                  style={{
                    transform: `translate(${Math.sin(a) * off}px, ${-Math.cos(a) * off}px)`,
                    transition: 'transform 420ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                    cursor: 'pointer',
                  }}
                >
                  <path d={d} fill={colors[r.id]} fillRule="evenodd" style={{ opacity: active || spinning ? 1 : 'var(--wheel-dim, 0.62)' }} className="forge-wheel-seg" />
                  <path d={d} fill="url(#forge-wheel-shine)" fillRule="evenodd" pointerEvents="none" />
                  <g
                    transform={`rotate(${mid} ${C} ${C})${
                      // keep labels the right way up wherever the slice ends up
                      (((mid + rot) % 360) + 360) % 360 > 90 && (((mid + rot) % 360) + 360) % 360 < 270 ? ` rotate(180 ${C} ${C - 113})` : ''
                    }`}
                    pointerEvents="none"
                  >
                    <text x={C} y={C - 125} textAnchor="middle" dominantBaseline="middle" fontSize={n <= 4 ? 22 : 17}>
                      {identities[r.id]?.emoji}
                    </text>
                    <text
                      x={C}
                      y={C - 101}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={labelSize}
                      fontWeight="800"
                      fill="#fff"
                      className="forge-wheel-label"
                    >
                      {shortName(r.name, n)}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>

          {/* pointer */}
          <g key={settleKey} className="forge-wheel-pointer" style={{ transformOrigin: `${C}px 6px` }}>
            <path d={`M${C - 13} -4 L${C + 13} -4 L${C} 24 Z`} fill="#fff" stroke="rgba(0,0,0,0.25)" strokeWidth="1" />
            <circle cx={C} cy="-4" r="5" fill="var(--accent)" />
          </g>
        </svg>

        {/* hub */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div key={`${sel.id}-${spinning}`} className={`wheel-hub ${spinning ? 'opacity-70' : 'forge-pop-in'}`} style={{ '--day': colors[sel.id] }}>
            <span className={`text-[40px] leading-none ${spinning ? 'forge-spin-emoji' : ''}`}>{spinning ? '🎡' : identities[sel.id]?.emoji}</span>
            {!spinning && (
              <>
                <span className="text-[16.5px] font-extrabold leading-[1.15] line-clamp-2 mt-1.5 text-balance">{sel.name.split(/\s[—–-]\s/)[0]}</span>
                <span className={`text-[13px] font-bold mt-0.5 ${isNext ? 'accent-text' : 'text-zinc-400'}`}>{isNext ? 'Up next' : `Day ${shownIdx + 1}`}</span>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
