import { useEffect } from 'react';
import { Trophy, Flame, Check, Timer, Dumbbell, TrendingUp, ArrowRight } from 'lucide-react';
import { playPRFanfare, playCoin, playTone } from '../lib/feedback.js';
import { PLATE_SVG } from '../club/plateIcon.js';
import { formatDuration } from '../lib/utils.js';
import { useCountUp } from '../hooks/useCountUp.js';

// ============================================================================
// WORKOUT COMPLETE: the payoff screen after "Save Workout"
// ============================================================================
function StatTile({ icon: Icon, label, value, delay }) {
  return (
    <div className="forge-stat-tile rounded-2xl px-3.5 py-3 forge-pop-in" style={{ animationDelay: `${delay}ms` }}>
      <p className="text-[12px] font-semibold text-zinc-400 flex items-center gap-1.5">
        <Icon className="w-3.5 h-3.5 accent-text" /> {label}
      </p>
      <p className="text-[24px] font-extrabold tabular-nums text-zinc-50 leading-tight mt-0.5">{value}</p>
    </div>
  );
}

export function WorkoutCompleteOverlay({ data, streak, unit, soundEnabled, onClose, questsDone = [] }) {
  const hasPR = data.prs.length > 0;
  const secs = useCountUp(data.durationSec, { duration: 1100, delay: 350 });
  const sets = useCountUp(data.sets, { duration: 900, delay: 450 });
  const vol = useCountUp(data.volume, { duration: 1300, delay: 550 });
  const prs = useCountUp(data.prs.length, { duration: 700, delay: 650 });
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
      <div className="relative w-full max-w-[400px] rounded-[32px] glass-sheet p-6 pt-8 text-center forge-complete-card">
        {/* Hero badge with spinning light rays */}
        <div className="relative mx-auto w-24 h-24 mb-4">
          <span className="forge-rays" />
          <div
            className="relative w-24 h-24 rounded-[30px] flex items-center justify-center forge-badge-in"
            style={{
              background: hasPR
                ? 'linear-gradient(145deg, #FDE68A, #F59E0B 55%, #B45309)'
                : 'linear-gradient(145deg, var(--accent-soft), var(--accent))',
              color: hasPR ? '#3B1D02' : 'var(--accent-fg)',
              boxShadow: hasPR
                ? '0 14px 40px -8px rgba(245, 158, 11, 0.65), inset 0 2px 0 rgba(255,255,255,0.55)'
                : '0 14px 40px -8px var(--accent), inset 0 2px 0 rgba(255,255,255,0.35)',
            }}
          >
            {hasPR ? <Trophy className="w-11 h-11" strokeWidth={2.2} /> : <Check className="w-12 h-12" strokeWidth={3} />}
          </div>
        </div>

        <p className="text-xs font-bold uppercase tracking-[0.2em] accent-text forge-pop-in" style={{ animationDelay: '120ms' }}>
          {hasPR ? `${data.prs.length} new PR${data.prs.length > 1 ? 's' : ''}` : 'Session logged'}
        </p>
        <h2 className="text-[30px] font-extrabold tracking-tight text-zinc-50 leading-tight mt-1 forge-pop-in" style={{ animationDelay: '180ms' }}>
          {hasPR ? 'You just got stronger.' : 'Workout complete!'}
        </h2>
        <p className="text-sm text-zinc-400 mt-1 forge-pop-in" style={{ animationDelay: '220ms' }}>{data.name}</p>

        <div className="grid grid-cols-2 gap-2.5 mt-5 text-left">
          <StatTile icon={Timer} label="Time" value={formatDuration(secs)} delay={300} />
          <StatTile icon={Dumbbell} label="Working sets" value={sets} delay={380} />
          <StatTile icon={TrendingUp} label={`Volume (${unit})`} value={volLabel} delay={460} />
          <StatTile icon={Trophy} label="PRs" value={prs} delay={540} />
        </div>

        {hasPR && (
          <div className="mt-3 space-y-2 text-left">
            {data.prs.map((pr, i) => (
              <div
                key={pr.exerciseId}
                className="forge-pr-row rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 forge-slide-in-left"
                style={{ animationDelay: `${700 + i * 110}ms` }}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Trophy className="w-4 h-4 text-amber-400 flex-shrink-0" />
                  <span className="text-[14px] font-semibold text-zinc-100 truncate">{pr.name}</span>
                </span>
                <span className="text-[13px] font-bold text-amber-400 tabular-nums flex-shrink-0">
                  {pr.best1RM} {unit} e1RM
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex items-center justify-center gap-2 flex-wrap forge-pop-in" style={{ animationDelay: '820ms' }}>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full accent-muted-bg text-sm font-bold">
            <Flame className={`w-4 h-4 ${streak > 0 ? 'forge-flame' : ''}`} /> {Math.round(streakNow)}-day streak
          </span>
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

        {hasPlates && (
          <div className="mt-3 flex justify-center forge-pop-in" style={{ animationDelay: '1000ms' }}>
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
                  <span className="block text-[11px] font-extrabold uppercase tracking-wider text-amber-400">{q.kind ? 'Quest done' : 'Milestone'}</span>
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

        <button
          onClick={onClose}
          className="mt-6 w-full min-h-[54px] rounded-2xl accent-bg font-bold text-base flex items-center justify-center gap-2 forge-tap forge-shine shadow-lg forge-pop-in"
          style={{ animationDelay: '950ms' }}
        >
          Nice. Done <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
