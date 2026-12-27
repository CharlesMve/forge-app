// ============================================================================
// A PLAN AS PLAIN TEXT. The way people already write them:
//
//   Push
//   Bench 4x5-8, rest 3 min
//   Lateral raises 3x12-15 + Pushdowns 3x12
//
// readPlan() takes that, a backup-style JSON, or an old share code, and returns
// { routines, newCustomExercises, lines }. planToText() writes one it can read back.
// ============================================================================
import { parseWorkoutJSONImport } from './routines.js';
import { matchExercise } from './exerciseLibrary.js';
import { supersetLayout } from './supersets.js';
import { doseText } from './prep.js';

const DAY_WORD = /^(day\s*\d+|week\s*\d+|mon(day)?|tue(s|sday)?|wed(nesday)?|thu(r|rs|rsday)?|fri(day)?|sat(urday)?|sun(day)?|push|pull|legs?|upper|lower|full\s*body|arms?|chest|back|shoulders?|glutes?|core|abs|workout)\b/i;
const WARM = /^(warm[\s-]*ups?|mobility)\b\s*:?\s*$/i;
const COOL = /^(cool[\s-]*downs?|stretch(es|ing)?)\b\s*:?\s*$/i;
const MAIN = /^(main( work| lifts?)?|lifts?|exercises?|working sets?)\s*:?\s*$/i;
const REST_DAY = /^((mon|tue|wed|thu|fri|sat|sun)[a-z]*\s*[:\-–]?\s*)?(rest|off)(\s*day)?\s*$/i;

const DASH = '(?:-|–|—|to)';
const REPS = `(\\d{1,3}(?:\\s*${DASH}\\s*\\d{1,3})?|amrap|max|failure)`;
const UNIT = '(?:\\s*(seconds?|secs?|s|minutes?|mins?|m)\\b)?';
// "4x5-8", "3 × 45s", "4 sets of 6-8 reps", "3 sets x 10"
const SETS_X = new RegExp(`(\\d{1,2})\\s*(?:sets?\\s*)?[x×*]\\s*${REPS}${UNIT}(?:\\s*reps?)?`, 'i');
const SETS_OF = new RegExp(`(\\d{1,2})\\s*sets?\\s*(?:of|,|:|@)?\\s*${REPS}${UNIT}(?:\\s*reps?)?`, 'i');
const LIST = /\b(\d{1,2}(?:\s*[,/]\s*\d{1,2}){2,7})\b(?:\s*reps?)?/; // 10, 8, 6
const REST = /(?:rest\s*:?\s*(\d{1,3})(?::(\d{2}))?(?:\s*(seconds?|secs?|s|minutes?|mins?|m)\b)?|(\d{1,3})(?::(\d{2}))?(?:\s*(seconds?|secs?|s|minutes?|mins?|m))?\s*rest)/i;

const restOf = (line) => {
  const m = line.match(REST);
  if (!m) return { line, rest: null };
  const a = Number(m[1] ?? m[4]);
  const b = m[2] ?? m[5];
  const u = (m[3] ?? m[6] ?? '').toLowerCase();
  const sec = b !== undefined ? a * 60 + Number(b) : u.startsWith('m') ? a * 60 : u.startsWith('s') ? a : a <= 6 ? a * 60 : a;
  return { line: line.replace(m[0], ' '), rest: Math.max(15, Math.min(600, sec)) };
};
const tidyName = (s) =>
  s
    .replace(/\(\s*\)|\[\s*\]/g, ' ')
    .replace(/@\s*[\d.]+\s*(lbs?|kgs?|%|rpe)?/gi, ' ')
    .replace(/\brpe\s*[\d.]+/gi, ' ')
    .replace(/\*\*|__|`/g, '')
    .replace(/^[\s\-–—•*·:.,|>]+|[\s\-–—•*·:.,|(]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

// One lift out of one bit of text. null when there's no "sets × reps" in it.
function readLift(raw) {
  const { line, rest } = restOf(raw);
  const m = line.match(SETS_X) || line.match(SETS_OF);
  let sets = 3;
  let reps = '';
  let rest2 = '';
  if (m) {
    sets = Number(m[1]);
    const u = (m[3] || '').toLowerCase();
    const word = /amrap|max|failure/i.test(m[2]) ? 'AMRAP' : m[2].replace(new RegExp(`\\s*${DASH}\\s*`, 'i'), '-');
    const secs = u.startsWith('m') ? word.replace(/\d+/g, (n) => String(Number(n) * 60)) : word;
    reps = u ? `${secs}s` : word;
    rest2 = line.replace(m[0], ' ');
  } else {
    const l = line.match(LIST);
    if (!l) return null;
    const all = l[1].split(/\s*[,/]\s*/).map(Number);
    sets = all.length;
    const lo = Math.min(...all);
    const hi = Math.max(...all);
    reps = lo === hi ? String(lo) : `${lo}-${hi}`;
    rest2 = line.replace(l[0], ' ');
  }
  const name = tidyName(rest2);
  if (!name || !/[a-z]{2}/i.test(name) || sets < 1 || sets > 20) return null;
  return { name, sets, reps, ...(rest ? { restSec: rest } : {}) };
}

export function parsePlanText(text, known) {
  const days = [];
  let day = null;
  let part = 'lifts';
  const groups = {}; // "A1" / "A2" labels, per day
  const open = (name) => {
    day = { name, warmup: [], exercises: [], cooldown: [] };
    days.push(day);
    part = 'lifts';
    Object.keys(groups).forEach((k) => delete groups[k]);
    return day;
  };
  // a table row reads like "Bench | 4 | 5-8"
  const lines = String(text)
    .split(/\r?\n/)
    .map((l) => (/^\s*\|?.*\|.*\|/.test(l) ? l.replace(/^\s*\|/, '').split('|').map((c) => c.trim()).filter(Boolean) : l))
    .map((l) => {
      if (!Array.isArray(l)) return l.trim();
      if (l.every((c) => /^[\s:-]+$/.test(c)) || l.some((c) => /^(sets?|reps?|exercise)$/i.test(c))) return '';
      const nums = l.slice(1).filter((c) => /^\d/.test(c));
      return nums.length >= 2 ? `${l[0]} ${nums[0]}x${nums[1]}` : l.join(' ');
    });
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw || /^[-=_*#\s]+$/.test(raw)) continue;
    const bare = tidyName(raw.replace(/^#+\s*/, '')).replace(/:$/, '');
    if (REST_DAY.test(bare)) continue;
    if (WARM.test(bare)) {
      if (!day) open('Day 1');
      part = 'warmup';
      continue;
    }
    if (COOL.test(bare)) {
      if (!day) open('Day 1');
      part = 'cooldown';
      continue;
    }
    if (MAIN.test(bare) && day) {
      part = 'lifts';
      continue;
    }
    const label = raw.match(/^\s*(?:[-•*]\s*)?([A-Z])(\d)[.):\s]/);
    const body = raw.replace(/^\s*(?:[-•*]\s*)?(?:\(?\d{1,2}[.):]\s+|[A-Z]\d[.):]?\s+)/, '');
    const bits = body.split(/\s+\+\s+|\s+(?:ss|superset(?:ted)?(?:\s+with)?)\s+/i);
    const lifts = bits.map(readLift);
    const bullet = /^\s*[-•*]\s/.test(raw);
    const heading = !bullet && !lifts.some(Boolean) && (/^#+\s|:\s*$|^\*\*.*\*\*:?$/.test(raw) || DAY_WORD.test(bare) || !matchExercise(bare, known));
    if (part !== 'lifts' && !(heading && ((DAY_WORD.test(bare) && !/\d\s*(s|secs?|mins?|m|reps?)?\s*$/i.test(bare.replace(/^day\s*\d+/i, ''))) || /:\s*$|^#/.test(raw)))) {
      if (part === 'warmup') {
        const w = body.match(/^(.*?)[\s,–-]*((?:\d+\s*[x×]\s*)?\d+[\d\s:x×-]*(?:s|secs?|mins?|minutes?|m|reps?)?(?:\s*(?:each|per)\s*\w+)?)$/i);
        const lead = body.match(/^(\d+\s*(?:mins?|minutes?|m|s|secs?))\s+(.+)$/i);
        const name = tidyName(lead ? lead[2] : w ? w[1] : body) || 'Warm-up';
        const detail = lead ? lead[1] : w ? w[2].trim() : '';
        day.warmup.push({ name: name.charAt(0).toUpperCase() + name.slice(1), detail, type: 'words' });
      } else {
        const s = body.match(/(\d{1,3})\s*(s|secs?|seconds?|m|mins?)/i);
        const name = tidyName(body.replace(/(\d{1,3})\s*(s|secs?|seconds?|m|mins?)/i, '').replace(/\b(each|per) side\b/i, ''));
        day.cooldown.push({ name, durationSec: s ? Number(s[1]) * (/^m/i.test(s[2]) ? 60 : 1) : 45, perSide: /each|per side/i.test(body) });
      }
      continue;
    }
    if (heading) {
      open(bare.slice(0, 40).replace(/^./, (c) => c.toUpperCase()));
      continue;
    }
    if (!day) open(`Day ${days.length + 1}`);
    const got = lifts.map((l, k) => l || (matchExercise(tidyName(bits[k]), known) ? { name: tidyName(bits[k]), sets: 3, reps: '8-12' } : null)).filter(Boolean);
    const g = got.length > 1 ? `ss-${days.length}-${i}` : label ? `ss-${days.length}-${label[1]}` : null;
    got.forEach((l) => day.exercises.push({ ...l, supersetGroup: g }));
  }
  // a letter used only once isn't a superset
  days.forEach((d) => {
    const n = {};
    d.exercises.forEach((e) => e.supersetGroup && (n[e.supersetGroup] = (n[e.supersetGroup] || 0) + 1));
    d.exercises.forEach((e) => {
      if (e.supersetGroup && n[e.supersetGroup] < 2) e.supersetGroup = null;
    });
  });
  return days.filter((d) => d.exercises.length);
}

const looksLikeCode = (t) => /^\s*(\[|\{|`{3}|~~~)/.test(t) || /```/.test(t) || (/^[A-Za-z0-9+/=\s]{120,}$/.test(t) && !/\s\S+\s\S+\s/.test(t.slice(0, 200)));

export function readPlan(text, known) {
  if (!String(text || '').trim()) throw new Error('Nothing there yet');
  if (looksLikeCode(text)) return parseWorkoutJSONImport(text, known);
  const days = parsePlanText(text, known);
  if (!days.length) throw new Error('No lifts found. Try one per line, like "Bench 3x8"');
  // compound lifts rest longer unless the plan says otherwise
  const filled = days.map((d) => ({
    ...d,
    exercises: d.exercises.map((e) => {
      const hit = matchExercise(e.name, known);
      return { ...e, restSec: e.restSec || (hit?.compound ? 150 : hit ? 75 : 90) };
    }),
  }));
  return parseWorkoutJSONImport(filled, known);
}

const prepLine = (it, nameOf) => (it.circuit ? `- ${it.name}: ${[...new Set(it.moves)].map((m) => nameOf(m)).join(', ')} (${doseText(it)})` : `- ${it.ex ? nameOf(it.ex) : it.name} ${doseText(it).replace(' × ', 'x')}`);
// The other way: easy to read, easy to send, and readPlan() understands it
export function planToText(routines, nameOf) {
  return (routines || [])
    .map((r) => {
      const ss = supersetLayout(r.exercises);
      const rest = (s) => (s % 60 ? (s > 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`) : `${s / 60} min`);
      return [
        `${r.name}:`,
        ...(r.warmup?.length ? ['Warm-up', ...r.warmup.map((w) => prepLine(w, nameOf)), 'Lifts'] : []),
        ...r.exercises.map((e, i) => `${ss[i] ? `${ss[i].label} ` : ''}${nameOf(e.id)} ${e.targetSets}x${String(e.targetReps).replace(/\s/g, '')}, rest ${rest(Number(e.restSec) || 90)}`),
        ...(r.cooldown?.length ? ['Cool-down', ...r.cooldown.map((c) => prepLine(c, nameOf))] : []),
      ].join('\n');
    })
    .join('\n\n');
}
