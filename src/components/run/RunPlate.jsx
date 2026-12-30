// ============================================================================
// RUN, on the Workouts page: the treadmill's always free. Start the clock, or
// type in one you already did today.
// ============================================================================
import { useMemo } from 'react';
import { Pencil, Play } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { countsFull, isRun } from '../../lib/rules.js';
import { RUN, distUnit, runLine, runRule } from '../../lib/runs.js';
import { dayText } from '../../club/clubData.js';
import { Haptic } from '../Haptic.jsx';
import { Treadmill } from './Treadmill.jsx';
import '../../styles/run.css';

export function RunPlate({ workouts, profile, look, build, accent, onStart, onAdd }) {
  const du = distUnit(profile);
  const last = useMemo(() => workouts.find((w) => isRun(w) && (countsFull(w) || w.late)), [workouts]);
  return (
    <section className="plate rp" aria-label="Run">
      <i className="bolt tl" aria-hidden="true" />
      <i className="bolt tr" aria-hidden="true" />
      <i className="bolt bl" aria-hidden="true" />
      <i className="bolt br" aria-hidden="true" />
      <div className="rp-top">
        <div className="min-w-0">
          <h2 className="text-[21px] font-extrabold tracking-tight">Run</h2>
          <p>{last ? runLine(last.run, du) : `Counts at ${runRule(du)}`}</p>
          {last && <p>{dayText(new Date(last.date))}</p>}
        </div>
        <Treadmill look={look} build={build} on={false} still accent={accent} scale={1.67} className="rp-tread" />
      </div>
      <div className="grid grid-cols-[auto_1fr] gap-2.5">
        <button onClick={() => { triggerHaptic(8); onAdd(); }} className="press steel min-h-[52px] px-5 text-[16px] font-bold flex items-center justify-center gap-2">
          <Pencil className="w-[18px] h-[18px]" /> Type it in
        </button>
        <button onClick={() => { triggerHaptic(12); onStart(RUN); }} className="press min-h-[52px] text-[17px] font-extrabold flex items-center justify-center gap-2">
          <Play className="w-5 h-5 fill-current" /> Start
          <Haptic />
        </button>
      </div>
    </section>
  );
}
