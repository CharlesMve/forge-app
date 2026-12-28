// ============================================================================
// A LIFT'S WHOLE STORY: how it's going, what's next, every recent session, and
// (for weighted lifts) what you could likely do for any number of reps.
// Opens from the workout screen and from Progress.
// ============================================================================
import { useMemo, useState } from 'react';
import { X, Trophy as Cup, ChevronDown } from 'lucide-react';
import { Sheet } from './Sheet.jsx';
import { LineChart } from './LineChart.jsx';
import { TIERS, tierOf, repMax } from '../lib/dayIdentity.js';
import { isTimed, measureOf } from '../lib/exerciseData.js';
import { MuscleTags } from './MuscleTags.jsx';
import { HowToButton } from './HowTo.jsx';
import { Trophy } from './Trophies.jsx';
import { TierMark } from './TierMark.jsx';
import { plateName } from '../lib/trophies.js';
import { PrepHow, PrepTag } from './PrepHow.jsx';
import { setText, fmtSecs, prLabel, prFigure } from '../lib/records.js';
import { EFFORTS } from '../lib/coach.js';
import { triggerHaptic } from '../lib/feedback.js';
import { dateText, numText } from '../lib/textFormat.js';
import { Pics } from './DayIcon.jsx';

export const fmtVol = (v) => (v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 10000 ? `${(v / 1000).toFixed(1)}k` : numText(Math.round(v)));
export const shortDate = (d) => dateText(new Date(d), 'en-US', { month: 'short', day: 'numeric' });
export const chartPoints = (lift, meta) => {
  const stars = new Set((lift?.prs || []).filter((p) => !p.first).map((p) => p.date));
  return (lift?.history || []).map((h) => ({ t: new Date(h.date).getTime(), v: h.e1rm, label: setText(meta, h), star: stars.has(h.date) }));
};
// what a lift is measured by, in words
export const yardstick = (meta, unit) =>
  ({ reps: { name: 'Est. max', unit, fmt: (v) => String(Math.round(v)) }, body: { name: 'Most reps', unit: 'reps', fmt: (v) => String(Math.round(v)) }, assist: { name: 'Most reps', unit: 'reps', fmt: (v) => String(Math.round(v)) }, time: { name: 'Longest hold', unit: '', fmt: fmtSecs }, carry: { name: 'Longest', unit: '', fmt: fmtSecs } })[measureOf(meta)];

// the medal you've got, and how far it is to the next
function Climb({ tier, times }) {
  return (
    <div className="rounded-2xl bg-[#1C1C21] px-3.5 py-3">
      <div className="flex justify-between text-[13px] font-bold">
        <span className="text-zinc-100 flex items-center gap-1.5">
          <TierMark tier={tier} size={18} />
          {tier.name}, {times} session{times === 1 ? '' : 's'}
        </span>
        <span className="text-zinc-400 font-semibold">{tier.next ? `${tier.toNext} more to ${tier.next.name}` : 'Top tier'}</span>
      </div>
      <div className="h-2 rounded-full bg-[#131316] mt-2 overflow-hidden">
        <div className={`h-full rounded-full forge-xp-fill ${tier.cls}-bar`} style={{ width: `${Math.max(5, tier.progress * 100)}%` }} />
      </div>
    </div>
  );
}

export function LiftSheet({ lift, prep = null, meta, unit, onClose, onLoadBar = null }) {
  const [all, setAll] = useState(false);
  const words = Boolean(meta.prepOnly); // a stretch or a drill: how to do it, and how often you have
  const times = (lift?.sessions || 0) + (prep?.sessions || 0);
  const tier = !words && lift ? tierOf(lift.sessions) : null;
  const y = yardstick(meta, unit);
  const pts = useMemo(() => chartPoints(lift, meta), [lift, meta]);
  const weighted = measureOf(meta) === 'reps';
  const recent = lift ? (all ? lift.recent : lift.recent.slice(0, 4)) : [];
  return (
    <Sheet onClose={onClose} label={meta.name} z={56} className="max-h-[90dvh] overflow-y-auto overscroll-contain p-5 pt-6 space-y-4">
      {(close) => (
        <>
          <div className="flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <h3 className="font-extrabold text-[20px] leading-tight text-zinc-50 text-balance">{meta.name}</h3>
              {meta.prep && <PrepTag className="mt-2" />}
              {!words && <MuscleTags ex={meta} className="mt-2" />}
            </div>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>

          {tier && (
            <div className={`tro-solo m-${tier.name}`}>
              <Trophy live u={1.6} ex={meta} big={lift.best ? y.fmt(lift.best.e1rm) : ''} unit={y.unit} name={plateName(meta)} tier={tier.name} />
            </div>
          )}

          {words ? <PrepHow meta={meta} /> : <HowToButton meta={meta} kind="row" />}

          {words ? (
            <>
              <MuscleTags ex={meta} />
              {times ? (
                <p className="rounded-2xl bg-[#1C1C21] px-3.5 py-3 text-[14.5px] font-bold text-zinc-100">
                  Done {times === 1 ? 'once' : `${times} times`}
                  {(prep?.last || lift?.last) && <span className="text-zinc-400 font-semibold">, last on {shortDate(prep?.last || lift.last)}</span>}
                </p>
              ) : (
                <p className="text-[15px] text-zinc-400 text-center py-2">Not done yet. Add it to a warm-up or a cool-down.</p>
              )}
            </>
          ) : !lift ? (
            <p className="text-[15px] text-zinc-400 leading-relaxed py-6 text-center">Nothing logged yet.</p>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {[
                  [y.name, lift.best ? `${y.fmt(lift.best.e1rm)}${y.unit ? ` ${y.unit}` : ''}` : '—'],
                  ['Best set', lift.best ? setText(meta, lift.best) : '—'],
                  isTimed(meta) ? ['Sessions', lift.sessions] : ['Total lifted', `${fmtVol(lift.volume)}`],
                ].map(([l, v]) => (
                  <div key={l} className="rounded-2xl bg-[#1C1C21] px-2.5 py-3">
                    <p className="text-[12px] font-semibold text-zinc-400 leading-tight">{l}</p>
                    <p className={`${String(v).length > 7 ? 'text-[min(16px,4.4vw)] tracking-tight' : 'text-[min(18px,4.9vw)]'} font-extrabold tabular-nums text-zinc-50 leading-tight mt-1 whitespace-nowrap`}>{v}</p>
                  </div>
                ))}
              </div>

              {pts.length >= 2 && <LineChart points={pts} unit={y.unit} format={y.fmt} height={184} label={`${meta.name} ${y.name}`} />}

              {tier && <Climb tier={tier} times={lift.sessions} />}
              {prep && (
                <p className="text-[14px] font-semibold text-zinc-400">
                  And in {prep.sessions} warm-up{prep.sessions === 1 ? '' : 's'} or cool-down{prep.sessions === 1 ? '' : 's'}.
                </p>
              )}

              <div className="space-y-2">
                <p className="text-[13px] font-bold text-zinc-400">Recent sessions</p>
                {recent.map((s) => {
                  const e = EFFORTS.find((x) => x.id === s.effort);
                  return (
                    <div key={s.date} className="rounded-2xl bg-[#1C1C21] px-3.5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[14px] font-bold text-zinc-100">{shortDate(s.date)}</span>
                        <span className="text-[13px] text-zinc-400 truncate">
                          {s.name}
                          {e && <Pics>{` ${e.emoji}`}</Pics>}
                        </span>
                      </div>
                      <p className="text-[14px] text-zinc-300 mt-1 tabular-nums leading-relaxed">{s.sets.map((x) => setText(meta, x)).join('  ·  ')}</p>
                    </div>
                  );
                })}
                {lift.recent.length > 4 && !all && (
                  <button
                    onClick={() => {
                      triggerHaptic(6);
                      setAll(true);
                    }}
                    className="forge-show-all forge-tap flex items-center justify-center gap-1.5"
                  >
                    Show {lift.recent.length - 4} more <ChevronDown className="w-4 h-4" />
                  </button>
                )}
              </div>

              {weighted && lift.best && (
                <div className="space-y-2">
                  <p className="text-[13px] font-bold text-zinc-400">What you could likely lift</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1, 3, 5, 8, 10, 12].map((r) => {
                      const w = repMax(lift.best.e1rm, r, unit);
                      return (
                        <button key={r} onClick={() => onLoadBar?.(w)} className="rounded-xl bg-[#1C1C21] py-2.5 text-center forge-tap" aria-label={`${w} ${unit} for ${r} reps`}>
                          <p className="text-[17px] font-extrabold tabular-nums text-zinc-50 leading-tight">{w}</p>
                          <p className="text-[12px] font-semibold text-zinc-400">{r === 1 ? '1 rep' : `${r} reps`}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {lift.prs.length > 1 && (
                <div className="space-y-2">
                  <p className="text-[13px] font-bold text-zinc-400">Personal records</p>
                  <div className="relative pl-5 space-y-2.5">
                    <span className="absolute left-[7px] top-1 bottom-1 w-[2px] rounded-full bg-amber-400/30" />
                    {[...lift.prs].reverse().slice(0, 7).map((p, i) => {
                      const f = p.kind ? prFigure(p, unit) : null;
                      return (
                        <div key={i} className="relative">
                          <span className={`absolute -left-5 top-1 w-4 h-4 rounded-full flex items-center justify-center ${i === 0 ? 'bg-amber-400' : 'bg-[#1C1C21] border-2 border-amber-400/50'}`}>
                            {i === 0 && <Cup className="w-2.5 h-2.5 text-zinc-900" />}
                          </span>
                          <p className="text-[14.5px] font-bold text-zinc-100">
                            {f ? `${f.big} ${f.small}` : setText(meta, p, unit)}
                            {p.kind && <span className="text-zinc-400 font-semibold text-[13px]"> · {prLabel(p)}</span>}
                          </p>
                          <p className="text-[12.5px] text-zinc-500">
                            {p.first ? 'First time · ' : ''}
                            {shortDate(p.date)}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
export { TIERS };
