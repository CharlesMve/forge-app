// ============================================================================
// A PLAN OR A DAY, FROM ONE PHONE TO ANOTHER: what goes in the envelope, and
// making sure what comes out of one is fit to use.
//   { kind: 'plan' | 'day', name, days, customs, made? }
// ============================================================================
import { cleanDays, MAX_DAYS } from './plans.js';

const str = (v, n) => String(v ?? '').trim().slice(0, n);
// your own lifts come with it, or whoever gets it would see a blank
export function packShare({ kind, name, days, made = null }, customExercises) {
  const list = cleanDays(days);
  const used = new Set(list.flatMap((d) => [...d.exercises.map((e) => e.id), ...[...d.warmup, ...d.cooldown].flatMap((m) => [m.ex, ...(m.moves || [])])]));
  return JSON.parse(JSON.stringify({ kind, name: str(name, 40), days: list, customs: (customExercises || []).filter((e) => used.has(e.id)), ...(made ? { made } : {}) })); // (nothing undefined: Firestore refuses it)
}
// null if there's nothing usable in it
export function openShare(doc) {
  const days = cleanDays(doc?.days).slice(0, doc?.kind === 'day' ? 1 : MAX_DAYS);
  if (!days.length) return null;
  const customs = (Array.isArray(doc.customs) ? doc.customs : []).filter((e) => e && String(e.id || '').startsWith('custom') && e.name).slice(0, 60).map((e) => ({ ...e, name: str(e.name, 60) }));
  return {
    id: String(doc.id || ''),
    kind: doc.kind === 'day' ? 'day' : 'plan',
    name: str(doc.name, 40) || (doc.kind === 'day' ? days[0].name : `${days.length}-day split`),
    days,
    customs,
    made: doc.made || null,
    from: str(doc.userName, 24) || 'Your squad',
    fromUid: String(doc.uid || ''),
    avatarColor: doc.avatarColor || '',
    at: new Date(doc.createdAt || 0).getTime() || 0,
  };
}
export const withCustoms = (mine, customs) => [...(mine || []), ...customs.filter((e) => !(mine || []).some((m) => m.id === e.id))];
