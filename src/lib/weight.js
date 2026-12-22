// ============================================================================
// BODYWEIGHT: the daily number jumps around with water and food, so everything
// here is about the average of the last seven days.
// ============================================================================
const DAY = 86400000;
const r1 = (n) => Math.round(n * 10) / 10;

// The average line: each weigh-in with the mean of the seven days up to it (one number a day)
export function averages(list) {
  const pts = (list || []).map((b) => ({ id: b.id, t: new Date(b.date).getTime(), v: Number(b.weight) })).filter((p) => p.v > 0 && Number.isFinite(p.t)).sort((a, b) => a.t - b.t);
  return pts.map((p) => {
    const near = pts.filter((q) => q.t <= p.t && q.t > p.t - 7 * DAY);
    return { ...p, avg: r1(near.reduce((a, q) => a + q.v, 0) / near.length), n: near.length };
  });
}

// How it's going: { now, change, perWeek, days, eta } (perWeek from a straight line through the last four weeks)
export function weightTrend(list, goal = null, now = Date.now()) {
  const pts = averages(list);
  if (!pts.length) return null;
  const last = pts[pts.length - 1];
  const recent = pts.filter((p) => p.t > now - 28 * DAY);
  const span = recent.length > 2 ? (recent[recent.length - 1].t - recent[0].t) / DAY : 0;
  let perWeek = null;
  if (recent.length >= 3 && span >= 9) {
    const mx = recent.reduce((a, p) => a + p.t, 0) / recent.length;
    const my = recent.reduce((a, p) => a + p.v, 0) / recent.length;
    const den = recent.reduce((a, p) => a + (p.t - mx) ** 2, 0);
    perWeek = den ? r1((recent.reduce((a, p) => a + (p.t - mx) * (p.v - my), 0) / den) * 7 * DAY) : 0;
  }
  const g = Number(goal) || 0;
  const toGo = g ? r1(g - last.avg) : null;
  // only when you're actually heading there, and not years out
  const weeks = g && perWeek && Math.sign(toGo) === Math.sign(perWeek) && Math.abs(perWeek) >= 0.1 ? Math.abs(toGo / perWeek) : null;
  return { now: last.avg, latest: last.v, at: last.t, perWeek, toGo, there: g ? Math.abs(toGo) < 0.6 : false, eta: weeks && weeks <= 60 ? new Date(now + weeks * 7 * DAY) : null };
}
