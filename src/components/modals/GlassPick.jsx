// ============================================================================
// Clear or frosted glass (Settings, Look). Each choice is a real piece of that glass,
// lying over the same bit of wall and paper, so you see what you're picking.
// ============================================================================
import { Check, Flame, TrendingUp, Users } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { Bend } from '../../lib/glass/bend.jsx';

const KINDS = [
  { id: 'clear', name: 'Clear', line: 'See right through it' },
  { id: 'frosted', name: 'Frosted', line: 'Easier to read' },
];

export function GlassPick({ value, onChange }) {
  return (
    <div className="gpick" role="radiogroup" aria-label="Glass">
      {KINDS.map((k) => {
        const on = value === k.id;
        return (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={on}
            className={`gpick-one forge-tap ${on ? 'on' : ''}`}
            onClick={() => {
              if (on) return;
              triggerHaptic([8, 30, 8]);
              onChange(k.id);
            }}
          >
            <span className="gpick-view" aria-hidden="true">
              <span className="gpick-note">
                Bench <b>185 × 8</b>
                <br />
                Row <b>155 × 10</b>
                <br />
                Curl <b>35 × 12</b>
              </span>
              <span className="glass cap gpick-bar" data-glass={k.id}>
                {k.id === 'clear' && <Bend />}
                {[Flame, TrendingUp, Users].map((Icon, i) => (
                  <Icon key={i} className="w-[18px] h-[18px]" />
                ))}
              </span>
            </span>
            <span className="gpick-words">
              <span>
                <b>{k.name}</b>
                <small>{k.line}</small>
              </span>
              <i className="gpick-tick">{on && <Check className="w-3.5 h-3.5 forge-pop-in" strokeWidth={3.2} />}</i>
            </span>
          </button>
        );
      })}
    </div>
  );
}
