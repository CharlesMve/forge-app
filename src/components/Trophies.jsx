// ============================================================================
// THE TROPHIES. A lift you've done is a sheet of the metal you've earned with you
// doing it raised out of the middle (lib/relief.js), dark mahogany boards bolted
// round it, a block of the same to stand on, and a small bar of the metal on the
// block with its name and your best. They stand on a plank
// held up by a loaded bar: the better the metal, the more plates on it, and the
// tube over it is lit in its color.
//   <Shelf tier="Gold" items={[...]}>        one shelf (or as many as it takes)
//   <Shelf bare ...>                         just what stands on it (the Lift Collection's bookcase has its own boards)
//   <Trophy ex tier big unit name u live />  just the one. `u` is its size
// Progress has the three you do most, and the Lift Collection is a bookcase full of them.
// (Lifts you haven't done, and stretches, are books: see Books.jsx)
// ============================================================================
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { REP, castRep, castTrophy } from '../lib/trophies.js';
import { place, raise, strike } from '../lib/relief.js';
import { triggerHaptic } from '../lib/feedback.js';
import '../styles/trophies.css';

// your own avatar, as it lifts (given by HowToProvider)
export const LookContext = createContext(null);

const calm = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// how wide a trophy is in points when u is 1, and the sheet of metal in it
const WIDE = 114;
const SHEET = [92, 116];
const dots = (u) => Math.min(3, window.devicePixelRatio || 1) * u;
const paint = (canvas, img) => {
  canvas.width = img.width;
  canvas.height = img.height;
  canvas.getContext('2d').putImageData(img, 0, 0);
};

// Casting one takes a moment, so they take turns, one to a frame, and a page full of them still scrolls
const line = [];
let going = 0;
const turn = () => {
  going = 0;
  line.shift()?.();
  if (line.length) going = requestAnimationFrame(turn);
};
const inTurn = (fn) => {
  line.push(fn);
  if (!going) going = requestAnimationFrame(turn);
  return () => {
    const i = line.indexOf(fn);
    if (i >= 0) line.splice(i, 1);
  };
};

// The last few that were struck, so the same trophy somewhere else is there the moment it's asked for
const struck = new Map(); // key -> { look, img }
const KEEP = 24;
const keyOf = (ex, tier, u) => `${ex.id}|${tier}|${dots(u)}`;
const keep = (key, look, img) => {
  struck.delete(key);
  struck.set(key, { look, img });
  if (struck.size > KEEP) struck.delete(struck.keys().next().value);
};
const kept = (key, look) => (struck.get(key)?.look === look ? struck.get(key).img : null);
const strikeIn = (one, ex, tier, u, look) => {
  const img = strike(one, tier, ...SHEET, dots(u), place(one, [one], ...SHEET));
  keep(keyOf(ex, tier, u), look, img);
  return img;
};
// strike these ahead of time: [{ ex, tier }]. Returns how to stop
export function strikeAhead(items, u, look) {
  let on = true;
  (async () => {
    for (const { ex, tier } of items) {
      if (!on || kept(keyOf(ex, tier, u), look)) continue;
      const one = await castTrophy(ex, look).catch(() => null);
      if (!on || !one?.w) continue;
      await new Promise((go) => inTurn(() => { if (on) raise(one); go(); }));
      await new Promise((go) => inTurn(() => { if (on) strikeIn(one, ex, tier, u, look); go(); }));
    }
  })();
  return () => {
    on = false;
  };
}

// Drawn once it's near the screen, not before
function useNear(ref) {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return undefined;
    if (typeof IntersectionObserver !== 'function') {
      setNear(true);
      return undefined;
    }
    const io = new IntersectionObserver((all) => all.some((e) => e.isIntersecting) && setNear(true), { rootMargin: '320px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, near]);
  return near;
}

function Front({ ex, tier, u }) {
  const look = useContext(LookContext);
  const ref = useRef(null);
  const near = useNear(ref);
  const [one, setOne] = useState(null);
  const [done, setDone] = useState(false);
  const has = useRef(''); // which one's on it
  useLayoutEffect(() => {
    const key = keyOf(ex, tier, u);
    const img = kept(key, look);
    if (!img || has.current === key) return;
    paint(ref.current, img);
    has.current = key;
    setDone(true);
  }, [ex, tier, u, look]);
  useEffect(() => {
    if (!near || !look || has.current === keyOf(ex, tier, u)) return undefined;
    let on = true;
    castTrophy(ex, look).then((c) => on && c.w && setOne({ c, ex, look }), () => {});
    return () => {
      on = false;
    };
  }, [near, ex, tier, u, look]);
  useEffect(() => {
    if (!one) return undefined;
    let drop = inTurn(() => {
      raise(one.c);
      drop = inTurn(() => {
        if (!ref.current) return;
        paint(ref.current, strikeIn(one.c, one.ex, tier, u, one.look));
        has.current = keyOf(one.ex, tier, u);
        setDone(true);
      });
    });
    return () => drop();
  }, [one, tier, u]);
  return <canvas ref={ref} className={`tro-metal ${done ? 'in' : ''}`} width="1" height="1" aria-hidden="true" />;
}

// The same thing, able to move: `again` goes up by one and it does a rep
function LivingFront({ ex, tier, u, again }) {
  const look = useContext(LookContext);
  const ref = useRef(null);
  const [cast, setCast] = useState(null);
  const run = useRef(0);
  const at = useRef(REP - 1);
  const film = useRef([]); // each moment of it, struck once
  useEffect(() => {
    if (!look) return undefined;
    let on = true;
    castRep(ex, look).then((all) => on && all.every((f) => f.w) && setCast(all), () => {});
    return () => {
      on = false;
    };
  }, [ex, look]);
  const go = (reps = 1) => {
    cancelAnimationFrame(run.current);
    if (film.current.length < REP) return;
    const t0 = performance.now();
    const LONG = 1900;
    const step = (now) => {
      const t = Math.min(reps, (now - t0) / LONG);
      // from where it stands, back to the start, and up again
      const k = Math.round((0.5 + 0.5 * Math.cos((t % 1) * 2 * Math.PI)) * (REP - 1));
      const next = t >= reps ? REP - 1 : k;
      if (next !== at.current) {
        at.current = next;
        ref.current?.getContext('2d').putImageData(film.current[next], 0, 0);
      }
      if (t < reps) run.current = requestAnimationFrame(step);
    };
    run.current = requestAnimationFrame(step);
  };
  useLayoutEffect(() => {
    if (!cast) paint(ref.current, strike(null, tier, ...SHEET, dots(u)));
  }, [cast, tier, u]);
  useEffect(() => {
    if (!cast) return undefined;
    const spot = place(cast[REP - 1], cast, ...SHEET);
    const got = [];
    film.current = [];
    at.current = REP - 1;
    let t = 0;
    // how it stands first, then the rest of it one at a time, and when it's all there it does two
    const next = () => {
      const i = REP - 1 - got.length;
      const img = strike(cast[i], tier, ...SHEET, dots(u), spot);
      if (!got.length) paint(ref.current, img);
      got.push(img);
      if (got.length < REP) t = setTimeout(next, 0);
      else {
        film.current = got.reverse();
        if (!calm()) t = setTimeout(() => go(2), 260);
      }
    };
    next();
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(run.current);
    };
  }, [cast, tier, u]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (again) go(1);
  }, [again]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className={`tro-metal ${cast ? 'in' : ''}`} width="1" height="1" aria-hidden="true" />;
}

export function Trophy({ ex, tier, big, unit = '', name, u = 1, live = false }) {
  const [again, setAgain] = useState(0);
  const body = (
    <>
      {live ? <LivingFront ex={ex} tier={tier} u={u} again={again} /> : <Front ex={ex} tier={tier} u={u} />}
      <i className="tro-wood" />
      <span className="tro-bar">
        <em>{name}</em>
        {big && (
          <b>
            {big}
            {unit && <small>{unit}</small>}
          </b>
        )}
      </span>
    </>
  );
  const look = { className: `tro-one m-${tier} ${live ? 'live' : ''}`, style: { '--u': u } };
  return live ? (
    <button type="button" {...look} onClick={() => { triggerHaptic(8); setAgain((n) => n + 1); }} aria-label="Watch it do a rep">
      {body}
    </button>
  ) : (
    <span {...look}>{body}</span>
  );
}

const PLATES = { Bronze: 1, Silver: 2, Gold: 3, Platinum: 4, Diamond: 5 };
// The plank, and the bar in its hooks under it
export function Plank({ tier }) {
  const n = PLATES[tier] || 0;
  const side = (cls) => (
    <i className={`tro-stack ${cls}`}>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className={`p${Math.min(2, Math.floor((n - 1 - i) / 2))}`} />
      ))}
      <i className="tp-clip" />
    </i>
  );
  return (
    <span className="tro-plank" aria-hidden="true">
      <i className="tp-bar" />
      {side('l')}
      {side('r')}
      <i className="tp-hook a" />
      <i className="tp-hook b" />
      <i className="tp-wood" />
    </span>
  );
}

// `items`: [{ id, ex, tier, big, unit, name }], three to a shelf
export const PER_SHELF = 3;
export function Shelf({ items, tier, onOpen, bare = false, className = '' }) {
  const ref = useRef(null);
  const [u, setU] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fit = () => el.offsetWidth && setU(Math.min(1.14, Math.round(((el.offsetWidth / PER_SHELF - 4) / WIDE) * 100) / 100));
    fit();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);
  const rows = [];
  for (let i = 0; i < items.length; i += PER_SHELF) rows.push(items.slice(i, i + PER_SHELF));
  return (
    <div ref={ref} className={`tro-shelves ${className}`}>
      {rows.map((row, r) => (
        <div key={row[0].id} className={`tro-row m-${tier}`}>
          {r === 0 && <i className="tro-tube" aria-hidden="true" />}
          <div className="tro-stand">
            {row.map((t) => (
              <button
                key={t.id}
                type="button"
                className="tro vexel-tap"
                onClick={() => {
                  triggerHaptic(8);
                  onOpen(t);
                }}
                aria-label={`${t.ex.name}, ${t.tier}${t.big ? `, ${t.big} ${t.unit}` : ''}`}
              >
                <Trophy {...t} u={u} />
              </button>
            ))}
          </div>
          {!bare && <Plank tier={tier} />}
        </div>
      ))}
    </div>
  );
}
