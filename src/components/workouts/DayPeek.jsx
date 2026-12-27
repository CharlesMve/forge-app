// ============================================================================
// THE DAY YOU'RE POINTING AT on the wheel, on a steel plate hung from two hooks (it
// swings when you change days): what it hits, how long it takes, how well you know
// it, and today's numbers.
// ============================================================================
import { Play, Pencil } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { masteryOf } from '../../lib/dayIdentity.js';
import { MiniBody } from '../Body.jsx';
import { PLATE_SVG } from '../../club/plateIcon.js';
import { Haptic } from '../Haptic.jsx';
import { DayList } from './DayList.jsx';
import { dateText } from '../../lib/textFormat.js';

const ago = (iso) => {
  if (!iso) return 'Not done yet';
  const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86400000);
  return d <= 0 ? 'Done today' : d === 1 ? 'Done yesterday' : d < 14 ? `Done ${d} days ago` : `Done ${dateText(new Date(iso), 'en-US', { month: 'short', day: 'numeric' })}`;
};

const Plate = ({ className }) => <span className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: PLATE_SVG }} />;

export function DayPeek({ r, identity, isNext, lastDate, sessions, targets, getExerciseMeta, onEdit, onStart }) {
  const m = masteryOf(sessions);
  const color = identity.color;
  return (
    <section key={r.id} className="peek px-5 pb-6 pt-8 space-y-4" style={{ '--day': color }}>
      <span className="peek-plate" aria-hidden="true" />
      <span className="peek-hook l" aria-hidden="true" />
      <span className="peek-hook r" aria-hidden="true" />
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
          <span className="text-zinc-400 font-semibold flex items-center gap-1.5">
            {m.next ? `${m.toNext} to ${m.next.name}` : 'Maxed out'}
            {m.next && (
              <span className="peek-pay" aria-label={`, and ${m.next.pay} Plates`}>
                <Plate className="ic" />
                {m.next.pay}
              </span>
            )}
          </span>
        </div>
        <span className="pips" aria-hidden="true">
          {Array.from({ length: m.next ? m.next.min - m.min : 12 }, (_, i) => (
            <i key={i} className={!m.next || i < sessions - m.min ? 'on' : ''} style={{ animationDelay: `${140 + i * 45}ms` }} />
          ))}
        </span>
      </div>
      {r.exercises.length ? (
        <DayList exercises={r.exercises} warmup={r.warmup} cooldown={r.cooldown} targets={targets} getExerciseMeta={getExerciseMeta} />
      ) : (
        <p className="text-[15px] text-zinc-400">No lifts in it yet. Tap Edit to add some.</p>
      )}
      <div className="grid grid-cols-[auto_1fr] gap-2.5 pt-1">
        <button onClick={() => onEdit(r.id)} className="press steel min-h-[52px] px-6 text-[16px] font-bold flex items-center justify-center gap-2">
          <Pencil className="w-[18px] h-[18px]" /> Edit
        </button>
        <button
          onClick={() => {
            triggerHaptic(12);
            onStart(r);
          }}
          className="press day min-h-[52px] text-[17px] font-extrabold flex items-center justify-center gap-2"
        >
          <Play className="w-5 h-5 fill-current" /> Start
          <Haptic />
        </button>
      </div>
    </section>
  );
}
