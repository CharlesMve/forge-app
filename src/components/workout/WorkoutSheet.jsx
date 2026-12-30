// ============================================================================
// THE WORKOUT SCREEN
// One lift open at a time (the one you're on), with Marcus and today's number
// in it. Finish a lift, say how it felt, and the next one opens.
// ============================================================================
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, X, Check, ArrowUpDown, Plus, Dumbbell, Flame, ArrowLeftRight, Trash2 } from 'lucide-react';
import { playSetPop, playExerciseComplete, playTick, playTone, playPRFanfare, triggerHaptic } from '../../lib/feedback.js';
import { formatDuration, clampNumber } from '../../lib/utils.js';
import { MIN_MINUTES, MIN_SETS } from '../../lib/rules.js';
import { supersetLayout, tidySupersets } from '../../lib/supersets.js';
import { prOfSet, addSetToBest, setText, prLabel, secsOf } from '../../lib/records.js';
import { isTimed, measureOf, repsFor, swapReps } from '../../lib/exerciseData.js';
import { versusTarget } from '../../lib/coach.js';
import { say, shortLift } from '../../lib/coachLines.js';
import { normalizeMuscle } from '../../lib/muscles.js';
import { useSticky, readSticky, writeSticky, HOUR } from '../../hooks/useSticky.js';
import { useCountdown, useElapsed } from '../../app/clock.js';
import { newSetId } from '../../app/useWorkout.js';
import { Sheet } from '../Sheet.jsx';
import { Segmented, Stepper } from '../ui.jsx';
import { Tube } from '../NeonSign.jsx';
import { Tally } from '../ink.jsx';
import { OnWall } from '../../app/Wall.jsx';
import { signText, wide } from '../../lib/neonType.js';
import { CameraButton } from '../GymPics.jsx';
import { Haptic } from '../Haptic.jsx';
import { SwapSheet } from '../SwapSheet.jsx';
import { ExercisePickerModal } from '../modals/ExercisePickerModal.jsx';
import { CoachSays, Marcus } from '../Marcus.jsx';
import { MuscleTags } from '../MuscleTags.jsx';
import { LiftSheet } from '../LiftSheet.jsx';
import { LiftCard } from './LiftCard.jsx';
import { HowToButton } from '../HowTo.jsx';
import { Phases } from './Phases.jsx';
import { ReorderList, moved } from './ReorderList.jsx';
import { SET_TYPES, targetSetFor } from './SetEditor.jsx';

const keyOf = (ex, i) => ex.k || `${ex.id}#${i}`;
const cloneBest = (b) => (b ? { ...b, tops: b.tops.map((t) => [...t]) } : null);

// ---------------------------------------------------------------- the top: its name still lit, the clock, your sets in chalk
const Clock = memo(function Clock({ startedAt }) {
  return (
    <span className="led" role="timer" aria-label="Time so far">
      <b>{formatDuration(useElapsed(startedAt))}</b>
    </span>
  );
});
// what's missing before it counts (then a little green lamp)
const Needs = memo(function Needs({ startedAt, done }) {
  const needMin = Math.max(0, MIN_MINUTES - Math.floor(useElapsed(startedAt) / 60));
  const needSets = Math.max(0, MIN_SETS - done);
  const ok = !needMin && !needSets;
  return (
    <p key={ok ? 'ok' : 'no'} className={`ws-need ${ok ? 'ok' : ''}`}>
      <i aria-hidden="true" />
      {ok ? 'it counts' : `${[needMin ? `${needMin} min` : null, needSets ? `${needSets} set${needSets === 1 ? '' : 's'}` : null].filter(Boolean).join(', ')} to count`}
    </p>
  );
});
function Title({ name }) {
  const text = signText(name);
  const size = Math.max(16, Math.min(28, Math.floor((Math.min(480, window.innerWidth) - 186) / Math.max(0.1, wide(text)))));
  return (
    <h1 style={{ fontSize: size }} aria-label={name}>
      <Tube text={text} />
    </h1>
  );
}

// ---------------------------------------------------------------- rest
const RestBar = memo(function RestBar({ endsAt, total, sound, next, onAdjust, onSkip }) {
  const left = useCountdown(endsAt);
  const last = useRef(null);
  useEffect(() => {
    if (!sound || left < 1 || left > 3 || last.current === left) return;
    last.current = left;
    playTick(left === 1);
  }, [left, sound]);
  if (!endsAt || left <= 0) return null;
  const LIGHTS = 24;
  const lit = Math.ceil((left / Math.max(1, total, left)) * LIGHTS);
  const text = formatDuration(left);
  return (
    <div className="ws-rest">
      <div className="ws-rest-in vexel-rise">
        <div className={`gymclock ${left <= 3 ? 'last' : ''}`}>
          <p className="gymclock-t" role="timer" aria-label={`${text} of rest left`}>
            {text.split('').map((c, i) => (
              <i key={text.length - i} className={c === ':' ? 'c' : ''} data-off="8" aria-hidden="true">
                {c}
              </i>
            ))}
          </p>
          {next && <p className="gymclock-n">{next.replace(/^./, (c) => c.toUpperCase())}</p>}
          <p className="gymclock-l" aria-hidden="true">
            {Array.from({ length: LIGHTS }, (_, i) => (
              <i key={i} className={i < lit ? 'on' : ''} />
            ))}
          </p>
        </div>
        <div className="ws-rest-keys">
          {[-15, 15].map((d) => (
            <button
              key={d}
              onClick={() => {
                triggerHaptic(6);
                onAdjust(d);
              }}
              className="press steel"
              aria-label={d < 0 ? '15 seconds less' : '15 seconds more'}
            >
              {d < 0 ? '−15' : '+15'}
              <Haptic />
            </button>
          ))}
          <button
            onClick={() => {
              triggerHaptic(8);
              onSkip();
            }}
            className="press skip"
          >
            Skip
            <Haptic />
          </button>
        </div>
      </div>
    </div>
  );
});

// ---------------------------------------------------------------- a PR, right now
// The lights go down and a sign comes on.
function PRFlash({ pr }) {
  const fits = (t, most) => Math.min(most, Math.floor((Math.min(480, window.innerWidth) - 40) / wide(t)));
  const kind = signText(prLabel(pr));
  const big = signText(pr.text);
  return (
    <div className="prn" role="status" aria-label={`${prLabel(pr)}: ${pr.name}, ${pr.text}`}>
      <span className="prn-dark" aria-hidden="true" />
      <div className="prn-in" aria-hidden="true">
        <p className="prn-kind" style={{ fontSize: fits(kind, 66) }}>
          <Tube text={kind} className="line" />
        </p>
        <p className="prn-big" style={{ fontSize: fits(big, 42) }}>
          <Tube text={big} className="line" />
        </p>
        <p className="prn-lift">{pr.name}</p>
        <Marcus mood="cheer" size={132} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- options for a lift
function LiftMenu({ meta, ex, note, onClose, onPlates, onRamp, onSwap, onOrder, onRemove, onRest, onSaveNote }) {
  const [text, setText] = useState(note);
  const opts = [
    ['Warm-up sets', 'Built up to your working weight', Flame, onRamp],
    ['Swap this lift', 'Machine taken? Pick a stand-in', ArrowLeftRight, onSwap],
    ['Plate calculator', 'What goes on the bar', Dumbbell, onPlates],
    ['Change the order', 'Drag lifts up or down', ArrowUpDown, onOrder],
  ].filter(([l]) => l !== 'Warm-up sets' || !isTimed(meta));
  return (
    <Sheet onClose={onClose} label={meta.name} center={false} className="p-5 pt-6 space-y-4">
      {(close) => (
        <>
          <div className="flex items-start justify-between">
            <div className="min-w-0 pr-2">
              <h3 className="font-extrabold text-[18px] leading-tight">{meta.name}</h3>
              <MuscleTags ex={meta} className="mt-2" />
            </div>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mt-1 -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
          <HowToButton meta={meta} kind="row" before={close} />
          <div className="rounded-2xl bg-[#1C1C21] divide-y divide-white/[0.06] overflow-hidden">
            {opts.map(([label, sub, Icon, fn]) => (
              <button key={label} onClick={fn} className="w-full min-h-[58px] px-4 flex items-center gap-3.5 text-left active:bg-white/5">
                <Icon className="w-5 h-5 accent-text flex-shrink-0" />
                <span>
                  <span className="block text-[15px] font-bold">{label}</span>
                  <span className="block text-[13px] text-zinc-400">{sub}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-[1fr_150px] items-center gap-3">
            <span className="text-[15px] font-bold">Rest after each set</span>
            <Stepper value={ex.restSec || 120} onChange={onRest} min={15} max={600} step={15} label="rest" format={(v) => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`} />
          </div>
          <div className="space-y-2">
            <label className="text-[14px] text-zinc-300 font-bold" htmlFor="lift-note">
              Note to yourself
            </label>
            <div className="flex gap-2">
              <input id="lift-note" value={text} onChange={(e) => setText(e.target.value)} placeholder="Seat on 4, narrow grip" className="flex-1 min-w-0 bg-[#1C1C21] rounded-xl px-3.5 py-2.5 text-base outline-none" />
              <button
                onClick={() => {
                  onSaveNote(text);
                  close();
                }}
                className="min-h-[46px] px-4 rounded-xl accent-bg text-[14.5px] font-bold vexel-tap"
              >
                Save
              </button>
            </div>
          </div>
          <button onClick={onRemove} className="w-full min-h-[48px] rounded-2xl bg-rose-500/10 text-rose-400 text-[15px] font-bold flex items-center justify-center gap-2 vexel-tap">
            <Trash2 className="w-4 h-4" /> Take it out of today
          </button>
        </>
      )}
    </Sheet>
  );
}

export function WorkoutSheet({
  aw, edit, stats, bests, lifts, profile, allExercises, getExerciseMeta, lastNote = null, planLift, onLight, onAddCustomExercise,
  rest, onStartRest, onAdjustRest, onStopRest, onMinimize, onDiscard, onFinish, onPlates, onPinNote, showToast, pics,
}) {
  const unit = profile.unit;
  const sound = profile.soundEnabled;
  const opts = { ttl: 12 * HOUR, scope: aw.startedAt };
  const [now, setNow] = useSticky('wk-now', { k: null, set: null }, opts); // the lift you opened, and the set
  const [menu, setMenu] = useState(null);
  const [type, setType] = useState(null); // { i, s }
  const [history, setHistory] = useState(null);
  const [swap, setSwap] = useState(null);
  const [swapAll, setSwapAll] = useState(null);
  const [adding, setAdding] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [dropping, setDropping] = useState(false);
  const [fx, setFx] = useState({});
  const [glow, setGlow] = useState(null);
  const [swapped, setSwapped] = useState(null);
  const [react, setReact] = useState(null); // Marcus on what just happened: { k, line, mood, id }
  const [pr, setPr] = useState(null);
  const cards = useRef({});
  const timers = useRef([]);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const awRef = useRef(aw);
  awRef.current = aw;

  const list = aw.exercises;
  const layout = useMemo(() => supersetLayout(list), [list]);
  const seed = `${aw.routineId}|${new Date(aw.startedAt).toDateString()}`;
  const totals = useMemo(() => {
    let done = 0;
    let total = 0;
    list.forEach((ex) => ex.sets.forEach((s) => s.type !== 'W' && (total++, s.completed && done++)));
    return { done, total };
  }, [list]);
  const allDone = totals.total > 0 && list.every((ex) => ex.sets.every((s) => s.completed));

  // the open lift: the one you picked, or the first with something left to do
  const firstLeft = list.findIndex((ex) => ex.sets.some((s) => !s.completed));
  let openIdx = list.findIndex((ex, i) => keyOf(ex, i) === now.k);
  if (openIdx < 0) openIdx = firstLeft >= 0 ? firstLeft : allDone ? -1 : 0;
  const openGroup = openIdx >= 0 && layout[openIdx] ? layout[openIdx].groupStart : null;
  const isOpen = (i) => i === openIdx || (openGroup !== null && layout[i]?.groupStart === openGroup);
  const recentIds = useMemo(() => Object.entries(stats.lastExerciseMap || {}).sort((a, b) => new Date(b[1].date) - new Date(a[1].date)).map(([id]) => id), [stats.lastExerciseMap]);

  // an empty freestyle: lifts you know whose muscles have had a few days off
  const rested = useMemo(() => {
    if (list.length) return [];
    const last = {};
    recentIds.forEach((id) => {
      const m = normalizeMuscle(getExerciseMeta(id)?.muscle);
      const at = new Date(stats.lastExerciseMap[id].date).getTime();
      if (!(last[m] > at)) last[m] = at;
    });
    const used = {};
    return recentIds
      .filter((id) => {
        const m = normalizeMuscle(getExerciseMeta(id)?.muscle);
        if (Date.now() - last[m] < 2 * 864e5 || (used[m] || 0) >= 2) return false;
        used[m] = (used[m] || 0) + 1;
        return true;
      })
      .slice(0, 6);
  }, [list.length, recentIds, stats.lastExerciseMap, getExerciseMeta]);

  // ---- your place on the page: each phase remembers how far down you were
  const scroller = useRef(null);
  const settle = useRef({ y: 0, until: 0 });
  const places = useRef(readSticky('wk-scroll', aw.startedAt) || {});
  const savePlaces = useRef(null);
  savePlaces.current = () => writeSticky('wk-scroll', places.current, opts);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return undefined;
    const y = places.current[aw.phase] || 0;
    el.scrollTop = y;
    const raf = requestAnimationFrame(() => (el.scrollTop = y));
    settle.current = { y, until: performance.now() + 500 }; // (a scroll that was still gliding on the last page doesn't carry over)
    return () => cancelAnimationFrame(raf);
  }, [aw.phase]);
  useEffect(() => {
    const onHide = () => savePlaces.current();
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
      savePlaces.current();
    };
  }, []);
  const show = useCallback((i, ms = 90) => later(() => cards.current[i]?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), ms), []);

  const marcus = useCallback((k, line, mood, ms = 3200) => {
    const id = Date.now() + Math.random();
    setReact({ k, line, mood, id });
    later(() => setReact((r) => (r?.id === id ? null : r)), ms);
  }, []);

  // ---- editing
  const patchLift = useCallback((i, fn) => edit((p) => ({ ...p, exercises: p.exercises.map((ex, j) => (j === i ? fn(ex) : ex)) })), [edit]);
  const editSet = useCallback((i, s, patch) => patchLift(i, (ex) => ({ ...ex, sets: ex.sets.map((x, j) => (j === s ? { ...x, ...patch } : x)) })), [patchLift]);

  const doneSet = useCallback(
    (i, s, patch = {}) => {
      const cur = awRef.current;
      const ex = cur.exercises[i];
      const meta = getExerciseMeta(ex.id);
      const set = { ...ex.sets[s], ...patch, completed: true };
      const k = keyOf(ex, i);
      const timed = isTimed(meta);
      // your record before this set: everything saved, plus what you've already done today
      const best = cloneBest(bests[ex.id]);
      if (best) cur.exercises.forEach((e) => e.id === ex.id && e.sets.forEach((x) => x.completed && x.type !== 'W' && x.id !== set.id && addSetToBest(best, x, new Date().toISOString())));
      const got = set.type === 'W' ? null : prOfSet(meta, set, best);
      const vs = set.type === 'W' || !ex.coach?.last ? null : versusTarget(meta, set, targetSetFor(ex, set));
      Object.assign(set, got ? { pr: got } : { pr: undefined }, vs ? { vs } : {});
      const sets = ex.sets.map((x, j) => (j === s ? set : x));
      // a heavier (or lighter) set than planned carries on to the ones after it (not when they're meant to differ)
      const planned = ex.sets[s];
      const oneWeight = new Set((ex.coach?.sets || []).map((x) => Number(x.weight) || 0)).size <= 1;
      const nextSets = sets.map((x, j) =>
        oneWeight && j > s && !x.completed && x.type === set.type && measureOf(meta) !== 'time' && Number(x.weight) === Number(targetSetFor(ex, x)?.weight ?? x.weight) && Number(set.weight) !== Number(targetSetFor(ex, planned)?.weight ?? set.weight)
          ? { ...x, weight: set.weight }
          : x
      );
      const next = cur.exercises.map((e, j) => (j === i ? { ...e, sets: nextSets } : e));
      edit((p) => ({ ...p, exercises: next }));
      setNow((n) => ({ ...n, k, set: null }));

      const stamp = Date.now();
      const vol = (Number(set.weight) || 0) * (Number(set.reps) || 0);
      const text = set.type === 'W' ? 'Warm' : timed ? `${secsOf(set)}s` : vol > 0 ? `+${vol.toLocaleString()} ${unit}` : `+${set.reps || 0} reps`;
      setFx((f) => ({ ...f, [set.id]: { stamp, text } }));
      later(() => setFx((f) => (f[set.id]?.stamp === stamp ? { ...f, [set.id]: undefined } : f)), 1250);

      const workingDone = nextSets.filter((x) => x.completed && x.type !== 'W').length;
      const liftDone = nextSets.every((x) => x.completed);
      const everythingDone = next.every((e) => e.sets.every((x) => x.completed));

      // a PR gets its moment, right now
      if (got && got.scored) {
        triggerHaptic([20, 50, 20, 50, 40]);
        if (sound) playPRFanfare();
        setPr({ ...got, text: setText(meta, set, measureOf(meta) === 'body' ? '' : unit), name: meta.name, id: stamp });
        later(() => setPr((x) => (x?.id === stamp ? null : x)), 2500);
      } else if (got) marcus(k, say('repbest', {}, `${stamp}`), 'grin');

      if (liftDone) {
        if (set.type !== 'W') show(i, 420); // up to Marcus, asking how it was
        setGlow(k);
        later(() => setGlow((g) => (g === k ? null : g)), 1400);
        triggerHaptic([12, 40, 18]);
        if (sound && !got?.scored) later(playExerciseComplete, 120);
      }

      // supersets: no rest between A1 and A2. Straight to the partner, rest after the last one.
      const ss = supersetLayout(next)[i];
      const partner = ss && !ss.last ? next[i + 1] : null;
      if (set.type !== 'W' && partner?.sets.some((x) => !x.completed && x.type !== 'W')) {
        if (sound && !got?.scored) playSetPop(workingDone + 1);
        setNow({ k: keyOf(partner, i + 1), set: null });
        show(i + 1, 260);
      } else if (set.type === 'W') {
        if (sound) playTone(660, 0.06, 'sine', 0.07);
      } else {
        if (everythingDone) onStopRest();
        else onStartRest(ex.restSec || 120);
        if (sound && !liftDone && !got?.scored) playSetPop(workingDone);
        // back to the top of the superset for the next round
        if (ss?.last && !liftDone) {
          const first = next.findIndex((e, j) => j >= ss.groupStart && j < i && e.sets.some((x) => !x.completed && x.type !== 'W'));
          if (first >= 0) {
            setNow({ k: keyOf(next[first], first), set: null });
            show(first, 320);
          }
        }
      }
    },
    [bests, getExerciseMeta, edit, setNow, sound, unit, marcus, onStartRest, onStopRest, show]
  );

  const rate = useCallback(
    (i, id) => {
      const k = keyOf(awRef.current.exercises[i], i);
      patchLift(i, (ex) => ({ ...ex, effort: id }));
      marcus(k, say(id, {}, `${Date.now()}`), { easy: 'smug', right: 'grin', hard: 'clap' }[id], 1500);
      if (sound) playSetPop(3);
      // and on to the next one
      later(() => {
        const cur = awRef.current.exercises;
        const n = cur.findIndex((e, j) => j !== i && e.sets.some((s) => !s.completed) && j > i);
        const m = n >= 0 ? n : cur.findIndex((e) => e.sets.some((s) => !s.completed));
        setNow({ k: m >= 0 ? keyOf(cur[m], m) : 'none', set: null });
        if (m >= 0) show(m, 60);
        else scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: 'smooth' });
      }, 1300);
    },
    [patchLift, marcus, sound, setNow, show]
  );

  const deleteSet = useCallback(
    (i, s) => {
      const gone = awRef.current.exercises[i].sets[s];
      patchLift(i, (ex) => ({ ...ex, sets: ex.sets.filter((_, j) => j !== s) }));
      showToast('Set deleted', () =>
        patchLift(i, (ex) => {
          if (ex.sets.some((x) => x.id === gone.id)) return ex;
          const sets = [...ex.sets];
          sets.splice(s, 0, gone);
          return { ...ex, sets };
        })
      );
    },
    [patchLift, showToast]
  );
  const addSet = useCallback(
    (i) => {
      triggerHaptic(8);
      patchLift(i, (ex) => {
        const l = ex.sets[ex.sets.length - 1];
        const { pr: _p, vs: _v, ...base } = l || { weight: '', reps: 8 };
        return { ...ex, sets: [...ex.sets, { ...base, id: newSetId(ex.id), type: l?.type === 'W' ? 'N' : l?.type || 'N', completed: false }] };
      });
    },
    [patchLift]
  );

  // finished sets stay with the lift you did them on; the rest move to the new one, with its own target
  const doSwap = (i, ex) => {
    const before = aw.exercises;
    const cur = before[i];
    const done = cur.sets.filter((s) => s.completed);
    const left = cur.sets.filter((s) => !s.completed && s.type !== 'W').length || Math.max(1, cur.sets.filter((s) => s.type !== 'W').length);
    const { sets: _s, coach: _c, effort: _e, note: _n, ...plan } = cur;
    const fresh = { ...planLift({ ...plan, id: ex.id, note: '', targetSets: left, targetReps: swapReps(getExerciseMeta(cur.id), getExerciseMeta(ex.id), cur.targetReps) }, aw.light), k: newSetId(ex.id) };
    const next = [...before];
    if (!done.length) next[i] = fresh;
    else next.splice(i, 1, { ...cur, sets: done }, fresh);
    edit((p) => ({ ...p, exercises: next }));
    setNow({ k: fresh.k, set: null });
    setSwapped(fresh.k);
    later(() => setSwapped(null), 900);
    if (sound) playSetPop(4);
    showToast(`Swapped to ${ex.name}`, () => edit((p) => (p ? { ...p, exercises: before } : p)));
  };
  const addLift = (ex) => {
    const fresh = { ...planLift({ id: ex.id, targetSets: ex.prepOnly ? ex.prep.sets : 3, targetReps: ex.prepOnly ? repsFor(ex) : isTimed(ex) ? '30-60' : '8-12', restSec: ex.prepOnly ? 30 : 120, supersetGroup: null, note: '' }, aw.light), k: newSetId(ex.id) };
    edit((p) => ({ ...p, exercises: [...p.exercises, fresh] }));
    setNow({ k: fresh.k, set: null });
    show(aw.exercises.length, 140);
  };
  const ramp = (i) => {
    const ex = aw.exercises[i];
    const meta = getExerciseMeta(ex.id);
    const top = clampNumber(ex.sets.find((s) => s.type !== 'W')?.weight, 0, 2000);
    const kg = unit === 'kg';
    const step = kg ? 2.5 : 5;
    // a barbell can't be lighter than the bar; dumbbells and machines just start light
    const onBar = /bar(bell)?|smith/i.test(meta.equipment || '');
    const bar = onBar ? profile.barWeight || (kg ? 20 : 45) : Math.max(step, Math.round((top * 0.35) / step) * step);
    const near = (n) => Math.max(bar, Math.round(n / step) * step);
    const ups = [[bar, 10], [near(top * 0.5), 5], [near(top * 0.75), 3], [near(top * 0.9), 1]]
      .filter(([w], j, all) => w < top && (j === 0 || w > all[j - 1][0]))
      .map(([weight, reps]) => ({ id: newSetId(ex.id), type: 'W', weight, reps, completed: false }));
    if (!ups.length) {
      showToast('Too light to need warm-up sets');
      return;
    }
    patchLift(i, (x) => ({ ...x, sets: [...ups, ...x.sets.filter((s) => s.type !== 'W')] }));
    setNow({ k: keyOf(ex, i), set: null });
  };

  // ---- what rest leads to
  const upNext = useMemo(() => {
    const order = openIdx >= 0 ? [openIdx, ...list.map((_, i) => i).filter((i) => i !== openIdx)] : list.map((_, i) => i);
    for (const i of order) {
      const s = list[i]?.sets.find((x) => !x.completed && x.type !== 'W');
      if (s) return i === openIdx ? `Next ${setText(getExerciseMeta(list[i].id), s)}` : shortLift(getExerciseMeta(list[i].id).name);
    }
    return null;
  }, [list, openIdx, getExerciseMeta]);

  const setPhase = (id) => {
    edit((p) => ({ ...p, phase: id }));
  };
  // how far along the warm-up and the cool-down are
  const far = (l) => (l.length ? ` ${l.filter((x) => x.completed).length}/${l.length}` : '');
  const phases = [['warmup', `Warm-up${far(aw.warmup)}`], ['lifts', 'Lifts'], ['cooldown', `Cool-down${far(aw.cooldown)}`]];

  return (
    <div className="fixed inset-0 z-50 ws inked text-zinc-100 flex flex-col w-full max-w-[480px] mx-auto vexel-sheet">
      <header style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 10px), 16px)' }} className="ws-top">
        <i className="bolt l" aria-hidden="true" />
        <i className="bolt r" aria-hidden="true" />
        <div className="flex items-center gap-3">
          <button onClick={onMinimize} className="press steel w-[42px] h-[42px] flex-shrink-0 flex items-center justify-center" aria-label="Put the workout away">
            <ChevronDown className="w-6 h-6" />
          </button>
          <div className="ws-title">
            <Title name={aw.name} />
            <Needs startedAt={aw.startedAt} done={totals.done} />
          </div>
          <button onClick={onFinish} className={`press min-h-[42px] px-[18px] font-bold text-[15.5px] ${allDone ? '' : 'steel'}`}>
            Finish
            <Haptic />
          </button>
        </div>
        <div className="ws-meter">
          <Clock startedAt={aw.startedAt} />
          {totals.total > 0 && (
            <>
              <Tally n={totals.done} of={totals.total} label={`${totals.done} of ${totals.total} sets done`} />
              <span className="ws-setcount" aria-hidden="true">
                {totals.done}
                <small>/{totals.total}</small>
              </span>
            </>
          )}
          <CameraButton pics={pics} />
        </div>
        <Segmented value={aw.phase} onChange={setPhase} options={phases.map(([value, label]) => ({ value, label }))} size="sm" />
      </header>

      <div ref={scroller} onPointerDown={() => (settle.current.until = 0)} onScroll={(e) => { if (performance.now() < settle.current.until && Math.abs(e.currentTarget.scrollTop - settle.current.y) > 1) e.currentTarget.scrollTop = settle.current.y; places.current[aw.phase] = e.currentTarget.scrollTop; }} className="vexel-solo relative z-[1] flex-1 overflow-y-auto overscroll-contain px-3.5 pt-4 space-y-3 pb-40">
        {aw.phase !== 'lifts' ? (
          <Phases
            key={aw.phase} aw={aw} edit={edit} sound={sound} showToast={showToast} phase={aw.phase} onNext={() => setPhase('lifts')} onFinish={onFinish}
            metaOf={getExerciseMeta} allExercises={allExercises} recentIds={recentIds} onAddCustom={onAddCustomExercise}
          />
        ) : (
          <>
            {aw.offerLight ? (
              <div className="ws-card p-3.5">
                <CoachSays className="flat" size={78} mood="chill" title="Lighter week?" line={say(aw.offerLight, {}, seed)} why="Less weight and one set fewer on each lift, just this once. This won't hurt your league score.">
                  <div className="flex gap-2 mt-3">
                    <button onClick={() => { triggerHaptic(12); onLight(true); }} className="relative flex-1 min-h-[46px] rounded-2xl accent-bg font-bold text-[14.5px] vexel-tap">
                      Go light
                      <Haptic />
                    </button>
                    <button onClick={() => onLight(false)} className="flex-1 min-h-[46px] rounded-2xl bg-white/[0.08] font-bold text-[14.5px] vexel-tap">
                      Not today
                    </button>
                  </div>
                </CoachSays>
              </div>
            ) : null}
            {lastNote && totals.done === 0 && (
              <p className="text-[14px] leading-snug text-zinc-300 bg-[#131316] border border-white/[0.07] rounded-2xl px-4 py-3">
                <b className="text-zinc-100">You wrote last time:</b> {lastNote}
              </p>
            )}

            {list.map((ex, i) => {
              const k = keyOf(ex, i);
              const o = isOpen(i);
              return (
                <LiftCard
                  key={k}
                  cardRef={(el) => (cards.current[i] = el)}
                  ex={ex}
                  meta={getExerciseMeta(ex.id)}
                  index={i}
                  open={o}
                  quiet={o && i !== openIdx}
                  unit={unit}
                  barWeight={profile.barWeight}
                  sound={sound}
                  seed={seed}
                  ss={layout[i]}
                  nextSS={layout[i + 1]}
                  note={profile.pinnedNotes?.[ex.id] || ex.note || ''}
                  react={react?.k === k ? react : null}
                  fx={fx}
                  focusId={now.k === k ? now.set : null}
                  glow={glow === k}
                  swapped={swapped === k}
                  prev={stats.lastExerciseMap[ex.id]}
                  onOpen={() => {
                    triggerHaptic(6);
                    if (o && i === openIdx) setNow({ k: allDone || firstLeft < 0 ? 'none' : now.k === k ? 'none' : k, set: null });
                    else {
                      setNow({ k, set: null });
                      show(i, 120);
                    }
                  }}
                  onFocusSet={(id) => setNow({ k, set: id })}
                  onEditSet={(s, p) => editSet(i, s, p)}
                  onDoneSet={(s, p) => doneSet(i, s, p)}
                  onUndoSet={(s) => {
                    editSet(i, s, { completed: false, pr: undefined, vs: undefined });
                    setNow({ k, set: null });
                  }}
                  onDeleteSet={(s) => deleteSet(i, s)}
                  onTypeSet={(s) => setType({ i, s })}
                  onAddSet={() => addSet(i)}
                  onEffort={(id) => rate(i, id)}
                  onMenu={() => setMenu(i)}
                  onHistory={() => setHistory(ex.id)}
                  onPlates={onPlates}
                />
              );
            })}

            {!list.length && (
              <div className="pt-1 pb-1 space-y-4">
                <button onClick={() => setAdding(true)} className="ws-done !mt-0">
                  <Plus className="w-5 h-5" strokeWidth={3} /> Pick your first lift
                </button>
                {rested.length > 0 && (
                  <div>
                    <OnWall as="p" className="w-note px-1 mb-1.5">
                      Rested and ready
                    </OnWall>
                    <div className="flex flex-wrap gap-2">
                      {rested.map((id) => (
                        <button
                          key={id}
                          onClick={() => {
                            triggerHaptic(10);
                            addLift(getExerciseMeta(id));
                          }}
                          className="chip vexel-tap ws-quick"
                        >
                          {shortLift(getExerciseMeta(id).name)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {allDone && (
              <button onClick={onFinish} className="ws-done !mt-4 vexel-pop-in">
                <Check className="w-5 h-5" strokeWidth={3} /> That&apos;s everything. Finish
                <Haptic />
              </button>
            )}

            {list.length > 0 && <div className="flex gap-2 pt-1">
              <button onClick={() => setAdding(true)} className="press steel flex-1 min-h-[50px] text-[15px] font-bold flex items-center justify-center gap-1.5">
                <Plus className="w-4 h-4" strokeWidth={2.6} /> Add a lift
              </button>
              {list.length > 1 && (
                <button onClick={() => setOrdering(true)} className="press steel min-h-[50px] px-4 text-[15px] font-bold flex items-center gap-1.5">
                  <ArrowUpDown className="w-4 h-4" /> Order
                </button>
              )}
            </div>}
          </>
        )}

        <div className="pt-3 text-center">
          {!dropping ? (
            <OnWall as="button" onClick={() => setDropping(true)} className="w-note min-h-[44px] px-4">
              Drop this workout
            </OnWall>
          ) : (
            <div className="niche inline-flex items-center gap-2.5 pl-4 pr-2 py-2 vexel-pop-in">
              <span className="text-[14px] text-rose-400 font-bold">Nothing gets saved</span>
              <button onClick={onDiscard} className="min-h-[40px] px-4 rounded-xl bg-rose-500 text-white text-[14px] font-bold">
                Drop it
              </button>
              <button onClick={() => setDropping(false)} className="min-h-[40px] px-3 rounded-xl bg-[#1C1C21] text-zinc-200 text-[14px] font-semibold">
                Keep
              </button>
            </div>
          )}
        </div>
      </div>

      {/* (the rest bar is drawn by the app, so it can follow you around) */}
      {pr && <PRFlash key={pr.id} pr={pr} />}

      {menu !== null && list[menu] && (
        <LiftMenu
          meta={getExerciseMeta(list[menu].id)}
          ex={list[menu]}
          note={profile.pinnedNotes?.[list[menu].id] || ''}
          onClose={() => setMenu(null)}
          onPlates={() => {
            const w = Number(list[menu].sets.find((s) => s.weight)?.weight) || (unit === 'kg' ? 60 : 135);
            setMenu(null);
            onPlates(w);
          }}
          onRamp={() => {
            ramp(menu);
            setMenu(null);
          }}
          onSwap={() => {
            setSwap(menu);
            setMenu(null);
          }}
          onOrder={() => {
            setMenu(null);
            setOrdering(true);
          }}
          onRest={(v) => patchLift(menu, (ex) => ({ ...ex, restSec: v }))}
          onSaveNote={(t) => onPinNote(list[menu].id, t)}
          onRemove={() => {
            const i = menu;
            const gone = list[i];
            edit((p) => ({ ...p, exercises: tidySupersets(p.exercises.filter((_, j) => j !== i)) }));
            setMenu(null);
            showToast(`${getExerciseMeta(gone.id).name} is out`, () =>
              edit((p) => {
                if (!p || p.exercises.some((x, j) => keyOf(x, j) === keyOf(gone, i))) return p;
                const copy = [...p.exercises];
                copy.splice(i, 0, gone);
                return { ...p, exercises: copy };
              })
            );
          }}
        />
      )}
      {type && list[type.i]?.sets[type.s] && (
        <Sheet onClose={() => setType(null)} label="Kind of set" className="p-5 pt-6 space-y-3">
          {(close) => (
            <>
              <h3 className="font-extrabold text-[18px]">What kind of set?</h3>
              <div className="space-y-2">
                {SET_TYPES.map((t) => {
                  const on = list[type.i].sets[type.s].type === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => {
                        triggerHaptic(8);
                        editSet(type.i, type.s, { type: t.id });
                        close();
                      }}
                      className={`w-full min-h-[60px] px-3.5 rounded-2xl flex items-center gap-3.5 text-left vexel-tap ${on ? 'accent-muted-bg' : 'bg-[#1C1C21]'}`}
                    >
                      <span className={`ws-row-n ${t.cls}`}>{t.short || '1'}</span>
                      <span className="flex-1">
                        <span className="block text-[15px] font-bold text-zinc-100">{t.label}</span>
                        <span className="block text-[13px] text-zinc-400">{t.note}</span>
                      </span>
                      {on && <Check className="w-5 h-5" />}
                    </button>
                  );
                })}
              </div>
              {list[type.i].sets.length > 1 && (
                <button
                  onClick={() => {
                    deleteSet(type.i, type.s);
                    close();
                  }}
                  className="w-full min-h-[48px] rounded-2xl bg-rose-500/10 text-rose-400 text-[15px] font-bold flex items-center justify-center gap-2 vexel-tap"
                >
                  <Trash2 className="w-4 h-4" /> Delete this set
                </button>
              )}
            </>
          )}
        </Sheet>
      )}
      {ordering && (
        <Sheet onClose={() => setOrdering(false)} label="Change the order" className="p-5 pt-6 space-y-4 max-h-[86dvh] overflow-y-auto">
          {(close) => (
            <>
              <div>
                <h3 className="font-extrabold text-[18px]">Change the order</h3>
                <p className="text-[14px] text-zinc-400">Just for today. Hold a grip and drag.</p>
              </div>
              <ReorderList
                items={list.map((ex, i) => ({
                  key: keyOf(ex, i),
                  node: (
                    <>
                      <span className="w-6 text-center text-[14px] font-extrabold text-zinc-500 tabular-nums">{i + 1}</span>
                      <span className="flex-1 min-w-0 text-[15px] font-bold truncate">{getExerciseMeta(ex.id).name}</span>
                    </>
                  ),
                }))}
                onMove={(a, b) => edit((p) => ({ ...p, exercises: tidySupersets(moved(p.exercises, a, b)) }))}
              />
              <button onClick={close} className="w-full min-h-[50px] rounded-2xl accent-bg font-bold text-[16px] vexel-tap">
                Done
              </button>
            </>
          )}
        </Sheet>
      )}
      <RestBar endsAt={rest.endsAt} total={rest.total} sound={sound} next={upNext} onAdjust={onAdjustRest} onSkip={onStopRest} />
      {history && <LiftSheet lift={lifts[history]} meta={getExerciseMeta(history)} unit={unit} onClose={() => setHistory(null)} onLoadBar={onPlates} />}
      {swap !== null && list[swap] && (
        <SwapSheet
          current={getExerciseMeta(list[swap].id)}
          allExercises={allExercises}
          lastExerciseMap={stats.lastExerciseMap}
          onClose={() => setSwap(null)}
          onPick={(ex) => {
            const i = swap;
            setSwap(null);
            doSwap(i, ex);
          }}
          onSearchAll={() => {
            setSwapAll(swap);
            setSwap(null);
          }}
        />
      )}
      {swapAll !== null && (
        <ExercisePickerModal
          title="Swap to any lift"
          exercises={allExercises}
          recentIds={recentIds}
          onClose={() => setSwapAll(null)}
          onSelect={(ex) => {
            const i = swapAll;
            setSwapAll(null);
            doSwap(i, ex);
          }}
        />
      )}
      {adding && (
        <ExercisePickerModal
          title="Add a lift"
          exercises={allExercises}
          recentIds={recentIds}
          onClose={() => setAdding(false)}
          onSelect={(ex) => {
            setAdding(false);
            addLift(ex);
          }}
        />
      )}
    </div>
  );
}
