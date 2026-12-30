// ============================================================================
// LIFT COLLECTION: a mahogany bookcase with a trophy for every lift you've done,
// best first, and a book for every one you haven't. Progress has a bit of it on the
// wall (CollectionShelf): the three you do most and a row of books. The brass plate
// at the bottom opens the rest (CollectionCase): the page makes room, the case grows
// up and down from where it hangs, shelves come out of its sides and the trophies
// drop onto them. Everything you use is part of it: the drawers at the top are what
// to look through, a search card, and a muscle on each of the small ones.
// ============================================================================
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { TIERS, tierOf } from '../lib/dayIdentity.js';
import { searchExercises } from '../lib/exerciseLibrary.js';
import { howTo } from '../lib/howTo.js';
import { muscleLabel, normalizeMuscle, muscleSort } from '../lib/muscleNames.js';
import { doseText } from '../lib/prep.js';
import { PREP_NAME } from '../lib/prepLibrary.js';
import { plateName } from '../lib/trophies.js';
import { hold, offBy, slide, still } from '../lib/slide.js';
import { OUT, TRIP, makeRoom, onTop } from '../app/room.js';
import { Layer, usePane } from '../app/pane.jsx';
import { Lamp, OnWall } from '../app/Wall.jsx';
import { yardstick } from '../lib/liftViews.js';
import { Board, Book, Bookcase, Drawer, PER_BOARD, Rail, Spine } from './Books.jsx';
import { PrepPage } from './PrepPage.jsx';
import { LookContext, PER_SHELF, Shelf, strikeAhead } from './Trophies.jsx';
import { useHowTo } from './HowTo.jsx';

// (what fits on a book's label)
const SHORT = { 'Smith Machine': 'Smith', 'Weighted BW': 'Weighted', Bodyweight: 'No gear' };
const byMost = (a, b) => b.sessions - a.sessions || new Date(b.last) - new Date(a.last);
const trophy = (s, ex, unit) => {
  const y = yardstick(ex, unit);
  return { id: ex.id, ex, tier: tierOf(s.sessions).name, big: s.best ? y.fmt(s.best.e1rm) : '', unit: y.unit, name: plateName(ex) };
};

// ---------- its shelves ----------
// Best first, three to a shelf, so a shelf can have two metals on it. A strip along its edge says which is which, and the
// first long one of each says how many there are and what it takes
function shelve(items) {
  const count = {};
  items.forEach((t) => (count[t.tier] = (count[t.tier] || 0) + 1));
  const told = new Set();
  const rows = [];
  for (let i = 0; i < items.length; i += PER_SHELF) {
    const row = items.slice(i, i + PER_SHELF);
    const tags = [];
    row.forEach((t, k) => (tags.length && tags[tags.length - 1].tier === t.tier ? tags[tags.length - 1].n++ : tags.push({ tier: t.tier, at: k, n: 1 })));
    tags.forEach((g) => {
      if (g.n < 2 || told.has(g.tier)) return;
      told.add(g.tier);
      const { min } = TIERS.find((t) => t.name === g.tier);
      const n = `${count[g.tier]} lift${count[g.tier] === 1 ? '' : 's'}`;
      g.say = min < 2 ? n : g.n > 2 ? `${n}, ${min}+ sessions` : `${min}+ sessions`;
    });
    rows.push({ items: row, tags });
  }
  return rows;
}
function Bay({ row, drop = false, onOpen }) {
  const tier = row.items[0].tier;
  return (
    <div className={`lbc-bay m-${tier}`} data-drop={drop ? '' : undefined}>
      <div className="lib-in">
        <i className="lib-tube" aria-hidden="true" />
        <Shelf items={row.items} tier={tier} bare onOpen={(t) => onOpen(t.id)} />
      </div>
      <Board className="lbc-edge">
        <div className="lbc-tags">
          {row.tags.map((g) => (
            <span key={g.at} className={`lbc-tag m-${g.tier}`} style={{ gridColumn: `${g.at + 1} / span ${g.n}` }}>
              <b>{g.tier}</b>
              {g.say && <small>{g.say}</small>}
            </span>
          ))}
        </div>
      </Board>
    </div>
  );
}
// something to say where trophies or books would be
const Note = ({ children }) => (
  <div className="lbc-bay">
    <div className="lib-in">
      <p className="lbc-note">{children}</p>
    </div>
    <Board />
  </div>
);
const Upright = ({ books, onOpen }) => books.map((e, i) => <Spine key={e.id} ex={e} name={plateName(e)} lean={i === books.length - 1} onOpen={onOpen} />);
const NONE = 'Your first trophy goes here.';

// ---------- the bookshelf in Progress ----------
const LIGHT = { Bronze: '#E08B45', Silver: '#C9D6EA', Gold: '#FFC54A', Platinum: '#7FE3EE', Diamond: '#8E9BFF' };
// The books on it: lifts you haven't done that have a video, a different muscle each time (so the colors change), with
// names that fit on a spine
function unread(allExercises, done, n) {
  const by = new Map();
  allExercises.forEach((e) => {
    if (e.prepOnly || done.has(e.id) || !howTo(e.id) || plateName(e).length > 13) return;
    const m = normalizeMuscle(e.muscle);
    if (!by.has(m)) by.set(m, []);
    by.get(m).push(e);
  });
  const rows = [...by.values()];
  const out = [];
  for (let i = 0; out.length < n && rows.some((r) => r.length > i); i++) rows.forEach((r) => r[i] && out.length < n && out.push(r[i]));
  return out;
}
const upright = (allExercises, lifts) => unread(allExercises, new Set(lifts.map((s) => s.id)), window.innerWidth < 350 ? 7 : window.innerWidth < 420 ? 9 : 10);
export function CollectionShelf({ door, away, lifts, total, allExercises, getExerciseMeta, unit, onOpen, onAll }) {
  const watch = useHowTo();
  const look = useContext(LookContext);
  const items = useMemo(() => [...lifts].sort(byMost).map((s) => trophy(s, getExerciseMeta(s.id), unit)), [lifts, getExerciseMeta, unit]);
  const rows = useMemo(() => shelve(items), [items]);
  const books = useMemo(() => upright(allExercises, lifts), [allExercises, lifts]);
  // the ones on the next few shelves are ready before you open it
  useEffect(() => {
    const el = door.current;
    if (!el || !look || items.length <= PER_SHELF || typeof IntersectionObserver !== 'function') return undefined;
    let stop = () => {};
    let t = 0;
    const io = new IntersectionObserver((all) => {
      if (!all.some((e) => e.isIntersecting)) return;
      io.disconnect();
      t = setTimeout(() => {
        const u = Number(el.querySelector('.tro-one')?.style.getPropertyValue('--u')) || 1;
        stop = strikeAhead(items.slice(PER_SHELF, PER_SHELF * 4), u, look);
      }, 700);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(t);
      stop();
    };
  }, [items, look, door]);
  return (
    <div className="tro-home">
      <div className="flex items-end justify-between gap-3 px-1">
        <OnWall as="h3" className="w-head">
          Lift Collection
        </OnWall>
        <OnWall className="w-note whitespace-nowrap">
          <b>{lifts.length}</b> of {total}
        </OnWall>
      </div>
      <div ref={door} className={`lib ${away ? 'away' : ''}`}>
        <span className="absolute left-0 right-0 top-16" aria-hidden="true">
          <Lamp color={LIGHT[items[0]?.tier] || LIGHT.Bronze} w={520} h={400} power={0.5} />
        </span>
        <i className="bkc-top" aria-hidden="true" />
        {rows.length ? <Bay row={rows[0]} onOpen={onOpen} /> : <Note>{NONE}</Note>}
        {books.length > 2 && (
          <div className="lib-in lib-books">
            <Upright books={books} onOpen={watch} />
          </div>
        )}
        <button type="button" onClick={() => { triggerHaptic(10); onAll(); }} className="lib-open">
          <span className="brass">
            Open Lift Collection <ChevronRight aria-hidden="true" />
          </span>
        </button>
      </div>
    </div>
  );
}

// ---------- all of it ----------
const STEP = PER_BOARD * 3; // how many books come in at a time
const T = 560; // the case growing to its full size (and back)
const DROPS = 3; // how many shelves you see filled
const edges = (el) => (/inset\(([-\d.]+)px[^)]*?([-\d.]+)px [-\d.]+px\)/.exec(getComputedStyle(el).clipPath) || [0, 0, 0]).slice(1).map(Number);
// how much of it shows: this far from its top, this far from its bottom
function show(el, top, bottom, { from = null, ms = T, wait = 0, ease = TRIP } = {}) {
  const say = (t, b) => `inset(${t}px -30px ${b}px -30px)`;
  const [a, b] = from || edges(el);
  el.style.clipPath = say(top, bottom);
  if (!still()) el.animate([{ clipPath: say(a, b) }, { clipPath: say(top, bottom) }], { duration: ms, delay: wait, easing: ease, fill: 'backwards' });
}
const fade = (el, to, { from = null, ms = 220, wait = 0 } = {}) => {
  if (!el) return;
  const a = from ?? Number(getComputedStyle(el).opacity);
  el.style.opacity = to === 1 ? '' : to;
  if (!still()) el.animate([{ opacity: a }, { opacity: to }], { duration: ms, delay: wait, easing: 'ease', fill: 'backwards' });
};

export function CollectionCase({ door, lifts: everything, preps, allExercises: everyExercise, getExerciseMeta, unit, onOpen, onClose }) {
  const watch = useHowTo();
  const [page, setPage] = useState('lifts');
  const prep = page === 'prep';
  // the lifts are on one page, what goes before and after them on the other (a few are on both)
  const allExercises = useMemo(() => everyExercise.filter((e) => !e.prepOnly), [everyExercise]);
  const prepList = useMemo(() => everyExercise.filter((e) => e.prep), [everyExercise]);
  const lifts = useMemo(() => Object.fromEntries(Object.entries(everything).filter(([id]) => !getExerciseMeta(id).prepOnly)), [everything, getExerciseMeta]);
  const timesOf = (id) => (preps[id]?.sessions || 0) + (everything[id]?.sessions || 0);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('All');
  const [count, setCount] = useState(STEP);
  const got = useMemo(() => Object.values(lifts).sort(byMost), [lifts]);
  const muscles = useMemo(
    () => ['All', ...[...new Set([...allExercises, ...Object.keys(lifts).map(getExerciseMeta)].map((e) => normalizeMuscle(e.muscle)))].sort(muscleSort)],
    [allExercises, lifts, getExerciseMeta]
  );
  const q = query.trim();
  // what the search finds, best first (nicknames count too: "rdl", "db incline")
  const found = useMemo(() => {
    if (!q) return null;
    const all = searchExercises(allExercises, q, allExercises.length);
    const good = all.some((r) => r.score >= 60) ? all.filter((r) => r.score >= 60) : all;
    return new Map(good.map((r, i) => [r.ex.id, { i, exact: r.score >= 100 }]));
  }, [allExercises, q]);
  const fits = (e) => (muscle === 'All' || normalizeMuscle(e.muscle) === muscle) && (!found || found.has(e.id) || e.name.toLowerCase().includes(q.toLowerCase()));
  const owned = got.filter((s) => fits(getExerciseMeta(s.id)));
  const rows = shelve(owned.map((s) => trophy(s, getExerciseMeta(s.id), unit)));
  // locked: the ones with a video come first (after the very lift you typed), then the rest
  const locked = allExercises
    .filter((e) => !lifts[e.id] && fits(e))
    .map((e, n) => ({ e, n, hit: found?.get(e.id) }))
    .sort((a, b) => Number(b.hit?.exact || 0) - Number(a.hit?.exact || 0) || Number(Boolean(howTo(b.e.id))) - Number(Boolean(howTo(a.e.id))) || (a.hit?.i ?? 999) - (b.hit?.i ?? 999) || a.n - b.n);
  // what the search finds on the other page
  const across = useMemo(() => {
    if (q.length < 2) return [];
    const list = prep ? allExercises.filter((e) => !e.prep) : everyExercise.filter((e) => e.prepOnly);
    return searchExercises(list, q, 6).filter((r) => r.score >= 60).map((r) => r.ex);
  }, [q, prep, allExercises, everyExercise]);
  const manual = (e) => <Book key={e.id} ex={e} label={SHORT[e.equipment] || e.equipment} video={Boolean(howTo(e.id))} onOpen={() => (howTo(e.id) ? watch(e) : onOpen(e.id))} />;
  const stretch = (e) => {
    const n = timesOf(e.id);
    // (how often you've done it, or what you need for it, or how much of it to do)
    const { sets, secs, reps } = e.prep;
    const label = n ? `${n}×` : ['Bodyweight', 'Cardio'].includes(e.equipment) ? doseText({ sets, ...(secs ? { secs } : { reps }) }) : e.equipment;
    return <Book key={e.id} ex={e} label={label} stamp={n > 0} onOpen={() => onOpen(e.id)} />;
  };
  const also = across.length > 0 && (
    <>
      <Rail name={prep ? 'Lifts' : PREP_NAME} />
      <Bookcase>{across.map((e) => (prep ? (lifts[e.id] ? <Book key={e.id} ex={e} label={`${lifts[e.id].sessions}×`} stamp onOpen={() => onOpen(e.id)} /> : manual(e)) : stretch(e)))}</Bookcase>
    </>
  );
  const standing = useMemo(() => upright(allExercises, Object.values(lifts)), []); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------------- how it opens
  const pane = usePane();
  const r = useRef({}).current; // { room, page, box, crown, body, head, rows, rest, books, foot, x }
  const ref = (k) => (el) => { r[k] = el; };
  const st = useRef({ mode: 'in', timers: [], turn: 0 }).current;
  const later = (fn, ms) => st.timers.push(setTimeout(fn, still() ? 0 : ms));
  const bays = () => [...r.rows.querySelectorAll('.lbc-bay')];
  // where the Progress bit of it is, and how far things have to go between the two
  const measure = () => {
    const vh = window.innerHeight;
    const top = (el) => el.getBoundingClientRect().top;
    const boxTop = top(r.box) - offBy(r.box);
    const headH = r.head.offsetHeight;
    const first = bays()[0];
    const small = door.current;
    const under = first.offsetTop + first.offsetHeight; // (from the top of the body)
    r.books.parentElement.style.top = `${r.body.offsetTop + under}px`;
    const footAt = under + (r.books.offsetHeight || 0);
    return {
      headH,
      home: small ? top(small) - boxTop - headH : 0,
      gone: vh + 70 - (boxTop + r.body.offsetTop + footAt),
      low: r.body.offsetHeight - footAt, // what's under the bottom board while it's small
      // if there's hardly anything on the shelves, the books are what you see next
      shelf: r.rest.querySelector('.lbc-bay.books'),
    };
  };
  useLayoutEffect(() => {
    const m = measure();
    const place = makeRoom(pane, r.page);
    st.place = place;
    place.apart(door.current);
    const near = m.shelf && m.shelf.getBoundingClientRect().top < window.innerHeight - 70;
    const how = { ms: T, ease: TRIP };
    slide(r.box, 0, { from: m.home, ...how });
    slide(r.crown, 0, { from: m.headH, ...how });
    slide(r.foot, m.gone, { from: 0, ...how });
    show(r.body, 0, m.low - m.gone, { from: [m.headH, m.low], ...how });
    slide(r.x, 0, { from: -120, ms: 480, wait: 380, ease: 'cubic-bezier(0.3, 0.7, 0.2, 1)' });
    later(() => triggerHaptic([12, 60, 12]), 420);
    // the shelves come out of its sides, and what's on them comes down from above
    const thud = (at) => later(() => triggerHaptic(9), at);
    let n = 0;
    bays().slice(1, 1 + DROPS).forEach((bay, i) => {
      const at = 340 + i * 110;
      boardIn(bay.querySelector('.lib-board'), at);
      later(() => bay.classList.add('lit'), at + 160);
      bay.querySelectorAll('.tro').forEach((el) => {
        const wait = 660 + n * 88;
        slide(el, 0, { from: -(el.getBoundingClientRect().bottom - m.home + 40), ms: 560, wait, via: [{ y: 0, at: 0.74, easeIn: 'cubic-bezier(0.5, 0, 0.92, 0.72)', ease: 'cubic-bezier(0.2, 0.6, 0.5, 1)' }, { y: -6, at: 0.87, ease: 'cubic-bezier(0.5, 0, 0.8, 0.5)' }] });
        if (!still()) el.animate([{ rotate: `${n % 2 ? 7 : -7}deg` }, { rotate: '0deg', offset: 0.74 }, { rotate: '0deg' }], { duration: 560, delay: wait, fill: 'backwards', easing: 'ease-in' });
        thud(wait + 414);
        n++;
      });
    });
    if (near) {
      // the books stay in sight: down to their own shelf, and then each one lifts off, turns on its side and goes on the pile
      const end = m.shelf.getBoundingClientRect().bottom - m.shelf.querySelector('.lib-board').offsetHeight;
      slide(r.books, end - r.books.getBoundingClientRect().bottom, { from: 0, ...how });
      r.rest.querySelectorAll('.lbc-rail').forEach((el) => boardIn(el, 400));
      const piles = [...r.rest.querySelectorAll('.lbc-bay.books')];
      const lying = piles.slice(0, 2).flatMap((el) => [...el.querySelectorAll('.bk')].reverse());
      lying.forEach((el) => { el.style.opacity = 0; });
      piles.slice(2).forEach((el) => fade(el, 1, { from: 0, ms: 300, wait: 760 }));
      later(() => {
        // (a red one turns into a red one, if there's one left)
        const left = [...r.books.querySelectorAll('.bks')];
        const pick = (el) => left.splice(Math.max(0, left.findIndex((x) => x.dataset.muscle === el.dataset.muscle)), 1)[0];
        r.books.classList.add('bare');
        lying.forEach((el, i) => {
          el.style.opacity = '';
          const spine = pick(el);
          if (!spine || still()) return;
          fade(spine, 0, { ms: 130, wait: 40 + i * 85 });
          const from = spine.getBoundingClientRect();
          const to = el.getBoundingClientRect();
          const x = (from.left + from.right - to.left - to.right) / 2;
          const y = (from.top + from.bottom - to.top - to.bottom) / 2;
          const small = from.height / to.width;
          el.animate(
            [
              { translate: `${x}px ${y}px`, rotate: '90deg', scale: small, opacity: 0, zIndex: 3, easing: 'cubic-bezier(0.3, 0, 0.6, 1)' },
              { translate: `${x}px ${y - 26}px`, rotate: '90deg', scale: small, opacity: 1, zIndex: 3, offset: 0.2, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' },
              { translate: '0px -16px', rotate: '0deg', scale: 1, opacity: 1, zIndex: 3, offset: 0.8, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
              { translate: '0px 0px', rotate: '0deg', scale: 1, opacity: 1, zIndex: 3, offset: 0.93 },
              { translate: '0px 0px', rotate: '0deg', scale: 1, opacity: 1, zIndex: 3 },
            ],
            { duration: 600, delay: i * 85, fill: 'backwards' }
          );
          if (i < PER_BOARD) thud(i * 85 + 558);
        });
        left.forEach((el) => fade(el, 0, { ms: 200, wait: 300 }));
      }, T + 20);
      later(() => r.room.classList.add('grown'), 1500);
    } else {
      slide(r.books, m.gone, { from: 0, ...how });
      fade(r.rest, 1, { from: 0, ms: 300, wait: 620 });
    }
    later(() => {
      // the page is out of sight: this is all there is now
      r.room.classList.add('set');
      if (!near) r.room.classList.add('grown');
      place.cover(true);
      st.mode = 'open';
    }, 640);
    later(() => { r.body.style.clipPath = ''; }, T + 30);
    r.room.focus({ preventScroll: true });
    return () => {
      st.timers.forEach(clearTimeout);
      place.clear();
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // something else sent you to another page
  useEffect(() => {
    if (!pane.active) onClose();
  }, [pane.active]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = useCallback(() => {
    if (st.mode === 'out') return;
    st.mode = 'out';
    st.timers.forEach(clearTimeout);
    st.timers = [];
    triggerHaptic(8);
    const vh = window.innerHeight;
    const by = r.page.scrollTop;
    // (whatever you'd looked up is put away: it closes on your best three)
    flushSync(() => { setPage('lifts'); setQuery(''); setMuscle('All'); });
    r.page.scrollTop = 0;
    const back = by > 4 ? 230 : 0; // back up to the top of it first
    if (back) slide(r.box, 0, { from: -Math.min(by, vh * 1.2), ms: 300, ease: 'cubic-bezier(0.2, 0.8, 0.3, 1)' });
    slide(r.x, -130, { ms: 300, ease: OUT });
    const m = measure();
    const near = m.shelf && m.shelf.getBoundingClientRect().top - offBy(r.box) < vh - 70;
    const open = bays().slice(1, 1 + DROPS).reverse();
    let n = 0;
    open.forEach((bay, i) => {
      [...bay.querySelectorAll('.tro')].reverse().forEach((el) => {
        const b = el.getBoundingClientRect();
        slide(el, -(b.bottom - offBy(el) - offBy(r.box) + 50), { ms: 330, wait: back + (b.top < vh ? n++ * 26 : 0), ease: 'cubic-bezier(0.5, 0, 0.85, 0.5)' });
      });
      const at = back + 170 + i * 45;
      boardOut(bay.querySelector('.lib-board'), at);
      bay.classList.add('lit');
      bay.dataset.drop = '';
      later(() => bay.classList.remove('lit'), at + 60);
    });
    const t2 = back + (open.length ? 330 : 120);
    if (near) r.rest.querySelectorAll('.lbc-rail').forEach((el) => boardOut(el, back));
    fade(r.rest, 0, { ms: 200, wait: back });
    r.books.querySelectorAll('.bks').forEach((el) => { el.getAnimations?.().forEach((x) => x.cancel()); el.style.opacity = ''; });
    r.books.classList.remove('bare');
    r.room.classList.remove('grown');
    hold(r.foot, m.gone);
    slide(r.books, near ? offBy(r.books) : m.gone, {});
    fade(r.books, 1, { from: near ? 0 : 1, ms: 240, wait: back + 60 });
    later(() => {
      r.room.classList.remove('set');
      st.place.cover(false);
      const how = { ms: T, wait: 40, ease: TRIP };
      show(r.body, m.headH, m.low, { from: [0, m.low - m.gone], ...how });
      slide(r.box, m.home, how);
      slide(r.crown, m.headH, how);
      slide(r.foot, 0, how);
      slide(r.books, 0, how);
      st.place.together(door.current, { ms: T, wait: 40 });
      later(() => triggerHaptic(12), T);
      later(onClose, T + 70);
    }, t2);
  }, [onClose]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const key = (e) => e.key === 'Escape' && onTop(r.room) && close();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [close]); // eslint-disable-line react-hooks/exhaustive-deps
  // pulling the page down from its very top shuts it too
  useEffect(() => {
    const el = r.page;
    let g = null;
    const down = (e) => { g = e.touches.length === 1 && el.scrollTop <= 0 && !e.target.closest('input, .lbc-tabs') ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; };
    const up = (e) => {
      const t = e.changedTouches[0];
      if (g && st.mode === 'open' && el.scrollTop <= 0 && t.clientY - g.y > 120 && t.clientY - g.y > 2 * Math.abs(t.clientX - g.x)) close();
      g = null;
    };
    el.addEventListener('touchstart', down, { passive: true });
    el.addEventListener('touchend', up, { passive: true });
    return () => {
      el.removeEventListener('touchstart', down);
      el.removeEventListener('touchend', up);
    };
  }, [close]); // eslint-disable-line react-hooks/exhaustive-deps

  const turnTo = (fn) => {
    triggerHaptic(6);
    st.turn += 1;
    fn();
  };
  const collected = prep ? prepList.filter((e) => timesOf(e.id)).length : got.length;
  return (
    <Layer>
      <div ref={ref('room')} className="tc-room lc-room" role="dialog" aria-modal="true" aria-label="Lift Collection" tabIndex={-1}>
        <div ref={ref('page')} className="wall-page" onScroll={(e) => e.target === e.currentTarget && r.x.classList.toggle('over', e.currentTarget.scrollTop > 40)}>
          <div className="wall-in">
            <div ref={ref('box')} className="lib lbc">
              <i ref={ref('crown')} className="bkc-top" aria-hidden="true" />
              <div ref={ref('body')} className="lbc-body">
                <div ref={ref('head')}>
                  <div className="lbc-cab">
                    <h3 className="brass lbc-title">
                      Lift Collection
                      <small>
                        {collected} of {prep ? prepList.length : allExercises.length}
                      </small>
                    </h3>
                    <div className="lbc-two">
                      <Drawer on={!prep} onClick={() => turnTo(() => setPage('lifts'))}>Lifts</Drawer>
                      <Drawer on={prep} onClick={() => turnTo(() => setPage('prep'))}>{PREP_NAME}</Drawer>
                    </div>
                    <label className="drw lbc-find">
                      <span className="drw-card">
                        <Search aria-hidden="true" />
                        <input value={query} onChange={(e) => { setQuery(e.target.value); setCount(STEP); }} placeholder="Search" aria-label="Search lifts" type="search" enterKeyHint="search" autoComplete="off" />
                      </span>
                    </label>
                    {!prep && (
                      <div className="lbc-tabs no-scrollbar">
                        {muscles.map((m) => (
                          <Drawer key={m} small on={muscle === m} onClick={(e) => { e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); turnTo(() => { setMuscle(m); setCount(STEP); }); }}>
                            {muscleLabel(m)}
                          </Drawer>
                        ))}
                      </div>
                    )}
                  </div>
                  {!prep && <Board className="lbc-sill" />}
                </div>
                {prep ? (
                  <div ref={ref('rows')} key="prep" className="lbc-turn">
                    <PrepPage list={prepList} q={query} cased row={({ ex }) => stretch(ex)} more={also} />
                  </div>
                ) : (
                  <div ref={ref('rows')} key={`l${muscle}`} className={st.turn ? 'lbc-turn' : ''}>
                    {rows.slice(0, 1 + DROPS).map((row, i) => (
                      <Bay key={row.items[0].id} row={row} drop={i > 0 && !st.turn} onOpen={onOpen} />
                    ))}
                    {!rows.length && <Note>{got.length ? (q ? 'No trophy by that name.' : 'None of these yet.') : NONE}</Note>}
                  </div>
                )}
                <div ref={ref('rest')}>
                  {!prep && (
                    <>
                      {rows.slice(1 + DROPS).map((row) => (
                        <Bay key={row.items[0].id} row={row} onOpen={onOpen} />
                      ))}
                      {locked.length > 0 && (
                        <>
                          <Rail name="Locked">
                            <span>{`${locked.length} lift${locked.length === 1 ? '' : 's'}`}</span>
                          </Rail>
                          <Bookcase>{locked.slice(0, count).map(({ e }) => manual(e))}</Bookcase>
                        </>
                      )}
                      {also}
                    </>
                  )}
                </div>
              </div>
              {!prep && locked.length > count ? (
                <button type="button" onClick={() => { triggerHaptic(6); setCount((n) => n + STEP); }} className="lib-open">
                  <span className="brass">
                    Show more <ChevronDown aria-hidden="true" />
                  </span>
                </button>
              ) : (
                <i className="lib-open bare" aria-hidden="true" />
              )}
              {/* what's under the first shelf in Progress: it's only here while the case is growing or shrinking */}
              <div className="lbc-was" aria-hidden="true">
                <div ref={ref('books')} className={standing.length > 2 ? 'lib-in lib-books' : ''}>
                  {standing.length > 2 && <Upright books={standing} onOpen={() => {}} />}
                </div>
                <div ref={ref('foot')} className="lib-open">
                  <span className="brass">
                    Open Lift Collection <ChevronRight />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
        <button ref={ref('x')} type="button" onClick={close} className="lbc-x" aria-label="Close">
          <X />
        </button>
      </div>
    </Layer>
  );
}

// a board: its two halves come out of the sides and meet, and whatever's on its edge goes on. And back in again
function boardIn(el, wait) {
  if (!el) return;
  const w = el.offsetWidth / 2 + 6;
  const how = { axis: 'x', ms: 300, wait, ease: 'cubic-bezier(0.25, 0.75, 0.3, 1)' };
  slide(el.querySelector('i.l'), 0, { from: -w, ...how });
  slide(el.querySelector('i.r'), 0, { from: w, ...how });
  [...el.children].slice(2).forEach((x) => fade(x, 1, { from: 0, ms: 180, wait: wait + 230 }));
}
function boardOut(el, wait) {
  if (!el) return;
  const w = el.offsetWidth / 2 + 6;
  const how = { axis: 'x', ms: 260, wait: wait + 40, ease: 'cubic-bezier(0.6, 0, 0.8, 0.4)' };
  slide(el.querySelector('i.l'), -w, how);
  slide(el.querySelector('i.r'), w, how);
  [...el.children].slice(2).forEach((x) => fade(x, 0, { ms: 110, wait }));
}
