import { useState, useEffect, useMemo, useRef, useLayoutEffect } from 'react';
import {
  Plus,
  Play,
  ChevronLeft,
  ChevronUp,
  ChevronDown,
  Trash2,
  Upload,
  Link2,
  ArrowUpDown,
  Check,
} from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { splitColors, dayIdentity, dayMuscles, DAY_COLORS, DAY_EMOJIS, estimateMinutes } from '../lib/dayIdentity.js';
import { MiniBody } from './MuscleMap.jsx';
import { Stepper, Toggle } from './ui.jsx';
import { supersetLayout, isLinked, linkWithNext, unlinkFromNext, tidySupersets } from '../lib/supersets.js';

const WARMUP_TYPES = [
  { id: 'Mobility / Reps', emoji: '🤸' },
  { id: 'Run / Cardio', emoji: '🏃' },
  { id: 'Circuit Timer', emoji: '⏱️' },
  { id: 'Ramp-Up', emoji: '📈' },
];
import { SplitWheel } from './workouts/SplitWheel.jsx';
import { RoutineCard } from './workouts/RoutineCard.jsx';
import { QuickBuilder } from './workouts/QuickBuilder.jsx';
import { LiftCollection } from './workouts/LiftCollection.jsx';
import { DEFAULT_ABS_MOVES } from '../constants.js';
import { ExercisePickerModal } from './modals/ExercisePickerModal.jsx';

// ============================================================================
// TAB 2: WORKOUTS: rotation wheel, collectible day cards, quick builder,
// lift collection and quick tools
// ============================================================================
export function WorkoutsTab({
  routines,
  lastByRoutine,
  workouts = [],
  allExercises = [],
  getExerciseMeta,
  profile,
  isLight,
  nextRoutineId,
  onSelectRoutine,
  onStartRoutine,
  onCreateRoutine,
  onOpenTransfer,
  onOpenPlateCalc,
  onStartFreestyle,
  onReorder,
  onSaveAsDay,
  showToast,
  lastExerciseMap = {},
}) {
  const [reorder, setReorder] = useState(false);
  const colors = useMemo(() => splitColors(routines), [routines]);
  const identities = useMemo(() => {
    const out = {};
    routines.forEach((r) => (out[r.id] = dayIdentity(r, getExerciseMeta, colors[r.id])));
    return out;
  }, [routines, getExerciseMeta, colors]);
  const sessionsBy = useMemo(() => {
    const c = {};
    workouts.forEach((w) => {
      if (w.routineId) c[w.routineId] = (c[w.routineId] || 0) + 1;
    });
    return c;
  }, [workouts]);
  const weekMin = routines.length
    ? Math.round(
        (routines.reduce((a, r) => a + identities[r.id].estMin, 0) / routines.length) * Math.max(1, profile.weeklyTarget || 4)
      )
    : 0;

  // Smoothly slide rows into their new spots when the order changes
  const rowRefs = useRef({});
  const prevTops = useRef(null);
  const move = (idx, dir) => {
    const j = idx + dir;
    if (j < 0 || j >= routines.length) return;
    triggerHaptic(8);
    prevTops.current = {};
    Object.entries(rowRefs.current).forEach(([id, el]) => {
      if (el) prevTops.current[id] = el.getBoundingClientRect().top;
    });
    const next = [...routines];
    [next[idx], next[j]] = [next[j], next[idx]];
    onReorder(next);
  };
  useLayoutEffect(() => {
    const prev = prevTops.current;
    if (!prev) return;
    prevTops.current = null;
    Object.entries(rowRefs.current).forEach(([id, el]) => {
      if (!el || prev[id] === undefined || !el.animate) return;
      const dy = prev[id] - el.getBoundingClientRect().top;
      if (Math.abs(dy) < 1) return;
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], {
        duration: 460,
        easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      });
    });
  }, [routines]);

  return (
    <div className="flex flex-col">
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="sticky top-0 z-20 px-4 pb-3.5 glass-bar border-b border-white/[0.06] flex items-center justify-between gap-2"
      >
        <div>
          <h1 className="text-[30px] font-extrabold tracking-tight text-zinc-50 leading-tight">Workouts</h1>
          {routines.length > 0 && (
            <p className="text-[12.5px] text-zinc-400 -mt-0.5">
              {routines.length} days · ~{Math.floor(weekMin / 60) ? `${Math.floor(weekMin / 60)}h ` : ''}
              {weekMin % 60}m a week
            </p>
          )}
        </div>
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

      <div className="px-4 pt-4 space-y-4">
        {routines.length === 0 ? (
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-7 text-center space-y-4 forge-pop-in">
            <div className="text-[44px] forge-float">🎡</div>
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-zinc-100">Build your rotation</h3>
              <p className="text-sm text-zinc-400">
                Create a day, import a plan, or let the Quick Builder below put a session together.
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
          <>
            <SplitWheel
              routines={routines}
              colors={colors}
              identities={identities}
              nextId={nextRoutineId}
              onStart={onStartRoutine}
              onEdit={onSelectRoutine}
              soundEnabled={profile.soundEnabled}
            />

            <div className="flex items-center justify-between px-1 pt-1">
              <h2 className="text-lg font-bold text-zinc-100">Your days</h2>
              {routines.length > 1 && (
                <button
                  onClick={() => {
                    triggerHaptic(8);
                    setReorder(!reorder);
                  }}
                  className={`min-h-[36px] px-3 rounded-xl text-[13px] font-semibold flex items-center gap-1.5 forge-tap ${
                    reorder ? 'accent-bg' : 'bg-[#131316] border border-white/[0.08] text-zinc-300'
                  }`}
                >
                  {reorder ? <Check className="w-4 h-4" /> : <ArrowUpDown className="w-4 h-4" />}
                  {reorder ? 'Done' : 'Reorder'}
                </button>
              )}
            </div>

            {reorder ? (
              <div className="space-y-2 forge-fade">
                <p className="text-[12.5px] text-zinc-400 px-1">The order is your rotation: after the last day it loops back to the first.</p>
                {routines.map((r, idx) => (
                  <div
                    key={r.id}
                    ref={(el) => (rowRefs.current[r.id] = el)}
                    className="rounded-2xl bg-[#131316] border border-white/[0.07] p-2.5 pl-3 flex items-center gap-3 forge-reorder-row"
                    style={{ '--day': colors[r.id] }}
                  >
                    <span className="w-7 text-center text-[13px] font-black text-zinc-500 tabular-nums">{idx + 1}</span>
                    <span className="w-10 h-10 rounded-xl flex items-center justify-center text-xl forge-day-badge">{identities[r.id].emoji}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold text-[15px] text-zinc-100 truncate">{r.name}</span>
                      <span className="block text-[12px] text-zinc-400">{identities[r.id].typeLabel} · ~{identities[r.id].estMin} min</span>
                    </span>
                    <button
                      onClick={() => move(idx, -1)}
                      disabled={idx === 0}
                      className="w-10 h-10 rounded-xl bg-[#1C1C21] flex items-center justify-center forge-tap disabled:opacity-25"
                      aria-label={`Move ${r.name} up`}
                    >
                      <ChevronUp className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => move(idx, 1)}
                      disabled={idx === routines.length - 1}
                      className="w-10 h-10 rounded-xl bg-[#1C1C21] flex items-center justify-center forge-tap disabled:opacity-25"
                      aria-label={`Move ${r.name} down`}
                    >
                      <ChevronDown className="w-5 h-5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-3.5">
                {routines.map((r, idx) => (
                  <RoutineCard
                    key={r.id}
                    r={r}
                    index={idx}
                    identity={identities[r.id]}
                    isNext={r.id === nextRoutineId}
                    lastDate={lastByRoutine[r.id]}
                    sessions={sessionsBy[r.id] || 0}
                    getExerciseMeta={getExerciseMeta}
                    onEdit={onSelectRoutine}
                    onStart={onStartRoutine}
                  />
                ))}
              </div>
            )}
          </>
        )}

        <QuickBuilder
          workouts={workouts}
          profile={profile}
          allExercises={allExercises}
          getExerciseMeta={getExerciseMeta}
          lastExerciseMap={lastExerciseMap}
          nextRoutine={routines.find((r) => r.id === nextRoutineId) || null}
          onStart={onStartRoutine}
          onSaveAsDay={onSaveAsDay}
        />

        <LiftCollection
          workouts={workouts}
          allExercises={allExercises}
          getExerciseMeta={getExerciseMeta}
          unit={profile.unit}
          isLight={isLight}
          onLoadBar={onOpenPlateCalc}
          showToast={showToast}
        />

        {/* Quick tools */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => onOpenPlateCalc(profile.unit === 'kg' ? 60 : 135)}
            className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 text-left space-y-2 forge-tap forge-tool"
          >
            <span className="block text-[26px] forge-tool-icon">🧮</span>
            <p className="text-[15px] font-bold text-zinc-100">Plate Calculator</p>
            <p className="text-[13px] text-zinc-400">What goes on the bar</p>
          </button>
          <button
            onClick={onStartFreestyle}
            className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 text-left space-y-2 forge-tap forge-tool"
          >
            <span className="block text-[26px] forge-tool-icon">🎨</span>
            <p className="text-[15px] font-bold text-zinc-100">Freestyle</p>
            <p className="text-[13px] text-zinc-400">Blank session, add as you go</p>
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
  dayColor = 'var(--accent)',
  autoEmoji = '💪',
  recentIds = [],
}) {
  const [segment, setSegment] = useState('workout');
  const [showLook, setShowLook] = useState(false);
  const [draft, setDraft] = useState(routine);
  const [pickerOpen, setPickerOpen] = useState(false); // true = add, number = replace that index
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [leaving, setLeaving] = useState(null); // `${field}:${key}` animating out
  const [justAdded, setJustAdded] = useState(null);
  const draftRef = useRef(routine);
  draftRef.current = draft;
  const rowRefs = useRef({});
  const prevTops = useRef(null);

  // Switched to a different day while open (e.g. Duplicate): start at the top.
  // (Opening the editor fresh is handled by the app's per-screen scroll memory.)
  const shownId = useRef(routine.id);
  useEffect(() => {
    if (shownId.current === routine.id) return;
    shownId.current = routine.id;
    setDraft(routine);
    setConfirmDelete(false);
    setShowLook(false);
    window.scrollTo({ top: 0 });
  }, [routine.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (next) => {
    draftRef.current = next;
    setDraft(next);
    onSave(next);
  };

  // Stable keys for exercises (the same lift can appear twice)
  const exKeys = (() => {
    const seen = {};
    return draft.exercises.map((ex) => {
      seen[ex.id] = (seen[ex.id] || 0) + 1;
      return `${ex.id}#${seen[ex.id]}`;
    });
  })();

  const patchItem = (field, idx, patch) => {
    const list = [...draftRef.current[field]];
    list[idx] = { ...list[idx], ...patch };
    commit({ ...draftRef.current, [field]: list });
  };

  // Animate an item out, then remove it (with undo)
  const removeItem = (field, idx, key, label) => {
    triggerHaptic([10, 30, 10]);
    setLeaving(`${field}:${key}`);
    setTimeout(() => {
      setLeaving(null);
      const cur = draftRef.current;
      const removed = cur[field][idx];
      const remaining = cur[field].filter((_, i) => i !== idx);
      commit({ ...cur, [field]: field === 'exercises' ? tidySupersets(remaining) : remaining });
      showToast(`Removed ${label}`, () => {
        const now = draftRef.current;
        const list = [...now[field]];
        list.splice(Math.min(idx, list.length), 0, removed);
        commit({ ...now, [field]: list });
      });
    }, 260);
  };

  // Move with a springy slide (FLIP)
  const moveExercise = (idx, dir) => {
    const j = idx + dir;
    if (j < 0 || j >= draft.exercises.length) return;
    triggerHaptic(6);
    prevTops.current = {};
    Object.entries(rowRefs.current).forEach(([k, el]) => {
      if (el) prevTops.current[k] = el.getBoundingClientRect().top;
    });
    const next = [...draft.exercises];
    [next[idx], next[j]] = [next[j], next[idx]];
    commit({ ...draft, exercises: tidySupersets(next) });
  };
  useLayoutEffect(() => {
    const prev = prevTops.current;
    if (!prev) return;
    prevTops.current = null;
    Object.entries(rowRefs.current).forEach(([k, el]) => {
      if (!el || prev[k] === undefined || !el.animate) return;
      const dy = prev[k] - el.getBoundingClientRect().top;
      if (Math.abs(dy) < 1) return;
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], {
        duration: 480,
        easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      });
    });
  }, [draft.exercises]);

  useEffect(() => {
    if (!justAdded) return undefined;
    const t = setTimeout(() => {
      rowRefs.current[justAdded]?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    }, 60);
    const t2 = setTimeout(() => setJustAdded(null), 1200);
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
    };
  }, [justAdded]);

  const ssLayout = supersetLayout(draft.exercises);
  const toggleLink = (idx) => {
    const linked = isLinked(draft.exercises, idx);
    triggerHaptic(linked ? 8 : [8, 30, 12]);
    commit({ ...draft, exercises: linked ? unlinkFromNext(draft.exercises, idx) : linkWithNext(draft.exercises, idx) });
  };
  const dayMusclesNow = dayMuscles(draft, getExerciseMeta);
  const muscleList = Object.entries(dayMusclesNow).sort((a, b) => b[1] - a[1]);

  return (
    <div className="flex flex-col forge-fade">
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="sticky top-0 z-20 px-4 pb-3 glass-bar border-b border-white/[0.06] flex items-center justify-between"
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
        <div className="relative rounded-[24px] p-4 space-y-3 forge-editor-hero" style={{ '--day': draft.color || dayColor }}>
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                triggerHaptic(8);
                setShowLook(!showLook);
              }}
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-[28px] flex-shrink-0 forge-day-badge forge-tap"
              aria-label="Change this day's icon and colour"
            >
              {draft.emoji || autoEmoji}
            </button>
            <div className="flex-1 min-w-0">
              <input
                value={draft.name}
                onChange={(e) => commit({ ...draft, name: e.target.value })}
                className="w-full bg-transparent text-[24px] font-extrabold tracking-tight outline-none text-zinc-50"
                placeholder="Day Name"
              />
              <input
                value={draft.subtitle}
                onChange={(e) => commit({ ...draft, subtitle: e.target.value })}
                className="w-full bg-transparent text-[15px] text-zinc-400 outline-none"
                placeholder="Focus (e.g. Horizontal Strength)"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[12.5px] font-semibold">
            <span className="px-2.5 py-1 rounded-full bg-black/20 text-zinc-100">⏱ ~{estimateMinutes(draft)} min</span>
            <span className="px-2.5 py-1 rounded-full bg-black/20 text-zinc-100">
              🏋️ {draft.exercises.reduce((a, e) => a + (Number(e.targetSets) || 0), 0)} sets
            </span>
            <button onClick={() => setShowLook(!showLook)} className="px-2.5 py-1 rounded-full bg-black/20 text-zinc-100 forge-tap">
              🎨 {showLook ? 'Close' : 'Customize look'}
            </button>
          </div>
          {muscleList.length > 0 && !showLook && (
            <div className="flex items-center gap-3 pt-1 forge-fade">
              <MiniBody muscles={dayMusclesNow} color={draft.color || dayColor} className="w-[104px] flex-shrink-0" />
              <div className="flex flex-wrap gap-1.5 min-w-0">
                {muscleList.map(([m, n]) => (
                  <span key={m} className="px-2 py-[3px] rounded-lg text-[11.5px] font-bold forge-muscle-chip forge-pop-in" data-muscle={m}>
                    {m} <span className="opacity-75 tabular-nums">{n}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
          {showLook && (
            <div className="space-y-2.5 pt-1 forge-fade">
              <div className="flex gap-2 flex-wrap">
                {DAY_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      triggerHaptic(6);
                      commit({ ...draft, color: c });
                    }}
                    className={`w-8 h-8 rounded-full forge-tap ${(draft.color || dayColor) === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#09090B] scale-110' : ''}`}
                    style={{ background: c }}
                    aria-label={`Colour ${c}`}
                  />
                ))}
              </div>
              <div className="grid grid-cols-8 gap-1.5">
                {DAY_EMOJIS.map((em) => (
                  <button
                    key={em}
                    onClick={() => {
                      triggerHaptic(6);
                      commit({ ...draft, emoji: em });
                    }}
                    className={`aspect-square rounded-xl text-[20px] flex items-center justify-center forge-tap ${
                      (draft.emoji || autoEmoji) === em ? 'bg-white/25 scale-110' : 'bg-black/20'
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="relative grid grid-cols-3 p-1.5 rounded-2xl bg-[#131316] border border-white/[0.07]">
          <span
            className="absolute top-1.5 bottom-1.5 left-1.5 rounded-xl bg-[#1C1C21] forge-seg-pill"
            style={{
              width: 'calc((100% - 12px) / 3)',
              transform: `translateX(${['warmup', 'workout', 'cooldown'].indexOf(segment) * 100}%)`,
            }}
            aria-hidden="true"
          />
          {[
            { id: 'warmup', label: `Warm-Up (${draft.warmup.length})` },
            { id: 'workout', label: `Lifts (${draft.exercises.length})` },
            { id: 'cooldown', label: `Cool-Down (${draft.cooldown.length})` },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => {
                triggerHaptic(6);
                setSegment(s.id);
              }}
              className={`relative z-[1] min-h-[42px] rounded-xl text-[13px] font-semibold transition-colors ${
                segment === s.id ? 'accent-text' : 'text-zinc-400'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {segment === 'warmup' && (
          <div className="space-y-3 forge-fade">
            {draft.warmup.length === 0 && (
              <p className="text-center text-[14px] text-zinc-500 py-3">No warm-up yet. A couple of minutes here pays off.</p>
            )}
            {draft.warmup.map((item, idx) => {
              const typeDef = WARMUP_TYPES.find((t) => t.id === item.type) || WARMUP_TYPES[0];
              return (
                <div
                  key={item.id}
                  className={`rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3 forge-list-in ${leaving === `warmup:${item.id}` ? 'forge-collapse-out' : ''}`}
                  style={{ animationDelay: `${idx * 50}ms` }}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-10 h-10 rounded-xl bg-[#1C1C21] flex items-center justify-center text-[20px] flex-shrink-0 forge-type-icon" key={item.type}>
                      {typeDef.emoji}
                    </span>
                    <input
                      value={item.name}
                      onChange={(e) => patchItem('warmup', idx, { name: e.target.value })}
                      className="bg-transparent font-bold text-base flex-1 min-w-0 outline-none"
                    />
                    <button
                      onClick={() => removeItem('warmup', idx, item.id, item.name)}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-500 hover:text-rose-400 forge-tap"
                      aria-label={`Remove ${item.name}`}
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                  <div className="flex gap-1.5 overflow-x-auto -mx-4 px-4 no-scrollbar">
                    {WARMUP_TYPES.map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          triggerHaptic(5);
                          patchItem('warmup', idx, {
                            type: t.id,
                            moves: t.id === 'Circuit Timer' ? item.moves || [...DEFAULT_ABS_MOVES] : item.moves,
                          });
                        }}
                        className={`flex-shrink-0 min-h-[34px] px-3 rounded-full text-[12.5px] font-semibold forge-tap transition-colors ${
                          item.type === t.id ? 'accent-bg' : 'bg-[#1C1C21] text-zinc-300'
                        }`}
                      >
                        {t.emoji} {t.id}
                      </button>
                    ))}
                  </div>
                  <input
                    value={item.detail || ''}
                    onChange={(e) => patchItem('warmup', idx, { detail: e.target.value })}
                    placeholder="Duration / reps (e.g. 5 min, 2 × 10)"
                    className="w-full bg-[#1C1C21] text-base text-zinc-200 rounded-xl px-3 py-2.5 outline-none"
                  />
                  {item.type === 'Circuit Timer' && (
                    <div className="space-y-1.5 forge-fade">
                      <p className="text-[12px] text-zinc-400 font-semibold">Circuit moves (comma-separated)</p>
                      <input
                        value={(item.moves || DEFAULT_ABS_MOVES).join(', ')}
                        onChange={(e) => patchItem('warmup', idx, { moves: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })}
                        className="w-full bg-[#1C1C21] text-base text-zinc-200 rounded-xl px-3 py-2.5 outline-none"
                      />
                    </div>
                  )}
                </div>
              );
            })}
            <button
              onClick={() => {
                triggerHaptic(8);
                commit({
                  ...draft,
                  warmup: [...draft.warmup, { id: `wu-${Date.now()}`, name: 'New Warm-Up', type: 'Mobility / Reps', detail: '2 × 10 reps' }],
                });
              }}
              className="w-full min-h-[52px] rounded-2xl border border-dashed border-white/15 text-sm font-semibold text-zinc-300 flex items-center justify-center gap-2 forge-tap forge-add-btn"
            >
              <Plus className="w-4 h-4 accent-text forge-add-plus" /> Add Warm-Up Item
            </button>
          </div>
        )}

        {segment === 'workout' && (
          <div className="forge-fade">
            {draft.exercises.length === 0 && (
              <p className="text-center text-[14px] text-zinc-500 py-3">No lifts yet. Add your first one below.</p>
            )}
            {draft.exercises.map((ex, idx) => {
              const meta = getExerciseMeta(ex.id);
              const key = exKeys[idx];
              const ss = ssLayout[idx];
              const linkedNext = isLinked(draft.exercises, idx);
              const nextSS = ssLayout[idx + 1];
              return (
                <div key={key} ref={(el) => (rowRefs.current[key] = el)} className={leaving === `exercises:${key}` ? 'forge-collapse-out' : ''}>
                  <div
                    className={`relative rounded-[24px] bg-[#131316] border p-4 space-y-3 ${ss ? 'forge-ss-card' : 'border-white/[0.07]'} ${
                      ss?.first ? 'forge-ss-first' : ''
                    } ${ss?.last ? 'forge-ss-last' : ''} ${ss && !ss.first && !ss.last ? 'forge-ss-mid' : ''} ${justAdded === key ? 'forge-just-added' : ''}`}
                    style={{ '--day': draft.color || dayColor, '--ss': ss?.color }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        onClick={() => {
                          triggerHaptic(6);
                          setPickerOpen(idx);
                        }}
                        className="flex items-center gap-2.5 min-w-0 text-left forge-tap"
                        aria-label={`Change ${meta.name}`}
                      >
                        <span
                          key={ss?.label || idx}
                          className={`w-8 h-8 rounded-xl font-black flex items-center justify-center flex-shrink-0 text-white forge-num-badge ${ss ? 'text-[12.5px] forge-pop-in' : 'text-[14px]'}`}
                          style={{ background: ss ? ss.color : draft.color || dayColor }}
                        >
                          {ss ? ss.label : idx + 1}
                        </span>
                        <span className="min-w-0">
                          <span className="block font-bold text-base truncate">{meta.name}</span>
                          <span className="flex items-center gap-1.5 text-[12.5px] text-zinc-400">
                            <span className="px-1.5 py-[1px] rounded-md text-[11px] font-bold forge-muscle-chip" data-muscle={meta.muscle}>
                              {meta.muscle}
                            </span>
                            {meta.equipment}
                          </span>
                        </span>
                      </button>
                      <div className="flex items-center flex-shrink-0">
                        <button
                          onClick={() => moveExercise(idx, -1)}
                          disabled={idx === 0}
                          className="w-9 min-h-[44px] flex items-center justify-center text-zinc-400 disabled:opacity-20 forge-tap"
                          aria-label={`Move ${meta.name} up`}
                        >
                          <ChevronUp className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => moveExercise(idx, 1)}
                          disabled={idx === draft.exercises.length - 1}
                          className="w-9 min-h-[44px] flex items-center justify-center text-zinc-400 disabled:opacity-20 forge-tap"
                          aria-label={`Move ${meta.name} down`}
                        >
                          <ChevronDown className="w-5 h-5" />
                        </button>
                        <button
                          onClick={() => removeItem('exercises', idx, key, meta.name)}
                          className="w-10 min-h-[44px] flex items-center justify-center text-zinc-500 hover:text-rose-400 forge-tap"
                          aria-label={`Remove ${meta.name}`}
                        >
                          <Trash2 className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <span className="text-[11px] text-zinc-400 font-bold uppercase tracking-wide">Sets</span>
                        <Stepper value={Number(ex.targetSets) || 1} min={1} max={20} label="sets" onChange={(v) => patchItem('exercises', idx, { targetSets: v })} />
                      </div>
                      <label className="space-y-1">
                        <span className="text-[11px] text-zinc-400 font-bold uppercase tracking-wide">Reps</span>
                        <input
                          value={ex.targetReps}
                          onChange={(e) => patchItem('exercises', idx, { targetReps: e.target.value })}
                          className="w-full h-[46px] bg-[#1C1C21] rounded-xl px-3 text-base text-center outline-none font-bold"
                        />
                      </label>
                      <div className={`space-y-1 transition-opacity ${ss && !ss.last ? 'opacity-40' : ''}`} title={ss && !ss.last ? 'Rest happens after the last lift in the superset' : undefined}>
                        <span className="text-[11px] text-zinc-400 font-bold uppercase tracking-wide">{ss && !ss.last ? 'Rest (skipped)' : 'Rest'}</span>
                        <Stepper
                          value={Number(ex.restSec) || 90}
                          min={15}
                          max={600}
                          step={15}
                          label="rest"
                          format={(v) => (v >= 60 ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` : `${v}s`)}
                          onChange={(v) => patchItem('exercises', idx, { restSec: v })}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between min-h-[20px]">
                      {ss ? (
                        <span className="text-[12px] font-bold flex items-center gap-1.5 forge-ss-text" style={{ color: ss.color }}>
                          <Link2 className="w-3.5 h-3.5" /> Superset {ss.letter} · {ss.pos} of {ss.size}
                          <span className="text-zinc-500 font-semibold">{ss.last ? '· rest after this' : '· no rest, go to next'}</span>
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="text-[11.5px] text-zinc-500 tabular-nums">
                        ~{Math.round(((Number(ex.targetSets) || 3) * 45 + Math.max(0, (Number(ex.targetSets) || 3) - 1) * (Number(ex.restSec) || 90) + 60) / 60)} min
                      </span>
                    </div>
                  </div>
                  {/* between this card and the next: link / unlink as a superset */}
                  {idx < draft.exercises.length - 1 && (
                    <div className={`relative flex items-center justify-center ${linkedNext ? 'h-11' : 'h-10'}`}>
                      {linkedNext ? (
                        <>
                          <span className="absolute left-[30px] top-0 bottom-0 w-[3px] rounded-full forge-ss-rail" style={{ background: ss?.color }} aria-hidden="true" />
                          <button
                            onClick={() => toggleLink(idx)}
                            className="relative z-[2] pl-2.5 pr-2 py-1 rounded-full text-[11px] font-black tracking-[0.08em] text-white flex items-center gap-1.5 forge-ss-link forge-tap"
                            style={{ background: ss?.color }}
                            aria-label={`Unlink ${ss?.label} and ${nextSS?.label}`}
                          >
                            <Link2 className="w-3.5 h-3.5" /> {ss?.label} + {nextSS?.label} BACK-TO-BACK
                            <span className="ml-0.5 w-4 h-4 rounded-full bg-black/25 flex items-center justify-center text-[10px]">✕</span>
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => toggleLink(idx)}
                          className="px-2.5 py-1 rounded-full text-[11.5px] font-semibold text-zinc-500 flex items-center gap-1.5 forge-tap forge-ss-add"
                          aria-label={`Superset ${meta.name} with the next exercise`}
                        >
                          <Link2 className="w-3.5 h-3.5" /> Superset with next
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            <button
              onClick={() => {
                triggerHaptic(8);
                setPickerOpen(true);
              }}
              className="mt-3 w-full min-h-[56px] rounded-2xl border border-dashed border-white/15 text-sm font-semibold text-zinc-300 flex items-center justify-center gap-2 forge-tap forge-add-btn"
            >
              <Plus className="w-5 h-5 accent-text forge-add-plus" /> Add Exercise
            </button>
          </div>
        )}

        {segment === 'cooldown' && (
          <div className="space-y-3 forge-fade">
            {draft.cooldown.length === 0 && (
              <p className="text-center text-[14px] text-zinc-500 py-3">No stretches yet. Your future self says thanks.</p>
            )}
            {draft.cooldown.map((cd, idx) => (
              <div
                key={cd.id}
                className={`rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3 forge-list-in ${leaving === `cooldown:${cd.id}` ? 'forge-collapse-out' : ''}`}
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-10 h-10 rounded-xl bg-[#1C1C21] flex items-center justify-center text-[20px] flex-shrink-0">🧘</span>
                  <input
                    value={cd.name}
                    onChange={(e) => patchItem('cooldown', idx, { name: e.target.value })}
                    className="bg-transparent font-bold text-base flex-1 min-w-0 outline-none"
                  />
                  <button
                    onClick={() => removeItem('cooldown', idx, cd.id, cd.name)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-500 hover:text-rose-400 forge-tap"
                    aria-label={`Remove ${cd.name}`}
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
                <div className="grid grid-cols-[1fr_auto] gap-3 items-center">
                  <Stepper
                    value={Number(cd.durationSec) || 45}
                    min={10}
                    max={300}
                    step={5}
                    label="hold time"
                    format={(v) => `${v}s hold`}
                    onChange={(v) => patchItem('cooldown', idx, { durationSec: v })}
                  />
                  <label className="flex items-center gap-2 text-[13px] font-semibold text-zinc-300">
                    Each side
                    <Toggle on={Boolean(cd.perSide)} label="Each side" onChange={(on) => patchItem('cooldown', idx, { perSide: on })} />
                  </label>
                </div>
              </div>
            ))}
            <button
              onClick={() => {
                triggerHaptic(8);
                commit({
                  ...draft,
                  cooldown: [...draft.cooldown, { id: `cd-${Date.now()}`, name: 'New Stretch', durationSec: 45, perSide: true, note: '' }],
                });
              }}
              className="w-full min-h-[52px] rounded-2xl border border-dashed border-white/15 text-sm font-semibold text-zinc-300 flex items-center justify-center gap-2 forge-tap forge-add-btn"
            >
              <Plus className="w-4 h-4 accent-text forge-add-plus" /> Add Cool-Down Stretch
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
            <div className="inline-flex items-center gap-2.5 bg-rose-500/10 border border-rose-500/20 px-4 py-2.5 rounded-2xl forge-shake-in">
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

      {pickerOpen !== false && (
        <ExercisePickerModal
          title={pickerOpen === true ? 'Add Exercise' : 'Change Exercise'}
          subtitle={pickerOpen === true ? null : `Replacing ${getExerciseMeta(draft.exercises[pickerOpen]?.id).name}`}
          exercises={allExercises}
          recentIds={recentIds}
          onClose={() => setPickerOpen(false)}
          onAddCustom={onAddCustomExercise}
          onSelect={(ex) => {
            if (pickerOpen === true) {
              const cur = draftRef.current;
              const count = cur.exercises.filter((e) => e.id === ex.id).length;
              commit({
                ...cur,
                exercises: [...cur.exercises, { id: ex.id, targetSets: 3, targetReps: ex.compound ? '6-10' : '8-12', restSec: ex.compound ? 120 : 75, supersetGroup: null, note: '' }],
              });
              setJustAdded(`${ex.id}#${count + 1}`);
              showToast(`Added ${ex.name}`);
            } else {
              patchItem('exercises', pickerOpen, { id: ex.id });
              showToast(`Changed to ${ex.name}`);
            }
            setPickerOpen(false);
          }}
        />
      )}
    </div>
  );
}
