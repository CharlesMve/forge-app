// ============================================================================
// FIXING THE PAST
//  · Edit: anything from the last 7 days (typos, a set you forgot to tick)
//  · Add: a workout you did but didn't log, until 48 hours after that day ended
// It says plainly what it will and won't count for.
// ============================================================================
import { useMemo, useState } from 'react';
import { X, Plus, Trash2, Check, Minus, ChevronRight, Dumbbell } from 'lucide-react';
import { Sheet } from './Sheet.jsx';
import { Stepper } from './ui.jsx';
import { Haptic } from './Haptic.jsx';
import { ExercisePickerModal } from './modals/ExercisePickerModal.jsx';
import { triggerHaptic } from '../lib/feedback.js';
import { clampNumber } from '../lib/utils.js';
import { MIN_SETS, addDeadline, editableUntil, leftText } from '../lib/rules.js';
import { dayFromKey } from '../lib/trainPlan.js';
import { isTimed, measureOf } from '../lib/exerciseData.js';
import { secsOf } from '../lib/records.js';
import { parseRange } from '../lib/coach.js';
import { estimateMinutes } from '../lib/dayIdentity.js';
import { dateText } from '../lib/textFormat.js';

let n = 0;
const uid = () => `p${Date.now()}-${n++}`;
const longDay = (d) => dateText(d, 'en-US', { weekday: 'long', month: 'short', day: 'numeric' });

// A little box you type a number into
function Num({ value, onChange, label, max = 2500, decimal = false }) {
  const [t, setT] = useState(null);
  return (
    <input
      type="text"
      inputMode={decimal ? 'decimal' : 'numeric'}
      aria-label={label}
      placeholder="0"
      value={t ?? (value === '' || value === undefined || value === null ? '' : String(value))}
      onFocus={(e) => {
        setT(value === '' || value === undefined ? '' : String(value));
        setTimeout(() => e.target.select?.(), 0);
      }}
      onChange={(e) => {
        const v = e.target.value.replace(',', '.').replace(/[^\d.]/g, '');
        setT(v);
        onChange(v === '' ? '' : clampNumber(v, 0, max));
      }}
      onBlur={() => setT(null)}
      className="past-num"
    />
  );
}

export function PastWorkoutSheet({ workout = null, dayKey = null, routines, unit, lifts, stats, allExercises, getExerciseMeta, onSaveEdit, onAdd, onRun, onClose }) {
  const adding = !workout;
  const [routine, setRoutine] = useState(null); // adding: which day it was (false = freestyle)
  const [list, setList] = useState(() => (workout?.exercises || []).map((ex) => ({ ...ex, k: uid(), sets: ex.sets.map((s) => ({ ...s, k: uid() })) })));
  const [minutes, setMinutes] = useState(60);
  const [note, setNote] = useState(workout?.sessionNote || '');
  const [picking, setPicking] = useState(false);
  const recentIds = useMemo(() => Object.entries(stats.lastExerciseMap || {}).sort((a, b) => new Date(b[1].date) - new Date(a[1].date)).map(([id]) => id), [stats.lastExerciseMap]);
  const day = adding ? dayFromKey(dayKey) : new Date(workout.date);
  const sets = list.reduce((a, ex) => a + ex.sets.filter((s) => s.type !== 'W').length, 0);
  const left = leftText((adding ? addDeadline(dayKey) : editableUntil(workout)) - Date.now());

  // what you did last time is the best guess; you fix what was different
  const guess = (id, count, reps) => {
    const last = lifts[id]?.recent?.[0]?.sets || [];
    const timed = isTimed(getExerciseMeta(id));
    const lo = parseRange(reps)?.lo || (timed ? 30 : 8);
    return Array.from({ length: count }, (_, i) => {
      const s = last[i] || last[last.length - 1];
      return { k: uid(), type: 'N', completed: true, weight: s?.weight ?? '', ...(timed ? { secs: s ? secsOf(s) : lo, reps: '' } : { reps: s?.reps ?? lo }) };
    });
  };
  const pick = (r) => {
    triggerHaptic(10);
    setRoutine(r || false);
    if (!r) return;
    setList(r.exercises.map((ex) => ({ id: ex.id, supersetGroup: ex.supersetGroup || null, k: uid(), sets: guess(ex.id, Number(ex.targetSets) || 3, ex.targetReps) })));
    setMinutes(Math.max(30, estimateMinutes(r)));
  };
  const patch = (k, fn) => setList((l) => l.map((ex) => (ex.k === k ? fn(ex) : ex)));
  const patchSet = (k, sk, p) => patch(k, (ex) => ({ ...ex, sets: ex.sets.map((s) => (s.k === sk ? { ...s, ...p } : s)) }));
  const clean = () => list.filter((ex) => ex.sets.length).map(({ k: _k, ...ex }) => ({ ...ex, sets: ex.sets.map(({ k: _s, ...s }) => ({ ...s, completed: true })) }));

  return (
    <Sheet onClose={onClose} z={54} label={adding ? 'Add a workout' : 'Edit workout'} className="max-h-[92dvh] flex flex-col pt-6">
      {(close) => (
        <>
          <div className="px-5 pb-3 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="font-extrabold text-[20px] leading-tight">{adding ? (routine === null ? 'What did you do?' : routine ? routine.name : 'Freestyle') : `Edit ${workout.name}`}</h3>
              <p className="text-[14px] text-zinc-400 mt-0.5">
                {longDay(day)} · {left} left to {adding ? 'add it' : 'change it'}
              </p>
            </div>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4 space-y-3">

            {adding && routine === null ? (
              <div className="space-y-2">
                {routines.map((r) => (
                  <button key={r.id} onClick={() => pick(r)} className="w-full min-h-[62px] rounded-2xl bg-[#1C1C21] px-4 flex items-center justify-between gap-3 text-left vexel-tap">
                    <span className="min-w-0">
                      <span className="block text-[16px] font-bold truncate">{r.name}</span>
                      <span className="block text-[13.5px] text-zinc-400 truncate">{r.exercises.map((e) => getExerciseMeta(e.id).name).slice(0, 3).join(', ') || 'No lifts yet'}</span>
                    </span>
                    <ChevronRight className="w-5 h-5 text-zinc-500 flex-shrink-0" />
                  </button>
                ))}
                <button onClick={onRun} className="w-full min-h-[62px] rounded-2xl bg-[#1C1C21] px-4 flex items-center justify-between gap-3 text-left vexel-tap">
                  <span className="min-w-0">
                    <span className="block text-[16px] font-bold">Run</span>
                    <span className="block text-[13.5px] text-zinc-400">How long, and how far</span>
                  </span>
                  <ChevronRight className="w-5 h-5 text-zinc-500 flex-shrink-0" />
                </button>
                <button onClick={() => pick(null)} className="w-full min-h-[56px] rounded-2xl border border-dashed border-white/15 px-4 flex items-center gap-3 text-[15px] font-bold text-zinc-300 vexel-tap vexel-ss-add">
                  <Dumbbell className="w-5 h-5" /> Something else
                </button>
              </div>
            ) : (
              <>
                {list.map((ex) => {
                  const meta = getExerciseMeta(ex.id);
                  const m = measureOf(meta);
                  const timed = isTimed(meta);
                  return (
                    <div key={ex.k} className="rounded-[20px] bg-[#1C1C21] p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 pl-1">
                        <p className="text-[15.5px] font-bold leading-snug">{meta.name}</p>
                        <button onClick={() => setList((l) => l.filter((x) => x.k !== ex.k))} className="w-10 h-10 -mr-1 flex items-center justify-center text-zinc-500 flex-shrink-0" aria-label={`Remove ${meta.name}`}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      {ex.sets.map((s, i) => (
                        <div key={s.k} className="past-set">
                          <span className="text-[13.5px] font-extrabold text-zinc-500 text-center tabular-nums">{s.type === 'W' ? 'W' : ex.sets.slice(0, i + 1).filter((x) => x.type !== 'W').length}</span>
                          {m !== 'time' && (
                            <label>
                              <Num value={s.weight} onChange={(v) => patchSet(ex.k, s.k, { weight: v })} label={`Set ${i + 1} weight`} decimal />
                              <span>{m === 'body' ? `+${unit}` : unit}</span>
                            </label>
                          )}
                          <label className={m === 'time' ? 'col-span-2' : ''}>
                            {timed ? <Num value={secsOf(s)} onChange={(v) => patchSet(ex.k, s.k, { secs: v, reps: '' })} label={`Set ${i + 1} seconds`} max={7200} /> : <Num value={s.reps} onChange={(v) => patchSet(ex.k, s.k, { reps: v })} label={`Set ${i + 1} reps`} max={200} />}
                            <span>{timed ? 'sec' : 'reps'}</span>
                          </label>
                          <button onClick={() => patch(ex.k, (x) => ({ ...x, sets: x.sets.filter((y) => y.k !== s.k) }))} className="w-10 h-11 flex items-center justify-center text-zinc-500" aria-label={`Delete set ${i + 1}`}>
                            <Minus className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                      <button onClick={() => patch(ex.k, (x) => ({ ...x, sets: [...x.sets, { ...(x.sets[x.sets.length - 1] || guess(ex.id, 1, '')[0]), k: uid(), type: 'N' }] }))} className="min-h-[40px] px-2 text-[14px] font-bold accent-text flex items-center gap-1.5">
                        <Plus className="w-4 h-4" strokeWidth={2.6} /> Set
                      </button>
                    </div>
                  );
                })}
                <button onClick={() => setPicking(true)} className="w-full min-h-[50px] rounded-2xl border border-dashed border-white/15 text-[14.5px] font-bold text-zinc-300 flex items-center justify-center gap-1.5 vexel-tap vexel-ss-add">
                  <Plus className="w-4 h-4" strokeWidth={2.6} /> Add a lift
                </button>
                {adding && (
                  <div className="grid grid-cols-[1fr_160px] items-center gap-3 pt-1">
                    <span className="text-[15px] font-bold">How long it took</span>
                    <Stepper value={minutes} onChange={setMinutes} min={5} max={240} step={5} label="minutes" format={(v) => `${v} min`} />
                  </div>
                )}
                <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 300))} placeholder="A note (optional)" aria-label="Note" className="w-full bg-[#1C1C21] rounded-2xl px-4 py-3 text-base outline-none" />
              </>
            )}
          </div>

          {(!adding || routine !== null) && (
            <div className="px-5 pt-3 space-y-3 border-t border-white/[0.06]">
              {adding && (
                <div className="flex flex-wrap gap-1.5" aria-label="What it counts for">
                  {[['History', sets > 0], ['Charts', sets > 0], [sets >= MIN_SETS ? 'Streak' : `Streak (${MIN_SETS}+ sets)`, sets >= MIN_SETS], ['Plates', false], ['League', false]].map(([l, ok]) => (
                    <span key={l} className={`past-chip ${ok ? 'ok' : ''}`}>
                      {ok ? <Check className="w-3.5 h-3.5" strokeWidth={3} /> : <X className="w-3.5 h-3.5" strokeWidth={2.6} />} {l}
                    </span>
                  ))}
                </div>
              )}
              <button
                disabled={sets === 0}
                onClick={() => {
                  triggerHaptic([10, 30, 14]);
                  const exercises = clean();
                  if (adding) onAdd({ dayKey, routine: routine || null, exercises, minutes, note });
                  else onSaveEdit(workout, { exercises, sessionNote: note });
                  close();
                }}
                className="relative w-full min-h-[54px] rounded-2xl accent-bg font-extrabold text-[16.5px] vexel-tap disabled:opacity-40"
              >
                {adding ? `Add ${sets} set${sets === 1 ? '' : 's'}` : 'Save changes'}
                <Haptic />
              </button>
            </div>
          )}
          {picking && (
            <ExercisePickerModal
              title="Add a lift"
              exercises={allExercises}
              recentIds={recentIds}
              onClose={() => setPicking(false)}
              onSelect={(ex) => {
                setPicking(false);
                setList((l) => [...l, { id: ex.id, supersetGroup: null, k: uid(), sets: guess(ex.id, 3, '') }]);
              }}
            />
          )}
        </>
      )}
    </Sheet>
  );
}
