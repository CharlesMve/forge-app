// Small date helpers for the scheduled pushes (week keys match the app's: the Monday, YYYY-MM-DD)
export const shiftDate = (ymd, days) => {
  const [y, m, d] = ymd.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
};
export const weekKeyFor = (local) => shiftDate(local.date, -local.weekday);
export const pointsPerWorkoutFor = (goal) => Math.round(90 / Math.min(7, Math.max(1, Number(goal) || 5)));
export const record = (mine = {}, theirs = {}, excludeKey) => {
  let w = 0;
  let l = 0;
  let t = 0;
  Object.keys(mine || {}).forEach((k) => {
    if (k === excludeKey || theirs?.[k] === undefined) return;
    if (mine[k] > theirs[k]) w++;
    else if (mine[k] < theirs[k]) l++;
    else t++;
  });
  return { w, l, t };
};
