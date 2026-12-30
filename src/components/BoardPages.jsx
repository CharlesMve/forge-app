// ============================================================================
// THE BOARD, FIVE AT A TIME: a chalkboard has room for five people. Any more and
// you swipe it across (or tap the places written at the bottom of it).
//   children: a row each
// ============================================================================
import { Children, useRef, useState } from 'react';
import { triggerHaptic } from '../lib/feedback.js';
import { still } from '../lib/slide.js';

export const PER_BOARD_PAGE = 5;

export function BoardPages({ children, mine = -1 }) {
  const rows = Children.toArray(children);
  const track = useRef(null);
  const [at, setAt] = useState(0);
  if (rows.length <= PER_BOARD_PAGE) return rows;
  const pages = Array.from({ length: Math.ceil(rows.length / PER_BOARD_PAGE) }, (_, i) => rows.slice(i * PER_BOARD_PAGE, (i + 1) * PER_BOARD_PAGE));
  const on = Math.min(at, pages.length - 1);
  const go = (i) => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: still() ? 'auto' : 'smooth' });
  return (
    <>
      <div
        ref={track}
        className="bpg no-scrollbar"
        data-no-swipe
        onScroll={(e) => {
          const i = Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth));
          if (i === at) return;
          triggerHaptic(5);
          setAt(i);
        }}
      >
        {pages.map((p, i) => (
          <div key={i} className="bpg-page" aria-hidden={i !== on}>
            {p}
          </div>
        ))}
      </div>
      <div className="bpg-tabs" role="group" aria-label="Places">
        {pages.map((p, i) => {
          const from = i * PER_BOARD_PAGE + 1;
          const to = from + p.length - 1;
          const me = mine >= from - 1 && mine < to;
          return (
            <button key={i} type="button" onClick={() => go(i)} aria-pressed={i === on} aria-label={`Places ${from} to ${to}${me ? ', you’re in here' : ''}`} className={`${i === on ? 'on' : ''} ${me ? 'me' : ''}`}>
              <span>{from === to ? from : `${from}–${to}`}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
