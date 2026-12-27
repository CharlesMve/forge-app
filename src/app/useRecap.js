// ============================================================================
// THE MONTHLY RECAP: which months have one, and playing it
// ============================================================================
import { useCallback, useEffect, useMemo, useState } from 'react';
import { readLocalJSON, writeLocalJSON } from '../lib/storage.js';
import { triggerHaptic } from '../lib/feedback.js';
import { buildMonthlyRecap, recapMonths, monthKeyOf } from '../lib/recap.js';
import { seasonTable } from '../lib/league.js';
import { avatarOf, memberGains, myDefaultAvatar } from '../club/clubData.js';
import { warmRecap } from '../components/MonthlyRecap.jsx';

export const recapSeenKey = (d) => `forge_recap_seen_${monthKeyOf(d)}`;

export function useRecap({ workouts, metaOf, goal, people, others, weekKey, todayKey, profile, build, myUid }) {
  const [month, setMonth] = useState(null);
  const [tick, setTick] = useState(0);
  const [asked, setAsked] = useState(false); // opened from a notification, before your workouts were in
  const list = useMemo(() => recapMonths(workouts), [workouts]);
  const data = useMemo(() => (month ? buildMonthlyRecap(workouts, metaOf, goal, month, profile.unit) : null), [month]); // eslint-disable-line react-hooks/exhaustive-deps

  // how the squad's month ended (nothing if it was only you, or before you were in it)
  const crew = useMemo(() => {
    if (!data || people.length < 2) return null;
    const rows = seasonTable(people, data.monthKey, weekKey).rows.filter((r) => r.isMe || r.total > 0);
    const at = rows.findIndex((r) => r.isMe);
    if (rows.length < 2 || at < 0 || rows[at].total <= 0) return null;
    const me = rows[at];
    const next = rows[at === 0 ? 1 : at - 1];
    return { rows, me, next: String(next.name || 'them').split(' ')[0], gap: Math.abs(me.pts - next.pts) };
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const look = useMemo(() => (data ? { ...(avatarOf(profile) || myDefaultAvatar(profile.avatarColor)), build: Math.round((Number.isFinite(build) ? build : 1) * 20) / 20 } : null), [data]); // eslint-disable-line react-hooks/exhaustive-deps
  const bodies = useMemo(
    () => (data ? Object.fromEntries([[myUid, { look: avatarOf(profile), build }], ...others.map((m) => [m.uid, { look: avatarOf(m), build: memberGains(m) }])]) : {}),
    [data] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // "Your November is ready", for the first two weeks of the next month
  const prompt = useMemo(() => {
    const now = new Date();
    if (now.getDate() > 14) return null;
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    if (readLocalJSON(recapSeenKey(prev), false)) return null;
    return list.some((d) => monthKeyOf(d) === monthKeyOf(prev)) ? prev : null;
  }, [list, tick, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!prompt) return undefined;
    const t = setTimeout(warmRecap, 3500);
    return () => clearTimeout(t);
  }, [prompt]);

  const open = useCallback((m) => {
    triggerHaptic(10);
    writeLocalJSON(recapSeenKey(m), true);
    setTick((t) => t + 1);
    setMonth(m);
  }, []);
  const ask = useCallback(() => setAsked(true), []);
  const waiting = Boolean(profile.squadCode) && others.length === 0; // (your squad's in it, so give them a moment to load)
  useEffect(() => {
    if (!asked || !list[0]) return undefined;
    const t = setTimeout(
      () => {
        setAsked(false);
        open(list[0]);
      },
      waiting ? 2500 : 0
    );
    return () => clearTimeout(t);
  }, [asked, list, open, waiting]);
  const close = useCallback(() => setMonth(null), []);
  return { list, data, crew, look, bodies, prompt, open, ask, close, refresh: () => setTick((t) => t + 1) };
}
