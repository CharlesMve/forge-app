// ============================================================================
// STRENGTH: how tall each lift has got, marked on a plank on the wall (or a plain
// graph if you like that better), and under it a shelf of the Lift Collection
// (tap a trophy for the lift's whole story).
// ============================================================================
import { useCallback, useMemo, useRef, useState } from 'react';
import { ChevronRight, Ruler, ChartSpline } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { useSticky, FOREVER } from '../hooks/useSticky.js';
import { isCompound } from '../lib/exerciseLibrary.js';
import { measureOf } from '../lib/exerciseData.js';
import { shortLift } from '../lib/coachLines.js';
import { LineChart } from './LineChart.jsx';
import { HeightMarks } from './HeightMarks.jsx';
import { OnWall } from '../app/Wall.jsx';
import { LiftSheet, shortDate } from './LiftSheet.jsx';
import { LiftViewSwitch } from './LiftView.jsx';
import { useLiftView, viewsOf } from '../lib/liftViews.js';
import { CollectionCase, CollectionShelf } from './LiftCollection.jsx';

const cap = (t) => t.replace(/^./, (c) => c.toUpperCase());
const change = (h) => (h.length < 2 ? 0 : h[h.length - 1].e1rm - h[Math.max(0, h.length - 6)].e1rm);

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
  const [collection, setCollection] = useState(false); // the whole of it is open
  const door = useRef(null); // the bit of it that's on the page
  const shut = useCallback(() => setCollection(false), []);
  const cur = lifts[picked]?.history?.length >= 2 ? lifts[picked] : chips[0];
  const shown = cur && !chips.some((s) => s.id === cur.id) ? [cur, ...chips.slice(0, 7)] : chips;
  const meta = cur && getExerciseMeta(cur.id);
  // what you really lifted, or your est. max
  const [want, setWant] = useLiftView();
  const views = useMemo(() => (cur ? viewsOf(getExerciseMeta(cur.id), cur, unit) : []), [cur, getExerciseMeta, unit]);
  const y = views.find((v) => v.id === want) || views[0];
  const did = y?.id === 'did';
  const last = y?.points[y.points.length - 1];
  const c = cur ? Math.round(change(cur.history)) : 0;
  const total = useMemo(() => allExercises.filter((e) => !e.prepOnly).length, [allExercises]);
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
          {views.length > 1 ? (
            <LiftViewSwitch views={views} view={y} onChange={setWant} />
          ) : (
            <OnWall as="p" className="w-note sv-one">
              {y.name}
            </OnWall>
          )}
          {as === 'graph' ? (
            <div className="px-1.5">
              <div className="paper graph">
                <i className="tape t1" aria-hidden="true" />
                <i className="tape t2" aria-hidden="true" />
                <div className="relative flex items-baseline justify-between pl-3 pr-2 pb-1">
                  <b className="text-[27px] leading-8 font-black tabular-nums tracking-tight">
                    {y.fmt(did ? last.v : cur.best.e1rm)}{' '}
                    <span className="text-[14px] font-bold">{did ? `${y.unit}, ${last.label}` : `${y.unit} ${y.name === 'Est. max' ? 'est. max' : ''}`}</span>
                  </b>
                  <span className="cal-note">{did ? shortDate(last.t) : c > 0 ? `+${c} lately` : ''}</span>
                </div>
                <LineChart key={cur.id + y.id} points={y.points} height={214} format={y.fmt} unit={y.unit} label={`${meta.name}, ${y.name}`} />
              </div>
            </div>
          ) : (
            <HeightMarks key={cur.id + y.id} points={y.points} every={did} format={y.fmt} unit={y.unit} look={look} build={build} label={meta.name} name={y.name === 'Est. max' ? 'est. max' : ''} />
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
                className={`chip vexel-tap ${s.id === cur.id ? 'on' : ''}`}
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
      <CollectionShelf door={door} away={collection} lifts={all} total={total} allExercises={allExercises} getExerciseMeta={getExerciseMeta} unit={unit} onOpen={setOpenId} onAll={() => setCollection(true)} />
      {collection && <CollectionCase door={door} lifts={everything} preps={preps} allExercises={allExercises} getExerciseMeta={getExerciseMeta} unit={unit} onOpen={setOpenId} onClose={shut} />}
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
