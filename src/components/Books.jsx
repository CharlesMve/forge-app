// ============================================================================
// THE LIBRARY: lifts you haven't done yet, and every warm-up and stretch, are
// training manuals on mahogany shelves. The cloth is the color of the muscle, the
// title is on the spine, and the paper label says what you need for it, or how
// many times you've done it.
//   <Bookcase><Book ex onOpen /> ...</Bookcase>   four to a shelf
//   <Spine ex name onOpen />                       one of them standing up (the bookshelf in Progress)
// ============================================================================
import { Children } from 'react';
import { Play } from 'lucide-react';
import { musclesOf } from '../lib/exerciseData.js';
import { muscleLabel } from '../lib/muscleNames.js';
import { triggerHaptic } from '../lib/feedback.js';
import '../styles/books.css';

// no two sit quite the same, and each one always sits the same way
const hash = (s) => [...String(s)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

export function Book({ ex, label, stamp = false, video = false, onOpen }) {
  const h = hash(ex.id);
  const all = musclesOf(ex).map((x) => x.m);
  return (
    <button
      type="button"
      className="bk forge-tap"
      data-muscle={all[0]}
      style={{ '--l': `${h % 9}px`, '--r': `${(h >> 4) % 11}px`, '--t': `${(h >> 8) % 5}px`, '--at': `${(h >> 3) % 300}px` }}
      onClick={() => {
        triggerHaptic(8);
        onOpen(ex);
      }}
    >
      <span className="bk-name">
        <b>{ex.name}</b>
        <small>{all.map(muscleLabel).join(', ')}</small>
      </span>
      {video && (
        <i className="bk-play" role="img" aria-label="Has a video">
          <Play />
        </i>
      )}
      {label && <span className={`bk-label ${stamp ? 'stamp' : ''}`}>{label}</span>}
    </button>
  );
}

export const PER_BOARD = 4;
export function Bookcase({ children }) {
  const books = Children.toArray(children);
  const rows = [];
  for (let i = 0; i < books.length; i += PER_BOARD) rows.push(books.slice(i, i + PER_BOARD));
  return (
    <div className="bkc">
      <i className="bkc-top" aria-hidden="true" />
      {rows.map((row) => (
        <div key={row[0].key} className="bkc-row">
          <div className="bkc-in">{row}</div>
          <i className="bkc-board" aria-hidden="true" />
        </div>
      ))}
    </div>
  );
}

export function Spine({ ex, name, lean = false, onOpen }) {
  const h = hash(ex.id);
  return (
    <button
      type="button"
      className={`bks forge-tap ${lean ? 'lean' : ''}`}
      data-muscle={musclesOf(ex)[0]?.m}
      style={{ '--h': `${116 + (h % 17)}px`, '--g': 1 + ((h >> 5) % 5) * 0.09, '--at': `${(h >> 3) % 300}px` }}
      onClick={() => {
        triggerHaptic(8);
        onOpen(ex);
      }}
      aria-label={ex.name}
    >
      <b>{name}</b>
    </button>
  );
}
