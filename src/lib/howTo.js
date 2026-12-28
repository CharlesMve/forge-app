// ============================================================================
// HOW TO DO IT: which lifts have a demo, and the pictures for one.
//
// Your avatar does the lift. The drawing lives in club-engine (stage.js and
// lifts.js) and is a file of its own that only loads the first time somebody
// opens a how-to. It draws in the background, a few far-apart moments first and
// the ones in between after, so it moves right away and gets smoother as it goes.
// ============================================================================
import { HOWTO, STAGE } from '../../club-engine/howto.gen.js';

export { STAGE };
export const howTo = (id) => HOWTO[id] || null;
export const HOWTO_IDS = Object.keys(HOWTO);

let engine = null; // { post } once it's up
let hear = () => {};
let hearCast = () => {};
const load = () => import('../../club-engine/lifts.gen.js');

// on the page itself, when there's no background worker to be had
function onPage({ bootLifts, serveLifts }) {
  const side = { postMessage: (m) => (m.cast ? hearCast(m) : hear(m)) };
  serveLifts(side, bootLifts());
  return { post: (data) => side.onmessage({ data }) };
}
function inWorker(mod) {
  return new Promise((done, fail) => {
    const src = `(${mod.serveLifts.toString()})(self,(${mod.bootLifts.toString()})());self.postMessage({up:1});`;
    const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    const w = new Worker(url);
    const late = setTimeout(() => fail(new Error('no answer')), 6000);
    w.onerror = (e) => {
      clearTimeout(late);
      w.terminate();
      fail(e);
    };
    w.onmessage = ({ data }) => {
      if (data.up) {
        clearTimeout(late);
        URL.revokeObjectURL(url);
        done({ post: (d) => w.postMessage(d) });
      } else if (data.cast) hearCast(data);
      else hear(data);
    };
  });
}
function start() {
  if (!engine)
    engine = load()
      .then((mod) => inWorker(mod).catch(() => onPage(mod)))
      .catch((e) => {
        engine = null; // (offline the first time: try again next time)
        throw e;
      });
  return engine;
}

// The last few lifts you looked at stay drawn
const kept = new Map();
const KEEP = 4;
let job = 0;
// Asks for a lift. `onFrame` gets called as pictures come in; the returned film fills up as it goes:
// { about: { count, beat, loop, hold }, frames: [ImageData…], done }
export function filmLift(id, look, onFrame, onFail) {
  const key = `${id}|${JSON.stringify(look)}`;
  const old = kept.get(key);
  if (old?.done) {
    kept.delete(key);
    kept.set(key, old);
    Promise.resolve().then(onFrame);
    return { film: old, stop: () => {} };
  }
  const film = { about: null, frames: [], done: false };
  const mine = ++job;
  hear = (m) => {
    if (m.job !== mine) return;
    if (m.about) {
      film.about = m.about;
      return;
    }
    film.frames[m.i] = new ImageData(m.px, STAGE.W, STAGE.H);
    if (film.frames.filter(Boolean).length > film.about.count) {
      film.done = true;
      kept.set(key, film);
      while (kept.size > KEEP) kept.delete(kept.keys().next().value);
    }
    onFrame();
  };
  start().then(
    (e) => mine === job && e.post({ job: mine, id, cfg: look }),
    () => mine === job && onFail?.()
  );
  return {
    film,
    stop: () => {
      if (mine !== job) return;
      job++;
      hear = () => {};
      engine?.then((e) => e.post({ job: 0 })).catch(() => {});
    },
  };
}

// Where a rep is, `t` seconds in: 0 at the start, 1 at the far end (or once around, for a walk)
const smooth = (x) => x * x * (3 - 2 * x);
export function repAt(about, t) {
  if (about.loop) return (t / about.loop) % 1;
  const [out, held, back, rest] = about.beat;
  let k = t % (out + held + back + rest);
  if (k < rest) return 0;
  k -= rest;
  if (k < out) return smooth(k / out);
  k -= out;
  if (k < held) return 1;
  return 1 - smooth((k - held) / back);
}
// The picture for that moment, or the nearest one that's in
export function frameFor(film, u) {
  const { about, frames } = film;
  if (!about) return null;
  const n = about.count;
  const want = about.loop ? Math.floor(u * n) % n : Math.round(u * (n - 1));
  if (frames[want]) return frames[want];
  for (let d = 1; d < n; d++) {
    const a = about.loop ? (want - d + n) % n : want - d;
    const b = about.loop ? (want + d) % n : want + d;
    if (a >= 0 && frames[a]) return frames[a];
    if (b < n && frames[b]) return frames[b];
  }
  return null;
}

// ---------- the same drawing, cast in metal (for the trophies: see lib/trophies.js) ----------
// One lift at a few moments: [{ x, y, w, h, lv }], lv being how bright each spot is (0 is nothing there, 1 to 7).
// Cast once and kept: a shelf you scroll back to is still there.
const casts = new Map(); // key -> { all, done }
const waiting = new Map(); // key -> { got, ok, no }
const CASTS = 260;
hearCast = (m) => {
  const w = waiting.get(m.cast);
  if (!w) return;
  w.got[m.i] = m;
  if (w.got.filter(Boolean).length < m.of) return;
  waiting.delete(m.cast);
  w.ok(w.got);
};
export function castLift(id, us, look) {
  const key = `${id}|${us.join()}|${JSON.stringify(look)}`;
  const old = casts.get(key);
  if (old) return old;
  const made = new Promise((ok, no) => {
    waiting.set(key, { got: [], ok, no });
    start().then((e) => e.post({ cast: key, id, us, cfg: look }), no);
  });
  casts.set(key, made);
  made.catch(() => {
    casts.delete(key);
    waiting.delete(key);
  });
  while (casts.size > CASTS) casts.delete(casts.keys().next().value);
  return made;
}
