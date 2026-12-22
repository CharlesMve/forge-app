import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import {
  Dumbbell,
  Flame,
  Check,
  ChevronDown,
  Timer,
  X,
  RotateCcw,
  Trash2,
  ArrowLeftRight,
  SkipForward,
  MoreHorizontal,
  CheckCircle2,
} from 'lucide-react';
import { playTone, playChime, triggerHaptic, playSetPop, playExerciseComplete, playTick } from '../lib/feedback.js';
import { Aurora, SparkBurst } from './fx.jsx';
import { clampNumber, formatDuration } from '../lib/utils.js';
import { DEFAULT_ABS_MOVES } from '../constants.js';
import { ExercisePickerModal } from './modals/ExercisePickerModal.jsx';
import { Sheet } from './Sheet.jsx';
import { SwapSheet } from './SwapSheet.jsx';
import { supersetLayout } from '../lib/supersets.js';
import { useSticky, readSticky, writeSticky, HOUR } from '../hooks/useSticky.js';

// ============================================================================
// ACTIVE WORKOUT SHEET (SAFE-AREA AWARE + 44PX TOUCH TARGETS)
// ============================================================================
// a circuit always has moves (one with its list cleared uses the standard ones)
const movesOf = (w) => (w?.moves?.length ? w.moves : DEFAULT_ABS_MOVES);

export function ActiveWorkoutSheet({
  activeWorkout,
  setActiveWorkout,
  elapsedSec,
  restRemainingSec,
  restTotalSec,
  onStartRest,
  onAdjustRest,
  onSkipRest,
  profile,
  stats,
  allExercises,
  getExerciseMeta,
  onMinimize,
  onDiscard,
  onRequestFinish,
  onOpenPlateCalc,
  onSavePinnedNote,
  showToast,
}) {
  const [actionExIdx, setActionExIdx] = useState(null);
  // Game-feel effects: per-set sparks/floating volume, exercise-complete glow
  const [setFx, setSetFx] = useState({});
  const [exGlow, setExGlow] = useState({ idx: null, stamp: 0 });
  const lastTickRef = useRef(null);

  // Countdown ticks for the last 3 seconds of rest
  useEffect(() => {
    if (!profile.soundEnabled || restRemainingSec < 1 || restRemainingSec > 3) return;
    if (lastTickRef.current === restRemainingSec) return;
    lastTickRef.current = restRemainingSec;
    playTick(restRemainingSec === 1);
  }, [restRemainingSec, profile.soundEnabled]);
  useEffect(() => {
    if (restRemainingSec > 3) lastTickRef.current = null;
  }, [restRemainingSec]);
  const [swapExIdx, setSwapExIdx] = useState(null);
  const [swapSearchIdx, setSwapSearchIdx] = useState(null);
  const [swapFx, setSwapFx] = useState({ idx: null, stamp: 0 });
  const [ssNudge, setSsNudge] = useState({ idx: null, stamp: 0 });
  const cardRefs = useRef({});
  const ssLayout = supersetLayout(activeWorkout.exercises);
  const recentIds = Object.entries(stats.lastExerciseMap || {})
    .sort((a, b) => new Date(b[1].date) - new Date(a[1].date))
    .map(([id]) => id);
  const [addExOpen, setAddExOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Warm-up / cool-down timers belong to this workout: they keep running if you
  // minimize the workout, switch tabs or iOS reloads the app.
  const timerOpts = { ttl: 12 * HOUR, scope: activeWorkout.startedAt };
  const [absState, setAbsState] = useSticky('wk-abs', { running: false, moveIdx: 0, phase: 'work', endTime: null }, timerOpts);
  const [runState, setRunState] = useSticky('wk-run', { running: false, startTime: null, accumulatedSec: 0 }, timerOpts);
  const [stretchTimer, setStretchTimer] = useSticky(
    'wk-stretch',
    { idx: null, endTime: null, halfAlerted: false, perSide: false, totalSec: 45 },
    timerOpts
  );
  const [tick, setTick] = useState(Date.now());

  // Keep your place: each phase remembers how far down you'd scrolled, through
  // minimizing, switching tabs and iOS reloading the app
  const scrollerRef = useRef(null);
  const scrollMap = useRef(readSticky('wk-scroll', activeWorkout.startedAt) || {});
  const saveScroll = useRef(null);
  saveScroll.current = () => writeSticky('wk-scroll', scrollMap.current, timerOpts);
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    const y = scrollMap.current[activeWorkout.phase] || 0;
    el.scrollTop = y;
    const raf = requestAnimationFrame(() => {
      el.scrollTop = y;
    });
    return () => cancelAnimationFrame(raf);
  }, [activeWorkout.phase]);
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') saveScroll.current();
    };
    const onPageHide = () => saveScroll.current();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
      saveScroll.current();
    };
  }, []);

  useEffect(() => {
    if (!absState.running && !runState.running && stretchTimer.idx === null) return;
    const iv = setInterval(() => {
      const now = Date.now();
      setTick(now);

      if (absState.running && absState.endTime && now >= absState.endTime) {
        if (profile.soundEnabled) playChime();
        const circuitItem = activeWorkout.warmup.find((w) => w.type === 'Circuit Timer');
        const moves = movesOf(circuitItem);
        const workSec = circuitItem?.workSec || 45;
        const restSec = circuitItem?.restSec || 15;

        if (absState.phase === 'work') {
          setAbsState((s) => ({ ...s, phase: 'rest', endTime: now + restSec * 1000 }));
        } else if (absState.moveIdx + 1 < moves.length) {
          setAbsState((s) => ({ ...s, moveIdx: s.moveIdx + 1, phase: 'work', endTime: now + workSec * 1000 }));
        } else {
          setAbsState({ running: false, moveIdx: 0, phase: 'work', endTime: null, left: null });
          if (circuitItem) {
            setActiveWorkout((prev) => ({ ...prev, warmup: prev.warmup.map((w) => (w.id === circuitItem.id ? { ...w, completed: true } : w)) }));
          }
          showToast(`${circuitItem?.name || 'Circuit'} complete!`);
        }
      }

      if (stretchTimer.idx !== null && stretchTimer.endTime) {
        const rem = Math.ceil((stretchTimer.endTime - now) / 1000);
        if (stretchTimer.perSide && !stretchTimer.halfAlerted && rem <= Math.floor(stretchTimer.totalSec / 2)) {
          if (profile.soundEnabled) playTone(660, 0.14);
          setStretchTimer((s) => ({ ...s, halfAlerted: true }));
          showToast('Switch sides!');
        }
        if (now >= stretchTimer.endTime) {
          if (profile.soundEnabled) playChime();
          const doneIdx = stretchTimer.idx;
          setActiveWorkout((prev) => ({
            ...prev,
            cooldown: prev.cooldown.map((c, i) => (i === doneIdx ? { ...c, completed: true } : c)),
          }));
          setStretchTimer({ idx: null, endTime: null, halfAlerted: false, perSide: false, totalSec: 45 });
        }
      }
    }, 300);
    return () => clearInterval(iv);
  }, [absState, runState.running, stretchTimer, activeWorkout.warmup, profile.soundEnabled, setActiveWorkout, showToast]);

  // Swap an exercise for a stand-in. Finished sets stay with the original lift;
  // the remaining sets move to the new one, pre-filled from its last session.
  const doSwap = (exIdx, newEx) => {
    const before = activeWorkout.exercises;
    const cur = before[exIdx];
    if (!cur) return;
    const done = cur.sets.filter((st) => st.completed);
    const remaining = cur.sets.filter((st) => !st.completed && st.type !== 'W');
    const count = remaining.length || Math.max(1, cur.sets.filter((st) => st.type !== 'W').length);
    const prev = stats.lastExerciseMap[newEx.id];
    const parsedReps = parseInt(String(cur.targetReps || '8').split('-')[0], 10) || 8;
    const stamp = Date.now();
    const newSets = Array.from({ length: count }, (_, i) => ({
      id: `${newEx.id}-${stamp}-${i}`,
      type: 'N',
      weight: prev?.sets?.[i]?.weight ?? prev?.sets?.[0]?.weight ?? '',
      reps: prev?.sets?.[i]?.reps ?? parsedReps,
      rir: '',
      completed: false,
    }));
    const swapped = { ...cur, id: newEx.id, sets: newSets, note: '' };
    const next = [...before];
    let landedIdx = exIdx;
    if (done.length === 0) next[exIdx] = swapped;
    else {
      next[exIdx] = { ...cur, sets: done };
      next.splice(exIdx + 1, 0, swapped);
      landedIdx = exIdx + 1;
    }
    setActiveWorkout({ ...activeWorkout, exercises: next });
    setSwapFx({ idx: landedIdx, stamp });
    setTimeout(() => setSwapFx((f) => (f.stamp === stamp ? { idx: null, stamp: 0 } : f)), 900);
    if (profile.soundEnabled) playSetPop(4);
    showToast(`Swapped to ${newEx.name}`, () => {
      setActiveWorkout((p) => (p ? { ...p, exercises: before } : p));
    });
  };

  const updateSet = (exIdx, setIdx, patch) => {
    const next = [...activeWorkout.exercises];
    const sets = [...next[exIdx].sets];
    const wasDone = sets[setIdx].completed;
    sets[setIdx] = { ...sets[setIdx], ...patch };
    next[exIdx] = { ...next[exIdx], sets };
    setActiveWorkout({ ...activeWorkout, exercises: next });

    if (!wasDone && patch.completed) {
      const done = sets[setIdx];
      const workingDone = sets.filter((x) => x.completed && x.type !== 'W').length;
      const vol = (Number(done.weight) || 0) * (Number(done.reps) || 0);
      const text = done.type === 'W' ? 'Warm-up ✓' : vol > 0 ? `+${vol.toLocaleString()} ${profile.unit}` : `+${done.reps || 0} reps`;
      const stamp = Date.now();
      setSetFx((prev) => ({ ...prev, [done.id]: { stamp, text } }));
      setTimeout(() => {
        setSetFx((prev) => {
          if (!prev[done.id] || prev[done.id].stamp !== stamp) return prev;
          const { [done.id]: _gone, ...rest } = prev;
          return rest;
        });
      }, 1200);

      const exerciseNowDone = sets.length > 0 && sets.every((x) => x.completed);
      if (exerciseNowDone) {
        setExGlow({ idx: exIdx, stamp });
        setTimeout(() => setExGlow((g) => (g.stamp === stamp ? { idx: null, stamp: 0 } : g)), 1400);
        triggerHaptic([12, 40, 18]);
        if (profile.soundEnabled) setTimeout(playExerciseComplete, 120);
      }

      // Supersets: no rest between A1 and A2. Go straight to the partner, rest after the last one.
      const ss = supersetLayout(next)[exIdx];
      const partner = ss && !ss.last ? next[exIdx + 1] : null;
      const partnerHasWork = partner && partner.sets.some((x) => !x.completed && x.type !== 'W');
      if (done.type !== 'W' && partnerHasWork) {
        setSsNudge({ idx: exIdx + 1, stamp });
        setTimeout(() => setSsNudge((n) => (n.stamp === stamp ? { idx: null, stamp: 0 } : n)), 2600);
        setTimeout(() => cardRefs.current[exIdx + 1]?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }), 260);
        triggerHaptic([10, 40, 10]);
        if (profile.soundEnabled) playSetPop(workingDone + 1);
      } else if (done.type !== 'W') {
        onStartRest(next[exIdx].restSec || 120);
        if (!exerciseNowDone) triggerHaptic(12);
        if (profile.soundEnabled && !exerciseNowDone) playSetPop(workingDone);
      } else if (!exerciseNowDone) {
        triggerHaptic(8);
        if (profile.soundEnabled) playTone(660, 0.06, 'sine', 0.07);
      }
    }
  };

  // Workout-wide progress (working sets)
  const totalWorking = activeWorkout.exercises.reduce((n, ex) => n + ex.sets.filter((x) => x.type !== 'W').length, 0);
  const doneWorking = activeWorkout.exercises.reduce(
    (n, ex) => n + ex.sets.filter((x) => x.type !== 'W' && x.completed).length,
    0
  );
  const progressPct = totalWorking > 0 ? Math.round((doneWorking / totalWorking) * 100) : 0;

  const removeSetWithUndo = (exIdx, setIdx) => {
    const snapshot = activeWorkout.exercises[exIdx].sets[setIdx];
    const next = [...activeWorkout.exercises];
    next[exIdx] = { ...next[exIdx], sets: next[exIdx].sets.filter((_, i) => i !== setIdx) };
    setActiveWorkout({ ...activeWorkout, exercises: next });
    showToast('Set removed', () => {
      setActiveWorkout((prev) => {
        if (!prev || !prev.exercises[exIdx]) return prev;
        const restored = [...prev.exercises];
        const sets = [...restored[exIdx].sets];
        if (sets.some((x) => x.id === snapshot.id)) return prev;
        sets.splice(setIdx, 0, snapshot);
        restored[exIdx] = { ...restored[exIdx], sets };
        return { ...prev, exercises: restored };
      });
    });
  };

  const insertAutoRamp = (exIdx) => {
    const next = [...activeWorkout.exercises];
    const workingW = clampNumber(next[exIdx].sets.find((s) => s.type !== 'W')?.weight, 0, 2000) || 135;
    // a barbell can't be lighter than the bar; dumbbells and machines just start light
    const kg = profile.unit === 'kg';
    const step = kg ? 2.5 : 5;
    const onBar = /bar(bell)?|smith/i.test(getExerciseMeta(next[exIdx].id).equipment || '');
    const bar = onBar ? profile.barWeight || (kg ? 20 : 45) : Math.max(step, Math.round((workingW * 0.35) / step) * step);
    const near = (n) => Math.max(bar, Math.round(n / step) * step);
    const stamp = Date.now();
    const ramps = [
      [bar, 10],
      [near(workingW * 0.5), 5],
      [near(workingW * 0.75), 3],
      [near(workingW * 0.9), 1],
    ]
      // lighter than the working weight, each one heavier than the last
      .filter(([w], i, all) => w < workingW && (i === 0 || w > all[i - 1][0]))
      .map(([weight, reps], i) => ({ id: `w${i + 1}-${stamp}`, type: 'W', weight, reps, rir: '', completed: false }));
    if (!ramps.length) {
      showToast('Too light to need ramp-up sets');
      return;
    }
    next[exIdx] = { ...next[exIdx], sets: [...ramps, ...next[exIdx].sets.filter((s) => s.type !== 'W')] };
    setActiveWorkout({ ...activeWorkout, exercises: next });
    showToast(`Added ${ramps.length} ramp-up ${ramps.length === 1 ? 'set' : 'sets'}`);
  };

  const runElapsedSec =
    runState.accumulatedSec + (runState.running && runState.startTime ? Math.floor((tick - runState.startTime) / 1000) : 0);

  return (
    <div className="fixed inset-0 z-50 bg-[#09090B] text-zinc-100 flex flex-col w-full max-w-[480px] mx-auto forge-sheet">
      <Aurora />
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="relative z-[1] px-4 pb-3 border-b border-white/[0.08] space-y-3 glass-bar"
      >
        <div className="flex items-center justify-between">
          <button
            onClick={onMinimize}
            className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#131316] text-zinc-300 flex items-center justify-center forge-tap"
            aria-label="Minimize"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
          <div className="text-center">
            <p className="text-base font-bold leading-tight">{activeWorkout.name}</p>
            <p className="text-sm font-mono text-zinc-400">
              {formatDuration(elapsedSec)}
              {totalWorking > 0 && (
                <span className="font-sans font-semibold">
                  {' · '}
                  <span key={doneWorking} className="forge-digit-tick accent-text">{doneWorking}</span>/{totalWorking} sets
                </span>
              )}
            </p>
          </div>
          <button
            onClick={onRequestFinish}
            className="min-h-[44px] px-4 rounded-2xl accent-bg font-bold text-sm forge-tap"
          >
            Finish
          </button>
        </div>

        <div className="grid grid-cols-3 p-1 rounded-2xl bg-[#131316] border border-white/[0.06]">
          {[
            { id: 'warmup', label: 'Warm-Up' },
            { id: 'lifts', label: 'Lifts' },
            { id: 'cooldown', label: 'Cool-Down' },
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => setActiveWorkout({ ...activeWorkout, phase: p.id })}
              className={`min-h-[40px] rounded-xl text-sm font-semibold transition ${
                activeWorkout.phase === p.id ? 'bg-[#1C1C21] accent-text' : 'text-zinc-400'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {totalWorking > 0 && (
          <div className="forge-progress-track" aria-label={`${progressPct}% of working sets done`}>
            <div className="forge-progress-fill" style={{ width: `${Math.max(progressPct, 2)}%` }} />
          </div>
        )}
      </header>

      <div
        ref={scrollerRef}
        onScroll={(e) => {
          scrollMap.current[activeWorkout.phase] = e.currentTarget.scrollTop;
        }}
        className="relative z-[1] flex-1 overflow-y-auto px-4 py-4 space-y-4 pb-32"
      >
        {activeWorkout.phase === 'warmup' && (
          <div className="space-y-3.5 forge-fade">
            {activeWorkout.warmup.length === 0 ? (
              <p className="text-sm text-zinc-500 text-center py-10">No warm-up items for this day.</p>
            ) : (
              activeWorkout.warmup.map((w, idx) => (
                <div key={w.id} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-base">{w.name}</p>
                      <p className="text-sm text-zinc-400">{w.detail}</p>
                    </div>
                    <button
                      onClick={() => {
                        const next = [...activeWorkout.warmup];
                        next[idx] = { ...w, completed: !w.completed };
                        setActiveWorkout({ ...activeWorkout, warmup: next });
                        triggerHaptic(8);
                        if (!w.completed && profile.soundEnabled) playSetPop(idx + 1);
                      }}
                      className={`min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center transition ${
                        w.completed ? 'bg-emerald-500 text-zinc-950 forge-pop' : 'bg-[#1C1C21] text-zinc-400'
                      }`}
                    >
                      <Check className="w-5 h-5 stroke-[3]" />
                    </button>
                  </div>

                  {w.type === 'Circuit Timer' && (
                    <div className="rounded-2xl bg-[#09090B] p-4 space-y-3 border border-white/[0.05]">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider accent-text">
                            Move {absState.moveIdx + 1}/{movesOf(w).length} · {absState.phase}
                          </p>
                          <p className="text-base font-bold mt-0.5">
                            {movesOf(w)[absState.moveIdx]}
                          </p>
                        </div>
                        <span className="text-[28px] font-extrabold font-mono text-zinc-100 tabular-nums">
                          {absState.running && absState.endTime
                            ? `${Math.max(0, Math.ceil((absState.endTime - tick) / 1000))}s`
                            : `${absState.left || w.workSec || 45}s`}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            if (absState.running) {
                              // hold the time that was left on this move
                              setAbsState((s) => ({ ...s, running: false, endTime: null, left: Math.max(1, Math.ceil((s.endTime - Date.now()) / 1000)) }));
                            } else {
                              setTick(Date.now());
                              setAbsState((s) => ({
                                ...s,
                                running: true,
                                endTime: Date.now() + (s.left || w.workSec || 45) * 1000,
                                left: null,
                              }));
                            }
                          }}
                          className="flex-1 min-h-[46px] rounded-xl accent-bg font-bold text-sm"
                        >
                          {absState.running ? 'Pause' : absState.left ? 'Keep Going' : 'Start Circuit'}
                        </button>
                        <button
                          onClick={() =>
                            setAbsState({
                              running: false,
                              moveIdx: (absState.moveIdx + 1) % movesOf(w).length,
                              phase: 'work',
                              endTime: null,
                              left: null,
                            })
                          }
                          className="min-w-[46px] min-h-[46px] rounded-xl bg-[#1C1C21] text-zinc-300 flex items-center justify-center"
                        >
                          <SkipForward className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {w.type === 'Run / Cardio' && (
                    <div className="rounded-2xl bg-[#09090B] p-4 space-y-3 border border-white/[0.05]">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider accent-text">1-Mile Stopwatch</p>
                          <p className="text-[28px] font-extrabold font-mono mt-0.5 tabular-nums">{formatDuration(runElapsedSec)}</p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              if (runState.running) {
                                setRunState({ running: false, startTime: null, accumulatedSec: runElapsedSec });
                                setActiveWorkout({ ...activeWorkout, runTime: formatDuration(runElapsedSec) });
                              } else {
                                setTick(Date.now());
                                setRunState((s) => ({ ...s, running: true, startTime: Date.now() }));
                              }
                            }}
                            className="min-h-[44px] px-4 rounded-xl accent-bg font-bold text-sm"
                          >
                            {runState.running ? 'Pause' : 'Start'}
                          </button>
                          <button
                            onClick={() => setRunState({ running: false, startTime: null, accumulatedSec: 0 })}
                            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#1C1C21] text-zinc-300 flex items-center justify-center"
                          >
                            <RotateCcw className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                      <input
                        value={activeWorkout.runTime}
                        onChange={(e) => setActiveWorkout({ ...activeWorkout, runTime: e.target.value })}
                        placeholder="Or type it (8:15)"
                        className="w-full bg-[#1C1C21] rounded-xl px-3.5 py-2.5 text-base font-mono outline-none"
                      />
                    </div>
                  )}
                </div>
              ))
            )}
            <button
              onClick={() => setActiveWorkout({ ...activeWorkout, phase: 'lifts' })}
              className="w-full min-h-[50px] rounded-2xl bg-[#1C1C21] text-zinc-100 font-bold text-base"
            >
              Continue to Lifts →
            </button>
          </div>
        )}

        {activeWorkout.phase === 'lifts' && (
          <div className="space-y-4 forge-fade">
            {activeWorkout.exercises.map((ex, exIdx) => {
              const meta = getExerciseMeta(ex.id);
              const prev = stats.lastExerciseMap[ex.id];
              const pinnedNote = profile.pinnedNotes?.[ex.id] || ex.note || '';
              const ss = ssLayout[exIdx];
              const nextSS = ssLayout[exIdx + 1];
              const allSetsDone = ex.sets.length > 0 && ex.sets.every((s) => s.completed);

              return (
                <div
                  key={`${ex.id}-${exIdx}`}
                  ref={(el) => (cardRefs.current[exIdx] = el)}
                  style={ss ? { '--ss': ss.color } : undefined}
                  className={`relative rounded-[24px] bg-[#131316] border p-4 space-y-3.5 transition-all duration-300 ${
                    allSetsDone ? 'border-emerald-500/40' : ss ? '' : 'border-white/[0.07]'
                  } ${ss ? 'forge-ss-card' : ''} ${ss && !ss.last ? 'mb-3' : ''} ${exGlow.idx === exIdx ? 'forge-ex-complete' : ''} ${swapFx.idx === exIdx ? 'forge-swap-in' : ''} ${
                    ssNudge.idx === exIdx ? 'forge-ss-next' : ''
                  }`}
                >
                  {ss && !ss.last && (
                    <span className="absolute left-1/2 -translate-x-1/2 -bottom-[15px] z-[3] px-2.5 py-[3px] rounded-full text-[10.5px] font-black tracking-[0.08em] text-white flex items-center gap-1 whitespace-nowrap shadow-lg" style={{ background: ss.color }}>
                      ↓ {ss.label} → {nextSS?.label} · NO REST
                    </span>
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        {ss && (
                          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-black uppercase tracking-wider forge-ss-text" style={{ color: ss.color }}>
                            <span className="px-1.5 py-[1px] rounded-md text-white" style={{ background: ss.color }}>{ss.label}</span>
                            Superset {ss.letter}
                          </span>
                        )}
                        {ssNudge.idx === exIdx && (
                          <span className="text-[11.5px] font-black uppercase tracking-wider text-white px-2 py-[2px] rounded-full forge-pop-in" style={{ background: ss?.color }}>
                            Your turn
                          </span>
                        )}
                        {allSetsDone && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-500 forge-pop">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-[17px] leading-snug">{meta.name}</h3>
                      <p className="text-[13px] text-zinc-400 mt-0.5">
                        {ex.targetSets}×{ex.targetReps} · {ss && !ss.last ? `straight into ${nextSS?.label}` : `${ex.restSec}s rest${ss ? ` after ${ss.label}` : ''}`}
                      </p>
                    </div>
                    <button
                      onClick={() => setActionExIdx(exIdx)}
                      className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#1C1C21] text-zinc-300 flex items-center justify-center forge-tap"
                      aria-label="Exercise options"
                    >
                      <MoreHorizontal className="w-5 h-5" />
                    </button>
                  </div>

                  {pinnedNote && (
                    <p className="text-sm text-zinc-300 bg-[#09090B] px-3.5 py-2.5 rounded-xl border border-white/[0.05]">
                      {pinnedNote}
                    </p>
                  )}

                  <div className="grid grid-cols-12 gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400 px-1">
                    <span className="col-span-2 text-center">Set</span>
                    <span className="col-span-2 text-center">Prev</span>
                    <span className="col-span-3 text-center">{profile.unit}</span>
                    <span className="col-span-3 text-center">Reps</span>
                    <span className="col-span-2 text-center">Done</span>
                  </div>

                  <div className="space-y-2">
                    {ex.sets.map((s, sIdx) => {
                      const workingNum = ex.sets.slice(0, sIdx + 1).filter((x) => x.type !== 'W').length;
                      // Last session only stored working sets, so match by working-set number
                      const prevSet = s.type === 'W' ? null : prev?.sets?.[workingNum - 1];
                      const cycleType = () => {
                        const order = ['N', 'W', 'D', 'F'];
                        updateSet(exIdx, sIdx, { type: order[(order.indexOf(s.type) + 1) % order.length] });
                      };

                      return (
                        <div
                          key={s.id}
                          className={`relative grid grid-cols-12 gap-1.5 items-center p-1 rounded-2xl transition ${
                            s.completed ? 'bg-emerald-500/12' : ''
                          }`}
                        >
                          {setFx[s.id] && <span key={setFx[s.id].stamp} className="forge-set-sweep" aria-hidden="true" />}
                          <button
                            onClick={cycleType}
                            className={`col-span-2 min-h-[44px] rounded-xl text-sm font-bold ${
                              s.type === 'W'
                                ? 'bg-amber-400/15 text-amber-400'
                                : s.type === 'D'
                                ? 'bg-sky-400/15 text-sky-400'
                                : s.type === 'F'
                                ? 'bg-rose-500/15 text-rose-400'
                                : 'bg-[#1C1C21] text-zinc-200'
                            }`}
                          >
                            {s.type === 'N' ? workingNum : s.type}
                          </button>

                          <button
                            onClick={() =>
                              prevSet && updateSet(exIdx, sIdx, { weight: prevSet.weight, reps: prevSet.reps })
                            }
                            className="col-span-2 min-h-[44px] text-center text-xs font-mono text-zinc-400 hover:text-zinc-200 truncate"
                          >
                            {prevSet ? `${prevSet.weight}×${prevSet.reps}` : '—'}
                          </button>

                          <input
                            type="number"
                            inputMode="decimal"
                            value={s.weight}
                            onChange={(e) =>
                              updateSet(exIdx, sIdx, {
                                weight: e.target.value === '' ? '' : clampNumber(e.target.value, 0, 2500),
                              })
                            }
                            placeholder="0"
                            className="col-span-3 min-h-[44px] rounded-xl bg-[#1C1C21] text-center font-bold text-base outline-none accent-focus"
                          />

                          <input
                            type="number"
                            inputMode="numeric"
                            value={s.reps}
                            onChange={(e) =>
                              updateSet(exIdx, sIdx, {
                                reps: e.target.value === '' ? '' : clampNumber(e.target.value, 0, 100),
                              })
                            }
                            placeholder="0"
                            className="col-span-3 min-h-[44px] rounded-xl bg-[#1C1C21] text-center font-bold text-base outline-none accent-focus"
                          />

                          <button
                            onClick={() => updateSet(exIdx, sIdx, { completed: !s.completed })}
                            className={`relative col-span-2 min-h-[44px] rounded-xl flex items-center justify-center transition active:scale-90 ${
                              s.completed
                                ? 'bg-emerald-500 text-zinc-950 shadow-[0_6px_16px_-6px_rgba(16,185,129,0.8)]'
                                : 'bg-[#1C1C21] text-zinc-400'
                            }`}
                            aria-label={s.completed ? 'Mark set not done' : 'Mark set done'}
                          >
                            <Check
                              key={s.completed ? 'on' : 'off'}
                              className={`w-5 h-5 stroke-[3] ${s.completed ? 'forge-check-pop' : ''}`}
                            />
                            {setFx[s.id] && (
                              <>
                                <SparkBurst key={`b-${setFx[s.id].stamp}`} color="#10B981" count={10} radius={30} />
                                <span key={`t-${setFx[s.id].stamp}`} className="forge-float-up">
                                  {setFx[s.id].text}
                                </span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      onClick={() => {
                        const next = [...activeWorkout.exercises];
                        const last = next[exIdx].sets[next[exIdx].sets.length - 1];
                        next[exIdx] = {
                          ...next[exIdx],
                          sets: [
                            ...next[exIdx].sets,
                            {
                              id: `${ex.id}-${Date.now()}`,
                              type: 'N',
                              weight: last?.weight ?? '',
                              reps: last?.reps ?? 8,
                              rir: '',
                              completed: false,
                            },
                          ],
                        };
                        setActiveWorkout({ ...activeWorkout, exercises: next });
                      }}
                      className="min-h-[44px] text-sm font-semibold text-zinc-200 px-3.5 rounded-xl bg-[#1C1C21]"
                    >
                      + Add Set
                    </button>
                    {ex.sets.length > 1 && (
                      <button
                        onClick={() => removeSetWithUndo(exIdx, ex.sets.length - 1)}
                        className="min-h-[44px] px-3 text-sm text-zinc-400 hover:text-rose-400"
                      >
                        Remove Last
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            <button
              onClick={() => setAddExOpen(true)}
              className="w-full min-h-[50px] rounded-2xl border border-dashed border-white/15 text-sm font-semibold text-zinc-300"
            >
              + Add Exercise
            </button>
          </div>
        )}

        {activeWorkout.phase === 'cooldown' && (
          <div className="space-y-3.5 forge-fade">
            {activeWorkout.cooldown.length === 0 ? (
              <p className="text-sm text-zinc-500 text-center py-10">No cool-down stretches for this day.</p>
            ) : (
              activeWorkout.cooldown.map((cd, idx) => {
                const isRunning = stretchTimer.idx === idx;
                const remSec =
                  isRunning && stretchTimer.endTime ? Math.max(0, Math.ceil((stretchTimer.endTime - tick) / 1000)) : cd.durationSec;

                return (
                  <div key={cd.id} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-base">{cd.name}</p>
                      <p className="text-sm text-zinc-400">
                        {cd.durationSec}s {cd.perSide ? 'per side' : 'hold'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          if (isRunning) {
                            setStretchTimer({ idx: null, endTime: null, halfAlerted: false, perSide: false, totalSec: 45 });
                          } else {
                            const total = cd.perSide ? cd.durationSec * 2 : cd.durationSec;
                            setTick(Date.now());
                            setStretchTimer({
                              idx,
                              endTime: Date.now() + total * 1000,
                              halfAlerted: false,
                              perSide: cd.perSide,
                              totalSec: total,
                            });
                          }
                        }}
                        className={`min-h-[44px] px-3.5 rounded-xl text-sm font-mono font-bold ${
                          isRunning ? 'accent-bg' : 'bg-[#1C1C21] text-zinc-200'
                        }`}
                      >
                        {isRunning ? `${remSec}s` : 'Timer'}
                      </button>
                      <button
                        onClick={() => {
                          const next = [...activeWorkout.cooldown];
                          next[idx] = { ...cd, completed: !cd.completed };
                          setActiveWorkout({ ...activeWorkout, cooldown: next });
                          triggerHaptic(8);
                          if (!cd.completed && profile.soundEnabled) playSetPop(idx + 1);
                        }}
                        className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center ${
                          cd.completed ? 'bg-emerald-500 text-zinc-950 forge-pop' : 'bg-[#1C1C21] text-zinc-400'
                        }`}
                      >
                        <Check className="w-5 h-5 stroke-[3]" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        <div className="pt-4 text-center">
          {!confirmDiscard ? (
            <button onClick={() => setConfirmDiscard(true)} className="min-h-[44px] px-4 text-sm text-zinc-400 hover:text-rose-400">
              Discard Workout
            </button>
          ) : (
            <div className="inline-flex items-center gap-2.5 bg-rose-500/10 border border-rose-500/20 px-4 py-2.5 rounded-2xl">
              <span className="text-sm text-rose-400 font-semibold">Discard session?</span>
              <button onClick={onDiscard} className="min-h-[38px] px-3.5 rounded-xl bg-rose-500 text-white text-sm font-bold">
                Discard
              </button>
              <button onClick={() => setConfirmDiscard(false)} className="min-h-[38px] px-3.5 rounded-xl bg-[#1C1C21] text-zinc-200 text-sm">
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* FLOATING REST TIMER PILL */}
      {restRemainingSec > 0 && (
        <div
          style={{ bottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 14px), 20px)' }}
          className="fixed inset-x-0 mx-auto w-[calc(100%-2rem)] max-w-[448px] z-50"
        >
          <div
            className={`glass forge-rise rounded-[24px] pl-2.5 pr-2.5 py-2.5 flex items-center justify-between gap-2 ${
              restRemainingSec <= 3 ? 'forge-rest-urgent' : ''
            }`}
          >
            <div className="flex items-center gap-2.5">
              {/* Ring drains as rest runs out */}
              <div className="relative w-11 h-11 flex items-center justify-center">
                <svg className="forge-rest-ring absolute inset-0 -rotate-90" viewBox="0 0 44 44">
                  <circle cx="22" cy="22" r="19" fill="none" strokeWidth="4" className="stroke-zinc-800" />
                  <circle
                    cx="22"
                    cy="22"
                    r="19"
                    fill="none"
                    strokeWidth="4"
                    strokeLinecap="round"
                    className="accent-stroke"
                    strokeDasharray={2 * Math.PI * 19}
                    strokeDashoffset={2 * Math.PI * 19 * (1 - Math.min(1, restRemainingSec / Math.max(1, restTotalSec || 1)))}
                  />
                </svg>
                <Timer className="w-[18px] h-[18px] accent-text" />
              </div>
              <span className="text-[22px] font-extrabold font-mono text-zinc-100 tabular-nums">
                {restRemainingSec <= 3 ? (
                  <span key={restRemainingSec} className="forge-digit-tick accent-text">
                    {formatDuration(restRemainingSec)}
                  </span>
                ) : (
                  formatDuration(restRemainingSec)
                )}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  triggerHaptic(6);
                  onAdjustRest(-15);
                }}
                className="min-h-[42px] px-3 rounded-2xl bg-[#1C1C21] text-sm font-semibold text-zinc-200 forge-tap"
              >
                -15s
              </button>
              <button
                onClick={() => {
                  triggerHaptic(6);
                  onAdjustRest(15);
                }}
                className="min-h-[42px] px-3 rounded-2xl bg-[#1C1C21] text-sm font-semibold text-zinc-200 forge-tap"
              >
                +15s
              </button>
              <button
                onClick={() => {
                  triggerHaptic(8);
                  onSkipRest();
                }}
                className="min-h-[42px] px-3.5 rounded-2xl accent-bg text-sm font-bold forge-tap"
              >
                Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {actionExIdx !== null && activeWorkout.exercises[actionExIdx] && (
        <ExerciseActionSheet
          meta={getExerciseMeta(activeWorkout.exercises[actionExIdx].id)}
          pinnedNote={profile.pinnedNotes?.[activeWorkout.exercises[actionExIdx].id] || ''}
          onClose={() => setActionExIdx(null)}
          onPlateCalc={() => {
            const w = Number(activeWorkout.exercises[actionExIdx].sets.find((s) => s.weight)?.weight) || 135;
            setActionExIdx(null);
            onOpenPlateCalc(w);
          }}
          onAutoRamp={() => {
            insertAutoRamp(actionExIdx);
            setActionExIdx(null);
          }}
          onSwap={() => {
            setSwapExIdx(actionExIdx);
            setActionExIdx(null);
          }}
          onSaveNote={(txt) => onSavePinnedNote(activeWorkout.exercises[actionExIdx].id, txt)}
          onRemove={() => {
            const removed = activeWorkout.exercises[actionExIdx];
            const idx = actionExIdx;
            setActiveWorkout({
              ...activeWorkout,
              exercises: activeWorkout.exercises.filter((_, i) => i !== idx),
            });
            setActionExIdx(null);
            showToast('Exercise removed', () => {
              setActiveWorkout((prev) => {
                if (!prev || prev.exercises.includes(removed)) return prev;
                const copy = [...prev.exercises];
                copy.splice(idx, 0, removed);
                return { ...prev, exercises: copy };
              });
            });
          }}
        />
      )}

      {swapExIdx !== null && activeWorkout.exercises[swapExIdx] && (
        <SwapSheet
          current={getExerciseMeta(activeWorkout.exercises[swapExIdx].id)}
          allExercises={allExercises}
          lastExerciseMap={stats.lastExerciseMap}
          onClose={() => setSwapExIdx(null)}
          onPick={(ex) => {
            const idx = swapExIdx;
            setSwapExIdx(null);
            doSwap(idx, ex);
          }}
          onSearchAll={() => {
            setSwapSearchIdx(swapExIdx);
            setSwapExIdx(null);
          }}
        />
      )}

      {swapSearchIdx !== null && (
        <ExercisePickerModal
          title="Swap to any lift"
          exercises={allExercises}
          recentIds={recentIds}
          onClose={() => setSwapSearchIdx(null)}
          onSelect={(ex) => {
            const idx = swapSearchIdx;
            setSwapSearchIdx(null);
            doSwap(idx, ex);
          }}
        />
      )}

      {addExOpen && (
        <ExercisePickerModal
          title="Add Exercise"
          exercises={allExercises}
          recentIds={recentIds}
          onClose={() => setAddExOpen(false)}
          onSelect={(ex) => {
            setActiveWorkout({
              ...activeWorkout,
              exercises: [
                ...activeWorkout.exercises,
                {
                  id: ex.id,
                  targetSets: 3,
                  targetReps: '8-10',
                  restSec: 120,
                  supersetGroup: null,
                  sets: Array.from({ length: 3 }, (_, i) => ({
                    id: `${ex.id}-${Date.now()}-${i}`,
                    type: 'N',
                    weight: stats.lastExerciseMap[ex.id]?.sets?.[i]?.weight ?? stats.lastExerciseMap[ex.id]?.sets?.[0]?.weight ?? '',
                    reps: stats.lastExerciseMap[ex.id]?.sets?.[i]?.reps ?? 8,
                    rir: '',
                    completed: false,
                  })),
                },
              ],
            });
            setAddExOpen(false);
          }}
        />
      )}
    </div>
  );
}
export function ExerciseActionSheet({
  meta,
  pinnedNote,
  onClose,
  onPlateCalc,
  onAutoRamp,
  onSwap,
  onSaveNote,
  onRemove,
}) {
  const [note, setNote] = useState(pinnedNote);

  return (
    <Sheet onClose={onClose} label={meta.name} center={false} className="p-5 pt-6 space-y-4">
      {(close) => (
      <>
        <div className="flex items-center justify-between">
          <div className="min-w-0 pr-2">
            <h3 className="font-extrabold text-[17px] truncate">{meta.name}</h3>
            <p className="text-[12.5px] text-zinc-400">{meta.muscle} · {meta.equipment}</p>
          </div>
          <button onClick={close} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={onPlateCalc} className="p-3.5 rounded-2xl bg-[#1C1C21] text-left space-y-1.5 forge-tap">
            <Dumbbell className="w-5 h-5 accent-text" />
            <p className="text-sm font-semibold">Plate Calculator</p>
          </button>
          <button onClick={onAutoRamp} className="p-3.5 rounded-2xl bg-[#1C1C21] text-left space-y-1.5 forge-tap">
            <Flame className="w-5 h-5 accent-text" />
            <p className="text-sm font-semibold">Auto-Ramp Sets</p>
          </button>
          <button onClick={onSwap} className="p-3.5 rounded-2xl bg-[#1C1C21] text-left space-y-1.5 forge-tap">
            <ArrowLeftRight className="w-5 h-5 accent-text" />
            <p className="text-sm font-semibold">Swap Exercise</p>
          </button>
          <button onClick={onRemove} className="p-3.5 rounded-2xl bg-rose-500/10 text-rose-400 text-left space-y-1.5 forge-tap">
            <Trash2 className="w-5 h-5" />
            <p className="text-sm font-semibold">Remove</p>
          </button>
        </div>

        <div className="space-y-2 pt-1">
          <label className="text-[13px] text-zinc-400 font-semibold">Pinned Form / Seat Note</label>
          <div className="flex gap-2">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Pin #4, 1.25 lb plates..."
              className="flex-1 min-w-0 bg-[#1C1C21] rounded-xl px-3.5 py-2.5 text-base outline-none"
            />
            <button
              onClick={() => {
                onSaveNote(note);
                close();
              }}
              className="min-h-[44px] px-4 rounded-xl accent-bg text-sm font-bold forge-tap"
            >
              Save
            </button>
          </div>
        </div>
      </>
      )}
    </Sheet>
  );
}
