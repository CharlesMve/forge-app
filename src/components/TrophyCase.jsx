// ============================================================================
// THE TROPHY CASE. On the Squad page it's a steel sign on the wall. Tap it and the
// page makes room: what's above goes up, what's below goes down, the sign goes to
// the top with a shutter rolling down out of it, and the shutter opens. Same wall,
// same bricks: nothing's cut to. Pull the shutter down again (or the X) and it all
// goes back the way it came.
//
// Yours is what opens. Everyone else's is a tap away: the shutter comes down, and
// goes up on theirs. (What anybody's won: lib/hardware.js)
// ============================================================================
import { forwardRef, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { ordinal, seasonName } from '../lib/league.js';
import { dayFromKey, shiftKey } from '../lib/trainPlan.js';
import { dateText } from '../lib/textFormat.js';
import { PRESEASON, historyOf, medalsOf, placingsToSave, trophiesOf } from '../lib/hardware.js';
import { AVATAR_COLORS } from '../constants.js';
import { FaceIcon } from './FaceIcon.jsx';
import { Haptic } from './Haptic.jsx';
import { hold, letGo, offBy, slide, still } from '../lib/slide.js';
import { Layer, usePane } from '../app/pane.jsx';
import { OnWall } from '../app/Wall.jsx';
import { MEDAL_W, Medal, TROPHY_W, Trophy, useArtSize } from './Hardware.jsx';

const first = (n) => String(n || '').split(' ')[0];
const day = (key) => dateText(dayFromKey(key), 'en-US', { month: 'short', day: 'numeric' });
// everyone's case, worked out from everybody's scores (somebody who hasn't been in the app since Monday still gets last week's)
export function casesOf(people, code, weekKey) {
  return people.map((p) => {
    const placings = placingsToSave(p.placings || null, { uid: p.uid, code, people, thisWeekKey: weekKey }) || p.placings;
    return { uid: p.uid, name: p.name, avatarColor: p.avatarColor, isMe: Boolean(p.isMe), placings, trophies: trophiesOf(placings), medals: medalsOf(placings) };
  });
}

// ---------------------------------------------------------------- the front of it
function Sign({ lit }) {
  return (
    <span className={`tc-sign ${lit ? 'lit' : ''}`}>
      <i className="tc-cut" />
      <i className="tc-cut on" />
      <i className="tc-gleam">
        <i className="tc-shine" />
      </i>
    </span>
  );
}

// how it hangs on the Squad page. (`away`: it's up at the top of the open case)
export const CaseDoor = forwardRef(function CaseDoor({ full, away, onOpen }, ref) {
  return (
    <button ref={ref} onClick={() => { triggerHaptic(10); onOpen(); }} className={`tc tc-door ${away ? 'away' : ''}`} aria-label="Open the Trophy Case">
      <Sign lit={full} />
      <Haptic />
    </button>
  );
});

// ---------------------------------------------------------------- what's in it
const PER_SHELF = 3;
const PER_BAR = 5;
const rowsOf = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));
const room = () => Math.min(window.innerWidth, 480) - 32 - 24; // inside the frame

// the brass plate that swings out under a shelf: what you just tapped
function Say({ items, picked, who }) {
  const now = items.find((x) => x.key === picked);
  const last = useRef(null);
  if (now) last.current = now;
  const it = now || last.current;
  if (!it) return null;
  const season = it.key.length === 7;
  return (
    <div className={`tc-say ${now ? 'on' : ''}`} aria-hidden={!now}>
      <div>
        <div className="tc-caption" role="status">
          <b>{season ? (it.key === PRESEASON ? 'Preseason 2026' : seasonName(it.key, true)) : `${day(it.key)} to ${day(shiftKey(it.key, 6))}`}</b>
          <span>
            {who} {it.tied ? 'tied for first' : 'came first'} of {it.of} with {season ? `${it.pts} league points` : `${it.score} points`}
          </span>
        </div>
      </div>
    </div>
  );
}

function Shelves({ of: c, at, fresh, picked, onPick }) {
  const big = useArtSize(TROPHY_W, PER_SHELF, room);
  const small = useArtSize(MEDAL_W + 5, PER_BAR, room);
  const [all, setAll] = useState(false);
  const shelves = rowsOf(c.trophies, PER_SHELF);
  const medals = all ? c.medals : c.medals.slice(0, PER_BAR * 3);
  const bars = rowsOf(medals, PER_BAR);
  const who = c.isMe ? 'You' : first(c.name);
  const light = (i) => ({ '--at': `${at + i * 150}ms` });
  // the case is always the same height: with not much in it, there are empty shelves underneath
  const box = useRef(null);
  const [spare, setSpare] = useState({ n: 0, slim: false });
  useLayoutEffect(() => {
    const el = box.current;
    const used = [...el.children].reduce((n, x) => n + (x.classList.contains('tc-spare') ? 0 : x.offsetHeight), 0);
    const left = el.parentElement.clientHeight - 15 - used;
    setSpare({ n: left > 270 ? 2 : left > 64 ? 1 : 0, slim: left < 130 });
  }, [c, big, small, all]);
  return (
    <div ref={box} className="tc-shelves">
      {(shelves.length ? shelves : [[]]).map((row, i) => (
        <div key={`s${i}`} className="tc-row" style={light(i)}>
          <i className="tc-light" aria-hidden="true" />
          <div className="tc-stand" style={{ minHeight: 92 * big }}>
            {!row.length && <p className="tc-none">{c.medals.length ? 'Win a season and the trophy goes here.' : c.isMe ? 'Nothing in here yet. Win a week for a medal, a season for a trophy.' : `${who} hasn’t won anything yet.`}</p>}
            {row.map((t, j) => (
              <button key={t.key} onClick={(e) => onPick(t, e)} className={`tc-piece ${picked === t.key ? 'on' : ''} ${fresh.includes(t.key) ? 'fresh' : ''}`} style={{ '--n': j }} aria-label={`${seasonName(t.key, true)} trophy`}>
                <Trophy season={t.key} px={big} glint={fresh.includes(t.key) ? 1790 : at + i * 150 + 420 + j * 130} />
              </button>
            ))}
          </div>
          <i className="tc-shelf" aria-hidden="true" />
          <Say items={row} picked={picked} who={who} />
        </div>
      ))}
      {bars.map((row, i) => (
        <div key={`m${i}`} className="tc-row tc-hang" style={light(shelves.length + i)}>
          <i className="tc-bar" aria-hidden="true" />
          <div className="tc-medals">
            {row.map((m, j) => (
              <button key={m.key} onClick={(e) => onPick(m, e)} className={`tc-medal ${picked === m.key ? 'on' : ''} ${fresh.includes(m.key) ? 'fresh' : ''}`} style={{ '--n': j }} aria-label={`Medal for the week of ${day(m.key)}`}>
                <Medal px={small} glint={fresh.includes(m.key) ? 1990 : at + (shelves.length + i) * 150 + 500 + j * 90} />
                <span className="tc-tag">{day(m.key)}</span>
              </button>
            ))}
          </div>
          <Say items={row} picked={picked} who={who} />
        </div>
      ))}
      {c.medals.length > medals.length && (
        <button onClick={() => { triggerHaptic(6); setAll(true); }} className="tc-all">
          All {c.medals.length} medals
        </button>
      )}
      {Array.from({ length: spare.n }, (_, i) => (
        <div key={`e${i}`} className={`tc-row tc-spare ${spare.slim ? 'slim' : ''}`} style={light(shelves.length + bars.length + i)} aria-hidden="true">
          <i className="tc-light" />
          <i className="tc-shelf" />
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- where they've finished, on the clipboard
function Placements({ of: c }) {
  const list = useMemo(() => historyOf(c.placings), [c.placings]);
  const [all, setAll] = useState(false);
  if (!list.length) return null;
  return (
    <section className="tc-log" aria-label={c.isMe ? 'Where you’ve finished' : `Where ${first(c.name)} has finished`}>
      <i className="tc-clip" aria-hidden="true" />
      <div className="paper tc-sheet">
        <h3>{c.isMe ? 'Where you’ve finished' : `Where ${first(c.name)}’s finished`}</h3>
        {(all ? list : list.slice(0, 4)).map((s) => (
          <div key={s.season || 'early'} className="tc-season">
            <p className="tc-season-h">
              <b>{s.season ? (s.season === PRESEASON ? 'Preseason' : seasonName(s.season, true)) : 'Before the preseason'}</b>
              {s.place ? (
                <span className={s.place === 1 ? 'won' : ''}>
                  {s.tied ? 'tied ' : ''}{ordinal(s.place)} of {s.of}, {s.pts} {s.pts === 1 ? 'pt' : 'pts'}
                </span>
              ) : (
                s.season && <span>still going</span>
              )}
            </p>
            <ol>
              {s.weeks.map((w) => (
                <li key={w.key} className={w.place === 1 ? 'won' : ''} aria-label={`Week of ${day(w.key)}: ${w.place ? `${w.tied ? 'tied ' : ''}${ordinal(w.place)} of ${w.of}, ${w.score} points` : 'on a break'}`}>
                  <small>{day(w.key)}</small>
                  <b>{w.place ? ordinal(w.place) : 'off'}</b>
                  <em>{w.place ? w.score : ''}</em>
                </li>
              ))}
            </ol>
          </div>
        ))}
        {!all && list.length > 4 && (
          <button onClick={() => setAll(true)} className="tc-more">
            Everything before that
          </button>
        )}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- the page making room for it
const PEEK = 21; // how much of the shutter hangs out under the sign when it's open: the bar you pull it down by
const OUT = 'cubic-bezier(0.55, 0, 0.2, 1)'; // leaving
const BACK = 'cubic-bezier(0.3, 0.7, 0.2, 1)'; // coming in
const TRIP = 'cubic-bezier(0.5, 0, 0.12, 1)'; // the sign, there and back
const inView = (r) => r.height > 0 && r.bottom > -40 && r.top < window.innerHeight + 40;

// Everything on the page that isn't the sign: [what, how far it has to go to be off the screen]
function around(door) {
  const vh = window.innerHeight;
  const list = door.parentElement;
  const kids = [...list.children];
  const at = kids.indexOf(door);
  const seen = (els) => els.map((el) => [el, el.getBoundingClientRect(), offBy(el)]).map(([el, r, off]) => [el, { top: r.top - off, bottom: r.bottom - off, height: r.height }]).filter(([, r]) => inView(r));
  // (the round buttons at the top have no height of their own, but they're always there)
  const bar = list.parentElement.querySelector(':scope > .forge-topbar');
  const heads = [...list.parentElement.children].filter((el) => el !== list && el !== bar);
  const up = seen([...heads, ...kids.slice(0, at)]);
  const down = seen(kids.slice(at + 1));
  const upBy = Math.max(90, ...up.map(([, r]) => r.bottom)) + 44;
  const downBy = vh - Math.min(vh - 60, ...down.map(([, r]) => r.top)) + 44;
  const bars = [...document.querySelectorAll('.forge-shell > .tb-nav, .forge-shell > .dock')].map((el) => [el, vh - (el.getBoundingClientRect().top - offBy(el)) + 24]);
  return [...(bar ? [[bar, -upBy]] : []), ...up.map(([el]) => [el, -upBy]), ...down.map(([el]) => [el, downBy]), ...bars];
}

export function TrophyCase({ people, code, weekKey, door, fresh = [], onClose }) {
  const cases = useMemo(() => casesOf(people, code, weekKey), [people, code, weekKey]);
  const [who, setWho] = useState(null); // whose it's going to be
  const [shown, setShown] = useState(null); // whose is in it now
  const me = cases.find((c) => c.isMe) || cases[0];
  const c = cases.find((x) => x.uid === shown) || me;
  const [set, setSet] = useState(false); // the page is out of the way
  const [on, setOn] = useState(false); // it's open, and lit
  const [turn, setTurn] = useState(0);
  const [picked, setPicked] = useState(null);
  // how tall it is: always the same, whoever's it is. Two shelves and the top of the next (or one and a half, on a small
  // phone), so you can see it goes on
  const px = useArtSize(TROPHY_W, PER_SHELF, room);
  const [tall] = useState(() => { const row = 43 + 92 * px, two = 15 + 2 * row + 46; return Math.round(two < window.innerHeight * 0.54 ? two : Math.max(276, 15 + 1.62 * row)); });
  const [low, setLow] = useState(false); // you've gone down the page
  const pane = usePane();
  const r = useRef({}).current; // { page, chips, x, box, frame, win, list, shut, low }
  const ref = (k) => (el) => { r[k] = el; };
  const st = useRef({ mode: 'in', moved: [], timers: [], roll: [] }).current; // mode: in | open | out
  const later = (fn, ms) => st.timers.push(setTimeout(fn, still() ? 0 : ms));
  const next = (fn, ms) => st.roll.push(setTimeout(fn, still() ? 0 : ms));
  const stop = (k) => { st[k].forEach(clearTimeout); st[k] = []; };

  // ---- the shutter
  const openAt = () => PEEK - r.win.offsetHeight;
  const rollUp = () => {
    setOn(true);
    st.up = true;
    triggerHaptic([8, 60, 8, 60, 8, 60, 18]);
    const far = openAt();
    // (it sticks for a moment, then goes; and hangs a bit when it gets there)
    slide(r.shut, far, { ms: 820, via: [{ y: -9, at: 0.07, ease: 'ease-in-out', easeIn: 'ease-out' }, { y: -6, at: 0.13, ease: 'cubic-bezier(0.4, 0, 0.2, 1)' }, { y: far - 7, at: 0.84, ease: 'ease-in-out' }, { y: far + 3, at: 0.93, ease: 'ease-out' }] });
  };
  const rollDown = (ms = 330) => {
    st.up = false;
    slide(r.shut, 0, { ms: ms + 110, via: [{ y: 0, at: ms / (ms + 110), easeIn: 'cubic-bezier(0.45, 0, 0.9, 0.7)', ease: 'ease-out' }, { y: -5, at: (ms + 45) / (ms + 110), ease: 'ease-in' }] });
    next(() => triggerHaptic(16), ms);
    return ms + 60;
  };

  // ---- making room
  useLayoutEffect(() => {
    const el = door.current;
    const paneEl = el?.closest('.forge-pane');
    const scroller = pane.scroller();
    st.pane = paneEl;
    st.lamps = pane.lamps?.();
    // the wall in here is the wall out there: same bricks in the same place
    if (scroller) r.page.style.setProperty('--wy', `${(parseFloat(paneEl?.style.getPropertyValue('--wy')) || 0) - scroller.scrollTop}px`);
    const top = r.box.getBoundingClientRect().top;
    const from = el ? el.getBoundingClientRect().top : -90;
    st.moved = el ? around(el) : [];
    st.moved.forEach(([x, y], i) => slide(x, y, { ms: 470, wait: Math.min(i, 4) * 12, ease: OUT }));
    if (st.lamps?.animate) st.dark = st.lamps.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
    slide(r.box, 0, { from: from - top, ms: 540, ease: TRIP });
    // the shutter comes down out of the sign, shut
    slide(r.frame, 0, { from: -r.frame.offsetHeight, ms: 620, wait: 130, via: [{ y: 0, at: 0.74, easeIn: 'cubic-bezier(0.5, 0, 0.85, 0.7)', ease: 'cubic-bezier(0.2, 0.6, 0.5, 1)' }, { y: -9, at: 0.86, ease: 'cubic-bezier(0.5, 0, 0.8, 0.5)' }] });
    later(() => triggerHaptic([22, 60, 8]), 590);
    slide(r.chips, 0, { from: -r.chips.getBoundingClientRect().bottom - 20, ms: 480, wait: 330, ease: BACK });
    slide(r.x, 0, { from: -110, ms: 480, wait: 380, ease: BACK });
    slide(r.low, 0, { from: window.innerHeight - r.low.getBoundingClientRect().top + 60, ms: 560, wait: 380, ease: BACK });
    // (what's just been won is where you're looking when it opens)
    const won = r.list.querySelector('.fresh');
    if (won) r.list.scrollTop = won.getBoundingClientRect().top - r.list.getBoundingClientRect().top - (r.list.clientHeight - won.offsetHeight) / 2;
    later(() => { setSet(true); st.mode = 'open'; }, 960);
    next(rollUp, 800);
    if (won) later(() => triggerHaptic([26, 40, 12]), 800 + 1370);
    r.room.focus({ preventScroll: true });
    return () => {
      stop('timers');
      stop('roll');
      st.moved.forEach(([x]) => letGo(x));
      st.dark?.cancel();
      paneEl?.removeAttribute('data-cased');
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // (once it's covered, the page isn't drawn)
  useLayoutEffect(() => {
    if (set) st.pane?.setAttribute('data-cased', '');
  }, [set, st]);
  // something else sent you to another page
  useEffect(() => {
    if (!pane.active) onClose();
  }, [pane.active]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- and putting it all back
  const close = useCallback(() => {
    if (st.mode === 'out') return;
    st.mode = 'out';
    stop('timers');
    stop('roll');
    st.pane?.removeAttribute('data-cased');
    triggerHaptic(8);
    const vh = window.innerHeight;
    // the clipboard and the faces go first, while it shuts
    const by = r.page.scrollTop;
    slide(r.low, vh - (r.low.getBoundingClientRect().top - offBy(r.low)) - by + 40, { ms: 330, ease: OUT });
    slide(r.chips, -(r.chips.offsetTop + r.chips.offsetHeight + 24), { ms: 330, ease: OUT });
    slide(r.x, -110, { ms: 300, ease: OUT });
    if (by > 0) r.page.scrollTo({ top: 0, behavior: still() ? 'auto' : 'smooth' });
    const shutIn = offBy(r.shut) < -1 ? rollDown(Math.max(150, (330 * Math.abs(offBy(r.shut))) / r.win.offsetHeight)) : 0;
    next(() => {
      setOn(false);
      setSet(false);
      r.page.scrollTop = 0;
      const el = door.current;
      // up into the sign, the sign back where it hangs, and the page back round it
      slide(r.frame, -r.frame.offsetHeight, { ms: 380, ease: 'cubic-bezier(0.5, 0, 0.3, 1)' });
      const home = el ? el.getBoundingClientRect().top - (r.box.getBoundingClientRect().top - offBy(r.box)) : -160;
      slide(r.box, home, { ms: 560, wait: 60, ease: TRIP });
      const was = new Map(st.moved);
      const now = el ? around(el) : [];
      // (somebody may have started training since: that comes in with the rest)
      now.forEach(([x, y]) => !was.has(x) && hold(x, y));
      st.moved = [...st.moved, ...now.filter(([x]) => !was.has(x))];
      // (in step with the sign, so nothing runs into it)
      st.moved.forEach(([x]) => slide(x, 0, { ms: 560, wait: 60, ease: TRIP }));
      if (st.dark) {
        st.dark.cancel();
        st.dark = st.lamps.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: 160, fill: 'backwards' });
      }
      next(() => triggerHaptic(12), 560);
      next(onClose, 640);
    }, shutIn);
  }, [onClose]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const key = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [close]);

  // ---- pulling the shutter down yourself: by its bar, or by pulling down on the shelves when they're at the top
  useEffect(() => {
    const el = r.win;
    let g = null;
    const start = (x, y, target) => {
      g = null;
      if (st.mode !== 'open' || !st.up) return;
      g = { x, y, bar: Boolean(target.closest('.tc-pull')), on: false, base: 0, seen: [] };
    };
    const move = (x, y, e) => {
      if (!g) return;
      const dy = y - g.y;
      if (!g.on) {
        if (!g.bar && (dy < 0 || Math.abs(x - g.x) > Math.abs(dy) || r.list.scrollTop > 0 || r.page.scrollTop > 0)) {
          if (Math.abs(dy) + Math.abs(x - g.x) > 3) g = null;
          return;
        }
        if (e.cancelable) e.preventDefault();
        if (dy < (g.bar ? 3 : 9)) return;
        Object.assign(g, { on: true, y, base: offBy(r.shut), slat: 0 });
        el.classList.add('pulling');
      }
      if (e.cancelable) e.preventDefault();
      const far = openAt();
      const at = Math.min(0, Math.max(far, g.base + y - g.y));
      hold(r.shut, at);
      const slat = Math.floor((at - far) / 34);
      if (slat !== g.slat) triggerHaptic(4);
      g.slat = slat;
      g.seen.push([y, performance.now()]);
      if (g.seen.length > 5) g.seen.shift();
      if (at === 0) end();
    };
    const end = () => {
      const was = g;
      g = null;
      if (!was?.on) return;
      el.classList.remove('pulling');
      const far = openAt();
      const at = offBy(r.shut);
      const [a, b] = [was.seen[0], was.seen[was.seen.length - 1]];
      const v = a && b[1] - a[1] > 8 && performance.now() - b[1] < 90 ? (b[0] - a[0]) / (b[1] - a[1]) : 0;
      st.dragged = performance.now();
      if (v > 0.5 || (at - far > -far * 0.4 && v > -0.3)) close();
      else slide(r.shut, far, { ms: 420, ease: 'cubic-bezier(0.3, 1.3, 0.5, 1)' });
    };
    const ts = (e) => (e.touches.length === 1 ? start(e.touches[0].clientX, e.touches[0].clientY, e.target) : (g = null));
    const tm = (e) => move(e.touches[0].clientX, e.touches[0].clientY, e);
    const md = (e) => {
      if (e.button || !e.target.closest('.tc-pull')) return;
      start(e.clientX, e.clientY, e.target);
      const mm = (ev) => move(ev.clientX, ev.clientY, ev);
      const mu = () => {
        end();
        window.removeEventListener('mousemove', mm);
        window.removeEventListener('mouseup', mu);
      };
      window.addEventListener('mousemove', mm);
      window.addEventListener('mouseup', mu);
    };
    el.addEventListener('touchstart', ts, { passive: true });
    el.addEventListener('touchmove', tm, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    el.addEventListener('mousedown', md);
    return () => {
      el.removeEventListener('touchstart', ts);
      el.removeEventListener('touchmove', tm);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
      el.removeEventListener('mousedown', md);
    };
  }, [close]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- somebody else's: shut, then open on theirs
  const swap = (uid, chip) => {
    if (st.mode === 'out' || uid === (who || me?.uid)) return;
    chip?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    triggerHaptic(8);
    stop('roll');
    setWho(uid);
    const shut = offBy(r.shut) < -1 ? rollDown(300) : 0;
    next(() => {
      setOn(false);
      setPicked(null);
      setShown(uid);
      setTurn((n) => n + 1);
      r.list.scrollTop = 0;
    }, shut + 20);
    next(rollUp, Math.max(shut + 170, st.mode === 'in' ? 520 : 0));
  };

  // there's more under the edge
  const [more, setMore] = useState(false);
  const look = () => {
    const el = r.list;
    if (el) setMore(el.scrollHeight - el.clientHeight - el.scrollTop > 12);
  };
  useEffect(look, [c, turn, on]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (x, e) => {
    triggerHaptic(8);
    setPicked(picked === x.key ? null : x.key);
    // (its plate swings out underneath: make sure you can see it)
    const row = e.currentTarget.closest('.tc-row');
    if (picked !== x.key) setTimeout(() => {
      const el = r.list;
      const under = el && row.isConnected ? row.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom : 0;
      if (under > 0) el.scrollBy({ top: under + 8, behavior: 'smooth' });
    }, 330);
  };
  const some = [c?.trophies.length && `${c.trophies.length} ${c.trophies.length === 1 ? 'trophy' : 'trophies'}`, c?.medals.length && `${c.medals.length} ${c.medals.length === 1 ? 'medal' : 'medals'}`].filter(Boolean).join(', ');
  if (!c) return null;
  return (
    <Layer>
      <div ref={ref('room')} className={`tc-room ${set ? 'set' : ''}`} role="dialog" aria-modal="true" aria-label="Trophy Case" tabIndex={-1}>
        <div ref={ref('page')} className="wall-page" onScroll={(e) => e.target === e.currentTarget && setLow(e.currentTarget.scrollTop > 26)}>
          <div className="wall-in">
            <div ref={ref('chips')} className="tc-who" role="tablist" aria-label="Whose case">
              {cases.map((x) => (
                <button key={x.uid} role="tab" aria-selected={x.uid === (who || me.uid)} onClick={(e) => swap(x.uid, e.currentTarget)} className={`chip ${x.uid === (who || me.uid) ? 'on' : ''}`}>
                  <FaceIcon uid={x.uid} name={x.name} color={x.avatarColor || AVATAR_COLORS[0]} className="w-7 h-7 text-[10px]" />
                  {x.isMe ? 'You' : first(x.name)}
                </button>
              ))}
            </div>
            <div ref={ref('box')} className={`tc tc-case ${on ? 'up' : ''}`}>
              <Sign lit={on || c.trophies.length + c.medals.length > 0} />
              <div className="tc-drop">
                <div ref={ref('frame')} className="tc-frame">
                  <div ref={ref('win')} className={`tc-in ${more ? 'more' : ''}`} style={{ height: tall }}>
                    <div ref={ref('list')} className="tc-list" onScroll={look}>
                      <Shelves key={turn} of={c} at={260} fresh={c.isMe && !turn ? fresh : []} picked={picked} onPick={pick} />
                    </div>
                    <div ref={ref('shut')} className="tc-shutter">
                      <i className="tc-rail" />
                      <button className="tc-pull" onClick={() => performance.now() - (st.dragged || 0) > 300 && close()} aria-label="Pull the shutter down" />
                    </div>
                  </div>
                  <i className="tc-foot" aria-hidden="true" />
                </div>
              </div>
            </div>
            <div ref={ref('low')} className="tc-low">
              {some && (
                <OnWall as="p" className="w-note tc-count">
                  {some}
                </OnWall>
              )}
              <div key={`p${turn}`}>
                <Placements of={c} />
              </div>
            </div>
          </div>
        </div>
        <button ref={ref('x')} onClick={close} className={`forge-head-btn wall-x ${low ? 'over' : ''}`} aria-label="Close">
          <X className="w-5 h-5" />
        </button>
      </div>
    </Layer>
  );
}
