import { useState, useMemo } from 'react';
import {
  Flame,
  Plus,
  Play,
  Check,
  ChevronRight,
  Settings,
  Trophy,
  Sparkles,
  Crown,
  Upload,
  HelpCircle,
} from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { getDateKey } from '../lib/utils.js';

// ============================================================================
// TAB 1: TODAY (IPHONE PRO MAX NATIVE DASHBOARD)
// ============================================================================
export function TodayTab({
  currentUid,
  profile,
  activeTheme,
  isLight,
  stats,
  workouts,
  squadMembers,
  demoRivalEnabled,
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
}) {
  const [selectedHeatDay, setSelectedHeatDay] = useState(null);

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

  const heatmap = useMemo(() => {
    const map = {};
    workouts.forEach((w) => {
      const k = getDateKey(w.date);
      if (!map[k]) map[k] = [];
      map[k].push(w.name);
    });
    const days = [];
    const today = new Date();
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const k = getDateKey(d);
      days.push({ key: k, names: map[k] || [] });
    }
    return days;
  }, [workouts]);

  const rivalWeek =
    squadMembers.length > 1
      ? Math.max(0, ...squadMembers.filter((m) => m.uid !== currentUid).map((m) => m.workoutsCountWeek || 0))
      : demoRivalEnabled
      ? 3
      : null;

  const next = stats.nextRoutine;
  const lastWorkout = workouts[0] || null;

  return (
    <div className="flex flex-col">
      {/* Sticky Safe-Area iOS Header */}
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="sticky top-0 z-20 px-4 pb-3.5 bg-[#09090B]/85 backdrop-blur-xl border-b border-white/[0.06] flex items-end justify-between"
      >
        <div>
          <p className="text-[13px] font-semibold text-zinc-400">
            {greetingWord}, <span className="text-zinc-200">{profile.displayName || 'Athlete'}</span> · {todayFormatted}
          </p>
          <div className="flex items-center gap-2.5 mt-1">
            <h1 className="text-[30px] font-extrabold tracking-tight leading-none text-zinc-50">Today</h1>
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#131316] border border-white/[0.08] text-zinc-400 flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${isCloudSynced ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-500'}`} />
              {isCloudSynced ? 'Live' : 'Local'}
            </span>
          </div>
        </div>
        <button
          onClick={onOpenSettings}
          className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#131316] border border-white/[0.08] text-zinc-300 flex items-center justify-center forge-tap"
          aria-label="Settings"
        >
          <Settings className="w-5 h-5" />
        </button>
      </header>

      <div className="px-4 pt-4 space-y-4 forge-stagger">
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
                  strokeDashoffset={offset}
                  className="accent-stroke transition-all duration-700"
                />
              </svg>
              <div className="absolute text-center">
                <p className="text-[24px] font-extrabold leading-none tabular-nums">
                  {stats.uniqueWeekDays}/{profile.weeklyTarget}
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
                <Flame className="w-7 h-7 accent-text" /> {stats.streak}
              </p>
              <button
                onClick={onOpenStreakInfo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold accent-muted-bg forge-tap"
              >
                {stats.restDaysRemaining > 0
                  ? `${stats.restDaysRemaining} of ${stats.allowedRest} rest ${stats.restDaysRemaining === 1 ? 'day' : 'days'} left`
                  : stats.streakAliveThisWeek
                  ? '0 rest days left this week'
                  : 'Streak reset — start fresh'}
              </button>
            </div>
          </div>

          {/* Interactive Mon–Sun 7-Day Strip */}
          <div className="grid grid-cols-7 gap-1.5 pt-4 border-t border-white/[0.06]">
            {stats.weekStrip.map((d) => (
              <div key={d.key} className="flex flex-col items-center gap-2">
                <span className={`text-[13px] font-semibold ${d.isToday ? 'accent-text' : 'text-zinc-400'}`}>
                  {d.label}
                </span>
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 ${
                    d.done
                      ? 'bg-emerald-500 text-white shadow-sm forge-pop'
                      : d.isToday
                      ? 'border-2 accent-border bg-transparent'
                      : 'bg-[#1C1C21]'
                  }`}
                >
                  {d.done && <Check className="w-4 h-4 stroke-[3]" />}
                </div>
              </div>
            ))}
          </div>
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
              {next && (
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
              {next && (
                <div className="flex flex-wrap gap-2 mt-2.5">
                  {next.warmup.length > 0 && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-black/35 text-zinc-300 border border-white/[0.07]">
                      {next.warmup.length} Warm-Up
                    </span>
                  )}
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-black/35 text-zinc-300 border border-white/[0.07]">
                    {next.exercises.length} Lifts
                  </span>
                  {next.cooldown.length > 0 && (
                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-black/35 text-zinc-300 border border-white/[0.07]">
                      {next.cooldown.length} Cool-Down
                    </span>
                  )}
                </div>
              )}
            </div>

            {next && next.exercises.length > 0 && (
              <div className="space-y-2 pt-1">
                {next.exercises.map((ex, i) => {
                  const meta = getExerciseMeta(ex.id);
                  return (
                    <div key={`${ex.id}-${i}`} className="flex items-center justify-between gap-2 text-[15px]">
                      <span className="text-zinc-200 font-medium truncate">
                        {ex.supersetGroup ? '↳ ' : ''}{meta.name}
                      </span>
                      <span className="text-[13px] font-mono text-zinc-400 flex-shrink-0">
                        {ex.targetSets}×{ex.targetReps}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              onClick={onStartOrResume}
              className="w-full min-h-[54px] rounded-2xl accent-bg font-bold text-base flex items-center justify-center gap-2 forge-tap forge-pulse-cta shadow-lg"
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
              <p className="text-sm text-zinc-400 leading-relaxed">
                Add your own workout days, warm-ups, and stretches—or import a FORGE JSON file anytime.
              </p>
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
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1.5">
            <p className="text-[13px] font-semibold text-zinc-400">Last Session</p>
            {lastWorkout ? (
              <>
                <p className="text-base font-bold text-zinc-100 truncate">{lastWorkout.name}</p>
                <p className="text-[13px] text-zinc-400">
                  {lastWorkout.completedSets} sets · {Math.round((lastWorkout.durationSec || 0) / 60)}m
                </p>
              </>
            ) : (
              <>
                <p className="text-base font-bold text-zinc-100">Ready to lift</p>
                <p className="text-[13px] text-zinc-500">Log your first day</p>
              </>
            )}
          </div>

          <button
            onClick={onGoSquad}
            className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 text-left space-y-1.5 forge-tap"
          >
            <p className="text-[13px] font-semibold text-zinc-400 flex items-center gap-1.5">
              <Crown className="w-4 h-4 accent-text" /> Squad Race
            </p>
            <p className="text-base font-bold text-zinc-100">
              {rivalWeek !== null ? `You ${stats.uniqueWeekDays} – ${rivalWeek}` : 'Invite Friend'}
            </p>
            <p className="text-[13px] accent-text font-medium">
              {rivalWeek !== null ? 'View leaderboard →' : 'Link permanent Squad →'}
            </p>
          </button>
        </div>

        {/* 12-Week Consistency Heatmap */}
        <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-zinc-100">12-Week Consistency</h3>
            <span className="text-[13px] font-semibold text-zinc-400">{workouts.length} sessions</span>
          </div>
          <div className="grid grid-cols-12 gap-1.5">
            {heatmap.map((d) => (
              <button
                key={d.key}
                onClick={() => {
                  triggerHaptic(6);
                  setSelectedHeatDay(selectedHeatDay?.key === d.key ? null : d);
                }}
                className={`aspect-square rounded-[6px] forge-tap ${
                  d.names.length > 0 ? 'accent-bg' : 'bg-[#1C1C21]'
                } ${selectedHeatDay?.key === d.key ? 'ring-2 ring-white scale-110' : ''}`}
                aria-label={d.key}
              />
            ))}
          </div>
          {selectedHeatDay && (
            <p className="text-sm text-zinc-300 pt-1">
              <span className="font-semibold text-zinc-100">{selectedHeatDay.key}:</span>{' '}
              {selectedHeatDay.names.length > 0 ? selectedHeatDay.names.join(', ') : 'Rest day'}
            </p>
          )}
        </section>

        {/* Recent Personal Records */}
        {stats.recentPRs.length > 0 && (
          <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-3">
            <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <Trophy className="w-4 h-4 accent-text" /> Recent Personal Records
            </h3>
            <div className="space-y-2.5">
              {stats.recentPRs.map((pr, idx) => (
                <div key={idx} className="flex items-center justify-between text-[15px]">
                  <span className="text-zinc-200 font-medium truncate pr-2">{pr.name}</span>
                  <span className="text-sm font-bold accent-text tabular-nums flex-shrink-0">
                    {pr.best1RM} {profile.unit} 1RM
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
