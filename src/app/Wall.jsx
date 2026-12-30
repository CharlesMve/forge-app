// ============================================================================
// THE WALL. The app isn't a stack of cards on a backdrop: every page is one wall,
// the same brick as the Club's gym, and it scrolls with what's on it.
//
// Anything on a page can reach the wall behind it:
//   <Lamp color="#f0f" />   lights the bricks around wherever you put it. The light
//                           falls on the real relief (joints stay dark, edges catch it)
//   <OnWall>text</OnWall>   writes on it: the paint misses in the joints and chips that
//                           are really behind it
//   usePane().wall()        the wall itself, for the page you're in
//   usePane().lamps()       the layer lights live in; it's laid out in the same
//                           coordinates as the page, so an offset on the page is an
//                           offset on the wall
// Pages take turns in front of you but the bricks never jump: pager.js lines each
// page's wall up with the last one (--wy).
// ============================================================================
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePane } from './pane.jsx';
import { WALL_W } from './wallSize.js';

export const Wall = forwardRef(function Wall(_, ref) {
  const wall = useRef(null);
  const lamps = useRef(null);
  useImperativeHandle(ref, () => ({ wall: wall.current, lamps: lamps.current }), []);
  return (
    <div ref={wall} className="wall" aria-hidden="true">
      <div ref={lamps} className="wall-lamps" />
    </div>
  );
});

// where an element sits on its page, whatever is sliding about on top of it
const spotOf = (el, root) => {
  let x = 0;
  let y = 0;
  let n = el;
  while (n && n !== root) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent;
  }
  return n === root ? { x, y } : null;
};

// Everything on a page that has to know where it sits is measured in one go: read them all,
// then write what changed. (One at a time, each write made the browser lay the page out again.)
const boards = new WeakMap();
function pinTo(root, item) {
  let b = boards.get(root);
  if (!b) {
    const items = new Set();
    let queued = false;
    let late = 0;
    const run = () => {
      queued = false;
      if (!root.isConnected || root.closest('[data-off]')) return;
      const all = [...items];
      const width = root.offsetWidth;
      const spots = all.map((it) => it.el() && spotOf(it.el(), root));
      all.forEach((it, i) => spots[i] && it.put(spots[i], width));
    };
    const ask = () => {
      if (!queued) {
        queued = true;
        queueMicrotask(run);
      }
      clearTimeout(late);
      late = setTimeout(run, 400);
    };
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(run) : null;
    ro?.observe(root);
    b = {
      items,
      ask,
      stop: () => {
        clearTimeout(late);
        ro?.disconnect();
        boards.delete(root);
      },
    };
    boards.set(root, b);
  }
  b.items.add(item);
  b.ask();
  return () => {
    b.items.delete(item);
    if (!b.items.size) b.stop();
  };
}

// power 0..1. The size is how far the light carries. `lampRef` gets the light itself, to flicker it.
export function Lamp({ color, power = 1, w = 440, h = 380, lampRef = null, className = '' }) {
  const at = useRef(null);
  const pane = usePane();
  const [spot, setSpot] = useState(null);
  const host = pane.lamps?.() || null;

  useLayoutEffect(() => {
    const root = pane.lamps?.()?.closest('.vexel-pane-in');
    if (!root || !at.current) return undefined;
    return pinTo(root, {
      el: () => at.current,
      put: (p, pw) => setSpot((was) => (was && Math.abs(was.x - p.x) < 0.5 && Math.abs(was.y - p.y) < 0.5 && was.pw === pw ? was : { ...p, pw })),
    });
  }, [pane]);
  const left = spot ? spot.x - w / 2 : 0;
  const top = spot ? spot.y - h / 2 : 0;
  return (
    <>
      <i ref={at} className="lamp-at" aria-hidden="true" />
      {spot && host
        ? createPortal(
            <i
              ref={lampRef}
              className={`wall-lamp ${className}`}
              style={{ left, top, width: w, height: h, opacity: power, '--lamp': color, '--mx': `${(spot.pw - WALL_W) / 2 - left}px`, '--my': `${-top}px` }}
            />,
            host
          )
        : null}
    </>
  );
}

// Something painted or written straight on the brick. (Look: .w-note, .w-head in wall.css)
export function OnWall({ as: Tag = 'span', className = '', style, children, ...rest }) {
  const ref = useRef(null);
  const pane = usePane();
  useLayoutEffect(() => {
    const root = ref.current?.closest('.vexel-pane-in, .vexel-solo, .wall-page');
    if (!root) return undefined;
    let was = '';
    return pinTo(root, {
      el: () => ref.current,
      put: (p, pw) => {
        const mx = Math.round((pw - WALL_W) / 2 - p.x);
        const my = Math.round(-p.y);
        if (was === `${mx} ${my}` || !ref.current) return;
        was = `${mx} ${my}`;
        ref.current.style.setProperty('--mx', `${mx}px`);
        ref.current.style.setProperty('--my', `${my}px`);
      },
    });
  }, [pane, style?.left, style?.width]);
  return (
    <Tag ref={ref} className={`on-wall ${className}`} style={style} {...rest}>
      {children}
    </Tag>
  );
}
