// ============================================================================
// THE WORKOUT: starting one (with Marcus's numbers in the boxes), the rest
// timer, finishing, finishing by itself, picking it back up, and fixing or
// adding one afterwards.
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, setDoc, updateDoc, deleteDoc, getDoc } from 'firebase/firestore';
import { db, appId } from '../lib/firebase.js';
import { LOCAL_SESSION_KEY, LOCAL_REST_KEY, LOCAL_WORKOUTS_KEY, readLocalJSON, writeLocalJSON, removeLocalKey, readSavedRest } from '../lib/storage.js';
import { getDateKey } from '../lib/utils.js';
import { planWithDay, putDays } from '../lib/plans.js';
import { feedIn, squadCodes } from '../lib/squads.js';
import { sanitizeRoutine } from '../lib/routines.js';
import { AVATAR_COLORS } from '../constants.js';
import { playChime, triggerHaptic } from '../lib/feedback.js';
import { useSticky, clearSticky, HOUR } from '../hooks/useSticky.js';
import { autoFinishDue, autoFinishId, autoFeedId, buildAutoFinish, buildWorkoutDoc, canResume, IDLE_MIN } from '../lib/autoFinish.js';
import { applyEdit, buildLate, ripple } from '../lib/workoutEdit.js';
import { canEdit, canAddTo, countsFull, isRun, isWorking } from '../lib/rules.js';
import { buildLateRun, buildRun, distText, distUnit, editRun, paceText, runElapsed, timeText } from '../lib/runs.js';
import { convertSession } from '../lib/units.js';
import { planDay, wantsLight } from '../lib/coach.js';
import { isTimed } from '../lib/exerciseData.js';
import { notifyServer } from '../lib/push.js';
import { tidyPrepIn } from '../lib/prep.js';

// Remembered per workout; cleared when it's saved or dropped
const STICKY = ['wk-minimized', 'wk-prep', 'wk-open-warmup', 'wk-open-cooldown', 'wk-scroll', 'wk-now', 'finish-note', 'finish-template', 'finish-feel', 'finish-anyway'];
const byNewest = (a, b) => new Date(b.date || 0) - new Date(a.date || 0);
const timeZone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
};
let setN = 0;
export const newSetId = (exId) => `${exId}-${Date.now()}-${setN++}`;
// The boxes for a lift, filled with today's target
export const setsFromTarget = (exId, target, timed) =>
  (target?.sets || []).map((s) => ({
    id: newSetId(exId),
    type: 'N',
    weight: s.weight ?? '',
    ...(timed ? { secs: s.secs ?? 30, reps: '' } : { reps: s.reps ?? 8 }),
    completed: false,
  }));

export function useWorkout({ cloud, comms, bests, lifts, counted, metaOf, plates, showToast, onSaved, onAutoFinished, onDropped }) {
  const { user, profile, updateProfile, workouts, setRawWorkouts, withUser, saveSession, unitBase, weighIns } = cloud;
  const unit = profile.unit;

  const [aw, setAw] = useState(() => tidyPrepIn(convertSession(readLocalJSON(LOCAL_SESSION_KEY, null), unit, unitBase)));
  const awRef = useRef(aw);
  awRef.current = aw;
  const [minimized, setMinimized] = useSticky('wk-minimized', false, { ttl: 12 * HOUR, scope: aw?.startedAt });
  const [busy, setBusy] = useState(false);
  const [switchTo, setSwitchTo] = useState(null); // starting another one with sets already logged: ask first

  useEffect(() => {
    saveSession(aw);
    if (!aw) STICKY.forEach(clearSticky);
  }, [aw, saveSession]);
  // units switched mid-workout
  useEffect(() => {
    setAw((cur) => (cur ? convertSession(cur, unit, unitBase) : cur));
  }, [unit]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- rest
  const [rest, setRest] = useState(() => {
    const r = readSavedRest();
    return { endsAt: r.restEndTime, total: r.restTotalSec };
  });
  const [restDone, setRestDone] = useState(0);
  const soundRef = useRef(profile.soundEnabled);
  soundRef.current = profile.soundEnabled;
  useEffect(() => {
    if (rest.endsAt) writeLocalJSON(LOCAL_REST_KEY, { restEndTime: rest.endsAt, restTotalSec: rest.total });
    else removeLocalKey(LOCAL_REST_KEY);
    if (!rest.endsAt) return undefined;
    let t = 0;
    const check = () => {
      clearTimeout(t);
      const left = rest.endsAt - Date.now();
      if (left > 0) {
        t = setTimeout(check, left + 15);
        return;
      }
      setRest((r) => (r.endsAt === rest.endsAt ? { ...r, endsAt: null } : r));
      if (left < -8000) return; // it ran out while you were away: the push already said so
      setRestDone((k) => k + 1);
      triggerHaptic([20, 60, 20]);
      if (soundRef.current) playChime();
    };
    check();
    const onVis = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [rest.endsAt, rest.total]);
  const startRest = useCallback((sec) => setRest({ endsAt: Date.now() + sec * 1000, total: sec }), []);
  const adjustRest = useCallback((d) => setRest((r) => (r.endsAt ? { ...r, endsAt: Math.max(Date.now() + 5000, r.endsAt + d * 1000), total: Math.max(r.total, Math.ceil((r.endsAt + d * 1000 - Date.now()) / 1000)) } : r)), []);
  const stopRest = useCallback(() => setRest((r) => ({ ...r, endsAt: null })), []);

  // ---- every change counts as progress (for auto-finish)
  const edit = useCallback((u) => {
    setAw((prev) => {
      const next = typeof u === 'function' ? u(prev) : u;
      if (!next || !prev || next === prev) return next;
      return { ...next, lastProgressAt: Date.now() };
    });
  }, []);

  const live = useMemo(() => {
    let done = 0;
    let total = 0;
    (aw?.exercises || []).forEach((ex) =>
      (ex.sets || []).forEach((s) => {
        if (s.type === 'W') return;
        total++;
        if (s.completed) done++;
      })
    );
    return { done, total };
  }, [aw]);

  // ---- Marcus's numbers for a day (the Today card shows the same ones)
  const historyOf = useCallback((id) => lifts[id]?.recent || [], [lifts]);
  const targetsFor = useCallback((routine, light = false) => planDay({ exercises: routine?.exercises || [], historyOf, metaOf, unit, light }), [historyOf, metaOf, unit]);

  // ---- start
  const start = useCallback(
    (routine = null, force = false) => {
      const cur = awRef.current;
      const run = routine?.kind === 'run';
      if (cur && !force) {
        if (run && isRun(cur)) {
          setMinimized(false);
          return;
        }
        const touched = (isRun(cur) && runElapsed(cur) > 30) || (cur.exercises || []).some((ex) => (ex.sets || []).some((s) => s.completed)) || [...(cur.warmup || []), ...(cur.cooldown || [])].some((x) => x.completed);
        if (routine && routine.id === cur.routineId && !routine.express) {
          setMinimized(false);
          return;
        }
        if (touched) {
          triggerHaptic(10);
          setSwitchTo({ routine, run: isRun(cur), current: cur.name, setsDone: (cur.exercises || []).reduce((n, ex) => n + (ex.sets || []).filter(isWorking).length, 0) });
          return;
        }
      }
      if (run) {
        setAw({ kind: 'run', run: { mi: 0, paused: 0, at: null }, routineId: 'run', name: 'Run', category: 'Cardio', unit, startedAt: Date.now(), warmup: [], exercises: [], cooldown: [], lastProgressAt: Date.now(), tz: timeZone() });
        setRest((r) => ({ ...r, endsAt: null }));
        setMinimized(false);
        return;
      }
      const base = routine
        ? sanitizeRoutine(routine)
        : { id: 'custom', name: 'Freestyle Session', subtitle: '', category: 'Custom', warmup: [], exercises: [], cooldown: [] };
      const targets = targetsFor(base);
      setAw({
        routineId: base.id,
        express: Boolean(routine?.express),
        name: base.name,
        subtitle: base.subtitle,
        category: base.category,
        unit,
        startedAt: Date.now(),
        phase: base.warmup.length > 0 ? 'warmup' : 'lifts',
        warmup: base.warmup.map((w) => ({ ...w, completed: false })),
        exercises: base.exercises.map((ex, i) => ({ ...ex, k: newSetId(ex.id), coach: targets[i], sets: setsFromTarget(ex.id, targets[i], isTimed(metaOf(ex.id))) })),
        cooldown: base.cooldown.map((c) => ({ ...c, completed: false })),
        runTime: '',
        offerLight: wantsLight(targets, counted),
        lastProgressAt: Date.now(),
        tz: timeZone(), // the server's auto-finish check needs it
      });
      setRest((r) => ({ ...r, endsAt: null }));
      setMinimized(false);
    },
    [targetsFor, metaOf, unit, counted, setMinimized]
  );
  // a lighter week: every lift you haven't started gets lighter numbers
  const goLight = useCallback(
    (yes) =>
      edit((cur) => {
        if (!cur) return cur;
        if (!yes) return { ...cur, offerLight: null };
        const targets = planDay({ exercises: cur.exercises, historyOf, metaOf, unit, light: true });
        return {
          ...cur,
          offerLight: null,
          light: true,
          exercises: cur.exercises.map((ex, i) => (ex.sets.some((s) => s.completed) ? ex : { ...ex, coach: targets[i], sets: setsFromTarget(ex.id, targets[i], isTimed(metaOf(ex.id))) })),
        };
      }),
    [edit, historyOf, metaOf, unit]
  );
  // one lift, freshly planned (added or swapped in)
  const planLift = useCallback(
    (ex, light = false) => {
      const [t] = planDay({ exercises: [ex], historyOf, metaOf, unit, light });
      return { ...ex, coach: t, sets: setsFromTarget(ex.id, t, isTimed(metaOf(ex.id))) };
    },
    [historyOf, metaOf, unit]
  );

  // ---- saving
  const bw = weighIns.length ? Number(weighIns[weighIns.length - 1].weight) || 0 : 0;
  const putLocal = useCallback(
    (fn) =>
      setRawWorkouts((prev) => {
        const next = [...fn(prev)].sort(byNewest);
        writeLocalJSON(LOCAL_WORKOUTS_KEY, next);
        return next;
      }),
    [setRawWorkouts]
  );
  const workoutRef = (uid, id) => doc(db, 'artifacts', appId, 'users', uid, 'workouts', id);
  const feedRef = (id) => doc(db, 'artifacts', appId, 'public', 'data', 'squad_feed', id);
  // On this phone right away, and in the cloud (now, or once you're signed in)
  const save = useCallback(
    (docs) => {
      const ids = new Set(docs.map((d) => d.id));
      putLocal((prev) => [...docs, ...prev.filter((w) => !ids.has(w.id))]);
      withUser((u) => docs.forEach(({ id, ...data }) => setDoc(workoutRef(u.uid, id), data).catch((err) => console.error('Workout sync error:', err))));
    },
    [putLocal, withUser]
  );
  const drop = useCallback(
    (id) => {
      putLocal((prev) => prev.filter((w) => w.id !== id));
      withUser((u) => deleteDoc(workoutRef(u.uid, id)).catch((err) => console.error('Delete workout error:', err)));
    },
    [putLocal, withUser]
  );
  // one more thing about a saved workout
  const patchWorkout = useCallback(
    (id, patch) => {
      putLocal((prev) => prev.map((w) => (w.id === id ? { ...w, ...patch } : w)));
      withUser((u) => updateDoc(workoutRef(u.uid, id), patch).catch(() => {}));
    },
    [putLocal, withUser]
  );
  const du = distUnit(profile);
  const summaryOf = useCallback((w) => isRun(w) ? [timeText(w.run.secs), w.run.mi > 0 ? `${paceText(w.run.secs, w.run.mi, du)} a ${du === 'km' ? 'km' : 'mile'}` : ''].filter(Boolean).join(' · ') : `${Math.round(w.durationSec / 60)}m · ${w.completedSets} sets · ${Math.round(w.totalVolume).toLocaleString()} ${unit}`, [unit, du]);
  const post = useCallback(
    (w, feedId, { auto = false } = {}) => {
      const item = {
        squadCode: profile.squadCode || '',
        uid: user?.uid || 'me',
        userName: profile.displayName || 'Athlete',
        avatarColor: profile.avatarColor || AVATAR_COLORS[0],
        type: 'workout',
        title: isRun(w) ? (w.run.mi > 0 ? `Ran ${distText(w.run.mi, du)}` : 'Went for a run') : `Finished ${w.name}`,
        summary: summaryOf(w),
        prsCount: w.prsCount,
        workoutId: w.id,
        ...(auto ? { auto: true } : {}),
        createdAt: new Date(w.date).toISOString(),
        reactions: { fire: [], fist: [], trophy: [] },
      };
      if (!db || !profile.squadCode) {
        comms.addLocal({ ...item, id: `local-w-${w.id}` });
        return;
      }
      // it goes up in every squad you're in (and somebody who's in two of them with you hears about it once: the server sees to that)
      withUser((u) =>
        Promise.all(squadCodes(profile).map((code) => setDoc(feedRef(feedIn(feedId, code, profile.squadCode)), { ...item, squadCode: code, uid: u.uid })))
          .then(() => notifyServer(u, { kind: 'finished', all: true, itemId: feedId, workout: w.name, minutes: Math.round(w.durationSec / 60), sets: w.completedSets, prs: w.prsCount, ...(isRun(w) ? { run: w.run.mi > 0 ? distText(w.run.mi, du) : 'yes' } : {}) }))
          .catch((err) => console.error('Squad feed error:', err))
      );
    },
    [profile.squadCode, profile.squads, profile.displayName, profile.avatarColor, user, summaryOf, du, comms, withUser] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ---- finish
  const finish = useCallback(
    ({ note = '', saveTemplate = false, feel = null } = {}) => {
      const cur = awRef.current;
      if (!cur || busy) return;
      setBusy(true);
      try {
        const { doc: w } = buildWorkoutDoc(cur, { bests, metaOf, bw, unit, endAt: Date.now(), sessionNote: note, feel });
        const id = `w-${Math.round(cur.startedAt)}`;
        const feedId = `w-${user?.uid || 'me'}-${Math.round(cur.startedAt)}`;
        const saved = { ...w, id, feedId };
        save([saved]);
        // only workouts that count are worth telling the squad about
        if (countsFull(saved)) post(saved, feedId);
        if (saveTemplate && cur.routineId !== 'custom' && !cur.express) {
          // (into whichever plan it came from: you may have put another one up since you started)
          const from = planWithDay(profile, cur.routineId);
          const changed = (r) => ({
            ...r,
            warmup: cur.warmup.map(({ completed, did, doneSets, ...x }) => x),
            exercises: cur.exercises.map(({ sets, coach, effort, k, ...x }) => ({ ...x, targetSets: Math.max(1, sets.filter((s) => s.type !== 'W').length + (cur.light ? 1 : 0)) })),
            cooldown: cur.cooldown.map(({ completed, did, doneSets, ...x }) => x),
          });
          if (from) updateProfile(putDays(profile, from.id, from.days.map((r) => (r.id === cur.routineId ? changed(r) : r))));
        }
        setAw(null);
        stopRest();
        onSaved(saved, cur);
      } catch (err) {
        console.error('Finish workout error:', err);
        showToast('Could not save the workout. Try again');
      } finally {
        setBusy(false);
      }
    },
    [busy, bests, metaOf, bw, unit, user, save, post, profile, updateProfile, stopRest, onSaved, showToast]
  );

  // a run: off the clock (`aw`), or typed in
  const saveRun = useCallback(
    ({ secs, mi, note, feel, picKey = null, typed = false }) => {
      const cur = awRef.current;
      if (!typed && !isRun(cur)) return null;
      const at = typed ? Date.now() : Math.round(cur.startedAt);
      const feedId = `w-${user?.uid || 'me'}-${at}`;
      const saved = { ...buildRun({ secs, mi, typed, unit, note, feel, picKey: picKey || (typed ? null : cur.pic) || null }), id: `w-${at}`, feedId };
      save([saved]);
      if (countsFull(saved)) post(saved, feedId);
      if (!typed) setAw(null);
      onSaved(saved, saved);
      return saved;
    },
    [user, unit, save, post, onSaved]
  );

  // ---- it finishes itself: halfway or more through and untouched for 90 minutes, it's saved ending when you last
  // did something. A pop-up here, a push when the app is closed (the server runs the same check), and you can pick
  // it back up from the calendar the same day (until 2 AM for night sessions).
  const finishing = useRef(0);
  const latest = useRef({});
  latest.current = { bests, bw, unit, post };
  const autoFinish = useCallback(
    async (cur) => {
      if (!cur || finishing.current === cur.startedAt) return;
      finishing.current = cur.startedAt;
      const id = autoFinishId(cur);
      const { doc: w } = buildAutoFinish(cur, { bests: latest.current.bests, metaOf, bw: latest.current.bw, unit: latest.current.unit, now: Date.now() });
      const feedId = autoFeedId(user?.uid || 'me', cur);
      const saved = { ...w, id, feedId };
      try {
        // Already saved (by the server's check, or another phone)? Then just catch up here.
        let already = false;
        if (user && db) already = await getDoc(workoutRef(user.uid, id)).then((s) => s.exists(), () => false);
        if (!already) {
          save([saved]);
          if (countsFull(saved)) latest.current.post(saved, feedId, { auto: true });
          // out of the app right now (it can happen on some phones): a push too
          if (user && document.visibilityState === 'hidden') notifyServer(user, { kind: 'autoFinished', workout: cur.name, minutes: Math.round(saved.durationSec / 60), counts: saved.counts, canResume: canResume(saved) });
        }
      } finally {
        setAw((x) => (x && x.startedAt === cur.startedAt ? null : x));
        stopRest();
        triggerHaptic([16, 60, 16]);
        onAutoFinished(saved, cur, IDLE_MIN);
      }
    },
    [user, metaOf, save, stopRest, onAutoFinished]
  );
  const autoRef = useRef(autoFinish);
  autoRef.current = autoFinish;
  useEffect(() => {
    if (!aw?.startedAt) return undefined;
    const check = () => {
      const cur = awRef.current;
      if (cur && autoFinishDue(cur)) autoRef.current(cur);
    };
    const t = setTimeout(check, 1200); // after a launch, let the saved session settle first
    const iv = setInterval(check, 15000);
    const onVis = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearTimeout(t);
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [aw?.startedAt]);

  const removePost = useCallback(
    (w) => {
      const near = (f) => f.type === 'workout' && f.uid === (user?.uid || 'me') && (f.workoutId === w.id || f.id === w.feedId || (!f.workoutId && Math.abs(new Date(f.createdAt) - new Date(w.date)) < 3 * 60000));
      const items = comms.feedItems.filter(near);
      comms.removeLocal(near);
      withUser(() => {
        const ids = new Set([...(w.feedId ? [w.feedId, ...squadCodes(profile).map((code) => `${w.feedId}-${code}`)] : []), ...items.filter((f) => !String(f.id).startsWith('local')).map((f) => f.id)]);
        ids.forEach((id) => deleteDoc(feedRef(id)).catch(() => {}));
      });
      return items;
    },
    [comms, user, withUser, profile.squads] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const resume = useCallback(
    (w) => {
      if (!canResume(w)) return showToast('That one can only be resumed the same day');
      if (awRef.current) return showToast('Finish the workout you have going first');
      const s = tidyPrepIn(convertSession(w.autoFinished.session, unit, unitBase));
      triggerHaptic(12);
      // the clock carries on from the time you'd actually trained
      setAw({ ...s, startedAt: Date.now() - Math.max(0, Number(w.durationSec) || 0) * 1000, lastProgressAt: Date.now(), resumedFrom: w.id });
      setMinimized(false);
      drop(w.id);
      removePost(w);
      showToast(`Back in ${s.name}. The clock picks up where you left off`);
      return undefined;
    },
    [unit, unitBase, drop, removePost, setMinimized, showToast]
  );

  // ---- fixing the past
  const editPast = useCallback(
    (original, changes) => {
      if (!canEdit(original)) return showToast('That one is locked. Workouts can be edited for 7 days');
      if (isRun(original)) {
        const w = editRun(original, changes);
        save([w]);
        showToast('Saved your changes');
        return w;
      }
      const { doc: w, others } = applyEdit(original, changes, workouts, metaOf);
      save([w, ...others]);
      showToast('Saved your changes');
      return w;
    },
    [workouts, metaOf, save, showToast]
  );
  const addPast = useCallback(
    ({ dayKey, routine, exercises, minutes, note, run = null }) => {
      if (!canAddTo(dayKey)) return showToast('Too late to add one to that day');
      if (run) {
        const w = buildLateRun({ dayKey, ...run, unit, note });
        save([w]);
        return w;
      }
      const w = buildLate({ dayKey, routine, exercises, minutes, unit, bw, note, history: workouts, metaOf });
      save([w, ...ripple([w, ...workouts], w, metaOf)]);
      return w;
    },
    [unit, bw, workouts, metaOf, save, showToast]
  );
  const deletePast = useCallback(
    (id) => {
      const w = workouts.find((x) => x.id === id);
      if (!w) return;
      if (!canEdit(w)) {
        showToast('That one is locked. Workouts can be changed for 7 days');
        return;
      }
      const day = getDateKey(w.date);
      const rest1 = workouts.filter((x) => x.id !== id);
      drop(id);
      const changed = ripple(rest1, w, metaOf);
      if (changed.length) save(changed);
      const posts = removePost(w);
      onDropped(w);
      if (countsFull(w) && !rest1.some((x) => countsFull(x) && getDateKey(x.date) === day)) plates.unpay(day);
      showToast('Workout deleted', () => {
        save([w, ...ripple([w, ...rest1], w, metaOf)]);
        posts.forEach((f) => {
          if (String(f.id).startsWith('local')) comms.addLocal(f);
          else {
            const { id: _id, scope: _s, ...x } = f;
            const codes = f.id === w.feedId ? squadCodes(profile) : [f.squadCode];
            withUser(() => codes.forEach((code) => setDoc(feedRef(feedIn(f.id, code, f.squadCode)), { ...x, squadCode: code }).catch(() => {})));
          }
        });
      });
    },
    [workouts, drop, metaOf, save, removePost, plates, showToast, comms, withUser, profile.squads] // eslint-disable-line react-hooks/exhaustive-deps
  );

  return {
    aw, awRef, setAw, edit, live, minimized, setMinimized, busy, switchTo, setSwitchTo,
    rest, startRest, adjustRest, stopRest, restDone,
    start, goLight, planLift, targetsFor, finish, saveRun, resume, editPast, addPast, deletePast, patchWorkout, bw,
    discard: () => {
      setAw(null);
      stopRest();
      showToast('Workout dropped');
    },
  };
}
