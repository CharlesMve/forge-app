// Small date helpers for the scheduled pushes (week keys match the app's: the Monday, YYYY-MM-DD)
export const shiftDate = (ymd, days) => {
  const [y, m, d] = ymd.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
};
export const weekKeyFor = (local) => shiftDate(local.date, -local.weekday);
