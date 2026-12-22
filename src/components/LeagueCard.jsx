// ============================================================================
// THE SQUAD LEAGUE: this week's podium and everyone's days, or the season so
// far, and what last place has to do. (Scoring lives in lib/league.js.)
// ============================================================================
import { useMemo, useState } from 'react';
import { Trophy, Lock, Snowflake, Crown } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { placeWeek, seasonTable, seasonOf, seasonName, weekEndsIn, pointsPerWorkout } from '../lib/league.js';
import { shiftKey } from '../lib/trainPlan.js';
import { getDateKey } from '../lib/utils.js';
import { AVATAR_COLORS } from '../constants.js';
import { useCountUp } from '../hooks/useCountUp.js';
import { useSticky, FOREVER } from '../hooks/useSticky.js';
import { FaceIcon } from './FaceIcon.jsx';
import { Haptic } from './Haptic.jsx';
import { Segmented } from './ui.jsx';

const first = (n) => String(n || '').split(' ')[0];
const nameOf = (p) => (p.isMe ? 'You' : first(p.name));
const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];

function Count({ value, delay = 0 }) {
  return <>{Math.round(useCountUp(value, { duration: 900, delay }))}</>;
}
const Face = ({ p, className }) => <FaceIcon uid={p.uid} name={p.name} color={p.avatarColor || AVATAR_COLORS[0]} className={className} />;

// ---------------------------------------------------------------- the podium
export function Podium({ rows, value, sub }) {
  const top = rows.filter((r) => !r.out).slice(0, 3);
  // second on the left, first in the middle, third on the right
  const order = top.length >= 3 ? [top[1], top[0], top[2]] : top.length === 2 ? [top[0], top[1]] : top;
  const quiet = top.every((r) => !value(r));
  return (
    <div className={`podium n${order.length} ${quiet ? 'quiet' : ''}`}>
      {order.map((r) => {
        const place = quiet ? 4 : r.place;
        return (
          <div key={r.uid} className={`podium-spot p${Math.min(place, 4)}`}>
            <div className="podium-who">
              {place === 1 && <Crown className="podium-crown" aria-hidden="true" />}
              <Face p={r} className="podium-face" />
              <span className={`podium-name ${r.isMe ? 'accent-text' : ''}`}>{nameOf(r)}</span>
            </div>
            <div className="podium-block">
              <b>
                <Count value={value(r)} delay={240} />
              </b>
              <span>{quiet ? 'no score yet' : sub(r)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// The week in seven dots
function Days({ p, weekKey }) {
  const days = new Set(p.current?.days || []);
  const today = getDateKey(new Date());
  // an older app version only sends how many
  const count = p.current?.days ? null : p.current?.workouts || 0;
  return (
    <span className="lg-days" aria-label={`${p.current?.workouts || 0} days trained this week`}>
      {'MTWTFSS'.split('').map((l, i) => {
        const k = shiftKey(weekKey, i);
        const on = count === null ? days.has(k) : i < count;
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
// STAKES: everyone writes one idea for what last place has to do (once a week,
// locked). After the week, the winner picks which one it is.
// ============================================================================
const ideaOwner = (i) => (i.mine ? 'Your idea' : `${first(i.name)}'s idea`);

function IdeaTicket({ idea, fresh }) {
  return (
    <div className={`forge-ticket ${idea.text ? 'set' : 'empty'} ${idea.mine && fresh ? 'mine' : ''}`}>
      <span className="forge-ticket-who">{ideaOwner(idea)}</span>
      {idea.text ? <span className="forge-ticket-text">&ldquo;{idea.text}&rdquo;</span> : <span className="forge-ticket-text forge-ticket-pending">nothing yet 👀</span>}
      {idea.text && <Lock className="forge-ticket-lock w-3.5 h-3.5" aria-label="Locked for this week" />}
    </div>
  );
}
function IdeaInput({ onSetIdea }) {
  const [draft, setDraft] = useState('');
  const [armed, setArmed] = useState(false);
  const clean = draft.trim();
  return (
    <div className="forge-ticket empty">
      <span className="forge-ticket-who">Last place has to…</span>
      <div className="flex gap-2 mt-1.5">
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value.slice(0, 60));
            setArmed(false);
          }}
          placeholder="buy smoothies"
          className="flex-1 min-w-0 bg-[#1C1C21] rounded-xl px-3.5 py-2.5 text-base outline-none accent-focus"
          aria-label="What last place has to do"
        />
        <button
          disabled={!clean}
          onClick={() => {
            if (!armed) {
              triggerHaptic(8);
              setArmed(true);
              return;
            }
            triggerHaptic([10, 40, 20]);
            onSetIdea?.(clean);
            setDraft('');
            setArmed(false);
          }}
          className={`relative min-h-[46px] px-3.5 rounded-xl font-bold text-[14px] flex items-center gap-1.5 forge-tap flex-shrink-0 ${armed ? 'bg-rose-500 text-white forge-wiggle' : 'accent-bg'} disabled:opacity-40`}
        >
          <Lock className="w-4 h-4" /> {armed ? 'Sure?' : 'Lock in'}
          <Haptic />
        </button>
      </div>
    </div>
  );
}
// Last week: pick (if you won), wait (if you came last), or owe
function LastWeek({ last, onPick }) {
  const [armed, setArmed] = useState(null);
  if (last.tied) return <p className="forge-verdict-line">🤝 Last week was a tie at the top, so nobody owes anything.</p>;
  const losers = last.losers.map((l) => (l.mine ? 'you' : first(l.name))).join(' & ');
  const winner = first(last.winner.name);
  const Losers = losers.charAt(0).toUpperCase() + losers.slice(1);
  if (last.pick) {
    return (
      <div className="forge-ticket set forge-owed">
        <span className="forge-ticket-who">{last.iLost ? `You came last. ${winner} says you have to` : `${Losers} came last and ${last.losers.length > 1 ? 'have' : 'has'} to`}</span>
        <span className="forge-ticket-text">&ldquo;{last.pick}&rdquo;</span>
        <Trophy className="forge-ticket-lock w-3.5 h-3.5" aria-hidden="true" />
      </div>
    );
  }
  if (last.iWon) {
    return (
      <div className="space-y-2">
        <p className="forge-verdict-line">
          👑 You won last week. <b>Pick what {losers} {last.losers.length > 1 ? 'have' : 'has'} to do:</b>
        </p>
        {last.ideas.map((i) => {
          const on = armed === i.text;
          return (
            <button
              key={i.uid}
              onClick={() => {
                if (!on) {
                  triggerHaptic(8);
                  setArmed(i.text);
                  return;
                }
                triggerHaptic([12, 50, 24]);
                onPick?.(i.text);
              }}
              className={`forge-pick ${on ? 'on' : ''} forge-tap`}
            >
              <span className="forge-ticket-who">{ideaOwner(i)}</span>
              <span className="forge-ticket-text">&ldquo;{i.text}&rdquo;</span>
              <span className="forge-pick-cta">{on ? 'Tap again to pick it' : 'Pick'}</span>
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <div className="forge-verdict-wait">
      <span className="forge-verdict-dice" aria-hidden="true">🎲</span>
      <span className="min-w-0">
        <span className="block text-[14.5px] font-bold text-zinc-100">{last.iLost ? `${winner} is picking what you have to do…` : `${winner} is picking what ${losers} ${last.losers.length > 1 ? 'have' : 'has'} to do…`}</span>
        <span className="block text-[13px] text-zinc-400 leading-snug mt-0.5">{last.ideas.map((i) => `“${i.text}”`).join(' or ')}</span>
      </span>
    </div>
  );
}
function Stakes({ stakes, onSetIdea, onPickPunishment }) {
  const [fresh, setFresh] = useState(false);
  if (!stakes) return null;
  const { current, last, myIdea } = stakes;
  const others = current.ideas.filter((i) => !i.mine);
  const waiting = others.filter((i) => !i.text).map((i) => first(i.name));
  return (
    <div className="forge-stakes space-y-2">
      <p className="text-[15px] font-extrabold text-zinc-100 px-0.5">🎲 Last place pays</p>
      {last && <LastWeek last={last} onPick={onPickPunishment} />}
      {last && <p className="forge-verdict-sub">This week</p>}
      {myIdea ? (
        <IdeaTicket idea={current.ideas.find((i) => i.mine)} fresh={fresh} />
      ) : (
        <IdeaInput
          onSetIdea={(t) => {
            setFresh(true);
            onSetIdea?.(t);
          }}
        />
      )}
      {others.length <= 1 ? others.map((i) => <IdeaTicket key={i.uid} idea={i} />) : others.filter((i) => i.text).map((i) => <IdeaTicket key={i.uid} idea={i} />)}
      {others.length > 1 && waiting.length > 0 && <p className="forge-verdict-line">Waiting on {waiting.length > 3 ? `${waiting.slice(0, 3).join(', ')} +${waiting.length - 3}` : waiting.join(', ')} 👀</p>}
    </div>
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

export function LeagueCard({ people, weekKey, stakes, onSetIdea, onPickPunishment }) {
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
  return (
    <section className="rounded-[26px] bg-[#131316] border border-white/[0.07] p-4 pt-5 space-y-4 league">
      <div className="flex items-start justify-between gap-2 px-1">
        <div>
          <h2 className="text-[19px] font-extrabold tracking-tight">Squad league</h2>
          <p className="text-[13.5px] font-semibold text-zinc-400 mt-0.5 tabular-nums">{view === 'week' ? `${weekEndsIn()} left this week` : `${seasonName(season.season, true)} · week ${season.week} of ${season.weeks.length}`}</p>
        </div>
      </div>
      <Segmented value={view} onChange={setView} size="sm" options={[{ value: 'week', label: 'This week' }, { value: 'season', label: seasonName(season.season) === 'Preseason' ? 'Preseason' : 'Season' }]} />

      {view === 'week' ? (
        <div key="w" className="space-y-4">
          <Podium rows={week} value={(r) => r.score} sub={(r) => `+${r.pts}`} />
          <p className="text-[15px] font-bold text-center text-zinc-100 text-balance px-2">{line}</p>
          <div className="space-y-1.5">
            {week.map((r, i) => (
              <div key={r.uid} className={`lg-row ${r.isMe ? 'me' : ''}`} style={{ animationDelay: `${120 + i * 70}ms` }}>
                <span className="lg-place">{r.out ? <Snowflake className="w-4 h-4 text-sky-400" /> : quiet ? '' : r.place}</span>
                <Face p={r} className="w-10 h-10 text-[13px]" />
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-1.5">
                    <b className={`text-[15.5px] font-bold truncate ${r.isMe ? 'accent-text' : 'text-zinc-100'}`}>{nameOf(r)}</b>
                    {r.trophies?.length > 0 && (
                      <span className="lg-trophy" aria-label={`${r.trophies.length} season${r.trophies.length === 1 ? '' : 's'} won`}>
                        <Trophy className="w-3 h-3" /> {r.trophies.length}
                      </span>
                    )}
                    {r.current?.prCount > 0 && <span className="text-[12.5px] font-bold text-amber-400">{r.current.prCount} PR{r.current.prCount === 1 ? '' : 's'}</span>}
                  </span>
                  {r.out ? <span className="text-[13px] font-semibold text-sky-400">On a break</span> : <Days p={r} weekKey={weekKey} />}
                </span>
                {!r.out && (
                  <span className="lg-score">
                    <Count value={r.score} delay={200 + i * 60} />
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div key="s" className="space-y-4">
          <Podium rows={season.rows} value={sum} sub={(r) => (r.wins ? `${r.wins} week${r.wins === 1 ? '' : 's'} won` : 'points')} />
          <div className="space-y-1.5">
            {season.rows.map((r, i) => (
              <div key={r.uid} className={`lg-row ${r.isMe ? 'me' : ''}`} style={{ animationDelay: `${100 + i * 70}ms` }}>
                <span className="lg-place">{sum(r) ? r.place : ''}</span>
                <Face p={r} className="w-10 h-10 text-[13px]" />
                <span className="flex-1 min-w-0">
                  <b className={`block text-[15.5px] font-bold truncate ${r.isMe ? 'accent-text' : 'text-zinc-100'}`}>{nameOf(r)}</b>
                  <span className="lg-weeks" aria-label="Place each week">
                    {r.weeks.map((w) => (
                      <i key={w.key} className={`${w.state} ${w.out ? 'out' : w.place && w.pts ? `p${Math.min(w.place, 4)}` : ''}`}>
                        {w.state === 'later' ? '' : w.out ? '❄' : w.pts ? w.place : '–'}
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
          </div>
          <p className="text-[13.5px] text-zinc-400 text-center leading-snug px-2">{seasonName(season.season) === 'Preseason' ? 'Warming up. The first real season starts Monday, Dec 28, and the winner gets a trophy.' : 'Most points when the month ends wins the season.'}</p>
        </div>
      )}

      <Stakes stakes={stakes} onSetIdea={onSetIdea} onPickPunishment={onPickPunishment} />
    </section>
  );
}

// The league in one glance, for Today
export function LeagueMini({ people, weekKey, onOpen }) {
  const { week, me } = useStandings(people, weekKey);
  if (!me) return null;
  const inIt = week.filter((r) => !r.out);
  const ahead = [...inIt].reverse().find((r) => r.score > me.score);
  const behind = inIt.find((r) => r.score < me.score);
  const quiet = inIt.every((r) => !r.score);
  const line = me.out ? 'On a break' : quiet ? 'Nobody’s trained yet' : ahead ? `${ahead.score - me.score} behind ${first(ahead.name)}` : behind ? `${me.score - behind.score} ahead` : 'Tied for the lead';
  return (
    <button onClick={() => { triggerHaptic(8); onOpen(); }} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 text-left forge-tap flex flex-col">
      <span className="text-[13.5px] font-semibold text-zinc-400">League</span>
      <span className="flex items-baseline gap-1.5 mt-0.5">
        <b className="text-[26px] leading-8 font-black tracking-tight tabular-nums">{me.out ? '❄️' : quiet ? '–' : ORD[me.place]}</b>
        {!me.out && !quiet && <span className="text-[14px] font-bold accent-text tabular-nums">{me.score}</span>}
      </span>
      <span className="text-[13.5px] font-semibold text-zinc-400 truncate">{line}</span>
      <span className="flex mt-auto pt-2.5 lg-mini" aria-hidden="true">
        {week.slice(0, 5).map((r) => (
          <Face key={r.uid} p={r} className={`w-8 h-8 text-[11px] ${!quiet && r.place === 1 && !r.out ? 'first' : ''}`} />
        ))}
      </span>
    </button>
  );
}
