import { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Scale, TrendingUp } from 'lucide-react';
import { TabHeader } from './TabHeader.jsx';
import { safe1RM } from '../lib/utils.js';
import { useCountUp } from '../hooks/useCountUp.js';
import { useSticky, FOREVER } from '../hooks/useSticky.js';
import { TrainingCalendar } from './TrainingCalendar.jsx';
import { MuscleMap } from './MuscleMap.jsx';

// ============================================================================
// TAB 3: PROGRESS (LARGE IOS METRICS, 44PX CALENDAR, 256PX CHARTS)
// ============================================================================
export function ProgressTab({
  onResumeWorkout,
  calFocus,
  onOpenSettings,
  profile,
  activeTheme,
  isLight,
  stats,
  workouts,
  bodyweightLogs,
  allExercises,
  getExerciseMeta,
  onLogBodyweight,
  onDeleteWorkout,
  recapList = [],
  onOpenRecap,
  updateProfile,
  showToast,
  nextRoutineName,
  onStartNext,
}) {
  // Starts on the lift you've logged most (then remembers what you pick)
  const topLift = useMemo(() => {
    const n = {};
    workouts.forEach((w) => (w.exercises || []).forEach((e) => (n[e.id] = (n[e.id] || 0) + 1)));
    return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] || 'bb-bench';
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [selectedExId, setSelectedExId] = useSticky('progress-lift', topLift, { ttl: FOREVER }); // a preference
  const totalCount = useCountUp(workouts.length, { duration: 900, delay: 100 });
  const streakCount = useCountUp(stats.streak, { duration: 900, delay: 180 });
  const volCount = useCountUp(stats.weekVolume, { duration: 1100, delay: 260 });
  const [bwInput, setBwInput] = useState('');
  const [showBwPrompt, setShowBwPrompt] = useState(false);

  const liftData = useMemo(() => {
    const pts = [];
    [...workouts].reverse().forEach((w) => {
      const ex = (w.exercises || []).find((e) => e.id === selectedExId);
      if (ex?.sets?.length) {
        const best = Math.max(...ex.sets.map((s) => safe1RM(s.weight, s.reps)));
        if (best > 0) {
          pts.push({
            date: new Date(w.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            e1rm: best,
          });
        }
      }
    });
    return pts;
  }, [workouts, selectedExId]);

  const bwChartData = useMemo(
    () =>
      bodyweightLogs.slice(-14).map((b) => ({
        date: new Date(b.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        weight: b.weight,
      })),
    [bodyweightLogs]
  );

  const pr = stats.prMap[selectedExId];
  const latestBw = bodyweightLogs.length > 0 ? bodyweightLogs[bodyweightLogs.length - 1].weight : null;

  return (
    <div className="flex flex-col">
      <TabHeader
        onSettings={onOpenSettings}
        title="Progress"
        icon={TrendingUp}
        fx="chart"
        eyebrow={
          <>
            <span>
              <b>{workouts.length}</b> {workouts.length === 1 ? 'workout' : 'workouts'} logged
            </span>
            {stats.streak > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>🔥 {stats.streak} streak</span>
              </>
            )}
          </>
        }
        compactExtra={`${workouts.length} logged`}
        actions={[{ icon: Scale, label: 'Log bodyweight', text: 'Weigh in', onClick: () => setShowBwPrompt(!showBwPrompt) }]}
      />

      <div className="px-4 pt-2 space-y-4">
        {showBwPrompt && (
          <div className="rounded-[24px] bg-[#131316] border accent-border p-4 flex gap-2.5 forge-fade">
            <input
              type="number"
              inputMode="decimal"
              value={bwInput}
              onChange={(e) => setBwInput(e.target.value)}
              placeholder={`Enter weight (${profile.unit})`}
              className="flex-1 min-w-0 bg-[#1C1C21] rounded-xl px-3.5 py-2.5 text-base outline-none"
            />
            <button
              onClick={() => {
                if (!bwInput) return;
                if (onLogBodyweight(bwInput) === false) return; // (a typo stays there to fix)
                setBwInput('');
                setShowBwPrompt(false);
              }}
              className="min-h-[44px] px-5 rounded-xl accent-bg font-bold text-sm"
            >
              Log
            </button>
          </div>
        )}

        {/* 2x2 Big Metric Cards */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1">
            <p className="text-[13px] font-semibold text-zinc-400">Total Workouts</p>
            <p className="text-[28px] font-extrabold tabular-nums text-zinc-50">{Math.round(totalCount)}</p>
          </div>
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1">
            <p className="text-[13px] font-semibold text-zinc-400">Active Streak</p>
            <p className="text-[28px] font-extrabold tabular-nums accent-text">{Math.round(streakCount)}</p>
          </div>
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1">
            <p className="text-[13px] font-semibold text-zinc-400">Weekly Volume</p>
            <p className="text-[24px] font-extrabold tabular-nums text-zinc-50">
              {volCount > 999 ? `${(volCount / 1000).toFixed(1)}k` : Math.round(volCount)}{' '}
              <span className="text-sm font-semibold text-zinc-400">{profile.unit}</span>
            </p>
          </div>
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1">
            <p className="text-[13px] font-semibold text-zinc-400">Bodyweight</p>
            <p className="text-[24px] font-extrabold tabular-nums text-zinc-50">
              {latestBw ? latestBw : '—'}{' '}
              <span className="text-sm font-semibold text-zinc-400">{latestBw ? profile.unit : ''}</span>
            </p>
          </div>
        </div>

        {/* Training Calendar: month ⇄ year, every session, recaps */}
        <TrainingCalendar
          workouts={workouts}
          profile={profile}
          getExerciseMeta={getExerciseMeta}
          onDeleteWorkout={onDeleteWorkout}
          recapList={recapList}
          onOpenRecap={onOpenRecap}
          nextRoutineName={nextRoutineName}
          onStartNext={onStartNext}
          onResumeWorkout={onResumeWorkout}
          focus={calFocus}
        />

        {/* Muscle Map: flexible weekly goals */}
        <MuscleMap
          workouts={workouts}
          profile={profile}
          getExerciseMeta={getExerciseMeta}
          updateProfile={updateProfile}
          showToast={showToast}
        />

        {/* Tall Estimated 1RM Progression Chart (256px, 13px Ticks) */}
        <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-zinc-100">Est. 1RM Trend</h2>
              {pr && (
                <span className="text-sm font-bold accent-text">
                  Best: {pr.best1RM} {profile.unit}
                </span>
              )}
            </div>
            <select
              value={selectedExId}
              onChange={(e) => setSelectedExId(e.target.value)}
              className="w-full bg-[#1C1C21] border border-white/[0.08] rounded-2xl px-4 py-3 text-base font-semibold outline-none"
            >
              {allExercises.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          </div>

          {liftData.length >= 2 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={liftData} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke={isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.06)'} vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: isLight ? '#52525B' : '#A1A1AA', fontSize: 13 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: isLight ? '#52525B' : '#A1A1AA', fontSize: 13 }} axisLine={false} tickLine={false} domain={['auto', 'auto']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isLight ? '#FFFFFF' : '#131316',
                      color: isLight ? '#09090B' : '#F4F4F5',
                      border: isLight ? '1px solid rgba(15,23,42,0.12)' : '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '14px',
                      fontSize: '14px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="e1rm"
                    stroke={activeTheme.accent}
                    strokeWidth={3}
                    dot={{ r: 4, fill: activeTheme.accent }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-zinc-400 text-center py-10">
              Not enough sessions yet.
            </p>
          )}
        </section>

        {/* Bodyweight Trend */}
        {bwChartData.length >= 2 && (
          <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-3">
            <h2 className="text-lg font-bold text-zinc-100">Bodyweight Trend ({profile.unit})</h2>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={bwChartData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke={isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.06)'} vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: isLight ? '#52525B' : '#A1A1AA', fontSize: 13 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: isLight ? '#52525B' : '#A1A1AA', fontSize: 13 }} axisLine={false} tickLine={false} domain={['auto', 'auto']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isLight ? '#FFFFFF' : '#131316',
                      color: isLight ? '#09090B' : '#F4F4F5',
                      border: isLight ? '1px solid rgba(15,23,42,0.12)' : '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '14px',
                      fontSize: '14px',
                    }}
                  />
                  <Line type="monotone" dataKey="weight" stroke={activeTheme.accent} strokeWidth={3} dot={{ r: 4, fill: activeTheme.accent }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

      </div>
    </div>
  );
}
