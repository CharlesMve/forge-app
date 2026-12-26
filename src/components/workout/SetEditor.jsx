// ============================================================================
// ONE SET. The one you're on opens up: big numbers, − and + either side (hold
// to run), and one wide button. The rest are slim rows: tap to open, swipe
// left to delete.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Minus, Plus, Trash2, Play, Square, RotateCcw } from 'lucide-react';
import { triggerHaptic, playTick, playChime, playTone } from '../../lib/feedback.js';
import { clampNumber, calculatePlates } from '../../lib/utils.js';
import { setText, secsOf, fmtW, fmtSecs, prLabel } from '../../lib/records.js';
import { stepFor } from '../../lib/coach.js';
import { SparkBurst } from '../fx.jsx';
import { Haptic } from '../Haptic.jsx';
import { PenStar, Tick } from '../ink.jsx';

export const SET_TYPES = [
  { id: 'N', label: 'Working set', short: null, note: 'The normal kind. Counts for everything.', cls: '' },
  { id: 'W', label: 'Warm-up', short: 'W', note: 'Getting ready. Doesn’t count as a set.', cls: 'warm' },
  { id: 'D', label: 'Drop set', short: 'D', note: 'Lighter, straight after the last one.', cls: 'drop' },
  { id: 'F', label: 'To failure', short: 'F', note: 'You couldn’t have done another rep.', cls: 'fail' },
];
export const typeOf = (t) => SET_TYPES.find((x) => x.id === t) || SET_TYPES[0];

// − and + around a number you can also type. Press and hold runs it.
export function BigStepper({ value, onChange, step, min = 0, max = 2500, label, hint = null, decimal = false, format = null, trend = null }) {
  const [typing, setTyping] = useState(null);
  const hold = useRef({});
  const val = useRef(value);
  val.current = value;
  const [bump, setBump] = useState({ dir: 0, n: 0 }); // the way it last rolled, and how many times it has
  const go = (dir) => {
    const cur = Number(val.current) || 0;
    // onto the step's own grid first (102 + 2.5 → 102.5, then 105)
    const raw = dir > 0 ? Math.floor(cur / step + 1e-6) * step + step : Math.ceil(cur / step - 1e-6) * step - step;
    const next = clampNumber(Math.round(raw * 100) / 100, min, max);
    if (next === cur) return;
    val.current = next;
    triggerHaptic(4);
    setBump((b) => ({ dir, n: b.n + 1 }));
    onChange(next);
  };
  const stop = () => {
    clearTimeout(hold.current.t);
    hold.current.t = 0;
  };
  useEffect(() => stop, []);
  const press = (dir) => ({
    onClick: () => {
      if (hold.current.ran) hold.current.ran = false;
      else go(dir);
    },
    onPointerDown: () => {
      hold.current.ran = false;
      let ms = 150;
      const run = () => {
        hold.current.ran = true;
        go(dir);
        ms = Math.max(45, ms * 0.88);
        hold.current.t = setTimeout(run, ms);
      };
      stop();
      hold.current.t = setTimeout(run, 420);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e) => e.preventDefault(),
  });
  return (
    <div className="ws-step">
      <button type="button" className="ws-step-btn" {...press(-1)} aria-label={`Less ${label}`}>
        <Minus className="w-5 h-5" strokeWidth={2.6} />
        <Haptic />
      </button>
      <label className="ws-step-mid">
        <span className="ws-step-label">
          {label}
          {trend && <i className={`ws-trend ${trend}`} aria-hidden="true" />}
        </span>
        {/* (the same box throughout: a new one, even just to roll the number, takes the keyboard away from under your finger) */}
        <span className={`ws-step-num ${bump.n && typing === null ? `${bump.dir > 0 ? 'up' : 'down'} ${bump.n % 2 ? '' : 'again'}` : ''}`}>
          <input
            type="text"
            inputMode={decimal ? 'decimal' : 'numeric'}
            value={typing ?? (value === '' || value === undefined ? '' : format ? format(value) : fmtW(value))}
            placeholder="0"
            aria-label={label}
            onFocus={(e) => {
              setTyping(value === '' || value === undefined ? '' : String(value));
              setTimeout(() => e.target.select?.(), 0);
            }}
            onChange={(e) => {
              const t = e.target.value.replace(',', '.').replace(/[^\d.]/g, '');
              setTyping(t);
              onChange(t === '' ? '' : clampNumber(t, min, max));
            }}
            onBlur={() => setTyping(null)}
          />
        </span>
        <span className="ws-step-hint">{hint || ' '}</span>
      </label>
      <button type="button" className="ws-step-btn" {...press(1)} aria-label={`More ${label}`}>
        <Plus className="w-5 h-5" strokeWidth={2.6} />
        <Haptic />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------- holding for time
function HoldTimer({ goal, sound, onDone, onSecs, onAlready, secs }) {
  const [run, setRun] = useState(null); // { from: ms (when seconds start), }
  const [now, setNow] = useState(Date.now());
  const last = useRef(null);
  useEffect(() => {
    if (!run) return undefined;
    const iv = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(iv);
  }, [run]);
  const t = run ? (now - run.from) / 1000 : 0;
  const lead = run && t < 0 ? Math.ceil(-t) : 0;
  const held = run && t >= 0 ? Math.floor(t) : 0;
  useEffect(() => {
    if (!run) return;
    const mark = lead ? `l${lead}` : `h${held}`;
    if (last.current === mark) return;
    last.current = mark;
    if (!sound) return;
    if (lead) playTick(false);
    else if (held === 0) playTone(1046, 0.12, 'triangle', 0.12);
    else if (held === goal) playChime();
    else if (goal - held <= 3 && goal > held) playTick(true);
  }, [lead, held, run, goal, sound]);
  const R = 54;
  const C = 2 * Math.PI * R;
  const frac = run && t > 0 ? Math.min(1, t / Math.max(1, goal)) : 0;
  const over = run && held >= goal;
  return (
    <div className="ws-hold">
      <div className={`ws-hold-ring ${over ? 'over' : ''}`}>
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r={R} className="track" />
          <circle cx="60" cy="60" r={R} className="fill" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} />
        </svg>
        <span key={lead ? `l${lead}` : 'n'} className={`ws-hold-num ${lead ? 'lead' : ''}`}>
          {lead || fmtSecs(run ? held : secs)}
        </span>
        <span className="ws-hold-sub">{lead ? 'get set' : run ? (over ? 'past it. keep going' : `of ${fmtSecs(goal)}`) : 'target'}</span>
      </div>
      {!run ? (
        <div className="flex items-center gap-2">
          <button type="button" className="ws-mini" onClick={() => onSecs(Math.max(5, secs - 5))}>
            −5s
          </button>
          <button
            type="button"
            className="ws-done go"
            onClick={() => {
              triggerHaptic(12);
              if (sound) playTick(false);
              setNow(Date.now());
              setRun({ from: Date.now() + 3000 });
            }}
          >
            <Play className="w-5 h-5 fill-current" /> Start
            <Haptic />
          </button>
          <button type="button" className="ws-mini" onClick={() => onSecs(secs + 5)}>
            +5s
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button type="button" className="ws-mini" onClick={() => setRun(null)} aria-label="Start over">
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            className="ws-done"
            onClick={() => {
              const s = held;
              setRun(null);
              if (s > 0) onDone(s);
            }}
          >
            <Square className="w-4 h-4 fill-current" /> Stop
            <Haptic />
          </button>
        </div>
      )}
      {!run && (
        <button type="button" className="ws-skiphold" onClick={onAlready}>
          Already did it ({fmtSecs(secs)})
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the set you're on
export function SetOpen({ meta, set, num, total, target, last, unit, barWeight, sound, timed, measure, onChange, onDone, onUndo, onType, onPlates }) {
  const type = typeOf(set.type);
  const step = stepFor(meta, unit);
  const showWeight = measure !== 'time';
  const onBar = /Barbell|Smith|EZ/i.test(meta.equipment || '');
  const bar = /EZ/i.test(meta.equipment || '') ? (unit === 'kg' ? 10 : 25) : barWeight;
  const w = Number(set.weight) || 0;
  const plates = useMemo(() => {
    if (!onBar || w <= bar) return null;
    const p = calculatePlates(w, bar, unit);
    const sizes = [];
    p.plates.forEach(({ weight }) => {
      const s = sizes[sizes.length - 1];
      if (s && s[0] === weight) s[1]++;
      else sizes.push([weight, 1]);
    });
    return p.remainder > 0 ? null : sizes.map(([x, n]) => (n > 1 ? `${n}×${x}` : `${x}`)).join(' + ');
  }, [onBar, w, bar, unit]);
  const tw = Number(target?.weight) || 0;
  const trendW = tw && w && set.type === 'N' ? (w > tw ? 'more' : w < tw ? 'less' : null) : null;
  const weightLabel = measure === 'body' ? `Added ${unit}` : measure === 'assist' ? `Help, ${unit}` : unit;
  return (
    <div className={`ws-open ${set.completed ? 'done' : ''}`}>
      <div className="ws-open-top">
        <button type="button" className={`ws-type ${type.cls}`} onClick={onType} aria-label={`Set ${num}, ${type.label}. Change type`}>
          {set.type === 'N' ? (
            <>
              Set <b>{num}</b> of {total}
            </>
          ) : (
            type.label
          )}
        </button>
        {last ? (
          <button
            type="button"
            className="ws-last"
            onClick={() => {
              triggerHaptic(6);
              onChange({ weight: last.weight, ...(timed ? { secs: secsOf(last) } : { reps: last.reps }) });
            }}
            aria-label={`Last time ${setText(meta, last, unit)}. Use it`}
          >
            <span>Last time</span> <b>{setText(meta, last)}</b>
          </button>
        ) : (
          <span className="ws-last quiet">{set.type === 'W' ? 'Doesn’t count' : 'First time'}</span>
        )}
      </div>

      {timed ? (
        <>
          {showWeight && (
            <BigStepper value={set.weight} onChange={(v) => onChange({ weight: v })} step={step} label={unit} decimal trend={trendW} />
          )}
          {set.completed ? (
            <BigStepper value={secsOf(set)} onChange={(v) => onChange({ secs: v })} step={5} max={7200} label="seconds" />
          ) : (
            <HoldTimer onAlready={() => onDone({})} goal={secsOf(set) || 30} secs={secsOf(set) || 30} sound={sound} onSecs={(s) => onChange({ secs: s })} onDone={(s) => onDone({ secs: s })} />
          )}
        </>
      ) : (
        <div className="ws-steps">
          <BigStepper
            value={set.weight}
            onChange={(v) => onChange({ weight: v })}
            step={step}
            label={weightLabel}
            decimal
            trend={trendW}
            hint={plates ? <button type="button" className="ws-plates" onClick={(e) => { e.preventDefault(); onPlates(w); }}>{plates}</button> : measure === 'body' && !w ? 'just you' : null}
          />
          <BigStepper value={set.reps} onChange={(v) => onChange({ reps: v })} step={1} max={200} label="reps" trend={set.type === 'N' && target?.reps && Number(set.reps) !== Number(target.reps) ? (Number(set.reps) > Number(target.reps) ? 'more' : 'less') : null} />
        </div>
      )}

      {!timed || set.completed ? (
        set.completed ? (
          <button type="button" className="ws-done undo" onClick={onUndo}>
            Not done yet
          </button>
        ) : (
          <button type="button" className="ws-done" onClick={() => onDone({})}>
            <Check className="w-6 h-6" strokeWidth={3.2} />
            {set.type === 'W' ? 'Warmed up' : 'Done'}
            <Haptic />
          </button>
        )
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------- a slim row
const DELETE_AT = 76;
export function SetRow({ meta, set, num, unit, fx, onOpen, onDelete, canDelete = true }) {
  const row = useRef(null);
  const g = useRef(null);
  const [out, setOut] = useState(0); // 0 closed, 1 delete showing
  const move = (x, animate) => {
    const el = row.current;
    if (!el) return;
    el.style.transition = animate ? 'transform 320ms cubic-bezier(0.34, 1.3, 0.64, 1)' : 'none';
    el.style.transform = x ? `translate3d(${x}px,0,0)` : '';
  };
  // (touch listeners by hand: the row only takes over once it's clearly sideways)
  useEffect(() => {
    const el = row.current;
    if (!el || !canDelete) return undefined;
    const start = (e) => (g.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, on: false, dx: 0, base: out ? -DELETE_AT : 0 });
    const tm = (e) => {
      const s = g.current;
      if (!s) return;
      const dx = e.touches[0].clientX - s.x;
      const dy = e.touches[0].clientY - s.y;
      if (!s.on) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          g.current = null;
          return;
        }
        s.on = true;
      }
      if (e.cancelable) e.preventDefault();
      s.dx = Math.min(0, s.base + dx);
      const x = s.dx < -DELETE_AT ? -DELETE_AT + (s.dx + DELETE_AT) * 0.55 : s.dx;
      if (s.dx < -190 && !s.far) {
        s.far = true;
        triggerHaptic(14);
      }
      move(x, false);
    };
    const end = () => {
      const s = g.current;
      g.current = null;
      if (!s?.on) return;
      if (s.dx < -190) {
        move(-420, true);
        setTimeout(onDelete, 180);
      } else if (s.dx < -DELETE_AT / 2) {
        move(-DELETE_AT, true);
        setOut(1);
      } else {
        move(0, true);
        setOut(0);
      }
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', tm, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', tm);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
    };
  }, [out, canDelete, onDelete]);
  const type = typeOf(set.type);
  const empty = !set.completed && meta && setText(meta, set) === '0 × 0';
  return (
    <div className="ws-row-wrap">
      <button type="button" className={`ws-row-del ${out ? 'on' : ''}`} tabIndex={out ? 0 : -1} aria-hidden={!out} onClick={onDelete} aria-label={`Delete set ${num}`}>
        <Trash2 className="w-5 h-5" />
      </button>
      <button
        type="button"
        ref={row}
        className={`ws-row ${set.completed ? 'done' : ''}`}
        onClick={() => {
          if (out) {
            move(0, true);
            setOut(0);
            return;
          }
          triggerHaptic(5);
          onOpen();
        }}
        aria-label={`Set ${num}: ${setText(meta, set, unit)}${set.completed ? ', done' : ''}`}
      >
        {fx && <span key={fx.stamp} className="forge-set-sweep" aria-hidden="true" />}
        <span className={`ws-row-n ${type.cls} ${set.completed ? 'on' : ''}`}>
          {set.completed ? <Tick key="on" /> : type.short || num}
          {fx && <SparkBurst key={`s${fx.stamp}`} color="#10B981" count={10} radius={30} />}
        </span>
        <span className="ws-row-v">{empty ? 'Tap to set it' : setText(meta, set)}</span>
        {set.pr ? (
          <span className={`ws-row-pr ${set.pr.scored === false ? 'minor' : ''}`}>
            <PenStar /> {prLabel(set.pr)}
          </span>
        ) : set.completed && set.vs === 'beat' ? (
          <span className="ws-row-vs">beat it</span>
        ) : set.completed && type.id !== 'N' ? (
          <span className="ws-row-vs dim">{type.label}</span>
        ) : null}
        {fx && (
          <span key={`t${fx.stamp}`} className="forge-float-up">
            {fx.text}
          </span>
        )}
      </button>
    </div>
  );
}
export const targetSetFor = (ex, set) => {
  if (set.type === 'W') return null;
  const i = ex.sets.filter((s) => s.type !== 'W').findIndex((s) => s.id === set.id);
  return ex.coach?.sets?.[i] || ex.coach?.sets?.[ex.coach.sets.length - 1] || null;
};
