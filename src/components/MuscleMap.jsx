// ============================================================================
// MUSCLE MAP: an interactive front/back body that lights up with your week,
// measured against goals that fit YOUR program (plan, preset or custom)
// ============================================================================
import { useEffect, useMemo, useState } from 'react';
import { Target, X, Check, Minus, Plus } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { Sheet } from './Sheet.jsx';
import '../styles/panel.css';
import '../styles/musclemap.css';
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
import { goalTargets } from '../lib/goals.js';
import { GoalLine } from './plans/Goals.jsx';
import { Haptic } from './Haptic.jsx';
import { Pics } from './DayIcon.jsx';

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
    <div className="mm-side">
      <Figure view={view} label={`${label} muscle map`} light={light} delay={(k) => (revealed ? Math.round(k * 700) : 0)} selected={selected} onSelect={onSelect} sweep={scanKey} className="w-full max-w-[182px]" />
      <span className="fig-name">{label}</span>
    </div>
  );
}

function GoalSheet({ goal, goals, routines, weeklyTarget, getExerciseMeta, knownMuscles, onSave, onGoals, onClose }) {
  const [mode, setMode] = useState(goal.mode);
  const planned = useMemo(() => planTargets(routines, weeklyTarget, getExerciseMeta), [routines, weeklyTarget, getExerciseMeta]);
  const [custom, setCustom] = useState(() => {
    if (goal.custom && Object.keys(goal.custom).length) return { ...goal.custom };
    return { ...resolveTargets(goal, routines, weeklyTarget, getExerciseMeta, goals) };
  });
  const allMuscles = useMemo(
    () => [...new Set([...MUSCLE_ORDER, ...knownMuscles, ...Object.keys(custom)])].sort(muscleSort),
    [knownMuscles, custom]
  );
  const preview = mode === 'custom' ? custom : mode === 'goals' ? goalTargets(goals, weeklyTarget) || {} : mode === 'plan' ? planned || {} : GOAL_PRESETS[mode].targets;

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

        <div className="grid grid-cols-2 gap-2.5">
          {Object.entries(GOAL_PRESETS).map(([key, p]) => {
            const on = mode === key;
            const disabled = key === 'plan' && !planned;
            return (
              <button
                key={key}
                type="button"
                disabled={disabled}
                aria-pressed={on}
                onClick={() => {
                  triggerHaptic([10, 20, 6]);
                  // (nothing to go by yet: pick some first)
                  if (key === 'goals' && !goals) {
                    onGoals();
                    return;
                  }
                  setMode(key);
                  if (key === 'custom' && !Object.keys(custom).length) setCustom({ ...(planned || GOAL_PRESETS.muscle.targets) });
                }}
                className={`goal-key disabled:opacity-40 ${on ? 'on' : ''} ${['custom', 'goals'].includes(key) ? 'col-span-2 !min-h-0' : ''}`}
              >
                <i className="pilot" aria-hidden="true" />
                <span className="text-[27px] leading-none"><Pics>{p.emoji}</Pics></span>
                <b>{p.label}</b>
                {key === 'goals' && goals ? <GoalLine list={goals.list} size={20} className="mt-1.5" /> : <small>{disabled ? 'Make a day first.' : p.blurb}</small>}
              </button>
            );
          })}
        </div>

        {mode !== 'custom' ? (
          <div className="cp-well p-3.5">
            <p className="cp-s mb-2.5">{mode === 'plan' ? 'Sets a week, based on your days' : 'Sets a week'}</p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(preview)
                .sort(([a], [b]) => muscleSort(a, b))
                .map(([m, t]) => (
                  <span key={m} className="goal-tag">
                    {muscleLabel(m)}{' '}
                    <b>
                      {t.min}–{t.max}
                    </b>
                  </span>
                ))}
            </div>
          </div>
        ) : (
          <div className="cp-well cp-list">
            <p className="flex justify-end cp-s px-3 pt-2.5 pb-1">
              <span className="w-[95px] text-center">Sets, from</span>
              <span className="w-[95px] text-center">up to</span>
            </p>
            {allMuscles.map((m) => {
              const t = custom[m];
              return (
                <div key={m} className={`goal-line ${t ? '' : 'off'}`}>
                  <button type="button" onClick={() => toggle(m)} className={`goal-check ${t ? 'on' : ''}`} aria-pressed={Boolean(t)} aria-label={`${t ? 'Stop tracking' : 'Track'} ${m}`}>
                    {t && <Check className="w-4 h-4" strokeWidth={3} />}
                  </button>
                  <span>{muscleLabel(m)}</span>
                  {t &&
                    ['min', 'max'].map((k) => (
                      <div key={k} className="goal-step">
                        <button type="button" onClick={() => bump(m, k, -1)} aria-label={`Lower ${k} for ${m}`}>
                          <Minus className="w-3.5 h-3.5" strokeWidth={3} />
                        </button>
                        <span className="led">{t[k]}</span>
                        <button type="button" onClick={() => bump(m, k, 1)} aria-label={`Raise ${k} for ${m}`}>
                          <Plus className="w-3.5 h-3.5" strokeWidth={3} />
                        </button>
                      </div>
                    ))}
                </div>
              );
            })}
          </div>
        )}

        <div className="sticky bottom-0 -mx-5 px-5 pt-2 -mb-1 vexel-sheet-footer flex gap-2.5">
        {mode === 'goals' && (
          <button onClick={onGoals} className="press steel flex-1 min-h-[54px] font-bold text-base">
            Change them
          </button>
        )}
        <button
          onClick={() => {
            triggerHaptic([10, 30, 10]);
            onSave({ mode, custom: mode === 'custom' ? custom : goal.custom || {} });
          }}
          disabled={mode === 'custom' && !Object.keys(custom).length}
          className="press flex-1 min-h-[54px] font-bold text-base disabled:opacity-40"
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
function PlanCheck({ routines, weeklyTarget, getExerciseMeta, goals, onAddLift }) {
  const [skipped, setSkipped] = useSticky('plan-gap-skip', [], { ttl: 14 * 24 * HOUR });
  const gaps = useMemo(() => planGaps(routines, weeklyTarget, getExerciseMeta, goals), [routines, weeklyTarget, getExerciseMeta, goals]);
  const gap = gaps.find((g) => !skipped.includes(g.m));
  if (!gap) return null;
  const fix = gapFix(gap, routines, weeklyTarget, getExerciseMeta);
  if (!fix) return null;
  const lift = getExerciseMeta(fix.exerciseId).name;
  const need = Math.ceil(gap.floor);
  return (
    <div className="paper mm-paper mm-gap" onClick={(e) => e.stopPropagation()}>
      <i className="tape" aria-hidden="true" />
      <b>Your plan is short on {gap.m === 'Hamstrings/Glutes' ? 'hamstrings and glutes' : gap.m.toLowerCase()}</b>
      <p>
        {fmt(gap.planned)} sets a week, and it takes about {need}. {lift} on {fix.routine.name} would cover it.
      </p>
      <div className="flex items-center gap-2 pt-3">
        <button
          onClick={() => {
            triggerHaptic([10, 30, 14]);
            onAddLift(fix);
          }}
          className="press flex-1 min-h-[44px] px-3 font-bold text-[15px]"
        >
          Add {fix.sets} sets
          <Haptic />
        </button>
        <button onClick={() => setSkipped([...skipped, gap.m])} className="mm-no">
          No thanks
        </button>
      </div>
    </div>
  );
}

// A circle somebody drew: the pencil one all the way round first, then a marker as far as you've got
function Dial({ score, on }) {
  const round = 'M33 5.4 C47 5 59 16.6 58.7 32 C58.4 47.6 47.4 58.8 32 58.7 C16.6 58.6 5.6 47.4 5.4 32.4 C5.2 17.2 16.8 6 31.4 5.3';
  const path = { strokeDashoffset: 100 - (on ? score : 0) };
  return (
    <span className={`mm-dial ${score >= 100 ? 'all' : ''}`}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d={round} className="pencil" />
        <path d={round} className="pencil two" />
        {score > 0 && <path d={round} pathLength="100" className="pen" style={path} />}
        {score > 0 && <path d={round} pathLength="100" className="pen dry" style={path} />}
      </svg>
      <b>
        <Count to={on ? score : 0} duration={1000} delay={300} />%
      </b>
    </span>
  );
}
// The word you've picked, circled
const Loop = () => (
  <svg viewBox="0 0 120 44" preserveAspectRatio="none" className="mm-loop" aria-hidden="true">
    <path d="M74 4 C40 -1 5 7 3 21 C1 36 32 42 64 41 C96 40 118 33 117 20 C116 8 86 2 48 5" pathLength="1" />
  </svg>
);
// Sets, coloured in with the side of a marker. The boxed-in bit is where you want to end up
function Bar({ from, to, max, count, status, on, delay }) {
  return (
    <span className={`mm-bar ${status}`}>
      <i className="want" style={{ left: `${(from / max) * 100}%`, width: `${((to - from) / max) * 100}%` }} />
      <i className="got" style={{ width: on ? `${(count / max) * 100}%` : '0%', transitionDelay: `${delay}ms` }} />
    </span>
  );
}

const RANGES = [
  ['week', 'This week'],
  ['last', 'Last week'],
  ['avg', '4-week average'],
];

export function MuscleMap({ workouts, profile, getExerciseMeta, updateProfile, onAddLift, onGoals, showToast }) {
  const weeksData = useMemo(() => muscleWeeks(workouts, getExerciseMeta, 8), [workouts, getExerciseMeta]);
  // Early in the week with nothing logged yet? Open on last week so the map isn't blank
  const [range, setRange] = useSticky('muscle-range', () =>
    Object.keys(weeksData.byWeek[0] || {}).length === 0 && Object.keys(weeksData.byWeek[1] || {}).length > 0 ? 'last' : 'week'
  );
  const [selected, setSelected] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [scanKey, setScanKey] = useState(0);
  const [showGoals, setShowGoals] = useState(false);

  const goal = useMemo(() => muscleGoalOf(profile.muscleGoal, profile.routines, profile.goals), [profile.muscleGoal, profile.routines, profile.goals]);
  const targets = useMemo(
    () => resolveTargets(goal, profile.routines, profile.weeklyTarget, getExerciseMeta, profile.goals),
    [goal, profile.routines, profile.weeklyTarget, getExerciseMeta, profile.goals]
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
      ? { text: 'Never trained', cls: '' }
      : selAgo <= 1
      ? { text: selAgo === 0 ? 'Trained today · recovering' : 'Trained yesterday · recovering', cls: 'ink-over' }
      : selAgo <= 4
      ? { text: `Trained ${selAgo} days ago · ready to go`, cls: 'ink-hit' }
      : { text: `Trained ${selAgo} days ago`, cls: 'ink-low' };
  const histMax = Math.max(1, ...selHistory, selTarget ? selTarget.max : 0);

  return (
    <>
    <section className="roll-up vexel-mm" onClick={() => setSelected(null)}>
      <svg className="cal-wire" viewBox="0 0 150 32" aria-hidden="true">
        <path d="M10 30 L75 3 L140 30" />
      </svg>
      <i className="cal-nail" aria-hidden="true" />
      <i className="rod top" aria-hidden="true" />
      <i className="rod low" aria-hidden="true" />
      <header className="mm-head">
        <div>
          <h2 className="w-head">Muscle map</h2>
          <p>
            {view.done} set{view.done === 1 ? '' : 's'}, aiming for {goal.mode === 'plan' ? 'your plan' : ['custom', 'goals'].includes(goal.mode) ? 'your goals' : (GOAL_PRESETS[goal.mode]?.label || 'your goals').toLowerCase()}
          </p>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            triggerHaptic(8);
            setShowGoals(true);
          }}
          className="mm-goals"
        >
          <i className="tape" aria-hidden="true" />
          <Target aria-hidden="true" /> Goals
        </button>
      </header>

      <div className="mm-range" role="group" aria-label="Which weeks" onClick={(e) => e.stopPropagation()}>
        {RANGES.map(([k, label]) => (
          <button
            key={k}
            aria-pressed={range === k}
            onClick={() => {
              triggerHaptic(6);
              setRange(k);
            }}
            className={range === k ? 'on' : ''}
          >
            {label}
            {range === k && <Loop />}
          </button>
        ))}
      </div>

      {/* How many are where they should be */}
      <div className="mm-score">
        <Dial score={score} on={revealed} />
        <div className="min-w-0">
          <p>
            {onTarget} of {tracked.length} on target
            {score >= 100 && <span className="ml-1.5 vexel-pop-in inline-block"><Pics>🏆</Pics></span>}
          </p>
          {neglected ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                select(neglected.m);
              }}
            >
              {muscleLabel(neglected.m)} {['Chest', 'Back', 'Core'].includes(neglected.m) ? 'hasn’t' : 'haven’t'} been {neglected.age >= 999 ? 'trained yet' : `hit in ${neglected.age} days`}
            </button>
          ) : null}
        </div>
      </div>

      <PlanCheck routines={profile.routines} weeklyTarget={profile.weeklyTarget} getExerciseMeta={getExerciseMeta} goals={goal.mode === 'goals' ? targets : null} onAddLift={onAddLift} />

      {/* The body */}
      <div className="vexel-mm-stage">
        <Side view="front" label="Front" values={view.sets} targets={targets} selected={sel} onSelect={select} revealed={revealed} scanKey={scanKey} />
        <Side view="back" label="Back" values={view.sets} targets={targets} selected={sel} onSelect={select} revealed={revealed} scanKey={scanKey} />
      </div>
      <div className="mm-key">
        <span className="low"><i /> building</span>
        <span className="hit"><i /> on target</span>
        <span className="over"><i /> over max</span>
      </div>

      {/* The muscle you tapped: a page of notes, taped on */}
      {sel && (
        <div key={sel} onClick={(e) => e.stopPropagation()} className="paper mm-paper mm-note">
          <i className="tape" aria-hidden="true" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3>{sel === 'Hamstrings/Glutes' ? 'Hams & glutes' : sel}</h3>
              <p className={`ink-${selStatus}`}>
                <Pics>{statusLine}</Pics>
              </p>
            </div>
            <div className="mm-count">
              <b>{fmt(selCount)}</b>
              <small>{selTarget ? `goal ${selTarget.min}–${selTarget.max}` : 'sets'}</small>
            </div>
          </div>
          <p className={`mm-rec ${recovery.cls}`}>{recovery.text}</p>

          {/* last 8 weeks */}
          <div className="mm-weeks">
            <div>
              {selTarget && <i className="want" style={{ bottom: `${(selTarget.min / histMax) * 100}%`, height: `${((selTarget.max - selTarget.min) / histMax) * 100}%` }} />}
              {selHistory.map((v, i) => (
                <i key={i} className={`wk ${v > 0 ? muscleStatus(v, selTarget) : 'none'} ${i === selHistory.length - 1 ? 'now' : ''}`} style={{ height: `${Math.max(3, (v / histMax) * 100)}%`, animationDelay: `${i * 45}ms` }} />
              ))}
            </div>
            <p>
              <span>8 weeks ago</span>
              <span>this week</span>
            </p>
          </div>

          {selTop.length > 0 && (
            <div className="mm-did">
              {selTop.map(([name, n]) => (
                <p key={name}>
                  <span className="truncate">{name}</span>
                  <b>
                    {fmt(n)} set{n === 1 ? '' : 's'}
                  </b>
                </p>
              ))}
            </div>
          )}
          {selTop.some(([, n]) => n % 1) && <p className="mm-small">Lifts that help this muscle count for half. Drills, stretches and cardio count for less than a hard set.</p>}
        </div>
      )}

      {/* Every tracked muscle with its target zone */}
      <div className="mm-list" onClick={(e) => e.stopPropagation()}>
        {tracked.map((m, i) => {
          const count = view.sets[m] || 0;
          const t = targets[m];
          const st = muscleStatus(count, t);
          return (
            <button key={m} onClick={() => select(m)} aria-pressed={sel === m} className={`${st} ${sel === m ? 'on' : ''}`}>
              <span>
                <b className={muscleLabel(m).length > 11 ? 'long' : ''}>{muscleLabel(m)}</b>
                <em>
                  {fmt(count)}
                  <small>/{t.min}</small>
                </em>
              </span>
              <Bar from={t.min} to={t.max} max={Math.max(t.max * 1.15, count, 1)} count={count} status={st} on={revealed} delay={200 + i * 50} />
            </button>
          );
        })}
        {extras.length > 0 && <p>Also trained: {extras.map((m) => `${m.toLowerCase()} (${fmt(view.sets[m])})`).join(', ')}</p>}
      </div>

    </section>
      {showGoals && (
        <div>
          <GoalSheet
            goal={goal}
            goals={profile.goals}
            onGoals={() => {
              setShowGoals(false);
              onGoals();
            }}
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
