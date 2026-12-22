import { useEffect } from 'react';
import { Trophy, Flame, Check, Timer, ArrowRight } from 'lucide-react';
import { playPRFanfare, playCoin, playTone } from '../lib/feedback.js';
import { PLATE_SVG } from '../club/plateIcon.js';
import { formatDuration } from '../lib/utils.js';
import { useCountUp } from '../hooks/useCountUp.js';
import { prFigure, prLabel, scoredPRs } from '../lib/records.js';
import { MIN_MINUTES, MIN_SETS } from '../lib/rules.js';
import { Haptic } from './Haptic.jsx';

// ============================================================================
// WORKOUT COMPLETE: the payoff screen after you save one
// ============================================================================
export function WorkoutCompleteOverlay({ data, streak, unit, soundEnabled, onClose, questsDone = [] }) {
  const big = scoredPRs(data.prs);
  const hasPR = big.length > 0;
  const counts = data.counts !== false;
  const secs = useCountUp(data.durationSec, { duration: 1100, delay: 350 });
  const sets = useCountUp(data.sets, { duration: 900, delay: 450 });
  const vol = useCountUp(data.volume, { duration: 1300, delay: 550 });
  // Ticks up from the streak you had before this workout
  const streakNow = useCountUp(streak, { duration: 700, delay: 1000, from: Math.max(0, streak - 1) });
  // Plates this workout earned (null: the wallet isn't set up yet, so say nothing)
  const hasPlates = typeof data.plates === 'number';
  const platesNow = useCountUp(hasPlates ? data.plates : 0, { duration: 900, delay: 1150 });

  // a streak paid extra: say so (not how much), with some fire
  const fire = hasPlates && data.plates > 0 && data.streakBonus > 0;
  useEffect(() => {
    if (!hasPlates || data.plates <= 0 || !soundEnabled) return undefined;
    const t = setTimeout(() => playCoin(), 1250);
    // the bonus: a quick rising whoosh
    const t2 = fire ? setTimeout(() => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => playTone(f, 0.09, 'sawtooth', 0.035), i * 55)), 1950) : 0;
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
    };
  }, [hasPlates, data.plates, soundEnabled, fire]);

  useEffect(() => {
    if (!hasPR || !soundEnabled) return undefined;
    const t = setTimeout(playPRFanfare, 420);
    return () => clearTimeout(t);
  }, [hasPR, soundEnabled]);

  const volLabel = vol >= 10000 ? `${(vol / 1000).toFixed(1)}k` : Math.round(vol).toLocaleString();

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-5 forge-backdrop-in">
      <div className="absolute inset-0 forge-complete-backdrop" onClick={onClose} />
      <div className="relative w-full max-w-[400px] rounded-[32px] glass-sheet text-center forge-complete-card max-h-[calc(100dvh-40px)] flex flex-col overflow-hidden">
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 pt-6 pb-4">
        <div className="relative mx-auto w-24 h-24 mt-1 mb-4">
          {counts && <span className="forge-rays" />}
          <div
            className="relative w-24 h-24 rounded-[30px] flex items-center justify-center forge-badge-in"
            style={
              !counts
                ? { background: '#2A2A31', color: '#A1A1AA' }
                : hasPR
                  ? { background: 'linear-gradient(145deg, #FDE68A, #F59E0B 55%, #B45309)', color: '#3B1D02', boxShadow: '0 14px 40px -8px rgba(245, 158, 11, 0.65), inset 0 2px 0 rgba(255,255,255,0.55)' }
                  : { background: 'linear-gradient(145deg, var(--accent-soft), var(--accent))', color: 'var(--accent-fg)', boxShadow: '0 14px 40px -8px var(--accent), inset 0 2px 0 rgba(255,255,255,0.35)' }
            }
          >
            {!counts ? <Timer className="w-11 h-11" strokeWidth={2.4} /> : hasPR ? <Trophy className="w-11 h-11" strokeWidth={2.2} /> : <Check className="w-12 h-12" strokeWidth={3} />}
          </div>
        </div>
        <h2 className="text-[30px] font-black tracking-[-0.03em] leading-tight mt-2 text-balance forge-pop-in" style={{ animationDelay: '180ms' }}>
          {!counts ? 'Too short to count' : hasPR ? `${big.length} new PR${big.length > 1 ? 's' : ''}!` : `${data.name}, done`}
        </h2>
        <p className="text-[15.5px] font-semibold text-zinc-400 mt-1 px-2 text-pretty forge-pop-in" style={{ animationDelay: '240ms' }}>
          {!counts ? `It takes ${MIN_SETS} sets and ${MIN_MINUTES} minutes. It's still in your history.` : hasPR ? data.name : data.next ? `${data.next} is next` : ''}
        </p>

        <div className="grid grid-cols-3 gap-2 mt-5">
          {[
            [formatDuration(secs), 'time'],
            [Math.round(sets), 'sets'],
            [volLabel, unit],
          ].map(([v, l], i) => (
            <p key={l} className="rounded-2xl bg-[#1C1C21] py-3 forge-pop-in" style={{ animationDelay: `${300 + i * 80}ms` }}>
              <b className="block text-[21px] leading-6 font-black tabular-nums tracking-tight">{v}</b>
              <span className="text-[13px] font-semibold text-zinc-400">{l}</span>
            </p>
          ))}
        </div>

        {hasPR && (
          <div className="mt-3 space-y-2 text-left">
            {big.slice(0, 5).map((pr, i) => (
              <div
                key={pr.exerciseId}
                className="forge-pr-row rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 forge-slide-in-left"
                style={{ animationDelay: `${700 + i * 110}ms` }}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Trophy className="w-4 h-4 text-amber-400 flex-shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold text-zinc-100 truncate">{pr.name}</span>
                    <span className="block text-[12px] font-semibold text-zinc-400">{prLabel(pr)}</span>
                  </span>
                </span>
                <span className="text-[13px] font-bold text-amber-400 tabular-nums flex-shrink-0">
                  {prFigure(pr, unit).big} <span className="font-semibold opacity-80">{prFigure(pr, unit).small}</span>
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex items-center justify-center gap-2 flex-wrap forge-pop-in" style={{ animationDelay: '820ms' }}>
          {counts && <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full accent-muted-bg text-sm font-bold">
            <Flame className={`w-4 h-4 ${streak > 0 ? 'forge-flame' : ''}`} /> {Math.round(streakNow)}-day streak
          </span>}
          {data.warmupDone && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold">
              <Check className="w-3.5 h-3.5" strokeWidth={3} /> Warm-up
            </span>
          )}
          {data.cooldownDone && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold">
              <Check className="w-3.5 h-3.5" strokeWidth={3} /> Cool-down
            </span>
          )}
        </div>

        {hasPlates && counts && (
          <div className={`${fire ? 'mt-7' : 'mt-3'} flex justify-center forge-pop-in`} style={{ animationDelay: '1000ms' }}>
            {data.plates > 0 ? (
              <span className="forge-plates-fire">
                <span className={`forge-plates-earned${fire ? ' fire' : ''}`} aria-label={`Plus ${data.plates} Plates`}>
                  <span className="ic" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PLATE_SVG }} />+{Math.round(platesNow)} Plates
                </span>
                {fire && (
                  <span className="forge-plates-flames" aria-hidden="true">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <i key={i} style={{ left: `${12 + i * 19}%`, animationDelay: `${1900 + i * 90}ms, ${2300 + i * 130}ms` }} />
                    ))}
                  </span>
                )}
              </span>
            ) : (
              <span className="forge-plates-earned zero">
                <span className="ic" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PLATE_SVG }} />
                Today’s Plates are already in
              </span>
            )}
          </div>
        )}
        {fire && (
          <div className="mt-2 flex justify-center">
            <span className="forge-streak-bonus" style={{ animationDelay: '1850ms' }}>
              <Flame className="w-4 h-4" strokeWidth={2.6} />
              {data.streakBonus >= 15
                ? 'Max streak bonus! You’re on fire'
                : data.streakBonus >= 11
                  ? 'Streak bonus! Almost max heat'
                  : data.streakBonus >= 7
                    ? 'Streak bonus! You’re on a roll'
                    : 'Streak bonus! It’s heating up'}
              <Flame className="w-4 h-4" strokeWidth={2.6} />
            </span>
          </div>
        )}

        {questsDone.length > 0 && (
          <div className="mt-3 space-y-1.5 text-left">
            {questsDone.slice(0, 3).map((q, i) => (
              <div key={q.key} className="forge-quest-done forge-slide-in-left" style={{ animationDelay: `${1250 + i * 150}ms` }}>
                <span className="forge-quest-done-ic" aria-hidden="true">
                  <Trophy className="w-4 h-4" strokeWidth={2.4} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-bold text-amber-400">{q.kind ? 'Quest done' : 'Milestone'}</span>
                  <span className="block text-[14px] font-bold text-zinc-100 truncate">{q.title}</span>
                </span>
                <span className="forge-quest-done-r">
                  +{q.reward}
                  <span className="ic" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PLATE_SVG }} />
                </span>
              </div>
            ))}
            <p className="text-[12px] text-zinc-400 text-center pt-0.5 forge-pop-in" style={{ animationDelay: `${1400 + Math.min(3, questsDone.length) * 150}ms` }}>
              Claim {questsDone.length === 1 ? 'it' : 'them'} in the Club
            </p>
          </div>
        )}

      </div>
      <div className="px-5 pb-5 pt-2">
        <button
          onClick={onClose}
          className="relative w-full min-h-[56px] rounded-[18px] accent-bg font-bold text-base flex items-center justify-center gap-2 forge-tap forge-shine shadow-lg forge-pop-in"
          style={{ animationDelay: '950ms' }}
        >
          {counts ? 'Nice' : 'Okay'} <ArrowRight className="w-5 h-5" />
          <Haptic />
        </button>
      </div>
      </div>
    </div>
  );
}
