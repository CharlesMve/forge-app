// ============================================================================
// TODAY: what's next on the neon sign (with today's numbers), your streak and week,
// and the board from the Club.
// ============================================================================
import { Flame, Plus, Play, Check, ChevronRight, Sparkles, Snowflake, Users, Dumbbell, Footprints, Zap, Megaphone, Moon } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { useMounted } from '../hooks/useCountUp.js';
import { Count } from './Count.jsx';
import { Roll } from './Roll.jsx';
import { LeagueMini } from './LeagueCard.jsx';
import { LiveTrainingCard } from './LiveTraining.jsx';
import { TabHeader } from './TabHeader.jsx';
import { NeonSign } from './NeonSign.jsx';
import { Haptic } from './Haptic.jsx';
import { DayList } from './workouts/DayList.jsx';
import { RecapCard } from './RecapCard.jsx';
import { FEEL_EMOJI } from './modals/FinishWorkoutModal.jsx';
import { prFigure, prLabel } from '../lib/records.js';
import { countsFull, isRun } from '../lib/rules.js';
import { distText, distUnit, timeText } from '../lib/runs.js';
import { activePause, pauseDaysLeft } from '../lib/trainPlan.js';
import { dateText } from '../lib/textFormat.js';
import { Pics } from './DayIcon.jsx';

// The week: ring, streak, and seven lamps
function WeekCard({ stats, pause, workouts, onStreak, onCalendar }) {
  const pct = Math.min(1, stats.uniqueWeekDays / Math.max(1, stats.goal));
  const r = 47;
  const circ = 2 * Math.PI * r;
  const mounted = useMounted(80);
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
    <section className={`niche p-5 space-y-5 ${pause ? 'week-frozen' : ''}`}>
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
              <Count to={stats.uniqueWeekDays} duration={800} delay={150} />
              <span className="text-zinc-500 font-bold text-[19px]">/{stats.goal}</span>
            </p>
            <p className="text-[13px] text-zinc-400 font-semibold mt-1">this week</p>
          </div>
        </div>
        <button onClick={onStreak} className="flex-1 min-w-0 text-left vexel-tap" aria-label={`${stats.streak} day streak. ${note}. Open streak details`}>
          <span className="flex items-center gap-2.5">
            {pause ? <Snowflake className="w-8 h-8 text-sky-400" /> : <Flame className={`w-8 h-8 accent-text ${stats.streak > 0 ? 'vexel-flame' : 'opacity-50'}`} />}
            <Roll value={stats.streak} />
          </span>
          <span className="block text-[15px] font-bold mt-2">day streak</span>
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
        className="w-full grid grid-cols-7 gap-1.5 vexel-tap"
        aria-label="Open your training calendar"
      >
        {stats.weekStrip.map((d, i) => (
          <span key={d.key} className="flex flex-col items-center gap-2.5 pb-1">
            <span className={`text-[13px] font-bold ${d.isToday ? 'accent-text' : 'text-zinc-500'}`}>{d.label}</span>
            <span
              className={`week-day ${d.done ? 'done vexel-day-done' : d.paused ? 'ice' : d.isToday ? 'today' : d.rest ? 'rest' : ''}`}
              style={d.done ? { animationDelay: `${200 + i * 60}ms` } : undefined}
            >
              {d.done ? <Check className="w-4 h-4 stroke-[3.6]" /> : d.paused ? <Snowflake className="w-4 h-4" /> : d.rest ? <Moon className="w-[15px] h-[15px]" fill="currentColor" strokeWidth={0} aria-label="Rest day" /> : null}
            </span>
          </span>
        ))}
      </button>
    </section>
  );
}

// The day: its lifts, and today's number on each
function DaySign({ aw, next, targets, stats, sound, getExerciseMeta, onStart, onPreview, onShorter, onRun }) {
  const card = aw || next;
  return (
    <NeonSign
      eyebrow={aw ? 'In progress' : stats.trainedToday ? 'Next time' : 'Up next'}
      name={card.name}
      sub={!aw && next.subtitle ? next.subtitle : null}
      dim={!aw && stats.trainedToday}
      sound={sound}
      aside={
        !aw && (
          <button onClick={() => onPreview(next.id)} className="sign-edit vexel-tap">
            Edit <ChevronRight className="w-4 h-4" />
          </button>
        )
      }
    >
      {card.exercises.length > 0 && <DayList exercises={card.exercises} warmup={card.warmup} cooldown={card.cooldown} targets={targets} live={Boolean(aw)} getExerciseMeta={getExerciseMeta} />}
      <div className="sign-go">
        <button onClick={onStart} className="press flex-1 min-h-[54px] font-extrabold text-[17px] flex items-center justify-center gap-2">
          <Play className="w-5 h-5 fill-current" /> {aw ? 'Resume' : 'Start'}
          <Haptic />
        </button>
        {!aw && (
          <button onClick={onShorter} className="press steel min-h-[54px] px-4 font-bold text-[15px] flex items-center gap-1.5" aria-label="Build a quick workout instead">
            <Zap className="w-[18px] h-[18px]" /> Quick
          </button>
        )}
        {!aw && (
          <button onClick={onRun} className="press steel min-h-[54px] px-4 font-bold text-[15px] flex items-center gap-1.5" aria-label="Go for a run instead">
            <Footprints className="w-[18px] h-[18px]" /> Run
          </button>
        )}
      </div>
    </NeonSign>
  );
}

export function TodayTab({
  profile, stats, workouts, workout, people, weekKey, livePeople, inSquad, isCloudSynced, getExerciseMeta,
  onStart, onRun, onFreestyle, onQuick, onPreview, onCreateFirst, onStarter, onStreak, onSettings, onHelp, onNews, freshNews, onSquad, onHistory, onCheer, recapMonth, onRecap, build,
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
            <span>{dateText(now, 'en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</span>
            <span aria-hidden="true">·</span>
            <span>
              {hello}, <b>{(profile.displayName || 'Athlete').split(' ')[0]}</b>
            </span>
          </>
        }
        compactExtra={stats.streak > 0 ? `🔥 ${stats.streak}` : `${stats.uniqueWeekDays}/${stats.goal}`}
        onSettings={onSettings}
      />

      <div className="px-4 pt-2 space-y-4 vexel-stagger">
        {recapMonth && <RecapCard month={recapMonth} profile={profile} build={build} onPlay={onRecap} />}

        <LiveTrainingCard people={livePeople} onCheer={onCheer} compact />

        <div className="today-day">
          {next || aw ? (
            <DaySign aw={aw} next={next} targets={targets} stats={stats} sound={profile.soundEnabled} getExerciseMeta={getExerciseMeta} onStart={onStart} onPreview={onPreview} onShorter={onQuick} onRun={onRun} />
          ) : (
            <NeonSign eyebrow="First things first" name="Set up your week" sound={profile.soundEnabled}>
              <div className="space-y-3 mt-4">
                <button onClick={onStarter} className="press w-full min-h-[54px] font-extrabold text-[17px] flex items-center justify-center gap-2">
                  <Sparkles className="w-5 h-5" /> Pick a plan
                  <Haptic />
                </button>
                <button onClick={onCreateFirst} className="press steel w-full min-h-[50px] font-bold text-[15px] flex items-center justify-center gap-1.5">
                  <Plus className="w-4 h-4 stroke-[2.6]" /> Build my own
                </button>
                <div className="grid grid-cols-2 gap-2.5">
                  <button onClick={onFreestyle} className="press steel min-h-[50px] font-bold text-[15px] flex items-center justify-center gap-1.5">
                    <Dumbbell className="w-4 h-4" /> Just lift
                  </button>
                  <button onClick={onRun} className="press steel min-h-[50px] font-bold text-[15px] flex items-center justify-center gap-1.5">
                    <Footprints className="w-4 h-4" /> Just run
                  </button>
                </div>
              </div>
            </NeonSign>
          )}
        </div>

        <WeekCard stats={stats} pause={pause} workouts={workouts} onStreak={onStreak} onCalendar={onHistory} />

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => {
              triggerHaptic(8);
              onHistory(last);
            }}
            className="paper last-log text-left vexel-tap flex flex-col"
          >
            <i className="tape" aria-hidden="true" />
            <span className="last-log-h">
              Last one
              {last?.feel && FEEL_EMOJI[last.feel] && <span className="text-[17px]"><Pics>{FEEL_EMOJI[last.feel]}</Pics></span>}
            </span>
            {last ? (
              <>
                <b className="line-clamp-2">{last.name}</b>
                <span className="last-log-n">
                  {isRun(last) ? [last.run.mi > 0 ? distText(last.run.mi, distUnit(profile)) : '', timeText(last.run.secs)].filter(Boolean).join(', ') : `${last.completedSets} sets, ${Math.round((last.durationSec || 0) / 60)} min`}
                  {!countsFull(last) && <span className="block">Too short to count</span>}
                </span>
              </>
            ) : (
              <span className="last-log-n">Nothing yet. Your first one lands here.</span>
            )}
          </button>
          {inSquad ? (
            <LeagueMini people={people} weekKey={weekKey} onOpen={onSquad} />
          ) : (
            <button onClick={onSquad} className="niche p-4 text-left vexel-tap flex flex-col">
              <Users className="w-6 h-6 accent-text" />
              <b className="text-[17px] font-bold leading-snug mt-2">Bring a friend</b>
              <span className="text-[13.5px] font-semibold text-zinc-400 mt-0.5">Race each other every week</span>
            </button>
          )}
        </div>

        {stats.recentPRs.length > 0 && (
          <section className="screen mx-[5px] mt-[21px] px-4 pt-3.5 pb-2" aria-label="Latest PRs">
            <h2 className="screen-t mb-1">PR BOARD</h2>
            {stats.recentPRs.map((pr, i) => {
              const f = prFigure(pr, profile.unit);
              return (
                <div key={`${pr.id || pr.name}-${pr.date}-${i}`} className="pr-row">
                  <b>{pr.name}</b>
                  <em>{f.big}</em>
                  <span>
                    {prLabel(pr)}, {dateText(new Date(pr.date), 'en-US', { month: 'short', day: 'numeric' })}
                  </span>
                  <span>{f.small}</span>
                </div>
              );
            })}
          </section>
        )}
      </div>
    </div>
  );
}
