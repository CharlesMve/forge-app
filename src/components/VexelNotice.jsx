import { useEffect, useMemo, useRef, useState } from 'react';
import { AVATAR_COLORS } from '../constants.js';
import { triggerHaptic } from '../lib/feedback.js';
import { useFaces } from './FaceIcon.jsx';
import { Pics } from './DayIcon.jsx';

const initials = (n) => String(n || 'A').slice(0, 2).toUpperCase();

// Per-kind look: sticker emoji, colour pair, and the little extra that makes it
// unmistakable (a poke, sparkles, flames, a stamp, sprinkles, emoji rain...)
export const NOTICE_LOOKS = {
  nudge: { emoji: '👉', a: '#22D3EE', b: '#3B82F6', fx: 'poke' },
  flex: { emoji: '💪', a: '#FBBF24', b: '#F97316', fx: 'sparkle' },
  taunt: { emoji: '😈', a: '#A855F7', b: '#E11D48', fx: 'flames' },
  mock: { emoji: '🤡', a: '#A3E635', b: '#10B981', fx: 'stamp', stamp: 'ROASTED' },
  glaze: { emoji: '🍩', a: '#F9A8D4', b: '#C084FC', fx: 'sprinkles' },
  finished: { emoji: '🏁', a: '#F4F4F5', b: '#71717A', fx: 'checker' },
  pr: { emoji: '🏆', a: '#FDE68A', b: '#D97706', fx: 'sparkle' },
  share: { emoji: '📥', a: '#34D399', b: '#3B82F6', fx: 'sparkle' },
  house: { emoji: '🏡', a: '#6EE7B7', b: '#0EA5E9', fx: 'sparkle' },
  rest: { emoji: '⏱️', a: '#60A5FA', b: '#6366F1', fx: 'ring' },
  reminder: { emoji: '🗓️', a: '#38BDF8', b: '#8B5CF6', fx: 'none' },
  duelWin: { emoji: '🏆', a: '#FDE047', b: '#CA8A04', fx: 'sparkle' },
  duelLoss: { emoji: '🪦', a: '#A1A1AA', b: '#3F3F46', fx: 'none' },
  duelMid: { emoji: '📊', a: '#93C5FD', b: '#6366F1', fx: 'none' },
  seasonWin: { emoji: '🏆', a: '#FDE047', b: '#CA8A04', fx: 'sparkle' },
  seasonOver: { emoji: '🏁', a: '#93C5FD', b: '#6366F1', fx: 'none' },
  duelTie: { emoji: '🤝', a: '#93C5FD', b: '#6366F1', fx: 'none' },
  recap: { emoji: '🎞️', a: '#F0ABFC', b: '#6366F1', fx: 'sparkle' },
  removed: { emoji: '🚪', a: '#A1A1AA', b: '#3F3F46', fx: 'none' },
  autoFinished: { emoji: '⏱️', a: '#FBBF24', b: '#F97316', fx: 'ring' },
};

function Effects({ fx, a }) {
  const bits = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ i, x: Math.random() * 100, d: Math.random() * 0.9, r: Math.random() * 360 })), []);
  if (fx === 'sparkle') {
    return (
      <span className="vexel-nfx" aria-hidden="true">
        {bits.slice(0, 8).map((p) => (
          <span key={p.i} className="vexel-nfx-spark" style={{ left: `${p.x}%`, animationDelay: `${p.d}s`, background: a }} />
        ))}
      </span>
    );
  }
  if (fx === 'sprinkles') {
    const colors = ['#F472B6', '#60A5FA', '#FDE047', '#4ADE80', '#C084FC', '#FB923C'];
    return (
      <span className="vexel-nfx" aria-hidden="true">
        {bits.map((p) => (
          <span
            key={p.i}
            className="vexel-nfx-sprinkle"
            style={{ left: `${p.x}%`, animationDelay: `${p.d}s`, background: colors[p.i % colors.length], '--r': `${p.r}deg` }}
          />
        ))}
      </span>
    );
  }
  if (fx === 'rain') {
    return (
      <span className="vexel-nfx" aria-hidden="true">
        {bits.slice(0, 9).map((p) => (
          <span key={p.i} className="vexel-nfx-rain" style={{ left: `${p.x}%`, animationDelay: `${p.d * 1.2}s` }}>
            <Pics>😂</Pics>
          </span>
        ))}
      </span>
    );
  }
  if (fx === 'flames') return <span className="vexel-nfx vexel-nfx-flames" aria-hidden="true" />;
  if (fx === 'checker') return <span className="vexel-nfx vexel-nfx-checker" aria-hidden="true" />;
  if (fx === 'radar') return <span className="vexel-nfx-radar" aria-hidden="true" />;
  return null;
}

// ============================================================================
// IN-APP NOTIFICATION: drops in from the top while the app is open
// ============================================================================
export function VexelNotice({ notice, onDone, onOpen, duration = 5200, inline = false }) {
  const look = NOTICE_LOOKS[notice.kind] || NOTICE_LOOKS.flex;
  const faces = useFaces();
  const [leaving, setLeaving] = useState(false);
  const [dragY, setDragY] = useState(0);
  const drag = useRef(null);
  const paused = useRef(false);

  useEffect(() => {
    if (inline) return undefined;
    triggerHaptic(look.fx === 'shake' ? [20, 40, 20, 40, 30] : look.fx === 'poke' ? [8, 60, 14] : [12, 50, 12]);
    const t = setTimeout(() => {
      if (!paused.current) setLeaving(true);
    }, duration);
    return () => clearTimeout(t);
  }, [notice.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!leaving) return undefined;
    const t = setTimeout(onDone, 320);
    return () => clearTimeout(t);
  }, [leaving, onDone]);

  const onPointerDown = (e) => {
    drag.current = { y: e.clientY, moved: false };
    paused.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const dy = e.clientY - drag.current.y;
    if (Math.abs(dy) > 6) drag.current.moved = true;
    setDragY(Math.min(24, dy));
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    const { moved } = drag.current;
    drag.current = null;
    paused.current = false;
    if (dragY < -28) {
      setLeaving(true);
      return;
    }
    setDragY(0);
    if (!moved) {
      triggerHaptic(8);
      onOpen?.(notice);
      setLeaving(true);
    }
  };

  return (
    <div
      className={inline ? 'vexel-notice-inline' : 'vexel-notice-wrap'}
      style={inline ? undefined : { paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 8px), 12px)' }}
    >
      <div
        role="status"
        aria-live="polite"
        className={`vexel-notice vexel-fx-${look.fx} ${leaving ? 'out' : ''}`}
        style={{ '--na': look.a, '--nb': look.b, transform: dragY ? `translateY(${dragY}px)` : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <Effects fx={look.fx} a={look.a} />
        <span className="vexel-notice-sticker" aria-hidden="true">
          <span className="vexel-notice-emoji"><Pics>{notice.emoji || look.emoji}</Pics></span>
        </span>
        <span className="min-w-0 flex-1 relative">
          <span className="vexel-notice-title"><Pics>{notice.title}</Pics></span>
          {notice.body && <span className="vexel-notice-body"><Pics>{notice.body}</Pics></span>}
        </span>
        {look.stamp ? (
          <span className="vexel-notice-stamp" aria-hidden="true">{look.stamp}</span>
        ) : notice.fromName ? (
          <span
            className={`vexel-notice-avatar ${notice.avatarColor || AVATAR_COLORS[0]}`}
            aria-hidden="true"
          >
            {notice.fromUid && faces[notice.fromUid] ? (
              <span className="vexel-face rounded-full">
                <img src={faces[notice.fromUid]} alt="" draggable={false} />
              </span>
            ) : (
              initials(notice.fromName)
            )}
          </span>
        ) : null}
        {!inline && <span className="vexel-notice-timer" style={{ animationDuration: `${duration}ms` }} />}
      </div>
    </div>
  );
}
