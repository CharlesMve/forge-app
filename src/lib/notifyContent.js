// ============================================================================
// NOTIFICATION COPY: one place that writes every notification, used both for
// the in-app banners and (on the server) for real push notifications, so they
// always match. Plain JS, no browser APIs.
//
// iPhone shows a web app's push as: app icon · Vexel · bold title · body.
// No images or buttons, so each kind gets its own emoji, title shape and a
// body built for a quick glance (score bars, set details, quotes).
// ============================================================================

const pickOne = (arr, rnd = Math.random) => arr[Math.floor(rnd() * arr.length)];
const vary = (text, rnd = Math.random) => text.replace(/\[([^\]]+)\]/g, (_, alts) => pickOne(alts.split('|'), rnd));
export const firstName = (n) => String(n || 'Your squad').trim().split(/\s+/)[0];

// ▰▰▰▰▰▱▱▱▱▱ : who's ahead, readable on a lock screen
export const scoreBar = (a, b, len = 10) => {
  const total = Math.max(1, (Number(a) || 0) + (Number(b) || 0));
  const filled = Math.max(0, Math.min(len, Math.round(((Number(a) || 0) / total) * len)));
  return '▰'.repeat(filled) + '▱'.repeat(len - filled);
};

// Kept short on purpose: things aimed at you, things you asked for, and one
// reminder a day. Reactions, "someone's training" and backups stay in the app.
export const NOTIFY_CATEGORIES = [
  { id: 'talk', label: 'Nudges and trash talk', emoji: '😈', group: 'squad' },
  { id: 'finished', label: 'Squad workouts', emoji: '🏁', group: 'squad' },
  { id: 'duel', label: 'League results', emoji: '🏆', group: 'squad' },
  { id: 'share', label: 'Plans and days they send you', emoji: '📥', group: 'squad' },
  { id: 'rest', label: 'Rest timer', emoji: '⏱️', group: 'you' },
  { id: 'reminder', label: 'Daily reminder', emoji: '🗓️', group: 'you' },
  { id: 'recap', label: 'Monthly recap', emoji: '🎞️', group: 'you' },
  { id: 'auto', label: 'Auto-completed workouts', emoji: '⏱️', group: 'you' },
];

// Which setting a notification kind belongs to
export const categoryOf = (kind) =>
  ({
    nudge: 'talk', flex: 'talk', taunt: 'talk', mock: 'talk', glaze: 'talk',
    finished: 'finished', pr: 'finished', sharePlan: 'share', shareDay: 'share',
    duelWin: 'duel', duelLoss: 'duel', duelTie: 'duel', duelMid: 'duel', seasonWin: 'duel', seasonOver: 'duel',
    rest: 'rest', reminder: 'reminder', recap: 'recap', autoFinished: 'auto',
  })[kind] || 'talk';

export const DEFAULT_NOTIFY_PREFS = {
  talk: true, finished: true, duel: true, share: true, rest: true, reminder: true, recap: true, auto: true,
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

    case 'finished': {
      const lines = [];
      const ran = d.run ? (/\d/.test(d.run) ? `ran ${d.run}` : 'went for a run') : '';
      const bits = [d.minutes ? `${d.minutes}m` : '', d.sets ? `${d.sets} sets` : '', d.prs ? `${d.prs} PR${d.prs > 1 ? 's' : ''} 🏆` : ''].filter(Boolean);
      if (bits.length) lines.push(bits.join(' · '));
      if (d.duel) lines.push(`League: ${from} ${d.duel.theirs}, you ${d.duel.mine}`);
      return {
        kind: d.prs ? 'pr' : 'finished',
        title: d.prs ? `🏆 ${from} hit ${d.prs > 1 ? `${d.prs} PRs` : 'a PR'} on ${d.workout || 'their workout'}` : ran ? `🏁 ${from} ${ran}` : `🏁 ${from} finished ${d.workout || 'a workout'}`,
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

    // One a day, and it carries whatever matters most today: a streak
    // that needs saving, the league week's last day, or just what's next.
    case 'reminder': {
      const day = d.nextDay || 'Your workout';
      const rival = firstName(d.rivalName);
      const lines = [];
      let title;
      if (d.streakRisk) {
        title = `🔥 ${d.streak}-day streak on the line`;
        lines.push(`No rest days left this week. ${day} today and it lives.`);
      } else if (d.lastDuelDay && d.duel) {
        title = '⏳ League week ends tonight';
        lines.push(d.duel.mine >= d.duel.theirs ? `You ${d.duel.mine}, ${rival} ${d.duel.theirs}. Hold it.` : `${rival} ${d.duel.theirs}, you ${d.duel.mine}.`);
      } else {
        title = vary(`🗓️ [${day} is next|${day} today|${day}, whenever you're ready]`, rnd);
      }
      if (d.rivalTrained) lines.push(`${firstName(d.trainedName || d.rivalName)} already trained today 👀`);
      if (d.duel && !d.lastDuelDay) {
        const diff = d.duel.mine - d.duel.theirs;
        if (diff < 0) lines.push(`${-diff} behind ${rival}. One workout is about ${d.ppw || 18}.`);
        else if (diff > 0) lines.push(`${diff} up on ${rival}. Keep it that way.`);
        else lines.push(`Tied with ${rival}. Next workout takes it.`);
      }
      if (!d.streakRisk && d.week !== undefined && d.goal) lines.push(`${d.week} of ${d.goal} this week.`);
      if (!lines.length) lines.push('45 minutes and it\'s done.');
      return { kind, title, body: lines.slice(0, 2).join('\n'), tag: 'reminder', url: '/' };
    }

    // The league week is over: first, last, or in between
    case 'duelWin':
    case 'duelLoss':
    case 'duelMid':
    case 'duelTie': {
      const rival = firstName(d.rivalName);
      const ord = (n) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
      const at = d.squad ? ` in ${d.squad}` : ''; // (when you're in more than one)
      const pts = d.pts ? ` · +${d.pts} league point${d.pts === 1 ? '' : 's'}` : '';
      const title =
        kind === 'duelWin'
          ? `🏆 You won the week${at}`
          : kind === 'duelLoss'
          ? `🪦 Last place${at || (d.size > 2 ? '' : ` to ${rival}`)}`
          : kind === 'duelMid'
          ? `📊 ${ord(d.place)} of ${d.size}${at || ' this week'}`
          : `🤝 Tied at the top${at}`;
      const line1 = kind === 'duelWin' ? `${d.mine} points, ${rival} next with ${d.theirs}${pts}` : kind === 'duelTie' ? `You and ${rival}, ${d.mine} each${pts}` : `You ${d.mine}, ${rival} won with ${d.theirs}${pts}`;
      return { kind, title, body: `${line1}\n${d.pay ? `The medal’s in your Trophy Case, with ${d.pay} Plates.` : kind === 'duelWin' || kind === 'duelTie' ? 'The medal’s in your Trophy Case.' : 'New week starts now.'}`, tag: d.squad ? `duel-${d.id}` : 'duel', url: '/?tab=squad' };
    }

    // The month's league season is over
    case 'seasonWin':
      return { kind, title: d.rivalName ? `🏆 You and ${firstName(d.rivalName)} won the ${d.season} season${d.squad ? ` in ${d.squad}` : ''}` : `🏆 You won the ${d.season} season${d.squad ? ` in ${d.squad}` : ''}`, body: `${d.pts} league points. The trophy’s in your Trophy Case${d.pay ? `, with ${d.pay} Plates` : ''}.`, tag: d.squad ? `season-${d.id}` : 'season', url: '/?tab=squad' };
    case 'seasonOver':
      return { kind, title: `🏁 The ${d.season} season is over${d.squad ? ` in ${d.squad}` : ''}`, body: `${firstName(d.rivalName)} took it with ${d.theirs} league points${d.mine !== undefined ? `, you had ${d.mine}` : ''}.\nEveryone’s back to zero.`, tag: d.squad ? `season-${d.id}` : 'season', url: '/?tab=squad' };

    // Somebody in one of your squads sent you a plan, or one day
    case 'sharePlan':
    case 'shareDay':
      return {
        kind,
        title: `📥 ${from} sent you a ${kind === 'sharePlan' ? 'plan' : 'day'}`,
        body: `${d.what || (kind === 'sharePlan' ? 'A plan' : 'A day')}${kind === 'sharePlan' && d.days && !/-day split$/.test(d.what || '') ? `, ${d.days} day${d.days === 1 ? '' : 's'}` : ''}`,
        tag: `share-${d.id || Date.now()}`,
        url: '/?tab=workouts&plans=shared',
      };

    // A workout that finished itself after 90 idle minutes
    case 'autoFinished':
      return {
        kind,
        title: `⏱️ ${d.workout || 'Your workout'} auto-completed`,
        body: `No progress for ${d.idleMin || 90} min, so it ended when you last logged a set${d.minutes ? ` (${d.minutes} min)` : ''}.\n${
          d.canResume === false
            ? d.counts === false ? 'It\'s too short to count.' : 'It\'s in your calendar.'
            : d.counts === false ? 'It\'s too short to count. Resume it today to change that.' : vary('[Forgot to finish? You can resume it today.|Still going? Resume it today in the calendar.]', rnd)
        }`,
        tag: d.id ? String(d.id) : 'auto-finished',
        url: '/?tab=progress&resume=1',
      };

    case 'recap':
      return {
        kind,
        title: `🎞️ Your ${d.month || 'monthly'} recap is ready`,
        body: [d.sessions ? `${d.sessions} sessions` : '', d.prs ? `${d.prs} PRs` : '', d.rival ? `1 rivalry` : ''].filter(Boolean).join(' · ') + '\nTap to watch.',
        tag: 'recap',
        url: '/?recap=1',
      };

    default:
      return { kind, title: d.title || 'Vexel', body: d.body || '', tag: kind, url: '/' };
  }
}
