import { useState, useEffect } from 'react';
import {
  Dumbbell,
  Plus,
  Play,
  ChevronLeft,
  Trash2,
  Upload,
  Link2,
  Unlink,
} from 'lucide-react';
import { clampNumber } from '../lib/utils.js';
import { DEFAULT_ABS_MOVES } from '../constants.js';
import { ExercisePickerModal } from './modals/ExercisePickerModal.jsx';

// ============================================================================
// TAB 2: WORKOUTS (RICH ROUTINE CARDS + QUICK UTILITIES)
// ============================================================================
export function WorkoutsTab({
  routines,
  lastByRoutine,
  onSelectRoutine,
  onStartRoutine,
  onCreateRoutine,
  onOpenTransfer,
  onOpenPlateCalc,
  onStartFreestyle,
}) {
  return (
    <div className="flex flex-col">
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="sticky top-0 z-20 px-4 pb-3.5 bg-[#09090B]/85 backdrop-blur-xl border-b border-white/[0.06] flex items-center justify-between gap-2"
      >
        <h1 className="text-[30px] font-extrabold tracking-tight text-zinc-50">Workouts</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenTransfer}
            className="min-h-[44px] px-3.5 rounded-2xl bg-[#131316] border border-white/[0.08] text-zinc-200 text-sm font-semibold flex items-center gap-1.5 forge-tap"
          >
            <Upload className="w-4 h-4 accent-text" /> Import
          </button>
          <button
            onClick={onCreateRoutine}
            className="min-h-[44px] px-3.5 rounded-2xl accent-bg text-sm font-bold flex items-center gap-1 forge-tap"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" /> Day
          </button>
        </div>
      </header>

      <div className="px-4 pt-4 space-y-4 forge-stagger">
        {routines.length === 0 ? (
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-7 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl accent-muted-bg flex items-center justify-center mx-auto">
              <Dumbbell className="w-7 h-7" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-zinc-100">No Workout Days Yet</h3>
              <p className="text-sm text-zinc-400">
                Create your first custom day or import a workout JSON file to populate your split.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={onCreateRoutine}
                className="min-h-[48px] rounded-2xl accent-bg text-sm font-bold flex items-center justify-center gap-1.5 forge-tap"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" /> Create Day
              </button>
              <button
                onClick={onOpenTransfer}
                className="min-h-[48px] rounded-2xl bg-[#1C1C21] text-zinc-100 text-sm font-bold flex items-center justify-center gap-1.5 forge-tap"
              >
                <Upload className="w-4 h-4 accent-text" /> Import JSON
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            {routines.map((r) => {
              const lastDate = lastByRoutine[r.id];
              return (
                <div
                  key={r.id}
                  className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-[19px] font-bold text-zinc-100 leading-tight">{r.name}</h3>
                      <p className="text-sm text-zinc-400 mt-0.5">{r.subtitle || r.category}</p>
                    </div>
                    <span className="text-xs font-semibold text-zinc-400 bg-[#1C1C21] px-2.5 py-1 rounded-full">
                      {lastDate
                        ? `Last ${new Date(lastDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                        : `${r.exercises.length} lifts`}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <span className="text-xs font-medium text-zinc-300 bg-[#09090B] px-3 py-1 rounded-full border border-white/[0.06]">
                      {r.warmup.length} Warm-Up
                    </span>
                    <span className="text-xs font-medium text-zinc-300 bg-[#09090B] px-3 py-1 rounded-full border border-white/[0.06]">
                      {r.exercises.length} Exercises
                    </span>
                    <span className="text-xs font-medium text-zinc-300 bg-[#09090B] px-3 py-1 rounded-full border border-white/[0.06]">
                      {r.cooldown.length} Cool-Down
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      onClick={() => onSelectRoutine(r.id)}
                      className="min-h-[46px] rounded-2xl bg-[#1C1C21] text-zinc-200 text-sm font-semibold forge-tap"
                    >
                      Edit &amp; Warm-Up
                    </button>
                    <button
                      onClick={() => onStartRoutine(r)}
                      className="min-h-[46px] rounded-2xl accent-bg text-sm font-bold flex items-center justify-center gap-1.5 forge-tap"
                    >
                      <Play className="w-4 h-4 fill-current" /> Start
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Quick Utility Cards */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            onClick={onOpenPlateCalc}
            className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 text-left space-y-2 forge-tap"
          >
            <Dumbbell className="w-5 h-5 accent-text" />
            <p className="text-[15px] font-bold text-zinc-100">Plate Calculator</p>
            <p className="text-[13px] text-zinc-400">Barbell load helper</p>
          </button>
          <button
            onClick={onStartFreestyle}
            className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 text-left space-y-2 forge-tap"
          >
            <Plus className="w-5 h-5 accent-text" />
            <p className="text-[15px] font-bold text-zinc-100">Freestyle</p>
            <p className="text-[13px] text-zinc-400">Empty custom session</p>
          </button>
        </div>
      </div>
    </div>
  );
}
export function DayDetailEditor({
  routine,
  allExercises,
  getExerciseMeta,
  onBack,
  onStart,
  onSave,
  onDuplicate,
  onDelete,
  onAddCustomExercise,
  showToast,
}) {
  const [segment, setSegment] = useState('warmup');
  const [draft, setDraft] = useState(routine);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setDraft(routine);
    setConfirmDelete(false);
  }, [routine.id]);

  const commit = (next) => {
    setDraft(next);
    onSave(next);
  };

  return (
    <div className="flex flex-col forge-fade">
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="sticky top-0 z-20 px-4 pb-3 bg-[#09090B]/85 backdrop-blur-xl border-b border-white/[0.06] flex items-center justify-between"
      >
        <button
          onClick={onBack}
          className="min-h-[44px] flex items-center gap-1 text-base font-semibold text-zinc-300 hover:text-white"
        >
          <ChevronLeft className="w-5 h-5" /> Workouts
        </button>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onDuplicate(draft)}
            className="min-h-[44px] px-3.5 rounded-2xl bg-[#1C1C21] text-zinc-200 text-sm font-semibold forge-tap"
          >
            Duplicate
          </button>
          <button
            onClick={onStart}
            className="min-h-[44px] px-4 rounded-2xl accent-bg text-sm font-bold flex items-center gap-1.5 forge-tap"
          >
            <Play className="w-4 h-4 fill-current" /> Start
          </button>
        </div>
      </header>

      <div className="px-4 pt-4 space-y-5">
        <div className="space-y-1.5">
          <input
            value={draft.name}
            onChange={(e) => commit({ ...draft, name: e.target.value })}
            className="w-full bg-transparent text-[26px] font-extrabold tracking-tight outline-none"
            placeholder="Day Name"
          />
          <input
            value={draft.subtitle}
            onChange={(e) => commit({ ...draft, subtitle: e.target.value })}
            className="w-full bg-transparent text-base text-zinc-400 outline-none"
            placeholder="Focus (e.g. Horizontal Strength)"
          />
        </div>

        <div className="grid grid-cols-3 p-1.5 rounded-2xl bg-[#131316] border border-white/[0.07]">
          {[
            { id: 'warmup', label: `Warm-Up (${draft.warmup.length})` },
            { id: 'workout', label: `Lifts (${draft.exercises.length})` },
            { id: 'cooldown', label: `Cool-Down (${draft.cooldown.length})` },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setSegment(s.id)}
              className={`min-h-[42px] rounded-xl text-[13px] font-semibold transition ${
                segment === s.id ? 'bg-[#1C1C21] accent-text' : 'text-zinc-400'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {segment === 'warmup' && (
          <div className="space-y-3 forge-fade">
            {draft.warmup.map((item, idx) => (
              <div key={item.id} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <input
                    value={item.name}
                    onChange={(e) => {
                      const next = [...draft.warmup];
                      next[idx] = { ...item, name: e.target.value };
                      commit({ ...draft, warmup: next });
                    }}
                    className="bg-transparent font-bold text-base flex-1 outline-none"
                  />
                  <button
                    onClick={() => commit({ ...draft, warmup: draft.warmup.filter((_, i) => i !== idx) })}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={item.type}
                    onChange={(e) => {
                      const next = [...draft.warmup];
                      next[idx] = {
                        ...item,
                        type: e.target.value,
                        moves: e.target.value === 'Circuit Timer' ? item.moves || [...DEFAULT_ABS_MOVES] : item.moves,
                      };
                      commit({ ...draft, warmup: next });
                    }}
                    className="bg-[#1C1C21] text-base text-zinc-200 rounded-xl px-3 py-2.5 outline-none"
                  >
                    <option value="Circuit Timer">Circuit Timer</option>
                    <option value="Run / Cardio">Run / Cardio</option>
                    <option value="Mobility / Reps">Mobility / Reps</option>
                    <option value="Ramp-Up">Ramp-Up</option>
                  </select>
                  <input
                    value={item.detail || ''}
                    onChange={(e) => {
                      const next = [...draft.warmup];
                      next[idx] = { ...item, detail: e.target.value };
                      commit({ ...draft, warmup: next });
                    }}
                    placeholder="Duration / reps"
                    className="bg-[#1C1C21] text-base text-zinc-200 rounded-xl px-3 py-2.5 outline-none"
                  />
                </div>
                {item.type === 'Circuit Timer' && (
                  <div className="pt-1 space-y-1.5">
                    <p className="text-[13px] text-zinc-400 font-semibold">Circuit Moves (comma-separated)</p>
                    <input
                      value={(item.moves || DEFAULT_ABS_MOVES).join(', ')}
                      onChange={(e) => {
                        const next = [...draft.warmup];
                        next[idx] = {
                          ...item,
                          moves: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        };
                        commit({ ...draft, warmup: next });
                      }}
                      className="w-full bg-[#1C1C21] text-base text-zinc-200 rounded-xl px-3 py-2.5 outline-none"
                    />
                  </div>
                )}
              </div>
            ))}
            <button
              onClick={() =>
                commit({
                  ...draft,
                  warmup: [
                    ...draft.warmup,
                    { id: `wu-${Date.now()}`, name: 'New Warm-Up', type: 'Mobility / Reps', detail: '2 × 10 reps' },
                  ],
                })
              }
              className="w-full min-h-[50px] rounded-2xl border border-dashed border-white/15 text-sm font-semibold text-zinc-300"
            >
              + Add Warm-Up Item
            </button>
          </div>
        )}

        {segment === 'workout' && (
          <div className="space-y-3 forge-fade">
            {draft.exercises.map((ex, idx) => {
              const meta = getExerciseMeta(ex.id);
              const isSS = Boolean(ex.supersetGroup);
              return (
                <div
                  key={`${ex.id}-${idx}`}
                  className={`rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3 ${
                    isSS ? 'accent-left' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-base">{meta.name}</p>
                      <p className="text-[13px] text-zinc-400">{meta.muscle} · {meta.equipment}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          const next = [...draft.exercises];
                          next[idx] = { ...ex, supersetGroup: isSS ? null : 'ss-1' };
                          commit({ ...draft, exercises: next });
                        }}
                        className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center ${
                          isSS ? 'accent-muted-bg' : 'text-zinc-400'
                        }`}
                        title="Toggle Superset Link"
                      >
                        {isSS ? <Link2 className="w-5 h-5" /> : <Unlink className="w-5 h-5" />}
                      </button>
                      <button
                        onClick={() => commit({ ...draft, exercises: draft.exercises.filter((_, i) => i !== idx) })}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <label className="space-y-1">
                      <span className="text-xs text-zinc-400 font-semibold uppercase">Sets</span>
                      <input
                        type="number"
                        value={ex.targetSets}
                        onChange={(e) => {
                          const next = [...draft.exercises];
                          next[idx] = { ...ex, targetSets: clampNumber(e.target.value, 1, 20) };
                          commit({ ...draft, exercises: next });
                        }}
                        className="w-full bg-[#1C1C21] rounded-xl px-3 py-2.5 text-base outline-none font-semibold"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs text-zinc-400 font-semibold uppercase">Reps</span>
                      <input
                        value={ex.targetReps}
                        onChange={(e) => {
                          const next = [...draft.exercises];
                          next[idx] = { ...ex, targetReps: e.target.value };
                          commit({ ...draft, exercises: next });
                        }}
                        className="w-full bg-[#1C1C21] rounded-xl px-3 py-2.5 text-base outline-none font-semibold"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs text-zinc-400 font-semibold uppercase">Rest (s)</span>
                      <input
                        type="number"
                        value={ex.restSec}
                        onChange={(e) => {
                          const next = [...draft.exercises];
                          next[idx] = { ...ex, restSec: clampNumber(e.target.value, 15, 600) };
                          commit({ ...draft, exercises: next });
                        }}
                        className="w-full bg-[#1C1C21] rounded-xl px-3 py-2.5 text-base outline-none font-semibold"
                      />
                    </label>
                  </div>
                </div>
              );
            })}
            <button
              onClick={() => setPickerOpen(true)}
              className="w-full min-h-[50px] rounded-2xl border border-dashed border-white/15 text-sm font-semibold text-zinc-300"
            >
              + Add Exercise
            </button>
          </div>
        )}

        {segment === 'cooldown' && (
          <div className="space-y-3 forge-fade">
            {draft.cooldown.map((cd, idx) => (
              <div key={cd.id} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <input
                    value={cd.name}
                    onChange={(e) => {
                      const next = [...draft.cooldown];
                      next[idx] = { ...cd, name: e.target.value };
                      commit({ ...draft, cooldown: next });
                    }}
                    className="bg-transparent font-bold text-base flex-1 outline-none"
                  />
                  <button
                    onClick={() => commit({ ...draft, cooldown: draft.cooldown.filter((_, i) => i !== idx) })}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex items-center gap-2.5">
                  <input
                    type="number"
                    value={cd.durationSec}
                    onChange={(e) => {
                      const next = [...draft.cooldown];
                      next[idx] = { ...cd, durationSec: clampNumber(e.target.value, 10, 300) };
                      commit({ ...draft, cooldown: next });
                    }}
                    className="w-24 bg-[#1C1C21] rounded-xl px-3 py-2.5 text-base outline-none font-semibold"
                  />
                  <span className="text-sm text-zinc-400">sec</span>
                  <button
                    onClick={() => {
                      const next = [...draft.cooldown];
                      next[idx] = { ...cd, perSide: !cd.perSide };
                      commit({ ...draft, cooldown: next });
                    }}
                    className={`ml-auto min-h-[44px] px-3.5 rounded-xl text-sm font-semibold ${
                      cd.perSide ? 'accent-muted-bg' : 'bg-[#1C1C21] text-zinc-300'
                    }`}
                  >
                    {cd.perSide ? 'Per Side' : 'Single Hold'}
                  </button>
                </div>
              </div>
            ))}
            <button
              onClick={() =>
                commit({
                  ...draft,
                  cooldown: [
                    ...draft.cooldown,
                    { id: `cd-${Date.now()}`, name: 'New Stretch', durationSec: 45, perSide: true, note: '' },
                  ],
                })
              }
              className="w-full min-h-[50px] rounded-2xl border border-dashed border-white/15 text-sm font-semibold text-zinc-300"
            >
              + Add Cool-Down Stretch
            </button>
          </div>
        )}

        <div className="pt-4 pb-6 text-center">
          {!confirmDelete ? (
            <button
              onClick={() => setConfirmDelete(true)}
              className="min-h-[44px] px-4 text-sm font-semibold text-zinc-500 hover:text-rose-400"
            >
              Delete Workout Day
            </button>
          ) : (
            <div className="inline-flex items-center gap-2.5 bg-rose-500/10 border border-rose-500/20 px-4 py-2.5 rounded-2xl">
              <span className="text-sm text-rose-400 font-semibold">Delete {draft.name}?</span>
              <button onClick={() => onDelete(draft.id)} className="min-h-[38px] px-3.5 rounded-xl bg-rose-500 text-white text-sm font-bold">
                Delete
              </button>
              <button onClick={() => setConfirmDelete(false)} className="min-h-[38px] px-3.5 rounded-xl bg-[#1C1C21] text-zinc-200 text-sm">
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {pickerOpen && (
        <ExercisePickerModal
          title="Add Exercise"
          exercises={allExercises}
          onClose={() => setPickerOpen(false)}
          onAddCustom={onAddCustomExercise}
          onSelect={(ex) => {
            commit({
              ...draft,
              exercises: [
                ...draft.exercises,
                { id: ex.id, targetSets: 3, targetReps: '8-10', restSec: 120, supersetGroup: null, note: '' },
              ],
            });
            setPickerOpen(false);
            showToast(`Added ${ex.name}`);
          }}
        />
      )}
    </div>
  );
}
