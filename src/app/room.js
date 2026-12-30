// ============================================================================
// ROOM: something on a page opens up right where it is, and the page makes room
// for it: what's above it goes up, what's below it goes down, the wall stays put.
// When it's done, it all comes back the way it left. (The Trophy Case, the Lift
// Collection. Settings uses the wall and the lights from here too.)
//   const room = makeRoom(pane, page)   page: the new thing's own scroller, over the same bricks
//   room.apart(door)  room.together(door)  room.cover(true)  room.clear()
// ============================================================================
import { hold, letGo, offBy, slide } from '../lib/slide.js';

export const OUT = 'cubic-bezier(0.55, 0, 0.2, 1)'; // leaving
export const BACK = 'cubic-bezier(0.3, 0.7, 0.2, 1)'; // coming in
export const TRIP = 'cubic-bezier(0.5, 0, 0.12, 1)'; // there and back
const inView = (r) => r.height > 0 && r.bottom > -40 && r.top < window.innerHeight + 40;
// where it is when it isn't being moved
export const place = (el, axis = 'y') => {
  const r = el.getBoundingClientRect();
  const off = offBy(el, axis);
  return axis === 'x' ? { top: r.top, bottom: r.bottom, left: r.left - off, right: r.right - off, height: r.height } : { top: r.top - off, bottom: r.bottom - off, left: r.left, right: r.right, height: r.height };
};
// the bars along the bottom of the app
export const bars = () => [...document.querySelectorAll('.vexel-shell > .dock, .vexel-shell > .tb-nav')];
export const pageOf = (paneEl) => paneEl?.querySelector('.vexel-pane-body')?.firstElementChild || null;

// Everything on the page that isn't it: [what, how far it has to go to be off the screen]
function around(door) {
  const vh = window.innerHeight;
  const page = pageOf(door.closest('.vexel-pane'));
  const before = [];
  const after = [];
  for (let el = door; el && el !== page; el = el.parentElement) {
    const kids = [...el.parentElement.children];
    const i = kids.indexOf(el);
    before.unshift(...kids.slice(0, i));
    after.push(...kids.slice(i + 1));
  }
  const seen = (els) => els.map((el) => [el, place(el)]).filter(([, r]) => inView(r));
  // (the round buttons at the top have no height of their own, but they're always there)
  const bar = before.find((el) => el.classList.contains('vexel-topbar'));
  const up = seen(before.filter((el) => el !== bar));
  const down = seen(after);
  const upBy = Math.max(90, ...up.map(([, r]) => r.bottom)) + 44;
  const downBy = vh - Math.min(vh - 60, ...down.map(([, r]) => r.top)) + 44;
  return [...(bar ? [[bar, -upBy]] : []), ...up.map(([el]) => [el, -upBy]), ...down.map(([el]) => [el, downBy]), ...bars().map((el) => [el, vh - place(el).top + 24])];
}

export function makeRoom(pane, page) {
  const scroller = pane.scroller();
  const paneEl = scroller?.closest('.vexel-pane') || null;
  const lamps = pane.lamps?.();
  let moved = [];
  let dark = null;
  // the wall in here is the wall out there: same bricks in the same place
  if (scroller) page.style.setProperty('--wy', `${(parseFloat(paneEl?.style.getPropertyValue('--wy')) || 0) - scroller.scrollTop}px`);
  const room = {
    paneEl,
    scroller,
    // the lights on the wall belong to what's leaving
    lightsOut: (ms = 300) => {
      if (lamps?.animate) dark = lamps.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' });
    },
    lightsOn: (wait = 160, ms = 420) => {
      if (!dark) return;
      dark.cancel();
      dark = lamps.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, delay: wait, fill: 'backwards' });
    },
    apart: (door, { ms = 470 } = {}) => {
      moved = door ? around(door) : [];
      moved.forEach(([x, y], i) => slide(x, y, { ms, wait: Math.min(i, 4) * 12, ease: OUT }));
      room.lightsOut();
    },
    // (in step with whatever's going back between them, so nothing runs into it)
    together: (door, { ms = 560, wait = 60 } = {}) => {
      const was = new Set(moved.map(([x]) => x));
      const extra = (door ? around(door) : []).filter(([x]) => !was.has(x));
      // (something may have turned up on the page since: that comes in with the rest)
      extra.forEach(([x, y]) => hold(x, y));
      moved = [...moved, ...extra];
      moved.forEach(([x]) => slide(x, 0, { ms, wait, ease: TRIP }));
      room.lightsOn();
    },
    // once it's covered, the page isn't drawn
    cover: (on) => (on ? paneEl?.setAttribute('data-cased', '') : paneEl?.removeAttribute('data-cased')),
    clear: () => {
      moved.forEach(([x]) => letGo(x));
      moved = [];
      dark?.cancel();
      room.cover(false);
    },
  };
  return room;
}

// Is this the thing on top? (Escape shuts one at a time)
export const onTop = (el) => {
  const all = [...document.querySelectorAll('#vexel-layers [role="dialog"]')];
  return !el || all[all.length - 1] === el;
};
