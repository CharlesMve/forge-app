// What a plan is, in one picture: your days, in order, going round
import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { DayIcon } from '../DayIcon.jsx';

const SAMPLE_DAYS = [
  { id: 'a', name: 'Push', emoji: '💥', color: '#EC4899' },
  { id: 'b', name: 'Pull', emoji: '🧲', color: '#3B82F6' },
  { id: 'c', name: 'Legs', emoji: '🦵', color: '#F97316' },
];
export function PlanLoop({ days = SAMPLE_DAYS, on = true }) {
  const list = days.length >= 2 ? days.slice(0, 5) : SAMPLE_DAYS;
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!on) return undefined;
    const iv = setInterval(() => setAt((x) => (x + 1) % (list.length + 1)), 1500);
    return () => clearInterval(iv);
  }, [on, list.length]);
  // the extra beat: every day ticked, then it all starts over
  const now = at === list.length ? -1 : at;
  return (
    <div className="loop" style={{ '--n': list.length }} aria-hidden="true">
      <svg className="loop-back" viewBox="0 0 100 20" preserveAspectRatio="none">
        <path d="M99.5 1 V8 Q99.5 17 96 17 H4 Q0.5 17 0.5 8 V1" vectorEffect="non-scaling-stroke" />
      </svg>
      {list.map((d, i) => (
        <span key={d.id} className={`loop-day ${i === now ? 'now' : ''} ${now === -1 || i < now ? 'done' : ''}`} style={{ '--day': d.color }}>
          <span className="loop-tile">
            <DayIcon emoji={d.emoji} size={32} />
            <i>
              <Check strokeWidth={4} />
            </i>
          </span>
          <b>{d.name}</b>
        </span>
      ))}
    </div>
  );
}
