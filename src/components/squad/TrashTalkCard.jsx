import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { AVATAR_COLORS } from '../../constants.js';
import { triggerHaptic } from '../../lib/feedback.js';
import { useSticky, FOREVER } from '../../hooks/useSticky.js';
import { TALK_MODES, TALK_LIMIT, generateLine, talkMode, talkAction, talkDone, limitGroup, formatCountdown } from '../../lib/trashTalk.js';

const initials = (n) => String(n || 'A').replace(' (Demo)', '').slice(0, 2).toUpperCase();
const firstName = (n) => String(n || '').replace(' (Demo)', '').split(' ')[0];

// Ticks so the "back in" countdown stays honest
const useNow = (ms = 20000) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const iv = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(iv);
  }, [ms]);
  return now;
};

// ============================================================================
// TALK THAT TALK: pick what kind of message (nudge, flex, taunt, roast, hype).
// The actual line stays a surprise until it lands: no preview, no rerolls.
// ============================================================================
export function TrashTalkCard({ rivals, buildContext, recentTids, limits, onSend, hasSquad }) {
  const [savedMode, setMode] = useSticky('talk-mode', 'taunt', { ttl: FOREVER });
  const mode = TALK_MODES.some((m) => m.id === savedMode) ? savedMode : 'taunt';
  const [targetUid, setTargetUid] = useState(rivals[0]?.uid || null);
  const [sent, setSent] = useState(null); // the kind that just went out
  const now = useNow();

  const target = rivals.find((r) => r.uid === targetUid) || rivals[0] || null;
  useEffect(() => {
    if (!rivals.some((r) => r.uid === targetUid)) setTargetUid(rivals[0]?.uid || null);
  }, [rivals, targetUid]);

  const meta = talkMode(mode);
  const group = limitGroup(mode);
  const lim = limits[group];
  const out = lim.left <= 0;

  const send = () => {
    if (!target || sent || out) return;
    const line = generateLine(mode, buildContext(target), { recent: recentTids });
    triggerHaptic([12, 40, 20]);
    setSent(mode);
    onSend({ mode, text: line.text, tid: line.tid, target });
    setTimeout(() => setSent(null), 1300);
  };

  if (!hasSquad || !target) {
    return (
      <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-2">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <MessageCircle className="w-5 h-5 accent-text" /> Talk that Talk
        </h2>
        <p className="text-sm text-zinc-400">Join a Squad first.</p>
      </section>
    );
  }

  const name = firstName(target.name);

  return (
    <section className={`forge-talk forge-talk-${mode} rounded-[24px] p-5 space-y-3.5`} aria-label="Talk that talk">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <MessageCircle className="w-5 h-5 accent-text" /> Talk that Talk
        </h2>
        <span className="flex items-center gap-1.5" aria-label={`${lim.left} of ${TALK_LIMIT} ${group === 'nudge' ? 'nudges' : 'trash talks'} left`}>
          {Array.from({ length: TALK_LIMIT }, (_, i) => (
            <span key={i} className={`forge-talk-pip ${i < lim.left ? 'on' : ''}`} />
          ))}
        </span>
      </div>

      {rivals.length > 1 && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {rivals.map((r) => (
            <button
              key={r.uid}
              onClick={() => {
                triggerHaptic(6);
                setTargetUid(r.uid);
              }}
              className={`forge-talk-target ${r.uid === target.uid ? 'on' : ''}`}
            >
              <span className={`w-6 h-6 rounded-full text-[10px] font-extrabold flex items-center justify-center ${r.avatarColor || AVATAR_COLORS[0]}`}>
                {initials(r.name)}
              </span>
              {firstName(r.name)}
            </button>
          ))}
        </div>
      )}

      {/* What kind (the words stay a surprise) */}
      <div className="forge-talk-kinds" role="radiogroup" aria-label="What to send">
        {TALK_MODES.map((m) => {
          const on = m.id === mode;
          const empty = limits[limitGroup(m.id)].left <= 0;
          return (
            <button
              key={m.id}
              role="radio"
              aria-checked={on}
              onClick={() => {
                triggerHaptic(6);
                setMode(m.id);
                setSent(null);
              }}
              className={`forge-talk-kind ${on ? 'on' : ''} ${empty ? 'empty' : ''}`}
            >
              <span key={on ? 'on' : 'off'} className="forge-talk-kind-emoji" aria-hidden="true">
                {m.emoji}
              </span>
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      <button onClick={send} disabled={out || Boolean(sent)} className={`forge-talk-btn ${out ? 'empty' : ''} ${sent ? 'landed' : ''} forge-tap`}>
        {out ? (
          <span>
            Out of {group === 'nudge' ? 'nudges' : 'trash talk'} · back in {formatCountdown((lim.nextAt || Date.now()) - Math.max(now, Date.now()))}
          </span>
        ) : (
          <>
            <span className="text-[19px] leading-none" aria-hidden="true">
              {meta.emoji}
            </span>
            <span>{sent ? talkDone(sent, name) : talkAction(mode, name)}</span>
          </>
        )}
      </button>
    </section>
  );
}
