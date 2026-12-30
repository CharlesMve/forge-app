// ============================================================================
// THE PICTURES BEHIND THE ?. Each one plays the real thing out, step by step, on
// the same chalkboard, paper and steel as the tab it's about: what to tap, and
// what you get for it.
// ============================================================================
import { ArrowDown, ArrowUp, Camera, Check, ChevronDown, Flame, Plus, Ruler, Trophy, TrendingUp } from 'lucide-react';
import { PLATE_SVG } from '../../club/plateIcon.js';
import { MIN_MINUTES, MIN_SETS } from '../../lib/rules.js';
import { Count } from '../Count.jsx';
import { Pics } from '../DayIcon.jsx';
import { Treadmill } from '../run/Treadmill.jsx';
import { Person, useSteps } from './art.jsx';
import '../../styles/helpart.css';

const plate = { __html: PLATE_SVG };
// a fingertip, on whatever it's inside of (`go`: it taps)
const Tap = ({ go, style }) => <i className={`h-tap ${go ? 'go' : ''}`} style={style} aria-hidden="true" />;

// ---------------------------------------------------------------- say how it felt, and the next one's set
const FEEL = [
  { i: 0, name: 'Back squat', was: '245 × 10', Icon: ArrowUp, k: 'up', now: '255 × 8', says: 'More weight' },
  { i: 1, name: 'Bench press', was: '160 × 7', Icon: Plus, k: 'more', now: '160 × 8', says: 'One more rep' },
  { i: 2, name: 'Shoulder press', was: '55 × 6', Icon: ArrowDown, k: 'down', now: '50 × 10', says: 'Lighter, build again' },
];
export function RateArt({ on }) {
  const k = useSteps(on, 15, 760);
  const it = FEEL[Math.floor(k / 5)];
  const b = k % 5;
  return (
    <div className="h-rate plate" key={it.name}>
      <p>
        <b>{it.name}</b>
        <span>{it.was}</span>
      </p>
      <div className="h-feel">
        {[['🪶', 'Easy'], ['👌', 'Just right'], ['🥵', 'Brutal']].map(([e, l], i) => (
          <span key={l} className={b > 0 && i === it.i ? 'on' : ''}>
            <Pics>{e}</Pics>
            {l}
            {i === it.i && <Tap go={b === 1} />}
          </span>
        ))}
      </div>
      <div className={`h-next ${b >= 2 ? 'in' : ''}`}>
        <span className={`day-trend ${it.k}`}>
          <it.Icon strokeWidth={3.2} />
        </span>
        <span>
          <small>Next time</small>
          {it.says}
        </span>
        <b>{it.now}</b>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- what counts: a workout, or a run
// (`only`: just the run)
export function CountArt({ on, look, accent, only = false }) {
  const k = useSteps(on, only ? 8 : 12, 760);
  const run = only || k >= 6;
  const b = only ? k : k % 6;
  const C = 2 * Math.PI * 42;
  return (
    <div className={`h-count ${b >= 3 ? 'ok' : ''}`}>
      {run ? (
        <div className="h-run" key="run">
          <Treadmill look={look} on={only ? b < 7 : b < 5} accent={accent} scale={1.67} />
          <span className="led">
            <b>{b < 1 ? '0:00' : b < 2 ? '9:30' : b < 3 ? '16:10' : '20:00'}</b>
          </span>
        </div>
      ) : (
        <div className="h-rings" key="lift">
          {[[MIN_SETS, 'sets'], [MIN_MINUTES, 'min']].map(([n, l]) => (
            <span key={l} className="a-ring">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="42" className="t" />
                <circle cx="50" cy="50" r="42" className="f" strokeDasharray={C} strokeDashoffset={b >= 1 ? 0 : C} />
              </svg>
              <b>{b >= 1 ? <Count to={n} duration={1300} /> : 0}</b>
              <small>{l}</small>
            </span>
          ))}
        </div>
      )}
      <div className="h-gets">
        <span style={{ '--i': 0 }}>
          <Flame strokeWidth={2.4} color="#FB923C" /> Streak
        </span>
        <span style={{ '--i': 1 }}>
          <i dangerouslySetInnerHTML={plate} /> Plates
        </span>
        <span style={{ '--i': 2 }}>
          <Trophy strokeWidth={2.4} color="#FBBF24" /> League
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- pick your goals, get a plan. Then switch to another one
const AIMS = [['💪', 'Build muscle'], ['🏋️', 'Get stronger'], ['⚖️', 'Lose weight'], ['🏃', 'Get faster']];
const MADE = [['Upper', '💪', '#3B82F6'], ['Lower', '🦵', '#F97316'], ['Push', '💥', '#EC4899'], ['Pull', '🧲', '#8B5CF6']];
const TRIP = [['Hotel gym', '⚡', '#10B981'], ['Full body', '🔥', '#EAB308']];
export function PlanArt({ on }) {
  const k = useSteps(on, 13, 720);
  const two = k >= 9;
  return (
    <div className="h-plan">
      {k < 4 ? (
        <div className="h-aims" key="aims">
          {AIMS.map(([e, l], i) => (
            <span key={l} className={(i === 0 && k >= 1) || (i === 1 && k >= 2) ? 'on' : ''}>
              <Pics>{e}</Pics> {l}
              {i === 0 && <Tap go={k === 1} />}
              {i === 1 && <Tap go={k === 2} />}
            </span>
          ))}
        </div>
      ) : (
        <div className="h-roll" key="roll">
          <p className="plate">
            <span>
              <small>Plan</small>
              <b key={two ? 'b' : 'a'}>{two ? 'Vacation' : 'Muscle + Strength'}</b>
            </span>
            <i>
              <ChevronDown strokeWidth={2.6} />
              <Tap go={k === 8} />
            </i>
          </p>
          <div className="h-days" key={two ? 'trip' : 'made'}>
            {(two ? TRIP : MADE).map(([n, e, c], i) => (
              <span key={n} style={{ '--c': c, '--i': i }}>
                <u>
                  <Pics>{e}</Pics>
                </u>
                {n}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- do a day enough and it levels up
export function LevelArt({ on }) {
  const k = useSteps(on, 10, 640);
  const n = Math.min(k, 5);
  const up = k >= 6;
  return (
    <div className={`h-level plate ${up ? 'up' : ''}`}>
      <p>
        <b>Upper A</b>
        <u>
          <Pics>💪</Pics>
        </u>
      </p>
      <p className="h-lv">
        <b key={up ? 3 : 2}>{up ? 'Level 3, Grinder' : 'Level 2, Regular'}</b>
        {!up && (
          <span>
            {Math.max(1, 5 - n)} to Grinder <i dangerouslySetInnerHTML={plate} />
            20
          </span>
        )}
      </p>
      <span className="pips">
        {Array.from({ length: up ? 7 : 5 }, (_, i) => (
          <i key={`${up}${i}`} className={!up && i < n ? 'on' : ''} />
        ))}
      </span>
      {up && (
        <em>
          <i dangerouslySetInnerHTML={plate} /> +20
        </em>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- your lifts as pencil marks on a ruler, or as a graph
const TALL = [[190, 84], [205, 118], [225, 152]];
export function TallArt({ on }) {
  const k = useSteps(on, 12, 680);
  const graph = k >= 7;
  const n = Math.min(3, 1 + Math.floor(k / 2));
  return (
    <div className="h-tall">
      <span className="h-ways">
        <i className={graph ? '' : 'on'}>
          <Ruler strokeWidth={2.2} />
        </i>
        <i className={graph ? 'on' : ''}>
          <TrendingUp strokeWidth={2.2} />
          <Tap go={k === 6} />
        </i>
      </span>
      {graph ? (
        <div className="paper h-graph" key="g">
          <b>
            225 <small>lbs</small>
          </b>
          <svg viewBox="0 0 260 110" aria-hidden="true">
            <path pathLength="1" d="M10 92 C40 90 60 84 84 70 S130 62 156 50 S214 22 246 18" />
            {[[10, 92], [84, 70], [156, 50], [246, 18]].map(([x, y], i) => (
              <circle key={x} cx={x} cy={y} r={i === 3 ? 6.5 : 4.5} className={i === 3 ? 'last' : ''} style={{ '--i': i }} />
            ))}
          </svg>
        </div>
      ) : (
        <div className="h-ruler" key="r">
          <Person x={0} y={k >= 4 ? 1 : 0} k={2.5} />
          <u />
          {TALL.slice(0, n).map(([w, y], i) => (
            <span key={w} className={i === n - 1 ? 'top' : ''} style={{ bottom: y }}>
              <s />
              {w}
              {i === n - 1 && <small>lbs</small>}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the scale jumps about, the line doesn't
const DOTS = [20, 38, 16, 46, 32, 28, 52, 38, 60, 44, 52, 72, 56, 78, 64, 82, 70];
export function ScaleArt() {
  return (
    <div className="paper h-graph h-scale">
      <svg viewBox="0 0 300 116" aria-hidden="true">
        {DOTS.map((y, i) => (
          <circle key={i} cx={12 + i * 17.2} cy={y + 10} r="4" className="dot" style={{ '--i': i }} />
        ))}
        <path pathLength="1" d="M12 38 C60 40 84 46 120 54 S190 68 224 76 S268 84 288 87" />
        <circle cx="288" cy="87" r="6.5" className="last" style={{ '--i': 3 }} />
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------- a week's score, added up in chalk
const SCORE = [['Hit your goal', 40], ['Every day you train', 20], ['Your usual sets', 30], ['2 PRs', 10]];
export function ScoreArt({ on }) {
  const k = useSteps(on, 9, 700);
  const n = Math.min(4, k);
  const sum = SCORE.slice(0, n).reduce((a, [, v]) => a + v, 0);
  return (
    <div className="board h-board h-score">
      {SCORE.map(([l, v], i) => (
        <p key={l} className={i < n ? 'in' : ''}>
          <span>{l}</span>
          <b>{v}</b>
        </p>
      ))}
      <p className="sum">
        <span>Your week</span>
        <b key={sum}>{sum}</b>
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- a picture mid-workout: the X goes gold, and it's behind it
const CAM = 'M4 1h5l1 2h2.2v7H.8V3H3z'; // (the one on the real board)
export function GoldArt({ on }) {
  const k = useSteps(on, 11, 720);
  const gold = k >= 3;
  return (
    <div className="h-gold">
      <div className="board h-board">
        <span className="h-xs">
          {'MTWTFSS'.split('').map((l, i) => (
            <i key={i} className={`${i < 2 ? 'x' : ''} ${i === 1 && gold ? 'gold' : ''}`}>
              {l}
              {i === 1 && gold && (
                <svg viewBox="0 0 13 11" aria-hidden="true">
                  <path d={CAM} fill="currentColor" stroke="var(--bd)" strokeWidth="1.6" paintOrder="stroke" />
                  <circle cx="6.5" cy="6.3" r="1.9" fill="var(--bd)" />
                </svg>
              )}
              {i === 1 && <Tap go={k === 4} />}
            </i>
          ))}
        </span>
      </div>
      <span className={`press steel h-cam ${k >= 2 ? 'gone' : ''}`}>
        <Camera strokeWidth={2.2} />
        <Tap go={k === 1} />
      </span>
      {k === 2 && <i className="h-flash" />}
      <figure className={`pola h-pola ${k >= 5 && k < 10 ? 'in' : ''}`}>
        <i className="tape" aria-hidden="true" />
        <span>
          <Person x={5} y={1} k={1.5} />
        </span>
        <figcaption>Leg day</figcaption>
      </figure>
    </div>
  );
}

// ---------------------------------------------------------------- tap anybody, get their page
const CREW = [[4, 'Sam', 88], [1, 'Mia', 74], [6, 'Cole', 61]];
const VERSUS = [['Squat', 0.92, 0.74], ['Bench', 0.7, 0.82]];
export function PersonArt({ on }) {
  const k = useSteps(on, 10, 740);
  const open = k >= 2;
  return (
    <div className="h-who">
      <div className="board h-board h-rows">
        {CREW.map(([x, n, s], i) => (
          <p key={n}>
            <em>{i + 1}</em>
            <Person x={x} y={0} k={0.75} />
            <span>{n}</span>
            <b>{s}</b>
            {i === 0 && <Tap go={k === 1} />}
          </p>
        ))}
      </div>
      <div className={`h-page ${open ? 'in' : ''}`}>
        <Person x={4} y={k >= 5 ? 1 : 0} k={2} />
        <span>
          <b>Sam</b>
          <small>12 day streak</small>
          {VERSUS.map(([n, a, b]) => (
            <span key={n} className="h-vs">
              <em>{n}</em>
              <u style={{ width: open && k >= 3 ? `${a * 100}%` : 0 }} />
              <u className="me" style={{ width: open && k >= 3 ? `${b * 100}%` : 0 }} />
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- more than one squad: tap the name
const SQUADS = [['The boys', [0, 4, 6]], ['Family', [1, 3, 5]]];
export function SquadsArt({ on }) {
  const k = useSteps(on, 10, 760);
  const at = k >= 5 ? 1 : 0;
  const open = k >= 2 && k < 5;
  return (
    <div className="h-squads">
      <p>
        <b key={at}>{SQUADS[at][0]}</b>
        <ChevronDown strokeWidth={2.8} className={open ? 'open' : ''} />
        <Tap go={k === 1} />
      </p>
      <div className="h-crew" key={at}>
        {SQUADS[at][1].map((x, i) => (
          <span key={x} style={{ '--i': i }}>
            <Person x={x} y={0} k={2} />
          </span>
        ))}
      </div>
      <div className={`h-list plate ${open ? 'in' : ''}`}>
        {['The boys', 'Family', 'Work'].map((n, i) => (
          <span key={n}>
            {n}
            {i === at && <Check strokeWidth={3.2} />}
            {i === 1 && <Tap go={k === 4} />}
          </span>
        ))}
      </div>
    </div>
  );
}
