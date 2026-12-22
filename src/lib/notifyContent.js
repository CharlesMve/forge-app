// ============================================================================
// NOTIFICATION COPY: one place that writes every notification, used both for
// the in-app banners and (on the server) for real push notifications, so they
// always match. Plain JS, no browser APIs.
//
// iPhone shows a web app's push as: app icon · FORGE · bold title · body.
// No images or buttons, so each kind gets its own emoji, title shape and a
// body built for a quick glance (score bars, set details, quotes).
// ============================================================================

const pickOne = (arr, rnd = Math.random) => arr[Math.floor(rnd() * arr.length)];
const vary = (text, rnd = Math.random) => text.replace(/\[([^\]]+)\]/g, (_, alts) => pickOne(alts.split('|'), rnd));
export const firstName = (n) => String(n || 'Your squad').replace(' (Demo)', '').trim().split(/\s+/)[0];

// ▰▰▰▰▰▱▱▱▱▱ : who's ahead, readable on a lock screen
export const scoreBar = (a, b, len = 10) => {
  const total = Math.max(1, (Number(a) || 0) + (Number(b) || 0));
  const filled = Math.max(0, Math.min(len, Math.round(((Number(a) || 0) / total) * len)));
  return '▰'.repeat(filled) + '▱'.repeat(len - filled);
};

// Kept short on purpose: things aimed at you, things you asked for, and one
// reminder a day. Reactions, "someone's training", stakes ideas and backups
// stay in the app.
export const NOTIFY_CATEGORIES = [
  { id: 'talk', label: 'Nudges & trash talk', emoji: '😈', group: 'squad' },
  { id: 'finished', label: 'Squad workouts', emoji: '🏁', group: 'squad' },
  { id: 'duel', label: 'Weekly duel', emoji: '⚔️', group: 'squad' },
  { id: 'rest', label: 'Rest timer', emoji: '⏱️', group: 'you' },
  { id: 'reminder', label: 'Daily reminder', emoji: '🗓️', group: 'you' },
  { id: 'recap', label: 'Monthly recap', emoji: '🎞️', group: 'you' },
  { id: 'auto', label: 'Auto-completed workouts', emoji: '⏱️', group: 'you' },
];

// Which setting a notification kind belongs to
export const categoryOf = (kind) =>
  ({
    nudge: 'talk', flex: 'talk', taunt: 'talk', mock: 'talk', glaze: 'talk',
    finished: 'finished', pr: 'finished',
    duelWin: 'duel', duelLoss: 'duel', duelTie: 'duel', stakesPicked: 'duel',
    rest: 'rest', reminder: 'reminder', recap: 'recap', autoFinished: 'auto',
  })[kind] || 'talk';

export const DEFAULT_NOTIFY_PREFS = {
  talk: true, finished: true, duel: true, rest: true, reminder: true, recap: true, auto: true,
  reminderTime: '17:30',
  quiet: true, quietFrom: '22:30', quietTo: '07:30',
};

// Social pings wait out quiet hours; the rest timer never does (you asked for it)
export const respectsQuietHours = (kind) => !['rest', 'autoFinished'].includes(kind);

const TALK_TITLES = {
  nudge: ['nudged you', 'wants you at the gym', 'is poking you'],
  flex: ['is flexing on you', 'is showing off'],
  taunt: ['is taunting you', 'is talking trash', 'is coming for you'],
  mock: ['is roasting you', 'roasted you'],
  glaze: ['is glazing you', 'is gassing you up'],
};
const TALK_EMOJI = { nudge: '👉', flex: '💪', taunt: '😈', mock: '🤡', glaze: '🍩' };

// ----------------------------------------------------------------------------
// Builders: each returns { kind, title, body, tag, url }
// ----------------------------------------------------------------------------
export function buildNotification(kind, d = {}, rnd = Math.random) {
  const from = firstName(d.fromName);
  const unit = d.unit || 'lbs';
  switch (kind) {
    case 'nudge':
    case 'flex':
    case 'taunt':
    case 'mock':
    case 'glaze':
      return {
        kind,
        title: `${TALK_EMOJI[kind]} ${from} ${pickOne(TALK_TITLES[kind], rnd)}`,
        body: d.text || '',
        tag: `talk-${d.id || Date.now()}`,
        url: '/?tab=squad',
      };

    case 'stakesPicked':
      return {
        kind,
        title: vary(`🎲 ${from} [picked your punishment|has decided your fate|chose your punishment]`, rnd),
        body: `You have to: “${d.text || '…'}”\n${vary('[A deal is a deal.|No appeals.|Pics or it didn\'t happen.]', rnd)}`,
        tag: 'stakes',
        url: '/?tab=squad',
      };

    case 'finished': {
      const lines = [];
      const bits = [d.minutes ? `${d.minutes}m` : '', d.sets ? `${d.sets} sets` : '', d.prs ? `${d.prs} PR${d.prs > 1 ? 's' : ''} 🏆` : ''].filter(Boolean);
      if (bits.length) lines.push(bits.join(' · '));
      if (d.duel) lines.push(`Duel: ${from} ${d.duel.theirs} ${scoreBar(d.duel.theirs, d.duel.mine)} ${d.duel.mine} You`);
      return {
        kind: d.prs ? 'pr' : 'finished',
        title: d.prs ? `🏆 ${from} hit ${d.prs > 1 ? `${d.prs} PRs` : 'a PR'} on ${d.workout || 'their workout'}` : `🏁 ${from} finished ${d.workout || 'a workout'}`,
        body: lines.join('\n'),
        tag: `finished-${d.uid || ''}`,
        url: '/?tab=squad',
      };
    }

    case 'rest': {
      const next = d.exercise ? `${d.exercise}${d.setLabel ? ` · ${d.setLabel}` : ''}` : 'Next set';
      const target = d.weight ? `${d.weight} ${unit}${d.reps ? ` × ${d.reps}` : ''} is waiting.` : '';
      return {
        kind,
        title: vary("⏱️ [Rest's up|Time's up|Break's over|Back to it]", rnd),
        body: `${next}\n${target ? `${target} ` : ''}${vary('[Get up.|Go.|Chalk up.|Back under the bar.]', rnd)}`.trim(),
        tag: 'rest',
        url: '/',
      };
    }

    // One a day, and it carries whatever matters most today: a streak that
    // needs saving, the duel's last day, or just what's next.
    case 'reminder': {
      const day = d.nextDay || 'Your workout';
      const rival = firstName(d.rivalName);
      const lines = [];
      let title;
      if (d.streakRisk) {
        title = `🔥 ${d.streak}-day streak on the line`;
        lines.push(`No rest days left this week. Skip today and it ${vary('[resets|goes up in smoke|dies]', rnd)}. ${day} is next.`);
      } else if (d.lastDuelDay && d.duel) {
        title = vary('⏳ [Last day of the duel|Duel ends tonight]', rnd);
        lines.push(`You ${d.duel.mine} ${scoreBar(d.duel.mine, d.duel.theirs)} ${d.duel.theirs} ${rival}`);
      } else {
        title = vary(`🗓️ [${day} is on the menu|${day} is waiting|Today: ${day}]`, rnd);
      }
      if (d.rivalTrained) lines.push(`${firstName(d.trainedName || d.rivalName)} already trained today 👀`);
      if (d.duel) {
        const diff = d.duel.mine - d.duel.theirs;
        if (diff < 0) lines.push(`Down ${-diff}. One session ≈ +${d.ppw || 18}.`);
        else if (diff > 0 && !d.lastDuelDay) lines.push(`Up ${diff}. Keep it that way.`);
        else if (diff > 0) lines.push('Hold the lead.');
        else lines.push('Dead even. Next session takes it.');
      }
      if (!d.streakRisk && d.week !== undefined && d.goal) lines.push(`${d.week}/${d.goal} this week.`);
      if (!lines.length) lines.push(vary("[Future you says thanks.|45 minutes. That's it.|Show up. That's the whole trick.]", rnd));
      return { kind, title, body: lines.slice(0, 2).join('\n'), tag: 'reminder', url: '/' };
    }

    case 'duelWin':
    case 'duelLoss':
    case 'duelTie': {
      const rival = firstName(d.rivalName);
      const title =
        kind === 'duelWin'
          ? vary(`🏆 [You won the week|Duel won|Crown secured]`, rnd)
          : kind === 'duelLoss'
          ? vary(`🪦 [${rival} took the week|Duel lost]`, rnd)
          : `🤝 Dead heat with ${rival}`;
      const squad = Boolean(d.size && d.size > 2);
      const owed = d.hasStakes
        ? kind === 'duelWin'
          ? squad
            ? 'Pick the punishment 😈'
            : `Pick ${rival}'s punishment 😈`
          : kind === 'duelLoss'
          ? `${rival} is picking your punishment…`
          : 'Tie, so nobody owes anything.'
        : '';
      const ord = (n) => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;
      const line1 = squad
        ? kind === 'duelWin'
          ? `You ${d.mine} · next best ${rival} ${d.theirs}`
          : kind === 'duelLoss'
          ? `${rival} ${d.theirs} · you ${d.mine}, ${ord(d.place)} of ${d.size}`
          : `You and ${rival} tied at ${d.mine}`
        : `You ${d.mine} – ${d.theirs} ${rival}${d.record ? ` · record ${d.record}` : ''}`;
      return { kind, title, body: [line1, owed || 'New week starts now.'].join('\n'), tag: 'duel', url: '/?tab=squad' };
    }

    // A workout that finished itself after 90 idle minutes
    case 'autoFinished':
      return {
        kind,
        title: `⏱️ ${d.workout || 'Your workout'} auto-completed`,
        body: `No progress for ${d.idleMin || 90} min, so it ended when you last logged a set${d.minutes ? ` (${d.minutes} min)` : ''}.\n${vary('[Forgot to finish? You can resume it today.|Still going? Resume it today in the calendar.]', rnd)}`,
        tag: d.id ? String(d.id) : 'auto-finished',
        url: '/?tab=progress&resume=1',
      };

    case 'recap':
      return {
        kind,
        title: `🎞️ Your ${d.month || 'monthly'} recap is ready`,
        body: [d.sessions ? `${d.sessions} sessions` : '', d.prs ? `${d.prs} PRs` : '', d.rival ? `1 rivalry` : ''].filter(Boolean).join(' · ') + `\n${vary('[Tap to watch.|Your month, as a movie.]', rnd)}`,
        tag: 'recap',
        url: '/?recap=1',
      };

    default:
      return { kind, title: d.title || 'FORGE', body: d.body || '', tag: kind, url: '/' };
  }
}
