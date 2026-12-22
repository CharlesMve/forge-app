// ============================================================================
// TODAY: what's next (with today's numbers), your streak and week.
// ============================================================================
import { Flame, Plus, Play, Check, ChevronRight, Trophy, Sparkles, Snowflake, Users, Dumbbell, Zap, Megaphone } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { useCountUp, useMounted } from '../hooks/useCountUp.js';
import { LeagueMini } from './LeagueCard.jsx';
import { LiveTrainingCard } from './LiveTraining.jsx';
import { TabHeader } from './TabHeader.jsx';
import { Haptic } from './Haptic.jsx';
import { DayList } from './workouts/DayList.jsx';
import { monthName } from '../lib/recap.js';
import { FEEL_EMOJI } from './modals/FinishWorkoutModal.jsx';
import { prFigure, prLabel } from '../lib/records.js';
import { countsFull } from '../lib/rules.js';
import { activePause, pauseDaysLeft } from '../lib/trainPlan.js';

// The week: ring, streak, and seven days
function WeekCard({ stats, pause, workouts, onStreak, onCalendar }) {
  const pct = Math.min(1, stats.uniqueWeekDays / Math.max(1, stats.goal));
  const r = 47;
  const circ = 2 * Math.PI * r;
  const mounted = useMounted(80);
  const week = useCountUp(stats.uniqueWeekDays, { duration: 800, delay: 150 });
  const streak = useCountUp(stats.streak, { duration: 1000, delay: 250 });
  const done = pct >= 1;
  const note = pause
    ? `Frozen, ${pauseDaysLeft(pause)} day${pauseDaysLeft(pause) === 1 ? '' : 's'} left`
    : workouts.length === 0
      ? `${stats.allowedRest} rest day${stats.allowedRest === 1 ? '' : 's'} a week`
      : stats.restDaysRemaining > 0
        ? `${stats.restDaysRemaining} rest day${stats.restDaysRemaining === 1 ? '' : 's'} left`
        : stats.streakAliveThisWeek
          ? 'Goal hit'
          : stats.streak > 0
            ? 'No rest days left'
            : 'Starts with your next one';
  return (
    <section className={`rounded-[26px] bg-[#131316] border border-white/[0.07] p-5 space-y-5 ${pause ? 'week-frozen' : ''}`}>
      <div className="flex items-center gap-5">
        <div className="relative w-[112px] h-[112px] flex-shrink-0 flex items-center justify-center" aria-label={`${stats.uniqueWeekDays} of ${stats.goal} workouts this week`}>
          <svg className="w-full h-full -rotate-90" viewBox="0 0 116 116" aria-hidden="true">
            <circle cx="58" cy="58" r={r} strokeWidth="9" fill="none" className="stroke-zinc-800" />
            <circle
              cx="58"
              cy="58"
              r={r}
              strokeWidth="9"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={mounted ? circ - pct * circ : circ}
              className={done ? 'stroke-emerald-500' : 'accent-stroke'}
              style={{ transition: 'stroke-dashoffset 1100ms cubic-bezier(0.22, 1, 0.36, 1) 120ms' }}
            />
          </svg>
          <div className="absolute text-center">
            <p className="text-[27px] font-black leading-none tabular-nums tracking-tight">
              {Math.round(week)}
              <span className="text-zinc-500 font-bold text-[19px]">/{stats.goal}</span>
            </p>
            <p className="text-[13px] text-zinc-400 font-semibold mt-1">this week</p>
          </div>
        </div>
        <button onClick={onStreak} className="flex-1 min-w-0 text-left forge-tap" aria-label={`${stats.streak} day streak. ${note}. Open streak details`}>
          <span className="flex items-center gap-2">
            {pause ? <Snowflake className="w-8 h-8 text-sky-400" /> : <Flame className={`w-8 h-8 accent-text ${stats.streak > 0 ? 'forge-flame' : 'opacity-50'}`} />}
            <b className="text-[42px] font-black leading-none tabular-nums tracking-[-0.04em]">{Math.round(streak)}</b>
          </span>
          <span className="block text-[15px] font-bold mt-1.5">day streak</span>
          <span className={`flex items-center gap-0.5 text-[13.5px] font-semibold mt-0.5 ${pause ? 'text-sky-400' : !stats.restDaysRemaining && !stats.streakAliveThisWeek && stats.streak > 0 ? 'text-amber-400' : 'text-zinc-400'}`}>
            {note} <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
          </span>
        </button>
      </div>
      <button
        onClick={() => {
          triggerHaptic(8);
          onCalendar();
        }}
        className="w-full grid grid-cols-7 gap-1.5 forge-tap"
        aria-label="Open your training calendar"
      >
        {stats.weekStrip.map((d, i) => (
          <span key={d.key} className="flex flex-col items-center gap-1.5">
            <span className={`text-[13px] font-bold ${d.isToday ? 'accent-text' : 'text-zinc-500'}`}>{d.label}</span>
            <span
              className={`week-day ${d.done ? 'done forge-day-done' : d.paused ? 'ice' : d.isToday ? 'today' : d.rest ? 'rest' : ''}`}
              style={d.done ? { animationDelay: `${200 + i * 60}ms` } : undefined}
            >
              {d.done ? <Check className="w-4 h-4 stroke-[3.2]" /> : d.paused ? <Snowflake className="w-4 h-4" /> : d.rest ? <span aria-label="Rest day">💤</span> : null}
            </span>
          </span>
        ))}
      </button>
    </section>
  );
}

// The day: its lifts, and today's number on each
function DayCard({ aw, next, targets, stats, theme, isLight, getExerciseMeta, onStart, onPreview, onShorter }) {
  const card = aw || next;
  const color = `linear-gradient(160deg, ${theme.muted} 0%, ${isLight ? 'rgba(255,255,255,0.97)' : 'rgba(19,19,22,0.96)'} 58%)`;
  return (
    <section className="rounded-[26px] bg-[#131316] border border-white/[0.08] p-5 space-y-4" style={{ backgroundImage: color }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] font-bold accent-text">{aw ? 'In progress' : stats.trainedToday ? 'Next time' : 'Up next'}</p>
          <h2 className="text-[25px] font-extrabold tracking-tight leading-tight text-balance">{card.name}</h2>
          {!aw && next.subtitle && <p className="text-[14.5px] text-zinc-400 font-medium mt-0.5">{next.subtitle}</p>}
        </div>
        {!aw && (
          <button onClick={() => onPreview(next.id)} className="min-h-[44px] -mr-2 -mt-1.5 px-2 text-[14.5px] font-bold text-zinc-400 flex items-center gap-0.5 forge-tap flex-shrink-0">
            Edit <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
      {card.exercises.length > 0 && <DayList exercises={card.exercises} targets={targets} live={Boolean(aw)} getExerciseMeta={getExerciseMeta} />}
      <div className="flex gap-2">
        <button onClick={onStart} className="relative flex-1 min-h-[56px] rounded-[18px] accent-bg font-extrabold text-[17px] flex items-center justify-center gap-2 forge-tap shadow-lg">
          <Play className="w-5 h-5 fill-current" /> {aw ? 'Resume' : 'Start'}
          <Haptic />
        </button>
        {!aw && (
          <button onClick={onShorter} className="min-h-[56px] px-4 rounded-[18px] bg-black/25 day-short font-bold text-[14.5px] flex items-center gap-1.5 forge-tap" aria-label="Build a quick workout instead">
            <Zap className="w-[18px] h-[18px] accent-text" /> Quick
          </button>
        )}
      </div>
    </section>
  );
}

export function TodayTab({
  profile, theme, isLight, stats, workouts, workout, people, weekKey, livePeople, inSquad, isCloudSynced, getExerciseMeta,
  onStart, onFreestyle, onQuick, onPreview, onCreateFirst, onStarter, onStreak, onSettings, onHelp, onNews, freshNews, onSquad, onHistory, onCheer, recapMonth, onRecap,
}) {
  const now = new Date();
  const hour = now.getHours();
  const hello = hour < 5 ? 'Up late' : hour < 12 ? 'Morning' : hour < 18 ? 'Afternoon' : 'Evening';
  const aw = workout.aw;
  const next = stats.nextRoutine;
  const targets = next && !aw ? workout.targetsFor(next) : [];
  const pause = activePause(profile.pauses);
  const last = workouts[0] || null;
  return (
    <div className="flex flex-col">
      <TabHeader
        title="Today"
        onHelp={onHelp}
        actions={[{ icon: Megaphone, label: 'What’s new', onClick: onNews, fresh: freshNews }]}
        icon={Flame}
        fx="flame"
        synced={isCloudSynced}
        eyebrow={
          <>
            <span>{now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</span>
            <span aria-hidden="true">·</span>
            <span>
              {hello}, <b>{(profile.displayName || 'Athlete').split(' ')[0]}</b>
            </span>
          </>
        }
        compactExtra={stats.streak > 0 ? `🔥 ${stats.streak}` : `${stats.uniqueWeekDays}/${stats.goal}`}
        onSettings={onSettings}
      />

      <div className="px-4 pt-2 space-y-4 forge-stagger">
        {recapMonth && (
          <button onClick={() => onRecap(recapMonth)} className="forge-recap-prompt w-full rounded-[26px] p-5 text-left flex items-center justify-between gap-3 forge-tap">
            <span className="min-w-0">
              <span className="text-[14px] font-bold text-white/80 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> Monthly recap
              </span>
              <span className="block text-[22px] font-extrabold tracking-tight mt-0.5 leading-tight">Your {monthName(recapMonth)} is ready</span>
            </span>
            <span className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
              <Play className="w-5 h-5 fill-current" />
            </span>
          </button>
        )}

        <LiveTrainingCard people={livePeople} onCheer={onCheer} compact />

        <div className="today-day">
          {next || aw ? (
            <DayCard aw={aw} next={next} targets={targets} stats={stats} theme={theme} isLight={isLight} getExerciseMeta={getExerciseMeta} onStart={onStart} onPreview={onPreview} onShorter={onQuick} />
          ) : (
            <section className="rounded-[26px] bg-[#131316] border border-white/[0.08] p-5 space-y-3">
              <h2 className="text-[23px] font-extrabold tracking-tight">Set up your week</h2>
              <button onClick={onStarter} className="relative w-full min-h-[56px] rounded-[18px] accent-bg font-extrabold text-[17px] flex items-center justify-center gap-2 forge-tap">
                <Sparkles className="w-5 h-5" /> Pick a ready-made plan
                <Haptic />
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={onCreateFirst} className="min-h-[52px] rounded-[18px] bg-[#1C1C21] font-bold text-[15px] flex items-center justify-center gap-1.5 forge-tap">
                  <Plus className="w-4 h-4 accent-text stroke-[2.6]" /> Build my own
                </button>
                <button onClick={onFreestyle} className="min-h-[52px] rounded-[18px] bg-[#1C1C21] font-bold text-[15px] flex items-center justify-center gap-1.5 forge-tap">
                  <Dumbbell className="w-4 h-4 accent-text" /> Just lift
                </button>
              </div>
            </section>
          )}
        </div>

        <WeekCard stats={stats} pause={pause} workouts={workouts} onStreak={onStreak} onCalendar={onHistory} />

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => {
              triggerHaptic(8);
              onHistory(last);
            }}
            className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 text-left forge-tap flex flex-col"
          >
            <span className="text-[13.5px] font-semibold text-zinc-400 flex items-center justify-between">
              Last workout
              {last?.feel && FEEL_EMOJI[last.feel] && <span className="text-[16px]">{FEEL_EMOJI[last.feel]}</span>}
            </span>
            {last ? (
              <>
                <b className="text-[17px] font-bold leading-snug mt-1 line-clamp-2">{last.name}</b>
                <span className="text-[13.5px] font-semibold text-zinc-400 mt-auto pt-1.5">
                  {last.completedSets} sets, {Math.round((last.durationSec || 0) / 60)} min
                  {!countsFull(last) && <span className="block text-zinc-500">Too short to count</span>}
                </span>
              </>
            ) : (
              <span className="text-[15px] font-semibold text-zinc-400 mt-1">Nothing yet. Your first one lands here.</span>
            )}
          </button>
          {inSquad ? (
            <LeagueMini people={people} weekKey={weekKey} onOpen={onSquad} />
          ) : (
            <button onClick={onSquad} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 text-left forge-tap flex flex-col">
              <Users className="w-6 h-6 accent-text" />
              <b className="text-[17px] font-bold leading-snug mt-2">Bring a friend</b>
              <span className="text-[13.5px] font-semibold text-zinc-400 mt-0.5">Race each other every week</span>
            </button>
          )}
        </div>

        {stats.recentPRs.length > 0 && (
          <section className="space-y-2.5">
            <h2 className="text-[19px] font-extrabold tracking-tight px-1">Latest PRs</h2>
            <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] px-4 py-1.5 pr-rows">
              {stats.recentPRs.map((pr, i) => {
                const f = prFigure(pr, profile.unit);
                return (
                  <div key={`${pr.id || pr.name}-${pr.date}-${i}`} className="flex items-center gap-3 py-3">
                    <Trophy className="w-5 h-5 text-amber-400 flex-shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-bold truncate">{pr.name}</span>
                      <span className="block text-[13px] font-medium text-zinc-400">
                        {prLabel(pr)}, {new Date(pr.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </span>
                    <span className="text-right flex-shrink-0">
                      <b className="block text-[18px] font-black text-amber-400 tabular-nums leading-tight">{f.big}</b>
                      <span className="block text-[12.5px] font-semibold text-zinc-400">{f.small}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
