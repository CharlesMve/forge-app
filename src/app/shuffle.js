// ============================================================================
// SIDE TO SIDE: how one page makes way for another a row at a time. The top row
// goes out to the left, and as soon as there's room where it was, the first thing
// on the new page comes in from the right. The next lot goes out to the right, and
// the next thing comes in from the left. And so on down the screen, over the same
// wall. (A row that doesn't leave enough room goes with the ones under it.)
// Going back, it all runs the other way: from the bottom up, everything out the
// side it came in from. (Settings)
//   const s = makeShuffle(pane, page)
//   s.in([title, x, panel, panel])  → { clear, done }: when the page is out of sight, when it's all in
//   s.out(els, open)  → how long it takes    s.clear()
// ============================================================================
import { hold, letGo, slide } from '../lib/slide.js';
import { bars, makeRoom, pageOf, place } from './room.js';

const LEAVE = { ms: 400, ease: 'cubic-bezier(0.55, 0, 0.3, 1)' };
const ENTER = { ms: 460, ease: 'cubic-bezier(0.22, 0.8, 0.26, 1)' };
const BEAT = 150; // from one row to the next
const AFTER = 95; // and from a row setting off to what takes its place
const CLEAR = 56; // how far past the edge something stops (shadows, things that stick out)

// ---------------------------------------------------------------- what's a row
// nothing of its own to see: it only holds other things
const bare = (el) => {
  const c = getComputedStyle(el);
  if (c.backgroundImage !== 'none' || !/^rgba\(0, 0, 0, 0\)$|^transparent$/.test(c.backgroundColor) || c.boxShadow !== 'none' || c.filter !== 'none' || c.overflowX !== 'visible') return false;
  if (parseFloat(c.borderTopWidth) || parseFloat(c.borderBottomWidth) || (c.maskImage || c.webkitMaskImage || 'none') !== 'none') return false;
  if (['::before', '::after'].some((x) => !['none', 'normal'].includes(getComputedStyle(el, x).content))) return false;
  return ![...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());
};
const seen = (r) => r.bottom - r.top > 1 && r.bottom > 0 && r.top < window.innerHeight;
const row = (els, rects) => ({ els, n: els.length, top: Math.min(...rects.map((r) => r.top)), bottom: Math.max(...rects.map((r) => r.bottom)), left: Math.min(...rects.map((r) => r.left)), right: Math.max(...rects.map((r) => r.right)) });
const one = (el) => {
  // (the bar at the top has no height of its own)
  const r = place(el.classList.contains('vexel-topbar') ? el.querySelector('.vexel-topbar-row') : el, 'x');
  return row([el], [r]);
};
// things next to each other are one row
function join(list) {
  const out = [];
  for (const r of [...list].sort((a, b) => a.top - b.top)) {
    const last = out[out.length - 1];
    const over = last ? Math.min(last.bottom, r.bottom) - r.top : 0;
    if (last && over > 0.35 * Math.min(last.bottom - last.top, r.bottom - r.top)) out[out.length - 1] = row([...last.els, ...r.els], [last, r]);
    else out.push(r);
  }
  return out;
}
let whole = false; // (people stay on their boxes: `data-one` is one thing)
function split(el, top = false) {
  if (el.classList.contains('vexel-topbar')) return el.classList.contains('on') ? [one(el)] : [];
  const me = one(el);
  if (!seen(me)) return [];
  if (whole && el.dataset?.one !== undefined) return [me];
  const high = me.bottom - me.top;
  if (!top && (high < 120 || el.tagName === 'BUTTON' || !(el instanceof HTMLElement) || !bare(el))) return [me];
  const parts = join([...el.children].flatMap((k) => split(k)));
  // (a board with things on it is one thing)
  if (!top && (parts.length < 2 || parts.some((p) => p.n > 1 && p.bottom - p.top > high * 0.7))) return parts.length ? [me] : [];
  return parts;
}
const rowsOf = (paneEl) => {
  const page = pageOf(paneEl);
  return [...(page ? split(page, true) : []), ...bars().map(one)].filter(seen).sort((a, b) => a.top - b.top);
};

// the rows of one part of a page, top to bottom, as far as the screen goes
export const rowsIn = (el) => {
  whole = true;
  const rows = split(el, true).filter(seen).sort((a, b) => a.top - b.top);
  whole = false;
  return rows;
};

// ---------------------------------------------------------------- whose turn it is
// each thing coming in, with what has to be out of the way before it fits
function pair(leaving, coming) {
  const steps = [];
  let i = 0;
  for (const c of coming) {
    const out = [];
    while (i < leaving.length && leaving[i].top < c.bottom - 3) out.push(leaving[i++]);
    steps.push({ out, in: c });
  }
  if (steps.length) steps[steps.length - 1].out.push(...leaving.slice(i));
  return steps;
}
const over = (r) => ({ ...r, top: -r.bottom, bottom: -r.top }); // (upside down, to go from the bottom up)
// how far to the side (-1 left, 1 right) it has to go to be off the screen
const away = (rows, side) => (rows.length ? (side < 0 ? -Math.max(...rows.map((r) => r.right)) - CLEAR : window.innerWidth - Math.min(...rows.map((r) => r.left)) + CLEAR) : 0);
const move = (rows, to, how) => rows.forEach((r) => r.els.forEach((el) => slide(el, to, { axis: 'x', ...how })));

export function makeShuffle(pane, page) {
  const room = makeRoom(pane, page);
  let gone = []; // what's off the page: [{ rows, side }], top first
  let come = []; // what's come in, and which side from
  const back = () => {
    gone.forEach((g) => g.rows.forEach((r) => r.els.forEach(letGo)));
    gone = [];
  };
  // (`by`: where they'd be if it hadn't been scrolled)
  const fresh = (els, by = 0) => join(els.map((el) => { const r = one(el), y = page.contains(el) ? by : 0; return { ...r, top: r.top + y, bottom: r.bottom + y }; })).filter(seen);
  return {
    ...room,
    in(els, landed = () => {}) {
      const steps = pair(rowsOf(room.paneEl), fresh(els));
      steps.forEach((s, k) => {
        const side = k % 2 ? 1 : -1;
        gone.push({ rows: s.out, side });
        come.push({ rows: [s.in], side: -side });
        move(s.out, away(s.out, side), { ...LEAVE, wait: k * BEAT });
        move([s.in], 0, { ...ENTER, from: away([s.in], -side), wait: k * BEAT + AFTER });
        landed(k * BEAT + AFTER + ENTER.ms * 0.62);
      });
      room.lightsOut();
      const last = (steps.length - 1) * BEAT;
      return { clear: last + LEAVE.ms, done: last + AFTER + ENTER.ms };
    },
    // `open`: it had all got here. (If not, everything turns round where it is.)
    out(els, open) {
      const beat = open ? 105 : 60;
      let steps;
      if (open) {
        // the page may not be how it was left (that's what Settings are for): work out again who goes where, and put them there
        back();
        const now = fresh(els);
        gone = pair(rowsOf(room.paneEl), fresh(els, page.scrollTop)).map((s, k) => ({ rows: s.out, side: k % 2 ? 1 : -1 })).filter((g) => g.rows.length);
        gone.forEach((g) => { const to = away(g.rows, g.side); g.rows.forEach((r) => r.els.forEach((el) => hold(el, to, 'x'))); });
        const whole = [...gone].reverse().map((g) => ({ g, ...over(row([], g.rows)) }));
        steps = pair(now.map(over).reverse(), whole).map((s) => ({ out: s.out, in: s.in.g }));
      } else {
        steps = [...gone].map((g, k) => ({ out: come[k]?.rows || [], in: g })).reverse();
      }
      steps.forEach((s, k) => {
        move(s.out, away(s.out, -s.in.side), { ...LEAVE, ms: 340, wait: k * beat });
        move(s.in.rows, 0, { ...ENTER, wait: k * beat + (open ? AFTER : 20) });
      });
      room.cover(false);
      const last = Math.max(0, steps.length - 1) * beat;
      room.lightsOn(last);
      return last + AFTER + ENTER.ms;
    },
    clear() {
      back();
      come = [];
      room.clear();
    },
  };
}
