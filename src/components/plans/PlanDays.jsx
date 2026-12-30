// The days of a plan, one to a row: tap one to see what's in it
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { dayIdentity, splitColors } from '../../lib/dayIdentity.js';
import { doseText, isCardio, nameOfPrep } from '../../lib/prep.js';
import { isTimed } from '../../lib/exerciseData.js';
import { DayIcon } from '../DayIcon.jsx';
import { Fold } from './Goals.jsx';
import '../../styles/plans.css';

const reps = (meta, e) => `${e.targetSets} × ${String(e.targetReps).replace('-', '–')}${isTimed(meta) ? ' sec' : ''}`;

// `side(day)`: something to go at the end of each row, instead of the arrow
export function PlanDays({ days, metaOf, side = null, turn = 0 }) {
  const [open, setOpen] = useState(null);
  const colors = splitColors(days);
  return (
    <div className="pl-days">
      {days.map((d, i) => {
        const id = dayIdentity(d, metaOf, colors[d.id]);
        const on = open === d.id;
        const cardio = (d.cooldown || []).filter((m) => m.secs >= 300 && isCardio(metaOf(m.ex)));
        return (
          <section key={`${turn}-${d.id}`} className={`pl-day ${on ? 'on' : ''}`} style={{ '--day': id.color, '--i': i }}>
            <div className="pl-head">
              <button
                type="button"
                aria-expanded={on}
                onClick={() => {
                  triggerHaptic(6);
                  setOpen(on ? null : d.id);
                }}
              >
                <span className="day-badge">
                  <DayIcon emoji={id.emoji} size={28} />
                </span>
                <span className="flex-1 min-w-0">
                  <b>{d.name}</b>
                  <small>
                    {d.exercises.length} lift{d.exercises.length === 1 ? '' : 's'}, {id.estMin} min
                  </small>
                </span>
                {!side && <ChevronDown className="pl-arrow" />}
              </button>
              {side?.(d)}
            </div>
            <Fold open={on}>
              <ul className="pl-lifts">
                {d.exercises.map((e, k) => (
                  <li key={`${e.id}-${k}`}>
                    <span>{metaOf(e.id).name}</span>
                    <em>{reps(metaOf(e.id), e)}</em>
                  </li>
                ))}
                {cardio.map((m) => (
                  <li key={m.id}>
                    <span>{nameOfPrep(m, metaOf)}</span>
                    <em>{doseText(m)}</em>
                  </li>
                ))}
              </ul>
            </Fold>
          </section>
        );
      })}
    </div>
  );
}
