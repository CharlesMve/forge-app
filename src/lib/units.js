// ============================================================================
// POUNDS AND KILOS
// Every workout and weigh-in is kept exactly as it was logged, with its unit.
// Switching units converts what you see (and what you log from then on), so
// going back and forth never wears your numbers down.
//   doc.unit           the unit that doc is in
//   profile.unitBase   the unit of anything saved before docs carried one
// ============================================================================
export const LB_PER_KG = 2.2046226218;

export const convert = (v, from, to) => {
  const n = Number(v);
  if (!Number.isFinite(n) || from === to) return n;
  return to === 'kg' ? n / LB_PER_KG : n * LB_PER_KG;
};
const half = (n) => Math.round(n * 2) / 2;
// a lifted weight, tidy: to the nearest half (keeps '' as '')
export const convertWeight = (v, from, to) => {
  if (v === '' || v === null || v === undefined || from === to) return v;
  const n = convert(v, from, to);
  return Number.isFinite(n) ? half(n) : v;
};
export const convertBody = (v, from, to) => (from === to ? Number(v) : Math.round(convert(v, from, to) * 10) / 10);

const convertSets = (sets, from, to) => (sets || []).map((s) => (s.weight === '' || s.weight === undefined ? s : { ...s, weight: typeof s.weight === 'string' ? String(convertWeight(s.weight, from, to)) : convertWeight(s.weight, from, to) }));
const cache = new WeakMap();

// A saved workout in the unit you use now (the same object when nothing changes)
export function viewWorkout(w, unit, base = unit) {
  const from = w?.unit || base;
  if (!w || from === unit) return w;
  const hit = cache.get(w);
  if (hit && hit.unit === unit) return hit;
  const out = {
    ...w,
    unit,
    totalVolume: Math.round(convert(w.totalVolume || 0, from, unit)),
    ...(w.bw ? { bw: convertBody(w.bw, from, unit) } : {}),
    prs: Array.isArray(w.prs)
      ? w.prs.map((p) => ({
          ...p,
          best1RM: Math.round(convert(p.best1RM || 0, from, unit)),
          bestWeight: convertWeight(p.bestWeight || 0, from, unit),
          ...(p.weight !== undefined ? { weight: convertWeight(p.weight, from, unit) } : {}),
        }))
      : w.prs,
    exercises: (w.exercises || []).map((ex) => ({ ...ex, sets: convertSets(ex.sets, from, unit), ...(ex.asked ? { asked: { ...ex.asked, sets: convertSets(ex.asked.sets, from, unit) } } : {}) })),
  };
  cache.set(w, out);
  return out;
}
export const viewWorkouts = (list, unit, base = unit) => {
  let same = true;
  const out = (list || []).map((w) => {
    const v = viewWorkout(w, unit, base);
    if (v !== w) same = false;
    return v;
  });
  return same ? list : out;
};
// Weigh-ins, the same way
export const viewWeighIns = (list, unit, base = unit) => {
  if (!(list || []).some((b) => (b.unit || base) !== unit)) return list || [];
  return list.map((b) => ((b.unit || base) === unit ? b : { ...b, unit, weight: convertBody(b.weight, b.unit || base, unit) }));
};
// The workout you're in the middle of
export const convertSession = (aw, unit, base = unit) => {
  const from = aw?.unit || base;
  if (!aw || from === unit) return aw;
  return {
    ...aw,
    unit,
    exercises: (aw.exercises || []).map((ex) => ({
      ...ex,
      sets: convertSets(ex.sets, from, unit),
      ...(ex.coach ? { coach: { ...ex.coach, sets: convertSets(ex.coach.sets, from, unit) } } : {}),
    })),
  };
};
// Anything saved without a unit gets the one it was logged in (for backups going into another account)
export const stampUnits = (list, base) => (list || []).map((x) => (x.unit ? x : { ...x, unit: base }));
