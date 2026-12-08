import { useState, useEffect } from 'react';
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
import { playTone, playChime, triggerHaptic } from '../lib/feedback.js';
import { clampNumber, formatDuration } from '../lib/utils.js';
import { DEFAULT_ABS_MOVES } from '../constants.js';
import { ExercisePickerModal } from './modals/ExercisePickerModal.jsx';

// ============================================================================
// ACTIVE WORKOUT SHEET (SAFE-AREA AWARE + 44PX TOUCH TARGETS)
// ============================================================================
export function ActiveWorkoutSheet({
  activeWorkout,
  setActiveWorkout,
  elapsedSec,
  restRemainingSec,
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
  const [swapExIdx, setSwapExIdx] = useState(null);
  const [addExOpen, setAddExOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const [absState, setAbsState] = useState({ running: false, moveIdx: 0, phase: 'work', endTime: null });
  const [runState, setRunState] = useState({ running: false, startTime: null, accumulatedSec: 0 });
  const [stretchTimer, setStretchTimer] = useState({ idx: null, endTime: null, halfAlerted: false, perSide: false, totalSec: 45 });
  const [tick, setTick] = useState(Date.now());

  useEffect(() => {
    if (!absState.running && !runState.running && stretchTimer.idx === null) return;
    const iv = setInterval(() => {
      const now = Date.now();
      setTick(now);

      if (absState.running && absState.endTime && now >= absState.endTime) {
        if (profile.soundEnabled) playChime();
        const circuitItem = activeWorkout.warmup.find((w) => w.type === 'Circuit Timer');
        const moves = circuitItem?.moves?.length ? circuitItem.moves : DEFAULT_ABS_MOVES;
        const workSec = circuitItem?.workSec || 45;
        const restSec = circuitItem?.restSec || 15;

        if (absState.phase === 'work') {
          setAbsState((s) => ({ ...s, phase: 'rest', endTime: now + restSec * 1000 }));
        } else if (absState.moveIdx + 1 < moves.length) {
          setAbsState((s) => ({ ...s, moveIdx: s.moveIdx + 1, phase: 'work', endTime: now + workSec * 1000 }));
        } else {
          setAbsState({ running: false, moveIdx: 0, phase: 'work', endTime: null });
          showToast('7-Min Abs Complete!');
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

  const updateSet = (exIdx, setIdx, patch) => {
    const next = [...activeWorkout.exercises];
    const sets = [...next[exIdx].sets];
    const wasDone = sets[setIdx].completed;
    sets[setIdx] = { ...sets[setIdx], ...patch };
    next[exIdx] = { ...next[exIdx], sets };
    setActiveWorkout({ ...activeWorkout, exercises: next });

    if (!wasDone && patch.completed && sets[setIdx].type !== 'W') {
      onStartRest(next[exIdx].restSec || 120);
      triggerHaptic(12);
      if (profile.soundEnabled) playTone(740, 0.08, 'sine', 0.1);
    } else if (!wasDone && patch.completed) {
      triggerHaptic(8);
    }
  };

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
    const bar = profile.barWeight || 45;
    const r5 = (n) => Math.max(bar, Math.round(n / 5) * 5);
    const ramps = [
      { id: `w1-${Date.now()}`, type: 'W', weight: bar, reps: 10, rir: '', completed: false },
      { id: `w2-${Date.now()}`, type: 'W', weight: r5(workingW * 0.5), reps: 5, rir: '', completed: false },
      { id: `w3-${Date.now()}`, type: 'W', weight: r5(workingW * 0.75), reps: 3, rir: '', completed: false },
      { id: `w4-${Date.now()}`, type: 'W', weight: r5(workingW * 0.9), reps: 1, rir: '', completed: false },
    ];
    next[exIdx] = { ...next[exIdx], sets: [...ramps, ...next[exIdx].sets.filter((s) => s.type !== 'W')] };
    setActiveWorkout({ ...activeWorkout, exercises: next });
    showToast('Inserted 4 ramp-up sets');
  };

  const runElapsedSec =
    runState.accumulatedSec + (runState.running && runState.startTime ? Math.floor((tick - runState.startTime) / 1000) : 0);

  return (
    <div className="fixed inset-0 z-50 bg-[#09090B] text-zinc-100 flex flex-col w-full max-w-[480px] mx-auto forge-sheet">
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="px-4 pb-3 border-b border-white/[0.08] space-y-3 bg-[#09090B]/95 backdrop-blur-xl"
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
            <p className="text-sm font-mono text-zinc-400">{formatDuration(elapsedSec)}</p>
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
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 pb-32">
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
                            Move {absState.moveIdx + 1}/{(w.moves || DEFAULT_ABS_MOVES).length} · {absState.phase}
                          </p>
                          <p className="text-base font-bold mt-0.5">
                            {(w.moves || DEFAULT_ABS_MOVES)[absState.moveIdx]}
                          </p>
                        </div>
                        <span className="text-[28px] font-extrabold font-mono text-zinc-100 tabular-nums">
                          {absState.running && absState.endTime
                            ? `${Math.max(0, Math.ceil((absState.endTime - tick) / 1000))}s`
                            : `${w.workSec || 45}s`}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            if (absState.running) {
                              setAbsState((s) => ({ ...s, running: false, endTime: null }));
                            } else {
                              setAbsState((s) => ({
                                ...s,
                                running: true,
                                endTime: Date.now() + (w.workSec || 45) * 1000,
                              }));
                            }
                          }}
                          className="flex-1 min-h-[46px] rounded-xl accent-bg font-bold text-sm"
                        >
                          {absState.running ? 'Pause' : 'Start Circuit'}
                        </button>
                        <button
                          onClick={() =>
                            setAbsState({
                              running: false,
                              moveIdx: (absState.moveIdx + 1) % (w.moves || DEFAULT_ABS_MOVES).length,
                              phase: 'work',
                              endTime: null,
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
                        placeholder="Or enter time manually (e.g. 8:15)"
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
              const isSS = Boolean(ex.supersetGroup);
              const allSetsDone = ex.sets.length > 0 && ex.sets.every((s) => s.completed);

              return (
                <div
                  key={`${ex.id}-${exIdx}`}
                  className={`rounded-[24px] bg-[#131316] border p-4 space-y-3.5 transition-all duration-300 ${
                    allSetsDone ? 'border-emerald-500/40' : 'border-white/[0.07]'
                  } ${isSS ? 'accent-left' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        {isSS && (
                          <span className="text-xs font-bold uppercase tracking-wider accent-text">
                            Superset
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
                        {ex.targetSets}×{ex.targetReps} · {ex.restSec}s rest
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
                          className={`grid grid-cols-12 gap-1.5 items-center p-1 rounded-2xl transition ${
                            s.completed ? 'bg-emerald-500/12' : ''
                          }`}
                        >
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
                            className={`col-span-2 min-h-[44px] rounded-xl flex items-center justify-center transition active:scale-90 ${
                              s.completed
                                ? 'bg-emerald-500 text-zinc-950 forge-pop'
                                : 'bg-[#1C1C21] text-zinc-400'
                            }`}
                          >
                            <Check className="w-5 h-5 stroke-[3]" />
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
                        }}
                        className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center ${
                          cd.completed ? 'bg-emerald-500 text-zinc-950' : 'bg-[#1C1C21] text-zinc-400'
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
          className="fixed inset-x-0 mx-auto w-[calc(100%-2rem)] max-w-[448px] z-50 forge-sheet"
        >
          <div className="rounded-2xl bg-[#131316] border accent-border px-4 py-3 shadow-2xl flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Timer className="w-5 h-5 accent-text" />
              <span className="text-lg font-extrabold font-mono text-zinc-100 tabular-nums">
                {formatDuration(restRemainingSec)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onAdjustRest(-15)}
                className="min-h-[40px] px-3 rounded-xl bg-[#1C1C21] text-sm font-semibold text-zinc-200"
              >
                -15s
              </button>
              <button
                onClick={() => onAdjustRest(15)}
                className="min-h-[40px] px-3 rounded-xl bg-[#1C1C21] text-sm font-semibold text-zinc-200"
              >
                +15s
              </button>
              <button
                onClick={onSkipRest}
                className="min-h-[40px] px-3.5 rounded-xl accent-muted-bg text-sm font-bold"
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

      {swapExIdx !== null && (
        <ExercisePickerModal
          title="Swap Exercise"
          exercises={allExercises.filter(
            (e) => e.muscle === getExerciseMeta(activeWorkout.exercises[swapExIdx]?.id).muscle
          )}
          onClose={() => setSwapExIdx(null)}
          onSelect={(ex) => {
            const next = [...activeWorkout.exercises];
            next[swapExIdx] = { ...next[swapExIdx], id: ex.id };
            setActiveWorkout({ ...activeWorkout, exercises: next });
            setSwapExIdx(null);
            showToast(`Swapped to ${ex.name}`);
          }}
        />
      )}

      {addExOpen && (
        <ExercisePickerModal
          title="Add Exercise"
          exercises={allExercises}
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
                    weight: '',
                    reps: 8,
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
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center p-4">
      <div
        style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 14px), 20px)' }}
        className="w-full max-w-[440px] rounded-[28px] bg-[#131316] border border-white/10 p-5 space-y-4 forge-sheet"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base truncate pr-2">{meta.name}</h3>
          <button onClick={onClose} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400">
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
            <ArrowLeftRight className="w-5 h-5 text-zinc-300" />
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
              className="flex-1 bg-[#1C1C21] rounded-xl px-3.5 py-2.5 text-base outline-none"
            />
            <button
              onClick={() => {
                onSaveNote(note);
                onClose();
              }}
              className="min-h-[44px] px-4 rounded-xl accent-bg text-sm font-bold"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
