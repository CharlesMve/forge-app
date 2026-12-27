// ============================================================================
// MUSCLE MAP: an interactive front/back body that lights up with your week,
// measured against goals that fit YOUR program (plan, preset or custom)
// ============================================================================
import { useEffect, useMemo, useState } from 'react';
import { Target, X, Check, Minus, Plus, Sparkles } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { Sheet } from './Sheet.jsx';
import { muscleLabel } from '../lib/muscleNames.js';
import { Count } from './Count.jsx';
import { Figure } from './Body.jsx';
import { useSticky, HOUR } from '../hooks/useSticky.js';
import {
  GOAL_PRESETS,
  MUSCLE_ORDER,
  muscleSort,
  muscleWeeks,
  muscleView,
  muscleStatus,
  resolveTargets,
  planTargets,
  muscleGoalOf,
  daysAgo,
  planGaps,
  gapFix,
} from '../lib/muscles.js';
import { Haptic } from './Haptic.jsx';

const STATUS_COLOR = {
  hit: '#10B981',
  over: '#F59E0B',
};

const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

// one side of the body, lit by how each muscle is doing against its goal (its own blue, green and amber: never your accent,
// which could be one of the other two)
function Side({ view, label, values, targets, selected, onSelect, revealed, scanKey }) {
  const light = (m) => {
    const count = values[m] || 0;
    const t = targets[m];
    const st = muscleStatus(count, t);
    if (!revealed) return { fill: 'var(--mm-low)', opacity: 0 };
    if (st === 'hit' || st === 'over') return { fill: STATUS_COLOR[st], opacity: 0.94 };
    if (st === 'low') return { fill: 'var(--mm-low)', opacity: 0.34 + 0.6 * Math.min(1, count / t.min) };
    if (st === 'extra') return { fill: 'var(--mm-low)', opacity: 0.45 };
    return { fill: 'var(--mm-low)', opacity: 0 };
  };
  return (
    <div className="flex-1 min-w-0 flex flex-col items-center">
      <Figure view={view} label={`${label} muscle map`} light={light} delay={(k) => (revealed ? Math.round(k * 700) : 0)} selected={selected} onSelect={onSelect} sweep={scanKey} className="w-full max-w-[182px]" />
      <span className="fig-name mt-0.5">{label}</span>
    </div>
  );
}

function GoalSheet({ goal, routines, weeklyTarget, getExerciseMeta, knownMuscles, onSave, onClose }) {
  const [mode, setMode] = useState(goal.mode);
  const planned = useMemo(() => planTargets(routines, weeklyTarget, getExerciseMeta), [routines, weeklyTarget, getExerciseMeta]);
  const [custom, setCustom] = useState(() => {
    if (goal.custom && Object.keys(goal.custom).length) return { ...goal.custom };
    return { ...resolveTargets(goal, routines, weeklyTarget, getExerciseMeta) };
  });
  const allMuscles = useMemo(
    () => [...new Set([...MUSCLE_ORDER, ...knownMuscles, ...Object.keys(custom)])].sort(muscleSort),
    [knownMuscles, custom]
  );
  const preview = mode === 'custom' ? custom : mode === 'plan' ? planned || {} : GOAL_PRESETS[mode].targets;

  const bump = (m, key, delta) => {
    triggerHaptic(5);
    setCustom((c) => {
      const cur = c[m] || { min: 4, max: 10 };
      const next = { ...cur, [key]: Math.max(key === 'min' ? 1 : 1, Math.min(40, cur[key] + delta)) };
      if (next.min > next.max) {
        if (key === 'min') next.max = next.min;
        else next.min = next.max;
      }
      return { ...c, [m]: next };
    });
  };
  const toggle = (m) => {
    triggerHaptic(8);
    setCustom((c) => {
      const n = { ...c };
      if (n[m]) delete n[m];
      else n[m] = preview[m] ? { min: preview[m].min, max: preview[m].max } : { min: 4, max: 10 };
      return n;
    });
  };

  return (
    <Sheet onClose={onClose} label="Muscle goals" className="max-h-[90dvh] overflow-y-auto overscroll-contain p-5 pt-6 space-y-4">
      {(close) => (
      <>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-extrabold text-xl flex items-center gap-2">
              <Target className="w-5 h-5 accent-text" /> Your muscle goals
            </h3>
          </div>
          <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center text-zinc-400" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {Object.entries(GOAL_PRESETS).map(([key, p], i) => {
            const on = mode === key;
            const disabled = key === 'plan' && !planned;
            return (
              <button
                key={key}
                disabled={disabled}
                onClick={() => {
                  triggerHaptic(8);
                  setMode(key);
                  if (key === 'custom' && !Object.keys(custom).length) setCustom({ ...(planned || GOAL_PRESETS.muscle.targets) });
                }}
                style={{ animationDelay: `${i * 50}ms` }}
                className={`relative text-left rounded-2xl p-3.5 min-h-[104px] forge-tap forge-pop-in disabled:opacity-40 ${
                  on ? 'accent-muted-bg ring-2 ring-[color:var(--accent)]' : 'bg-[#1C1C21]'
                } ${key === 'custom' ? 'col-span-2 min-h-0' : ''}`}
              >
                <span className="text-2xl leading-none">{p.emoji}</span>
                <span className={`block font-bold text-[15px] mt-1.5 ${on ? 'accent-text' : 'text-zinc-100'}`}>{p.label}</span>
                <span className="block text-[12px] text-zinc-400 leading-snug mt-0.5">
                  {disabled ? 'Make a day first.' : p.blurb}
                </span>
                {on && (
                  <span className="absolute top-3 right-3 w-6 h-6 rounded-full accent-bg flex items-center justify-center forge-pop-in">
                    <Check className="w-4 h-4" />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {mode !== 'custom' ? (
          <div className="rounded-2xl bg-[#1C1C21] p-3.5 space-y-2">
            <p className="text-[14px] font-bold text-zinc-400">
              {mode === 'plan' ? 'Based on your days' : 'Targets'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(preview)
                .sort(([a], [b]) => muscleSort(a, b))
                .map(([m, t], i) => (
                  <span key={m} className="px-2.5 py-1 rounded-full bg-[#131316] text-[12.5px] font-semibold text-zinc-200 forge-pop-in" style={{ animationDelay: `${i * 30}ms` }}>
                    {m} <span className="accent-text tabular-nums">{t.min}–{t.max}</span>
                  </span>
                ))}
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            {allMuscles.map((m) => {
              const t = custom[m];
              return (
                <div key={m} className={`rounded-2xl px-3 py-2 flex items-center gap-2 ${t ? 'bg-[#1C1C21]' : 'bg-transparent border border-white/[0.07]'}`}>
                  <button
                    onClick={() => toggle(m)}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 forge-tap ${t ? 'accent-bg' : 'bg-[#131316] border border-white/10'}`}
                    aria-label={`${t ? 'Stop tracking' : 'Track'} ${m}`}
                  >
                    {t && <Check className="w-4 h-4" />}
                  </button>
                  <span className={`flex-1 text-[14px] font-semibold truncate ${t ? 'text-zinc-100' : 'text-zinc-500'}`}>{m}</span>
                  {t && (
                    <div className="flex items-center gap-1 text-[13px] tabular-nums">
                      {['min', 'max'].map((k) => (
                        <div key={k} className="flex items-center rounded-xl bg-[#131316]">
                          <button onClick={() => bump(m, k, -1)} className="w-7 h-8 flex items-center justify-center text-zinc-400 forge-tap" aria-label={`Lower ${k} for ${m}`}>
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center font-bold text-zinc-100">{t[k]}</span>
                          <button onClick={() => bump(m, k, 1)} className="w-7 h-8 flex items-center justify-center text-zinc-400 forge-tap" aria-label={`Raise ${k} for ${m}`}>
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="sticky bottom-0 -mx-5 px-5 pt-2 -mb-1 forge-sheet-footer">
        <button
          onClick={() => {
            triggerHaptic([10, 30, 10]);
            onSave({ mode, custom: mode === 'custom' ? custom : goal.custom || {} });
          }}
          disabled={mode === 'custom' && !Object.keys(custom).length}
          className="w-full min-h-[54px] rounded-2xl accent-bg font-bold text-base forge-tap disabled:opacity-40"
        >
          Save goals
        </button>
        </div>
      </>
      )}
    </Sheet>
  );
}

// A plan that leaves a muscle behind can't score 100% by being followed, so it offers the fix
function PlanCheck({ routines, weeklyTarget, getExerciseMeta, onAddLift }) {
  const [skipped, setSkipped] = useSticky('plan-gap-skip', [], { ttl: 14 * 24 * HOUR });
  const gaps = useMemo(() => planGaps(routines, weeklyTarget, getExerciseMeta), [routines, weeklyTarget, getExerciseMeta]);
  const gap = gaps.find((g) => !skipped.includes(g.m));
  if (!gap) return null;
  const fix = gapFix(gap, routines, weeklyTarget, getExerciseMeta);
  if (!fix) return null;
  const lift = getExerciseMeta(fix.exerciseId).name;
  const need = Math.ceil(gap.floor);
  return (
    <div onClick={(e) => e.stopPropagation()}>
      <div className="gap-card">
        <p className="text-[15px] font-bold leading-snug">Your plan is short on {gap.m === 'Hamstrings/Glutes' ? 'hamstrings and glutes' : gap.m.toLowerCase()}</p>
        <p className="text-[14px] text-zinc-400 leading-snug mt-0.5">
          {fmt(gap.planned)} sets a week, and it takes about {need}. {lift} on {fix.routine.name} would cover it.
        </p>
        <div className="flex gap-2 pt-3">
          <button
            onClick={() => {
              triggerHaptic([10, 30, 14]);
              onAddLift(fix);
            }}
            className="relative flex-1 min-h-[44px] px-3 rounded-[14px] accent-bg font-bold text-[14.5px] forge-tap"
          >
            Add {fix.sets} sets
            <Haptic />
          </button>
          <button onClick={() => setSkipped([...skipped, gap.m])} className="min-h-[44px] px-4 rounded-[14px] text-[14.5px] font-bold text-zinc-400 forge-tap">
            No thanks
          </button>
        </div>
      </div>
    </div>
  );
}

const RANGES = [
  ['week', 'This week'],
  ['last', 'Last week'],
  ['avg', '4-week average'],
];

export function MuscleMap({ workouts, profile, getExerciseMeta, updateProfile, onAddLift, showToast }) {
  const weeksData = useMemo(() => muscleWeeks(workouts, getExerciseMeta, 8), [workouts, getExerciseMeta]);
  // Early in the week with nothing logged yet? Open on last week so the map isn't blank
  const [range, setRange] = useSticky('muscle-range', () =>
    Object.keys(weeksData.byWeek[0] || {}).length === 0 && Object.keys(weeksData.byWeek[1] || {}).length > 0 ? 'last' : 'week'
  );
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [scanKey, setScanKey] = useState(0);
  const [showGoals, setShowGoals] = useState(false);

  const goal = useMemo(() => muscleGoalOf(profile.muscleGoal, profile.routines), [profile.muscleGoal, profile.routines]);
  const targets = useMemo(
    () => resolveTargets(goal, profile.routines, profile.weeklyTarget, getExerciseMeta),
    [goal, profile.routines, profile.weeklyTarget, getExerciseMeta]
  );
  const view = useMemo(() => muscleView(weeksData, range), [weeksData, range]);

  // Scan + light-up whenever the map first appears or the range changes
  const [replay, setReplay] = useState(0);
  useEffect(() => {
    setRevealed(false);
    setScanKey((k) => k + 1);
    const t = setTimeout(() => setRevealed(true), 120);
    return () => clearTimeout(t);
  }, [range, replay]);

  const tracked = useMemo(() => Object.keys(targets).sort(muscleSort), [targets]);
  const extras = useMemo(
    () => Object.keys(view.sets).filter((m) => m !== 'Other' && !targets[m] && view.sets[m] > 0).sort(muscleSort),
    [view.sets, targets]
  );
  const knownMuscles = useMemo(() => Object.keys(weeksData.lastTrained), [weeksData]);

  const onTarget = tracked.filter((m) => ['hit', 'over'].includes(muscleStatus(view.sets[m] || 0, targets[m]))).length;
  const score = tracked.length ? Math.round((onTarget / tracked.length) * 100) : 0;

  // Who needs love: tracked muscle not trained for the longest
  const neglected = useMemo(() => {
    if (range !== 'week') return null;
    let worst = null;
    tracked.forEach((m) => {
      const d = daysAgo(weeksData.lastTrained[m]);
      const age = d === null ? 999 : d;
      if (age >= 6 && (!worst || age > worst.age)) worst = { m, age };
    });
    return worst;
  }, [tracked, weeksData, range]);

  const select = (m) => {
    triggerHaptic(8);
    setSelected((cur) => (cur === m ? null : m));
  };

  const sel = selected;
  const selCount = sel ? view.sets[sel] || 0 : 0;
  const selTarget = sel ? targets[sel] : null;
  const selStatus = sel ? muscleStatus(selCount, selTarget) : null;
  const selAgo = sel ? daysAgo(weeksData.lastTrained[sel]) : null;
  const selHistory = sel ? weeksData.byWeek.map((w) => w[sel] || 0).reverse() : [];
  const selTop = sel
    ? Object.entries(view.exercises[sel] || {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
    : [];
  const statusLine = (() => {
    if (!sel) return '';
    if (selStatus === 'hit') return 'On target 🎯';
    if (selStatus === 'over') return `Over your max by ${fmt(selCount - selTarget.max)}`;
    if (selStatus === 'low') return `${fmt(Math.max(0, selTarget.min - selCount))} more sets to hit your minimum`;
    if (selStatus === 'extra') return 'Not one of your goals';
    if (selTarget) return range === 'week' ? 'Not trained yet this week' : 'Not trained in this range';
    return 'Not one of your goals';
  })();
  const recovery =
    selAgo === null
      ? { text: 'Never trained', cls: 'text-zinc-400' }
      : selAgo <= 1
      ? { text: selAgo === 0 ? 'Trained today · recovering' : 'Trained yesterday · recovering', cls: 'text-amber-400' }
      : selAgo <= 4
      ? { text: `Trained ${selAgo} days ago · ready to go`, cls: 'text-emerald-400' }
      : { text: `Trained ${selAgo} days ago`, cls: 'text-sky-400' };
  const histMax = Math.max(1, ...selHistory, selTarget ? selTarget.max : 0);

  const r = 22;
  const circ = 2 * Math.PI * r;

  return (
    <>
    <section className="roll-up forge-mm space-y-4" onClick={() => setSelected(null)}>
      <svg className="cal-wire" viewBox="0 0 150 32" aria-hidden="true">
        <path d="M10 30 L75 3 L140 30" />
      </svg>
      <i className="cal-nail" aria-hidden="true" />
      <i className="rod top" aria-hidden="true" />
      <i className="rod low" aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[19px] font-extrabold tracking-tight">Muscle map</h2>
          <p className="text-[13.5px] font-medium text-zinc-400 mt-0.5">
            {view.done} set{view.done === 1 ? '' : 's'}, aiming for {goal.mode === 'plan' ? 'your plan' : goal.mode === 'custom' ? 'your goals' : (GOAL_PRESETS[goal.mode]?.label || 'your goals').toLowerCase()}
          </p>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            triggerHaptic(8);
            setShowGoals(true);
          }}
          className="chip forge-tap"
        >
          <Target className="w-4 h-4 accent-text" /> Goals
        </button>
      </div>

      <div className="qb-seg grid grid-cols-[1fr_1fr_1.5fr] gap-1 p-1" onClick={(e) => e.stopPropagation()}>
        {RANGES.map(([k, label]) => (
          <button
            key={k}
            onClick={() => {
              triggerHaptic(6);
              setRange(k);
            }}
            className={`min-h-[38px] rounded-lg text-[clamp(12px,3.65vw,14px)] font-bold whitespace-nowrap transition forge-tap ${range === k ? 'qb-seg-on text-zinc-50' : 'text-zinc-400'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Score + callouts */}
      <div className="flex items-center gap-3.5">
        <div className="relative w-[58px] h-[58px] flex-shrink-0">
          <svg viewBox="0 0 54 54" className="w-full h-full -rotate-90">
            <circle cx="27" cy="27" r={r} fill="none" strokeWidth="6" className="stroke-zinc-800" />
            <circle
              cx="27"
              cy="27"
              r={r}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              stroke={score >= 100 ? '#10B981' : 'var(--mm-low)'}
              strokeDasharray={circ}
              strokeDashoffset={circ - (circ * (revealed ? score : 0)) / 100}
              style={{ transition: 'stroke-dashoffset 1100ms cubic-bezier(0.22, 1, 0.36, 1) 300ms' }}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-[15px] font-black tabular-nums text-zinc-50">
            <Count to={revealed ? score : 0} duration={1000} delay={300} />%
          </span>
        </div>
        <div className="min-w-0 space-y-0.5">
          <p className="text-[15px] font-bold text-zinc-100">
            {onTarget} of {tracked.length} on target
            {score >= 100 && <span className="ml-1 forge-pop-in inline-block">🏆</span>}
          </p>
          {neglected ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                select(neglected.m);
              }}
              className="text-[13px] text-sky-400 font-semibold text-left"
            >
              {muscleLabel(neglected.m)} {['Chest', 'Back', 'Core'].includes(neglected.m) ? 'hasn’t' : 'haven’t'} been {neglected.age >= 999 ? 'trained yet' : `hit in ${neglected.age} days`} →
            </button>
          ) : null}
        </div>
      </div>

      <PlanCheck routines={profile.routines} weeklyTarget={profile.weeklyTarget} getExerciseMeta={getExerciseMeta} onAddLift={onAddLift} />

      {/* The body */}
      <div className="relative flex items-start justify-center gap-1 forge-mm-stage">
        <Side view="front" label="Front" values={view.sets} targets={targets} selected={sel} onSelect={select} revealed={revealed} scanKey={scanKey} />
        <Side view="back" label="Back" values={view.sets} targets={targets} selected={sel} onSelect={select} revealed={revealed} scanKey={scanKey} />
      </div>
      <div className="flex items-center justify-center gap-3.5 text-[11.5px] font-semibold text-zinc-400 -mt-1">
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full forge-mm-legend-low" /> Building</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> On target</span>
        <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Over max</span>
      </div>

      {/* Selected muscle detail */}
      {sel && (
        <div key={sel} onClick={(e) => e.stopPropagation()} className="rounded-2xl bg-[#1C1C21] p-4 space-y-3 forge-pop-in">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[17px] font-extrabold text-zinc-50">{sel}</p>
              <p
                className={`text-[13px] font-semibold ${
                  selStatus === 'hit' ? 'text-emerald-400' : selStatus === 'over' ? 'text-amber-400' : 'mm-low-text'
                }`}
              >
                {statusLine}
              </p>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="text-[26px] font-black tabular-nums leading-none text-zinc-50">{fmt(selCount)}</p>
              <p className="text-[12px] text-zinc-400 mt-1">{selTarget ? `goal ${selTarget.min}–${selTarget.max}` : 'sets'}</p>
            </div>
          </div>
          <p className={`text-[13px] font-semibold ${recovery.cls}`}>● {recovery.text}</p>

          {/* last 8 weeks */}
          <div>
            <p className="text-[13px] font-semibold text-zinc-400 mb-1.5">Last 8 weeks</p>
            <div className="relative h-[64px] flex items-end gap-1.5">
              {selTarget && (
                <div
                  className="absolute inset-x-0 rounded-md bg-emerald-500/12 border-y border-emerald-500/25 pointer-events-none"
                  style={{
                    bottom: `${(selTarget.min / histMax) * 100}%`,
                    height: `${((selTarget.max - selTarget.min) / histMax) * 100}%`,
                  }}
                />
              )}
              {selHistory.map((v, i) => {
                const st = muscleStatus(v, selTarget);
                const last = i === selHistory.length - 1;
                return (
                  <div key={i} className="flex-1 h-full flex flex-col justify-end items-center">
                    <div
                      className={`w-full rounded-t-md forge-bar-grow ${
                        st === 'hit' ? 'bg-emerald-500' : st === 'over' ? 'bg-amber-500' : v > 0 ? 'mm-low' : 'bg-[#131316]'
                      } ${last ? '' : 'opacity-70'}`}
                      style={{ height: `${Math.max(4, (v / histMax) * 100)}%`, animationDelay: `${i * 45}ms` }}
                    />
                  </div>
                );
              })}
            </div>
            <div className="flex justify-between text-[12px] text-zinc-500 mt-1">
              <span>8 weeks ago</span>
              <span>this week</span>
            </div>
          </div>

          {selTop.some(([, n]) => n % 1) && <p className="text-[13px] text-zinc-500">Lifts that help this muscle count for half. Drills, stretches and cardio count for less than a hard set.</p>}
          {selTop.length > 0 && (
            <div className="space-y-1">
              <p className="text-[13px] font-semibold text-zinc-400">What hit it</p>
              {selTop.map(([name, n]) => (
                <div key={name} className="flex justify-between text-[13.5px]">
                  <span className="text-zinc-200 truncate pr-2">{name}</span>
                  <span className="text-zinc-400 tabular-nums">{fmt(n)} sets</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Every tracked muscle with its target zone */}
      <div className="grid grid-cols-2 gap-x-5 gap-y-3" onClick={(e) => e.stopPropagation()}>
        {tracked.map((m, i) => {
          const count = view.sets[m] || 0;
          const t = targets[m];
          const st = muscleStatus(count, t);
          const scaleMax = Math.max(t.max * 1.15, count, 1);
          return (
            <button key={m} onClick={() => select(m)} aria-pressed={sel === m} className="text-left min-h-[44px] forge-tap">
              <span className="flex items-baseline justify-between gap-1.5">
                <span className={`${muscleLabel(m).length > 10 ? 'text-[13px] tracking-[-0.03em]' : 'text-[14px]'} font-bold truncate ${sel === m ? 'accent-text' : ''}`}>{muscleLabel(m)}</span>
                <span className={`text-[13.5px] font-bold tabular-nums flex-shrink-0 ${st === 'hit' ? 'text-emerald-400' : st === 'over' ? 'text-amber-400' : 'text-zinc-400'}`}>
                  {fmt(count)}
                  <span className="font-medium opacity-70">/{t.min}</span>
                </span>
              </span>
              <span className="relative block h-2.5 mt-1.5 rounded-full bg-[#1C1C21] overflow-hidden">
                <span className="absolute inset-y-0 bg-emerald-500/20" style={{ left: `${(t.min / scaleMax) * 100}%`, width: `${((t.max - t.min) / scaleMax) * 100}%` }} />
                <span
                  className={`relative block h-full rounded-full ${st === 'hit' ? 'bg-emerald-500' : st === 'over' ? 'bg-amber-500' : 'mm-low'}`}
                  style={{ width: revealed ? `${(count / scaleMax) * 100}%` : '0%', transition: `width 900ms cubic-bezier(0.22, 1, 0.36, 1) ${200 + i * 50}ms` }}
                />
              </span>
            </button>
          );
        })}
        {extras.length > 0 && (
          <p className="col-span-2 text-[13px] text-zinc-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" /> Also trained: {extras.map((m) => `${m} (${fmt(view.sets[m])})`).join(', ')}
          </p>
        )}
      </div>

    </section>
      {showGoals && (
        <div>
          <GoalSheet
            goal={goal}
            routines={profile.routines}
            weeklyTarget={profile.weeklyTarget}
            getExerciseMeta={getExerciseMeta}
            knownMuscles={knownMuscles}
            onClose={() => setShowGoals(false)}
            onSave={(g) => {
              updateProfile({ muscleGoal: g });
              setShowGoals(false);
              setSelected(null);
              setReplay((r) => r + 1);
              showToast(`Goals set: ${GOAL_PRESETS[g.mode].label}`);
            }}
          />
        </div>
      )}
    </>
  );
}
