// The workout you put away, floating over the tab bar: its clock, or the rest that's left
import { ChevronUp, Timer } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { formatDuration } from '../lib/utils.js';
import { isRun } from '../lib/rules.js';
import { runElapsed } from '../lib/runs.js';
import { useCountdown, useElapsed } from './clock.js';
import { Haptic } from '../components/Haptic.jsx';
import { Bend } from '../lib/glass/bend.jsx';

export function Dock({ aw, live, rest, onOpen }) {
  const all = useElapsed(aw.startedAt);
  const sec = isRun(aw) ? runElapsed(aw) : all;
  const left = useCountdown(rest.endsAt);
  return (
    <div className="dock">
      <button
        onClick={() => {
          triggerHaptic(10);
          onOpen();
        }}
        className="glass cap vexel-rise w-full min-h-[60px] pl-5 pr-4 py-2.5 flex items-center justify-between gap-3 text-left vexel-tap relative overflow-hidden"
        aria-label={`Back to ${aw.name}`}
      >
        <Bend />
        {left > 0 && <span className="dock-rest" style={{ transform: `scaleX(${Math.min(1, left / Math.max(1, rest.total))})` }} aria-hidden="true" />}
        <span className="relative flex items-center gap-3 min-w-0" data-ink="">
          {left > 0 ? <Timer className="w-6 h-6 g-accent flex-shrink-0" /> : <span className="vexel-live-dot accent-bg" />}
          <span className="min-w-0">
            <b className="block text-[16px] font-bold leading-tight truncate">{aw.name}</b>
            <span className="dock-sub block text-[14px] font-semibold tabular-nums">
              {left > 0 ? `Rest ${formatDuration(left)}` : formatDuration(sec)}
              {live.total > 0 && `, ${live.done}/${live.total} sets`}
              {aw.run?.at && ', paused'}
            </span>
          </span>
        </span>
        <span className="relative flex-shrink-0" data-ink="">
          <ChevronUp className="w-6 h-6 g-accent" />
        </span>
        <Haptic />
      </button>
    </div>
  );
}
