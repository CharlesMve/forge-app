// ============================================================================
// TRAINING CALENDAR: one place for your whole history.
// It's a paper calendar on a nail. Days you trained are crossed off (harder days
// harder), PR days get a star, weeks you hit your goal get a tick. It zooms out
// to a year; every day opens into the sessions you logged; past months play
// their recap.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, Timer, RotateCcw, Plus, Snowflake } from 'lucide-react';
import { canResume, IDLE_MIN } from '../lib/autoFinish.js';
import { addDeadline, canAddTo, countsStreak, leftText, setsOf } from '../lib/rules.js';
import { goalAt, pausedOn } from '../lib/trainPlan.js';
import { SessionCard, resumeUntil } from './SessionCard.jsx';
import { Cross, PenStar, Ring, Tick } from './ink.jsx';
import { OnWall } from '../app/Wall.jsx';
import { usePane } from '../app/pane.jsx';
import { triggerHaptic } from '../lib/feedback.js';
import { getDateKey, addDays } from '../lib/utils.js';
import { monthKeyOf } from '../lib/recap.js';
import { useSticky, HOUR } from '../hooks/useSticky.js';
import { dateText } from '../lib/textFormat.js';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const REST_LINES = ['Recovery is where the gains happen.', 'Rest day. Muscles were rebuilding.', 'Off day. Earned it.', 'Rest is training too.'];

const firstOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const shiftMonth = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
const keyOf = (y, m, day) => `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
export function TrainingCalendar({
  workouts,
  profile,
  plan,
  getExerciseMeta,
  onDeleteWorkout,
  onEditWorkout,
  onAddWorkout,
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
  const [anim, setAnim] = useState({ cls: 'cal-in', n: 0 });
  const [selectedKey, setSelectedKey] = useSticky('cal-day', null, { ttl: HOUR });
  const [showAll, setShowAll] = useState(false);
  const touch = useRef(null);
  const dayCard = useRef(null);
  const reveal = useRef(false);
  // Tapped a day: slide what's under the calendar into view
  useEffect(() => {
    if (!reveal.current || !selectedKey) return undefined;
    reveal.current = false;
    const t = setTimeout(() => dayCard.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 90);
    return () => clearTimeout(t);
  }, [selectedKey]);
  // Asked to open a day (an auto-completed workout's notification): month view, that month, that day
  useEffect(() => {
    if (!focus?.key) return;
    const d = new Date(`${focus.key}T12:00:00`);
    setView('month');
    setCursor(firstOfMonth(d));
    setSelectedKey(focus.key);
    reveal.current = true;
    setAnim((a) => ({ cls: 'cal-in', n: a.n + 1 }));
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
    // days that count toward the week's goal
    const good = new Set(workouts.filter(countsStreak).map((w) => getDateKey(w.date)));
    const earliest = workouts.length ? firstOfMonth(new Date(workouts[workouts.length - 1].date)) : thisMonth;
    return { byDay, heat, prDays, good, earliest };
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
    setAnim((a) => ({ cls: 'cal-in', n: a.n + 1 }));
  };
  const goYear = (n) => {
    const y = cursor.getFullYear() + n;
    if (y > thisMonth.getFullYear() || y < minMonth.getFullYear()) {
      triggerHaptic([6, 30, 6]);
      return;
    }
    triggerHaptic(6);
    setCursor(new Date(y, n > 0 ? 0 : 11, 1) > thisMonth ? thisMonth : new Date(y, cursor.getMonth(), 1));
    setAnim((a) => ({ cls: 'cal-in', n: a.n + 1 }));
  };
  const zoomOut = () => {
    triggerHaptic(10);
    setView('year');
    setSelectedKey(null);
    setAnim((a) => ({ cls: 'cal-in', n: a.n + 1 }));
  };
  const zoomInto = (m) => {
    const target = new Date(cursor.getFullYear(), m, 1);
    if (target > thisMonth) {
      triggerHaptic([6, 30, 6]);
      return;
    }
    triggerHaptic(10);
        setCursor(target);
    setView('month');
    setShowAll(false);
    setAnim((a) => ({ cls: 'cal-in', n: a.n + 1 }));
  };
  const jumpToday = () => {
    triggerHaptic(8);
    setView('month');
    setCursor(thisMonth);
    setSelectedKey(todayKey);
    setAnim((a) => ({ cls: 'cal-in', n: a.n + 1 }));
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
  const monthSets = monthWorkouts.reduce((a, w) => a + setsOf(w), 0);
  const monthPRs = monthWorkouts.reduce((a, w) => a + (Number(w.prsCount) || (Array.isArray(w.prs) ? w.prs.length : 0)), 0);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const scribble = monthWorkouts.length ? [plural(monthWorkouts.length, 'workout'), plural(monthSets, 'set'), monthPRs ? plural(monthPRs, 'PR') : null].filter(Boolean).join(', ') : '';
  // the pen only starts once you're looking
  const pane = usePane();
  const [inked, setInked] = useState(false);
  useEffect(() => {
    if (!pane.active || inked) return undefined;
    const t = setTimeout(() => setInked(true), 260);
    return () => clearTimeout(t);
  }, [pane.active, inked]);
  const isPastMonth = cursor < thisMonth;
  const hasRecap = recapList.some((d) => monthKeyOf(d) === monthKeyOf(cursor));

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
  const sessionsShown = showAll ? sessionsSorted : sessionsSorted.slice(0, 3);

  return (
    <section id="training-calendar" className="space-y-4" style={{ scrollMarginTop: 'calc(env(safe-area-inset-top, 0px) + 78px)' }}>
      {resumeNow.map((w) => (
        <div key={w.id} className="rounded-2xl forge-resume-banner p-3.5 flex items-center gap-3 forge-pop-in">
          <span className="w-10 h-10 rounded-xl bg-amber-400/15 text-amber-400 flex items-center justify-center flex-shrink-0">
            <Timer className="w-5 h-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-bold text-amber-400">Auto-completed</p>
            <p className="text-[15px] font-extrabold text-zinc-50 truncate leading-tight">{w.name}</p>
            <p className="text-[12.5px] text-zinc-400 leading-snug mt-0.5">No progress for {IDLE_MIN} min, saved at {Math.round((w.durationSec || 0) / 60)} min. Resume until {resumeUntil(w)}.</p>
          </div>
          <button onClick={() => onResumeWorkout(w)} className="min-h-[40px] px-3.5 rounded-xl accent-bg font-bold text-[13.5px] flex items-center gap-1.5 flex-shrink-0 forge-tap">
            <RotateCcw className="w-4 h-4" /> Resume
          </button>
        </div>
      ))}

      <div className={`cal ${inked ? 'inked' : ''}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} data-no-swipe>
        <svg className="cal-wire" viewBox="0 0 150 32" aria-hidden="true">
          <path d="M14 30 L75 3 L136 30" />
        </svg>
        <i className="cal-nail" aria-hidden="true" />
        <i className="cal-under" aria-hidden="true" />
        <i className="cal-under" aria-hidden="true" />
        <div key={`${view}-${anim.n}`} className={`paper cal-page ${anim.cls}`}>
          <div className="cal-head">
            <button onClick={() => (view === 'month' ? go(-1) : goYear(-1))} className="cal-turn forge-tap" aria-label={view === 'month' ? `Back to ${MONTHS_SHORT[shiftMonth(cursor, -1).getMonth()]}` : 'Previous year'}>
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h2>{view === 'month' ? dateText(cursor, 'en-US', { month: 'long', year: 'numeric' }) : y}</h2>
            <button
              onClick={() => (view === 'month' ? go(1) : goYear(1))}
              disabled={view === 'month' ? cursor.getTime() === thisMonth.getTime() : y >= thisMonth.getFullYear()}
              className="cal-turn forge-tap"
              aria-label={view === 'month' ? `On to ${MONTHS_SHORT[shiftMonth(cursor, 1).getMonth()]}` : 'Next year'}
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>

          {view === 'month' ? (
            <>
              <div className="cal-dow">
                {DOW.map((d) => (
                  <span key={d}>{d}</span>
                ))}
                <span>Goal</span>
              </div>
              {Array.from({ length: rows }, (_, r) => {
                const weekStart = addDays(new Date(y, mo, 1 - lead), r * 7);
                let trainedThisWeek = 0;
                for (let i = 0; i < 7; i++) if (data.good.has(getDateKey(addDays(weekStart, i)))) trainedThisWeek++;
                const weeklyTarget = goalAt(plan, weekStart);
                const hit = trainedThisWeek >= weeklyTarget;
                return (
                  <div key={r} className="cal-week">
                    {Array.from({ length: 7 }, (_, c) => {
                      const day = r * 7 + c - lead + 1;
                      if (day < 1 || day > daysInMonth) return <div key={c} />;
                      const k = keyOf(y, mo, day);
                      const list = data.byDay[k];
                      const trained = Boolean(list);
                      const isToday = k === todayKey;
                      const future = k > todayKey;
                      const iced = !trained && pausedOn(plan, k);
                      const sel = selectedKey === k;
                      return (
                        <div key={c}>
                          <button
                            onClick={() => {
                              triggerHaptic(6);
                              setSelectedKey(sel ? null : k);
                              reveal.current = !sel;
                            }}
                            className={`cal-day ${trained ? '' : iced ? 'ice' : 'off'} ${sel ? 'sel' : ''}`}
                            aria-label={`${k}${trained ? `, ${list.length} session${list.length > 1 ? 's' : ''}` : iced ? ', on a break' : future ? ', still to come' : ', rest day'}`}
                          >
                            <span className="cal-n">{day}</span>
                            {trained && <Cross press={data.heat[k] || 1} seed={day * 7 + mo} i={day} />}
                            {isToday && <Ring i={day + 4} />}
                            {data.prDays.has(k) && <PenStar i={day + 6} />}
                          </button>
                        </div>
                      );
                    })}
                    <div className="cal-goal" aria-label={`${trainedThisWeek} of ${weeklyTarget} days`}>
                      {weekStart > today ? null : hit ? <Tick i={r * 7 + 9} /> : `${trainedThisWeek}/${weeklyTarget}`}
                    </div>
                  </div>
                );
              })}
              <div className="cal-foot">
                <span className="cal-note">{scribble || (isPastMonth ? 'Nothing this month' : 'Nothing crossed off yet')}</span>
                <span className="flex gap-2 flex-shrink-0">
                  {cursor.getTime() !== thisMonth.getTime() && (
                    <button onClick={jumpToday} className="cal-btn forge-tap">
                      Today
                    </button>
                  )}
                  <button onClick={zoomOut} className="cal-btn forge-tap" aria-label="Zoom out to the year">
                    Year
                  </button>
                </span>
              </div>
              <div className="cal-key" aria-hidden="true">
                <span>
                  Light <Cross press={1} /> <Cross press={2} seed={1} /> <Cross press={3} seed={2} /> Hard
                </span>
                <span>
                  <PenStar /> PR
                </span>
                <span>
                  <Tick /> Goal hit
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {MONTHS_SHORT.map((label, m) => {
                  const first = new Date(y, m, 1);
                  const future = first > thisMonth;
                  const dim = new Date(y, m + 1, 0).getDate();
                  const ld = (first.getDay() + 6) % 7;
                  const isCur = first.getTime() === thisMonth.getTime();
                  return (
                    <button key={label} onClick={() => zoomInto(m)} className={`cal-mini forge-tap ${isCur ? 'now' : ''} ${future ? 'opacity-40' : ''}`}>
                      <span className="flex items-baseline justify-between mb-1 px-0.5">
                        <b className="text-[13px] font-bold">{label}</b>
                        <span className="text-[12px] font-semibold tabular-nums opacity-70">{yearStats.perMonth[m] || ''}</span>
                      </span>
                      <span className="grid grid-cols-7 gap-[2px]">
                        {Array.from({ length: ld }, (_, i) => (
                          <span key={`e${i}`} />
                        ))}
                        {Array.from({ length: dim }, (_, i) => {
                          const k = keyOf(y, m, i + 1);
                          const h = data.heat[k] || 0;
                          return <i key={k} className={`${h ? `h${h}` : k > todayKey ? 'later' : ''} ${k === todayKey ? 'td' : ''}`} />;
                        })}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="cal-foot mt-3">
                <span className="cal-note">
                  {yearStats.sessions ? `${plural(yearStats.days, 'day')}, ${plural(yearStats.prs, 'PR')}. Best run ${plural(yearStats.longestRun, 'day')}, best month ${yearStats.bestMonth}` : 'Nothing this year'}
                </span>
                <button onClick={jumpToday} className="cal-btn forge-tap">
                  Month
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {view === 'month' && isPastMonth && hasRecap && (
        <button onClick={() => onOpenRecap?.(cursor)} className="w-full rounded-2xl forge-recap-prompt px-4 py-3 flex items-center justify-between forge-tap forge-pop-in">
          <span className="block text-[15px] font-extrabold">Play your {dateText(cursor, 'en-US', { month: 'long' })} recap</span>
          <span className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
            <Play className="w-4 h-4 fill-current" />
          </span>
        </button>
      )}

      {/* Selected day */}
      {view === 'month' && selectedKey && (
        <div key={selectedKey} ref={dayCard} style={{ scrollMargin: '90px 0 130px' }} className="space-y-2.5 forge-pop-in">
          <OnWall as="div" className="flex items-baseline justify-between px-1">
            <h3 className="w-head">{dateText(selDate, 'en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</h3>
            <span className="w-note flex-shrink-0">{selRel === 'Today' ? 'today' : selRel}</span>
          </OnWall>
          {selList.length > 0 ? (
            selList.map((w, i) => (
              <SessionCard key={w.id} w={w} index={i} unit={profile.unit} getExerciseMeta={getExerciseMeta} onDelete={onDeleteWorkout} onEdit={onEditWorkout} onResume={onResumeWorkout} defaultOpen={selList.length === 1} />
            ))
          ) : selFuture ? (
            <p className="w-note px-1">{pausedOn(plan, selectedKey) ? 'You’re on a break. Rest up.' : 'Hasn’t happened yet.'}</p>
          ) : selectedKey === todayKey ? (
            <div className="space-y-2.5">
              {onStartNext && nextRoutineName && (
                <button onClick={onStartNext} className="press w-full min-h-[52px] font-bold text-[16px]">
                  Start {nextRoutineName}
                </button>
              )}
            </div>
          ) : canAddTo(selectedKey) ? (
            <div className="space-y-2.5">
              <p className="w-note px-1">Nothing logged. Trained and forgot? You can still add it for {leftText(addDeadline(selectedKey) - Date.now())}.</p>
              <button
                onClick={() => {
                  triggerHaptic(10);
                  onAddWorkout(selectedKey);
                }}
                className="press steel w-full min-h-[52px] font-bold text-[16px] flex items-center justify-center gap-2"
              >
                <Plus className="w-5 h-5" strokeWidth={2.6} /> Add the workout
              </button>
            </div>
          ) : pausedOn(plan, selectedKey) ? (
            <p className="w-note px-1 flex items-center gap-2">
              <Snowflake className="w-5 h-5 text-sky-400" /> You were on a break. The streak stayed put.
            </p>
          ) : (Date.now() - selDate.getTime()) / 86400000 < 8 ? (
            <p className="w-note px-1">Nothing logged, and it’s too late to add one. You get 48 hours.</p>
          ) : (
            <p className="w-note px-1">{REST_LINES[selDate.getDate() % REST_LINES.length]}</p>
          )}
          {selList.length > 0 && canAddTo(selectedKey) && (
            <button onClick={() => onAddWorkout(selectedKey)} className="w-full min-h-[40px] text-[14px] font-bold text-zinc-400 flex items-center justify-center gap-1.5 forge-tap">
              <Plus className="w-4 h-4" /> Add another
            </button>
          )}
        </div>
      )}

      {/* Sessions this month (replaces Recent History) */}
      {view === 'month' && (
        <div className="space-y-2">
          <OnWall as="h3" className="w-head px-1 pt-2 pb-1">
            All of {dateText(cursor, 'en-US', { month: 'long' })}
          </OnWall>
          {sessionsSorted.length === 0 ? (
            <OnWall as="p" className="w-note px-1 pb-2">
              {isPastMonth ? 'Nothing logged this month.' : 'Nothing yet this month.'}
            </OnWall>
          ) : (
            <>
              {sessionsShown.map((w, i) => (
                <SessionCard key={`${w.id}-${anim.n}`} w={w} index={i} showDay unit={profile.unit} getExerciseMeta={getExerciseMeta} onDelete={onDeleteWorkout} onEdit={onEditWorkout} onResume={onResumeWorkout} />
              ))}
              {sessionsSorted.length > 3 && (
                <button onClick={() => { triggerHaptic(6); setShowAll(!showAll); }} className="press steel w-full min-h-[46px] text-[15px] font-bold">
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
