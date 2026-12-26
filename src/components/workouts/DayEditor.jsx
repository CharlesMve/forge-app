// ============================================================================
// DAY EDITOR: one day of your rotation, its lifts, warm-up and cool-down.
// Nothing is saved until you tap Save (or answer the question on your way out);
// see useLeaving in app/useDays.js.
// ============================================================================
import { useState, useEffect, useMemo, useRef, useLayoutEffect } from 'react';
import { Check, Copy, Plus, Play, ChevronLeft, ChevronUp, ChevronDown, Trash2, Link2, Timer, Dumbbell, Palette } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { dayMuscles, DAY_COLORS, DAY_EMOJIS, estimateMinutes } from '../../lib/dayIdentity.js';
import { isTimed, musclesOf, repsFor, swapReps } from '../../lib/exerciseData.js';
import { MiniBody } from '../MuscleMap.jsx';
import { DayIcon } from '../DayIcon.jsx';
import { MuscleTag, MuscleTags } from '../MuscleTags.jsx';
import { Stepper, Toggle } from '../ui.jsx';
import { usePane } from '../../app/pane.jsx';
import { supersetLayout, isLinked, linkWithNext, unlinkFromNext, tidySupersets } from '../../lib/supersets.js';
import { DEFAULT_ABS_MOVES } from '../../constants.js';
import { dayHasWork } from '../../lib/routines.js';
import { dropDraft, keepDraft, readDraft, sameDay } from '../../app/useDays.js';
import { ExercisePickerModal } from '../modals/ExercisePickerModal.jsx';

const WARMUP_TYPES = [
  { id: 'Mobility / Reps', emoji: '🤸' },
  { id: 'Run / Cardio', emoji: '🏃' },
  { id: 'Circuit Timer', emoji: '⏱️' },
  { id: 'Ramp-Up', emoji: '📈' },
];

// The circuit's moves as one line of text. It keeps exactly what you're typing (commas and spaces included);
// the list is worked out from it as you go
function MovesInput({ moves, onChange }) {
  const [text, setText] = useState(moves.join(', '));
  return (
    <input
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        onChange(e.target.value.split(',').map((x) => x.trim()).filter(Boolean));
      }}
      onBlur={() => setText(moves.join(', '))}
      aria-label="Circuit moves"
      className="w-full bg-[#1C1C21] text-base text-zinc-200 rounded-xl px-3 py-2.5 outline-none"
    />
  );
}
export function DayEditor({
  routine,
  allExercises,
  getExerciseMeta,
  isNew = false,
  editor, // where the way out looks to see if there's anything to save
  onBack,
  onStart,
  onSave,
  onSaved,
  onDuplicate,
  onDelete,
  onAddCustomExercise,
  showToast,
  dayColor = 'var(--accent)',
  autoEmoji = '💪',
  recentIds = [],
}) {
  const pane = usePane();
  const [segment, setSegment] = useState('workout');
  const [showLook, setShowLook] = useState(false);
  const [draft, setDraft] = useState(() => readDraft(routine.id) || routine);
  const [pickerOpen, setPickerOpen] = useState(false); // true = add, number = replace that index
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [leaving, setLeaving] = useState(null); // `${field}:${key}` animating out
  const [justAdded, setJustAdded] = useState(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const rowRefs = useRef({});
  const prevTops = useRef(null);

  // (a different day, like the copy Duplicate just made, is a new editor: it starts at the top)
  useEffect(() => {
    pane.scroller()?.scrollTo({ top: 0 });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const full = dayHasWork(draft);
  const changed = useMemo(() => !sameDay(draft, routine), [draft, routine]);
  // (a new day with nothing in it isn't worth a question: it just doesn't happen)
  const dirty = isNew ? full : changed;
  const commit = (next) => {
    draftRef.current = next;
    setDraft(next);
    if (sameDay(next, routine)) dropDraft();
    else keepDraft(next, isNew);
  };
  useLayoutEffect(() => {
    editor.current = { day: draft, was: isNew ? null : routine, dirty, isNew, save: () => onSave(draftRef.current) };
  });
  useEffect(
    () => () => {
      editor.current = null;
    },
    [editor]
  );
  const saveNow = () => {
    if (!dirty) return;
    triggerHaptic([10, 30, 14]);
    onSave(draftRef.current);
    dropDraft();
    onSaved(draftRef.current);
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
    const target = draftRef.current[field][idx];
    setTimeout(() => {
      setLeaving(null);
      const cur = draftRef.current;
      // by the item itself: another one may have gone in the meantime
      const at = cur[field].indexOf(target) >= 0 ? cur[field].indexOf(target) : idx;
      const removed = cur[field][at];
      if (!removed) return;
      const remaining = cur[field].filter((_, i) => i !== at);
      commit({ ...cur, [field]: field === 'exercises' ? tidySupersets(remaining) : remaining });
      showToast(`Removed ${label}`, () => {
        const now = draftRef.current;
        const list = [...now[field]];
        list.splice(Math.min(at, list.length), 0, removed);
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
  const mains = new Set(draft.exercises.map((e) => musclesOf(getExerciseMeta(e.id))[0]?.m));

  return (
    <div className="flex flex-col forge-fade">
      {/* Floating glass controls over a soft fade, no flat bar */}
      <div className="forge-topbar on forge-editor-bar">
        <div className="forge-topbar-fade" style={{ height: 'calc(env(safe-area-inset-top, 0px) + 74px)' }} />
        <div className="forge-topbar-row" style={{ top: 'max(calc(env(safe-area-inset-top, 0px) + 6px), 10px)' }}>
          <button onClick={onBack} className="forge-topbar-pill glass forge-tap pl-2.5 pr-4" aria-label="Back to Workouts">
            <ChevronLeft className="w-5 h-5" strokeWidth={2.6} />
            <span className="text-[15px] font-bold">Workouts</span>
          </button>
          <div className="forge-topbar-actions">
            {!isNew && (
              <button onClick={onStart} className="forge-head-btn glass with-text forge-tap" aria-label="Start this day">
                <Play className="w-4 h-4 fill-current" /> <span>Start</span>
              </button>
            )}
            <button onClick={saveNow} disabled={!dirty} className={`forge-head-btn primary with-text save forge-tap ${dirty ? 'due' : ''}`} aria-label="Save this day">
              <Check className="w-[18px] h-[18px]" strokeWidth={3} /> <span>Save</span>
            </button>
          </div>
        </div>
      </div>

      <div className="px-4 space-y-5" style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 66px), 70px)' }}>
        <div className="relative p-4 space-y-3 forge-editor-hero" style={{ '--day': draft.color || dayColor }}>
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                triggerHaptic(8);
                setShowLook(!showLook);
              }}
              className="day-badge big forge-tap"
              aria-label="Change this day's icon and color"
            >
              <DayIcon emoji={draft.emoji || autoEmoji} size={38} />
            </button>
            <div className="flex-1 min-w-0">
              <input
                value={draft.name}
                onChange={(e) => commit({ ...draft, name: e.target.value })}
                className="w-full bg-transparent text-[24px] font-extrabold tracking-tight outline-none text-zinc-50"
                placeholder="Day name"
              />
              <input
                value={draft.subtitle}
                onChange={(e) => commit({ ...draft, subtitle: e.target.value })}
                className="w-full bg-transparent text-[15px] text-zinc-400 outline-none"
                placeholder="Focus (chest and triceps)"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[12.5px] font-semibold">
            <span className="qb-tag"><Timer /> ~{estimateMinutes(draft)} min</span>
            <span className="qb-tag">
              <Dumbbell /> {draft.exercises.reduce((a, e) => a + (Number(e.targetSets) || 0), 0)} sets
            </span>
            <button onClick={() => setShowLook(!showLook)} className="qb-tag forge-tap">
              <Palette /> {showLook ? 'Close' : 'Look'}
            </button>
          </div>
          {muscleList.length > 0 && !showLook && (
            <div className="flex items-center gap-3 pt-1 forge-fade">
              <MiniBody muscles={dayMusclesNow} color={draft.color || dayColor} className="w-[104px] flex-shrink-0" />
              <div className="mus-row min-w-0">
                {muscleList.map(([m, n]) => (
                  <MuscleTag key={m} m={m} main={mains.has(m)} className="forge-pop-in">
                    <b>{Number.isInteger(n) ? n : n.toFixed(1)}</b>
                  </MuscleTag>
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
                    className={`w-8 h-8 rounded-[9px] forge-tap ${(draft.color || dayColor) === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#09090B] scale-110' : ''}`}
                    style={{ background: `color-mix(in srgb, ${c} 74%, #6B5E52)` }}
                    aria-label={`Color ${c}`}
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
                    <DayIcon emoji={em} size={26} />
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
            { id: 'warmup', label: `Warm-up (${draft.warmup.length})` },
            { id: 'workout', label: `Lifts (${draft.exercises.length})` },
            { id: 'cooldown', label: `Cool-down (${draft.cooldown.length})` },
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
              <p className="text-center text-[14px] text-zinc-500 py-3">No warm-up yet.</p>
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
                      <MovesInput key={item.id} moves={item.moves || DEFAULT_ABS_MOVES} onChange={(moves) => patchItem('warmup', idx, { moves })} />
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
              <Plus className="w-4 h-4 accent-text forge-add-plus" /> Add a warm-up
            </button>
          </div>
        )}

        {segment === 'workout' && (
          <div className="forge-fade">
            {draft.exercises.length === 0 && (
              <p className="text-center text-[14px] text-zinc-500 py-3">No lifts yet.</p>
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
                          <span className="block font-bold text-[16.5px] leading-[1.2] line-clamp-2">{meta.name}</span>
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
                    <MuscleTags ex={meta} after={<span className="mus-gear ml-auto">{meta.equipment}</span>} />
                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <span className="text-[12.5px] text-zinc-400 font-semibold">Sets</span>
                        <Stepper value={Number(ex.targetSets) || 1} min={1} max={20} label="sets" onChange={(v) => patchItem('exercises', idx, { targetSets: v })} />
                      </div>
                      <label className="space-y-1">
                        <span className="text-[12.5px] text-zinc-400 font-semibold">{isTimed(meta) ? 'Seconds' : 'Reps'}</span>
                        <input
                          value={ex.targetReps}
                          onChange={(e) => patchItem('exercises', idx, { targetReps: e.target.value })}
                          className="w-full h-[46px] bg-[#1C1C21] rounded-xl px-3 text-base text-center outline-none font-bold"
                        />
                      </label>
                      <div className={`space-y-1 transition-opacity ${ss && !ss.last ? 'opacity-40' : ''}`} title={ss && !ss.last ? 'Rest happens after the last lift in the superset' : undefined}>
                        <span className="text-[12.5px] text-zinc-400 font-semibold">{ss && !ss.last ? 'Rest (skipped)' : 'Rest'}</span>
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
                            className="relative z-[2] pl-2.5 pr-2 py-1 rounded-full text-[12px] font-bold text-white flex items-center gap-1.5 forge-ss-link forge-tap"
                            style={{ background: ss?.color }}
                            aria-label={`Unlink ${ss?.label} and ${nextSS?.label}`}
                          >
                            <Link2 className="w-3.5 h-3.5" /> {ss?.label} + {nextSS?.label} back to back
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
              <Plus className="w-5 h-5 accent-text forge-add-plus" /> Add a lift
            </button>
          </div>
        )}

        {segment === 'cooldown' && (
          <div className="space-y-3 forge-fade">
            {draft.cooldown.length === 0 && (
              <p className="text-center text-[14px] text-zinc-500 py-3">No stretches yet.</p>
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
              <Plus className="w-4 h-4 accent-text forge-add-plus" /> Add a stretch
            </button>
          </div>
        )}

        <div className={`pt-4 pb-6 text-center ${isNew ? 'hidden' : ''}`}>
          {!confirmDelete ? (
            <div className="flex items-center justify-center gap-2">
              <button onClick={onDuplicate} className="min-h-[44px] px-4 text-sm font-semibold text-zinc-400 flex items-center gap-1.5 forge-tap">
                <Copy className="w-4 h-4" /> Duplicate
              </button>
              <button onClick={() => setConfirmDelete(true)} className="min-h-[44px] px-4 text-sm font-semibold text-zinc-500 hover:text-rose-400 flex items-center gap-1.5 forge-tap">
                <Trash2 className="w-4 h-4" /> Delete this day
              </button>
            </div>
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
          title={pickerOpen === true ? 'Add a lift' : 'Change the lift'}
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
                exercises: [...cur.exercises, { id: ex.id, targetSets: 3, targetReps: repsFor(ex), restSec: ex.compound ? 120 : 75, supersetGroup: null, note: '' }],
              });
              setJustAdded(`${ex.id}#${count + 1}`);
              showToast(`Added ${ex.name}`);
            } else {
              const old = draftRef.current.exercises[pickerOpen];
              patchItem('exercises', pickerOpen, { id: ex.id, targetReps: swapReps(getExerciseMeta(old.id), ex, old.targetReps) });
              showToast(`Changed to ${ex.name}`);
            }
            setPickerOpen(false);
          }}
        />
      )}
    </div>
  );
}
