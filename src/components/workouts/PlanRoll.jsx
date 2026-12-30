// ============================================================================
// THE PULL-DOWN above the wheel: which plan you're on, on a steel case bolted to
// the wall. Tap it and a chart of your plans rolls down out of it (everything
// under it moves down the wall with it); pick one and it winds back up while the
// wheel repaints itself for the new plan.
// ============================================================================
import { useMemo, useState } from 'react';
import { ChevronDown, Inbox, Plus } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { dayIdentity, splitColors } from '../../lib/dayIdentity.js';
import { MAX_PLANS } from '../../lib/plans.js';
import { DayIcon } from '../DayIcon.jsx';
import '../../styles/panel.css';
import '../../styles/plans.css';

// a tile for each day
export function PlanPics({ days, metaOf, most = 10, size = 18 }) {
  const list = useMemo(() => {
    const colors = splitColors(days);
    return days.slice(0, most).map((d) => dayIdentity(d, metaOf, colors[d.id]));
  }, [days, metaOf, most]);
  if (!list.length) return null;
  return (
    <span className="prl-pics" aria-hidden="true">
      {list.map((d, i) => (
        <i key={i} style={{ '--day': d.color }}>
          <DayIcon emoji={d.emoji} size={size} />
        </i>
      ))}
    </span>
  );
}
export function PlanRoll({ plans, metaOf, waiting = 0, onPick, onNew, onAll, onShared }) {
  const [open, setOpen] = useState(false);
  const [moved, setMoved] = useState(0);
  const now = plans.find((p) => p.on);
  const set = (v) => {
    triggerHaptic(v ? [8, 30, 6] : [6, 30, 10]);
    setOpen(v);
    setMoved((n) => n + 1);
  };
  // (it winds itself up while you're away)
  const leave = (fn) => () => {
    set(false);
    fn();
  };
  return (
    <section className={`prl ${moved ? 'moved' : ''}`} data-open={open || undefined} data-still>
      <button type="button" className="prl-case" aria-expanded={open} onClick={() => set(!open)}>
        <span className="prl-end l" aria-hidden="true">
          <i className="bolt" style={{ '--r': '20deg' }} />
          <i className="bolt" style={{ '--r': '110deg' }} />
        </span>
        <span className="prl-end r" aria-hidden="true">
          <i className="bolt" style={{ '--r': '70deg' }} />
          <i className="bolt" style={{ '--r': '35deg' }} />
        </span>
        <span className="prl-name">
          <small>Plan</small>
          <b key={now?.id} className="vexel-fade">
            {now?.title || 'None yet'}
          </b>
        </span>
        <span className="prl-turn" aria-hidden="true">
          <ChevronDown strokeWidth={2.6} />
        </span>
        {waiting > 0 && !open && (
          <span className="prl-dot" aria-label={`${waiting} sent to you`}>
            {waiting}
          </span>
        )}
      </button>
      <div className="prl-out">
        <div className="prl-clip">
          <div className="prl-canvas" {...(open ? {} : { inert: '' })}>
            {plans.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={p.on}
                className={`prl-row ${p.on ? 'on' : ''}`}
                onClick={() => {
                  set(false);
                  if (!p.on) onPick(p.id);
                }}
              >
                <i className="pilot" aria-hidden="true" />
                <span className="flex-1 min-w-0">
                  <b>{p.title}</b>
                  {p.days.length ? <PlanPics days={p.days} metaOf={metaOf} /> : <small>No days yet</small>}
                </span>
              </button>
            ))}
            {waiting > 0 && (
              <button type="button" className="prl-row" onClick={leave(onShared)}>
                <Inbox className="w-[22px] h-[22px] ml-0.5 accent-text" />
                <span className="flex-1 min-w-0">
                  <b>Shared to you</b>
                  <small>{waiting === 1 ? '1 waiting' : `${waiting} waiting`}</small>
                </span>
              </button>
            )}
            <div className="prl-foot">
              <button type="button" className="press" disabled={plans.length >= MAX_PLANS} onClick={leave(onNew)}>
                <Plus strokeWidth={2.8} /> New plan
              </button>
              <button type="button" className="press steel" onClick={leave(onAll)}>
                All plans
              </button>
            </div>
          </div>
          <div className="prl-hem" aria-hidden="true">
            <i className="prl-ring" key={moved} />
          </div>
        </div>
      </div>
    </section>
  );
}
