// ============================================================================
// THE SQUAD LEAGUE: this week's podium and everyone's days on the board, or the
// season so far. (Scoring lives in lib/league.js.)
// ============================================================================
import { useMemo } from 'react';
import { Trophy, Snowflake } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { ordinal, placeWeek, seasonTable, seasonOf, seasonName, weekEndsIn, pointsPerWorkout } from '../lib/league.js';
import { dayFromKey, shiftKey } from '../lib/trainPlan.js';
import { dateText } from '../lib/textFormat.js';
import { getDateKey } from '../lib/utils.js';
import { AVATAR_COLORS } from '../constants.js';
import { useCountUp } from '../hooks/useCountUp.js';
import { useSticky, FOREVER } from '../hooks/useSticky.js';
import { FaceIcon } from './FaceIcon.jsx';
import { Segmented } from './ui.jsx';
import { usePicsHere } from './GymPics.jsx';
import { alivePics } from '../lib/pics.js';
import { BoardPages, PER_BOARD_PAGE } from './BoardPages.jsx';
import { useCutOuts } from './PasteUp.jsx';
import { OnWall } from '../app/Wall.jsx';
import { Pics } from './DayIcon.jsx';

const first = (n) => String(n || '').split(' ')[0];
const nameOf = (p) => (p.isMe ? 'You' : first(p.name));

function Count({ value, delay = 0 }) {
  return <>{Math.round(useCountUp(value, { duration: 900, delay }))}</>;
}
const Face = ({ p, className }) => <FaceIcon uid={p.uid} name={p.name} color={p.avatarColor || AVATAR_COLORS[0]} className={className} />;

// ---------------------------------------------------------------- the podium
// Three plyo boxes on a shelf. `bodies` (uid → { look, build }) puts people's avatars on them; without one it's their face.
const SCALE = 2;
export function Podium({ rows, value, sub, bodies = {}, onPerson = null }) {
  const top = rows.filter((r) => !r.out).slice(0, 3);
  // second on the left, first in the middle, third on the right
  const order = top.length >= 3 ? [top[1], top[0], top[2]] : top.length === 2 ? [top[0], top[1]] : top;
  const quiet = top.every((r) => !value(r));
  const art = useCutOuts(order.map((r) => ({ ...(bodies[r.uid] || { look: null }), ...(!quiet && r.place === 1 ? { pose: 'flex', frame: 2 } : {}) })));
  return (
    <div>
      <div className={`podium n${order.length} ${quiet ? 'quiet' : ''}`} data-one="">
        {order.map((r, i) => {
          const place = quiet ? 4 : r.place;
          const body = art[i];
          return (
            <div key={r.uid} className={`podium-spot p${Math.min(place, 4)}`} onClick={onPerson ? () => onPerson(r.uid) : undefined}>
              <div className="podium-who">
                {place === 1 && (
                  <svg className="podium-crown" viewBox="0 0 17 12" aria-hidden="true">
                    <path fill="#5A3A08" d="M0 2h3v2h2v2h2V3h1V0h1v3h1v3h2V4h2V2h3v10H0z" />
                    <path fill="#F2C14A" d="M1 3h1v2h2v2h4V1h1v6h4V5h2V3h1v8H1z" />
                    <path fill="#FBE39A" d="M1 3h1v2H1zM8 1h1v3H8zM15 3h1v2h-1z" />
                    <path fill="#C23A26" d="M8 8h1v2H8z" />
                  </svg>
                )}
                {body ? (
                  <span className="podium-body overflow-hidden" style={{ position: 'relative', width: (body.r - body.l) * SCALE, height: (body.b - body.t) * SCALE }}>
                    <img src={body.url} alt="" draggable={false} style={{ position: 'absolute', maxWidth: 'none', imageRendering: 'pixelated', width: body.w * SCALE, height: body.h * SCALE, left: -body.l * SCALE, top: -body.t * SCALE }} />
                  </span>
                ) : (
                  <Face p={r} className="podium-face" />
                )}
              </div>
              <div className="plyo" style={{ '--n': i }}>
                <b>
                  <Count value={value(r)} delay={240} />
                </b>
                <span>{nameOf(r)}</span>
                <small>{quiet ? 'no score yet' : sub(r)}</small>
              </div>
            </div>
          );
        })}
      </div>
      <i className="ledge" aria-hidden="true" />
    </div>
  );
}

// The week, struck through as it goes. A day with a gym picture is struck in gold, with a little camera on it: tap it
const CAM = 'M4 1h5l1 2h2.2v7H.8V3H3z';
export function Days({ p, weekKey }) {
  const here = usePicsHere();
  const days = new Set(p.current?.days || []);
  const today = getDateKey(new Date());
  // an older app version only sends how many
  const count = p.current?.days ? null : p.current?.workouts || 0;
  const shots = Object.fromEntries(alivePics(p.pics).map((x) => [x.d, x]));
  return (
    <span className="lg-days" aria-label={`${p.current?.workouts || 0} days trained this week`}>
      {'MTWTFSS'.split('').map((l, i) => {
        const k = shiftKey(weekKey, i);
        const on = count === null ? days.has(k) : i < count;
        const shot = on && count === null && shots[k];
        if (shot && here)
          return (
            <button
              key={i}
              type="button"
              className={`shot ${k === today ? 'today' : ''}`}
              aria-label={`${nameOf(p)}, ${dateText(dayFromKey(k), 'en-US', { weekday: 'long' })}: see the gym picture`}
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic(8);
                here.open({ uid: p.uid, name: nameOf(p), what: shot.n, k: shot.k, at: shot.at });
              }}
              onKeyDown={(e) => e.stopPropagation()}
            >
              {l}
              <svg viewBox="0 0 13 11" aria-hidden="true">
                <path d={CAM} fill="currentColor" stroke="var(--bd)" strokeWidth="1.6" paintOrder="stroke" />
                <circle cx="6.5" cy="6.3" r="1.9" fill="var(--bd)" />
              </svg>
            </button>
          );
        return (
          <i key={i} className={`${on ? 'on' : ''} ${k === today ? 'today' : ''} ${k > today ? 'later' : ''}`}>
            {l}
          </i>
        );
      })}
    </span>
  );
}

// ============================================================================
export function useStandings(people, weekKey) {
  return useMemo(() => {
    const week = placeWeek(people, weekKey);
    const season = seasonTable(people, seasonOf(weekKey), weekKey);
    return { week, season, me: week.find((r) => r.isMe), leader: week.find((r) => !r.out) };
  }, [people, weekKey]);
}

// (a row is somebody: tap it for their page)
const tap = (uid, onPerson) => ({
  role: 'button',
  tabIndex: 0,
  onClick: () => {
    triggerHaptic(8);
    onPerson(uid);
  },
  onKeyDown: (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onPerson(uid)),
});

export function LeagueCard({ people, weekKey, bodies = {}, onPerson }) {
  const [view, setView] = useSticky('league-view', 'week', { ttl: FOREVER });
  const { week, season, me } = useStandings(people, weekKey);
  const inIt = week.filter((r) => !r.out);
  const ahead = me && !me.out ? [...inIt].reverse().find((r) => r.score > me.score) : null;
  const behind = me && !me.out ? inIt.find((r) => r.score < me.score) : null;
  const swing = me ? pointsPerWorkout(me.current?.goal) : 0;
  const quiet = inIt.every((r) => !r.score);
  const line = !me
    ? ''
    : me.out
      ? 'You’re on a break. This week scores your average.'
      : quiet
        ? 'Nobody’s trained yet. First one in takes the lead.'
        : ahead
          ? ahead.score - me.score <= swing
            ? `${ahead.score - me.score} behind ${first(ahead.name)}. One workout does it.`
            : `${ahead.score - me.score} behind ${first(ahead.name)}. A workout is worth about ${swing}.`
          : inIt.filter((r) => r.score === me.score).length > 1
            ? 'Tied for the lead. Next workout takes it.'
            : behind
              ? `You’re up by ${me.score - behind.score}. Keep it that way.`
              : 'You’re in front.';
  const sum = (r) => r.pts + r.live;
  const preseason = seasonName(season.season) === 'Preseason';
  const end = shiftKey(season.weeks.at(-1), 6); // (always a Sunday)
  const ends = end === getDateKey(new Date());
  const lastDay = dateText(dayFromKey(end), 'en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  return (
    <section className="space-y-4">
      <OnWall as="div" className="flex items-end justify-between gap-3 px-1">
        <h2 className="w-head whitespace-nowrap">The league</h2>
        <p className="w-note text-right">{view === 'week' ? `${weekEndsIn()} left` : `week ${season.week} of ${season.weeks.length}`}</p>
      </OnWall>
      <Segmented value={view} onChange={setView} options={[{ value: 'week', label: 'This week' }, { value: 'season', label: preseason ? 'Preseason' : 'Season' }]} />

      {view === 'week' ? (
        <div key="w">
          <Podium rows={week} value={(r) => r.score} sub={(r) => `+${r.pts}`} bodies={bodies} onPerson={onPerson} />
          <div className="board">
            <p className="board-line">{line}</p>
            <BoardPages mine={week.findIndex((r) => r.isMe)}>
            {week.map((r, i) => (
              <div key={r.uid} {...tap(r.uid, onPerson)} aria-label={`${nameOf(r)}. Open their page`} className={`lg-row vexel-tap ${r.isMe ? 'me' : ''}`} style={{ animationDelay: `${120 + (i % PER_BOARD_PAGE) * 70}ms` }}>
                <span className="lg-place">{r.out ? <Snowflake className="w-4 h-4" /> : quiet ? '' : r.place}</span>
                <Face p={r} className="w-10 h-10 text-[13px]" />
                <span className="flex-1 min-w-0">
                  <span className="flex items-baseline gap-2">
                    <b className="lg-name truncate">{nameOf(r)}</b>
                    {r.trophies?.length > 0 && (
                      <span className="lg-trophy" aria-label={`${r.trophies.length} season${r.trophies.length === 1 ? '' : 's'} won`}>
                        <Trophy className="w-3.5 h-3.5" /> {r.trophies.length}
                      </span>
                    )}
                    {r.current?.prCount > 0 && <span className="lg-pr flex-shrink-0">{r.current.prCount} PR{r.current.prCount === 1 ? '' : 's'}</span>}
                  </span>
                  {r.out ? <span className="lg-off">on a break</span> : <Days p={r} weekKey={weekKey} />}
                </span>
                {!r.out && (
                  <span className="lg-score">
                    <Count value={r.score} delay={200 + (i % PER_BOARD_PAGE) * 60} />
                  </span>
                )}
              </div>
            ))}
            </BoardPages>
            <p className="board-foot">First on Sunday night gets a medal and 40 Plates.</p>
            <i className="board-tray" aria-hidden="true" />
          </div>
        </div>
      ) : (
        <div key="s">
          <Podium rows={season.rows} value={sum} sub={(r) => (r.wins ? `${r.wins} week${r.wins === 1 ? '' : 's'} won` : 'points')} bodies={bodies} onPerson={onPerson} />
          <div className="board">
            <BoardPages mine={season.rows.findIndex((r) => r.isMe)}>
            {season.rows.map((r, i) => (
              <div key={r.uid} {...tap(r.uid, onPerson)} aria-label={`${nameOf(r)}. Open their page`} className={`lg-row vexel-tap ${r.isMe ? 'me' : ''}`} style={{ animationDelay: `${100 + (i % PER_BOARD_PAGE) * 70}ms` }}>
                <span className="lg-place">{sum(r) ? r.place : ''}</span>
                <Face p={r} className="w-10 h-10 text-[13px]" />
                <span className="flex-1 min-w-0">
                  <b className="block lg-name truncate">{nameOf(r)}</b>
                  <span className="lg-weeks" aria-label="Place each week">
                    {r.weeks.map((w) => (
                      <i key={w.key} className={`${w.state} ${w.out ? 'out' : w.place && w.pts ? `p${Math.min(w.place, 4)}` : ''}`}>
                        {w.state === 'later' ? '' : w.out ? <Pics>❄️</Pics> : w.pts ? w.place : '–'}
                      </i>
                    ))}
                  </span>
                </span>
                <span className="lg-score">
                  <Count value={r.pts} />
                  {r.live > 0 && <small>+{r.live} now</small>}
                </span>
              </div>
            ))}
            </BoardPages>
            <p className="board-foot">{ends ? 'It ends tonight.' : `It ends ${lastDay}.`} First gets the trophy and 250 Plates.</p>
            <i className="board-tray" aria-hidden="true" />
          </div>
        </div>
      )}
    </section>
  );
}

// The league in one glance, for Today
export function LeagueMini({ people, weekKey, onOpen }) {
  const { week, me } = useStandings(people, weekKey);
  if (!me) return null;
  const top = Math.max(1, ...week.map((r) => (r.out ? 0 : r.score)));
  // five fit: the top of the week, and you wherever you are
  const at = week.findIndex((r) => r.uid === me.uid);
  const rows = at < 5 ? week.slice(0, 5) : [...week.slice(0, 4), week[at]];
  const quiet = week.every((r) => r.out || !r.score);
  const said = me.out ? 'You’re on a break' : quiet ? 'Nobody’s trained yet' : `You’re ${ordinal(me.place)} with ${me.score}`;
  return (
    <button
      onClick={() => {
        triggerHaptic(8);
        onOpen();
      }}
      className="screen m-[5px] px-3 pt-3 pb-2.5 text-left vexel-tap flex flex-col gap-2"
      aria-label={`League this week. ${said}. Open Squad`}
    >
      <span className="screen-t">THIS WEEK</span>
      <span className="flex flex-col gap-[3px]" aria-hidden="true">
        {rows.map((r, i) => (
          <span key={r.uid} className={`wk-row ${r.uid === me.uid ? 'me' : ''} ${r.out ? 'out' : ''}`} style={{ '--c': r.uid === me.uid ? '#FFC95E' : ['#54B9EE', '#EA8BD0', '#7ED8A4', '#A796F2', '#F29A76'][i] }}>
            <span>{r.uid === me.uid ? 'You' : first(r.name)}</span>
            <i style={{ width: `${r.out ? 0 : (r.score / top) * 100}%` }} />
            <span>{r.out ? 'off' : r.score}</span>
          </span>
        ))}
      </span>
    </button>
  );
}
