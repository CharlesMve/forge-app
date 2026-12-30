// ============================================================================
// Clear glass has no colour of its own, so what's written on it has to suit whatever
// is behind it: light over the dark wall, dark over a sheet of paper. This sets
// data-ground="bright", "dark" or "vivid" (a coloured button) on every marked part
// (data-ink), and glass.css does the rest. (Frosted glass has a colour: there it only depends on day or night.)
//
//   survey  walks the page once things have settled and writes down where its bright
//           and dark surfaces are, a little at a time so nothing stutters
//   look    compares the glass with that list: only sums, so it can run as you scroll
// ============================================================================
const GLASS = '.glass, .tb-nav, .vexel-topbar, .dock, .sr-only';
let seen = new WeakMap(); // picture -> its shrunken copy
let map = null; // { root, scroller, list, wall }

function parts(rgb, least) {
  const m = rgb.match(/[\d.]+/g);
  if (!m || (m[3] !== undefined && Number(m[3]) < least)) return null;
  const s = rgb.startsWith('color(') ? 1 : 1 / 255;
  return m.slice(0, 3).map((v) => Number(v) * s);
}
function light(rgb, least = 0.35) {
  const c = parts(rgb, least);
  if (!c) return null;
  const [r, g, b] = c.map((v) => v ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
// a solid, strong colour (not paper, not metal, not a pale tint)
function vivid(rgb) {
  const c = parts(rgb, 0.8);
  if (!c) return false;
  const top = Math.max(...c);
  return top > 0.5 && (top - Math.min(...c)) / top > 0.55;
}

// A picture (a person, a room) is as bright as it is right there. It's shrunk once, then only looked up
const TW = 24;
const TH = 32;
let small = null;
function shrunk(pic) {
  let t = seen.get(pic);
  if (t !== undefined) return t;
  t = null;
  try {
    if (!small) {
      small = document.createElement('canvas');
      small.width = TW;
      small.height = TH;
    }
    const c = small.getContext('2d', { willReadFrequently: true });
    c.clearRect(0, 0, TW, TH);
    c.drawImage(pic, 0, 0, TW, TH);
    t = c.getImageData(0, 0, TW, TH).data;
  } catch {
    t = null;
  }
  seen.set(pic, t);
  return t;
}
function inPicture(pic, kx, ky) {
  const t = shrunk(pic);
  if (!t) return null;
  const i = (Math.min(TH - 1, Math.max(0, Math.floor(ky * TH))) * TW + Math.min(TW - 1, Math.max(0, Math.floor(kx * TW)))) * 4;
  if (t[i + 3] < 128) return null; // see-through there
  const l = 0.2126 * (t[i] / 255) ** 2.2 + 0.7152 * (t[i + 1] / 255) ** 2.2 + 0.0722 * (t[i + 2] / 255) ** 2.2;
  return l > 0.36 ? 1 : 0;
}

const frosted = () => document.documentElement.dataset.glass === 'frosted';

// How bright is this surface? 1 bright, 0 dark, 2 vivid, null: it hasn't got one
function surface(e, cs, day) {
  if (e.matches('.plank')) return day ? 1 : 0;
  if (e.matches('.cq-card, .cq-clip, .world')) return 0; // (dark boards that hold paper, and the picture of the Club)
  const ink = light(cs.color);
  if (vivid(cs.backgroundColor)) return ink !== null && ink < 0.075 ? 1 : 2;
  const back = light(cs.backgroundColor, 0.85);
  if (back !== null) return back > 0.4 ? 1 : back < 0.1 ? 0 : ink !== null && ink < 0.075 ? 1 : 0;
  // painted some other way: it's as bright as what's written on it is dark
  if (cs.backgroundImage === 'none' || ink === null) return null;
  return ink < 0.075 ? 1 : ink > 0.5 ? 0 : null;
}

let walking = 0;
function survey(then) {
  const id = ++walking;
  const shell = document.querySelector('.vexel-shell');
  const root = document.querySelector('.vexel-sheet.ws') || document.querySelector('.vexel-pane:not([data-off])');
  if (!shell || !root) return;
  const day = shell.classList.contains('vexel-light');
  if (frosted()) {
    map = { root, scroller: root.querySelector('.vexel-pane-scroll'), list: [], wall: day ? 1 : 0 };
    then?.();
    return;
  }
  const scroller = root.querySelector('.vexel-pane-scroll');
  const list = [];
  const all = { l: -1e6, t: -1e6, r: 1e6, b: 1e6 };
  const stack = [[root, all]];
  const some = () => {
    if (id !== walking) return;
    const top = scroller ? scroller.scrollTop : 0;
    const until = performance.now() + 2.5;
    while (stack.length) {
      if (performance.now() > until) {
        setTimeout(some, 12);
        return;
      }
      const [e, clip] = stack.pop();
      if (e.matches(GLASS)) continue;
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.15) continue;
      const q = e.getBoundingClientRect();
      const box = { l: Math.max(q.left, clip.l), t: Math.max(q.top + top, clip.t), r: Math.min(q.right, clip.r), b: Math.min(q.bottom + top, clip.b) };
      const pic = e.tagName === 'CANVAS' || e.tagName === 'IMG';
      if (box.r - box.l > 12 && box.b - box.t > 8) {
        const v = pic ? 3 : surface(e, cs, day);
        if (v !== null) list.push({ ...box, v, pic: pic ? e : null, x: q.left, y: q.top + top, w: q.width, h: q.height });
      }
      if (pic || e.matches('.world')) continue;
      const cut = cs.overflowX !== 'visible' && e !== root && e !== scroller;
      if (cut && (box.r <= box.l || box.b <= box.t)) continue;
      for (let c = e.lastElementChild; c; c = c.previousElementSibling) if (!(c instanceof SVGElement)) stack.push([c, cut ? box : clip]);
    }
    map = { root, scroller, list, wall: day ? 1 : 0, tall: scroller?.scrollHeight };
    then?.();
  };
  some();
}

function under(x, y) {
  const { list, wall } = map;
  for (let i = list.length - 1; i >= 0; i--) {
    const s = list[i];
    if (x < s.l || x > s.r || y < s.t || y > s.b) continue;
    if (!s.pic) return s.v;
    const v = inPicture(s.pic, (x - s.x) / s.w, (y - s.y) / s.h);
    if (v !== null) return v;
  }
  return wall;
}

// where to look: along the words of a pill, or across a small mark
const WIDE = [[0.08, 0.5], [0.3, 0.7], [0.52, 0.3], [0.72, 0.6], [0.92, 0.5]];
const MARK = [[0.15, 0.5], [0.5, 0.5], [0.85, 0.5]];
function look() {
  timer = 0;
  last = performance.now();
  if (document.hidden || !map || !map.root.isConnected || map.root.hasAttribute('data-off')) return;
  const top = map.scroller ? map.scroller.scrollTop : 0;
  const jobs = [];
  for (const part of document.querySelectorAll('[data-ink]')) {
    if (part.closest('.vexel-pane[data-off]')) continue;
    const r = part.getBoundingClientRect();
    if (r.width < 8 || r.bottom < 0 || r.top > window.innerHeight) continue;
    const spots = r.width > 90 ? WIDE : MARK;
    let bright = 0;
    let tint = 0;
    for (const [kx, ky] of spots) {
      const v = under(r.left + r.width * kx, r.top + r.height * ky + top);
      if (v === 2) tint++;
      else bright += v;
    }
    const n = spots.length;
    // (half and half: whatever the wall is)
    jobs.push([part, tint && bright < n / 2 ? 'vivid' : bright === n / 2 ? (map.wall ? 'bright' : 'dark') : bright > n / 2 ? 'bright' : 'dark']);
  }
  // (it fades over, unless the page is flying past: nobody would see it, and it would cost)
  const soft = Math.abs(top - before) < 70;
  before = top;
  for (const [part, now] of jobs) {
    if (part.dataset.ground === now) continue;
    part.toggleAttribute('data-soft', soft);
    part.dataset.ground = now;
  }
  for (const f of listeners) f();
}

let timer = 0;
let last = 0;
let before = 0;
let moved = 0;
let rest = [];
const listeners = new Set();
export function onInk(f) {
  listeners.add(f);
  return () => listeners.delete(f);
}
const soon = () => {
  if (!timer) timer = setTimeout(look, Math.max(0, 90 - (performance.now() - last)));
};
// after a tap: write it all down again, twice, as things settle
export function lookAgain() {
  rest.forEach(clearTimeout);
  rest = [60, 420, 1400].map((t) =>
    setTimeout(() => {
      seen = new WeakMap();
      survey(look);
    }, t)
  );
}

let on = false;
export function startInk() {
  if (on || typeof document === 'undefined') return;
  on = true;
  let end = 0;
  let turn = 0;
  document.addEventListener(
    'scroll',
    () => {
      moved = performance.now();
      soon();
      clearTimeout(end);
      end = setTimeout(() => survey(look), 220);
    },
    { passive: true, capture: true }
  );
  document.addEventListener('click', lookAgain, { passive: true, capture: true });
  document.addEventListener('visibilitychange', lookAgain);
  window.addEventListener('resize', lookAgain);
  // and now and then, in case something new came in
  setInterval(() => {
    if (document.hidden || performance.now() - moved < 600) return;
    const grown = map?.scroller && !frosted() && map.scroller.scrollHeight !== map.tall;
    if (grown || !map || map.root.hasAttribute('data-off') || ++turn % 4 === 0) survey(look);
    else look();
  }, 1500);
  lookAgain();
}
