import { useState } from 'react';
import { Swords, Crown, HelpCircle, X, Lock, Trophy } from 'lucide-react';
import { AVATAR_COLORS } from '../constants.js';
import { weekEndsIn, duelRecord, pointsPerWorkout } from '../lib/duel.js';
import { useCountUp, useMounted } from '../hooks/useCountUp.js';
import { Sheet } from './Sheet.jsx';
import { triggerHaptic } from '../lib/feedback.js';

const initials = (n) => (n || 'A').slice(0, 2).toUpperCase();

function Avatar({ person, crowned, size = 'w-14 h-14 text-lg' }) {
  return (
    <div className={`relative ${size} rounded-full font-extrabold flex items-center justify-center ${person.avatarColor || AVATAR_COLORS[0]}`}>
      {crowned && <Crown className="forge-crown absolute -top-4 left-1/2 w-6 h-6 text-amber-400 fill-amber-400 drop-shadow" aria-label="Leading" />}
      {initials(person.name)}
    </div>
  );
}

function Score({ value, delay }) {
  const v = useCountUp(value, { duration: 1000, delay });
  return <span className="tabular-nums">{Math.round(v)}</span>;
}

function Breakdown({ duel, align = 'left' }) {
  return (
    <p className={`text-[12px] text-zinc-400 leading-snug ${align === 'right' ? 'text-right' : ''}`}>
      {duel.workouts}/{duel.goal} workouts · {duel.workPct}% sets
      {duel.prCount > 0 ? ` · ${duel.prCount} PR${duel.prCount > 1 ? 's' : ''}` : ''}
    </p>
  );
}

function DuelInfoSheet({ onClose }) {
  return (
    <Sheet onClose={onClose} label="How the duel is scored" className="p-5 pt-6 space-y-4">
      {(close) => (
      <>
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg flex items-center gap-2">
            <Swords className="w-5 h-5 accent-text" /> How the Duel is scored
          </h3>
          <button onClick={close} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="space-y-3 text-sm text-zinc-400 leading-relaxed">
          <p>
            You&apos;re scored against <strong className="text-zinc-100">your own usual week</strong>, not raw weight, so anyone can
            beat anyone.
          </p>
          <div className="space-y-2">
            {[
              ['Show up', 'Up to 70', '50 pts for hitting your weekly goal, bonus for extra days'],
              ['Work', 'Up to 60', '40 pts for matching your usual weekly working sets'],
              ['PRs', 'Up to 20', '5 pts per new personal record'],
            ].map(([t, max, d]) => (
              <div key={t} className="rounded-2xl bg-[#1C1C21] px-3.5 py-2.5">
                <p className="flex justify-between text-zinc-100 font-semibold">
                  {t} <span className="accent-text">{max}</span>
                </p>
                <p className="text-[13px]">{d}</p>
              </div>
            ))}
          </div>
          <p>A normal on-track week is about 90. Weeks run Monday–Sunday; the winner wears the crown all next week.</p>
        </div>
      </>
      )}
    </Sheet>
  );
}

// ============================================================================
// STAKES: everyone writes one idea for what the loser has to do (once a
// week, locked). After the week, the winner picks which one the loser does.
// ============================================================================
const firstOf = (n) => String(n || '').replace(' (Demo)', '').split(' ')[0];
const ideaOwner = (i) => (i.mine ? 'Your idea' : `${firstOf(i.name)}'s idea`);

function IdeaTicket({ idea, fresh }) {
  return (
    <div className={`forge-ticket ${idea.text ? 'set' : 'empty'} ${idea.mine && fresh ? 'mine' : ''}`}>
      <span className="forge-ticket-who">{ideaOwner(idea)}</span>
      {idea.text ? (
        <span className="forge-ticket-text">&ldquo;{idea.text}&rdquo;</span>
      ) : (
        <span className="forge-ticket-text forge-ticket-pending">nothing yet 👀</span>
      )}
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
      <span className="forge-ticket-who">Loser has to…</span>
      <div className="flex gap-2 mt-1.5">
        <input
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value.slice(0, 60));
            setArmed(false);
          }}
          placeholder="buy the post-workout smoothies"
          className="flex-1 min-w-0 bg-[#1C1C21] rounded-xl px-3.5 py-2.5 text-[15px] outline-none accent-focus"
          aria-label="What the loser has to do"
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
          className={`min-h-[44px] px-3.5 rounded-xl font-bold text-[13.5px] flex items-center gap-1.5 forge-tap flex-shrink-0 ${
            armed ? 'bg-rose-500 text-white forge-wiggle' : 'accent-bg'
          } disabled:opacity-40`}
        >
          <Lock className="w-4 h-4" /> {armed ? 'Sure?' : 'Lock in'}
        </button>
      </div>
    </div>
  );
}

// Last week's verdict: pick (if you won), wait (if you lost), or owe
function LastWeek({ last, onPick }) {
  const [armed, setArmed] = useState(null);
  if (last.tied) {
    return <p className="forge-verdict-line">🤝 Last week was a tie, so nobody owes anything.</p>;
  }
  const loserNames = last.losers.length > 2 ? 'everyone else' : last.losers.map((l) => (l.mine ? 'you' : firstOf(l.name))).join(' & ');
  const winnerName = firstOf(last.winner.name);
  if (last.pick) {
    return (
      <div className="forge-ticket set forge-owed">
        <span className="forge-ticket-who">{last.iWon ? `${loserNames} owes you` : `You owe ${winnerName}`}</span>
        <span className="forge-ticket-text">&ldquo;{last.pick}&rdquo;</span>
        <Trophy className="forge-ticket-lock w-3.5 h-3.5" aria-hidden="true" />
      </div>
    );
  }
  if (last.iWon) {
    return (
      <div className="space-y-2">
        <p className="forge-verdict-line">
          👑 You won last week. <b>Pick {loserNames}&apos;s punishment:</b>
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
        <span className="block text-[14px] font-bold text-zinc-100">{winnerName} is picking your punishment…</span>
        <span className="block text-[12.5px] text-zinc-400 leading-snug mt-0.5">
          {last.ideas.map((i) => `“${i.text}”`).join(' or ')}
        </span>
      </span>
    </div>
  );
}

function Stakes({ stakes, onSetIdea, onPickPunishment }) {
  const [fresh, setFresh] = useState(false);
  if (!stakes) return null;
  const { current, last, myIdea } = stakes;
  const others = current.ideas.filter((i) => !i.mine);
  return (
    <div className="forge-stakes space-y-2">
      <div className="flex items-baseline justify-between gap-2 px-0.5">
        <p className="text-[14px] font-extrabold text-zinc-100 flex items-center gap-1.5">
          <span aria-hidden="true">🎲</span> Stakes
        </p>
      </div>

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
      {others.length <= 1
        ? others.map((i) => <IdeaTicket key={i.uid} idea={i} />)
        : others.filter((i) => i.text).map((i) => <IdeaTicket key={i.uid} idea={i} />)}
      {others.length > 1 && others.some((i) => !i.text) && (
        <p className="forge-verdict-line">
          Waiting on{' '}
          {(() => {
            const names = others.filter((i) => !i.text).map((i) => firstOf(i.name));
            return names.length > 3 ? `${names.slice(0, 3).join(', ')} +${names.length - 3}` : names.join(', ');
          })()}{' '}
          👀
        </p>
      )}
    </div>
  );
}

// ============================================================================
// WEEKLY DUEL CARD
// ============================================================================
export function DuelCard({ me, opponents, prevWeekKey, stakes = null, onSetIdea, onPickPunishment, compact = false, onOpen }) {
  const [showInfo, setShowInfo] = useState(false);
  const [allRanks, setAllRanks] = useState(false);
  const mounted = useMounted(150);

  if (opponents.length === 0) {
    if (compact) return null;
    return (
      <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-2">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Swords className="w-5 h-5 accent-text" /> Weekly Duel
        </h2>
        <p className="text-sm text-zinc-400">Join a Squad first.</p>
      </section>
    );
  }

  const rival = opponents.length === 1 ? opponents[0] : null;
  const myScore = me.duel.score;

  // ---------- Compact (Today tab) ----------
  if (compact) {
    const best = [...opponents].sort((a, b) => b.duel.score - a.duel.score)[0];
    const diff = myScore - best.duel.score;
    return (
      <button onClick={onOpen} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 text-left space-y-1.5 forge-tap">
        <p className="text-[13px] font-semibold text-zinc-400 flex items-center gap-1.5">
          <Swords className="w-4 h-4 accent-text" /> Weekly Duel
        </p>
        <p className="text-base font-bold text-zinc-100 tabular-nums">
          You <Score value={myScore} delay={200} /> – <Score value={best.duel.score} delay={260} />
        </p>
        <p className={`text-[13px] font-medium ${diff >= 0 ? 'accent-text' : 'text-zinc-400'}`}>
          {diff > 0 ? `Winning by ${diff} →` : diff < 0 ? `Down ${-diff} · go get it →` : 'Dead even →'}
        </p>
      </button>
    );
  }

  const lastMine = me.history?.[prevWeekKey];
  const lastTheirs = rival?.history?.[prevWeekKey];
  const record = rival ? duelRecord(me.history, rival.history, me.duel.weekKey) : null;
  const ppw = pointsPerWorkout(me.duel.goal);

  return (
    <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4 forge-duel">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <Swords className="w-5 h-5 accent-text" /> Weekly Duel
        </h2>
        <div className="flex items-center gap-1">
          <span className="text-[12px] font-semibold text-zinc-400 tabular-nums">ends in {weekEndsIn()}</span>
          <button
            onClick={() => setShowInfo(true)}
            className="min-w-[36px] min-h-[36px] -mr-2 flex items-center justify-center text-zinc-400 forge-tap"
            aria-label="How the duel is scored"
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {rival ? (
        <>
          {/* Head-to-head */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex flex-col items-center gap-2 text-center min-w-0">
              <Avatar person={me} crowned={myScore > rival.duel.score && myScore > 0} />
              <p className="text-[14px] font-bold text-zinc-100 truncate max-w-full">{me.name}</p>
            </div>
            <div className="forge-vs">VS</div>
            <div className="flex flex-col items-center gap-2 text-center min-w-0">
              <Avatar person={rival} crowned={rival.duel.score > myScore} />
              <p className="text-[14px] font-bold text-zinc-100 truncate max-w-full">{rival.name}</p>
            </div>
          </div>

          <div className="flex items-end justify-between">
            <span className="text-[40px] font-black leading-none accent-text">
              <Score value={myScore} delay={200} />
            </span>
            <span className="text-[40px] font-black leading-none text-zinc-300">
              <Score value={rival.duel.score} delay={280} />
            </span>
          </div>

          {/* Tug-of-war bar */}
          <div className="forge-tug" aria-hidden="true">
            <div
              className="forge-tug-me"
              style={{
                width: mounted
                  ? `${myScore + rival.duel.score > 0 ? Math.min(92, Math.max(8, (myScore / (myScore + rival.duel.score)) * 100)) : 50}%`
                  : '50%',
              }}
            />
            <span className="forge-tug-spark" />
          </div>

          <div className="flex items-start justify-between gap-3">
            <Breakdown duel={me.duel} />
            <Breakdown duel={rival.duel} align="right" />
          </div>

          <p className="text-sm font-semibold text-center text-zinc-200">
            {myScore > rival.duel.score
              ? `You're up by ${myScore - rival.duel.score}. Keep the crown.`
              : myScore < rival.duel.score
              ? `Down ${rival.duel.score - myScore}. One more workout is worth about +${ppw}.`
              : 'Dead even. Next workout takes the lead.'}
          </p>

          {(lastMine !== undefined || lastTheirs !== undefined || (record && record.w + record.l + record.t > 0)) && (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#1C1C21] px-3.5 py-2.5 text-[13px]">
              <span className="flex items-center gap-1.5 text-zinc-300 min-w-0">
                <Trophy className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <span className="truncate">
                  {lastMine === undefined && lastTheirs === undefined
                    ? 'No duel last week'
                    : (lastMine || 0) > (lastTheirs || 0)
                    ? `Last week: you won ${lastMine || 0}–${lastTheirs || 0}`
                    : (lastMine || 0) < (lastTheirs || 0)
                    ? `Last week: ${rival.name.split(' ')[0]} won ${lastTheirs || 0}–${lastMine || 0}`
                    : `Last week: tied ${lastMine || 0}–${lastTheirs || 0}`}
                </span>
              </span>
              {record && record.w + record.l + record.t > 0 && (
                <span className="font-bold text-zinc-100 tabular-nums flex-shrink-0">
                  Record {record.w}–{record.l}
                  {record.t ? `–${record.t}` : ''}
                </span>
              )}
            </div>
          )}
        </>
      ) : (
        /* 3+ people: duel ranking */
        <div className="space-y-2.5">
          {[{ ...me, isMe: true }, ...opponents]
            .sort((a, b) => b.duel.score - a.duel.score || (a.isMe ? -1 : b.isMe ? 1 : 0))
            .map((p, i, all) => ({ ...p, rank: all.findIndex((x) => x.duel.score === p.duel.score) + 1, i }))
            // Big squads: top 5 (plus you) until "Show all"
            .filter((p, i, all) => allRanks || all.length <= 6 || i < 5 || p.isMe)
            .map((p, i) => (
              <div key={p.uid || 'me'} className="flex items-center gap-3 forge-slide-in-left" style={{ animationDelay: `${i * 90}ms` }}>
                <span className="w-5 text-center text-sm font-black text-zinc-400 tabular-nums">{p.rank}</span>
                <Avatar person={p} crowned={p.rank === 1 && p.duel.score > 0} size="w-10 h-10 text-sm" />
                <div className="flex-1 min-w-0">
                  <p className={`text-[15px] font-bold truncate ${p.isMe ? 'accent-text' : 'text-zinc-100'}`}>{p.isMe ? 'You' : p.name}</p>
                  <Breakdown duel={p.duel} />
                </div>
                <span className="text-[22px] font-black tabular-nums text-zinc-100">
                  <Score value={p.duel.score} delay={200 + i * 60} />
                </span>
              </div>
            ))}
          {opponents.length + 1 > 6 && (
            <button onClick={() => setAllRanks(!allRanks)} className="forge-show-all forge-tap">
              {allRanks ? 'Show less' : `Show all ${opponents.length + 1}`}
            </button>
          )}
        </div>
      )}

      {/* Stakes: everyone suggests a punishment; the winner picks one */}
      <Stakes stakes={stakes} onSetIdea={onSetIdea} onPickPunishment={onPickPunishment} />

      {showInfo && <DuelInfoSheet onClose={() => setShowInfo(false)} />}
    </section>
  );
}
