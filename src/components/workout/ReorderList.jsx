// ============================================================================
// DRAG TO REORDER: hold a grip, the row lifts, and the others make room.
// Used mid-workout, in the editor for past workouts, and for your days.
//   items: [{ key, node }]   onMove(from, to)
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';

export function ReorderList({ items, onMove, rowHeight = 56, gap = 8 }) {
  const H = rowHeight + gap;
  const root = useRef(null);
  const [held, setHeld] = useState(null); // { i, to }
  const g = useRef(null);
  const heldEl = useRef(null);
  const moveRef = useRef(onMove);
  moveRef.current = onMove;

  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    const start = (y, target) => {
      const grip = target.closest?.('[data-grip]');
      if (!grip) return false;
      const i = Number(grip.dataset.grip);
      g.current = { i, y0: y, to: i };
      heldEl.current = el.children[i];
      triggerHaptic(10);
      setHeld({ i, to: i });
      return true;
    };
    const move = (y, e) => {
      const s = g.current;
      if (!s) return;
      if (e?.cancelable) e.preventDefault();
      const dy = y - s.y0;
      if (heldEl.current) heldEl.current.style.transform = `translate3d(0,${s.i * H + dy}px,0) scale(1.025)`;
      const to = Math.max(0, Math.min(items.length - 1, Math.round((s.i * H + dy) / H)));
      if (to !== s.to) {
        s.to = to;
        triggerHaptic(5);
        setHeld({ i: s.i, to });
      }
    };
    const end = () => {
      const s = g.current;
      g.current = null;
      if (!s) return;
      if (heldEl.current) heldEl.current.style.transform = '';
      heldEl.current = null;
      setHeld(null);
      if (s.to !== s.i) moveRef.current(s.i, s.to);
    };
    const ts = (e) => start(e.touches[0].clientY, e.target);
    const tm = (e) => move(e.touches[0].clientY, e);
    const md = (e) => {
      if (!start(e.clientY, e.target)) return;
      const mm = (ev) => move(ev.clientY, ev);
      const mu = () => {
        end();
        window.removeEventListener('mousemove', mm);
        window.removeEventListener('mouseup', mu);
      };
      window.addEventListener('mousemove', mm);
      window.addEventListener('mouseup', mu);
    };
    el.addEventListener('touchstart', ts, { passive: true });
    el.addEventListener('touchmove', tm, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    el.addEventListener('mousedown', md);
    return () => {
      el.removeEventListener('touchstart', ts);
      el.removeEventListener('touchmove', tm);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
      el.removeEventListener('mousedown', md);
    };
  }, [items.length, H]);

  const slot = (i) => {
    if (!held || i === held.i) return i;
    if (held.i < i && i <= held.to) return i - 1;
    if (held.to <= i && i < held.i) return i + 1;
    return i;
  };
  return (
    <div ref={root} className="ws-order" style={{ height: items.length * H - gap }} data-no-sheet-drag data-no-swipe>
      {items.map((it, i) => (
        <div key={it.key} className={`ws-order-row ${held?.i === i ? 'held' : ''}`} style={{ height: rowHeight, transform: held?.i === i ? undefined : `translate3d(0,${slot(i) * H}px,0)` }}>
          <div className="flex-1 min-w-0 flex items-center gap-3">{it.node}</div>
          <span className="ws-grip" data-grip={i} role="button" tabIndex={0} aria-label="Hold to move. Arrow keys work too" onKeyDown={(e) => {
            if (e.key === 'ArrowUp' && i > 0) onMove(i, i - 1);
            if (e.key === 'ArrowDown' && i < items.length - 1) onMove(i, i + 1);
          }}>
            <GripVertical className="w-5 h-5" />
          </span>
        </div>
      ))}
    </div>
  );
}
export const moved = (list, from, to) => {
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
};
