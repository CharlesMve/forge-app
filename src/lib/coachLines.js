// ============================================================================
// WHAT MARCUS SAYS
// The same easygoing Marcus who lives in the Club: chill, dry, on your side.
// Short lines, never a lecture. Every target line has a plain "why" behind it
// (tap him to see it). {slots} are filled in, [a|b] picks one.
// ============================================================================
import { fmtSecs, fmtW } from './records.js';

const hash = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7) >>> 0;
// The same line all day for the same thing (it shouldn't change every time the screen redraws)
const choose = (list, seed) => list[hash(seed) % list.length];
const fillIn = (text, slots, seed = '') =>
  text
    .replace(/\[([^\]]+)\]/g, (_, alts) => choose(alts.split('|'), `${seed}|${alts}`))
    .replace(/\{(\w+)\}/g, (_, k) => slots[k] ?? '')
    .replace(/(^|[.!?] )([a-z])/g, (_, p, c) => p + c.toUpperCase());

// "Strict Barbell Overhead Press" → "overhead press"
export const shortLift = (name) => {
  const strip = (t) => t.replace(/\b(strict|barbell|dumbbell|cable|machine|smith|seated|standing|flat|ez-bar|kettlebell|conventional|bodyweight|lying)\b\s*/gi, '').trim();
  // "Barbell / EZ-Bar Curls": the first part that still says something
  const base = String(name || '').split(/\s*[/(]\s*/).map(strip).find(Boolean) || '';
  const words = (base || String(name || 'this')).split(' ');
  return words.map((w) => (/^[A-Z]{2,}$|^T-|^[A-Z]-/.test(w) ? w : w.toLowerCase())).join(' ');
};

// ---------------------------------------------------------------- today's target for a lift
const TARGET = {
  up: {
    title: 'Going up',
    lines: [
      '{from} looked light. Throw {to} on, I\'ll watch.',
      'You own {from}. Time to meet {to}.',
      'Yeah, {from} is done with you. {to} today.',
      '{to}. Same you, slightly more metal.',
      'Put {to} on before you think about it too much.',
      'You ran out of reps to prove at {from}. {to}.',
      '{to} today. Don\'t tell {from}, it\'ll be sad.',
      'Small plate, big deal. {to}.',
      'That {from} moved way too nice. {to}.',
    ],
    why: 'You hit {hi} on every set at {from}. That\'s the top of the range, so the weight goes up and the reps start back at {lo}.',
  },
  twice: {
    title: 'Two steps up',
    lines: ['You said {from} was easy. I believe you. {to}.', 'Easy, huh. Okay. {to}.', '{from} was a warm-up and we both know it. {to}.', 'Skipping a step. {to}. You earned the shortcut.'],
    why: 'Every set at {from} was past the range and you called it easy, so it jumps two steps instead of one.',
  },
  lesshelp: {
    title: 'Less help',
    lines: ['Take some help off. {to}, the rest is you.', '{to} today. Pretty soon that machine\'s out of a job.', 'Less machine, more you. {to}.'],
    why: 'You hit {hi} on every set with {from} of help. Less help means you\'re lifting more of yourself.',
  },
  addweight: {
    title: 'Add weight',
    lines: ['Your own body stopped being a challenge. Hang {to} off it.', 'Strap {to} on. You\'re too good at this for free.', '{to} on the belt today. Fancy.'],
    why: 'You did {worst} or more on every set with just your bodyweight. Adding {to} keeps it hard.',
  },
  level: {
    title: 'Even them out',
    lines: [
      '{vals} last time. Get {r} on all of them.',
      'Last one dipped. Bring them all to {r}.',
      '{r} across the board today. No stragglers.',
      'Don\'t change the weight. Just make the last set look like the first.',
      '{vals}. That last one owes me. {r} everywhere.',
      'Breathe a little longer before the last set. All {r}s.',
    ],
    why: 'You did {vals}. Getting {r} on every set is the next step before adding weight.',
  },
  reps: {
    title: 'One more rep',
    lines: [
      'Same weight, {r} reps. One more than last time, that\'s the whole job.',
      'One extra rep. You won\'t even notice. You\'ll notice.',
      '{r} this time. Tiny win, still a win.',
      'Nothing dramatic. {r} reps and we move on with our lives.',
      'Sneak one more in. {r}.',
      'Find me {r}. I know they\'re in there.',
      '{r}. Then you can tell people about it.',
    ],
    why: 'You did {vals}. Adding reps inside {lo}–{hi} builds just as much as adding weight, and it earns the next jump.',
  },
  one: {
    title: 'One rep, one set',
    lines: ['Last time was brutal, so just one more rep on one set. That\'s it.', 'You were cooked last time. One extra rep somewhere, your pick where to suffer.', 'Go easy on yourself. One more rep total still counts.'],
    why: 'You called last time brutal, so it\'s only one extra rep, on your lowest set.',
  },
  time: {
    title: 'Hold it longer',
    lines: ['{r} today. Think about literally anything else.', '{more} more seconds. Time is fake until you\'re planking.', '{r}. Stare at a wall, become the wall.', 'Hang in there. Literally. {r}.'],
    why: 'You held {vals} last time. A few more seconds each week adds up fast.',
  },
  stretch: {
    title: 'Milk this weight',
    lines: ['The next one up is a big jump. Get {r} with these first.', 'Stay on {from} a bit. {r} reps, then we graduate.', '{from} still has something for you. {r}.'],
    why: 'Going from {from} to {to} is a big jump for this lift. A few extra reps first makes it stick.',
  },
  own: {
    title: 'Own it',
    lines: ['You got there, but it was ugly. Do it again, prettier.', 'Same thing today. Make it look boring.', 'One more round at {from}. I want it to look easy.'],
    why: 'You hit the top of the range but called it brutal. Repeat it once, then the weight goes up.',
  },
  hold: {
    title: 'Same again',
    lines: ['Same as last time. It\'ll feel different, promise.', 'Run it back. Your body caught up while you slept.', 'Nothing new. Just less dying.'],
    why: 'Last time was brutal, so today matches it. Doing the same thing with less struggle is progress.',
  },
  miss: {
    title: 'Get your reps',
    lines: ['{from} won last time. Rematch. Get {lo} on every set.', 'Same weight. {lo} each set, no matter how long you rest.', 'We\'re not adding a thing till {from} behaves. {lo}s.', 'Rest longer if you need. I\'m not going anywhere. {lo} each.'],
    why: 'You came in under {lo} on most sets. Same weight until every set gets there.',
  },
  drop: {
    title: 'Back it up',
    lines: ['{from} beat us twice. {to}, then we come back meaner.', 'Ego in the locker. {to} today, clean reps.', 'One step back, on purpose. {to}.'],
    why: 'Two sessions in a row came up short at {from}. A lighter weight gets the reps back, and you usually pass it within a few weeks.',
  },
  reset: {
    title: 'Fresh run at it',
    lines: ['Three times at {from} and it won\'t budge. Fine. {to}, build speed, run it over.', 'We\'re stuck, so we cheat. Lighter now, heavier later. {to}.', '{from} has been a wall. Walk back to {to} and get a running start.'],
    why: 'Three sessions at {from} without gaining a rep. Dropping about 10% and climbing back is the quickest way through.',
  },
  return: {
    title: 'Welcome back',
    lines: ['{gap} days off. {to} to start, your legs still remember.', 'Look who it is. {to} today, no heroics.', 'First one back. {to}. Leave something in the tank.', 'Been {gap} days. {to}, and don\'t text me tomorrow about being sore.'],
    why: 'It\'s been {gap} days. Starting about {off}% lighter saves you a week of soreness, and it comes back quickly.',
  },
  light: {
    title: 'Light day',
    lines: ['Light on purpose. Stop when it feels too easy, that\'s the point.', '{to}. Yes it\'s light. Yes I\'m sure.', 'Move it fast, go home happy.'],
    why: 'This is your lighter week: less weight and one set fewer, so you come back stronger.',
  },
  new: {
    title: 'First time',
    lines: ['New one. Start light, find a weight that leaves two reps in you.', 'Never seen you do this. Go light and surprise me.', 'First date with this lift. Keep it casual.', 'Pick something easy. Next time I\'ll know what to tell you.'],
    why: 'I don\'t have numbers for this one yet. Do {lo}–{hi} with a weight you could do a couple more times, and I\'ll take it from there.',
  },
};

const kindOf = (t) => (t.kind === 'up' && t.why.measure === 'assist' ? 'lesshelp' : t.kind === 'up' && t.why.twice ? 'twice' : t.kind === 'reps' ? (t.why.one ? 'one' : t.why.level ? 'level' : 'reps') : t.kind);
// Marcus on a target: { title, line, why }
export function onTarget(t, ex, unit = 'lbs', seed = '') {
  if (!t) return null;
  const k = kindOf(t);
  const pack = TARGET[k] || TARGET.reps;
  const y = t.why || {};
  const wt = (w) => (w || w === 0 ? `${fmtW(w)}` : '');
  const v = (n) => (y.timed ? fmtSecs(n) : `${n}`);
  const slots = {
    lift: shortLift(ex?.name),
    from: wt(y.w),
    to: y.measure === 'assist' ? `${wt(y.to)} of help` : wt(y.to),
    r: y.r !== undefined ? v(y.r) : v(y.lo),
    lo: v(y.lo),
    hi: v(y.hi),
    worst: y.vals?.length ? v(Math.min(...y.vals)) : '',
    vals: (y.vals || []).slice(0, 6).map(v).join(', '),
    gap: y.gap,
    more: y.more,
    off: y.w && y.to ? Math.max(5, Math.round((1 - y.to / y.w) * 20) * 5) : 10,
    unit,
  };
  const lastDipped = y.vals?.length > 1 && y.vals[y.vals.length - 1] === Math.min(...y.vals);
  // nothing to compare against by weight (a pure bodyweight lift): lines that name a weight don't fit
  const lines = pack.lines.filter((l) => (slots.from || !l.includes('{from}')) && (slots.to || !l.includes('{to}')) && (k !== 'level' || !/last (one|set)/i.test(l) || lastDipped));
  const s = `${seed}|${ex?.id}|${k}`;
  const why = y.shape && k === 'up' ? 'Your top set hit {hi}, so every set moves up a step.' : y.lo === y.hi ? pack.why.replace('{lo}–{hi}', '{hi}').replace(' That\'s the top of the range, so the weight goes up and the reps start back at {lo}.', ' That earns more weight.') : pack.why;
  return { kind: k, title: pack.title, line: fillIn(choose(lines.length ? lines : pack.lines, s), slots, s), why: fillIn(why, slots, s) };
}

// ---------------------------------------------------------------- the rest of the time
const SAY = {
  // during
  repbest: ['Most reps you\'ve ever done at that weight.', 'Rep best. Quietly impressive.'],
  liftDone: ['[Nice|Clean|Solid]. How\'d that feel?', 'How was that one?', 'Be honest, how\'d it feel?'],
  easy: ['Noted. Next time it bites back.', 'Easy, apparently. Okay then.', 'Good. I\'ll fix that.'],
  right: ['Perfect. That\'s the spot.', 'Right where we want it.', 'Good. Same energy next time.'],
  hard: ['Respect. I\'ll go gentler next time.', 'Yeah that looked rough. Noted.', 'You survived. That counts.'],
  // finishing
  early: ['{mins} in. Leave now and it doesn\'t count: no Plates, no streak, no league points.', '{mins}? I\'ve taken longer naps. Finish now and you get nothing for it.'],
  fewSets: ['{sets} sets so far. It takes {need} for this to count.', 'You\'re at {sets} sets. {need} is the line.'],
  // offering a lighter week
  stuck: ['You\'ve been stuck on a few lifts. Want to go light this once? You\'ll come back stronger.'],
  tired: ['Your last few have been brutal. A lighter one today does more for you than another war.'],
  // tapping on him
  poke: ['What.', 'Hi.', 'I\'m working here.', 'Go lift something.', 'You know I can feel that, right?', 'Kitkat says hi. That\'s a lie, but it\'d be nice.', 'I live here. Literally. I have a futon.', 'If you poke me again I\'m adding burpees.', 'That\'s it. Burpees. (Kidding. Mostly.)'],
};
export const say = (key, slots = {}, seed = '') => {
  const list = SAY[key];
  if (!list) return '';
  return fillIn(choose(list, `${seed}|${key}`), slots, `${seed}|${key}`).replace(/\s+/g, ' ').trim();
};
export const pokeLine = (n) => SAY.poke[Math.min(n, SAY.poke.length - 1)];
