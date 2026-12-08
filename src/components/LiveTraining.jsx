import { useEffect, useMemo, useState } from 'react';
import { AVATAR_COLORS } from '../constants.js';
import { triggerHaptic } from '../lib/feedback.js';
import { SparkBurst } from './fx.jsx';

export const CHEERS = [
  { emoji: '🔥', text: 'is fired up for you' },
  { emoji: '💪', text: 'says keep pushing' },
  { emoji: '👏', text: 'is cheering you on' },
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
          <section key={p.uid} className="forge-live-card rounded-[24px] p-4 space-y-3 forge-pop-in">
            <div className="flex items-center gap-3">
              <div className={`relative w-11 h-11 rounded-full font-bold text-sm flex items-center justify-center flex-shrink-0 ${p.avatarColor || AVATAR_COLORS[0]}`}>
                {(p.name || 'A').slice(0, 2).toUpperCase()}
                <span className="forge-live-badge">LIVE</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold text-zinc-100 truncate">
                  {p.name} is training{compact ? '' : ' right now'}
                </p>
                <p className="text-[13px] text-zinc-400 truncate">
                  {live.name || 'Workout'} · set {live.setsDone || 0}/{live.setsTotal || 0} · {mins}m
                </p>
              </div>
            </div>
            <div className="forge-progress-track">
              <div className="forge-progress-fill" style={{ width: `${Math.max(pct, 3)}%` }} />
            </div>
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
                    className={`relative min-h-[46px] rounded-2xl text-[22px] flex items-center justify-center forge-tap ${
                      justSent ? 'accent-muted-bg' : 'bg-[#1C1C21]'
                    }`}
                    aria-label={`Send ${c.emoji}`}
                  >
                    <span key={justSent ? `on-${sent[key]}` : 'off'} className={justSent ? 'forge-icon-bounce' : ''}>
                      {c.emoji}
                    </span>
                    {justSent && <SparkBurst key={sent[key]} count={9} radius={28} />}
                    {justSent && (
                      <span key={`f-${sent[key]}`} className="forge-emoji-fly" aria-hidden="true">
                        {c.emoji}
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
          className="forge-emoji-rain"
          style={{ left: d.left, animationDelay: d.delay, animationDuration: d.dur, fontSize: d.size, '--drift': d.drift }}
        >
          {cheer.emoji}
        </span>
      ))}
      <div className="absolute inset-x-0 flex justify-center" style={{ top: 'max(calc(env(safe-area-inset-top, 0px) + 64px), 72px)' }}>
        <div className="glass forge-cheer-banner rounded-full pl-2 pr-5 py-2 flex items-center gap-2.5">
          <span className="text-[30px] leading-none forge-icon-bounce">{cheer.emoji}</span>
          <span className="text-[15px] font-bold text-zinc-100">
            {cheer.fromName} <span className="font-semibold text-zinc-300">{cheer.text}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
