// ============================================================================
// THE PICTURES IN THE SPLASHES. Each one is a small working model of the real
// thing (the same tab bar, tags, podium and body map), and only moves while its
// card is the one you're looking at.
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown, ArrowUp, Bell, Check, Dumbbell, Flame, Home, Lock, Pencil, Plus, Snowflake, TrendingUp, Trophy, Users, Moon } from 'lucide-react';
import { TabBar } from '../TabBar.jsx';
import { MuscleTags } from '../MuscleTags.jsx';
import { Trophy as Prize, pixel } from '../Hardware.jsx';
import { MiniBody } from '../Body.jsx';
import { Podium } from '../LeagueCard.jsx';
import { Cross, PenStar } from '../ink.jsx';
import { Tube } from '../NeonSign.jsx';
import { creditsOf } from '../../lib/exerciseData.js';
import { LIBRARY_BY_ID } from '../../lib/exerciseLibrary.js';
import { PLATE_SVG } from '../../club/plateIcon.js';
import { MIN_MINUTES, MIN_SETS } from '../../lib/rules.js';
import club from '../../assets/club.webp';
import looks from '../../assets/looks.webp';
import posters from '../../assets/posters.webp';
import yard from '../../assets/yard.webp';
import { dateText } from '../../lib/textFormat.js';
import { filmLift, frameFor, howTo, repAt } from '../../lib/howTo.js';
import { Bend } from '../../lib/glass/bend.jsx';
import { doseText, moveFor } from '../../lib/prep.js';
import { PREP_SORE } from '../../lib/prepLibrary.js';
import { KindIcon } from '../PrepHow.jsx';
import { Pics } from '../DayIcon.jsx';
import { Shelf } from '../Trophies.jsx';

const plate = { __html: PLATE_SVG };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const part = (t, a, b) => ease(Math.max(0, Math.min(1, (t - a) / (b - a))));

// fn(t) every frame, t going 0 → 1 over and over, while it's on show
function useLoop(on, ms, fn) {
  const f = useRef(fn);
  f.current = fn;
  useEffect(() => {
    if (!on) return undefined;
    let raf = 0;
    const t0 = performance.now();
    const step = (now) => {
      f.current((Math.max(0, now - t0) % ms) / ms);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [on, ms]);
}
// a number that goes up each time the card comes round (to play something from the start)
function useReplay(on) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (on) setN((x) => x + 1);
  }, [on]);
  return n;
}
// 0, 1, 2 … n-1, a step every `ms`
function useSteps(on, n, ms) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!on) return undefined;
    setK(0);
    const iv = setInterval(() => setK((x) => (x + 1) % n), ms);
    return () => clearInterval(iv);
  }, [on, n, ms]);
  return k;
}

// ---------------------------------------------------------------- the tab bar, being dragged, then the page being swiped
const TABS = [
  { id: 'today', label: 'Today', icon: Flame, color: '#3B82F6' },
  { id: 'workouts', label: 'Workouts', icon: Dumbbell, color: '#10B981' },
  { id: 'progress', label: 'Progress', icon: TrendingUp, color: '#A78BFA' },
  { id: 'squad', label: 'Squad', icon: Users, color: '#F472B6' },
  { id: 'club', label: 'Club', icon: Home, color: '#FBBF24' },
];
const PAGE = 188; // a little page and its gap
export function SlideArt({ on }) {
  const strip = useRef(null);
  const finger = useRef(null);
  const pager = useMemo(() => {
    const p = { bar: null, pos: 0, bubble: 0, lift: 0, st: 0, setBar: (b) => { p.bar = b; p.place(); }, place: () => p.bar?.draw(p.pos, p.lift, p.st), setLift() {}, grab() {}, drag() {}, release() {} };
    return p;
  }, []);
  const was = useRef(0);
  useLoop(on, 7600, (t) => {
    // hold the drop, drag it to Squad, let go; then swipe the page back twice
    const pos = 3 * part(t, 0.1, 0.42) - 1 * part(t, 0.56, 0.66) - 1 * part(t, 0.72, 0.82) - 1 * part(t, 0.88, 0.98);
    const lift = part(t, 0.03, 0.09) - part(t, 0.42, 0.48);
    pager.st += ((pos - was.current) * 9 - pager.st) * 0.2;
    was.current = pos;
    pager.pos = pos;
    pager.lift = lift;
    pager.place();
    if (strip.current) strip.current.style.transform = `translate3d(${(-pos * PAGE).toFixed(2)}px,0,0)`;
    const el = finger.current;
    if (!el) return;
    if (t < 0.52) {
      const w = el.parentElement.offsetWidth;
      const cell = (Math.min(320, w - 44) - 14) / 5;
      const x = w / 2 - cell * 2.5 + (pos + 0.5) * cell;
      el.style.transform = `translate3d(${x.toFixed(1)}px,226px,0) scale(${(1.25 - 0.25 * lift).toFixed(3)})`;
      el.style.opacity = Math.max(0, lift * 0.95).toFixed(2);
    } else {
      // three flicks across the page
      const k = [0.54, 0.7, 0.86].find((a) => t >= a && t < a + 0.13);
      const q = k === undefined ? 1 : (t - k) / 0.13;
      const w = el.parentElement.offsetWidth;
      el.style.transform = `translate3d(${(w / 2 - 60 + 120 * ease(q)).toFixed(1)}px,120px,0)`;
      el.style.opacity = (k === undefined ? 0 : Math.sin(Math.PI * q) * 0.95).toFixed(2);
    }
  });
  return (
    <div className="a-slide">
      <div className="a-pages" ref={strip}>
        {TABS.map(({ id, label, icon: Icon, color }, i) => (
          <span key={id} className="a-page" style={{ '--c': color }}>
            <span className="a-page-h">
              <i>
                <Icon strokeWidth={2.4} />
              </i>
              <b>{label}</b>
            </span>
            <u style={{ width: ['100%', '100%', '100%', '100%', '100%'][i], height: [30, 40, 26, 36, 42][i] }} />
            <u style={{ width: ['62%', '84%', '100%', '72%', '58%'][i], height: 11 }} />
            <u style={{ width: ['80%', '56%', '64%', '90%', '78%'][i], height: 11 }} />
          </span>
        ))}
      </div>
      <div className="a-bar" inert="" aria-hidden="true">
        <TabBar tabs={TABS} active="" pager={pager} onTap={() => {}} />
      </div>
      <span ref={finger} className="a-finger" />
    </div>
  );
}

// ---------------------------------------------------------------- your numbers are already there
export function NumbersArt() {
  return (
    <div className="a-set">
      <div className="a-set-card">
        <div className="a-set-top">
          <span>
            Set <b>1</b> of 3
          </span>
          <span>
            Last time <b>155 × 7</b>
          </span>
        </div>
        <div className="a-set-boxes">
          <span>
            <small>lbs</small>
            <b className="a-roll">
              <i>155</i>
              <i>160</i>
            </b>
            <em>
              <ArrowUp strokeWidth={3.6} />
            </em>
          </span>
          <span>
            <small>reps</small>
            <b>7</b>
          </span>
        </div>
        <div className="a-set-go">
          <Check strokeWidth={3.4} /> Done
        </div>
      </div>
      <div className="a-feel">
        {[['🪶', 'Easy'], ['👌', 'Just right'], ['🥵', 'Brutal']].map(([e, l], i) => (
          <span key={l} style={{ '--i': i }}>
            <i><Pics>{e}</Pics></i>
            {l}
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- what counts
export function CountsArt({ on }) {
  const rings = useRef([]);
  const nums = useRef([]);
  const box = useRef(null);
  const C = 2 * Math.PI * 42;
  useLoop(on, 5600, (t) => {
    const k = part(t, 0.05, 0.42);
    [MIN_MINUTES, MIN_SETS].forEach((goal, i) => {
      if (rings.current[i]) rings.current[i].style.strokeDashoffset = (C * (1 - k)).toFixed(2);
      if (nums.current[i]) nums.current[i].textContent = String(Math.floor(goal * k + 0.02));
    });
    box.current?.classList.toggle('ok', t > 0.42 && t < 0.97);
  });
  return (
    <div className="a-counts" ref={box}>
      <div className="a-rings">
        {['min', 'sets'].map((l, i) => (
          <span key={l} className="a-ring">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="42" className="t" />
              <circle cx="50" cy="50" r="42" className="f" ref={(el) => (rings.current[i] = el)} strokeDasharray={C} strokeDashoffset={C} />
            </svg>
            <b ref={(el) => (nums.current[i] = el)}>0</b>
            <small>{l}</small>
          </span>
        ))}
      </div>
      <div className="a-gets">
        <span style={{ '--i': 0 }}>
          <Flame className="text-orange-400" strokeWidth={2.4} /> Streak
        </span>
        <span style={{ '--i': 1 }}>
          <i dangerouslySetInnerHTML={plate} /> Plates
        </span>
        <span style={{ '--i': 2 }}>
          <Trophy className="text-amber-400" strokeWidth={2.4} /> League
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the podium (your own squad, when you have one)
const CAST = [
  { uid: 'x1', name: 'Sam', avatarColor: 'bg-sky-400 text-zinc-950', score: 74, place: 2 },
  { uid: 'x2', name: 'You', isMe: true, avatarColor: 'bg-blue-500 text-white', score: 88, place: 1 },
  { uid: 'x3', name: 'Alex', avatarColor: 'bg-amber-400 text-zinc-950', score: 61, place: 3 },
];
export function LeagueArt({ on, people = null }) {
  const n = useReplay(on);
  const rows = useMemo(() => {
    const list = (people || []).slice(0, 3);
    const use = list.length >= 2 ? list.map((p, i) => ({ uid: p.uid, name: p.name, isMe: p.isMe, avatarColor: p.avatarColor, score: [88, 74, 61][i], place: i + 1 })) : [CAST[1], CAST[0], CAST[2]];
    return use;
  }, [people]);
  return (
    <div className="a-podium" key={n}>
      <Podium rows={rows} value={(r) => r.score} sub={(r) => `+${[10, 7, 5][r.place - 1]}`} />
    </div>
  );
}

// ---------------------------------------------------------------- the clubhouse
export function ClubArt() {
  return (
    <div className="a-club">
      <img src={club} alt="" draggable="false" />
    </div>
  );
}

// the yard, greyed out behind its lock, until somebody pays for it
export function YardArt({ on, price }) {
  const k = useSteps(on, 15, 460);
  const open = k > 3;
  return (
    <div className={`a-yard ${open ? 'open' : ''}`}>
      <img className="shut" src={yard} alt="" draggable="false" />
      <img className="lit" src={yard} alt="" draggable="false" />
      <span className="a-ylock">
        <i>
          <Lock strokeWidth={2.2} />
        </i>
        <em>
          <span dangerouslySetInnerHTML={plate} />
          {price.toLocaleString('en-US')}
        </em>
        {(k === 2 || k === 3) && <b className="a-touch" />}
      </span>
    </div>
  );
}

// the same yard with a bar under it: everybody puts some in, and the color comes back into it as it fills up
const CHIPS = [['Dre', 0, 0.16], ['Maya', 1, 0.38], ['You', 2, 0.52], ['Jo', 4, 0.8], ['Lena', 5, 1]];
export function ChipInArt({ on, price }) {
  const k = useSteps(on, 18, 640);
  const n = Math.max(0, Math.min(CHIPS.length, Math.floor(k / 2)));
  const [name, x, got] = n ? CHIPS[n - 1] : ['', 0, 0];
  const put = n ? Math.round(((got - (CHIPS[n - 2]?.[2] || 0)) * price) / 50) * 50 : 0;
  const sum = Math.round((got * price) / 10) * 10;
  return (
    <div className="a-yard a-chip">
      <img className="shut" src={yard} alt="" draggable="false" />
      <img className="lit" src={yard} alt="" draggable="false" style={{ clipPath: `inset(0 ${100 - got * 100}% 0 0)` }} />
      <span className="a-chip-bar">
        <i style={{ width: `${got * 100}%` }} />
        <em>{got === 1 ? 'Unlocked!' : `${sum.toLocaleString('en-US')} of ${price.toLocaleString('en-US')}`}</em>
      </span>
      {n > 0 && k < 13 && (
        <span key={n} className="a-chip-who" style={{ left: `calc(50% - 134px + ${Math.max(52, Math.min(216, got * 268))}px)` }}>
          <i>
            <Person x={x} y={0} k={1} />
          </i>
          <b>{name}</b>
          <u dangerouslySetInnerHTML={plate} />
          {put}
        </span>
      )}
    </div>
  );
}

// five of you in a row, each tossing Plates into the same bar
const TOSS = [[0, 0.2], [4, 0.42], [2, 0.6], [1, 0.8], [5, 1]];
export function TossArt({ on }) {
  const k = useSteps(on, 13, 620);
  const n = Math.max(0, Math.min(TOSS.length, k - 1));
  const got = n ? TOSS[n - 1][1] : 0;
  return (
    <div className="a-toss">
      <span className={`a-toss-bar ${n === TOSS.length ? 'full' : ''}`}>
        <i style={{ width: `${got * 100}%` }} />
      </span>
      <span className="a-toss-row">
        {TOSS.map(([x], i) => (
          <span key={x} className={i < n ? 'in' : ''} style={{ '--d': (2 - i) * 58 + (TOSS[i][1] - 0.5) * 210 }}>
            <Person x={x} y={i === n - 1 || n === TOSS.length ? 1 : 0} k={1.5} />
            <b dangerouslySetInnerHTML={plate} />
          </span>
        ))}
      </span>
    </div>
  );
}

// Plates dropping into a stack, and what they come to
export function GiftArt({ on, n }) {
  const again = useReplay(on);
  return (
    <div className="a-gift" key={again}>
      <span className="a-gift-pile" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => (
          <i key={i} style={{ '--i': i, '--x': [-34, 34, 0, -18, 18, -2, -52, 52, 2][i], '--y': [0, 0, 0, 1, 1, 2, 0, 0, 3][i] }} dangerouslySetInnerHTML={plate} />
        ))}
      </span>
      <b>+{n}</b>
    </div>
  );
}

// ---------------------------------------------------------------- the videos: you, doing the lift
const DEMOS = ['bb-back-squat', 'pullups', 'bb-hip-thrust', 'db-lat-raise'].filter((id) => howTo(id));
export function DemoArt({ on, look }) {
  const [k, setK] = useState(0);
  const id = DEMOS[k % DEMOS.length];
  const [x0, y0, x1, y1] = howTo(id).box;
  const w = x1 - x0;
  const h = y1 - y0;
  const cv = useRef(null);
  const [there, setThere] = useState('');
  useEffect(() => {
    if (!on || !look) return undefined;
    let raf = 0;
    let t0 = 0;
    const { film, stop } = filmLift(id, look, () => setThere(id));
    const step = (now) => {
      raf = requestAnimationFrame(step);
      if (!film.about) return;
      t0 = t0 || now;
      const t = (now - t0) / 1000;
      const img = frameFor(film, repAt(film.about, t));
      const g = cv.current?.getContext('2d');
      if (img && g) {
        g.clearRect(0, 0, w, h);
        g.putImageData(img, -x0, -y0);
      }
      const rep = film.about.loop || film.about.beat.reduce((a, b) => a + b, 0);
      if (t > Math.max(4, rep * 2)) setK((q) => q + 1);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      stop();
    };
  }, [on, id, look]); // eslint-disable-line react-hooks/exhaustive-deps
  const scale = Math.max(1, Math.floor(Math.min(300 / w, 200 / h) * 2) / 2);
  return (
    <div className="a-demo">
      <canvas ref={cv} key={id} width={w} height={h} className={there === id ? 'on' : ''} style={{ width: w * scale, height: h * scale }} />
      <b key={`n${id}`}>{LIBRARY_BY_ID[id]?.name}</b>
    </div>
  );
}

// ---------------------------------------------------------------- the lift collection: a shelf of it, and one more goes up on it
const lift = (id, tier, big, name) => ({ id, ex: LIBRARY_BY_ID[id], tier, big, unit: 'lbs', name });
const ROW = [lift('bb-back-squat', 'Gold', '275', 'Back Squat'), lift('bb-bench', 'Silver', '185', 'Bench Press'), lift('conv-deadlift', 'Bronze', '225', 'Deadlift')];
export function CollectionArt({ on }) {
  const k = useSteps(on, 7, 700);
  return (
    <div className={`a-coll ${k === 3 ? 'new' : ''}`} inert="">
      <Shelf tier="Gold" items={ROW.slice(0, k > 2 ? 3 : 2)} onOpen={() => {}} />
    </div>
  );
}

// ---------------------------------------------------------------- the glass: a page going by under a real piece of it, clear and then frosted
const DAYS_ON = [[1, 2], [3, 3], [5, 1], [8, 2], [9, 3], [12, 2], [15, 3], [17, 2], [19, 3]];
const PILE = [
  // [what, how tall, what's behind the glass while it's there]
  ['cal', 142, 'bright'],
  ['led', 74, 'dark'],
  ['days', 96, 'vivid'],
  ['note', 104, 'bright'],
];
const GAP = 16;
const PILE_H = PILE.reduce((n, [, h]) => n + h + GAP, 0);
// where the page rests: with one thing right in the middle of the glass each time (days, note, calendar, sets)
const BAR = 134;
const RESTS = [2, 3, 0, 1, 2].map((i, n) => {
  const top = PILE.slice(0, i).reduce((a, [, h]) => a + h + GAP, 0);
  return top + PILE[i][1] / 2 + 18 - BAR + (n > 1 ? PILE_H : 0);
});
const DAY_TILES = [['Push', '#3B82F6'], ['Pull', '#8B5CF6'], ['Legs', '#F59E0B']];
const Pile = () => (
  <>
    <div className="paper a-gp-cal inked">
      <div className="a-cal-grid">
        {Array.from({ length: 28 }, (_, i) => {
          const hit = DAYS_ON.find(([d]) => d === i);
          return (
            <span key={i}>
              {i + 1}
              {hit && <Cross press={hit[1]} seed={i} i={0} />}
              {(i === 9 || i === 19) && <PenStar i={i} />}
            </span>
          );
        })}
      </div>
    </div>
    <div className="a-gp-led">
      {[['42:20', 'time'], ['16', 'sets'], ['10.3k', 'lbs']].map(([n, w]) => (
        <span key={w}>
          <b>{n}</b>
          {w}
        </span>
      ))}
    </div>
    <div className="a-gp-days">
      {DAY_TILES.map(([n, c]) => (
        <span key={n} style={{ background: c }}>
          <Dumbbell strokeWidth={2.4} />
          {n}
        </span>
      ))}
    </div>
    <div className="paper a-gp-note">
      Bench <b>185 × 8</b>
      <br />
      Row <b>155 × 10</b>
      <br />
      Squat <b>245 × 6</b>
    </div>
  </>
);
export function GlassArt({ on }) {
  const page = useRef(null);
  const bar = useRef(null);
  const place = useCallback((y, frosted) => {
    const el = bar.current;
    if (!el || !page.current) return;
    page.current.style.transform = `translate3d(0,${(-y).toFixed(2)}px,0)`;
    const kind = frosted ? 'frosted' : 'clear';
    if (el.dataset.glass !== kind) el.dataset.glass = kind;
    // what's written on clear glass goes light or dark with whatever's passing under it, like the real one
    let at = (((y + BAR - 18) % PILE_H) + PILE_H) % PILE_H;
    let ground = 'dark';
    for (const [, h, g] of PILE) {
      if (at < h) {
        ground = g;
        break;
      }
      at -= h + GAP;
      if (at < 0) break;
    }
    const wall = document.querySelector('.forge-shell.forge-light') ? 'bright' : 'dark';
    const next = frosted ? '' : ground === 'dark' && at < 0 ? wall : ground;
    if ((el.dataset.ground || '') !== next) {
      if (next) el.dataset.ground = next;
      else delete el.dataset.ground;
    }
  }, []);
  useEffect(() => place(RESTS[0], false), [place]);
  // four pulls of the thumb, and the glass changes over in the middle of it
  useLoop(on, 11200, (t) => {
    const i = Math.min(3, Math.floor(t * 4));
    const k = 1 - (1 - Math.max(0, Math.min(1, (t * 4 - i - 0.52) / 0.48))) ** 3;
    place((RESTS[i] + (RESTS[i + 1] - RESTS[i]) * k) % PILE_H, t > 0.45);
  });
  return (
    <div className="a-glass">
      <div ref={page} className="a-gp" aria-hidden="true">
        <Pile />
        <Pile />
      </div>
      <span ref={bar} className="glass cap a-gbar" data-glass="clear" aria-hidden="true">
        <Bend />
        {TABS.map(({ id, label, icon: Icon }) => (
          <span key={id} className={id === 'progress' ? 'on' : ''}>
            <Icon strokeWidth={2.2} />
            {label}
          </span>
        ))}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- the monthly recap: its wall of posters, and a flashlight going from one to the next
const WALL_W = 640;
const WALL_H = 701;
const POSTERS = [[0.195, 0.24], [0.507, 0.26], [0.502, 0.7], [0.192, 0.72], [0.5, 0.74], [0.807, 0.7], [0.81, 0.25]];
export function PostersArt({ on }) {
  const wall = useRef(null);
  const light = useRef(null);
  const place = useCallback((t) => {
    if (!wall.current || !light.current) return;
    const n = POSTERS.length;
    const i = Math.floor(t * n) % n;
    const k = part(t * n - i, 0.6, 1);
    const [a, b] = [POSTERS[i], POSTERS[(i + 1) % n]];
    // (a hand's never quite still)
    const x = (a[0] + (b[0] - a[0]) * k) * WALL_W + Math.sin(t * 41) * 5;
    const y = (a[1] + (b[1] - a[1]) * k) * WALL_H + Math.cos(t * 33) * 4 - Math.sin(k * Math.PI) * 16;
    const w = wall.current.parentElement.offsetWidth;
    const h = wall.current.parentElement.offsetHeight;
    const to = (v, view, all) => Math.max(0, Math.min(all - view, v - view / 2));
    const cx = to(WALL_W / 2 + (x - WALL_W / 2) * 0.86, w, WALL_W);
    const cy = to(WALL_H / 2 + (y - WALL_H / 2) * 0.98, h, WALL_H);
    wall.current.style.transform = `translate3d(${(-cx).toFixed(2)}px,${(-cy).toFixed(2)}px,0)`;
    light.current.style.transform = `translate3d(${(x - cx).toFixed(2)}px,${(y - cy).toFixed(2)}px,0)`;
  }, []);
  useEffect(() => place(0), [place]);
  useLoop(on, 15400, place);
  return (
    <div className="a-posters">
      <img ref={wall} src={posters} alt="" draggable="false" width={WALL_W} height={WALL_H} />
      <i ref={light} aria-hidden="true" />
    </div>
  );
}

// ---------------------------------------------------------------- warm-ups: say what's bothering you, and the moves for it come up
const SORE = [['hips', ['leg-swings', 'cossack', 'couch-stretch']], ['back', ['cat-cow', 'bird-dog', 'childs-pose']], ['desk', ['open-book', 'wall-angels', 'chin-tucks']]];
export function WarmArt({ on }) {
  const k = useSteps(on, SORE.length, 2900);
  return (
    <div className="a-warm">
      <span className="a-warm-c">
        {SORE.map(([id], i) => (
          <b key={id} className={i === k ? 'on' : ''}>
            {PREP_SORE.find((x) => x.id === id).name}
          </b>
        ))}
      </span>
      <span key={k} className="a-warm-l">
        {SORE[k][1].map((id, i) => {
          const ex = LIBRARY_BY_ID[id];
          return (
            <span key={id} style={{ '--i': i }}>
              <KindIcon kind={ex.prep.kind} />
              <b>{ex.name}</b>
              <small>{doseText(moveFor(ex, 'warmup'))}</small>
            </span>
          );
        })}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- people from the clubhouse, standing on a sheet of 7 across, 3 down
const Person = ({ x, y, k = 3, className = '' }) => (
  <i className={`a-person ${className}`} style={{ width: 44 * k, height: 66 * k, backgroundImage: `url(${looks})`, backgroundSize: `${308 * k}px ${198 * k}px`, backgroundPosition: `${-44 * k * x}px ${-66 * k * y}px` }} aria-hidden="true" />
);

// a line of new looks going by: the one in the middle steps up, says what's new about it, and flexes
const NEW_LOOKS = ['Swept curls', 'Ringlets', 'Full beard', 'Space buns', 'Eyebrow piercing', 'Pigtail twists', 'Mullet'];
export function LooksArt({ on }) {
  const step = useSteps(on, NEW_LOOKS.length * 4, 420);
  const at = Math.floor(step / 4);
  const n = NEW_LOOKS.length;
  return (
    <div className="a-looks">
      <span className="a-looks-floor" />
      {NEW_LOOKS.map((name, i) => {
        let d = i - at;
        if (d > n / 2) d -= n;
        if (d < -n / 2) d += n;
        const far = Math.abs(d);
        return (
          <span key={name} className={`a-look ${d === 0 ? 'on' : ''}`} style={{ transform: `translate3d(${d * 104 + Math.sign(d) * 14}px,0,0) scale(${d === 0 ? 1 : 0.6667})`, opacity: far > 1 ? 0 : 1, zIndex: 3 - far }}>
            <Person x={i} y={d === 0 && step % 4 > 1 ? 1 : 0} />
          </span>
        );
      })}
      <b key={at} className="a-look-n">{NEW_LOOKS[at]}</b>
    </div>
  );
}

// three saved outfits; a finger goes from one to the next and the whole look changes
const FITS = ['Gym', 'Everyday', 'Going out'];
export function FitsArt({ on }) {
  const k = useSteps(on, 3, 1500);
  return (
    <div className="a-fits">
      {FITS.map((name, i) => (
        <span key={name} className={`a-fit ${i === k ? 'on' : ''}`}>
          <Person x={i} y={2} k={2} />
          <b>{name}</b>
        </span>
      ))}
      <i key={k} className="a-press" style={{ '--x': k }} />
    </div>
  );
}

// ---------------------------------------------------------------- the little marks next to your numbers
const MARKS = [
  { k: 'more', Icon: Plus, name: 'Bench press', was: '160 × 7', now: '160 × 8', says: 'One more rep' },
  { k: 'up', Icon: ArrowUp, name: 'Back squat', was: '245 × 10', now: '255 × 8', says: 'More weight' },
  { k: 'down', Icon: ArrowDown, name: 'Shoulder press', was: '55 × 6', now: '50 × 10', says: 'Lighter, build again' },
];
export function MarksArt() {
  return (
    <div className="a-marks">
      {MARKS.map(({ k, Icon, name, was, now, says }, i) => (
        <span key={k} className="a-mark" style={{ '--i': i }}>
          <span className={`day-trend ${k}`}>
            <Icon strokeWidth={3.2} />
          </span>
          <span className="a-mark-t">
            <b>{name}</b>
            <small>{says}</small>
          </span>
          <span className="a-mark-n">
            <s>{was}</s>
            <b>{now}</b>
          </span>
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- the streak keeps going through rest days
export function StreakArt({ on }) {
  const k = useSteps(on, 10, 520); // 7 days, then a beat to look at it
  const rest = [3, 6];
  const n = 12 + Math.min(k, 7);
  return (
    <div className="a-streak">
      <div className="a-flame">
        <Flame className="forge-flame" strokeWidth={2.2} />
        <b key={n}>{n}</b>
      </div>
      <div className="a-week">
        {'MTWTFSS'.split('').map((l, i) => {
          const done = i < k;
          return (
            <span key={i}>
              <small>{l}</small>
              <i className={`week-day ${done ? (rest.includes(i) ? 'rest' : 'done') : ''}`}>{done ? rest.includes(i) ? <Moon fill="currentColor" strokeWidth={0} /> : <Check strokeWidth={3.4} /> : null}</i>
            </span>
          );
        })}
      </div>
    </div>
  );
}
export function PauseArt() {
  return (
    <div className="a-pause">
      <div className="a-ice">
        <span className="a-ice-hot">
          <Flame strokeWidth={2.2} /> <b>19</b>
        </span>
        <span className="a-ice-cold">
          <Snowflake strokeWidth={2.2} /> <b>19</b>
        </span>
        <u />
      </div>
      <div className="a-ice-week">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <i key={i} className="week-day" style={{ '--i': i }}>
            <Snowflake strokeWidth={2.4} />
          </i>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the wheel
const SLICES = [
  ['💥', '#EC4899', 'Push'], ['🧲', '#3B82F6', 'Pull'], ['🦵', '#F97316', 'Legs'], ['💪', '#10B981', 'Upper'], ['🔥', '#8B5CF6', 'Lower'],
];
export function WheelArt({ on }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!on) return undefined;
    const iv = setInterval(() => setAt((x) => x + 2), 1700);
    return () => clearInterval(iv);
  }, [on]);
  const seg = 360 / SLICES.length;
  const now = SLICES[at % SLICES.length];
  return (
    <div className="a-wheel">
      <span className="a-wheel-tip" />
      <div className="a-disc" style={{ transform: `rotate(${-at * seg}deg)`, background: `conic-gradient(from ${-seg / 2}deg, ${SLICES.map(([, c], i) => `${c} ${i * seg + 0.8}deg ${(i + 1) * seg - 0.8}deg, transparent ${(i + 1) * seg - 0.8}deg ${(i + 1) * seg + 0.8}deg`).join(', ')})` }}>
        {SLICES.map(([e], i) => (
          <i key={e} style={{ transform: `rotate(${i * seg}deg) translateY(-73px)` }}><Pics>{e}</Pics></i>
        ))}
      </div>
      <span className="a-hub" key={at}>
        <i><Pics>{now[0]}</Pics></i>
        <b>{now[2]}</b>
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- main muscle and helpers
const LIFTS = ['bb-bench', 'chinups', 'bb-back-squat'];
export function MusclesArt({ on }) {
  const k = useSteps(on, LIFTS.length, 2600);
  const ex = LIBRARY_BY_ID[LIFTS[k]];
  return (
    <div className="a-muscles">
      <MiniBody muscles={creditsOf(ex)} color="var(--accent)" className="a-body" />
      <div key={ex.id} className="a-lift">
        <b>{ex.name.replace('Barbell ', '')}</b>
        <MuscleTags ex={ex} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the lever
const REELS = [['🦵', 'Leg press', '3 × 10'], ['🧲', 'Cable row', '4 × 8'], ['💪', 'Hammer curl', '3 × 12']];
export function LeverArt() {
  return (
    <div className="a-lever">
      <div className="a-reels">
        {REELS.map(([e, n, s], i) => (
          <span key={n} style={{ '--i': i }}>
            <u>
              <i><Pics>🔥</Pics></i>
              <i><Pics>🎯</Pics></i>
              <i><Pics>⚡</Pics></i>
              <i><Pics>🧲</Pics></i>
              <i><Pics>💥</Pics></i>
            </u>
            <em>
              <i><Pics>{e}</Pics></i>
              <b>{n}</b>
              <small>{s}</small>
            </em>
          </span>
        ))}
      </div>
      <span className="a-arm">
        <i />
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- the sign on the wall
export function SignArt() {
  return (
    <div className="a-sign">
      <span className="sign on" aria-hidden="true">
        <span className="sign-board">
          <i className="bolt tl" />
          <i className="bolt tr" />
          <i className="bolt bl" />
          <i className="bolt br" />
        </span>
        <span className="sign-sheen" />
        <Tube text="Leg day" className="line" />
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- the calendar
const HEAT = '0130012 3121300 2310210 1323100 2100000'.replace(/ /g, '').split('').map(Number);
const STARS = [2, 9, 14, 22, 28];
export function CalendarArt() {
  return (
    <div className="a-cal inked">
      <div className="paper a-cal-page">
        <p className="a-cal-head">{dateText(new Date(), 'en-US', { month: 'long' })}</p>
        <div className="a-cal-grid">
          {HEAT.map((h, i) => (
            <span key={i} className={i === 23 ? 'pick' : ''}>
              {i < 31 ? i + 1 : ''}
              {h > 0 && i < 27 && <Cross press={h} seed={i} i={i} />}
              {STARS.includes(i) && i < 27 && <PenStar i={i + 2} />}
            </span>
          ))}
        </div>
      </div>
      <div className="a-cal-card">
        <span>
          <b>Pull</b>
          <small>58 min, 17 sets</small>
        </span>
        <u>
          <Pencil strokeWidth={2.4} /> Edit
        </u>
      </div>
      <span className="a-tap" />
    </div>
  );
}

// ---------------------------------------------------------------- est. max
export function MaxArt() {
  return (
    <div className="a-max">
      <div className="a-max-from">
        <span>185 × 8</span>
        <i>=</i>
        <b>
          234 <small>× 1</small>
        </b>
      </div>
      <svg viewBox="0 0 300 118" className="a-line" aria-hidden="true">
        <defs>
          <linearGradient id="a-line-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.38" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="fill" d="M10 96 C40 92 50 78 78 80 S122 60 148 62 S196 40 222 42 S264 20 288 18 V118 H10Z" fill="url(#a-line-fill)" />
        <path className="line" pathLength="1" d="M10 96 C40 92 50 78 78 80 S122 60 148 62 S196 40 222 42 S264 20 288 18" />
        <circle className="tip" cx="288" cy="18" r="6.5" />
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------- filling the week
const WEEK_BARS = [['Chest', 0.72], ['Back', 0.84], ['Quads', 0.66]];
export function MapArt({ on }) {
  const k = useSteps(on, 5, 900);
  const full = Math.min(k, 3) / 3;
  return (
    <div className="a-map">
      <MiniBody muscles={{ Chest: full * 9, Back: full * 10, Quads: full * 8, Shoulders: full * 4, Biceps: full * 5, Triceps: full * 5, 'Hamstrings/Glutes': full * 4, x: 10 }} color={k >= 3 ? '#10B981' : 'var(--mm-low)'} className="a-body" />
      <div className="a-bars">
        {WEEK_BARS.map(([m, v]) => (
          <span key={m}>
            <b>{m}</b>
            <u>
              <em />
              <i className={k >= 3 ? 'ok' : ''} style={{ width: `${Math.max(3, v * full * 100)}%` }} />
            </u>
          </span>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- the scale jumps about, the line doesn't
const DOTS = [28, 44, 24, 52, 40, 34, 60, 46, 68, 50, 58, 78, 62, 84, 70, 90, 76];
export function WeightArt() {
  return (
    <div className="a-weight">
      <svg viewBox="0 0 300 130" className="a-line" aria-hidden="true">
        {DOTS.map((y, i) => (
          <circle key={i} className="dot" cx={12 + i * 17.2} cy={y + 14} r="4.2" style={{ '--i': i }} />
        ))}
        <path className="line" pathLength="1" d="M12 46 C60 48 84 54 120 62 S190 76 224 84 S268 92 288 95" />
        <circle className="tip" cx="288" cy="95" r="6.5" />
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------- league points
const POINTS = [['Hit your goal', 40, '#3B82F6'], ['Every day you train', 28, '#10B981'], ['Your usual sets', 33, '#A78BFA'], ['PRs', 15, '#FBBF24']];
export function PointsArt() {
  return (
    <div className="a-points">
      {POINTS.map(([l, n, c], i) => (
        <span key={l} style={{ '--i': i, '--c': c }}>
          <b>{l}</b>
          <em>{n}</em>
          <u>
            <i style={{ width: `${(n / 40) * 100}%` }} />
          </u>
        </span>
      ))}
    </div>
  );
}
const PLACES = [['1st', 10], ['3rd', 5], ['1st', 10], ['2nd', 7]];
export function SeasonArt({ on }) {
  const k = useSteps(on, 7, 720);
  const got = PLACES.slice(0, Math.min(k, 4)).reduce((a, [, p]) => a + p, 0);
  return (
    <div className={`a-season ${k >= 5 ? 'won' : ''}`}>
      <span className="a-prize">
        <Prize season="2027-01" px={pixel(1.7)} glint={k >= 5 ? 200 : null} />
        <b key={got}>{got}</b>
      </span>
      <div className="a-weeks">
        {PLACES.map(([p, n], i) => (
          <span key={i} className={i < k ? 'in' : ''}>
            <small>Week {i + 1}</small>
            <b>{p}</b>
            <em>+{n}</em>
          </span>
        ))}
      </div>
    </div>
  );
}
const TALK = [['😈', 'Sam is taunting you', 'I warm up with your max'], ['🍩', 'Alex is glazing you', 'that last set belongs in a museum'], ['👉', 'Sam nudged you', 'the rack asked where you went']];
export function TalkArt({ on }) {
  const k = useSteps(on, TALK.length, 2700);
  const [e, t, b] = TALK[k];
  return (
    <div className="a-talk">
      <span className="a-lock">
        <small>{dateText(new Date(), 'en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</small>
        <b>9:41</b>
      </span>
      <span key={k} className="a-push">
        <i><Pics>{e}</Pics></i>
        <span>
          <b>{t}</b>
          <small>{b}</small>
        </span>
        <Bell strokeWidth={2.4} />
      </span>
    </div>
  );
}
