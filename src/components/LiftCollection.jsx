// ============================================================================
// LIFT COLLECTION: a wall of trophies, one for every lift you've done. The best
// metal is at the top, and under it the next one down. Progress has a bookshelf with
// a bit of it (CollectionShelf): the three you do most, and a row of what you haven't
// tried. The brass plate along the bottom opens the whole wall (CollectionWall).
// The ones you haven't done, and the warm-ups and stretches, are in the bookcase.
// ============================================================================
import { useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { useSticky, HOUR } from '../hooks/useSticky.js';
import { TIERS, tierOf } from '../lib/dayIdentity.js';
import { searchExercises } from '../lib/exerciseLibrary.js';
import { howTo } from '../lib/howTo.js';
import { muscleLabel, normalizeMuscle, muscleSort } from '../lib/muscleNames.js';
import { doseText } from '../lib/prep.js';
import { PREP_NAME } from '../lib/prepLibrary.js';
import { plateName } from '../lib/trophies.js';
import { Bend } from '../lib/glass/bend.jsx';
import { Lamp, OnWall } from '../app/Wall.jsx';
import { yardstick } from './LiftSheet.jsx';
import { Book, Bookcase, PER_BOARD, Spine } from './Books.jsx';
import { PrepPage } from './PrepPage.jsx';
import { PER_SHELF, Shelf } from './Trophies.jsx';
import { Segmented } from './ui.jsx';
import { useHowTo } from './HowTo.jsx';
import { Sheet } from './Sheet.jsx';

// (what fits on a book's label)
const SHORT = { 'Smith Machine': 'Smith', 'Weighted BW': 'Weighted', Bodyweight: 'No gear' };
const byMost = (a, b) => b.sessions - a.sessions || new Date(b.last) - new Date(a.last);
const trophy = (s, ex, unit) => {
  const y = yardstick(ex, unit);
  return { id: ex.id, ex, tier: tierOf(s.sessions).name, big: s.best ? y.fmt(s.best.e1rm) : '', unit: y.unit, name: plateName(ex) };
};

// ---------- the bookshelf in Progress ----------
const LIGHT = { Bronze: '#E08B45', Silver: '#C9D6EA', Gold: '#FFC54A', Platinum: '#7FE3EE', Diamond: '#8E9BFF' };
// The books on it: lifts you haven't done that have a video, a different muscle each time (so the colors change), with
// names that fit on a spine
function unread(allExercises, done, n) {
  const by = new Map();
  allExercises.forEach((e) => {
    if (e.prepOnly || done.has(e.id) || !howTo(e.id) || plateName(e).length > 13) return;
    const m = normalizeMuscle(e.muscle);
    if (!by.has(m)) by.set(m, []);
    by.get(m).push(e);
  });
  const rows = [...by.values()];
  const out = [];
  for (let i = 0; out.length < n && rows.some((r) => r.length > i); i++) rows.forEach((r) => r[i] && out.length < n && out.push(r[i]));
  return out;
}
export function CollectionShelf({ lifts, total, allExercises, getExerciseMeta, unit, onOpen, onAll }) {
  const watch = useHowTo();
  const box = useRef(null);
  const items = useMemo(() => [...lifts].sort(byMost).slice(0, PER_SHELF).map((s) => trophy(s, getExerciseMeta(s.id), unit)), [lifts, getExerciseMeta, unit]);
  const books = useMemo(() => unread(allExercises, new Set(lifts.map((s) => s.id)), window.innerWidth < 350 ? 7 : window.innerWidth < 420 ? 9 : 10), [allExercises, lifts]);
  const tier = items[0]?.tier;
  return (
    <div className="tro-home">
      <div className="flex items-end justify-between gap-3 px-1">
        <OnWall as="h3" className="w-head">
          Lift Collection
        </OnWall>
        <OnWall className="w-note whitespace-nowrap">
          <b>{lifts.length}</b> of {total}
        </OnWall>
      </div>
      <div ref={box} className={`lib m-${tier}`}>
        <span className="absolute left-0 right-0 top-16" aria-hidden="true">
          <Lamp color={LIGHT[tier]} w={520} h={400} power={0.5} />
        </span>
        <i className="bkc-top" aria-hidden="true" />
        <div className="lib-in">
          <i className="lib-tube" aria-hidden="true" />
          <Shelf items={items} tier={tier} bare onOpen={(t) => onOpen(t.id)} />
        </div>
        <i className="lib-board" aria-hidden="true" />
        {books.length > 2 && (
          <div className="lib-in lib-books">
            {books.map((e, i) => (
              <Spine key={e.id} ex={e} name={plateName(e)} lean={i === books.length - 1} onOpen={watch} />
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            onAll(box.current?.getBoundingClientRect());
          }}
          className="lib-open"
        >
          <span>
            Open Lift Collection <ChevronRight aria-hidden="true" />
          </span>
        </button>
      </div>
    </div>
  );
}

// ---------- the whole wall ----------
function Head({ t, n }) {
  return (
    <div className="tro-tier">
      <OnWall as="h4" className="tro-name">
        {t.name}
      </OnWall>
      <OnWall className="w-note">
        {`${n} lift${n === 1 ? '' : 's'}`}
        {t.min > 1 && `, ${t.min}+ sessions`}
      </OnWall>
    </div>
  );
}

const STEP = PER_BOARD * 3; // how many locked ones come in at a time
// `from`: where the bookshelf was on the screen: the wall opens up around it
export function CollectionWall({ from = null, lifts: everything, preps, allExercises: everyExercise, getExerciseMeta, unit, onOpen, onClose }) {
  const watch = useHowTo();
  const [page, setPage] = useSticky('collection-page', 'lifts', { ttl: HOUR });
  const prep = page === 'prep';
  // the lifts are on one page, what goes before and after them on the other (a few are on both)
  const allExercises = useMemo(() => everyExercise.filter((e) => !e.prepOnly), [everyExercise]);
  const prepList = useMemo(() => everyExercise.filter((e) => e.prep), [everyExercise]);
  const lifts = useMemo(() => Object.fromEntries(Object.entries(everything).filter(([id]) => !getExerciseMeta(id).prepOnly)), [everything, getExerciseMeta]);
  const timesOf = (id) => (preps[id]?.sessions || 0) + (everything[id]?.sessions || 0);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('All');
  const [count, setCount] = useState(STEP);
  const got = useMemo(() => Object.values(lifts).sort(byMost), [lifts]);
  const muscles = useMemo(
    () => ['All', ...[...new Set([...allExercises, ...Object.keys(lifts).map(getExerciseMeta)].map((e) => normalizeMuscle(e.muscle)))].sort(muscleSort)],
    [allExercises, lifts, getExerciseMeta]
  );
  const q = query.trim();
  // what the search finds, best first (nicknames count too: "rdl", "db incline")
  const found = useMemo(() => {
    if (!q) return null;
    const all = searchExercises(allExercises, q, allExercises.length);
    const good = all.some((r) => r.score >= 60) ? all.filter((r) => r.score >= 60) : all;
    return new Map(good.map((r, i) => [r.ex.id, { i, exact: r.score >= 100 }]));
  }, [allExercises, q]);
  const fits = (e) => (muscle === 'All' || normalizeMuscle(e.muscle) === muscle) && (!found || found.has(e.id) || e.name.toLowerCase().includes(q.toLowerCase()));
  const owned = got.filter((s) => fits(getExerciseMeta(s.id)));
  // a shelf (or a few) for each metal, best on top
  const shelves = [...TIERS]
    .reverse()
    .map((t) => ({ t, items: owned.filter((s) => tierOf(s.sessions).name === t.name).map((s) => trophy(s, getExerciseMeta(s.id), unit)) }))
    .filter((s) => s.items.length);
  // locked: the ones with a video come first (after the very lift you typed), then the rest
  const locked = allExercises
    .filter((e) => !lifts[e.id] && fits(e))
    .map((e, n) => ({ e, n, hit: found?.get(e.id) }))
    .sort((a, b) => Number(b.hit?.exact || 0) - Number(a.hit?.exact || 0) || Number(Boolean(howTo(b.e.id))) - Number(Boolean(howTo(a.e.id))) || (a.hit?.i ?? 999) - (b.hit?.i ?? 999) || a.n - b.n);
  // what the search finds on the other page
  const across = useMemo(() => {
    if (q.length < 2) return [];
    const list = prep ? allExercises.filter((e) => !e.prep) : everyExercise.filter((e) => e.prepOnly);
    return searchExercises(list, q, 6).filter((r) => r.score >= 60).map((r) => r.ex);
  }, [q, prep, allExercises, everyExercise]);
  const manual = (e) => <Book key={e.id} ex={e} label={SHORT[e.equipment] || e.equipment} video={Boolean(howTo(e.id))} onOpen={() => (howTo(e.id) ? watch(e) : onOpen(e.id))} />;
  const stretch = (e) => {
    const n = timesOf(e.id);
    // (how often you've done it, or what you need for it, or how much of it to do)
    const { sets, secs, reps } = e.prep;
    const label = n ? `${n}×` : ['Bodyweight', 'Cardio'].includes(e.equipment) ? doseText({ sets, ...(secs ? { secs } : { reps }) }) : e.equipment;
    return <Book key={e.id} ex={e} label={label} stamp={n > 0} onOpen={() => onOpen(e.id)} />;
  };
  const also = across.length > 0 && (
    <div className="mt-6">
      <OnWall as="h4" className="tro-name">{prep ? 'Lifts' : PREP_NAME}</OnWall>
      <Bookcase>{across.map((e) => (prep ? (lifts[e.id] ? <Book key={e.id} ex={e} label={`${lifts[e.id].sessions}×`} stamp onOpen={() => onOpen(e.id)} /> : manual(e)) : stretch(e)))}</Bookcase>
    </div>
  );
  return (
    <Sheet onClose={onClose} label="Lift Collection" wall className={from ? 'wall-opens' : ''} style={from ? { '--c-top': `${Math.max(0, from.top)}px`, '--c-bot': `${Math.max(0, window.innerHeight - from.bottom)}px` } : undefined}>
      {(close) => (
        <>
          <button type="button" onClick={close} className="wall-x forge-head-btn glass cap forge-tap" aria-label="Close">
            <Bend />
            <span className="g-words" data-ink="">
              <X className="w-5 h-5" />
            </span>
          </button>
          <div className="wall-page">
            <div className="wall-in">
              <OnWall as="h3" className="tro-title">
                Lift Collection
              </OnWall>
              <OnWall className="w-note block">
                <b>{prep ? prepList.filter((e) => timesOf(e.id)).length : got.length}</b> of {prep ? prepList.length : allExercises.length} {prep ? 'done' : 'collected'}
              </OnWall>
              <Segmented size="sm" className="mt-4" value={page} onChange={setPage} options={[{ value: 'lifts', label: 'Lifts' }, { value: 'prep', label: PREP_NAME }]} />
              <div className="relative mt-2.5">
                <Search className="w-[18px] h-[18px] absolute left-4 top-1/2 -translate-y-1/2" style={{ color: 'var(--ink-3)' }} />
                <input value={query} onChange={(e) => { setQuery(e.target.value); setCount(STEP); }} placeholder="Search" aria-label="Search lifts" className="field w-full pl-11 pr-4 py-3 text-base outline-none" />
              </div>
              {prep ? (
                <div className="tro-prep">
                  <PrepPage list={prepList} q={query} cased row={({ ex }) => stretch(ex)} more={also} />
                </div>
              ) : (
                <>
                  <div className="flex gap-2 overflow-x-auto -mx-4 px-4 pt-3 pb-1 no-scrollbar" data-no-sheet-drag>
                    {muscles.map((m) => (
                      <button key={m} onClick={() => { triggerHaptic(6); setMuscle(m); setCount(STEP); }} aria-pressed={muscle === m} className={`chip forge-tap ${muscle === m ? 'on' : ''}`}>
                        {muscleLabel(m)}
                      </button>
                    ))}
                  </div>
                  {shelves.map(({ t, items }) => (
                    <section key={`${t.name}${muscle}`}>
                      <Head t={t} n={items.length} />
                      <Shelf items={items} tier={t.name} onOpen={(x) => onOpen(x.id)} />
                    </section>
                  ))}
                  {!owned.length && (!q || (!locked.length && !across.length)) && <OnWall as="p" className="w-note text-center py-10">{q ? 'No lift by that name.' : 'None of these yet.'}</OnWall>}
                  {locked.length > 0 && (
                    <section>
                      <Head t={{ name: 'Locked' }} n={locked.length} />
                      <Bookcase>{locked.slice(0, count).map(({ e }) => manual(e))}</Bookcase>
                    </section>
                  )}
                  {locked.length > count && (
                    <button type="button" onClick={() => { triggerHaptic(6); setCount((n) => n + STEP); }} className="press steel tro-more">
                      Show more <ChevronDown className="w-4 h-4" />
                    </button>
                  )}
                  {also}
                </>
              )}
            </div>
          </div>
        </>
      )}
    </Sheet>
  );
}
