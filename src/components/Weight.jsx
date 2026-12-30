// ============================================================================
// BODYWEIGHT: weigh in with one tap, see the average (not the daily noise), aim
// at a goal, and fix old entries.
// ============================================================================
import { useMemo, useState } from 'react';
import { X, Scale, Target, Trash2, Check, Minus, Plus, ChevronRight } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { averages, weightTrend } from '../lib/weight.js';
import { LineChart } from './LineChart.jsx';
import { Haptic } from './Haptic.jsx';
import { Sheet } from './Sheet.jsx';
import { Toggle } from './ui.jsx';
import { GoalLine } from './plans/Goals.jsx';
import { GOAL_BY_ID, MAX_GOALS, weightGoalOf } from '../lib/goals.js';
import '../styles/panel.css';
import { dateText } from '../lib/textFormat.js';

const f1 = (n) => (Number(n) % 1 ? Number(n).toFixed(1) : String(Number(n)));
const when = (d) => {
  const n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
  return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : dateText(new Date(d), 'en-US', { weekday: 'short', month: 'short', day: 'numeric' });
};

// Big number with a − and a +, and you can type it
function Dial({ value, onChange, unit, step = 0.2 }) {
  const [text, setText] = useState(null);
  const bump = (d) => {
    triggerHaptic(5);
    setText(null);
    onChange(Math.max(1, Math.round((Number(value || 0) + d) * 10) / 10));
  };
  return (
    <div className="flex items-center justify-between gap-3">
      <button onClick={() => bump(-step)} className="relative w-[58px] h-[58px] rounded-[20px] bg-[#1C1C21] flex items-center justify-center vexel-tap" aria-label="Less">
        <Minus className="w-6 h-6" strokeWidth={2.6} />
        <Haptic />
      </button>
      <label className="flex-1 flex items-baseline justify-center gap-1.5">
        <input
          type="text"
          inputMode="decimal"
          aria-label="Weight"
          value={text ?? f1(value || 0)}
          onFocus={(e) => {
            setText(String(value || ''));
            setTimeout(() => e.target.select?.(), 0);
          }}
          onChange={(e) => {
            const v = e.target.value.replace(',', '.').replace(/[^\d.]/g, '');
            setText(v);
            if (Number(v) > 0) onChange(Number(v));
          }}
          onBlur={() => setText(null)}
          className="w-[132px] bg-transparent text-center text-[46px] leading-[56px] font-black tracking-[-0.04em] tabular-nums outline-none"
        />
        <span className="text-[17px] font-bold text-zinc-400 -ml-1">{unit}</span>
      </label>
      <button onClick={() => bump(step)} className="relative w-[58px] h-[58px] rounded-[20px] bg-[#1C1C21] flex items-center justify-center vexel-tap" aria-label="More">
        <Plus className="w-6 h-6" strokeWidth={2.6} />
        <Haptic />
      </button>
    </div>
  );
}

export function WeighInSheet({ weighIns, unit, goal, goals = null, onLog, onGoal, onDelete, onClose, start = 'log' }) {
  const last = weighIns[weighIns.length - 1];
  const [view, setView] = useState(start); // 'log' | 'goal' | 'all'
  const [value, setValue] = useState(Number(last?.weight) || (unit === 'kg' ? 75 : 165));
  const [target, setTarget] = useState(Number(goal) || Number(last?.weight) || (unit === 'kg' ? 75 : 165));
  const [edit, setEdit] = useState(null); // an old one being fixed
  const today = last && when(last.date) === 'Today' ? last : null;
  const list = [...weighIns].reverse();
  // a weight to get to is a goal like any other: it can go with the rest of yours
  const way = Number(last?.weight) && target !== Number(last.weight) ? (target < Number(last.weight) ? 'lose' : 'gain') : null;
  const room = Boolean(way && !weightGoalOf(goals) && (goals?.list.length || 0) < MAX_GOALS);
  const [join, setJoin] = useState(true);
  return (
    <Sheet onClose={onClose} label="Bodyweight" className="p-5 pt-6 space-y-5 max-h-[88dvh] overflow-y-auto overscroll-contain">
      {(close) => (
        <>
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-[20px]">{edit ? when(edit.date) : view === 'goal' ? 'Goal weight' : view === 'all' ? 'Every weigh-in' : 'Weigh in'}</h3>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
          {view === 'log' && (
            <>
              <Dial value={value} onChange={setValue} unit={unit} />
              <button
                onClick={() => {
                  if (onLog(value, edit?.id || null) === false) return;
                  if (edit) {
                    setEdit(null);
                    setView('all');
                  } else close();
                }}
                className="relative w-full min-h-[56px] rounded-[18px] accent-bg font-extrabold text-[17px] vexel-tap"
              >
                {edit ? 'Fix it' : today ? 'Update today' : 'Log it'}
                <Haptic />
              </button>
              {edit ? (
                <button onClick={() => { onDelete(edit.id); setEdit(null); setView('all'); }} className="w-full min-h-[44px] text-[15px] font-bold text-rose-400 flex items-center justify-center gap-1.5">
                  <Trash2 className="w-4 h-4" /> Delete it
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => setView('goal')} className="min-h-[50px] rounded-2xl bg-[#1C1C21] font-bold text-[15px] flex items-center justify-center gap-2 vexel-tap">
                    <Target className="w-[18px] h-[18px] accent-text" /> {goal ? `Goal ${f1(goal)}` : 'Set a goal'}
                  </button>
                  <button disabled={!list.length} onClick={() => setView('all')} className="min-h-[50px] rounded-2xl bg-[#1C1C21] font-bold text-[15px] flex items-center justify-center gap-1 vexel-tap disabled:opacity-40">
                    Past ones <ChevronRight className="w-4 h-4 text-zinc-500" />
                  </button>
                </div>
              )}
            </>
          )}
          {view === 'goal' && (
            <>
              <Dial value={target} onChange={setTarget} unit={unit} step={unit === 'kg' ? 0.5 : 1} />
              {room && (
                <div className="flex items-center justify-between gap-3 px-1">
                  <span className="text-[15px] font-semibold">Add “{GOAL_BY_ID[way].name}” to my goals</span>
                  <Toggle on={join} onChange={setJoin} label={`Add ${GOAL_BY_ID[way].name} to my goals`} />
                </div>
              )}
              <button onClick={() => { triggerHaptic([10, 30, 14]); onGoal(target, room && join ? way : null); close(); }} className="relative w-full min-h-[56px] rounded-[18px] accent-bg font-extrabold text-[17px] flex items-center justify-center gap-2 vexel-tap">
                <Check className="w-5 h-5" strokeWidth={2.8} /> Set goal
                <Haptic />
              </button>
              {goal ? (
                <button onClick={() => { onGoal(null); close(); }} className="w-full min-h-[44px] text-[15px] font-semibold text-zinc-400">
                  Remove goal
                </button>
              ) : null}
            </>
          )}
          {view === 'all' && (
            <div className="-mt-2">
              {list.slice(0, 60).map((b) => (
                <button key={b.id} onClick={() => { triggerHaptic(6); setEdit(b); setValue(Number(b.weight)); setView('log'); }} className="w-full min-h-[50px] flex items-center justify-between text-left weigh-row">
                  <span className="text-[15.5px] font-semibold">{when(b.date)}</span>
                  <span className="text-[16px] font-extrabold tabular-nums flex items-center gap-1.5">
                    {f1(b.weight)} {unit} <ChevronRight className="w-4 h-4 text-zinc-500" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}

export function WeightCard({ weighIns, unit, goal, goals = null, onOpen }) {
  const mine = goals?.list.filter((g) => GOAL_BY_ID[g.id].scale) || []; // losing it or gaining it, if that's one of your goals
  const pts = useMemo(() => averages(weighIns).slice(-60), [weighIns]);
  const t = useMemo(() => weightTrend(weighIns, goal), [weighIns, goal]);
  if (!t) {
    return (
      <section className="niche p-5 flex items-center gap-4">
        <span className="w-12 h-12 rounded-2xl accent-muted-bg flex items-center justify-center flex-shrink-0">
          <Scale className="w-6 h-6" />
        </span>
        <div className="flex-1 min-w-0">
          <h2 className="text-[17px] font-extrabold tracking-tight">Bodyweight</h2>
          {mine.length ? <GoalLine list={mine} size={20} className="mt-0.5" /> : <p className="text-[14px] text-zinc-400 leading-snug">It also makes pull-ups and dips count properly.</p>}
        </div>
        <button onClick={() => onOpen('log')} className="press min-h-[46px] px-4 font-bold text-[15px]">
          Weigh in
        </button>
      </section>
    );
  }
  const rate = t.perWeek === null ? null : Math.abs(t.perWeek) < 0.1 ? 'Holding steady' : `${t.perWeek > 0 ? '+' : '−'}${Math.abs(t.perWeek)} ${unit} a week`;
  return (
    <section className="niche p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[19px] font-extrabold tracking-tight">Bodyweight</h2>
          <p className="text-[14px] font-semibold text-zinc-400 mt-0.5">{rate || 'Weekly average'}</p>
          {mine.length > 0 && <GoalLine list={mine} size={20} className="mt-1.5" />}
        </div>
        <p className="text-right scale-read">
          <span className="led">
            <b>{f1(t.now)}</b> {unit}
          </span>
          {goal ? <span className="block text-[13px] font-bold text-emerald-400 mt-1">{t.there ? 'Goal reached' : `${f1(Math.abs(t.toGo))} to go`}</span> : null}
        </p>
      </div>
      {pts.length >= 2 ? (
        <LineChart points={pts.map((p) => ({ t: p.t, v: p.avg, label: `Weighed ${f1(p.v)}` }))} dots={pts.map((p) => ({ t: p.t, v: p.v }))} goal={goal || null} height={176} format={f1} unit={unit} label="Bodyweight, weekly average" />
      ) : (
        <p className="text-[15px] text-zinc-400 leading-relaxed">One number is just one day. A few more and you’ll see your average here.</p>
      )}
      {t.eta && !t.there && (
        <p className="text-[14.5px] text-zinc-400">
          At this pace you&apos;re at {f1(goal)} around <b className="text-zinc-100">{dateText(t.eta, 'en-US', { month: 'long', day: 'numeric' })}</b>.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button onClick={() => onOpen('log')} className="press min-h-[48px] font-bold text-[15.5px]">
          Weigh in
          <Haptic />
        </button>
        <button onClick={() => onOpen(goal ? 'all' : 'goal')} className="press steel min-h-[48px] font-bold text-[15.5px]">
          {goal ? 'Past ones' : 'Set a goal'}
        </button>
      </div>
    </section>
  );
}
