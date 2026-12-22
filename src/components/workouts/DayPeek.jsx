// ============================================================================
// THE DAY YOU'RE POINTING AT on the wheel: what it hits, how long it takes, how
// well you know it, and today's numbers.
// ============================================================================
import { Play, Pencil } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { masteryOf } from '../../lib/dayIdentity.js';
import { MiniBody } from '../MuscleMap.jsx';
import { Haptic } from '../Haptic.jsx';
import { DayList } from './DayList.jsx';

const ago = (iso) => {
  if (!iso) return 'Not done yet';
  const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86400000);
  return d <= 0 ? 'Done today' : d === 1 ? 'Done yesterday' : d < 14 ? `Done ${d} days ago` : `Done ${new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
};

export function DayPeek({ r, identity, isNext, lastDate, sessions, targets, getExerciseMeta, onEdit, onStart }) {
  const m = masteryOf(sessions);
  const color = identity.color;
  return (
    <section key={r.id} className="peek rounded-[26px] bg-[#131316] border border-white/[0.07] p-5 space-y-4" style={{ '--day': color }}>
      <div className="flex items-start gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-bold day-ink">{isNext ? 'Up next' : ago(lastDate)}</p>
          <h2 className="text-[25px] font-extrabold tracking-tight leading-tight text-balance">{r.name}</h2>
          <p className="text-[14px] font-medium text-zinc-400 mt-0.5">{r.subtitle || identity.typeLabel}</p>
          <p className="text-[14px] font-semibold mt-2 tabular-nums">
            {identity.estMin} min <span className="text-zinc-500">·</span> {identity.totalSets} sets
          </p>
        </div>
        <MiniBody muscles={identity.muscles} color={color} className="w-[112px] flex-shrink-0 -mt-1 -mr-1" />
      </div>
      <div aria-label={`Level ${m.level}, ${m.name}`}>
        <div className="flex items-baseline justify-between text-[13.5px] font-bold">
          <span className="day-ink">
            Level {m.level}, {m.name}
          </span>
          <span className="text-zinc-400 font-semibold">{m.next ? `${m.toNext} to ${m.next.name}` : 'Maxed out'}</span>
        </div>
        <div className="h-2 rounded-full bg-[#1C1C21] overflow-hidden mt-1.5">
          <div className="h-full rounded-full forge-xp-fill" style={{ width: `${Math.max(4, m.progress * 100)}%`, background: color }} />
        </div>
      </div>
      {r.exercises.length ? (
        <DayList exercises={r.exercises} targets={targets} getExerciseMeta={getExerciseMeta} />
      ) : (
        <p className="text-[15px] text-zinc-400">No lifts in it yet. Tap Edit to add some.</p>
      )}
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <button onClick={() => onEdit(r.id)} className="min-h-[54px] px-6 rounded-[18px] bg-[#1C1C21] text-[16px] font-bold flex items-center justify-center gap-2 forge-tap">
          <Pencil className="w-[18px] h-[18px]" /> Edit
        </button>
        <button
          onClick={() => {
            triggerHaptic(12);
            onStart(r);
          }}
          className="relative min-h-[54px] rounded-[18px] text-[17px] font-extrabold flex items-center justify-center gap-2 forge-tap forge-day-start"
        >
          <Play className="w-5 h-5 fill-current" /> Start
          <Haptic />
        </button>
      </div>
    </section>
  );
}
