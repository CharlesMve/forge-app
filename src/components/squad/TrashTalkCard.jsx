import { useEffect, useState } from 'react';
import { triggerHaptic } from '../../lib/feedback.js';
import { useSticky, FOREVER } from '../../hooks/useSticky.js';
import { TALK_MODES, TALK_LIMIT, generateLine, talkMode, talkAction, talkDone, limitGroup, formatCountdown } from '../../lib/trashTalk.js';
import { FaceIcon } from '../FaceIcon.jsx';
import { Pics } from '../DayIcon.jsx';

const firstName = (n) => String(n || '').split(' ')[0];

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
// TALK THAT TALK: the gym's old intercom. Pick who, push in what kind of message.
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

  if (!hasSquad || !target) return null;

  const name = firstName(target.name);

  return (
    <section className={`plate talk talk-${mode} space-y-3.5`} aria-label="Talk that talk">
      <i className="bolt tl" aria-hidden="true" />
      <i className="bolt tr" aria-hidden="true" />
      <i className="bolt bl" aria-hidden="true" />
      <i className="bolt br" aria-hidden="true" />
      <div className="flex items-center justify-between">
        <h2 className="text-[19px] font-extrabold tracking-tight">Talk that Talk</h2>
        <span className="talk-grille" aria-hidden="true" />
        <span className="talk-pips" aria-label={`${lim.left} of ${TALK_LIMIT} ${group === 'nudge' ? 'nudges' : 'trash talks'} left`}>
          {Array.from({ length: TALK_LIMIT }, (_, i) => (
            <span key={i} className={`talk-pip ${i < lim.left ? 'on' : ''}`} />
          ))}
        </span>
      </div>

      {rivals.length > 1 && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 py-1">
          {rivals.map((r) => (
            <button
              key={r.uid}
              onClick={() => {
                triggerHaptic(6);
                setTargetUid(r.uid);
              }}
              className={`chip ${r.uid === target.uid ? 'on' : ''}`}
            >
              <FaceIcon uid={r.uid} name={r.name} color={r.avatarColor} className="w-[30px] h-[30px] text-[11px] font-extrabold" square />
              {firstName(r.name)}
            </button>
          ))}
        </div>
      )}

      {/* What kind (the words stay a surprise) */}
      <div className="talk-kinds" role="radiogroup" aria-label="What to send">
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
              className={`talk-kind ${on ? 'on' : ''} ${empty ? 'empty' : ''}`}
            >
              <i aria-hidden="true"><Pics>{m.emoji}</Pics></i>
              <span>{m.label}</span>
            </button>
          );
        })}
      </div>

      <button onClick={send} disabled={out || Boolean(sent)} className={`press talk-btn ${out ? 'empty' : ''} ${sent ? 'landed' : ''}`} style={{ opacity: 1 }}>
        {out ? (
          <span>
            Out of {group === 'nudge' ? 'nudges' : 'trash talk'}, back in {formatCountdown((lim.nextAt || Date.now()) - Math.max(now, Date.now()))}
          </span>
        ) : (
          <>
            <span className="text-[19px] leading-none" aria-hidden="true">
              <Pics>{meta.emoji}</Pics>
            </span>
            <span>{sent ? talkDone(sent, name) : talkAction(mode, name)}</span>
          </>
        )}
      </button>
    </section>
  );
}
