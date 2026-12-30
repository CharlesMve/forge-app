import { useEffect, useMemo, useState } from 'react';
import { triggerHaptic } from '../lib/feedback.js';
import { SparkBurst } from './fx.jsx';
import { FaceIcon } from './FaceIcon.jsx';
import { Pics } from './DayIcon.jsx';

export const CHEERS = [
  { emoji: '🔥', name: 'a flame', text: 'is fired up for you' },
  { emoji: '💪', name: 'a flex', text: 'says keep pushing' },
  { emoji: '👏', name: 'a clap', text: 'is cheering you on' },
];

// A squad member's session counts as live if they updated it in the last 3 hours
export const isLive = (live) => Boolean(live?.active && Date.now() - (Number(live.updatedAt) || 0) < 3 * 3600 * 1000);

const useMinuteTick = () => {
  const [, setT] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => setT((t) => t + 1), 30000);
    return () => clearInterval(iv);
  }, []);
};

// ============================================================================
// LIVE: "Jordan is training right now" + one-tap cheers
// ============================================================================
export function LiveTrainingCard({ people, onCheer, compact = false }) {
  useMinuteTick();
  const [sent, setSent] = useState({}); // `${uid}-${emoji}` -> timestamp (brief cooldown + burst)

  if (people.length === 0) return null;

  return (
    <div className="space-y-2.5">
      {people.map((p) => {
        const live = p.live || {};
        const mins = Math.max(0, Math.round((Date.now() - (Number(live.startedAt) || Date.now())) / 60000));
        const pct = live.setsTotal > 0 ? Math.round((live.setsDone / live.setsTotal) * 100) : 0;
        return (
          <section key={p.uid} className="plate live space-y-3.5 vexel-pop-in">
            <i className="bolt tl" aria-hidden="true" />
            <i className="bolt tr" aria-hidden="true" />
            <div className="flex items-center gap-3">
              <FaceIcon uid={p.uid} name={p.name} color={p.avatarColor} className="w-11 h-11 text-sm" />
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold text-zinc-100 truncate">
                  {p.name} is training{compact ? '' : ' right now'}
                </p>
                <p className="text-[14px] font-medium text-zinc-400 truncate">
                  {live.name || 'Workout'}{live.setsTotal > 0 ? `, set ${live.setsDone || 0} of ${live.setsTotal}` : ''}, {mins} min
                </p>
              </div>
              <span className="live-lamp">LIVE</span>
            </div>
            {live.setsTotal > 0 && (
              <div className="vexel-progress-track">
                <div className="vexel-progress-fill" style={{ width: `${Math.max(pct, 3)}%` }} />
              </div>
            )}
            <div className="grid grid-cols-3 gap-2">
              {CHEERS.map((c) => {
                const key = `${p.uid}-${c.emoji}`;
                const justSent = sent[key] && Date.now() - sent[key] < 1200;
                return (
                  <button
                    key={c.emoji}
                    onClick={() => {
                      if (justSent) return;
                      triggerHaptic(10);
                      setSent((s) => ({ ...s, [key]: Date.now() }));
                      setTimeout(() => setSent((s) => ({ ...s })), 1250);
                      onCheer(p, c);
                    }}
                    className="press steel min-h-[46px] text-[22px] flex items-center justify-center"
                    aria-label={`Send ${p.name} ${c.name}`}
                  >
                    <span key={justSent ? `on-${sent[key]}` : 'off'} className={justSent ? 'vexel-icon-bounce' : ''}>
                      <Pics>{c.emoji}</Pics>
                    </span>
                    {justSent && <SparkBurst key={sent[key]} count={9} radius={28} />}
                    {justSent && (
                      <span key={`f-${sent[key]}`} className="vexel-emoji-fly" aria-hidden="true">
                        <Pics>{c.emoji}</Pics>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ============================================================================
// INCOMING CHEER: emoji rain + glass banner (shows even mid-workout)
// ============================================================================
export function CheerOverlay({ cheer }) {
  const drops = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        id: i,
        left: `${6 + Math.random() * 88}%`,
        delay: `${Math.round(Math.random() * 500)}ms`,
        dur: `${1.6 + Math.random() * 0.9}s`,
        size: `${26 + Math.round(Math.random() * 22)}px`,
        drift: `${Math.round(Math.random() * 80 - 40)}px`,
      })),
    []
  );
  return (
    <div className="fixed inset-0 z-[73] pointer-events-none overflow-hidden" aria-live="polite">
      {drops.map((d) => (
        <span
          key={d.id}
          className="vexel-emoji-rain"
          style={{ left: d.left, animationDelay: d.delay, animationDuration: d.dur, fontSize: d.size, '--drift': d.drift }}
        >
          <Pics>{cheer.emoji}</Pics>
        </span>
      ))}
      <div className="absolute inset-x-0 flex justify-center" style={{ top: 'max(calc(env(safe-area-inset-top, 0px) + 64px), 72px)' }}>
        <div className="glass vexel-cheer-banner rounded-full pl-2 pr-5 py-2 flex items-center gap-2.5">
          <span className="text-[30px] leading-none vexel-icon-bounce"><Pics>{cheer.emoji}</Pics></span>
          <span className="text-[15px] font-bold" data-ink="free">
            {cheer.fromName} <span className="font-semibold">{cheer.text}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
