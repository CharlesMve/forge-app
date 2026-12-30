// ============================================================================
// YOUR PLANS: which one's on the wheel, making new ones, and taking them down
// ============================================================================
import { useCallback, useRef } from 'react';
import { triggerHaptic } from '../lib/feedback.js';
import { MAX_DAYS, MAX_PLANS, addPlan, freshDays, newPlanId, plansOf, putDays, removePlan, renamePlan, switchPlan } from '../lib/plans.js';
import { makePlan, plantDays } from '../lib/planMaker.js';

export function usePlans({ profile, updateProfile, showToast }) {
  const now = useRef(profile);
  now.current = profile;
  // two changes in a row build on each other
  const put = useCallback(
    (patch) => {
      if (!patch) return false;
      now.current = { ...now.current, ...patch };
      updateProfile(patch, { whole: true });
      return true;
    },
    [updateProfile]
  );
  // everything about your plans as it was, for an Undo
  const before = () => {
    const { plans, planId, routines } = now.current;
    return () => put({ plans, planId, routines });
  };

  const pick = useCallback((id) => put(switchPlan(now.current, id)), [put]);
  const add = useCallback(
    ({ fresh = false, ...plan }, { on = true, more = {}, say = true } = {}) => {
      // (`fresh`: somebody else's days, which need ids of their own)
      const patch = addPlan(now.current, fresh ? { ...plan, days: freshDays(plan.days) } : plan, on);
      if (!patch) {
        showToast(`${MAX_PLANS} plans is the most you can have. Delete one first`);
        return false;
      }
      put({ ...patch, ...more });
      triggerHaptic(14);
      if (say) showToast(on ? 'It’s on your wheel' : 'Added to your plans');
      return true;
    },
    [put, showToast]
  );
  const remove = useCallback(
    (id) => {
      const p = plansOf(now.current).find((x) => x.id === id);
      const undo = before();
      if (p && put(removePlan(now.current, id))) showToast(`${p.title} deleted`, undo);
    },
    [put, showToast]
  );
  const rename = useCallback((id, name) => put(renamePlan(now.current, id, name)), [put]);
  // the same plan, made again for the goals you have now. (A new set of days: the old ones stay in your history.)
  const remake = useCallback(
    (id, goals) => {
      const p = plansOf(now.current).find((x) => x.id === id);
      if (!p) return;
      const undo = before();
      const days = p.made?.days || p.days.length || now.current.weeklyTarget;
      put(putDays(now.current, id, plantDays(makePlan({ goals, days })), { kind: 'goals', made: { goals: goals.list, gear: goals.gear, level: goals.level, days, turn: 0 } }));
      triggerHaptic([10, 30, 16]);
      showToast('Made over for your goals', undo);
    },
    [put, showToast]
  );
  // a day somebody sent, or a copy of one of yours, into any plan you like
  const addDay = useCallback(
    (id, day, more = {}) => {
      const p = plansOf(now.current).find((x) => x.id === id);
      if (!p) return false;
      if (p.days.length >= MAX_DAYS) {
        showToast(`${p.title} is full`);
        return false;
      }
      const next = putDays(now.current, id, [...p.days, ...freshDays([day], newPlanId())]);
      const { title } = plansOf({ ...now.current, ...next }).find((x) => x.id === id) || p; // (a plan with no name of its own goes by how many days it has)
      put({ ...next, ...more });
      triggerHaptic(14);
      showToast(`${day.name} is in ${title} now`);
      return true;
    },
    [put, showToast]
  );
  return { pick, add, remove, rename, remake, addDay };
}
