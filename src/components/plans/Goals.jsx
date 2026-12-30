// ============================================================================
// YOUR GOALS: pick up to three, in order (the first counts most when a plan is
// made and there isn't time for everything), and what the plan maker needs to
// know: days, what you've got to train with, how long you've been at it, and the
// weight you're heading for if your weight is what it's about.
// ============================================================================
import { useState } from 'react';
import { Check, Minus, Plus } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { ALL_PARTS, GEAR, GOALS, LEVELS, MAX_GOALS, PARTS, goalName, weightGoalOf } from '../../lib/goals.js';
import { PLAN_DAYS } from '../../lib/planMaker.js';
import { DayIcon } from '../DayIcon.jsx';
import '../../styles/panel.css';
import '../../styles/plans.css';

const Chip = ({ on, onClick, children }) => (
  <button type="button" onClick={onClick} aria-pressed={on} className={`gp-chip ${on ? 'on' : ''}`}>
    {on && <Check strokeWidth={3.2} />}
    {children}
  </button>
);
export const Fold = ({ open, children }) => (
  <div className="ws-fold" data-open={open || undefined} {...(open ? {} : { inert: '' })}>
    <div>{children}</div>
  </div>
);

export function GoalPicker({ list, onChange }) {
  const [full, setFull] = useState(0); // (a fourth one: the count shakes its head)
  const at = (id) => list.findIndex((g) => g.id === id);
  const toggle = (g) => {
    if (at(g.id) >= 0) {
      triggerHaptic(8);
      onChange(list.filter((x) => x.id !== g.id));
      return;
    }
    // (you can't be losing it and gaining it)
    const rest = g.scale ? list.filter((x) => !['lose', 'gain'].includes(x.id)) : list;
    if (rest.length >= MAX_GOALS) {
      triggerHaptic([10, 40, 10]);
      setFull((n) => n + 1);
      return;
    }
    triggerHaptic([10, 20, 6]);
    onChange([...rest, g.parts ? { id: g.id, parts: [...ALL_PARTS] } : { id: g.id }]);
  };
  const strong = list.find((g) => g.id === 'strong');
  const all = strong && strong.parts.length >= ALL_PARTS.length;
  const setParts = (parts) => {
    triggerHaptic(6);
    onChange(list.map((g) => (g.id === 'strong' ? { ...g, parts: parts.length ? parts : [...ALL_PARTS] } : g)));
  };
  return (
    <div>
      <p key={full} className={`gp-count ${full ? 'no' : ''}`} aria-live="polite">
        {list.length ? `${list.length} of ${MAX_GOALS} picked` : `Up to ${MAX_GOALS}, most important first`}
      </p>
      <div className="gp-grid">
        {GOALS.map((g) => {
          const n = at(g.id) + 1;
          return (
            <button key={g.id} type="button" aria-pressed={n > 0} onClick={() => toggle(g)} className={`goal-key gp-key ${n ? 'on' : ''}`}>
              <DayIcon emoji={g.emoji} size={32} />
              <b>{g.name}</b>
              {n > 0 && <i className="gp-n">{n}</i>}
            </button>
          );
        })}
      </div>
      <Fold open={Boolean(strong)}>
        <div className="pt-4">
          <p className="gp-ask">Stronger where?</p>
          <div className="gp-chips">
            <Chip on={Boolean(all)} onClick={() => setParts([...ALL_PARTS])}>
              All over
            </Chip>
            {PARTS.map((p) => {
              const on = Boolean(strong && !all && strong.parts.includes(p.id));
              return (
                <Chip key={p.id} on={on} onClick={() => setParts(all ? [p.id] : on ? strong.parts.filter((x) => x !== p.id) : [...strong.parts, p.id])}>
                  {p.id}
                </Chip>
              );
            })}
          </div>
        </div>
      </Fold>
    </div>
  );
}

const Keys = ({ items, value, onChange, label, big }) => (
  <div className={`gp-keys ${big ? 'big' : ''}`} role="radiogroup" aria-label={label} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
    {items.map((it) => (
      <button
        key={it.id}
        type="button"
        role="radio"
        aria-checked={value === it.id}
        className={`goal-key ${value === it.id ? 'on' : ''}`}
        onClick={() => {
          if (value === it.id) return;
          triggerHaptic([8, 20, 6]);
          onChange(it.id);
        }}
      >
        <b>{it.name}</b>
        {it.line && <small>{it.line}</small>}
      </button>
    ))}
  </div>
);

// `weight`: { value, now, unit, onChange }, when one of the goals is about the scale
export function PlanSetup({ goals, onChange, days, onDays, weight = null }) {
  const gym = goals.gear.includes('gym');
  const way = weightGoalOf(goals);
  const wrong = weight && way && weight.value && weight.now && (way === 'down' ? weight.value >= weight.now : weight.value <= weight.now);
  const bump = (d) => {
    triggerHaptic(5);
    const from = weight.value || weight.now || (weight.unit === 'kg' ? 75 : 165);
    weight.onChange(Math.max(1, Math.round((from + d) * 10) / 10));
  };
  return (
    <div className="space-y-5">
      {onDays && (
        <div>
          <p className="gp-ask">Days a week</p>
          <Keys big label="Days a week" items={PLAN_DAYS.map((n) => ({ id: n, name: n }))} value={days} onChange={onDays} />
        </div>
      )}
      <div>
        <p className="gp-ask">Where do you train?</p>
        <Keys
          label="Where you train"
          items={[
            { id: 'gym', name: 'A full gym' },
            { id: 'home', name: 'At home' },
          ]}
          value={gym ? 'gym' : 'home'}
          onChange={(v) => onChange({ ...goals, gear: v === 'gym' ? ['gym'] : [] })}
        />
        <Fold open={!gym}>
          <div className="pt-3">
            <div className="gp-chips">
              {GEAR.map((g) => {
                const on = goals.gear.includes(g.id);
                return (
                  <Chip
                    key={g.id}
                    on={on}
                    onClick={() => {
                      triggerHaptic(6);
                      onChange({ ...goals, gear: on ? goals.gear.filter((x) => x !== g.id) : [...goals.gear.filter((x) => x !== 'gym'), g.id] });
                    }}
                  >
                    {g.name}
                  </Chip>
                );
              })}
            </div>
            <p className="gp-note">{goals.gear.length ? 'Tap everything you have.' : 'Nothing? Your body’s enough.'}</p>
          </div>
        </Fold>
      </div>
      <div>
        <p className="gp-ask">How long have you been training?</p>
        <Keys label="Experience" items={LEVELS} value={goals.level} onChange={(level) => onChange({ ...goals, level })} />
      </div>
      {weight && way && (
        <div>
          <p className="gp-ask">Goal weight</p>
          <div className="gp-weight">
            <button type="button" onClick={() => bump(-1)} aria-label="Lower">
              <Minus />
            </button>
            <label>
              <input
                inputMode="decimal"
                aria-label="Goal weight"
                value={weight.value || ''}
                placeholder={weight.now ? String(Math.round(weight.now)) : '—'}
                onChange={(e) => {
                  const n = parseFloat(e.target.value.replace(',', '.'));
                  weight.onChange(Number.isFinite(n) ? Math.min(1500, Math.max(0, Math.round(n * 10) / 10)) : 0);
                }}
              />
              <span>{weight.unit}</span>
            </label>
            <button type="button" onClick={() => bump(1)} aria-label="Raise">
              <Plus />
            </button>
          </div>
          {wrong ? <p className="gp-note">You weigh {weight.now} now, so that’s the other way.</p> : null}
        </div>
      )}
    </div>
  );
}

// a line of what you're going for, wherever it's worth saying
export function GoalLine({ list, size = 22, className = '' }) {
  return (
    <span className={`gp-line ${className}`}>
      {list.map((g) => {
        const def = GOALS.find((x) => x.id === g.id);
        return (
          <span key={g.id}>
            <DayIcon emoji={def.emoji} size={size} />
            {g.parts?.length <= 2 ? goalName(g) : def.name}
          </span>
        );
      })}
    </span>
  );
}
