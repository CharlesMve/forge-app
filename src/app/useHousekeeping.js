// ============================================================================
// HOUSEKEEPING: backups, and what the server needs to send you notifications
// ============================================================================
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { hashText, getDateKey } from '../lib/utils.js';
import { buildBackup, cloudBackup, restoreIntoAccount, generateRecoveryCode } from '../lib/backup.js';
import { LOCAL_PROFILE_KEY, LOCAL_WORKOUTS_KEY, LOCAL_BW_KEY, writeLocalJSON } from '../lib/storage.js';
import { DEFAULT_NOTIFY_PREFS } from '../lib/notifyContent.js';
import { heartbeat, syncPushProfile, scheduleRestAlarm, cancelRestAlarm, setBadge } from '../lib/push.js';
import { moveSquads, removeMembership } from '../lib/squad.js';
import { squadCodes } from '../lib/squads.js';
import { isWorking } from '../lib/rules.js';
import { stampUnits } from '../lib/units.js';
import { activePause } from '../lib/trainPlan.js';
import { placeWeek } from '../lib/league.js';
import { tidyProfile } from './useCloud.js';
import { dateText } from '../lib/textFormat.js';

const HOUR = 3600000;
const REST_QUIET = 6000; // still in the app this close to the end of a rest: your phone doesn't need to buzz too

// what's in a backup, as one number
const sigOf = ({ profile, rawWorkouts, rawWeighIns }) =>
  hashText(
    JSON.stringify([
      rawWorkouts, rawWeighIns, profile.routines, profile.plans, profile.planId, profile.goals, profile.customExercises, profile.pinnedNotes, profile.displayName, profile.goalLog, profile.pauses, profile.unit,
      profile.muscleGoal, profile.squadCode, profile.avatar, profile.plates, profile.leagueWeeks, profile.placings, profile.placingsBy, profile.squads, profile.goalWeight,
    ])
  );

// Automatic and silent: a recovery code is made the first time the app opens; after that the cloud copy follows your
// data (a few seconds after anything changes, and at least twice a day)
export function useBackups({ cloud, onRestored }) {
  const { user, profile, setProfile, updateProfile, setProfileLoaded, settled, rawWorkouts, setRawWorkouts, rawWeighIns, setRawWeighIns } = cloud;
  const src = useRef({});
  src.current = { profile, rawWorkouts, rawWeighIns };
  const b = profile.backup;

  useEffect(() => {
    if (!settled || !profile.onboarded || b?.code) return undefined;
    // a short wait so a slow profile load can't swap out an existing code
    const t = setTimeout(() => {
      const cur = src.current.profile;
      if (cur.backup?.code) return;
      updateProfile({ backup: { ...(cur.backup || {}), code: generateRecoveryCode(), auto: true, createdAt: Date.now() } });
    }, 4000);
    return () => clearTimeout(t);
  }, [settled, profile.onboarded, b?.code, updateProfile]);

  // (whether anything's different from the last backup means reading through every workout there is: done once things have
  // been quiet for a bit, not every time something changes)
  useEffect(() => {
    if (!settled || !profile.onboarded || !b?.code || b.auto === false) return undefined;
    const t = setTimeout(
      () => {
        const s = src.current;
        const sig = sigOf(s);
        if (Date.now() - (b.lastCloudAt || 0) <= 12 * HOUR && b.sig === sig) return;
        cloudBackup(b.code, buildBackup({ uid: user?.uid, profile: s.profile, workouts: s.rawWorkouts, bodyweight: s.rawWeighIns }))
          .then(() => updateProfile({ backup: { ...(src.current.profile.backup || b), lastCloudAt: Date.now(), sig } }))
          .catch(() => {});
      },
      b.lastCloudAt ? 12000 : 2500
    );
    return () => clearTimeout(t);
  }, [rawWorkouts, rawWeighIns, profile, settled, user]); // eslint-disable-line react-hooks/exhaustive-deps

  return useCallback(
    async (data, mode, onProgress) => {
      const cur = src.current;
      // everything in the backup keeps the unit it was logged in, whatever this phone uses
      const base = data.profile?.unitBase || data.profile?.unit || 'lbs';
      const incoming = {
        ...data,
        profile: { ...data.profile, unitBase: mode === 'merge' ? cur.profile.unitBase || cur.profile.unit : base },
        workouts: stampUnits(data.workouts, base),
        bodyweight: stampUnits(data.bodyweight, base),
      };
      // the old phone's account was in the squad too: its spot comes along, with everything that goes with it
      // (before anything else, so nobody sees two of you)
      const from = data.uid && user?.uid && data.uid !== user.uid ? data.uid : '';
      const spots = [...new Set([incoming.profile?.squadCode, ...squadCodes(incoming.profile || {})].filter(Boolean))];
      const came = from ? await moveSquads(user, { from, key: data.profile?.backup?.code || '' }, spots).then((r) => r.ok, () => false) : true;
      const res = await restoreIntoAccount({ user, data: incoming, mode, currentWorkouts: cur.rawWorkouts, currentBodyweight: cur.rawWeighIns, onProgress });
      if (!came) spots.forEach((code) => removeMembership(code, from));
      setProfile((prev) => {
        const next = { ...tidyProfile(mode === 'merge' ? { ...prev, ...res.profile } : res.profile), onboarded: true };
        writeLocalJSON(LOCAL_PROFILE_KEY, next);
        return next;
      });
      if (res.local) {
        const merge = (a, inc) => [...new Map([...(mode === 'merge' ? a : []), ...inc].map((x) => [x.id, x])).values()];
        const ws = merge(cur.rawWorkouts, incoming.workouts).sort((x, y) => new Date(y.date || 0) - new Date(x.date || 0));
        setRawWorkouts(ws);
        writeLocalJSON(LOCAL_WORKOUTS_KEY, ws);
        const bws = merge(cur.rawWeighIns, incoming.bodyweight).sort((x, y) => new Date(x.date || 0) - new Date(y.date || 0));
        setRawWeighIns(bws);
        writeLocalJSON(LOCAL_BW_KEY, bws);
      }
      setProfileLoaded(true);
      onRestored?.();
    },
    [user, setProfile, setRawWorkouts, setRawWeighIns, setProfileLoaded, onRestored]
  );
}

// ---------------------------------------------------------------- notifications
export function usePushSync({ user, profile, stats, workouts, counted, league, people, workout, metaOf, todayKey }) {
  const on = Boolean(profile.notify?.enabled);
  const prefs = useMemo(() => ({ ...DEFAULT_NOTIFY_PREFS, ...(profile.notify?.prefs || {}) }), [profile.notify]);

  // "I'm in the app": pushes for things you can already see are held back
  useEffect(() => {
    if (!on || !user) return undefined;
    const beat = () => document.visibilityState === 'visible' && heartbeat(user);
    beat();
    const iv = setInterval(beat, 45000);
    const onVis = () => {
      if (document.visibilityState !== 'visible') return;
      beat();
      setBadge(0);
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [on, user]);

  // last month in numbers, for the "your recap is ready" push on the 1st
  const lastMonth = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 1);
    const list = workouts.filter((w) => new Date(w.date) >= start && new Date(w.date) < end);
    return {
      name: dateText(start, 'en-US', { month: 'long' }),
      sessions: new Set(list.map((w) => getDateKey(w.date))).size,
      prs: list.reduce((n, w) => n + (Number(w.prsCount) || 0), 0),
    };
  }, [workouts, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const place = useMemo(() => placeWeek(people, league.current.weekKey).find((r) => r.isMe)?.place || null, [people, league]);
  const pause = activePause(profile.pauses);
  useEffect(() => {
    if (!on || !user) return undefined;
    const t = setTimeout(
      () =>
        syncPushProfile(user, {
          prefs,
          name: profile.displayName || '',
          squadCode: profile.squadCode || '',
          squads: (profile.squads || []).map((s) => ({ code: s.code, name: s.name })),
          summary: {
            nextDay: stats.nextRoutine?.name || '',
            weekKey: league.current.weekKey,
            lastMonth,
            week: stats.uniqueWeekDays,
            goal: stats.goal,
            streak: stats.streak,
            restLeft: stats.restDaysRemaining,
            restDay: getDateKey(new Date()),
            weekDays: stats.weekStrip.filter((d) => d.done || d.paused).map((d) => d.key),
            pausedUntil: pause?.to || null,
            lastWorkoutAt: counted[0]?.date || null,
            unit: profile.unit,
            place,
          },
        }),
      4000
    );
    return () => clearTimeout(t);
  }, [on, user, prefs, profile.displayName, profile.squadCode, profile.squads, profile.unit, stats, league, lastMonth, place, pause?.to, counted]);

  // Rest's up: only for when you're not in the app. The server holds an alarm from the start of the rest, in case the phone
  // gets locked. If you're still looking at the app a few seconds before the end, the alarm is called off (the app tells you
  // itself), and it's set again if you leave in those last seconds.
  const alarm = useRef(null); // { id, endsAt }: the one the server is holding
  const { awRef } = workout;
  const endsAt = workout.aw ? workout.rest.endsAt : null; // (finished or dropped: no more alarms)
  const callOff = useCallback(() => {
    // (when it simply ran out there's nothing to call off)
    if (alarm.current && alarm.current.endsAt > Date.now() + 400) cancelRestAlarm(user, alarm.current.id);
    alarm.current = null;
  }, [user]);
  const { unit } = profile;
  useEffect(() => {
    if (!on || !user || prefs.rest === false || !endsAt) return undefined;
    let next = null;
    (awRef.current?.exercises || []).some((ex) => {
      const sets = (ex.sets || []).filter((s) => s.type !== 'W');
      const i = sets.findIndex((s) => !isWorking(s));
      if (i < 0) return false;
      next = { exercise: metaOf(ex.id).name, setLabel: `set ${i + 1} of ${sets.length}`, weight: sets[i].weight || '', reps: sets[i].secs ? '' : sets[i].reps || '' };
      return true;
    });
    const set = () => {
      const id = `${endsAt}-${Date.now().toString(36)}`; // (each one its own, so one that was called off stays off)
      alarm.current = { id, endsAt };
      scheduleRestAlarm(user, { id, endsAt, unit, ...(next || {}) });
    };
    const looking = () => document.visibilityState === 'visible';
    const nearlyUp = () => looking() && alarm.current?.endsAt === endsAt && callOff();
    const onVis = () => {
      const left = endsAt - Date.now();
      if (!looking() && !alarm.current && left > 500) set();
      else if (left <= REST_QUIET) nearlyUp();
    };
    if (!looking() || endsAt - Date.now() > REST_QUIET) set();
    const t = setTimeout(nearlyUp, Math.max(0, endsAt - Date.now() - REST_QUIET));
    document.addEventListener('visibilitychange', onVis);
    // skipped, changed, or the workout's over: whatever was set for this rest is off
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', onVis);
      callOff();
    };
  }, [endsAt, on, user, prefs.rest, unit, callOff]); // eslint-disable-line react-hooks/exhaustive-deps
}
