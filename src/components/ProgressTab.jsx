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
import { ChevronDown, ChevronUp, Scale } from 'lucide-react';
import { getDateKey, safe1RM } from '../lib/utils.js';
import { MUSCLE_TARGETS } from '../constants.js';

// ============================================================================
// TAB 3: PROGRESS (LARGE IOS METRICS, 44PX CALENDAR, 256PX CHARTS)
// ============================================================================
export function ProgressTab({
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
}) {
  const [selectedExId, setSelectedExId] = useState('bb-bench');
  const [bwInput, setBwInput] = useState('');
  const [showBwPrompt, setShowBwPrompt] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();

  const workoutsByDay = useMemo(() => {
    const map = {};
    workouts.forEach((w) => {
      const k = getDateKey(w.date);
      if (!map[k]) map[k] = [];
      map[k].push(w);
    });
    return map;
  }, [workouts]);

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
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="sticky top-0 z-20 px-4 pb-3.5 bg-[#09090B]/85 backdrop-blur-xl border-b border-white/[0.06] flex items-center justify-between"
      >
        <h1 className="text-[30px] font-extrabold tracking-tight text-zinc-50">Progress</h1>
        <button
          onClick={() => setShowBwPrompt(!showBwPrompt)}
          className="min-h-[44px] px-3.5 rounded-2xl bg-[#131316] border border-white/[0.08] text-sm font-semibold text-zinc-200 flex items-center gap-1.5 forge-tap"
        >
          <Scale className="w-4 h-4 accent-text" /> + Bodyweight
        </button>
      </header>

      <div className="px-4 pt-4 space-y-4">
        {showBwPrompt && (
          <div className="rounded-[24px] bg-[#131316] border accent-border p-4 flex gap-2.5 forge-fade">
            <input
              type="number"
              inputMode="decimal"
              value={bwInput}
              onChange={(e) => setBwInput(e.target.value)}
              placeholder={`Enter weight (${profile.unit})`}
              className="flex-1 bg-[#1C1C21] rounded-xl px-3.5 py-2.5 text-base outline-none"
            />
            <button
              onClick={() => {
                if (!bwInput) return;
                onLogBodyweight(bwInput);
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
            <p className="text-[28px] font-extrabold tabular-nums text-zinc-50">{workouts.length}</p>
          </div>
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1">
            <p className="text-[13px] font-semibold text-zinc-400">Active Streak</p>
            <p className="text-[28px] font-extrabold tabular-nums accent-text">{stats.streak}</p>
          </div>
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1">
            <p className="text-[13px] font-semibold text-zinc-400">Weekly Volume</p>
            <p className="text-[24px] font-extrabold tabular-nums text-zinc-50">
              {stats.weekVolume > 999
                ? `${(stats.weekVolume / 1000).toFixed(1)}k`
                : stats.weekVolume}{' '}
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

        {/* Interactive Monthly Gym Calendar (44px Cells, 15px Dates) */}
        <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-100">
              {now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <span className="text-sm accent-text font-bold">{stats.uniqueMonthDays} days</span>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[13px] text-zinc-400 font-semibold">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`e-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1;
              const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const hasW = Boolean(workoutsByDay[key]?.length);
              return (
                <button
                  key={key}
                  onClick={() => setSelectedDate(selectedDate === key ? null : key)}
                  className={`min-h-[44px] rounded-xl text-[15px] font-semibold flex flex-col items-center justify-center transition ${
                    selectedDate === key
                      ? 'accent-bg'
                      : hasW
                      ? 'bg-[#1C1C21] text-zinc-50 border accent-border'
                      : 'text-zinc-400'
                  }`}
                >
                  <span>{day}</span>
                  {hasW && (
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-0.5"
                      style={{ backgroundColor: selectedDate === key ? activeTheme.fg : activeTheme.accent }}
                    />
                  )}
                </button>
              );
            })}
          </div>
          {selectedDate && (
            <div className="p-3.5 rounded-2xl bg-[#09090B] text-sm space-y-1">
              <p className="font-bold accent-text">{selectedDate}</p>
              {(workoutsByDay[selectedDate] || []).length === 0 ? (
                <p className="text-zinc-400">Rest day</p>
              ) : (
                (workoutsByDay[selectedDate] || []).map((w) => (
                  <p key={w.id} className="text-zinc-200">
                    {w.name} · {w.completedSets} sets · {w.totalVolume?.toLocaleString()} {profile.unit}
                  </p>
                ))
              )}
            </div>
          )}
        </section>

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
              Log at least 2 sessions of {getExerciseMeta(selectedExId).name} to plot your 1RM trend.
            </p>
          )}
        </section>

        {/* Weekly Muscle Volume (14px Labels) */}
        <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4">
          <h2 className="text-lg font-bold text-zinc-100">Weekly Working Sets</h2>
          <div className="space-y-3">
            {Object.entries(MUSCLE_TARGETS).map(([muscle, range]) => {
              const count = stats.muscleVolume[muscle] || 0;
              const pct = Math.min(100, Math.round((count / range.max) * 100));
              return (
                <div key={muscle} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="text-zinc-200 font-medium">{muscle}</span>
                    <span className={count >= range.min ? 'text-emerald-400 font-bold' : 'text-zinc-400 font-semibold'}>
                      {count} / {range.min}–{range.max}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#1C1C21] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        count >= range.min ? 'bg-emerald-500' : 'accent-bg'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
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

        {/* Recent Workout History */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-zinc-100 px-1">Recent History</h2>
          {workouts.length === 0 ? (
            <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-6 text-center text-sm text-zinc-400">
              No logged workouts yet.
            </div>
          ) : (
            workouts.slice(0, 10).map((w) => {
              const open = expandedId === w.id;
              return (
                <div key={w.id} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-2.5">
                  <button
                    onClick={() => setExpandedId(open ? null : w.id)}
                    className="w-full min-h-[44px] flex items-center justify-between text-left"
                  >
                    <div>
                      <p className="font-bold text-base text-zinc-100">{w.name}</p>
                      <p className="text-[13px] text-zinc-400 mt-0.5">
                        {new Date(w.date).toLocaleDateString()} · {Math.round((w.durationSec || 0) / 60)}m ·{' '}
                        {w.totalVolume?.toLocaleString()} {profile.unit}
                      </p>
                    </div>
                    {open ? <ChevronUp className="w-5 h-5 text-zinc-400" /> : <ChevronDown className="w-5 h-5 text-zinc-400" />}
                  </button>
                  {open && (
                    <div className="pt-2.5 border-t border-white/[0.06] space-y-2 text-sm">
                      {(w.exercises || []).map((ex, i) => (
                        <div key={i} className="flex justify-between text-zinc-200">
                          <span>{getExerciseMeta(ex.id).name}</span>
                          <span className="text-zinc-400 font-mono">{ex.sets?.length || 0} sets</span>
                        </div>
                      ))}
                      {w.sessionNote && <p className="text-zinc-400 italic">“{w.sessionNote}”</p>}
                      <button
                        onClick={() => onDeleteWorkout(w.id)}
                        className="min-h-[44px] text-rose-400 font-semibold pt-1"
                      >
                        Delete Session
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
