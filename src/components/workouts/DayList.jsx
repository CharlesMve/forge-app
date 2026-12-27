// A day's lifts, one per line. With Marcus's targets when he has some, or how many sets are done mid-workout.
import { ArrowDown, ArrowUp, Equal, Plus, Sparkles } from 'lucide-react';
import { supersetLayout } from '../../lib/supersets.js';
import { targetText, targetTrend } from '../../lib/coach.js';
import { isWorking } from '../../lib/rules.js';
import { listSecs, nameOfPrep } from '../../lib/prep.js';

const TREND = {
  up: { icon: ArrowUp, label: 'more weight' },
  more: { icon: Plus, label: 'more reps' },
  same: { icon: Equal, label: 'same again' },
  down: { icon: ArrowDown, label: 'lighter on purpose' },
  new: { icon: Sparkles, label: 'new lift' },
};

// the warm-up and the cool-down, a line each
function PrepLine({ list, label, live, metaOf }) {
  if (!list?.length) return null;
  return (
    <li className="prep">
      <span className="day-lift">
        <b>{label}</b> {list.map((it) => nameOfPrep(it, metaOf)).join(', ')}
      </span>
      <span className="day-target plain">{live ? `${list.filter((x) => x.completed).length}/${list.length}` : `${Math.max(1, Math.round(listSecs(list) / 60))} min`}</span>
    </li>
  );
}

export function DayList({ exercises, warmup = null, cooldown = null, targets = null, live = false, getExerciseMeta }) {
  const layout = supersetLayout(exercises);
  return (
    <ul className="day-list">
      <PrepLine list={warmup} label="Warm-up" live={live} metaOf={getExerciseMeta} />
      {exercises.map((ex, i) => {
        const meta = getExerciseMeta(ex.id);
        const ss = layout[i];
        const t = targets?.[i];
        const trend = targetTrend(t);
        const Icon = TREND[trend].icon;
        const working = live ? (ex.sets || []).filter((s) => s.type !== 'W') : [];
        const done = working.filter(isWorking).length;
        return (
          <li key={`${ex.id}-${i}`} className={ss ? `ss ${ss.first ? 'first' : ''} ${ss.last ? 'last' : ''}` : ''} style={ss ? { '--ss': ss.color } : undefined}>
            <span className="day-lift">{meta.name}</span>
            {live ? (
              <span className={`day-target ${working.length && done === working.length ? 'text-emerald-500' : 'text-zinc-400'}`}>
                {done}/{working.length}
              </span>
            ) : t && t.kind !== 'new' ? (
              <span className="day-target">
                {targetText(meta, t)}
                <span className={`day-trend ${trend}`} role="img" aria-label={TREND[trend].label}>
                  <Icon className="w-3 h-3" strokeWidth={3.4} />
                </span>
              </span>
            ) : (
              <span className="day-target plain">
                {ex.targetSets} × {String(ex.targetReps).replace('-', '–')}
              </span>
            )}
          </li>
        );
      })}
      <PrepLine list={cooldown} label="Cool-down" live={live} metaOf={getExerciseMeta} />
    </ul>
  );
}
