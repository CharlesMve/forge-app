// ============================================================================
// THE PREP & RECOVERY PAGE of the Lift Collection: by kind, by part of the body,
// or by what's bothering you. The picker uses it to add from, and the collection
// to look through (`cased`: on shelves). Each brings its own `row`.
// ============================================================================
import { useMemo, useState } from 'react';
import { Bandage, Sparkles } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { searchExercises } from '../lib/exerciseLibrary.js';
import { PREP_AREAS, PREP_KINDS, PREP_SORE } from '../lib/prepLibrary.js';
import { Board, Bookcase, Drawer, PER_BOARD, Rail } from './Books.jsx';
import { KindIcon } from './PrepHow.jsx';

// which kinds come first, before the lifts and after them
const ORDER = { warmup: ['cardio', 'move', 'on', 'stretch', 'roll'], cooldown: ['stretch', 'roll', 'move', 'cardio', 'on'] };
const FEW = 5;

// The Prep & recovery page: by kind, by part of the body, or by what's bothering you
export function PrepPage({ list, q, at, forDay = [], forName = '', row, more = null, cased = false }) {
  const [kind, setKind] = useState(null);
  const [spot, setSpot] = useState(null); // 'hips' or 'sore:knees'
  const order = ORDER[at] || ORDER.warmup;
  const fits = (e) => (!kind || e.prep.kind === kind) && (!spot || (spot.startsWith('sore:') ? e.prep.sore.includes(spot.slice(5)) : e.prep.areas.includes(spot)));
  const pool = useMemo(() => {
    const rank = (e) => (at && !e.prep.when.includes(at) ? 2 : 0) + (e.prepOnly ? 0 : 1);
    return list.filter(fits).sort((a, b) => rank(a) - rank(b));
  }, [list, kind, spot, at]); // eslint-disable-line react-hooks/exhaustive-deps
  const found = q.trim() ? searchExercises(pool, q, 60) : null;
  const day = !kind && !spot && !found ? forDay.map((id) => list.find((e) => e.id === id)).filter(Boolean) : [];
  const chip = (on, onClick, key, body, cls = '') => cased ? (
    <Drawer key={key} small on={on} onClick={(e) => { triggerHaptic(5); e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); onClick(); }}>
      {body}
    </Drawer>
  ) : (
    <button
      key={key}
      type="button"
      aria-pressed={on}
      className={`vexel-tap ${on ? 'on' : ''} ${cls}`}
      onClick={() => {
        triggerHaptic(5);
        onClick();
      }}
    >
      {body}
    </button>
  );
  const shelve = (rows) => (cased && rows.length ? <Bookcase>{rows}</Bookcase> : rows);
  let i = 0;
  const some = cased ? PER_BOARD : FEW;
  const kinds = (
    <>
      {chip(!kind, () => setKind(null), 'all', 'All')}
      {order.map((k) => chip(kind === k, () => setKind(kind === k ? null : k), k, <><KindIcon kind={k} /> {PREP_KINDS.find((x) => x.id === k).name}</>))}
    </>
  );
  const spots = (
    <>
      {PREP_AREAS.map((a) => chip(spot === a.id, () => setSpot(spot === a.id ? null : a.id), a.id, a.name))}
      <i aria-hidden="true" />
      {PREP_SORE.map((a) => chip(spot === `sore:${a.id}`, () => setSpot(spot === `sore:${a.id}` ? null : `sore:${a.id}`), `s-${a.id}`, <><Bandage /> {a.name}</>, 'sore'))}
    </>
  );
  return (
    <>
      {cased ? (
        <>
          <div className="lbc-cab more">
            <div className="lbc-tabs no-scrollbar">{kinds}</div>
            <div className="lbc-tabs no-scrollbar">{spots}</div>
          </div>
          <Board className="lbc-sill" />
        </>
      ) : (
        <>
          <div className="pick-chips" data-no-sheet-drag>{kinds}</div>
          <div className="pick-chips" data-no-sheet-drag>{spots}</div>
        </>
      )}
      <div key={`${kind}|${spot}`} className={cased ? '' : 'flex-1 overflow-y-auto space-y-1.5 -mx-1 px-1 pb-1 overscroll-contain'}>
        {day.length > 0 && (
          <>
            <p className="pick-head !pt-1">
              <Sparkles /> {forName ? `Goes with ${forName}` : 'Goes with your lifts'}
            </p>
            {day.map((ex) => row({ key: `d-${ex.id}`, ex, i: i++ }))}
          </>
        )}
        {found
          ? shelve(found.map((r) => row({ key: r.ex.id, ex: r.ex, via: r.via, i: i++ })))
          : order.map((k) => {
              const all = pool.filter((e) => e.prep.kind === k);
              if (!all.length) return null;
              const few = !kind && !spot ? all.slice(0, some) : all;
              return (
                <div key={k} className={cased ? '' : 'space-y-1.5'}>
                  {!kind && cased && (
                    <Rail name={PREP_KINDS.find((x) => x.id === k).name}>
                      {all.length > few.length && (
                        <button type="button" className="brass" onClick={() => { triggerHaptic(6); setKind(k); }}>
                          All {all.length}
                        </button>
                      )}
                    </Rail>
                  )}
                  {!kind && !cased && (
                    <p className="pick-head">
                      <KindIcon kind={k} /> {PREP_KINDS.find((x) => x.id === k).name}
                      {all.length > few.length && (
                        <button type="button" onClick={() => { triggerHaptic(6); setKind(k); }}>
                          All {all.length}
                        </button>
                      )}
                    </p>
                  )}
                  {shelve(few.map((ex) => row({ key: ex.id, ex, i: i++ })))}
                </div>
              );
            })}
        {!(found ? found.length : pool.length) && <p className={cased ? 'lbc-note' : 'text-[14px] text-zinc-400 text-center py-4'}>{q ? 'Nothing like that here.' : 'Nothing that’s both of those. Try taking one off.'}</p>}
        {spot?.startsWith('sore:') && <p className={cased ? 'lbc-note' : 'pick-care'}>Go easy, and stop if it hurts. See a doctor about pain that sticks around.</p>}
        {more}
      </div>
    </>
  );
}
