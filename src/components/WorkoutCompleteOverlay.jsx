import { useEffect, useRef } from 'react';
import { Trophy, Flame, Check, ArrowRight, ChevronsUp } from 'lucide-react';
import { playPRFanfare, playCoin, playTone, playWheelClick } from '../lib/feedback.js';
import { PLATE_SVG } from '../club/plateIcon.js';
import { coinsHome } from '../club/coinFx.js';
import { formatDuration } from '../lib/utils.js';
import { Count } from './Count.jsx';
import { shortNum } from '../lib/textFormat.js';
import { prFigure, prLabel, scoredPRs } from '../lib/records.js';
import { MIN_MINUTES, MIN_SETS } from '../lib/rules.js';
import { fromMiles, paceText, runRule } from '../lib/runs.js';
import { Haptic } from './Haptic.jsx';
import { Roll } from './Roll.jsx';

// ============================================================================
// WORKOUT COMPLETE: the payoff screen after you save one. Today's lamp comes on,
// PRs go up on the board, and the streak rolls over.
// ============================================================================
export function WorkoutCompleteOverlay({ data, streak, unit, du = 'mi', soundEnabled, week = [], onClose, questsDone = [] }) {
  const big = scoredPRs(data.prs);
  const hasPR = big.length > 0;
  const counts = data.counts !== false;
  // Plates this workout earned (null: the wallet isn't set up yet, so say nothing)
  const hasPlates = typeof data.plates === 'number';

  // on the way out, what you earned goes into the Club
  const level = counts && data.level;
  const purse = useRef(null);
  const total = (counts && hasPlates ? data.plates : 0) + (level ? level.pay : 0);
  const leave = () => {
    const box = purse.current?.getBoundingClientRect();
    onClose();
    if (total > 0 && box?.width) requestAnimationFrame(() => coinsHome(box, total, () => soundEnabled && playCoin()));
  };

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

  // today's lamp catching
  useEffect(() => {
    if (!soundEnabled) return undefined;
    const ts = [600, 760, 1160].map((ms, i) => setTimeout(() => playWheelClick(i === 2), ms));
    return () => ts.forEach(clearTimeout);
  }, [soundEnabled]);

  useEffect(() => {
    if (!hasPR || !soundEnabled) return undefined;
    const t = setTimeout(playPRFanfare, 420);
    return () => clearTimeout(t);
  }, [hasPR, soundEnabled]);

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 vexel-backdrop-in">
      <div className="absolute inset-0 vexel-complete-backdrop" onClick={leave} />
      <div className="plate fin-card relative w-full max-w-[404px] text-center vexel-complete-card max-h-[calc(100dvh-36px)] flex flex-col">
        <i className="bolt tl" aria-hidden="true" />
        <i className="bolt tr" aria-hidden="true" />
        <i className="bolt bl" aria-hidden="true" />
        <i className="bolt br" aria-hidden="true" />
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 pt-7 pb-4 space-y-4">
          <div>
            <h2 className="w-head !text-[31px] text-balance">{!counts ? 'Too short to count' : hasPR ? `${big.length} new PR${big.length > 1 ? 's' : ''}!` : `${data.name}, done`}</h2>
            <p className="text-[15.5px] font-medium text-zinc-400 mt-1 px-2 text-pretty">
              {!counts ? `It takes ${data.run ? runRule(du) : `${MIN_SETS} sets and ${MIN_MINUTES} minutes`}. It's still in your history.` : hasPR ? data.name : data.next ? `${data.next} is next` : ''}
            </p>
          </div>

          {/* the week's lamps: today's comes on */}
          <div className="fin-lamps" aria-label={counts ? 'Today is lit' : 'Today stays dark'}>
            {week.map((d) => {
              const lit = d.isToday && (counts || !d.done);
              return (
                <span key={d.key} className={d.isToday ? 'now' : ''}>
                  {d.label}
                  <span className={`fin-lamp ${lit && !counts ? 'short' : ''}`}>
                    {lit && <i className="halo" aria-hidden="true" />}
                    <span className={`week-day ${lit ? '' : d.done ? 'done' : d.paused ? 'ice' : d.rest ? 'rest' : ''}`}>{!lit && d.done && <Check className="w-4 h-4 stroke-[3.6]" />}</span>
                    {lit && (
                      <span className="lit">
                        <span className="week-day done">
                          <Check className="w-4 h-4 stroke-[3.6]" />
                        </span>
                      </span>
                    )}
                  </span>
                </span>
              );
            })}
          </div>

          <div className="screen fin-read mx-[5px]">
            {[
              [<Count key="t" to={data.durationSec} duration={1100} delay={350} show={formatDuration} />, 'TIME'],
              ...(data.run
                ? data.run.mi > 0
                  ? [
                      [<Count key="d" to={Math.round(fromMiles(data.run.mi, du) * 100)} duration={900} delay={450} show={(v) => String(Math.round(v) / 100)} />, du === 'km' ? 'KM' : 'MILES'],
                      [paceText(data.run.secs, data.run.mi, du), du === 'km' ? 'A KM' : 'A MILE'],
                    ]
                  : []
                : [
                    [<Count key="s" to={data.sets} duration={900} delay={450} />, 'SETS'],
                    [<Count key="v" to={data.volume} duration={1300} delay={550} show={shortNum} />, unit.toUpperCase()],
                  ]),
            ].map(([v, l]) => (
              <p key={l}>
                <b>{v}</b>
                <span>{l}</span>
              </p>
            ))}
          </div>

          {hasPR && (
            <div className="screen mx-[5px] px-4 pt-3 pb-1.5 text-left">
              <h3 className="screen-t">NEW ON THE PR BOARD</h3>
              {big.slice(0, 5).map((pr, i) => (
                <div key={pr.exerciseId} className="pr-row vexel-slide-in-left" style={{ animationDelay: `${700 + i * 110}ms` }}>
                  <b>{pr.name}</b>
                  <em>{prFigure(pr, unit).big}</em>
                  <span>{prLabel(pr)}</span>
                  <span>{prFigure(pr, unit).small}</span>
                </div>
              ))}
            </div>
          )}

          {counts && (
            <div className="fin-streak">
              <Flame className={`w-8 h-8 accent-text ${streak > 0 ? 'vexel-flame' : ''}`} />
              <Roll value={streak} from={Math.max(0, streak - 1)} delay={1150} />
              <span className="text-[16px] font-bold">day streak</span>
            </div>
          )}

          {(data.warmupDone || data.cooldownDone) && (
            <p className="text-[14.5px] font-medium text-zinc-400">{[data.warmupDone && 'Warmed up', data.cooldownDone && 'cooled down'].filter(Boolean).join(' and ').replace(/^./, (c) => c.toUpperCase())}. Good.</p>
          )}

          {hasPlates && counts && (
            <div className={`${fire ? 'pt-3' : ''} flex justify-center vexel-pop-in`} style={{ animationDelay: '1000ms' }}>
              {data.plates > 0 ? (
                <span ref={purse} className="vexel-plates-fire">
                  <span className={`vexel-plates-earned${fire ? ' fire' : ''}`} aria-label={`Plus ${data.plates} Plates`}>
                    <span className="ic" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PLATE_SVG }} />+<Count to={hasPlates ? data.plates : 0} duration={900} delay={1150} /> Plates
                  </span>
                  {fire && (
                    <span className="vexel-plates-flames" aria-hidden="true">
                      {[0, 1, 2, 3, 4].map((i) => (
                        <i key={i} style={{ left: `${12 + i * 19}%`, animationDelay: `${1900 + i * 90}ms, ${2300 + i * 130}ms` }} />
                      ))}
                    </span>
                  )}
                </span>
              ) : (
                <span className="vexel-plates-earned zero">
                  <span className="ic" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PLATE_SVG }} />
                  Today’s Plates are already in
                </span>
              )}
            </div>
          )}
          {fire && (
            <p className="w-note vexel-pop-in" style={{ animationDelay: '1850ms' }}>
              Streak bonus
            </p>
          )}

          {level && (
            <div ref={data.plates > 0 ? null : purse} className="vexel-quest-done vexel-slide-in-left text-left" style={{ animationDelay: '1200ms' }}>
              <ChevronsUp className="w-5 h-5 text-amber-400 flex-shrink-0" strokeWidth={2.4} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13.5px] font-medium text-zinc-400 truncate">{data.name}</span>
                <span className="block text-[15px] font-bold text-zinc-100 truncate">
                  Level {level.level}, {level.name}
                </span>
              </span>
              <span className="vexel-quest-done-r">
                +{level.pay}
                <span className="ic" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PLATE_SVG }} />
              </span>
            </div>
          )}

          {questsDone.length > 0 && (
            <div className="space-y-1.5 text-left">
              {questsDone.slice(0, 3).map((q, i) => (
                <div key={q.key} className="vexel-quest-done vexel-slide-in-left" style={{ animationDelay: `${1250 + i * 150}ms` }}>
                  <Trophy className="w-5 h-5 text-amber-400 flex-shrink-0" strokeWidth={2.2} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-medium text-zinc-400">{q.kind ? 'Quest done' : 'Milestone'}</span>
                    <span className="block text-[15px] font-bold text-zinc-100 truncate">{q.title}</span>
                  </span>
                  <span className="vexel-quest-done-r">
                    +{q.reward}
                    <span className="ic" aria-hidden="true" dangerouslySetInnerHTML={{ __html: PLATE_SVG }} />
                  </span>
                </div>
              ))}
              <p className="text-[13.5px] text-zinc-400 text-center pt-0.5 vexel-pop-in" style={{ animationDelay: `${1400 + Math.min(3, questsDone.length) * 150}ms` }}>
                Claim {questsDone.length === 1 ? 'it' : 'them'} in the Club
              </p>
            </div>
          )}
        </div>
        <div className="px-6 pb-8 pt-2">
          <button onClick={leave} className="press w-full min-h-[56px] font-extrabold text-[17px] flex items-center justify-center gap-2">
            {counts ? 'Nice' : 'Okay'} <ArrowRight className="w-5 h-5" />
            <Haptic />
          </button>
        </div>
      </div>
    </div>
  );
}
