// ============================================================================
// PREP & RECOVERY, the parts used all over: the tag, the little sign for each
// kind, and how one's done (for the ones without a video).
// ============================================================================
import { Cylinder, HeartPulse, PersonStanding, Sprout, StretchHorizontal, Zap } from 'lucide-react';
import { creditsOf } from '../lib/exerciseData.js';
import { doseText } from '../lib/prep.js';
import { PREP_AREAS, PREP_NAME, PREP_SORE } from '../lib/prepLibrary.js';
import { MiniBody } from './Body.jsx';
import '../styles/prep.css';

const ICONS = { cardio: HeartPulse, move: PersonStanding, on: Zap, stretch: StretchHorizontal, roll: Cylinder };
export const kindName = (id) => ({ cardio: 'Cardio', move: 'Mobility', on: 'Activation', stretch: 'Stretch', roll: 'Foam roll' })[id] || '';
export function KindIcon({ kind, className = 'w-4 h-4' }) {
  const Icon = ICONS[kind] || Sprout;
  return <Icon className={className} aria-hidden="true" />;
}
// what says it's for before or after the lifts
export const PrepTag = ({ className = '' }) => (
  <span className={`prep-tag ${className}`}>
    <Sprout aria-hidden="true" />
    {PREP_NAME}
  </span>
);
// "Hips, hamstrings, quads"
const words = (list, ids) => ids.map((id) => list.find((x) => x.id === id)?.name.toLowerCase()).filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase());

// how it's done, for the ones without a video
export function PrepHow({ meta }) {
  const p = meta.prep;
  // a lift that's told in words: just the words, and where you'll feel it
  if (!p || (meta.how && !meta.prepOnly))
    return (
      <div className="prep-how">
        <MiniBody muscles={creditsOf(meta)} className="prep-how-body" />
        <p className="prep-how-text">{meta.how}</p>
      </div>
    );
  const dose = doseText({ sets: p.sets, ...(p.secs ? { secs: p.secs } : { reps: p.reps }), sides: p.sides });
  return (
    <div className="prep-how">
      <MiniBody muscles={creditsOf(meta)} className="prep-how-body" />
      <p className="prep-how-text">{p.how}</p>
      <dl>
        <div>
          <dt>Usually</dt>
          <dd>{dose}</dd>
        </div>
        <div>
          <dt>Good for</dt>
          <dd>{words(PREP_AREAS, p.areas)}</dd>
        </div>
        {p.sore.length > 0 && (
          <div>
            <dt>Helps with</dt>
            <dd>{words(PREP_SORE, p.sore)}</dd>
          </div>
        )}
      </dl>
      {p.sore.length > 0 && <p className="prep-how-care">It should feel like a stretch or a bit of work. If it hurts, stop, and see a doctor about pain that sticks around.</p>}
    </div>
  );
}
