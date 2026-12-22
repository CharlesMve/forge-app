// ============================================================================
// THE MONTHLY RECAP: which months have one, and playing it
// ============================================================================
import { useCallback, useMemo, useState } from 'react';
import { readLocalJSON, writeLocalJSON } from '../lib/storage.js';
import { triggerHaptic } from '../lib/feedback.js';
import { buildMonthlyRecap, recapMonths, monthKeyOf } from '../lib/recap.js';
import { placeWeek, seasonWeeks } from '../lib/league.js';

export const recapSeenKey = (d) => `forge_recap_seen_${monthKeyOf(d)}`;

export function useRecap({ workouts, metaOf, goal, people, weekKey, todayKey }) {
  const [month, setMonth] = useState(null);
  const [tick, setTick] = useState(0);
  const list = useMemo(() => recapMonths(workouts), [workouts]);
  const data = useMemo(() => (month ? buildMonthlyRecap(workouts, metaOf, goal, month) : null), [month, workouts, metaOf, goal]);
  // how the squad's weeks went that month
  const league = useMemo(() => {
    if (!data || people.length < 2) return null;
    const weeks = seasonWeeks(data.monthKey).filter((k) => k < weekKey).map((k) => placeWeek(people, k).find((r) => r.isMe)).filter((r) => r && !r.out);
    if (!weeks.length) return null;
    return { weeks: weeks.length, won: weeks.filter((r) => r.place === 1 && r.score > 0).length, best: Math.min(...weeks.map((r) => r.place)), pts: weeks.reduce((a, r) => a + r.pts, 0), size: people.length };
  }, [data, people, weekKey]);
  // "Your November is ready", for the first two weeks of the next month
  const prompt = useMemo(() => {
    const now = new Date();
    if (now.getDate() > 14) return null;
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    if (readLocalJSON(recapSeenKey(prev), false)) return null;
    return list.some((d) => monthKeyOf(d) === monthKeyOf(prev)) ? prev : null;
  }, [list, tick, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = useCallback((m) => {
    triggerHaptic(10);
    writeLocalJSON(recapSeenKey(m), true);
    setTick((t) => t + 1);
    setMonth(m);
  }, []);
  return { list, data, league, prompt, open, close: () => setMonth(null), refresh: () => setTick((t) => t + 1) };
}
