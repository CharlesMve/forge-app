import { countsStreak } from './rules.js';
import { goalAt } from './trainPlan.js';
import { measureOf } from './exerciseData.js';
import { getDateKey, getStartOfWeek, addDays, safe1RM, formatDuration } from './utils.js';
import { dateText } from './textFormat.js';

// ============================================================================
// MONTHLY RECAP
// ============================================================================
export const monthKeyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const monthLabel = (d) => dateText(d, 'en-US', { month: 'long', year: 'numeric' });
export const monthName = (d) => dateText(d, 'en-US', { month: 'long' });

const LBS_OBJECTS = [
  { key: 'whale', name: 'blue whale', plural: 'blue whales', lbs: 300000 },
  { key: 'semi', name: 'loaded semi truck', plural: 'loaded semi trucks', lbs: 80000 },
  { key: 'trex', name: 'T. rex', plural: 'T. rexes', lbs: 16000 },
  { key: 'elephant', name: 'African elephant', plural: 'African elephants', lbs: 13000 },
  { key: 'pickup', name: 'pickup truck', plural: 'pickup trucks', lbs: 5500 },
  { key: 'piano', name: 'grand piano', plural: 'grand pianos', lbs: 1000 },
  { key: 'bear', name: 'grizzly bear', plural: 'grizzly bears', lbs: 600 },
];

export const volumeComparison = (volume, unit) => {
  const lbs = unit === 'kg' ? volume * 2.20462 : volume;
  if (lbs <= 0) return null;
  const obj = LBS_OBJECTS.find((o) => lbs / o.lbs >= 1) || LBS_OBJECTS[LBS_OBJECTS.length - 1];
  const count = lbs / obj.lbs;
  const shown = count >= 10 ? Math.round(count) : Math.round(count * 10) / 10;
  return { key: obj.key, count: shown, name: shown === 1 ? obj.name : obj.plural };
};

const workingSets = (ex) => (ex.sets || []).filter((s) => s.completed && s.type !== 'W');

export const buildMonthlyRecap = (workouts, getExerciseMeta, weeklyTarget, monthStart) => {
  const start = new Date(monthStart.getFullYear(), monthStart.getMonth(), 1);
  const end = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);
  const prevStart = new Date(start.getFullYear(), start.getMonth() - 1, 1);
  const inMonth = workouts.filter((w) => new Date(w.date) >= start && new Date(w.date) < end);
  const inPrev = workouts.filter((w) => new Date(w.date) >= prevStart && new Date(w.date) < start);
  if (inMonth.length === 0) return null;

  const days = new Set(inMonth.map((w) => getDateKey(w.date)));
  const totalSec = inMonth.reduce((n, w) => n + (Number(w.durationSec) || 0), 0);
  const volume = inMonth.reduce((n, w) => n + (Number(w.totalVolume) || 0), 0);
  const prevVolume = inPrev.reduce((n, w) => n + (Number(w.totalVolume) || 0), 0);
  const sets = inMonth.reduce((n, w) => n + (w.exercises || []).reduce((m, ex) => m + workingSets(ex).length, 0), 0);
  const prCount = inMonth.reduce((n, w) => n + (Number(w.prsCount) || 0), 0);

  // Best lift improvement this month vs everything before it
  const before = {};
  workouts
    .filter((w) => new Date(w.date) < start)
    .forEach((w) =>
      (w.exercises || []).forEach((ex) =>
        workingSets(ex).forEach((s) => {
          before[ex.id] = Math.max(before[ex.id] || 0, safe1RM(s.weight, s.reps));
        })
      )
    );
  const monthBest = {};
  const setsByEx = {};
  const setsByMuscle = {};
  const weekdayCount = Array(7).fill(0);
  inMonth.forEach((w) => {
    weekdayCount[new Date(w.date).getDay()] += 1;
    (w.exercises || []).forEach((ex) => {
      const ws = workingSets(ex);
      const byWeight = measureOf(getExerciseMeta(ex.id)) === 'reps';
      setsByEx[ex.id] = (setsByEx[ex.id] || 0) + ws.length;
      const muscle = getExerciseMeta(ex.id).muscle || 'Other';
      setsByMuscle[muscle] = (setsByMuscle[muscle] || 0) + ws.length;
      if (byWeight) ws.forEach((s) => {
        monthBest[ex.id] = Math.max(monthBest[ex.id] || 0, safe1RM(s.weight, s.reps));
      });
    });
  });

  let topGain = null;
  Object.keys(monthBest).forEach((id) => {
    if (!before[id] || monthBest[id] <= before[id]) return;
    const gain = monthBest[id] - before[id];
    if (!topGain || gain > topGain.gain) topGain = { id, gain, from: before[id], to: monthBest[id] };
  });
  let topLift = null;
  Object.keys(monthBest).forEach((id) => {
    if (!topLift || monthBest[id] > topLift.e1rm) topLift = { id, e1rm: monthBest[id] };
  });
  const favId = Object.keys(setsByEx).sort((a, b) => setsByEx[b] - setsByEx[a])[0];
  const topMuscle = Object.keys(setsByMuscle).sort((a, b) => setsByMuscle[b] - setsByMuscle[a])[0];
  const bestDay = weekdayCount.indexOf(Math.max(...weekdayCount));

  // Weeks starting in this month where you hit your goal
  let weeks = 0;
  let weeksHit = 0;
  for (let d = getStartOfWeek(start); d < end; d = addDays(d, 7)) {
    if (d < start || addDays(d, 7) > new Date()) continue;
    weeks += 1;
    const wEnd = addDays(d, 7);
    const n = new Set(workouts.filter((w) => countsStreak(w) && new Date(w.date) >= d && new Date(w.date) < wEnd).map((w) => getDateKey(w.date))).size;
    if (n >= goalAt(weeklyTarget, d)) weeksHit += 1;
  }

  const longest = inMonth.reduce((a, w) => ((Number(w.durationSec) || 0) > (Number(a?.durationSec) || 0) ? w : a), null);

  return {
    monthKey: monthKeyOf(start),
    label: monthLabel(start),
    name: monthName(start),
    start,
    end,
    sessions: inMonth.length,
    days: days.size,
    dayKeys: [...days],
    totalSec,
    avgSec: Math.round(totalSec / inMonth.length),
    volume: Math.round(volume),
    volumeChangePct: prevVolume > 0 ? Math.round(((volume - prevVolume) / prevVolume) * 100) : null,
    sessionsChange: inPrev.length > 0 ? inMonth.length - inPrev.length : null,
    sets,
    prCount,
    topGain: topGain ? { ...topGain, name: getExerciseMeta(topGain.id).name } : null,
    topLift: topLift ? { ...topLift, name: getExerciseMeta(topLift.id).name } : null,
    favorite: favId ? { name: getExerciseMeta(favId).name, sets: setsByEx[favId] } : null,
    topMuscle: topMuscle ? { name: topMuscle, sets: setsByMuscle[topMuscle] } : null,
    bestDay: ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'][bestDay],
    weeks,
    weeksHit,
    longest: longest ? { name: longest.name, sec: Number(longest.durationSec) || 0 } : null,
  };
};

// Months (newest first) that have at least one workout, excluding the current month
export const recapMonths = (workouts, limit = 6) => {
  const now = new Date();
  const current = monthKeyOf(now);
  const keys = new Set();
  workouts.forEach((w) => {
    const d = new Date(w.date);
    if (!Number.isNaN(d.getTime())) keys.add(monthKeyOf(d));
  });
  return [...keys]
    .filter((k) => k < current)
    .sort()
    .reverse()
    .slice(0, limit)
    .map((k) => {
      const [y, m] = k.split('-').map(Number);
      return new Date(y, m - 1, 1);
    });
};

// ============================================================================
// SHAREABLE RECAP IMAGE (drawn on a canvas, 1080×1350)
// ============================================================================
// Smooth (continuous) corners: each corner is a cubic curve with both handles at the corner,
// so it eases out of the straight edge instead of snapping into a quarter circle
const roundRect = (ctx, x, y, w, h, radius) => {
  const r = Math.min(radius * 1.75, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.bezierCurveTo(x + w, y, x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.bezierCurveTo(x + w, y + h, x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.bezierCurveTo(x, y + h, x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.bezierCurveTo(x, y, x, y, x + r, y);
  ctx.closePath();
};

export const drawRecapImage = async (recap, { accent, soft, name, unit, league, light = false }) => {
  // light / dark palettes so the shared image matches the app's look
  const P = light
    ? { bg: '#F6F7FB', fade: 'rgba(246,247,251,0)', ink: '#0B0B10', dim: 'rgba(11,11,16,0.55)', sub: 'rgba(11,11,16,0.62)', tile: 'rgba(255,255,255,0.78)', edge: 'rgba(15,23,42,0.08)', glowA: 0.35, glowB: 0.22 }
    : { bg: '#09090B', fade: 'rgba(9,9,11,0)', ink: '#FFFFFF', dim: 'rgba(255,255,255,0.65)', sub: 'rgba(255,255,255,0.6)', tile: 'rgba(255,255,255,0.08)', edge: 'rgba(255,255,255,0.12)', glowA: 0.55, glowB: 0.35 };
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  const font = (w, s) => `${w} ${s}px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Inter", "Segoe UI", sans-serif`;

  ctx.fillStyle = P.bg;
  ctx.fillRect(0, 0, W, H);
  const glow = (x, y, r, color, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, P.fade);
    ctx.globalAlpha = a;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  };
  glow(160, 120, 720, accent, P.glowA);
  glow(980, 1250, 760, soft, P.glowB);

  ctx.fillStyle = P.dim;
  ctx.font = font(700, 30);
  ctx.fillText('FORGE · MONTHLY RECAP', 80, 120);
  ctx.fillStyle = P.ink;
  ctx.font = font(800, 96);
  ctx.fillText(recap.name, 80, 230);
  ctx.fillStyle = P.dim;
  ctx.font = font(600, 36);
  ctx.fillText(`${name || 'Athlete'} · ${recap.start.getFullYear()}`, 80, 290);

  const tiles = [
    ['Workouts', String(recap.sessions)],
    ['Days trained', String(recap.days)],
    [`Volume (${unit})`, recap.volume >= 10000 ? `${(recap.volume / 1000).toFixed(1)}k` : recap.volume.toLocaleString()],
    ['PRs', String(recap.prCount)],
    ['Working sets', String(recap.sets)],
    ['Time lifting', formatDuration(recap.totalSec).split(':').length === 3 ? `${Math.floor(recap.totalSec / 3600)}h ${Math.round((recap.totalSec % 3600) / 60)}m` : `${Math.round(recap.totalSec / 60)}m`],
  ];
  tiles.forEach(([label, value], i) => {
    const x = 80 + (i % 2) * 470;
    const y = 360 + Math.floor(i / 2) * 210;
    ctx.fillStyle = P.tile;
    roundRect(ctx, x, y, 450, 180, 36);
    ctx.fill();
    ctx.strokeStyle = P.edge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = P.sub;
    ctx.font = font(600, 30);
    ctx.fillText(label, x + 36, y + 62);
    ctx.fillStyle = P.ink;
    ctx.font = font(800, 72);
    ctx.fillText(value, x + 36, y + 145);
  });

  let y = 1030;
  const line = (label, value) => {
    ctx.fillStyle = P.sub;
    ctx.font = font(600, 30);
    ctx.fillText(label, 80, y);
    ctx.fillStyle = P.ink;
    ctx.font = font(700, 38);
    const v = value.length > 40 ? `${value.slice(0, 39)}…` : value;
    ctx.fillText(v, 80, y + 48);
    y += 118;
  };
  if (recap.topGain) line('Biggest PR jump', `${recap.topGain.name}  +${recap.topGain.gain} ${unit}`);
  else if (recap.topLift) line('Top lift (est. 1RM)', `${recap.topLift.name}  ${recap.topLift.e1rm} ${unit}`);
  if (league) line('Squad league', league.won ? `${league.won} week${league.won === 1 ? '' : 's'} won` : `${league.pts} points`);
  else if (recap.favorite) line('Favorite lift', `${recap.favorite.name} · ${recap.favorite.sets} sets`);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
};
