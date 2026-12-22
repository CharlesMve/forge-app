import {
  Flame,
  Plus,
  Play,
  Check,
  ChevronRight,
  Trophy,
  Sparkles,
  Crown,
  Upload,
  HelpCircle,
} from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { useCountUp, useMounted } from '../hooks/useCountUp.js';
import { DuelCard } from './DuelCard.jsx';
import { LiveTrainingCard } from './LiveTraining.jsx';
import { TabHeader } from './TabHeader.jsx';
import { monthName } from '../lib/recap.js';
import { FEEL_EMOJI } from './modals/FinishWorkoutModal.jsx';
import { supersetLayout } from '../lib/supersets.js';

// ============================================================================
// TAB 1: TODAY (IPHONE PRO MAX NATIVE DASHBOARD)
// ============================================================================
export function TodayTab({
  profile,
  activeTheme,
  isLight,
  stats,
  workouts,
  activeWorkout,
  isCloudSynced,
  getExerciseMeta,
  onStartOrResume,
  onPreviewRoutine,
  onCreateFirstRoutine,
  onOpenImport,
  onOpenStreakInfo,
  onOpenSettings,
  onGoSquad,
  duelMe,
  duelOpponents = [],
  livePeople = [],
  onCheer,
  recapPromptMonth,
  onOpenRecap,
  onGoProgress,
}) {
  const now = new Date();
  const hour = now.getHours();
  const greetingWord = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const todayFormatted = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const pct = Math.min(100, Math.round((stats.uniqueWeekDays / Math.max(1, profile.weeklyTarget)) * 100));
  const r = 48;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  // Ring fills and numbers tick up each time you land on Today
  const mounted = useMounted(80);
  const weekCount = useCountUp(stats.uniqueWeekDays, { duration: 800, delay: 150 });
  const streakCount = useCountUp(stats.streak, { duration: 1000, delay: 250 });

  const next = stats.nextRoutine;
  // The hero card: what you're doing right now (with how far you are), or the next day up
  const card = activeWorkout || next;
  const setsLeft = (ex) => {
    const working = (ex.sets || []).filter((s) => s.type !== 'W');
    return { done: working.filter((s) => s.completed).length, total: working.length };
  };
  const lastWorkout = workouts[0] || null;

  return (
    <div className="flex flex-col">
      <TabHeader
        title="Today"
        icon={Flame}
        fx="flame"
        synced={isCloudSynced}
        eyebrow={
          <>
            <span>{todayFormatted}</span>
            <span aria-hidden="true">·</span>
            <span>
              {greetingWord}, <b>{(profile.displayName || 'Athlete').split(' ')[0]}</b> 👋
            </span>
          </>
        }
        compactExtra={stats.streak > 0 ? `🔥 ${stats.streak}` : `${stats.uniqueWeekDays}/${profile.weeklyTarget}`}
        onSettings={onOpenSettings}
      />

      <div className="px-4 pt-2 space-y-4 forge-stagger">
        {/* Monthly recap is ready */}
        {recapPromptMonth && (
          <button
            onClick={() => onOpenRecap(recapPromptMonth)}
            className="forge-recap-prompt w-full rounded-[24px] p-5 text-left flex items-center justify-between gap-3 forge-tap"
          >
            <span className="min-w-0">
              <span className="block text-xs font-bold uppercase tracking-widest text-white/80 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> Monthly Recap
              </span>
              <span className="block text-[22px] font-extrabold tracking-tight mt-1 leading-tight">
                Your {monthName(recapPromptMonth)} is ready
              </span>
            </span>
            <span className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
              <Play className="w-5 h-5 fill-current" />
            </span>
          </button>
        )}

        {/* A squadmate is training right now */}
        <LiveTrainingCard people={livePeople} onCheer={onCheer} compact />

        {/* Hero Weekly Goal & Rest-Day-Aware Streak Card */}
        <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="relative w-[116px] h-[116px] flex-shrink-0 flex items-center justify-center">
              <svg className="w-[116px] h-[116px] -rotate-90" viewBox="0 0 116 116">
                <circle cx="58" cy="58" r={r} strokeWidth="8" fill="none" className="stroke-zinc-800" />
                <circle
                  cx="58"
                  cy="58"
                  r={r}
                  strokeWidth="8"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={mounted ? offset : circ}
                  className={`accent-stroke ${pct > 0 ? 'forge-ring-glow' : ''}`}
                  style={{ transition: 'stroke-dashoffset 1100ms cubic-bezier(0.22, 1, 0.36, 1) 120ms' }}
                />
              </svg>
              <div className="absolute text-center">
                <p className="text-[24px] font-extrabold leading-none tabular-nums">
                  {weekCount}/{profile.weeklyTarget}
                </p>
                <p className="text-xs text-zinc-400 font-medium mt-1">This Week</p>
              </div>
            </div>

            <div className="flex-1 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-zinc-400">Active Streak</span>
                <button
                  onClick={onOpenStreakInfo}
                  className="min-w-[36px] min-h-[36px] -mr-2 flex items-center justify-center text-zinc-400 hover:text-zinc-200 forge-tap"
                  aria-label="How streak works"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[32px] font-extrabold leading-none tabular-nums flex items-center gap-1.5">
                <Flame className={`w-7 h-7 accent-text ${stats.streak > 0 ? 'forge-flame' : ''}`} /> {streakCount}
              </p>
              <button
                onClick={onOpenStreakInfo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold accent-muted-bg forge-tap"
              >
                {workouts.length === 0
                  ? `${stats.allowedRest} rest ${stats.allowedRest === 1 ? 'day' : 'days'} a week`
                  : stats.restDaysRemaining > 0
                  ? `${stats.restDaysRemaining} of ${stats.allowedRest} rest ${stats.restDaysRemaining === 1 ? 'day' : 'days'} left`
                  : stats.streakAliveThisWeek
                  ? '0 rest days left this week'
                  : stats.streak > 0
                  ? 'No rest days left · don’t skip'
                  : 'Streak reset — start fresh'}
              </button>
            </div>
          </div>

          {/* Mon–Sun strip: tap for the full calendar in Progress */}
          <button
            onClick={() => {
              triggerHaptic(8);
              onGoProgress?.();
            }}
            className="w-full grid grid-cols-7 gap-1.5 pt-4 border-t border-white/[0.06] forge-tap"
            aria-label="Open your training calendar"
          >
            {stats.weekStrip.map((d, i) => (
              <div key={d.key} className="flex flex-col items-center gap-2">
                <span className={`text-[13px] font-semibold ${d.isToday ? 'accent-text' : 'text-zinc-400'}`}>
                  {d.label}
                </span>
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 ${
                    d.done
                      ? 'bg-emerald-500 text-white forge-day-done'
                      : d.isToday
                      ? 'border-2 accent-border bg-transparent forge-today-ring'
                      : d.rest
                      ? 'forge-rest-day'
                      : 'bg-[#1C1C21]'
                  }`}
                  style={d.done ? { animationDelay: `${200 + i * 60}ms` } : undefined}
                  title={d.rest ? 'Rest day' : undefined}
                >
                  {d.done && <Check className="w-4 h-4 stroke-[3]" />}
                  {d.rest && <span className="text-[13px] leading-none" aria-label="Rest day">💤</span>}
                </div>
              </div>
            ))}
            <span className="col-span-7 text-[12px] font-semibold text-zinc-500 pt-0.5 flex items-center justify-center gap-1">
              Full history in Progress <ChevronRight className="w-3.5 h-3.5" />
            </span>
          </button>
        </section>

        {/* Hero "Up Next" Workout Card (or Clean Empty-Split Starter Card) */}
        {next || activeWorkout ? (
          <section
            className="rounded-[24px] bg-[#131316] border border-white/[0.08] p-5 space-y-4"
            style={{
              backgroundImage: `linear-gradient(155deg, ${activeTheme.muted} 0%, ${
                isLight ? 'rgba(255,255,255,0.97)' : 'rgba(19,19,22,0.96)'
              } 55%)`,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest accent-text">
                {activeWorkout ? 'In Progress' : 'Up Next'}
              </span>
              {next && !activeWorkout && (
                <button
                  onClick={() => onPreviewRoutine(next.id)}
                  className="min-h-[36px] text-sm font-semibold text-zinc-300 hover:text-white flex items-center gap-1 forge-tap"
                >
                  Edit <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>

            <div>
              <h2 className="text-[22px] font-extrabold tracking-tight text-zinc-50 leading-snug">
                {activeWorkout ? activeWorkout.name : `${next.name}${next.subtitle ? ` — ${next.subtitle}` : ''}`}
              </h2>
              {card && (
                <div className="flex flex-wrap gap-2 mt-2.5">
                  {card.warmup.length > 0 && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-black/35 text-zinc-300 border border-white/[0.07]">
                      {card.warmup.length} Warm-Up
                    </span>
                  )}
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-black/35 text-zinc-300 border border-white/[0.07]">
                    {card.exercises.length} {card.exercises.length === 1 ? 'Lift' : 'Lifts'}
                  </span>
                  {card.cooldown.length > 0 && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-black/35 text-zinc-300 border border-white/[0.07]">
                      {card.cooldown.length} Cool-Down
                    </span>
                  )}
                </div>
              )}
            </div>

            {card && card.exercises.length > 0 && (
              <div className="pt-1">
                {(() => {
                  const layout = supersetLayout(card.exercises);
                  return card.exercises.map((ex, i) => {
                    const meta = getExerciseMeta(ex.id);
                    const ss = layout[i];
                    return (
                      <div
                        key={`${ex.id}-${i}`}
                        className={`relative flex items-center justify-between gap-2 text-[15px] ${ss ? 'pl-3 forge-ss-row' : ''} ${ss?.first ? 'pt-1.5' : ''} ${ss?.last ? 'pb-1.5' : ''} ${ss && !ss.last ? 'pb-1' : 'pb-2'}`}
                        style={ss ? { '--ss': ss.color } : undefined}
                      >
                        {ss && (
                          <span
                            className={`absolute left-0 w-[3px] ${ss.first ? 'top-2.5 rounded-t-full' : 'top-0'} ${ss.last ? 'bottom-2.5 rounded-b-full' : 'bottom-0'}`}
                            style={{ background: ss.color }}
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-zinc-200 font-medium truncate flex items-center gap-2">
                          {ss && (
                            <span className="text-[10.5px] font-black px-1.5 py-[2px] rounded-md text-white flex-shrink-0" style={{ background: ss.color }}>
                              {ss.label}
                            </span>
                          )}
                          <span className="truncate">{meta.name}</span>
                        </span>
                        {activeWorkout ? (
                          <span className={`text-[13px] font-mono flex-shrink-0 ${setsLeft(ex).total > 0 && setsLeft(ex).done === setsLeft(ex).total ? 'text-emerald-500 font-bold' : 'text-zinc-400'}`}>
                            {setsLeft(ex).done}/{setsLeft(ex).total} sets
                          </span>
                        ) : (
                          <span className="text-[13px] font-mono text-zinc-400 flex-shrink-0">
                            {ex.targetSets}×{ex.targetReps}
                          </span>
                        )}
                      </div>
                    );
                  });
                })()}
              </div>
            )}

            <button
              onClick={onStartOrResume}
              className="w-full min-h-[54px] rounded-2xl accent-bg font-bold text-base flex items-center justify-center gap-2 forge-tap forge-pulse-cta forge-shine shadow-lg"
            >
              <Play className="w-5 h-5 fill-current" />
              {activeWorkout ? 'Resume Workout' : 'Start Workout'}
            </button>
          </section>
        ) : (
          <section
            className="rounded-[24px] bg-[#131316] border border-white/[0.08] p-6 space-y-4"
            style={{
              backgroundImage: `linear-gradient(155deg, ${activeTheme.muted} 0%, ${
                isLight ? 'rgba(255,255,255,0.97)' : 'rgba(19,19,22,0.96)'
              } 60%)`,
            }}
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest accent-text">
              <Sparkles className="w-4 h-4" /> Your Blank Canvas
            </div>
            <div className="space-y-1">
              <h2 className="text-[22px] font-extrabold tracking-tight text-zinc-50">Build Your Split</h2>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={onCreateFirstRoutine}
                className="min-h-[50px] rounded-2xl accent-bg font-bold text-sm flex items-center justify-center gap-1.5 forge-tap shadow-md"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" /> Create Day
              </button>
              <button
                onClick={onOpenImport}
                className="min-h-[50px] rounded-2xl bg-[#1C1C21] text-zinc-100 font-bold text-sm flex items-center justify-center gap-1.5 forge-tap"
              >
                <Upload className="w-4 h-4 accent-text" /> Import JSON
              </button>
            </div>
            <button
              onClick={onStartOrResume}
              className="w-full min-h-[44px] rounded-2xl border border-white/10 text-sm font-semibold text-zinc-300 forge-tap"
            >
              Or start an empty Freestyle session →
            </button>
          </section>
        )}

        {/* 2-Column Quick Glance Cards */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => {
              triggerHaptic(8);
              onGoProgress?.();
            }}
            className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1.5 text-left forge-tap"
          >
            <p className="text-[13px] font-semibold text-zinc-400 flex items-center justify-between">
              Last Session
              {lastWorkout?.feel && FEEL_EMOJI[lastWorkout.feel] && <span className="text-[16px] forge-pop-in">{FEEL_EMOJI[lastWorkout.feel]}</span>}
            </p>
            {lastWorkout ? (
              <>
                <p className="text-base font-bold text-zinc-100 truncate">{lastWorkout.name}</p>
                <p className="text-[13px] text-zinc-400">
                  {lastWorkout.completedSets} sets · {Math.round((lastWorkout.durationSec || 0) / 60)}m
                </p>
                <p className="text-[13px] accent-text font-medium">History →</p>
              </>
            ) : (
              <>
                <p className="text-base font-bold text-zinc-100">Ready to lift</p>
                <p className="text-[13px] text-zinc-500">Log your first day</p>
              </>
            )}
          </button>

          {duelMe && duelOpponents.length > 0 ? (
            <DuelCard me={duelMe} opponents={duelOpponents} compact onOpen={onGoSquad} />
          ) : (
            <button
              onClick={onGoSquad}
              className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 text-left space-y-1.5 forge-tap"
            >
              <p className="text-[13px] font-semibold text-zinc-400 flex items-center gap-1.5">
                <Crown className="w-4 h-4 accent-text" /> Weekly Duel
              </p>
              <p className="text-base font-bold text-zinc-100">Invite Friend</p>
              <p className="text-[13px] accent-text font-medium">Link permanent Squad →</p>
            </button>
          )}
        </div>

        {/* Recent Personal Records */}
        {stats.recentPRs.length > 0 && (
          <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-3">
            <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <Trophy className="w-4 h-4 accent-text" /> Recent Personal Records
            </h3>
            <div className="space-y-2">
              {stats.recentPRs.map((pr, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 rounded-2xl bg-[#1C1C21]/70 px-3 py-2.5 forge-list-in relative overflow-hidden forge-pr-row"
                  style={{ animationDelay: `${idx * 70}ms` }}
                >
                  <span className="w-9 h-9 rounded-xl flex items-center justify-center text-[18px] flex-shrink-0 forge-pr-medal" style={{ animationDelay: `${idx * 400}ms` }}>
                    🏆
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] text-zinc-100 font-semibold truncate">{pr.name}</span>
                    <span className="block text-[12px] text-zinc-500">
                      {new Date(pr.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                  </span>
                  <span className="text-right flex-shrink-0">
                    <span className="block text-[16px] font-black text-amber-400 tabular-nums leading-tight">{pr.best1RM}</span>
                    <span className="block text-[11px] font-semibold text-zinc-500">{profile.unit} e1RM</span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
