// ============================================================================
// YOUR PLANS: up to five, one on the wheel at a time.
//
//   profile.plans  = [{ id, name, kind, made?, from?, days }]
//   profile.planId = the one on the wheel
//
// The one on the wheel keeps its days in profile.routines, where the rest of the
// app has always looked for them; its own `days` stay empty until you put another
// one up. Every change here is a patch for updateProfile, so it's one write.
//   kind   'goals' made from your goals (made: { goals, gear, level, days, turn })
//          'ready' one of the ready-made ones
//          'own'   built day by day
//          'sent'  somebody in your squad sent it (from: their name)
// ============================================================================
import { dayHasWork, sanitizeRoutine } from './routines.js';
import { tidyGoals } from './goals.js';

export const MAX_PLANS = 5;
export const MAX_DAYS = 10;
const FIRST = 'plan-1'; // (the days you had before there were plans)
const KINDS = ['goals', 'ready', 'own', 'sent'];
const arr = (v) => (Array.isArray(v) ? v : []);
const text = (v, n) => String(v ?? '').trim().slice(0, n);
export const cleanDays = (days) => arr(days).map(sanitizeRoutine).filter(dayHasWork);

export function tidyPlans(raw, planId, routines) {
  const seen = new Set();
  const plans = arr(raw)
    .filter((p) => p && typeof p.id === 'string' && !seen.has(p.id) && seen.add(p.id))
    .slice(0, MAX_PLANS)
    .map((p) => {
      const made = p.made && tidyGoals({ list: p.made.goals, gear: p.made.gear, level: p.made.level });
      return {
        id: p.id,
        name: text(p.name, 28),
        kind: KINDS.includes(p.kind) ? p.kind : 'own',
        ...(made ? { made: { goals: made.list, gear: made.gear, level: made.level, days: Number(p.made.days) || 4, turn: Number(p.made.turn) || 0 } } : {}),
        ...(p.from ? { from: text(p.from, 24) } : {}),
        days: cleanDays(p.days),
      };
    });
  if (!plans.length) return routines.length ? { plans: [{ id: FIRST, name: '', kind: 'own', days: [] }], planId: FIRST } : { plans, planId: '' };
  const id = plans.some((p) => p.id === planId) ? planId : plans[0].id;
  // (the one on the wheel lives in routines: nothing to keep here)
  return { plans: plans.map((p) => (p.id === id && p.days.length ? { ...p, days: [] } : p)), planId: id };
}

// ---------------------------------------------------------------- reading them
export const splitName = (n) => (n ? `${n}-day split` : 'Empty plan');
// every plan with its days in place: [{ ...plan, days, on, title }]
export const plansOf = (profile) =>
  arr(profile.plans).map((p) => {
    const on = p.id === profile.planId;
    const days = on ? profile.routines : p.days;
    return { ...p, days, on, title: p.name || splitName(days.length) };
  });
export const planNow = (profile) => plansOf(profile).find((p) => p.on) || null;
export const roomForPlan = (profile) => arr(profile.plans).length < MAX_PLANS;

// ---------------------------------------------------------------- changing them
const bare = (profile) => arr(profile.plans).map((p) => (p.id === profile.planId ? { ...p, days: profile.routines } : p));
const seat = (plans, id) => ({ plans: plans.map((p) => (p.id === id ? { ...p, days: [] } : p)), planId: id, routines: plans.find((p) => p.id === id)?.days || [] });

export function switchPlan(profile, id) {
  if (id === profile.planId || !arr(profile.plans).some((p) => p.id === id)) return null;
  return seat(bare(profile), id);
}
let n = 0;
export const newPlanId = () => `plan-${Date.now().toString(36)}${(n++).toString(36)}`;
// days somebody else has had get ids of their own, or two plans would share a history
export const freshDays = (days, seed = newPlanId()) =>
  cleanDays(days).map((d, i) => ({ ...d, id: `day-${seed}-${i}`, exercises: d.exercises.map((e) => ({ ...e, supersetGroup: e.supersetGroup ? `ss-${seed}-${i}-${e.supersetGroup}`.slice(0, 80) : null })) }));
export function addPlan(profile, { id = newPlanId(), name = '', kind = 'own', made = null, from = '', days = [] }, on = true) {
  if (!roomForPlan(profile)) return null;
  const plan = { id, name: text(name, 28), kind, ...(made ? { made } : {}), ...(from ? { from: text(from, 24) } : {}), days: cleanDays(days) };
  const plans = [...bare(profile), plan];
  return on || plans.length === 1 ? seat(plans, id) : seat(plans, profile.planId);
}
export function removePlan(profile, id) {
  const all = bare(profile);
  const at = all.findIndex((p) => p.id === id);
  if (at < 0) return null;
  const rest = all.filter((p) => p.id !== id);
  if (!rest.length) return { plans: [], planId: '', routines: [] };
  return seat(rest, id === profile.planId ? rest[Math.min(at, rest.length - 1)].id : profile.planId);
}
export const renamePlan = (profile, id, name) => ({ plans: arr(profile.plans).map((p) => (p.id === id ? { ...p, name: text(name, 28) } : p)) });
// the days of one plan, wherever they're kept right now
export function putDays(profile, id, days, more = {}) {
  const mark = (p) => (p.id === id ? { ...p, ...more } : p);
  const rest = Object.keys(more).length ? { plans: arr(profile.plans).map(mark) } : {};
  if (!arr(profile.plans).length) return addPlan({ ...profile, routines: [] }, { id: id || FIRST, days });
  if (id === profile.planId) return { ...rest, routines: cleanDays(days) };
  return { plans: arr(profile.plans).map((p) => (p.id === id ? { ...mark(p), days: cleanDays(days) } : p)) };
}
// the plan a day is in, whichever one is on the wheel
export const planWithDay = (profile, dayId) => plansOf(profile).find((p) => p.days.some((d) => d.id === dayId)) || null;
