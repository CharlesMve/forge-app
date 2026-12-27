// ============================================================================
// STRENGTH: how tall each lift has got, marked on a plank on the wall (or a plain
// graph if you like that better), and the collection of every lift you've ever
// done (tap any of them for its whole story), with the locked ones a tap away.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, ChevronRight, ChevronDown, TrendingUp, TrendingDown, Minus, Lock, Play, Ruler, ChartSpline } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { useSticky, FOREVER, HOUR } from '../hooks/useSticky.js';
import { TIERS, tierOf } from '../lib/dayIdentity.js';
import { isCompound, searchExercises } from '../lib/exerciseLibrary.js';
import { howTo } from '../lib/howTo.js';
import { measureOf } from '../lib/exerciseData.js';
import { muscleLabel, normalizeMuscle, muscleSort } from '../lib/muscleNames.js';
import { shortLift } from '../lib/coachLines.js';
import { LineChart } from './LineChart.jsx';
import { HeightMarks } from './HeightMarks.jsx';
import { OnWall } from '../app/Wall.jsx';
import { LiftSheet, Medal, chartPoints, yardstick } from './LiftSheet.jsx';
import { MuscleTags } from './MuscleTags.jsx';
import { PREP_NAME } from '../lib/prepLibrary.js';
import { PrepTag, kindName } from './PrepHow.jsx';
import { PrepPage } from './PrepPage.jsx';
import { Segmented } from './ui.jsx';
import { useHowTo } from './HowTo.jsx';
import { Sheet } from './Sheet.jsx';

const cap = (t) => t.replace(/^./, (c) => c.toUpperCase());
const change = (h) => (h.length < 2 ? 0 : h[h.length - 1].e1rm - h[Math.max(0, h.length - 6)].e1rm);

function Spark({ points }) {
  const vals = points.slice(-10).map((p) => p.e1rm);
  if (vals.length < 2) return <span className="block h-6" />;
  const min = Math.min(...vals);
  const span = Math.max(1, Math.max(...vals) - min);
  return (
    <svg viewBox="0 0 100 26" preserveAspectRatio="none" className="block w-full h-6 overflow-visible" aria-hidden="true">
      <polyline points={vals.map((v, i) => `${(i / (vals.length - 1)) * 100},${23 - ((v - min) / span) * 20}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function LiftTile({ s, meta, unit, onOpen, index }) {
  const y = yardstick(meta, unit);
  const tier = tierOf(s.sessions);
  const c = Math.round(change(s.history));
  return (
    <button
      onClick={() => {
        triggerHaptic(8);
        onOpen(s.id);
      }}
      className={`lift-tile p-3.5 text-left forge-tap flex flex-col ${index < 8 ? 'forge-pop-in' : ''}`}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <span className="flex items-start justify-between gap-1.5">
        <b className="text-[14px] font-bold leading-tight line-clamp-2 min-h-[35px]">{meta.name}</b>
        <Medal tier={tier} />
      </span>
      {meta.prep && <PrepTag className="self-start mt-1.5 mb-1" />}
      <span className="flex items-baseline gap-1 mt-1">
        <b className="text-[23px] font-black tabular-nums leading-none tracking-tight">{s.best ? y.fmt(s.best.e1rm) : '–'}</b>
        <span className="text-[12.5px] font-semibold text-zinc-400 whitespace-nowrap">
          {y.unit} {y.name === 'Est. max' && 'est. max'}
        </span>
      </span>
      <Spark points={s.history} />
      <span className={`text-[13px] font-bold flex items-center gap-1 mt-1.5 ${c > 0 ? 'text-emerald-400' : c < 0 ? 'text-rose-400' : 'text-zinc-500'}`}>
        {c > 0 ? <TrendingUp className="w-4 h-4" /> : c < 0 ? <TrendingDown className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
        {c > 0 ? `+${c}` : c < 0 ? `−${-c}` : 'Steady'}
        <span className="text-zinc-500 font-semibold ml-auto">{s.sessions}×</span>
      </span>
    </button>
  );
}

// one you haven't done: the video if there is one, its (empty) story if there isn't
function LockedRow({ ex, onOpen, index }) {
  const watch = useHowTo();
  const video = Boolean(howTo(ex.id));
  return (
    <button
      type="button"
      onClick={() => {
        if (video) return watch(ex);
        triggerHaptic(8);
        return onOpen(ex.id);
      }}
      className="lift-locked rounded-2xl bg-[#1C1C21]/70 forge-tap forge-list-in"
      style={{ animationDelay: `${(index % STEP) * 22}ms` }}
      aria-label={`${ex.name}, locked${video ? ', watch how to do it' : ''}`}
    >
      <Lock className="lk" />
      <span className="flex-1 min-w-0">
        <b>{ex.name}</b>
        <MuscleTags ex={ex} small className="mt-1" after={ex.prep ? <PrepTag /> : null} />
      </span>
      <span className="mus-gear flex-shrink-0">{ex.equipment}</span>
      {video && (
        <i>
          <Play />
        </i>
      )}
    </button>
  );
}

// a warm-up or a stretch: how many times you've done it, or what kind it is
function PrepRow({ ex, times, onOpen, index }) {
  return (
    <button
      type="button"
      onClick={() => {
        triggerHaptic(8);
        onOpen(ex.id);
      }}
      className="lift-locked rounded-2xl bg-[#1C1C21]/70 forge-tap forge-list-in"
      style={{ animationDelay: `${Math.min(index, 12) * 22}ms` }}
    >
      <span className="flex-1 min-w-0">
        <b>{ex.name}</b>
        <MuscleTags ex={ex} small className="mt-1" />
      </span>
      {times ? (
        <span className="flex items-center gap-2 flex-shrink-0">
          <span className="text-[14px] font-bold tabular-nums">{times}×</span>
          <Medal tier={tierOf(times)} />
        </span>
      ) : (
        <span className="mus-gear flex-shrink-0">{ex.equipment === 'Bodyweight' ? kindName(ex.prep.kind) : ex.equipment}</span>
      )}
    </button>
  );
}

const STEP = 10; // how many locked ones come in at a time
function CollectionSheet({ lifts: everything, preps, allExercises: everyExercise, getExerciseMeta, unit, onOpen, onClose }) {
  const [page, setPage] = useSticky('collection-page', 'lifts', { ttl: HOUR });
  const prep = page === 'prep';
  // the lifts are on one page, what goes before and after them on the other (a few are on both)
  const allExercises = useMemo(() => everyExercise.filter((e) => !e.prepOnly), [everyExercise]);
  const prepList = useMemo(() => everyExercise.filter((e) => e.prep), [everyExercise]);
  const lifts = useMemo(() => Object.fromEntries(Object.entries(everything).filter(([id]) => !getExerciseMeta(id).prepOnly)), [everything, getExerciseMeta]);
  const timesOf = (id) => (preps[id]?.sessions || 0) + (everything[id]?.sessions || 0);
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('All');
  const [unlocked, setUnlocked] = useState(false); // are the locked ones showing
  const [count, setCount] = useState(STEP);
  const total = allExercises.length;
  const got = Object.values(lifts);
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
  const owned = got.filter((s) => fits(getExerciseMeta(s.id))).sort((a, b) => b.sessions - a.sessions || new Date(b.last) - new Date(a.last));
  // locked: the ones with a video come first (after the very lift you typed), then the rest
  const locked = allExercises
    .filter((e) => !lifts[e.id] && fits(e))
    .map((e, n) => ({ e, n, hit: found?.get(e.id) }))
    .sort((a, b) => Number(b.hit?.exact || 0) - Number(a.hit?.exact || 0) || Number(Boolean(howTo(b.e.id))) - Number(Boolean(howTo(a.e.id))) || (a.hit?.i ?? 999) - (b.hit?.i ?? 999) || a.n - b.n);
  const showing = q || unlocked;
  // what the search finds on the other page
  const across = useMemo(() => {
    if (q.length < 2) return [];
    const list = prep ? allExercises.filter((e) => !e.prep) : everyExercise.filter((e) => e.prepOnly);
    return searchExercises(list, q, 6).filter((r) => r.score >= 60).map((r) => r.ex);
  }, [q, prep, allExercises, everyExercise]);
  const also = across.length > 0 && (
    <div className="space-y-1.5">
      <p className="pick-head">{prep ? 'Lifts' : PREP_NAME}</p>
      {across.map((e, i) => (prep ? lifts[e.id] ? <PrepRow key={e.id} ex={e} times={lifts[e.id].sessions} onOpen={onOpen} index={i} /> : <LockedRow key={e.id} ex={e} onOpen={onOpen} index={i} /> : <PrepRow key={e.id} ex={e} times={timesOf(e.id)} onOpen={onOpen} index={i} />))}
    </div>
  );
  // tapping "Show Locked Exercises" brings the list up to where you can see it
  const lockedRef = useRef(null);
  const reveal = useRef(false);
  useEffect(() => {
    if (!unlocked || !reveal.current) return;
    reveal.current = false;
    const el = lockedRef.current;
    const box = el?.parentElement;
    if (box) box.scrollTo({ top: box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top, behavior: 'smooth' });
  }, [unlocked]);
  const rows = showing ? locked.slice(0, count) : [];
  return (
    <Sheet onClose={onClose} label="Lift Collection" className="h-[92dvh] flex flex-col pt-6">
      {(close) => (
        <>
          <div className="px-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-extrabold text-[20px]">Lift Collection</h3>
                <p className="text-[14px] font-medium text-zinc-400">{prep ? `${prepList.filter((e) => timesOf(e.id)).length} of ${prepList.length} done` : `${got.length} of ${total} collected`}</p>
              </div>
              <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center text-zinc-400" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-5 text-center">
              {TIERS.map((t) => {
                const n = prep ? prepList.filter((e) => tierOf(timesOf(e.id))?.name === t.name).length : got.filter((s) => tierOf(s.sessions)?.name === t.name).length;
                return (
                  <span key={t.name} className={`flex flex-col items-center gap-1 ${n ? '' : 'opacity-35'}`}>
                    <span className={`forge-medal ${t.cls}`}>{t.medal}</span>
                    <span className="text-[12.5px] font-bold">{n}</span>
                    <span className="text-[12px] font-medium text-zinc-500 -mt-1">{t.min}×</span>
                  </span>
                );
              })}
            </div>
            <Segmented size="sm" value={page} onChange={setPage} options={[{ value: 'lifts', label: 'Lifts' }, { value: 'prep', label: PREP_NAME }]} />
            <div className="relative">
              <Search className="w-[18px] h-[18px] text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
              <input value={query} onChange={(e) => { setQuery(e.target.value); setCount(STEP); }} placeholder="Search" aria-label="Search lifts" className="w-full bg-[#1C1C21] rounded-2xl pl-11 pr-4 py-3 text-base outline-none" />
            </div>
          </div>
          {prep ? (
            <div className="flex-1 min-h-0 flex flex-col gap-2 px-5 pt-3 pb-4">
              <PrepPage list={prepList} q={query} row={({ key, ex, i }) => <PrepRow key={key} ex={ex} times={timesOf(ex.id)} onOpen={onOpen} index={i} />} more={also} />
            </div>
          ) : (
          <>
          <div className="flex gap-1.5 overflow-x-auto px-5 py-3 no-scrollbar flex-shrink-0" data-no-sheet-drag>
            {muscles.map((m) => (
              <button key={m} onClick={() => { triggerHaptic(6); setMuscle(m); setCount(STEP); }} className={`flex-shrink-0 min-h-[38px] px-3.5 rounded-full text-[13.5px] font-bold forge-tap ${muscle === m ? 'accent-bg' : 'bg-[#1C1C21] text-zinc-300'}`}>
                {muscleLabel(m)}
              </button>
            ))}
          </div>
          <div key={muscle} className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4 space-y-3">
            {owned.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {owned.map((s, i) => (
                  <LiftTile key={s.id} s={s} meta={getExerciseMeta(s.id)} unit={unit} onOpen={onOpen} index={i} />
                ))}
              </div>
            )}
            {!owned.length && (!q || (!locked.length && !across.length)) && <p className="text-[15px] text-zinc-400 text-center py-6">{q ? 'No lift by that name.' : 'None of these yet.'}</p>}
            {showing && locked.length > 0 && (
              <div className="space-y-1.5" ref={lockedRef}>
                <div className="flex items-center justify-between min-h-[40px]">
                  <p className="text-[14px] font-bold text-zinc-400">
                    Locked <span className="tabular-nums font-semibold">({rows.length} of {locked.length})</span>
                  </p>
                  {!q && (
                    <button type="button" onClick={() => { triggerHaptic(6); setUnlocked(false); setCount(STEP); }} className="min-h-[40px] px-3 -mr-3 text-[14px] font-bold accent-text forge-tap">
                      Hide
                    </button>
                  )}
                </div>
                {rows.map(({ e }, i) => (
                  <LockedRow key={e.id} ex={e} onOpen={onOpen} index={i} />
                ))}
              </div>
            )}
            {!showing && locked.length > 0 && (
              <button type="button" onClick={() => { triggerHaptic(8); setUnlocked(true); setCount(STEP); reveal.current = true; }} className="lift-more rounded-2xl bg-[#1C1C21] forge-tap">
                <Lock className="w-4 h-4" /> Show Locked Exercises
              </button>
            )}
            {showing && locked.length > rows.length && (
              <button type="button" onClick={() => { triggerHaptic(6); setCount((n) => n + STEP); }} className="lift-more rounded-2xl bg-[#1C1C21] forge-tap">
                Show more <ChevronDown className="w-4 h-4" />
              </button>
            )}
            {also}
          </div>
          </>
          )}
        </>
      )}
    </Sheet>
  );
}

export function Strength({ lifts: everything, preps = {}, allExercises, getExerciseMeta, unit, onLoadBar, look, build }) {
  // (stretches somebody put in with their lifts have no strength to show)
  const lifts = useMemo(() => Object.fromEntries(Object.entries(everything).filter(([id]) => !getExerciseMeta(id).prepOnly)), [everything, getExerciseMeta]);
  const all = useMemo(() => Object.values(lifts), [lifts]);
  // the big lifts you do most come first; a calf raise never leads
  const chips = useMemo(() => {
    const rank = (s) => {
      const m = getExerciseMeta(s.id);
      return (isCompound(m) ? 1000 : 0) + (measureOf(m) === 'reps' ? 400 : 0) + s.sessions * 10 + (Date.now() - new Date(s.last) < 45 * 86400000 ? 200 : 0);
    };
    return all.filter((s) => s.history.length >= 2).sort((a, b) => rank(b) - rank(a)).slice(0, 8);
  }, [all, getExerciseMeta]);
  const [picked, setPicked] = useSticky('strength-lift', null, { ttl: FOREVER });
  const [as, setAs] = useSticky('strength-as', 'marks', { ttl: FOREVER }); // 'marks' | 'graph'
  const [openId, setOpenId] = useState(null);
  const [collection, setCollection] = useState(false);
  const cur = lifts[picked]?.history?.length >= 2 ? lifts[picked] : chips[0];
  const shown = cur && !chips.some((s) => s.id === cur.id) ? [cur, ...chips.slice(0, 7)] : chips;
  const meta = cur && getExerciseMeta(cur.id);
  const y = cur && yardstick(meta, unit);
  const pts = useMemo(() => (cur ? chartPoints(cur, getExerciseMeta(cur.id)) : []), [cur, getExerciseMeta]);
  const c = cur ? Math.round(change(cur.history)) : 0;
  const tiles = useMemo(() => {
    const rest = [...chips.filter((s) => s.id !== cur?.id), ...[...all].sort((a, b) => b.sessions - a.sessions)];
    return [...new Map(rest.map((s) => [s.id, s])).values()].slice(0, 4);
  }, [all, chips, cur]);
  return (
    <section className="space-y-4 pt-3">
      {cur ? (
        <>
          <div className="flex items-start justify-between gap-3 px-1">
            <OnWall as="button" onClick={() => { triggerHaptic(8); setOpenId(cur.id); }} className="min-w-0 text-left">
              <h2 className="w-head">Strength</h2>
              <span className="flex items-center gap-0.5 w-note">
                <span className="truncate">{meta.name}</span> <ChevronRight className="w-4 h-4 flex-shrink-0" />
              </span>
            </OnWall>
            <div className="swap qb-seg flex-shrink-0" role="group" aria-label="Show it as">
              {[
                ['marks', Ruler, 'Height marks'],
                ['graph', ChartSpline, 'Graph'],
              ].map(([id, Icon, name]) => (
                <button
                  key={id}
                  onClick={() => {
                    triggerHaptic(6);
                    setAs(id);
                  }}
                  className={as === id ? 'on' : ''}
                  aria-pressed={as === id}
                  aria-label={name}
                >
                  <Icon className="w-5 h-5" />
                </button>
              ))}
            </div>
          </div>
          {as === 'graph' ? (
            <div className="px-1.5">
              <div className="paper graph">
                <i className="tape t1" aria-hidden="true" />
                <i className="tape t2" aria-hidden="true" />
                <div className="relative flex items-baseline justify-between pl-3 pr-2 pb-1">
                  <b className="text-[27px] leading-8 font-black tabular-nums tracking-tight">
                    {y.fmt(cur.best.e1rm)}{' '}
                    <span className="text-[14px] font-bold">
                      {y.unit} {y.name === 'Est. max' && 'est. max'}
                    </span>
                  </b>
                  <span className="cal-note">{c > 0 ? `+${c} lately` : y.name === 'Est. max' ? '' : y.name}</span>
                </div>
                <LineChart key={cur.id} points={pts} height={214} format={y.fmt} unit={y.unit} label={`${meta.name}, ${y.name}`} />
              </div>
            </div>
          ) : (
            <HeightMarks key={cur.id} points={pts} format={y.fmt} unit={y.unit} look={look} build={build} label={meta.name} name={y.name === 'Est. max' ? 'est. max' : ''} />
          )}
          <div className="flex gap-2 overflow-x-auto -mx-4 px-4 py-1 no-scrollbar">
            {shown.map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  triggerHaptic(6);
                  setPicked(s.id);
                }}
                aria-pressed={s.id === cur.id}
                className={`chip forge-tap ${s.id === cur.id ? 'on' : ''}`}
              >
                {cap(shortLift(getExerciseMeta(s.id).name))}
              </button>
            ))}
          </div>
        </>
      ) : (
        <OnWall as="h2" className="w-head px-1">
          Strength
        </OnWall>
      )}
      {tiles.length > 0 && <div className="grid grid-cols-2 gap-2.5">
        {tiles.map((s, i) => (
          <LiftTile key={s.id} s={s} meta={getExerciseMeta(s.id)} unit={unit} onOpen={setOpenId} index={i} />
        ))}
      </div>}
      <button onClick={() => { triggerHaptic(8); setCollection(true); }} className="press steel w-full min-h-[50px] text-[15.5px] font-bold flex items-center justify-center gap-1">
        Open Lift Collection <ChevronRight className="w-4 h-4" />
      </button>
      {collection && <CollectionSheet lifts={everything} preps={preps} allExercises={allExercises} getExerciseMeta={getExerciseMeta} unit={unit} onOpen={setOpenId} onClose={() => setCollection(false)} />}
      {openId && (
        <LiftSheet
          lift={everything[openId]}
          prep={preps[openId]}
          meta={getExerciseMeta(openId)}
          unit={unit}
          onClose={() => setOpenId(null)}
          onLoadBar={(w) => {
            setOpenId(null);
            setCollection(false);
            onLoadBar(w);
          }}
        />
      )}
    </section>
  );
}
