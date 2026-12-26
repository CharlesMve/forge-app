// ============================================================================
// THE PAGES: every tab in its own pane, one showing at a time, each on its own
// stretch of the same wall. Swipe anywhere (that isn't already something you slide)
// and the page gives a little that way, then turns into the next; see pager.js.
// ============================================================================
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PaneContext, Frozen } from './pane.jsx';
import { useSteady } from './steady.js';
import { Wall } from './Wall.jsx';

// Things you already slide or drag sideways keep their own gesture
const OWN_GESTURE = '[data-no-swipe], input, textarea, select, .no-scrollbar, .club-stage, canvas, [role="slider"]';
const slidesItself = (el, stop, dx) => {
  if (el.closest?.(OWN_GESTURE)) return true;
  for (let n = el; n && n !== stop; n = n.parentElement) {
    if (n.scrollWidth > n.clientWidth + 4) {
      const o = getComputedStyle(n).overflowX;
      if ((o === 'auto' || o === 'scroll') && (dx < 0 ? n.scrollLeft < n.scrollWidth - n.clientWidth - 1 : n.scrollLeft > 1)) return true;
    }
  }
  return false;
};

// Whose turn it is to catch up: give(id) tells that one tab, and nobody else
export function makeTurns() {
  const who = {};
  return { give: (id) => who[id]?.(), on: (id, fn) => (who[id] = fn) };
}

// (a browser that can put a page away keeps you out of it by itself; `inert` would be passed down to everything on it)
const PUTS_AWAY = typeof CSS !== 'undefined' && Boolean(CSS.supports?.('content-visibility', 'hidden'));

function Pane({ index, id, active, covered, turns, pager, node, scrollers }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const things = useRef(null);
  const wall = useRef(null);
  const seen = useRef(0);
  const steady = useSteady(node);
  const [fresh, setFresh] = useState(0);
  useLayoutEffect(() => {
    turns.on(id, () => setFresh((n) => n + 1));
    return () => turns.on(id, null);
  }, [turns, id]);
  useLayoutEffect(() => {
    pager.setPane(index, { outer: outer.current, inner: inner.current, things: things.current, lamps: wall.current.lamps });
    return () => pager.setPane(index, null);
  }, [pager, index]);
  const ctx = useMemo(() => ({ active, scroller: () => inner.current, wall: () => wall.current?.wall || null, lamps: () => wall.current?.lamps || null }), [active]);
  useEffect(() => {
    scrollers.current[id] = inner.current;
  }, [id, scrollers]);
  // hidden pages aren't laid out or painted at all, but they keep their height so your place on them is kept
  useEffect(() => {
    const el = things.current;
    if (!el || typeof ResizeObserver !== 'function') return undefined;
    const ro = new ResizeObserver(() => {
      if (outer.current?.hasAttribute('data-off')) return;
      const h = el.offsetHeight;
      if (h > 0) el.style.containIntrinsicSize = `auto ${h}px`;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <section ref={outer} className="forge-pane" data-tab={id} data-off="" data-shut="" aria-hidden={!active} inert={active || PUTS_AWAY ? undefined : ''}>
      <div ref={inner} className="forge-pane-scroll">
        <div className="forge-pane-in">
          <Wall ref={wall} />
          <div ref={things} className="forge-pane-body">
            <PaneContext.Provider value={ctx}>
              <Frozen active={active && !covered} fresh={fresh} node={steady} seen={seen} />
            </PaneContext.Provider>
          </div>
        </div>
      </div>
    </section>
  );
}

// pages: [{ id, node }] (no node yet: not drawn yet). turns: see makeTurns.
// covered: something full-screen is over the tabs. canSwipe(): false while something else owns the screen
export function PagerView({ pages, active, covered = false, turns, pager, scrollers, canSwipe }) {
  const root = useRef(null);
  const canRef = useRef(canSwipe);
  canRef.current = canSwipe;

  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    let g = null;
    const start = (e) => {
      if (e.touches.length !== 1 || !canRef.current()) {
        g = null;
        return;
      }
      const t = e.touches[0];
      g = { x0: t.clientX, y0: t.clientY, dx: 0, target: e.target, on: false, seen: [] };
    };
    const move = (e) => {
      if (!g) return;
      if (e.touches.length > 1) {
        end();
        return;
      }
      const t = e.touches[0];
      const dx = t.clientX - g.x0;
      const dy = t.clientY - g.y0;
      if (!g.on) {
        if (Math.abs(dx) < 9 && Math.abs(dy) < 9) return;
        // up or down: it's a scroll, leave it alone for the rest of this touch
        if (Math.abs(dx) < Math.abs(dy) * 1.25 || slidesItself(g.target, el, dx) || !canRef.current()) {
          g = null;
          return;
        }
        if (!pager.holdPage()) {
          g = null;
          return;
        }
        g.on = true;
        g.x0 = t.clientX;
        el.classList.add('sliding');
      }
      if (e.cancelable) e.preventDefault();
      g.dx = t.clientX - g.x0;
      pager.pullTo(g.dx);
      g.seen.push({ x: t.clientX, t: performance.now() });
      if (g.seen.length > 5) g.seen.shift();
    };
    const end = () => {
      const was = g;
      g = null;
      if (!was?.on) return;
      el.classList.remove('sliding');
      const a = was.seen[0];
      const b = was.seen[was.seen.length - 1];
      const v = a && b.t - a.t > 8 && performance.now() - b.t < 80 ? ((b.x - a.x) / (b.t - a.t)) * 1000 : 0;
      pager.letGoPage(was.dx, v);
    };
    // a swipe never ends in a tap on whatever it started on
    const click = (e) => {
      if (pager.mode === 'page' || el.classList.contains('sliding')) {
        e.stopPropagation();
        e.preventDefault();
      }
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    el.addEventListener('click', click, true);
    // older iPhones without `overflow: clip`: put it straight back if anything scrolls the frame itself
    const straighten = () => {
      if (el.scrollLeft) el.scrollLeft = 0;
      if (el.scrollTop) el.scrollTop = 0;
    };
    el.addEventListener('scroll', straighten, { passive: true });
    return () => {
      el.removeEventListener('scroll', straighten);
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
      el.removeEventListener('click', click, true);
    };
  }, [pager]);

  return (
    <main ref={root} className="forge-pages">
      {pages.map((p, i) => (
        <Pane key={p.id} index={i} id={p.id} active={p.id === active} covered={covered} turns={turns} pager={pager} scrollers={scrollers} node={p.node} />
      ))}
    </main>
  );
}
