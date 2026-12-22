// ============================================================================
// STRENGTH: how tall each lift has got, marked on a plank on the wall (or a plain
// graph if you like that better), and the collection of every lift you've ever
// done (tap any of them for its whole story).
// ============================================================================
import { useMemo, useState } from 'react';
import { Search, X, ChevronRight, TrendingUp, TrendingDown, Minus, Lock, Ruler, ChartSpline } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { useSticky, FOREVER } from '../hooks/useSticky.js';
import { TIERS, tierOf } from '../lib/dayIdentity.js';
import { isCompound } from '../lib/exerciseLibrary.js';
import { measureOf } from '../lib/exerciseData.js';
import { muscleLabel, normalizeMuscle, muscleSort } from '../lib/muscleNames.js';
import { shortLift } from '../lib/coachLines.js';
import { LineChart } from './LineChart.jsx';
import { HeightMarks } from './HeightMarks.jsx';
import { OnWall } from '../app/Wall.jsx';
import { LiftSheet, Medal, chartPoints, yardstick } from './LiftSheet.jsx';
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
      <span className="flex items-baseline gap-1 mt-1">
        <b className="text-[23px] font-black tabular-nums leading-none tracking-tight">{s.best ? y.fmt(s.best.e1rm) : '–'}</b>
        <span className="text-[12.5px] font-semibold text-zinc-400">{y.unit}</span>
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

function CollectionSheet({ lifts, allExercises, getExerciseMeta, unit, onOpen, onClose }) {
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useState('All');
  const total = allExercises.length;
  const got = Object.values(lifts);
  const muscles = useMemo(() => ['All', ...[...new Set(got.map((s) => normalizeMuscle(getExerciseMeta(s.id).muscle)))].sort(muscleSort)], [got, getExerciseMeta]);
  const fits = (e) => (muscle === 'All' || normalizeMuscle(e.muscle) === muscle) && (!query || e.name.toLowerCase().includes(query.toLowerCase()));
  const owned = got.filter((s) => fits(getExerciseMeta(s.id))).sort((a, b) => b.sessions - a.sessions || new Date(b.last) - new Date(a.last));
  const locked = query ? allExercises.filter((e) => !lifts[e.id] && fits(e)).slice(0, 12) : [];
  return (
    <Sheet onClose={onClose} label="Your lifts" className="h-[92dvh] flex flex-col pt-6">
      {(close) => (
        <>
          <div className="px-5 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-extrabold text-[20px]">Lift collection</h3>
                <p className="text-[14px] font-medium text-zinc-400">
                  {got.length} of {total} collected
                </p>
              </div>
              <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center text-zinc-400" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-5 text-center">
              {TIERS.map((t) => {
                const n = got.filter((s) => tierOf(s.sessions)?.name === t.name).length;
                return (
                  <span key={t.name} className={`flex flex-col items-center gap-1 ${n ? '' : 'opacity-35'}`}>
                    <span className={`forge-medal ${t.cls}`}>{t.medal}</span>
                    <span className="text-[12.5px] font-bold">{n}</span>
                    <span className="text-[12px] font-medium text-zinc-500 -mt-1">{t.min}×</span>
                  </span>
                );
              })}
            </div>
            <div className="relative">
              <Search className="w-[18px] h-[18px] text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label="Search lifts" className="w-full bg-[#1C1C21] rounded-2xl pl-11 pr-4 py-3 text-base outline-none" />
            </div>
          </div>
          <div className="flex gap-1.5 overflow-x-auto px-5 py-3 no-scrollbar flex-shrink-0">
            {muscles.map((m) => (
              <button key={m} onClick={() => { triggerHaptic(6); setMuscle(m); }} className={`flex-shrink-0 min-h-[38px] px-3.5 rounded-full text-[13.5px] font-bold forge-tap ${muscle === m ? 'accent-bg' : 'bg-[#1C1C21] text-zinc-300'}`}>
                {muscleLabel(m)}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {owned.map((s, i) => (
                <LiftTile key={s.id} s={s} meta={getExerciseMeta(s.id)} unit={unit} onOpen={onOpen} index={i} />
              ))}
            </div>
            {!owned.length && !locked.length && <p className="text-[15px] text-zinc-400 text-center py-10">Nothing here yet.</p>}
            {locked.length > 0 && (
              <div className="space-y-1">
                <p className="text-[14px] font-bold text-zinc-400 pt-1">Not collected yet</p>
                {locked.map((e) => (
                  <p key={e.id} className="flex items-center gap-2 min-h-[36px] text-[14.5px] font-medium text-zinc-500">
                    <Lock className="w-4 h-4" /> {e.name}
                  </p>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}

export function Strength({ lifts, allExercises, getExerciseMeta, unit, onLoadBar, look, build }) {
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
  if (!all.length) return null;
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
                    {y.fmt(cur.best.e1rm)} <span className="text-[14px] font-bold">{y.unit}</span>
                  </b>
                  <span className="cal-note">{c > 0 ? `+${c} lately` : y.name}</span>
                </div>
                <LineChart key={cur.id} points={pts} height={214} format={y.fmt} unit={y.unit} label={`${meta.name}, ${y.name}`} />
              </div>
            </div>
          ) : (
            <HeightMarks key={cur.id} points={pts} format={y.fmt} unit={y.unit} look={look} build={build} label={meta.name} />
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
      <div className="grid grid-cols-2 gap-2.5">
        {tiles.map((s, i) => (
          <LiftTile key={s.id} s={s} meta={getExerciseMeta(s.id)} unit={unit} onOpen={setOpenId} index={i} />
        ))}
      </div>
      <button onClick={() => { triggerHaptic(8); setCollection(true); }} className="press steel w-full min-h-[50px] text-[15.5px] font-bold flex items-center justify-center gap-1">
        All {all.length} lifts you&apos;ve done <ChevronRight className="w-4 h-4" />
      </button>
      {collection && <CollectionSheet lifts={lifts} allExercises={allExercises} getExerciseMeta={getExerciseMeta} unit={unit} onOpen={setOpenId} onClose={() => setCollection(false)} />}
      {openId && (
        <LiftSheet
          lift={lifts[openId]}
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
