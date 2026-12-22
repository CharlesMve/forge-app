import { useEffect, useMemo, useRef, useState } from 'react';
import { X, Share2, Trophy, Flame, Dumbbell, Calendar as CalendarIcon, Sparkles, Timer } from 'lucide-react';
import { useCountUp } from '../hooks/useCountUp.js';
import { volumeComparison, drawRecapImage } from '../lib/recap.js';
import { formatDuration, getDateKey } from '../lib/utils.js';
import { triggerHaptic, playCelebrationChord } from '../lib/feedback.js';

const OBJECT_EMOJI = { whale: '🐋', semi: '🚛', trex: '🦖', elephant: '🐘', pickup: '🛻', piano: '🎹', bear: '🐻' };
const SLIDE_MS = 5500;

const hoursLabel = (sec) => (sec >= 3600 ? `${Math.floor(sec / 3600)}h ${Math.round((sec % 3600) / 60)}m` : `${Math.round(sec / 60)}m`);

function Big({ value, suffix = '', delay = 250, format }) {
  const v = useCountUp(value, { duration: 1300, delay });
  return (
    <span className="tabular-nums">
      {format ? format(v) : Math.round(v).toLocaleString()}
      {suffix}
    </span>
  );
}

function MonthDots({ recap }) {
  const days = [];
  const first = recap.start;
  const total = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday-first
  for (let i = 0; i < lead; i++) days.push(null);
  for (let d = 1; d <= total; d++) days.push(getDateKey(new Date(first.getFullYear(), first.getMonth(), d)));
  const trained = new Set(recap.dayKeys);
  return (
    <div className="grid grid-cols-7 gap-1.5 w-full max-w-[300px] mx-auto">
      {days.map((k, i) =>
        k ? (
          <span
            key={k}
            className={`aspect-square rounded-[7px] forge-cascade ${trained.has(k) ? 'forge-recap-dot-on' : 'forge-recap-dot'}`}
            style={{ animationDelay: `${300 + i * 22}ms` }}
          />
        ) : (
          <span key={`e${i}`} />
        )
      )}
    </div>
  );
}

// ============================================================================
// MONTHLY RECAP (story-style, tap through)
// ============================================================================
export function MonthlyRecap({ recap, league, name, unit, accent, soft, soundEnabled, onClose, showToast }) {
  const [idx, setIdx] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [imageUrl, setImageUrl] = useState(null); // fallback when the share sheet isn't available
  useEffect(() => () => imageUrl && URL.revokeObjectURL(imageUrl), [imageUrl]);
  const timerRef = useRef(null);
  const cmp = volumeComparison(recap.volume, unit);

  const slides = useMemo(() => {
    const s = ['intro', 'showup', 'volume', 'prs', 'favorites'];
    if (league) s.push('league');
    s.push('summary');
    return s;
  }, [league]);
  const slide = slides[idx];
  const isLast = idx === slides.length - 1;

  // Hold anywhere to pause (like stories)
  const [paused, setPaused] = useState(false);
  const elapsedRef = useRef(0);
  const startRef = useRef(Date.now());
  const holdRef = useRef({ timer: null, held: false });

  useEffect(() => {
    elapsedRef.current = 0;
  }, [idx]);

  useEffect(() => {
    if (isLast && soundEnabled) playCelebrationChord();
  }, [isLast, soundEnabled]);

  useEffect(() => {
    clearTimeout(timerRef.current);
    if (isLast) return undefined;
    if (paused) {
      elapsedRef.current += Date.now() - startRef.current;
      return undefined;
    }
    startRef.current = Date.now();
    timerRef.current = setTimeout(
      () => setIdx((i) => Math.min(i + 1, slides.length - 1)),
      Math.max(250, SLIDE_MS - elapsedRef.current)
    );
    return () => clearTimeout(timerRef.current);
  }, [idx, isLast, paused, slides.length]);

  const go = (d) => {
    triggerHaptic(6);
    setIdx((i) => Math.max(0, Math.min(slides.length - 1, i + d)));
  };

  const holdHandlers = (dir) => ({
    onPointerDown: () => {
      holdRef.current.held = false;
      clearTimeout(holdRef.current.timer);
      holdRef.current.timer = setTimeout(() => {
        holdRef.current.held = true;
        setPaused(true);
      }, 220);
    },
    onPointerUp: () => clearTimeout(holdRef.current.timer),
    onPointerLeave: () => {
      clearTimeout(holdRef.current.timer);
      if (holdRef.current.held) setPaused(false);
    },
    onPointerCancel: () => {
      clearTimeout(holdRef.current.timer);
      setPaused(false);
    },
    onClick: () => {
      if (holdRef.current.held) {
        holdRef.current.held = false;
        setPaused(false);
        return;
      }
      go(dir);
    },
    onContextMenu: (e) => e.preventDefault(),
  });

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const blob = await drawRecapImage(recap, { accent, soft, name, unit, league, light: document.querySelector('.forge-light') !== null });
      const file = new File([blob], `forge-${recap.monthKey}-recap.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: `My ${recap.name} in FORGE` });
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }
      // No share sheet here: show the image so it can be saved with a long-press / right-click
      setImageUrl(URL.createObjectURL(blob));
    } catch (err) {
      if (err?.name !== 'AbortError') showToast('Couldn’t make the image');
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[76] forge-recap forge-backdrop-in" role="dialog" aria-label={`${recap.name} recap`}>
      <div className="forge-recap-bg" />
      <div className="relative z-[1] h-full w-full max-w-[480px] mx-auto flex flex-col">
        {/* Story progress */}
        <div className="px-4 flex gap-1.5" style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 10px), 16px)' }}>
          {slides.map((s, i) => (
            <span key={s} className="flex-1 h-[3px] rounded-full bg-white/25 overflow-hidden">
              <span
                key={i === idx ? `run-${idx}` : 'still'}
                className={`block h-full bg-white rounded-full ${i === idx && !isLast ? 'forge-story-run' : ''}`}
                style={{
                  width: i < idx || (i === idx && isLast) ? '100%' : i === idx ? undefined : '0%',
                  animationDuration: `${SLIDE_MS}ms`,
                  animationPlayState: paused ? 'paused' : 'running',
                }}
              />
            </span>
          ))}
        </div>
        <div className="px-4 pt-3 flex items-center justify-between">
          <p className="text-[13px] font-bold text-white/80 tracking-wide">FORGE · {recap.label.toUpperCase()}</p>
          <button onClick={onClose} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-white/90" aria-label="Close recap">
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Tap zones */}
        {!isLast && (
          <>
            <button className="absolute left-0 top-24 bottom-0 w-[35%] z-[2] select-none" style={{ WebkitTouchCallout: 'none' }} {...holdHandlers(-1)} aria-label="Previous" />
            <button className="absolute right-0 top-24 bottom-0 w-[65%] z-[2] select-none" style={{ WebkitTouchCallout: 'none' }} {...holdHandlers(1)} aria-label="Next" />
          </>
        )}

        <div key={slide} className="flex-1 flex flex-col justify-center px-7 pb-16 text-white">
          {slide === 'intro' && (
            <div className="space-y-5">
              <Sparkles className="w-10 h-10 forge-pop-in" />
              <p className="text-[19px] font-semibold text-white/80 forge-pop-in" style={{ animationDelay: '120ms' }}>
                Your month in review
              </p>
              <h1 className="text-[64px] font-black leading-[0.95] tracking-tight forge-pop-in" style={{ animationDelay: '220ms' }}>
                {recap.name}
              </h1>
              <p className="text-[19px] text-white/80 forge-pop-in" style={{ animationDelay: '380ms' }}>
                {recap.sessions} workouts. {hoursLabel(recap.totalSec)} under the bar. Let&apos;s look back.
              </p>
            </div>
          )}

          {slide === 'showup' && (
            <div className="space-y-6 text-center">
              <p className="text-[18px] font-semibold text-white/80 forge-pop-in">You showed up</p>
              <p className="text-[96px] font-black leading-none forge-pop-in" style={{ animationDelay: '100ms' }}>
                <Big value={recap.days} />
              </p>
              <p className="text-[20px] font-bold forge-pop-in" style={{ animationDelay: '180ms' }}>
                days this month
              </p>
              <MonthDots recap={recap} />
              <p className="text-[16px] text-white/85 forge-pop-in" style={{ animationDelay: '700ms' }}>
                {recap.weeks > 0 ? `You hit your weekly goal ${recap.weeksHit} of ${recap.weeks} weeks.` : ''}
                {recap.sessionsChange !== null && recap.sessionsChange !== 0
                  ? ` ${recap.sessionsChange > 0 ? '+' : ''}${recap.sessionsChange} workouts vs last month.`
                  : ''}
              </p>
            </div>
          )}

          {slide === 'volume' && (
            <div className="space-y-5 text-center">
              <p className="text-[18px] font-semibold text-white/80 forge-pop-in">Total weight moved</p>
              <p className="text-[64px] font-black leading-none forge-pop-in" style={{ animationDelay: '100ms' }}>
                <Big value={recap.volume} />
                <span className="text-[24px] font-bold text-white/80"> {unit}</span>
              </p>
              {cmp && (
                <div className="forge-pop-in space-y-2" style={{ animationDelay: '900ms' }}>
                  <p className="text-[64px] leading-none forge-float">{OBJECT_EMOJI[cmp.key] || '🏋️'}</p>
                  <p className="text-[22px] font-bold">
                    That&apos;s {cmp.count} {cmp.name}.
                  </p>
                </div>
              )}
              {recap.volumeChangePct !== null && (
                <p className="text-[16px] text-white/85 forge-pop-in" style={{ animationDelay: '1100ms' }}>
                  {recap.volumeChangePct >= 0 ? `Up ${recap.volumeChangePct}%` : `Down ${-recap.volumeChangePct}%`} from last month.
                </p>
              )}
            </div>
          )}

          {slide === 'prs' && (
            <div className="space-y-5 text-center">
              <Trophy className="w-14 h-14 mx-auto text-amber-300 forge-badge-in" />
              <p className="text-[18px] font-semibold text-white/80 forge-pop-in">Personal records</p>
              <p className="text-[96px] font-black leading-none forge-pop-in" style={{ animationDelay: '120ms' }}>
                <Big value={recap.prCount} />
              </p>
              {recap.topGain ? (
                <div className="forge-pop-in space-y-1" style={{ animationDelay: '600ms' }}>
                  <p className="text-[16px] text-white/80">Biggest jump</p>
                  <p className="text-[24px] font-extrabold leading-tight">{recap.topGain.name}</p>
                  <p className="text-[18px] font-bold text-amber-300">
                    +{recap.topGain.gain} {unit} · {recap.topGain.from} → {recap.topGain.to} est. 1RM
                  </p>
                </div>
              ) : (
                recap.topLift && (
                  <div className="forge-pop-in space-y-1" style={{ animationDelay: '600ms' }}>
                    <p className="text-[16px] text-white/80">Strongest lift</p>
                    <p className="text-[24px] font-extrabold leading-tight">{recap.topLift.name}</p>
                    <p className="text-[18px] font-bold text-amber-300">
                      {recap.topLift.e1rm} {unit} est. 1RM
                    </p>
                  </div>
                )
              )}
            </div>
          )}

          {slide === 'favorites' && (
            <div className="space-y-3">
              <p className="text-[18px] font-semibold text-white/80 forge-pop-in">Your month, in favorites</p>
              {[
                recap.favorite && { icon: Dumbbell, label: 'Most-trained lift', value: recap.favorite.name, sub: `${recap.favorite.sets} working sets` },
                recap.topMuscle && { icon: Flame, label: 'Top muscle group', value: recap.topMuscle.name, sub: `${recap.topMuscle.sets} sets` },
                { icon: CalendarIcon, label: 'Go-to day', value: recap.bestDay, sub: 'when you trained most' },
                recap.longest && { icon: Timer, label: 'Longest session', value: formatDuration(recap.longest.sec), sub: recap.longest.name },
              ]
                .filter(Boolean)
                .map((f, i) => {
                  const Icon = f.icon;
                  return (
                    <div key={f.label} className="forge-recap-tile rounded-[22px] px-4 py-3.5 flex items-center gap-3.5 forge-slide-in-left" style={{ animationDelay: `${150 + i * 140}ms` }}>
                      <span className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center flex-shrink-0">
                        <Icon className="w-5 h-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[13px] text-white/75">{f.label}</span>
                        <span className="block text-[18px] font-extrabold truncate">{f.value}</span>
                        <span className="block text-[13px] text-white/75 truncate">{f.sub}</span>
                      </span>
                    </div>
                  );
                })}
            </div>
          )}

          {slide === 'league' && (
            <div className="space-y-3 text-center">
              <div className="text-[70px] leading-none forge-pop-in">{league.won ? '👑' : league.best === 2 ? '🥈' : league.best === 3 ? '🥉' : '⚔️'}</div>
              <p className="text-[18px] font-semibold text-white/80 forge-pop-in">In the squad league</p>
              <p className="text-[76px] font-black tracking-tight leading-none tabular-nums forge-pop-in" style={{ animationDelay: '150ms' }}>
                {league.won || league.pts}
              </p>
              <p className="text-[18px] font-bold forge-pop-in" style={{ animationDelay: '260ms' }}>
                {league.won ? `of ${league.weeks} week${league.weeks === 1 ? '' : 's'} won` : `points, best finish ${['', '1st', '2nd', '3rd', '4th', '5th'][league.best] || league.best}`}
              </p>
              <p className="text-[15px] text-white/75 forge-pop-in" style={{ animationDelay: '400ms' }}>
                {league.won > league.weeks / 2 ? 'You owned the month.' : league.won ? 'More where that came from.' : 'Next month has your name on it.'}
              </p>
            </div>
          )}

          {slide === 'summary' && (
            <div className="space-y-4">
              <p className="text-[15px] font-bold text-white/80 forge-pop-in">{name || 'Athlete'} · {recap.label}</p>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  ['Workouts', recap.sessions],
                  ['Days trained', recap.days],
                  [`Volume (${unit})`, recap.volume >= 10000 ? `${(recap.volume / 1000).toFixed(1)}k` : recap.volume.toLocaleString()],
                  ['PRs', recap.prCount],
                  ['Working sets', recap.sets],
                  ['Time lifting', hoursLabel(recap.totalSec)],
                ].map(([label, value], i) => (
                  <div key={label} className="forge-recap-tile rounded-[20px] px-4 py-3 forge-pop-in" style={{ animationDelay: `${i * 70}ms` }}>
                    <p className="text-[12px] font-semibold text-white/70">{label}</p>
                    <p className="text-[26px] font-black leading-tight tabular-nums">{value}</p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2.5 pt-2 forge-pop-in" style={{ animationDelay: '500ms' }}>
                <button
                  onClick={share}
                  disabled={sharing}
                  className="min-h-[54px] rounded-2xl bg-white text-zinc-950 font-bold text-base flex items-center justify-center gap-2 forge-tap disabled:opacity-60"
                >
                  <Share2 className="w-5 h-5" /> {sharing ? 'Making…' : 'Share'}
                </button>
                <button onClick={onClose} className="min-h-[54px] rounded-2xl bg-white/15 text-white font-bold text-base forge-tap">
                  Done
                </button>
              </div>
              <button onClick={() => go(-(slides.length - 1))} className="w-full min-h-[40px] text-sm font-semibold text-white/75">
                Watch again
              </button>
            </div>
          )}
        </div>
      </div>
      {imageUrl && (
        <div className="absolute inset-0 z-[5] bg-black/85 backdrop-blur-md flex flex-col items-center justify-center gap-4 p-6 forge-backdrop-in" onClick={() => setImageUrl(null)}>
          <img
            src={imageUrl}
            alt={`${recap.name} recap`}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[72dvh] w-auto max-w-full rounded-[22px] shadow-2xl forge-pop-in"
          />
          <button onClick={() => setImageUrl(null)} className="min-h-[48px] px-8 rounded-2xl bg-white/15 text-white font-bold forge-tap">
            Close
          </button>
        </div>
      )}
    </div>
  );
}
