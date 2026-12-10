import { useEffect, useState } from 'react';
import { AVATAR_COLORS } from '../../constants.js';
import { talkMode } from '../../lib/trashTalk.js';
import { SparkBurst } from '../fx.jsx';

const initials = (n) => String(n || 'A').replace(' (Demo)', '').slice(0, 2).toUpperCase();
const firstName = (n) => String(n || '').replace(' (Demo)', '').split(' ')[0];
const PAGE = 8;

export const timeAgo = (iso, now = Date.now()) => {
  const t = new Date(iso || 0).getTime();
  if (!t) return '';
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(t).toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const JOKE_REACTIONS = [
  { key: 'laugh', emoji: '😂', label: 'Laugh' },
  { key: 'skull', emoji: '💀', label: 'Dead' },
];
const WORKOUT_REACTIONS = [
  { key: 'fire', emoji: '🔥', label: 'Fire' },
  { key: 'fist', emoji: '💪', label: 'Strong' },
  { key: 'trophy', emoji: '🏆', label: 'Trophy' },
];

const kindOf = (item) => {
  if (item.type === 'talk') return item.mode || 'flex';
  if (item.type === 'nudge') return 'nudge';
  if (item.type === 'stakes' || item.type === 'stakesPick') return 'stakes';
  return 'workout';
};

function Reactions({ item, me, people, onReact, list, invite }) {
  return (
    <div className="flex items-center gap-2 pt-1 flex-wrap">
      {list.map(({ key, emoji, label }) => {
        const who = item.reactions?.[key] || [];
        const active = me && who.includes(me);
        const names = who.map((uid) => (uid === me ? 'you' : firstName(people[uid]?.name) || 'someone'));
        return (
          <button
            key={key}
            onClick={() => onReact(item, key)}
            aria-pressed={active}
            aria-label={`${label}${who.length ? `, ${names.join(', ')}` : ''}`}
            className={`forge-react ${active ? 'on' : ''} ${invite && !who.length ? 'invite' : ''}`}
          >
            <span className="forge-react-emoji">{emoji}</span>
            {who.length > 0 && <span className="tabular-nums">{who.length}</span>}
            {active && (
              <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <SparkBurst count={8} radius={22} size={4} color="var(--ta)" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// ============================================================================
// ACTIVITY FEED: workouts, nudges, trash talk and stakes, with reactions.
// Eight at a time; "Show more" reveals the next eight.
// ============================================================================
export function SquadFeed({ items, me, people, onReact, highlightId }) {
  const [shown, setShown] = useState(PAGE);
  const now = Date.now();

  // Opening a notification for an older item: page far enough to show it
  useEffect(() => {
    if (!highlightId) return;
    const idx = items.findIndex((f) => f.id === highlightId);
    if (idx >= shown) setShown(Math.ceil((idx + 1) / PAGE) * PAGE);
  }, [highlightId, items, shown]);

  if (!items.length) {
    return (
      <div className="forge-feed-empty rounded-[24px] p-6 text-center">
        <p className="text-[28px]" aria-hidden="true">🦗</p>
        <p className="text-sm text-zinc-400 mt-1">Quiet in here.</p>
      </div>
    );
  }

  const nameOf = (uid, fallback) => (uid === me ? 'you' : firstName(people[uid]?.name || fallback || 'them'));

  return (
    <div className="space-y-3">
      {items.slice(0, shown).map((item, idx) => {
        const kind = kindOf(item);
        const mine = item.uid === me;
        const sender = people[item.uid] || { name: item.userName, avatarColor: item.avatarColor };
        const toMe = item.toUid ? item.toUid === me : !mine;
        const isWorkout = kind === 'workout';
        const isPick = item.type === 'stakesPick';
        const pickedFor = isPick
          ? (item.toUids || []).length > 2
            ? (item.toUids || []).includes(me)
              ? `You and ${(item.toUids || []).length - 1} others`
              : 'The rest of the squad'
            : (item.toUids || []).map((u) => nameOf(u)).join(' & ')
          : '';
        const target = item.toUid ? nameOf(item.toUid, item.toName) : '';

        let title;
        let body;
        if (isWorkout) {
          title = `🏁 ${item.title || 'Finished a workout'}`;
          body = item.summary;
        } else if (kind === 'stakes') {
          title = isPick ? '🎲 Punishment picked' : '🎲 Stakes idea';
          const who = pickedFor === 'you' ? 'You' : pickedFor.replace(/^you\b/, 'You');
          const verb = pickedFor === 'you' || / & | others$/.test(pickedFor) ? 'have' : 'has';
          body = isPick ? `${who} ${verb} to: “${item.text}”` : `Loser has to: “${item.text}”`;
        } else {
          const m = talkMode(kind);
          title = `${m.emoji} ${m.feedTitle}`;
          body = item.text || item.summary;
        }

        return (
          <article
            key={item.id}
            id={`feed-${item.id}`}
            className={`forge-feed-item forge-tone-${kind} ${highlightId === item.id ? 'forge-feed-hl' : ''} ${idx >= shown - PAGE ? 'forge-list-in' : ''}`}
            style={{ animationDelay: `${Math.min(idx % PAGE, 6) * 40}ms` }}
          >
            <div className="flex items-center justify-between gap-3 text-[13px]">
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full text-[9.5px] font-extrabold flex items-center justify-center flex-shrink-0 ${
                    sender.avatarColor || item.avatarColor || AVATAR_COLORS[0]
                  }`}
                  aria-hidden="true"
                >
                  {initials(sender.name || item.userName)}
                </span>
                <span className="font-bold text-zinc-200 truncate">
                  {mine ? 'You' : firstName(sender.name || item.userName)}
                  {target && <span className="font-semibold text-zinc-500"> → {target}</span>}
                </span>
              </span>
              <span className="text-zinc-500 flex-shrink-0">{timeAgo(item.createdAt, now)}</span>
            </div>
            <p className="text-base font-bold forge-feed-title">{title}</p>
            <p className="text-[14.5px] text-zinc-300 leading-snug" style={{ overflowWrap: 'anywhere' }}>
              {body}
              {isWorkout && item.prsCount > 0 && (
                <span className="ml-1.5 font-bold text-amber-400">
                  · 🏆 {item.prsCount} PR{item.prsCount > 1 ? 's' : ''}
                </span>
              )}
            </p>
            <Reactions
              item={item}
              me={me}
              people={people}
              onReact={onReact}
              list={isWorkout ? WORKOUT_REACTIONS : JOKE_REACTIONS}
              invite={!isWorkout && toMe && !mine}
            />
          </article>
        );
      })}
      {items.length > shown && (
        <button onClick={() => setShown((n) => n + PAGE)} className="forge-feed-more forge-tap">
          Show more
        </button>
      )}
    </div>
  );
}
