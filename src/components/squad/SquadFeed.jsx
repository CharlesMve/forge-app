import { useEffect, useState } from 'react';
import { AVATAR_COLORS } from '../../constants.js';
import { talkMode } from '../../lib/trashTalk.js';
import { SparkBurst } from '../fx.jsx';
import { FaceIcon } from '../FaceIcon.jsx';
import { OnWall } from '../../app/Wall.jsx';
import { dateText } from '../../lib/textFormat.js';

const firstName = (n) => String(n || '').split(' ')[0];
const PAGE = 4;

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
  return dateText(new Date(t), undefined, { month: 'short', day: 'numeric' });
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
            className={`react ${active ? 'on' : ''} ${invite && !who.length ? 'invite' : ''}`}
          >
            <i>{emoji}</i>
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
// ACTIVITY: stuck to the wall. Workouts are receipts, talk is on sticky notes, and
// stakes are torn off a legal pad, all with reactions.
// Four at a time; "Show more" adds four until there's nothing older.
// ============================================================================
export function SquadFeed({ items, me, people, onReact, highlightId, down = false }) {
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
      <OnWall as="p" className="w-note px-1 pb-2">
        {down ? 'Can’t reach your squad’s activity. Trying again…' : 'Quiet in here. Go give them something to talk about.'}
      </OnWall>
    );
  }

  const nameOf = (uid, fallback) => (uid === me ? 'you' : firstName(people[uid]?.name || fallback || 'them'));

  return (
    <div className="space-y-1">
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
          title = item.title || 'Finished a workout';
          body = String(item.summary || '').replace(/ · /g, ', ');
        } else if (kind === 'stakes') {
          title = isPick ? 'It’s been decided' : 'New one on the contract';
          const who = pickedFor === 'you' ? 'You' : pickedFor.replace(/^you\b/, 'You');
          const verb = pickedFor === 'you' || / & | others$/.test(pickedFor) ? 'have' : 'has';
          body = isPick ? `${who} ${verb} to: “${item.text}”` : `Last place has to: “${item.text}”`;
        } else {
          const m = talkMode(kind);
          title = `${m.emoji} ${m.feedTitle}`;
          body = item.text || item.summary;
        }

        return (
          <article
            key={item.id}
            id={`feed-${item.id}`}
            className={`paper slip ${kind} ${highlightId === item.id ? 'hl' : ''} ${idx >= shown - PAGE ? 'forge-fade' : ''}`}
          >
            <i className="tape" aria-hidden="true" />
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 min-w-0">
                <FaceIcon uid={item.uid} name={sender.name || item.userName} color={sender.avatarColor || item.avatarColor || AVATAR_COLORS[0]} className="w-7 h-7 text-[10.5px] font-extrabold" square />
                <span className="slip-by truncate">
                  {mine ? 'You' : firstName(sender.name || item.userName)}
                  {target && <span> to {target}</span>}
                </span>
              </span>
              <span className="slip-when">{timeAgo(item.createdAt, now)}</span>
            </div>
            <p className="slip-title">{title}</p>
            <p className="slip-body">
              {body}
              {isWorkout && item.prsCount > 0 && (
                <span className="slip-pr">
                  {' '}
                  {item.prsCount} PR{item.prsCount > 1 ? 's' : ''}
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
        <button onClick={() => setShown((n) => n + PAGE)} className="press steel slip-more w-full min-h-[50px] font-bold text-[15.5px]">
          {items.length - shown} older
        </button>
      )}
    </div>
  );
}
