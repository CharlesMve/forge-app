// ============================================================================
// LIFT COLLECTION: every exercise you've logged becomes a collectible with a
// medal tier, a trend line and a full detail page (PR timeline, rep maxes).
// Lifts you haven't tried yet stay locked until you log them.
// ============================================================================
import { useMemo, useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from 'recharts';
import { Search, X, Lock, TrendingUp, TrendingDown, Minus, Trophy, Disc3 } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { Sheet } from '../Sheet.jsx';
import { useCountUp } from '../../hooks/useCountUp.js';
import { useSticky, HOUR } from '../../hooks/useSticky.js';
import { TIERS, tierOf, liftStats, repMax } from '../../lib/dayIdentity.js';
import { normalizeMuscle, muscleSort } from '../../lib/muscles.js';

const fmtVol = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 10000 ? `${(v / 1000).toFixed(1)}k` : Math.round(v).toLocaleString());
const shortDate = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function Sparkline({ points, color = 'var(--accent)' }) {
  if (points.length < 2) return <div className="h-7" />;
  const vals = points.slice(-10).map((p) => p.e1rm);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(1, max - min);
  const d = vals.map((v, i) => `${(i / (vals.length - 1)) * 100},${26 - ((v - min) / span) * 22}`).join(' ');
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="w-full h-7 overflow-visible">
      <polyline points={d} fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="forge-spark-line" />
    </svg>
  );
}

const trendOf = (h) => {
  if (h.length < 2) return 0;
  const recent = h.slice(-4);
  return recent[recent.length - 1].e1rm - recent[0].e1rm;
};

function Medal({ tier, size = 'sm' }) {
  if (!tier) return null;
  return (
    <span className={`forge-medal ${tier.cls} ${size === 'lg' ? 'forge-medal-lg' : ''}`} title={tier.name}>
      {tier.medal}
    </span>
  );
}

function LiftDetail({ lift, meta, unit, isLight, onClose, onLoadBar }) {
  const tier = tierOf(lift.sessions);
  const best = useCountUp(lift.best?.e1rm || 0, { duration: 900, delay: 150 });
  const vol = useCountUp(lift.volume, { duration: 1100, delay: 220 });
  const chart = lift.history.map((p) => ({ date: shortDate(p.date), e1rm: p.e1rm }));
  const reps = [1, 3, 5, 8, 10, 12];
  return (
    <Sheet onClose={onClose} label={meta.name} className="max-h-[90dvh] overflow-y-auto overscroll-contain p-5 pt-6 space-y-4">
      {(close) => (
      <>
        <div className="flex items-start gap-3">
          <Medal tier={tier} size="lg" />
          <div className="flex-1 min-w-0">
            <h3 className="font-extrabold text-[20px] leading-tight text-zinc-50">{meta.name}</h3>
            <p className="text-[13px] text-zinc-400">{meta.muscle} · {meta.equipment}</p>
          </div>
          <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center text-zinc-400" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {tier && (
          <div className="rounded-2xl bg-[#1C1C21] p-3.5">
            <div className="flex justify-between text-[13px] font-bold">
              <span className="text-zinc-100">{tier.name} tier</span>
              <span className="text-zinc-400 font-semibold">{tier.next ? `${tier.toNext} more session${tier.toNext === 1 ? '' : 's'} to ${tier.next.name} ${tier.next.medal}` : 'Top tier reached'}</span>
            </div>
            <div className="h-2 rounded-full bg-[#131316] mt-2 overflow-hidden">
              <div className={`h-full rounded-full forge-xp-fill ${tier.cls}-bar`} style={{ width: `${Math.max(5, tier.progress * 100)}%` }} />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {[
            ['Best est. 1RM', `${Math.round(best)} ${unit}`],
            ['Best set', lift.best ? `${lift.best.weight} × ${lift.best.reps}` : '—'],
            ['Sessions', lift.sessions],
            ['Total lifted', `${fmtVol(vol)} ${unit}`],
          ].map(([l, v], i) => (
            <div key={l} className="rounded-2xl bg-[#1C1C21] px-3.5 py-3 forge-pop-in" style={{ animationDelay: `${i * 60}ms` }}>
              <p className="text-[12px] font-semibold text-zinc-400">{l}</p>
              <p className="text-[20px] font-black tabular-nums text-zinc-50 leading-tight">{v}</p>
            </div>
          ))}
        </div>

        {chart.length >= 2 && (
          <div className="h-44 -mx-1">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chart} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
                <XAxis dataKey="date" tick={{ fill: isLight ? '#52525B' : '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={18} />
                <YAxis tick={{ fill: isLight ? '#52525B' : '#A1A1AA', fontSize: 11 }} axisLine={false} tickLine={false} domain={['auto', 'auto']} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isLight ? '#FFFFFF' : '#131316',
                    border: isLight ? '1px solid rgba(15,23,42,0.12)' : '1px solid rgba(255,255,255,0.12)',
                    borderRadius: 14,
                    fontSize: 13,
                  }}
                />
                <Line type="monotone" dataKey="e1rm" stroke="var(--accent)" strokeWidth={3} dot={{ r: 3, fill: 'var(--accent)' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {lift.best && (
          <div className="space-y-2">
            <p className="text-[12px] font-bold uppercase tracking-wider text-zinc-400">What you could lift today</p>
            <div className="grid grid-cols-3 gap-1.5">
              {reps.map((r, i) => {
                const w = repMax(lift.best.e1rm, r, unit);
                return (
                  <button
                    key={r}
                    onClick={() => onLoadBar(w)}
                    className="rounded-xl bg-[#1C1C21] px-2 py-2 text-center forge-tap forge-pop-in"
                    style={{ animationDelay: `${120 + i * 45}ms` }}
                    aria-label={`Load the bar to ${w} ${unit}`}
                  >
                    <p className="text-[17px] font-black tabular-nums text-zinc-50 leading-tight">{w}</p>
                    <p className="text-[11px] font-semibold text-zinc-400">{r === 1 ? '1 rep max' : `${r} reps`}</p>
                  </button>
                );
              })}
            </div>
            <p className="text-[11.5px] text-zinc-500 flex items-center gap-1"><Disc3 className="w-3.5 h-3.5" /> Tap a weight to load the bar in the plate calculator.</p>
          </div>
        )}

        {lift.prs.length > 0 && (
          <div className="space-y-2">
            <p className="text-[12px] font-bold uppercase tracking-wider text-zinc-400">PR timeline</p>
            <div className="relative pl-5 space-y-2.5">
              <span className="absolute left-[7px] top-1 bottom-1 w-[2px] rounded-full bg-amber-400/30" />
              {[...lift.prs].reverse().slice(0, 7).map((p, i) => (
                <div key={i} className="relative forge-pop-in" style={{ animationDelay: `${200 + i * 60}ms` }}>
                  <span className={`absolute -left-5 top-1 w-4 h-4 rounded-full flex items-center justify-center ${i === 0 ? 'bg-amber-400 forge-pr-dot' : 'bg-[#1C1C21] border border-amber-400/50'}`}>
                    {i === 0 && <Trophy className="w-2.5 h-2.5 text-zinc-900" />}
                  </span>
                  <p className="text-[14px] font-bold text-zinc-100">
                    {p.e1rm} {unit} <span className="text-zinc-400 font-semibold text-[12.5px]">· {p.weight} × {p.reps}</span>
                    {!p.first && p.gain > 0 && <span className="text-emerald-400 text-[12.5px] font-bold"> +{p.gain}</span>}
                  </p>
                  <p className="text-[12px] text-zinc-500">{p.first ? 'First time logged · ' : ''}{shortDate(p.date)}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </>
      )}
    </Sheet>
  );
}

export function LiftCollection({ workouts, allExercises, getExerciseMeta, unit, isLight, onLoadBar, showToast }) {
  const [query, setQuery] = useSticky('lifts-query', '', { ttl: HOUR });
  const [muscle, setMuscle] = useSticky('lifts-muscle', 'All', { ttl: HOUR });
  const [showAll, setShowAll] = useSticky('lifts-show-all', false, { ttl: HOUR });
  const [showLocked, setShowLocked] = useSticky('lifts-show-locked', false, { ttl: HOUR });
  const [openId, setOpenId] = useState(null);

  const stats = useMemo(() => liftStats(workouts), [workouts]);
  const collectedIds = Object.keys(stats);
  const total = allExercises.length;
  const collected = collectedIds.filter((id) => allExercises.some((e) => e.id === id)).length || collectedIds.length;
  const cCollected = useCountUp(collected, { duration: 900, delay: 150 });
  const tierCounts = useMemo(() => {
    const c = TIERS.map(() => 0);
    Object.values(stats).forEach((s) => {
      const t = tierOf(s.sessions);
      if (t) c[t.index]++;
    });
    return c;
  }, [stats]);

  const muscles = useMemo(
    () => ['All', ...[...new Set(allExercises.map((e) => normalizeMuscle(e.muscle)))].sort(muscleSort)],
    [allExercises]
  );
  const matches = (e) =>
    (muscle === 'All' || normalizeMuscle(e.muscle) === muscle) && (!query || e.name.toLowerCase().includes(query.toLowerCase()));

  const owned = allExercises
    .filter((e) => stats[e.id] && matches(e))
    .sort((a, b) => stats[b.id].sessions - stats[a.id].sessions || new Date(stats[b.id].last) - new Date(stats[a.id].last));
  const locked = allExercises.filter((e) => !stats[e.id] && matches(e));
  const shown = showAll || query || muscle !== 'All' ? owned : owned.slice(0, 6);

  const open = openId ? stats[openId] : null;

  return (
    <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">🏅 Lift Collection</h2>
          <p className="text-[13px] text-zinc-400">Log a lift to collect it. Keep logging to rank it up.</p>
        </div>
        <div className="text-right flex-shrink-0">
          <p className="text-[22px] font-black tabular-nums text-zinc-50 leading-none">
            {Math.round(cCollected)}
            <span className="text-[14px] text-zinc-500 font-bold">/{total}</span>
          </p>
          <p className="text-[11px] font-semibold text-zinc-400 mt-0.5">collected</p>
        </div>
      </div>

      <div className="h-2.5 rounded-full bg-[#1C1C21] overflow-hidden">
        <div className="h-full rounded-full forge-collect-fill" style={{ width: `${(collected / Math.max(1, total)) * 100}%` }} />
      </div>

      <div className="flex items-center justify-between">
        {TIERS.map((t, i) => (
          <div key={t.name} className={`flex flex-col items-center gap-0.5 ${tierCounts[i] ? '' : 'opacity-35'}`}>
            <span className={`forge-medal ${t.cls}`}>{t.medal}</span>
            <span className="text-[11px] font-bold text-zinc-300 tabular-nums">{tierCounts[i]}</span>
          </div>
        ))}
      </div>

      <div className="space-y-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search lifts"
            className="w-full bg-[#1C1C21] rounded-2xl pl-10 pr-3 py-2.5 text-base outline-none"
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto -mx-5 px-5 no-scrollbar">
          {muscles.map((m) => (
            <button
              key={m}
              onClick={() => {
                triggerHaptic(6);
                setMuscle(m);
              }}
              className={`flex-shrink-0 min-h-[34px] px-3 rounded-full text-[12.5px] font-semibold forge-tap ${muscle === m ? 'accent-bg' : 'bg-[#1C1C21] text-zinc-300'}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {owned.length === 0 ? (
        <p className="text-[14px] text-zinc-500 py-3 text-center">{collectedIds.length ? 'No collected lifts match.' : 'Finish a workout to collect your first lifts.'}</p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {shown.map((e, i) => {
            const s = stats[e.id];
            const t = tierOf(s.sessions);
            const tr = trendOf(s.history);
            return (
              <button
                key={e.id}
                onClick={() => {
                  triggerHaptic(8);
                  setOpenId(e.id);
                }}
                className={`relative rounded-2xl bg-[#1C1C21] p-3 text-left space-y-1.5 forge-tap forge-pop-in overflow-hidden ${t && t.index >= 2 ? 'forge-holo' : ''}`}
                style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <p className="text-[13.5px] font-bold text-zinc-100 leading-tight line-clamp-2 min-h-[34px]">{e.name}</p>
                  <Medal tier={t} />
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-[22px] font-black tabular-nums text-zinc-50 leading-none">{s.best?.e1rm || '—'}</span>
                  <span className="text-[11px] font-semibold text-zinc-400">{unit} e1RM</span>
                </div>
                <Sparkline points={s.history} />
                <p className={`text-[11.5px] font-bold flex items-center gap-1 ${tr > 0 ? 'text-emerald-400' : tr < 0 ? 'text-rose-400' : 'text-zinc-500'}`}>
                  {tr > 0 ? <TrendingUp className="w-3.5 h-3.5" /> : tr < 0 ? <TrendingDown className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
                  {tr > 0 ? `+${tr}` : tr < 0 ? tr : 'Holding'} · {s.sessions}×
                </p>
              </button>
            );
          })}
        </div>
      )}
      {!query && muscle === 'All' && owned.length > 6 && (
        <button
          onClick={() => {
            triggerHaptic(6);
            setShowAll(!showAll);
          }}
          className="w-full min-h-[44px] rounded-2xl bg-[#1C1C21] text-[14px] font-semibold accent-text forge-tap"
        >
          {showAll ? 'Show less' : `Show all ${owned.length} collected`}
        </button>
      )}

      {locked.length > 0 && (
        <div className="space-y-2">
          <button
            onClick={() => {
              triggerHaptic(6);
              setShowLocked(!showLocked);
            }}
            className="w-full min-h-[44px] rounded-2xl border border-dashed border-white/15 text-[13.5px] font-semibold text-zinc-400 flex items-center justify-center gap-1.5 forge-tap"
          >
            <Lock className="w-4 h-4" /> {showLocked ? 'Hide' : 'Show'} {locked.length} locked lifts
          </button>
          {showLocked && (
            <div className="flex flex-wrap gap-1.5 forge-fade">
              {locked.map((e) => (
                <button
                  key={e.id}
                  onClick={() => {
                    triggerHaptic([6, 30, 6]);
                    showToast(`🔒 Log ${e.name} once to collect it`);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-[#1C1C21] text-[12px] font-semibold text-zinc-500 flex items-center gap-1 forge-locked"
                >
                  <Lock className="w-3 h-3" /> {e.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {open && (
        <LiftDetail
          lift={open}
          meta={getExerciseMeta(openId)}
          unit={unit}
          isLight={isLight}
          onClose={() => setOpenId(null)}
          onLoadBar={(w) => {
            setOpenId(null);
            onLoadBar(w);
          }}
        />
      )}
    </section>
  );
}
