// ============================================================================
// QUICK BUILDER: pick how long you have, pull the lever, get a session.
//  • Fill my gaps: aims at muscles that are behind on this week's goals and
//    skips anything still recovering
//  • Squeeze my day: fits your next planned day into the time you have
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Unlock, Play, Save, Zap, Target, Scissors } from 'lucide-react';
import { triggerHaptic, playTick, playSetPop, playCelebrationChord } from '../../lib/feedback.js';
import { FOCUS, planSmartSession, squeezeRoutine, planToRoutine } from '../../lib/quickBuilder.js';
import { SparkBurst } from '../fx.jsx';
import { useSticky, readSticky, HOUR } from '../../hooks/useSticky.js';

const ITEM_H = 58;
const STRIP = 18;
const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);

// A built session is remembered for an hour, unless it's gone stale: a workout
// was logged since, or (for Squeeze) your next day changed.
const lastLoggedAt = (workouts) => workouts.reduce((m, w) => Math.max(m, new Date(w.date).getTime() || 0), 0);
const restoreBuild = (saved, workouts, nextRoutine) => {
  if (!saved || !saved.plan || !Array.isArray(saved.reels) || !saved.reels.length) return null;
  if (lastLoggedAt(workouts) > (saved.builtAt || 0)) return null;
  if (saved.plan.mode === 'squeeze' && saved.nextId !== nextRoutine?.id) return null;
  return saved;
};
// Reels as they look once they've landed (no animation on the way back in)
const settledReels = (reels) => reels.map((r) => ({ item: r.item, ms: 0, spinKey: r.spinKey, strip: [r.item.ex] }));
const TONE = {
  gap: 'forge-qb-tone-gap',
  fresh: 'forge-qb-tone-fresh',
  recover: 'forge-qb-tone-recover',
  plan: 'forge-qb-tone-fresh',
  trim: 'forge-qb-tone-trim',
};

// ---------------------------------------------------------------------------
// A real lever: drag the knob down past the notch to build
// ---------------------------------------------------------------------------
function Lever({ onPull, disabled, soundEnabled }) {
  const trackRef = useRef(null);
  const knobRef = useRef(null);
  const [y, setY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [hint, setHint] = useState(false);
  const hintTimer = useRef(null);
  useEffect(() => () => clearTimeout(hintTimer.current), []);
  const st = useRef(null);
  const travel = () => Math.max(40, (trackRef.current?.clientHeight || 160) - 44);

  useEffect(() => {
    // iOS Safari: stop the page from scrolling while the lever is held
    const el = knobRef.current;
    if (!el) return undefined;
    const block = (e) => {
      if (st.current && e.cancelable) e.preventDefault();
    };
    el.addEventListener('touchmove', block, { passive: false });
    return () => el.removeEventListener('touchmove', block);
  }, []);

  const down = (e) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    st.current = { y0: e.clientY, notch: 0, moved: false };
    setDragging(true);
    triggerHaptic(6);
  };
  const move = (e) => {
    const s = st.current;
    if (!s) return;
    const t = travel();
    const dy = Math.max(0, Math.min(t, e.clientY - s.y0));
    if (dy > 4) s.moved = true;
    const notch = Math.floor((dy / t) * 4);
    if (notch > s.notch) {
      s.notch = notch;
      triggerHaptic(notch >= 3 ? 14 : 5);
      if (soundEnabled) playTick(notch >= 3);
    }
    setY(dy);
  };
  const up = () => {
    const s = st.current;
    st.current = null;
    setDragging(false);
    if (!s) return;
    const pulled = y >= travel() * 0.72;
    setY(0);
    if (pulled) onPull();
    else if (!s.moved) {
      // a tap: nudge them to drag instead
      setHint(true);
      clearTimeout(hintTimer.current);
      hintTimer.current = setTimeout(() => setHint(false), 1600);
      triggerHaptic([6, 40, 6]);
    }
  };
  const pct = y / travel();

  return (
    <div className="w-[52px] flex flex-col items-center select-none">
      <div ref={trackRef} className="relative w-[18px] flex-1 min-h-[150px] rounded-full forge-lever-track">
        <span className="absolute left-1/2 -translate-x-1/2 w-[26px] h-[3px] rounded-full forge-lever-notch" style={{ top: `calc(${72}% - 1px)` }} aria-hidden="true" />
        <div
          className="absolute inset-x-0 top-0 rounded-full forge-lever-fill"
          style={{ height: y + 22, transition: dragging ? 'none' : 'height 520ms cubic-bezier(0.34, 1.56, 0.64, 1)' }}
        />
        <button
          ref={knobRef}
          type="button"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !disabled) {
              e.preventDefault();
              onPull();
            }
          }}
          disabled={disabled}
          aria-label="Pull the lever down to build a workout"
          className={`absolute left-1/2 w-[44px] h-[44px] -ml-[22px] rounded-full forge-lever-ball ${hint && !dragging ? 'forge-lever-hint' : ''} ${pct > 0.72 ? 'forge-lever-armed' : ''}`}
          style={{
            top: -2 + y,
            transition: dragging ? 'none' : 'top 520ms cubic-bezier(0.34, 1.56, 0.64, 1)',
            touchAction: 'none',
          }}
        />
      </div>
      <span className={`text-[9.5px] font-black tracking-[0.18em] mt-2 transition-colors ${pct > 0.72 ? 'accent-text' : 'text-zinc-500'}`}>
        {hint && !dragging ? 'DRAG ↓' : 'PULL'}
      </span>
    </div>
  );
}

export function QuickBuilder({
  workouts,
  profile,
  allExercises,
  getExerciseMeta,
  lastExerciseMap,
  nextRoutine,
  onStart,
  onSaveAsDay,
}) {
  const [minutes, setMinutes] = useSticky('qb-minutes', 30, { ttl: HOUR });
  const [mode, setMode] = useSticky('qb-mode', 'gaps', { ttl: HOUR });
  const [focus, setFocus] = useSticky('qb-focus', 'auto', { ttl: HOUR });
  const [restored] = useState(() => restoreBuild(readSticky('qb-build'), workouts, nextRoutine));
  const [build_, setBuild] = useSticky('qb-build', null, { ttl: HOUR });
  const [plan, setPlan] = useState(restored?.plan || null);
  const [reels, setReels] = useState(restored?.reels || []);
  const [locked, setLocked] = useState(restored?.locked || {});
  const builtAt = useRef(restored?.builtAt || 0);
  const [spinning, setSpinning] = useState(false);
  const [landed, setLanded] = useState({});
  const [doneKey, setDoneKey] = useState(0);
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const canSqueeze = Boolean(nextRoutine && nextRoutine.exercises?.length);
  useEffect(() => {
    if (mode === 'squeeze' && !canSqueeze) setMode('gaps');
  }, [mode, canSqueeze, setMode]);

  // A workout logged after this was built (likely the one it built): start fresh
  const loggedAt = lastLoggedAt(workouts);
  useEffect(() => {
    if (!plan || spinning || loggedAt <= builtAt.current) return;
    setPlan(null);
    setReels([]);
    setLocked({});
    setLanded({});
  }, [loggedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  // Remember the machine as it stands (a stale build is dropped on the way in)
  useEffect(() => {
    if (!plan || !reels.length) {
      if (build_) setBuild(null);
      return;
    }
    setBuild({ plan, reels: settledReels(reels), locked, builtAt: builtAt.current, nextId: nextRoutine?.id || null });
  }, [plan, reels, locked]); // eslint-disable-line react-hooks/exhaustive-deps

  const build = () => {
    if (spinning) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    let next;
    if (mode === 'squeeze' && canSqueeze) {
      next = squeezeRoutine(nextRoutine, minutes, getExerciseMeta);
    } else {
      const keep = reels.filter((r, i) => locked[i]).map((r) => r.item);
      next = planSmartSession({
        workouts,
        routines: profile.routines,
        weeklyTarget: profile.weeklyTarget,
        muscleGoal: profile.muscleGoal,
        getExerciseMeta,
        allExercises,
        lastExerciseMap,
        minutes,
        focus,
        keep,
      });
    }
    const keptIds = new Set(reels.filter((r, i) => locked[i]).map((r) => r.item.ex.id));
    let order = 0;
    const nextReels = next.items.map((item, i) => {
      const isKept = mode === 'gaps' && keptIds.has(item.ex.id);
      const ms = isKept ? 0 : 950 + order++ * 320;
      return { item, ms, spinKey: `${Date.now()}-${i}`, strip: [...shuffle(allExercises).slice(0, STRIP - 1), item.ex] };
    });
    const nextLocked = {};
    nextReels.forEach((r, i) => {
      if (!r.ms) nextLocked[i] = true;
    });
    builtAt.current = Date.now();
    setLocked(nextLocked);
    setPlan(next);
    setReels(nextReels);
    setLanded({});
    setSpinning(true);
    triggerHaptic([14, 30, 14]);

    const longest = Math.max(0, ...nextReels.map((r) => r.ms));
    for (let t = 70; t < longest - 140; t += 80 + t * 0.07) {
      timers.current.push(setTimeout(() => profile.soundEnabled && playTick(false), t));
    }
    nextReels.forEach((r, i) => {
      if (!r.ms) return;
      timers.current.push(
        setTimeout(() => {
          setLanded((l) => ({ ...l, [i]: true }));
          triggerHaptic(10);
          if (profile.soundEnabled) playSetPop(i + 1);
        }, r.ms + 20)
      );
    });
    timers.current.push(
      setTimeout(() => {
        setSpinning(false);
        setDoneKey((k) => k + 1);
        if (profile.soundEnabled) playCelebrationChord();
        triggerHaptic([10, 40, 10, 40, 18]);
      }, longest + 180)
    );
  };

  const routine = useMemo(() => {
    if (!plan) return null;
    if (plan.mode === 'squeeze' && nextRoutine) {
      return planToRoutine(plan, {
        id: nextRoutine.id, // still counts as your planned day
        name: nextRoutine.name,
        subtitle: `${minutes}-min express`,
      });
    }
    const f = FOCUS.find((x) => x.id === focus);
    return planToRoutine(plan, {
      id: `quick-${Date.now()}`,
      name: `${f.emoji} ${minutes}-min ${f.id === 'auto' ? 'Smart' : f.label} session`,
      subtitle: 'Built by Quick Builder',
    });
  }, [plan, nextRoutine, minutes, focus]);

  const totalSets = plan ? plan.items.reduce((a, it) => a + it.sets, 0) : 0;
  const placeholderCount = mode === 'squeeze' ? 3 : Math.max(2, Math.min(6, Math.round(minutes / 8)));
  const rows = reels.length ? reels : Array.from({ length: placeholderCount }, () => null);

  return (
    <section className="relative rounded-[24px] p-5 space-y-4 overflow-hidden forge-qb">
      <div className="forge-qb-glow" aria-hidden="true" />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-zinc-50 flex items-center gap-2">
            <Zap className="w-5 h-5 accent-text forge-qb-bolt" /> Quick Builder
          </h2>
          <p className="text-[13px] text-zinc-400">Short on time? It builds the right session.</p>
        </div>
        <div className="text-right">
          <p key={minutes} className="text-[30px] font-black tabular-nums leading-none text-zinc-50 forge-num-bump">{minutes}</p>
          <p className="text-[11px] font-bold text-zinc-400 -mt-0.5">minutes</p>
        </div>
      </div>

      {/* time */}
      <div className="relative" data-no-sheet-drag>
        <input
          type="range"
          min="10"
          max="90"
          step="5"
          value={minutes}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (v !== minutes) {
              triggerHaptic(4);
              if (profile.soundEnabled && v % 15 === 0) playTick(true);
            }
            setMinutes(v);
          }}
          className="forge-range w-full"
          style={{ '--fill': `${((minutes - 10) / 80) * 100}%` }}
          aria-label="Minutes available"
        />
        <div className="flex justify-between text-[10.5px] font-semibold text-zinc-500 px-0.5 -mt-0.5">
          {[10, 30, 50, 70, 90].map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
      </div>

      {/* mode */}
      <div className="relative grid grid-cols-2 p-1 rounded-2xl bg-black/25">
        <span
          className="absolute top-1 bottom-1 left-1 rounded-xl forge-qb-seg"
          style={{ width: 'calc(50% - 4px)', transform: `translateX(${mode === 'gaps' ? 0 : 100}%)` }}
          aria-hidden="true"
        />
        <button
          onClick={() => {
            triggerHaptic(6);
            setMode('gaps');
            setLocked({});
          }}
          className={`relative z-[1] min-h-[40px] rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 transition-colors ${mode === 'gaps' ? 'text-zinc-50' : 'text-zinc-400'}`}
        >
          <Target className="w-4 h-4" /> Fill my gaps
        </button>
        <button
          onClick={() => {
            if (!canSqueeze) return;
            triggerHaptic(6);
            setMode('squeeze');
            setLocked({});
          }}
          disabled={!canSqueeze}
          className={`relative z-[1] min-h-[40px] rounded-xl text-[13px] font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-40 ${mode === 'squeeze' ? 'text-zinc-50' : 'text-zinc-400'}`}
        >
          <Scissors className="w-4 h-4" /> Squeeze my day
        </button>
      </div>

      {mode === 'gaps' ? (
        <div className="relative flex gap-1.5 overflow-x-auto -mx-5 px-5 no-scrollbar forge-fade">
          {FOCUS.map((f) => (
            <button
              key={f.id}
              onClick={() => {
                triggerHaptic(5);
                setFocus(f.id);
              }}
              className={`flex-shrink-0 min-h-[34px] px-3 rounded-full text-[12.5px] font-bold forge-tap transition-colors ${focus === f.id ? 'accent-bg' : 'bg-black/25 text-zinc-300'}`}
            >
              {f.emoji} {f.label}
            </button>
          ))}
        </div>
      ) : (
        <p className="relative text-[13px] text-zinc-300 forge-fade">
          Fits <span className="font-bold text-zinc-50">{nextRoutine?.name}</span> (your next day) into {minutes} min: big lifts stay, extras get trimmed.
        </p>
      )}

      {/* the machine */}
      <div className="relative flex gap-3 items-stretch">
        <div className="flex-1 min-w-0 rounded-2xl forge-qb-window p-2 space-y-1.5">
          {rows.map((r, i) => (
            <div key={i} className={`relative flex items-center gap-1.5 rounded-xl forge-qb-reel ${landed[i] ? 'forge-reel-landed' : ''} ${locked[i] ? 'forge-reel-locked' : ''}`}>
              <div className="relative flex-1 min-w-0 overflow-hidden" style={{ height: ITEM_H }}>
                {r ? (
                  <div
                    key={r.spinKey}
                    className="forge-reel-strip"
                    style={{
                      '--reel-end': `${-(r.strip.length - 1) * ITEM_H}px`,
                      animationDuration: `${r.ms}ms`,
                      ...(r.ms ? {} : { animationName: 'none', transform: `translateY(${-(r.strip.length - 1) * ITEM_H}px)` }),
                    }}
                  >
                    {r.strip.map((e, k) => {
                      const isFinal = k === r.strip.length - 1;
                      return (
                        <div key={k} className="flex flex-col justify-center px-3" style={{ height: ITEM_H }}>
                          <span className="text-[14px] font-bold text-zinc-50 leading-tight truncate">{e.name}</span>
                          {isFinal ? (
                            <span className="flex items-center gap-1.5 mt-0.5 min-w-0">
                              <span className="text-[11px] text-zinc-400 tabular-nums flex-shrink-0">
                                {r.item.sets}×{r.item.reps}
                              </span>
                              <span className={`text-[10.5px] font-bold px-1.5 py-[1px] rounded-md truncate ${TONE[r.item.tone] || ''}`}>{r.item.reason}</span>
                            </span>
                          ) : (
                            <span className="text-[11px] text-zinc-500 leading-tight">{e.muscle}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="h-full flex items-center px-3 text-[14px] font-black text-zinc-600 tracking-[0.3em] forge-qb-placeholder" style={{ animationDelay: `${i * 160}ms` }}>
                    • • •
                  </div>
                )}
              </div>
              {r && mode === 'gaps' && plan?.mode === 'smart' && (
                <button
                  onClick={() => {
                    if (spinning) return;
                    triggerHaptic(8);
                    setLocked((l) => ({ ...l, [i]: !l[i] }));
                  }}
                  disabled={spinning}
                  className={`w-9 h-9 mr-1 rounded-xl flex items-center justify-center forge-tap flex-shrink-0 ${locked[i] ? 'accent-bg' : 'bg-white/[0.06] text-zinc-400'}`}
                  aria-label={locked[i] ? `Unlock ${r.item.ex.name}` : `Keep ${r.item.ex.name} on the next pull`}
                >
                  {locked[i] ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
                </button>
              )}
              {landed[i] && <SparkBurst color="var(--accent-soft)" count={9} radius={54} size={4} />}
            </div>
          ))}
        </div>
        <Lever onPull={build} disabled={spinning} soundEnabled={profile.soundEnabled} />
      </div>

      {plan && !spinning && (
        <div key={doneKey} className="relative space-y-3 forge-pop-in">
          <div className="flex flex-wrap gap-1.5 text-[12.5px] font-semibold">
            <span className="px-2.5 py-1 rounded-full bg-black/25 text-zinc-100">⏱ ~{plan.minutes} min</span>
            <span className="px-2.5 py-1 rounded-full bg-black/25 text-zinc-100">🏋️ {totalSets} sets</span>
            {plan.mode === 'squeeze' && plan.fullMin > plan.minutes && (
              <span className="px-2.5 py-1 rounded-full bg-black/25 text-zinc-100">✂️ {plan.fullMin} → {plan.minutes} min</span>
            )}
            {plan.mode === 'smart' && plan.newlyOnTarget.length > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 forge-pop-in" style={{ animationDelay: '200ms' }}>
                🎯 Puts {plan.newlyOnTarget.join(' & ')} on target
              </span>
            )}
          </div>
          {plan.mode === 'squeeze' && (
            <p className="text-[12.5px] text-zinc-400">
              {plan.cut.length ? `Cut for time: ${plan.cut.join(', ')}. ` : ''}Warm-up and cool-down skipped. Still counts as {nextRoutine?.name}.
            </p>
          )}
          {plan.mode === 'smart' && <p className="text-[12.5px] text-zinc-400">Lock what you like, pull again to re-roll the rest.</p>}
          <div className={`grid gap-2.5 ${plan.mode === 'smart' ? 'grid-cols-[1fr_1.6fr]' : 'grid-cols-1'}`}>
            {plan.mode === 'smart' && (
              <button
                onClick={() => onSaveAsDay(routine)}
                className="min-h-[50px] rounded-2xl bg-black/25 text-zinc-100 text-sm font-bold flex items-center justify-center gap-1.5 forge-tap"
              >
                <Save className="w-4 h-4" /> Save as day
              </button>
            )}
            <button
              onClick={() => onStart(routine)}
              className="min-h-[50px] rounded-2xl accent-bg text-sm font-black flex items-center justify-center gap-1.5 forge-tap forge-shine"
            >
              <Play className="w-4 h-4 fill-current" /> Start this session
            </button>
          </div>
        </div>
      )}
      {!plan && !spinning && (
        <p className="relative text-center text-[13px] font-semibold text-zinc-400 forge-qb-cta">Grab the lever and pull it down ↓</p>
      )}
    </section>
  );
}
