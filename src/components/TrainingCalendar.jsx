// ============================================================================
// TRAINING CALENDAR: one place for your whole history.
// Month view (heat, chains, PR stars, weekly goal rings) zooms out to a Year
// view; every day opens into the sessions you logged; past months play their
// recap. Replaces the old 12-week heatmap, calendar and Recent History list.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Trophy, Play, CalendarDays, Grid3x3, Trash2, Clock, Dumbbell, Timer, RotateCcw } from 'lucide-react';
import { canResume, IDLE_MIN } from '../lib/autoFinish.js';
import { triggerHaptic } from '../lib/feedback.js';
import { getDateKey, getStartOfWeek, addDays } from '../lib/utils.js';
import { monthKeyOf } from '../lib/recap.js';
import { normalizeMuscle, muscleSort } from '../lib/muscles.js';
import { useCountUp } from '../hooks/useCountUp.js';
import { useSticky, HOUR } from '../hooks/useSticky.js';
import { FEEL_EMOJI } from './modals/FinishWorkoutModal.jsx';

const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const REST_LINES = ['Recovery is where the gains happen.', 'Rest day. Muscles were rebuilding.', 'Off day. Earned it.', 'Rest is training too.'];

const firstOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const shiftMonth = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
const keyOf = (y, m, day) => `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
const fmtVol = (v) => (v >= 10000 ? `${(v / 1000).toFixed(1)}k` : Math.round(v).toLocaleString());
const setsOf = (w) =>
  Number(w.completedSets) ||
  (w.exercises || []).reduce((a, ex) => a + (ex.sets || []).filter((s) => s.completed && s.type !== 'W').length, 0);

// "until 2 AM" / "until midnight": how long an auto-completed workout can still be resumed
const resumeUntil = (w) => {
  const d = new Date(Number(w.autoFinished?.resumeBy) || 0);
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: d.getMinutes() ? '2-digit' : undefined });
};

function SessionCard({ w, unit, getExerciseMeta, onDelete, onResume, defaultOpen = false, index = 0 }) {
  const [open, setOpen] = useState(defaultOpen);
  const muscles = useMemo(() => {
    const set = new Set();
    (w.exercises || []).forEach((ex) => {
      if ((ex.sets || []).some((s) => s.completed && s.type !== 'W')) set.add(normalizeMuscle(getExerciseMeta(ex.id).muscle));
    });
    return [...set].sort(muscleSort);
  }, [w, getExerciseMeta]);
  const prs = Array.isArray(w.prs) ? w.prs : [];
  const time = new Date(w.date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const auto = Boolean(w.autoFinished);
  const resumable = auto && onResume && canResume(w);

  return (
    <div className="rounded-2xl bg-[#1C1C21] p-3.5 space-y-2.5 forge-pop-in" style={{ animationDelay: `${index * 60}ms` }}>
      <button onClick={() => { triggerHaptic(6); setOpen(!open); }} className="w-full min-h-[44px] flex items-center justify-between gap-2 text-left">
        <div className="min-w-0">
          <p className="font-bold text-[15px] text-zinc-100 truncate flex items-center gap-1.5">
            {w.name}
            {w.feel && FEEL_EMOJI[w.feel] && <span className="text-[14px]" title="How it felt">{FEEL_EMOJI[w.feel]}</span>}
            {prs.length > 0 && <span className="text-[12px] font-bold text-amber-400 flex items-center gap-0.5"><Trophy className="w-3.5 h-3.5" />{prs.length}</span>}
          </p>
          <p className="text-[12.5px] text-zinc-400 mt-0.5 flex items-center gap-2 flex-wrap">
            {auto && <span className="flex items-center gap-1 text-amber-400 font-semibold"><Timer className="w-3 h-3" />Auto-completed</span>}
            <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{time} · {Math.round((w.durationSec || 0) / 60)}m</span>
            <span className="flex items-center gap-1"><Dumbbell className="w-3 h-3" />{setsOf(w)} sets</span>
            {Number(w.totalVolume) > 0 && <span>{fmtVol(Number(w.totalVolume))} {unit}</span>}
          </p>
        </div>
        {open ? <ChevronUp className="w-5 h-5 text-zinc-400 flex-shrink-0" /> : <ChevronDown className="w-5 h-5 text-zinc-400 flex-shrink-0" />}
      </button>
      {resumable && (
        <button
          onClick={() => onResume(w)}
          className="w-full min-h-[46px] rounded-xl accent-bg font-bold text-[14.5px] flex items-center justify-center gap-2 forge-tap forge-shine"
        >
          <RotateCcw className="w-4 h-4" /> Resume workout
          <span className="font-semibold opacity-80 text-[12.5px]">· until {resumeUntil(w)}</span>
        </button>
      )}
      {muscles.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {muscles.map((m) => (
            <span key={m} className="px-2 py-0.5 rounded-full bg-[#131316] text-[11.5px] font-semibold text-zinc-300">{m}</span>
          ))}
        </div>
      )}
      {open && (
        <div className="pt-2.5 border-t border-white/[0.06] space-y-2 text-sm forge-fade">
          {prs.length > 0 && (
            <div className="rounded-xl bg-amber-400/10 px-3 py-2 space-y-0.5">
              {prs.map((p, i) => (
                <p key={i} className="text-[13px] text-amber-400 font-semibold flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5" /> {p.name} · {p.best1RM} {unit} est. 1RM
                </p>
              ))}
            </div>
          )}
          {(w.exercises || []).map((ex, i) => {
            const done = (ex.sets || []).filter((s) => s.completed && s.type !== 'W');
            if (!done.length) return null;
            return (
              <div key={i} className="flex justify-between gap-3 text-zinc-200">
                <span className="truncate">{getExerciseMeta(ex.id).name}</span>
                <span className="text-zinc-400 font-mono text-[12px] text-right flex-shrink-0">
                  {done.slice(0, 4).map((s) => `${s.weight || 0}×${s.reps || 0}`).join(' ')}
                  {done.length > 4 ? ` +${done.length - 4}` : ''}
                </span>
              </div>
            );
          })}
          {w.sessionNote && <p className="text-zinc-400 italic">“{w.sessionNote}”</p>}
          <button onClick={() => onDelete(w.id)} className="min-h-[44px] text-rose-400 font-semibold flex items-center gap-1.5">
            <Trash2 className="w-4 h-4" /> Delete Session
          </button>
        </div>
      )}
    </div>
  );
}

export function TrainingCalendar({
  workouts,
  profile,
  getExerciseMeta,
  onDeleteWorkout,
  recapList = [],
  onOpenRecap,
  nextRoutineName,
  onStartNext,
  onResumeWorkout,
  focus = null,
}) {
  const today = new Date();
  const todayKey = getDateKey(today);
  const thisMonth = firstOfMonth(today);
  // The month / year you were looking at and the day you tapped stick for an hour
  const [view, setView] = useSticky('cal-view', 'month', { ttl: HOUR });
  const [cursorKey, setCursorKey] = useSticky('cal-month', null, { ttl: HOUR }); // 'YYYY-M', null = this month
  const cursor = useMemo(() => {
    const [cy, cm] = String(cursorKey || '').split('-').map(Number);
    if (!cursorKey || !Number.isFinite(cy) || !Number.isFinite(cm)) return thisMonth;
    const d = new Date(cy, cm, 1);
    return d > thisMonth ? thisMonth : d;
  }, [cursorKey, thisMonth.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps
  const setCursor = (d) => setCursorKey(d.getTime() === thisMonth.getTime() ? null : `${d.getFullYear()}-${d.getMonth()}`);
  const [anim, setAnim] = useState({ cls: 'forge-pop-in', origin: '50% 50%', n: 0 });
  const [selectedKey, setSelectedKey] = useSticky('cal-day', null, { ttl: HOUR });
  const [showAll, setShowAll] = useState(false);
  const touch = useRef(null);
  // Asked to open a day (an auto-completed workout's notification): month view, that month, that day
  useEffect(() => {
    if (!focus?.key) return;
    const d = new Date(`${focus.key}T12:00:00`);
    setView('month');
    setCursor(firstOfMonth(d));
    setSelectedKey(focus.key);
    setAnim((a) => ({ cls: 'forge-pop-in', origin: '50% 50%', n: a.n + 1 }));
  }, [focus?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  // Auto-completed today and still resumable: say so right at the top
  const resumeNow = useMemo(() => (onResumeWorkout ? workouts.filter((w) => canResume(w)).slice(0, 1) : []), [workouts, onResumeWorkout]);

  const data = useMemo(() => {
    const byDay = {};
    workouts.forEach((w) => {
      const k = getDateKey(w.date);
      (byDay[k] = byDay[k] || []).push(w);
    });
    Object.values(byDay).forEach((list) => list.sort((a, b) => new Date(a.date) - new Date(b.date)));
    const effort = {};
    Object.entries(byDay).forEach(([k, list]) => (effort[k] = list.reduce((a, w) => a + setsOf(w), 0)));
    const vals = Object.values(effort).sort((a, b) => a - b);
    const median = vals.length ? vals[Math.floor(vals.length / 2)] : 1;
    const heat = {};
    Object.entries(effort).forEach(([k, v]) => (heat[k] = v >= median * 1.25 ? 3 : v >= median * 0.75 ? 2 : 1));
    const prDays = new Set(
      Object.entries(byDay)
        .filter(([, list]) => list.some((w) => Number(w.prsCount) > 0 || (Array.isArray(w.prs) && w.prs.length)))
        .map(([k]) => k)
    );
    const earliest = workouts.length ? firstOfMonth(new Date(workouts[workouts.length - 1].date)) : thisMonth;
    return { byDay, heat, prDays, earliest };
  }, [workouts]); // eslint-disable-line react-hooks/exhaustive-deps

  const minMonth = useMemo(() => {
    const yearBack = shiftMonth(thisMonth, -11);
    return data.earliest < yearBack ? data.earliest : yearBack;
  }, [data.earliest]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (n) => {
    const next = shiftMonth(cursor, n);
    if (next > thisMonth || next < minMonth) {
      triggerHaptic([6, 30, 6]);
      setAnim((a) => ({ ...a, cls: 'forge-bump', n: a.n + 1 }));
      return;
    }
    triggerHaptic(6);
    setSelectedKey(null);
    setShowAll(false);
    setCursor(next);
    setAnim((a) => ({ cls: n > 0 ? 'forge-tab-in-right' : 'forge-tab-in-left', origin: '50% 50%', n: a.n + 1 }));
  };
  const goYear = (n) => {
    const y = cursor.getFullYear() + n;
    if (y > thisMonth.getFullYear() || y < minMonth.getFullYear()) {
      triggerHaptic([6, 30, 6]);
      return;
    }
    triggerHaptic(6);
    setCursor(new Date(y, n > 0 ? 0 : 11, 1) > thisMonth ? thisMonth : new Date(y, cursor.getMonth(), 1));
    setAnim((a) => ({ cls: n > 0 ? 'forge-tab-in-right' : 'forge-tab-in-left', origin: '50% 50%', n: a.n + 1 }));
  };
  const zoomOut = () => {
    triggerHaptic(10);
    setView('year');
    setSelectedKey(null);
    setAnim((a) => ({ cls: 'forge-zoom-out-in', origin: '50% 50%', n: a.n + 1 }));
  };
  const zoomInto = (m, idx) => {
    const target = new Date(cursor.getFullYear(), m, 1);
    if (target > thisMonth) {
      triggerHaptic([6, 30, 6]);
      return;
    }
    triggerHaptic(10);
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    setCursor(target);
    setView('month');
    setShowAll(false);
    setAnim((a) => ({ cls: 'forge-zoom-in', origin: `${[17, 50, 83][col]}% ${[12, 37, 63, 88][row]}%`, n: a.n + 1 }));
  };
  const jumpToday = () => {
    triggerHaptic(8);
    setView('month');
    setCursor(thisMonth);
    setSelectedKey(todayKey);
    setAnim((a) => ({ cls: 'forge-pop-in', origin: '50% 50%', n: a.n + 1 }));
  };

  const onTouchStart = (e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
  const onTouchEnd = (e) => {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) (view === 'month' ? go : goYear)(dx < 0 ? 1 : -1);
  };

  // ---------- month numbers ----------
  const y = cursor.getFullYear();
  const mo = cursor.getMonth();
  const daysInMonth = new Date(y, mo + 1, 0).getDate();
  const lead = (new Date(y, mo, 1).getDay() + 6) % 7;
  const rows = Math.ceil((lead + daysInMonth) / 7);
  const monthWorkouts = useMemo(
    () =>
      workouts.filter((w) => {
        const d = new Date(w.date);
        return d.getFullYear() === y && d.getMonth() === mo;
      }),
    [workouts, y, mo]
  );
  const monthDays = new Set(monthWorkouts.map((w) => getDateKey(w.date))).size;
  const monthSets = monthWorkouts.reduce((a, w) => a + setsOf(w), 0);
  const monthPRs = monthWorkouts.reduce((a, w) => a + (Number(w.prsCount) || (Array.isArray(w.prs) ? w.prs.length : 0)), 0);
  const cDays = useCountUp(monthDays, { duration: 700, delay: 80 });
  const cSessions = useCountUp(monthWorkouts.length, { duration: 700, delay: 140 });
  const cSets = useCountUp(monthSets, { duration: 800, delay: 200 });
  const cPRs = useCountUp(monthPRs, { duration: 700, delay: 260 });
  const isPastMonth = cursor < thisMonth;
  const hasRecap = recapList.some((d) => monthKeyOf(d) === monthKeyOf(cursor));
  const weeklyTarget = Math.max(1, profile.weeklyTarget || 4);
  const thisWeekStart = getStartOfWeek(today);

  // ---------- year numbers ----------
  const yearStats = useMemo(() => {
    const yw = workouts.filter((w) => new Date(w.date).getFullYear() === y);
    const perMonth = Array(12).fill(0);
    const daySet = new Set();
    let prs = 0;
    yw.forEach((w) => {
      const k = getDateKey(w.date);
      if (!daySet.has(k)) perMonth[new Date(w.date).getMonth()]++;
      daySet.add(k);
      prs += Number(w.prsCount) || (Array.isArray(w.prs) ? w.prs.length : 0);
    });
    // longest run of consecutive training days
    const keys = [...daySet].sort();
    let best = 0;
    let run = 0;
    let prev = null;
    keys.forEach((k) => {
      const d = new Date(`${k}T00:00:00`);
      run = prev && Math.round((d - prev) / 86400000) === 1 ? run + 1 : 1;
      best = Math.max(best, run);
      prev = d;
    });
    const bestIdx = perMonth.indexOf(Math.max(...perMonth));
    return { sessions: yw.length, days: daySet.size, prs, perMonth, bestMonth: perMonth[bestIdx] > 0 ? MONTHS_SHORT[bestIdx] : '—', longestRun: best };
  }, [workouts, y]);

  // ---------- selected day ----------
  const selList = selectedKey ? data.byDay[selectedKey] || [] : [];
  const selDate = selectedKey ? new Date(`${selectedKey}T00:00:00`) : null;
  const selRel = (() => {
    if (!selDate) return '';
    const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const diff = Math.round((selDate - t0) / 86400000);
    if (diff === 0) return 'Today';
    if (diff === -1) return 'Yesterday';
    if (diff === 1) return 'Tomorrow';
    return diff < 0 ? `${-diff} days ago` : `in ${diff} days`;
  })();
  const selFuture = selectedKey ? selectedKey > todayKey : false;

  const sessionsSorted = [...monthWorkouts].sort((a, b) => new Date(b.date) - new Date(a.date));
  const sessionsShown = showAll ? sessionsSorted : sessionsSorted.slice(0, 4);

  return (
    <section id="training-calendar" className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4 overflow-hidden" style={{ scrollMarginTop: 'calc(env(safe-area-inset-top, 0px) + 78px)' }}>
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={view === 'month' ? zoomOut : undefined}
          className="min-w-0 text-left forge-tap"
          aria-label={view === 'month' ? 'Zoom out to the year' : undefined}
        >
          <h2 key={`${view}-${anim.n}`} className="text-lg font-bold text-zinc-100 flex items-center gap-1.5 forge-pop-in">
            {view === 'month' ? cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : `${y} in training`}
          </h2>
          <p className="text-[12.5px] text-zinc-400">{view === 'month' ? 'Tap for the year view' : 'Tap a month to zoom in'}</p>
        </button>
        <div className="flex items-center gap-1 flex-shrink-0">
          {(view === 'year' || cursor.getTime() !== thisMonth.getTime()) && (
            <button onClick={jumpToday} className="min-h-[36px] px-2.5 rounded-xl accent-muted-bg text-[12.5px] font-bold forge-tap forge-pop-in">
              Today
            </button>
          )}
          <div className="flex items-center rounded-xl bg-[#1C1C21]">
            <button onClick={() => (view === 'month' ? setView('month') : jumpToday())} className={`w-9 h-9 flex items-center justify-center rounded-xl forge-tap ${view === 'month' ? 'accent-text' : 'text-zinc-500'}`} aria-label="Month view">
              <CalendarDays className="w-4 h-4" />
            </button>
            <button onClick={() => view !== 'year' && zoomOut()} className={`w-9 h-9 flex items-center justify-center rounded-xl forge-tap ${view === 'year' ? 'accent-text' : 'text-zinc-500'}`} aria-label="Year view">
              <Grid3x3 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {resumeNow.map((w) => (
        <div key={w.id} className="rounded-2xl forge-resume-banner p-3.5 flex items-center gap-3 forge-pop-in">
          <span className="w-10 h-10 rounded-xl bg-amber-400/15 text-amber-400 flex items-center justify-center flex-shrink-0">
            <Timer className="w-5 h-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">Auto-completed</p>
            <p className="text-[15px] font-extrabold text-zinc-50 truncate leading-tight">{w.name}</p>
            <p className="text-[12.5px] text-zinc-400 leading-snug mt-0.5">No progress for {IDLE_MIN} min, saved at {Math.round((w.durationSec || 0) / 60)} min. Resume until {resumeUntil(w)}.</p>
          </div>
          <button onClick={() => onResumeWorkout(w)} className="min-h-[40px] px-3.5 rounded-xl accent-bg font-bold text-[13.5px] flex items-center gap-1.5 flex-shrink-0 forge-tap">
            <RotateCcw className="w-4 h-4" /> Resume
          </button>
        </div>
      ))}

      <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {view === 'month' ? (
          <div key={`m-${anim.n}`} className={anim.cls} style={{ transformOrigin: anim.origin }}>
            {/* Month stats */}
            <div className="grid grid-cols-4 gap-1.5 mb-3.5">
              {[
                ['Days', cDays],
                ['Sessions', cSessions],
                ['Sets', cSets],
                ['PRs', cPRs],
              ].map(([label, v]) => (
                <div key={label} className="rounded-xl bg-[#1C1C21] px-2 py-2 text-center">
                  <p className={`text-[19px] font-black tabular-nums leading-tight ${label === 'PRs' && v > 0 ? 'text-amber-400' : 'text-zinc-50'}`}>{Math.round(v)}</p>
                  <p className="text-[11px] font-semibold text-zinc-400">{label}</p>
                </div>
              ))}
            </div>

            {isPastMonth && hasRecap && (
              <button
                onClick={() => onOpenRecap?.(cursor)}
                className="w-full mb-3.5 rounded-2xl forge-recap-prompt px-4 py-3 flex items-center justify-between forge-tap forge-pop-in"
              >
                <span className="text-left">
                  <span className="block text-[15px] font-extrabold">Play your {cursor.toLocaleDateString('en-US', { month: 'long' })} recap</span>
                </span>
                <span className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center"><Play className="w-4 h-4 fill-current" /></span>
              </button>
            )}

            {/* Weekday header + weekly goal column */}
            <div className="grid grid-cols-[repeat(7,1fr)_30px] gap-1.5 text-center text-[12px] text-zinc-500 font-bold mb-1.5">
              {DOW.map((d, i) => <span key={i}>{d}</span>)}
              <span title="Weekly goal">🎯</span>
            </div>
            <div className="space-y-1.5">
              {Array.from({ length: rows }, (_, r) => {
                const weekStart = addDays(new Date(y, mo, 1 - lead), r * 7);
                let trainedThisWeek = 0;
                for (let i = 0; i < 7; i++) if (data.byDay[getDateKey(addDays(weekStart, i))]) trainedThisWeek++;
                const futureWeek = weekStart > today;
                const currentWeek = weekStart.getTime() === thisWeekStart.getTime();
                const hit = trainedThisWeek >= weeklyTarget;
                const ringR = 10;
                const ringC = 2 * Math.PI * ringR;
                return (
                  <div key={r} className="grid grid-cols-[repeat(7,1fr)_30px] gap-1.5">
                    {Array.from({ length: 7 }, (_, c) => {
                      const day = r * 7 + c - lead + 1;
                      if (day < 1 || day > daysInMonth) return <div key={c} />;
                      const k = keyOf(y, mo, day);
                      const list = data.byDay[k];
                      const trained = Boolean(list);
                      const prevTrained = c > 0 && day > 1 && data.byDay[keyOf(y, mo, day - 1)];
                      const isToday = k === todayKey;
                      const future = k > todayKey;
                      const sel = selectedKey === k;
                      const heat = data.heat[k] || 0;
                      return (
                        <div key={c} className="relative">
                          {trained && prevTrained && <span className="forge-cal-chain" style={{ opacity: 0.25 + heat * 0.2 }} aria-hidden="true" />}
                          <button
                            onClick={() => {
                              triggerHaptic(6);
                              setSelectedKey(sel ? null : k);
                            }}
                            style={{ animationDelay: `${(r * 7 + c) * 12}ms` }}
                            className={`relative w-full aspect-square rounded-xl text-[14px] font-bold flex items-center justify-center forge-tap forge-cascade ${
                              trained ? `forge-heat-${heat}` : future ? 'forge-cal-future' : 'forge-cal-rest'
                            } ${isToday ? 'forge-cal-today' : ''} ${sel ? 'forge-cal-sel' : ''}`}
                            aria-label={`${k}${trained ? `, ${list.length} session${list.length > 1 ? 's' : ''}` : future ? ', no log yet' : ', rest day'}`}
                          >
                            {day}
                            {data.prDays.has(k) && <span className="forge-pr-star" aria-hidden="true">★</span>}
                            {list && list.length > 1 && <span className="absolute bottom-0.5 text-[8px] leading-none opacity-80">●●</span>}
                          </button>
                        </div>
                      );
                    })}
                    <div className="flex items-center justify-center">
                      {futureWeek ? (
                        <span className="w-[22px] h-[22px] rounded-full border border-dashed border-white/15" />
                      ) : hit ? (
                        <span className="text-[17px] forge-week-flame" style={{ animationDelay: `${200 + r * 80}ms` }} title={`${trainedThisWeek}/${weeklyTarget} days`}>🔥</span>
                      ) : (
                        <svg viewBox="0 0 26 26" className="w-[24px] h-[24px] -rotate-90" aria-label={`${trainedThisWeek} of ${weeklyTarget} days`}>
                          <circle cx="13" cy="13" r={ringR} fill="none" strokeWidth="3.5" className="stroke-zinc-800" />
                          <circle
                            cx="13"
                            cy="13"
                            r={ringR}
                            fill="none"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            stroke="var(--accent)"
                            strokeDasharray={ringC}
                            strokeDashoffset={ringC - (ringC * trainedThisWeek) / weeklyTarget}
                            className={currentWeek ? 'forge-ring-draw' : ''}
                          />
                        </svg>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex items-center justify-between mt-3 text-[11.5px] font-semibold text-zinc-500">
              <span className="flex items-center gap-1.5">
                Lighter
                <span className="w-3 h-3 rounded forge-heat-1" />
                <span className="w-3 h-3 rounded forge-heat-2" />
                <span className="w-3 h-3 rounded forge-heat-3" />
                Harder
              </span>
              <span className="flex items-center gap-1"><span className="text-amber-400">★</span> PR day</span>
              <span>🔥 goal hit</span>
            </div>
          </div>
        ) : (
          <div key={`y-${anim.n}`} className={anim.cls} style={{ transformOrigin: anim.origin }}>
            <div className="flex items-center justify-between mb-3">
              <button onClick={() => goYear(-1)} className="w-9 h-9 rounded-xl bg-[#1C1C21] flex items-center justify-center forge-tap" aria-label="Previous year">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="grid grid-cols-4 gap-3 text-center">
                {[
                  ['Sessions', yearStats.sessions],
                  ['Days', yearStats.days],
                  ['PRs', yearStats.prs],
                  ['Best run', `${yearStats.longestRun}d`],
                ].map(([l, v]) => (
                  <div key={l}>
                    <p className="text-[17px] font-black tabular-nums text-zinc-50 leading-tight">{v}</p>
                    <p className="text-[10.5px] font-semibold text-zinc-400">{l}</p>
                  </div>
                ))}
              </div>
              <button onClick={() => goYear(1)} className="w-9 h-9 rounded-xl bg-[#1C1C21] flex items-center justify-center forge-tap" aria-label="Next year">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {MONTHS_SHORT.map((label, m) => {
                const first = new Date(y, m, 1);
                const future = first > thisMonth;
                const dim = new Date(y, m + 1, 0).getDate();
                const ld = (first.getDay() + 6) % 7;
                const isCur = first.getTime() === thisMonth.getTime();
                return (
                  <button
                    key={label}
                    onClick={() => zoomInto(m, m)}
                    style={{ animationDelay: `${m * 35}ms` }}
                    className={`rounded-2xl p-2 text-left flex flex-col justify-start forge-tap forge-pop-in ${isCur ? 'bg-[#1C1C21] ring-1 ring-[color:var(--accent)]' : 'bg-[#1C1C21]'} ${future ? 'opacity-40' : ''}`}
                  >
                    <div className="flex items-baseline justify-between mb-1 px-0.5">
                      <span className={`text-[12.5px] font-bold ${isCur ? 'accent-text' : 'text-zinc-200'}`}>{label}</span>
                      <span className="text-[10.5px] font-semibold text-zinc-500 tabular-nums">{yearStats.perMonth[m] || ''}</span>
                    </div>
                    <div className="grid grid-cols-7 gap-[2px]">
                      {Array.from({ length: ld }, (_, i) => <span key={`e${i}`} />)}
                      {Array.from({ length: dim }, (_, i) => {
                        const k = keyOf(y, m, i + 1);
                        const h = data.heat[k] || 0;
                        return (
                          <span
                            key={k}
                            className={`aspect-square rounded-[2.5px] ${h ? `forge-heat-${h}` : k > todayKey ? 'forge-mini-future' : 'forge-mini-empty'} ${k === todayKey ? 'forge-mini-today' : ''}`}
                          />
                        );
                      })}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[12px] text-zinc-500 text-center mt-3">Best month: <span className="text-zinc-300 font-semibold">{yearStats.bestMonth}</span></p>
          </div>
        )}
      </div>

      {/* Month nav (month view) */}
      {view === 'month' && (
        <div className="flex items-center justify-between -mt-1">
          <button onClick={() => go(-1)} className="min-h-[38px] px-3 rounded-xl bg-[#1C1C21] text-[13px] font-semibold text-zinc-300 flex items-center gap-1 forge-tap">
            <ChevronLeft className="w-4 h-4" /> {MONTHS_SHORT[shiftMonth(cursor, -1).getMonth()]}
          </button>
          <button
            onClick={() => go(1)}
            disabled={cursor.getTime() === thisMonth.getTime()}
            className="min-h-[38px] px-3 rounded-xl bg-[#1C1C21] text-[13px] font-semibold text-zinc-300 flex items-center gap-1 forge-tap disabled:opacity-30"
          >
            {MONTHS_SHORT[shiftMonth(cursor, 1).getMonth()]} <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Selected day */}
      {view === 'month' && selectedKey && (
        <div key={selectedKey} className="rounded-2xl border border-white/[0.07] p-3.5 space-y-2.5 forge-pop-in">
          <div className="flex items-baseline justify-between">
            <p className="font-extrabold text-[16px] text-zinc-50">
              {selDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
            </p>
            <span className="text-[12.5px] font-semibold text-zinc-400">{selRel}</span>
          </div>
          {selList.length > 0 ? (
            selList.map((w, i) => (
              <SessionCard key={w.id} w={w} index={i} unit={profile.unit} getExerciseMeta={getExerciseMeta} onDelete={onDeleteWorkout} onResume={onResumeWorkout} defaultOpen={selList.length === 1} />
            ))
          ) : selFuture ? (
            <p className="text-[14px] text-zinc-400 flex items-center gap-2"><span className="text-xl">🔮</span> Hasn’t happened yet.</p>
          ) : selectedKey === todayKey ? (
            <div className="space-y-2.5">
              <p className="text-[14px] text-zinc-400 flex items-center gap-2"><span className="text-xl">⏳</span> No log yet today.</p>
              {onStartNext && nextRoutineName && (
                <button onClick={onStartNext} className="w-full min-h-[48px] rounded-2xl accent-bg font-bold forge-tap forge-shine">
                  Start {nextRoutineName}
                </button>
              )}
            </div>
          ) : (
            <p className="text-[14px] text-zinc-400 flex items-center gap-2">
              <span className="text-xl">😴</span> {REST_LINES[selDate.getDate() % REST_LINES.length]}
            </p>
          )}
        </div>
      )}

      {/* Sessions this month (replaces Recent History) */}
      {view === 'month' && (
        <div className="space-y-2">
          <h3 className="text-[13px] font-bold uppercase tracking-wider text-zinc-400 px-0.5">
            {cursor.toLocaleDateString('en-US', { month: 'long' })} sessions
          </h3>
          {sessionsSorted.length === 0 ? (
            <p className="text-[14px] text-zinc-500 px-0.5 py-2">{isPastMonth ? 'Nothing logged this month.' : 'No sessions yet this month. Today’s a great day to start.'}</p>
          ) : (
            <>
              {sessionsShown.map((w, i) => (
                <SessionCard key={`${w.id}-${anim.n}`} w={w} index={i} unit={profile.unit} getExerciseMeta={getExerciseMeta} onDelete={onDeleteWorkout} onResume={onResumeWorkout} />
              ))}
              {sessionsSorted.length > 4 && (
                <button onClick={() => { triggerHaptic(6); setShowAll(!showAll); }} className="w-full min-h-[44px] rounded-2xl bg-[#1C1C21] text-[14px] font-semibold accent-text forge-tap">
                  {showAll ? 'Show less' : `Show all ${sessionsSorted.length}`}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
