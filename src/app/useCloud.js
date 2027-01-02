// ============================================================================
// YOUR DATA: the copy on this phone, kept in step with the cloud.
//  · Opens straight from the phone's copy (no waiting on the network); the
//    cloud catches up in the background.
//  · Anything you do before the sign-in answers is queued and sent after it.
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { doc, setDoc, onSnapshot, collection } from 'firebase/firestore';
import { auth, db, appId } from '../lib/firebase.js';
import { moving } from '../lib/google.js';
import { LOCAL_PROFILE_KEY, LOCAL_WORKOUTS_KEY, LOCAL_BW_KEY, LOCAL_SESSION_KEY, readLocalJSON, writeLocalJSON, removeLocalKey } from '../lib/storage.js';
import { sanitizeRoutine, dayHasWork } from '../lib/routines.js';
import { tidyPlans } from '../lib/plans.js';
import { tidyGoals } from '../lib/goals.js';
import { tidySquads } from '../lib/squads.js';
import { AVATAR_COLORS } from '../constants.js';
import { viewWorkouts, viewWeighIns } from '../lib/units.js';
import { docsFrom, keepFields, sameList } from '../lib/same.js';
import { goalAt, goalLogOf, planOf } from '../lib/trainPlan.js';

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
const list = (v) => (Array.isArray(v) ? v : []);

// A profile with every field the app relies on, whatever was saved
export const tidyProfile = (p = {}) => {
  const routines = list(p.routines).map(sanitizeRoutine).filter(dayHasWork); // (empty days don't get to stay)
  return {
    ...p,
    displayName: p.displayName || '',
    avatarColor: p.avatarColor || AVATAR_COLORS[0],
    accentColor: p.accentColor || 'cobalt',
    colorMode: p.colorMode === 'light' ? 'light' : 'dark',
    glass: p.glass === 'frosted' ? 'frosted' : 'clear',
    unit: p.unit === 'kg' ? 'kg' : 'lbs',
    barWeight: p.barWeight || (p.unit === 'kg' ? 20 : 45),
    weeklyTarget: p.weeklyTarget || 5,
    soundEnabled: p.soundEnabled !== false,
    ...tidySquads(p.squads, p.squadCode), // squads, squadCode
    placingsBy: obj(p.placingsBy) || {},
    routines,
    ...tidyPlans(p.plans, p.planId, routines), // plans, planId
    goals: tidyGoals(p.goals),
    pinnedNotes: obj(p.pinnedNotes) || {},
    customExercises: list(p.customExercises),
    muscleGoal: obj(p.muscleGoal)?.mode ? p.muscleGoal : null,
    pauses: list(p.pauses),
  };
};

const userDoc = (uid, ...path) => doc(db, 'artifacts', appId, 'users', uid, ...path);

export function useCloud({ onSession }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(() => {
    const saved = readLocalJSON(LOCAL_PROFILE_KEY, null);
    return saved ? { ...tidyProfile(saved), onboarded: saved.onboarded !== undefined ? Boolean(saved.onboarded) : true } : { ...tidyProfile(), onboarded: false };
  });
  // there's already a profile on this phone: show the app right away
  const [profileLoaded, setProfileLoaded] = useState(() => !auth || profile.onboarded);
  // the cloud copies of the profile and workouts have arrived (not just the phone's cache)
  const [cloudReady, setCloudReady] = useState({ profile: false, workouts: false });
  const [rawWorkouts, setRawWorkouts] = useState(() => list(readLocalJSON(LOCAL_WORKOUTS_KEY, [])));
  const [rawWeighIns, setRawWeighIns] = useState(() => list(readLocalJSON(LOCAL_BW_KEY, [])));
  const kept = useRef(null); // what's here now, for telling what a snapshot really changes
  kept.current = { workouts: rawWorkouts, weighIns: rawWeighIns };

  // ---- things to do once you're signed in (right away when you are)
  const userRef = useRef(null);
  const waiting = useRef([]);
  const withUser = useCallback((fn) => {
    if (!db) return;
    if (userRef.current) fn(userRef.current);
    else waiting.current.push(fn);
  }, []);

  // ---- sign in
  useEffect(() => {
    if (!auth) return undefined;
    (async () => {
      try {
        const token = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : window.__initial_auth_token || null;
        if (token) await signInWithCustomToken(auth, token);
        else {
          // (only if nobody's signed in yet: somebody who's connected Google would get a new, empty account)
          await auth.authStateReady();
          if (!auth.currentUser) await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Auth error:', err);
        setProfileLoaded(true);
      }
    })();
    return onAuthStateChanged(auth, (u) => {
      if (moving()) return; // (on your way to another account: the page is about to start over)
      userRef.current = u;
      setUser(u);
      if (!u) return;
      const todo = waiting.current;
      waiting.current = [];
      todo.forEach((fn) => {
        try {
          fn(u);
        } catch (err) {
          console.error('Queued save error:', err);
        }
      });
    });
  }, []);

  const onSessionRef = useRef(onSession);
  onSessionRef.current = onSession;
  const sessionReady = useRef(false); // the saved session has been read: this device may write its own
  const lastClear = useRef(0);
  const emptyDays = useRef(false); // the cloud still has days with nothing in them

  // ---- live copies from the cloud
  useEffect(() => {
    if (!user || !db) return undefined;
    sessionReady.current = false;
    // never leave the launch screen hanging if the network is flaky
    const fallback = setTimeout(() => setProfileLoaded(true), 5000);

    // Metadata changes too, so we hear when the cloud has answered even if nothing changed; a repeat is skipped
    let lastSig = null;
    const offProfile = onSnapshot(
      userDoc(user.uid, 'profile', 'main'),
      { includeMetadataChanges: true },
      (snap) => {
        if (!snap.metadata.fromCache) setCloudReady((r) => (r.profile ? r : { ...r, profile: true }));
        const sig = snap.exists() ? JSON.stringify(snap.data()) : `none:${snap.metadata.fromCache}`;
        if (sig === lastSig) return;
        lastSig = sig;
        if (snap.exists()) {
          const data = snap.data();
          emptyDays.current = list(data.routines).some((r) => !dayHasWork(r));
          setProfile((prev) => {
            const next = keepFields(prev, { ...tidyProfile({ ...prev, ...data }), onboarded: data.onboarded !== undefined ? Boolean(data.onboarded) : true });
            if (next !== prev) writeLocalJSON(LOCAL_PROFILE_KEY, next);
            return next;
          });
        } else if (snap.metadata.fromCache) {
          // Empty on-device cache (first launch of a version, or offline): keep the profile saved on the phone
          if (readLocalJSON(LOCAL_PROFILE_KEY, null) || navigator.onLine === false) setProfileLoaded(true);
          return;
        } else setProfile((prev) => ({ ...prev, routines: [], plans: [], planId: '', onboarded: false }));
        setProfileLoaded(true);
      },
      (err) => {
        console.error('Profile snapshot error:', err);
        setProfileLoaded(true);
      }
    );

    let seen = false;
    const offWorkouts = onSnapshot(
      collection(db, 'artifacts', appId, 'users', user.uid, 'workouts'),
      { includeMetadataChanges: true },
      (snap) => {
        if (!snap.metadata.fromCache) setCloudReady((r) => (r.workouts ? r : { ...r, workouts: true }));
        if (snap.empty && snap.metadata.fromCache) return; // keep the phone's copy until the server answers
        if (seen && snap.docChanges().length === 0) return; // only the sync state changed
        seen = true;
        const next = docsFrom(snap, kept.current.workouts).sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
        if (sameList(next, kept.current.workouts)) return; // (exactly what this phone already had: opening the app, mostly)
        kept.current.workouts = next;
        setRawWorkouts(next);
        writeLocalJSON(LOCAL_WORKOUTS_KEY, next);
      },
      (err) => console.error('Workouts snapshot error:', err)
    );

    const offWeighIns = onSnapshot(
      collection(db, 'artifacts', appId, 'users', user.uid, 'bodyweight'),
      (snap) => {
        if (snap.empty && snap.metadata.fromCache) return;
        const next = docsFrom(snap, kept.current.weighIns).sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
        if (sameList(next, kept.current.weighIns)) return;
        kept.current.weighIns = next;
        setRawWeighIns(next);
        writeLocalJSON(LOCAL_BW_KEY, next);
      },
      (err) => console.error('Bodyweight snapshot error:', err)
    );

    const offSession = onSnapshot(
      userDoc(user.uid, 'active_session', 'current'),
      (snap) => {
        const data = snap.exists() ? snap.data() : null;
        // Only one saved after this device last finished or dropped a workout, so a finished one can't come back
        if (data?.active && data?.payload && (Number(data.updatedAt) || 0) > lastClear.current) onSessionRef.current?.(data.payload);
        sessionReady.current = true;
      },
      (err) => {
        console.error('Session recovery error:', err);
        sessionReady.current = true;
      }
    );
    return () => {
      clearTimeout(fallback);
      offProfile();
      offWorkouts();
      offWeighIns();
      offSession();
    };
  }, [user]);

  // ---- the workout in progress: instantly to the phone, batched to the cloud
  const writeTimer = useRef(0);
  const flushRef = useRef(null);
  const saveSession = useCallback((aw) => {
    if (aw) writeLocalJSON(LOCAL_SESSION_KEY, aw);
    else removeLocalKey(LOCAL_SESSION_KEY);
    clearTimeout(writeTimer.current);
    flushRef.current = null;
    const u = userRef.current;
    if (!u || !db || !sessionReady.current) {
      if (!aw) lastClear.current = Date.now();
      return;
    }
    const ref = userDoc(u.uid, 'active_session', 'current');
    if (!aw) {
      lastClear.current = Date.now();
      setDoc(ref, { active: false, payload: null, updatedAt: Date.now() }).catch(() => {});
      return;
    }
    const flush = () => {
      flushRef.current = null;
      setDoc(ref, { active: true, payload: aw, updatedAt: Date.now() }).catch(() => {});
    };
    flushRef.current = flush;
    writeTimer.current = setTimeout(flush, 1500);
  }, []);
  // anything still waiting goes out the moment the app is put away
  useEffect(() => {
    const onHide = (e) => {
      if ((e.type === 'pagehide' || document.visibilityState === 'hidden') && flushRef.current) {
        clearTimeout(writeTimer.current);
        flushRef.current();
      }
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
    };
  }, []);

  // ---- saving the profile (never awaited: Firestore queues it on the phone and syncs when there's signal)
  // `whole`: what's in the patch takes the place of what was there. (Without it, the cloud keeps the bits of an
  // object that the new one hasn't got.)
  const updateProfile = useCallback(
    (patch, { whole = false } = {}) => {
      setProfile((prev) => {
        const next = { ...prev, ...patch };
        writeLocalJSON(LOCAL_PROFILE_KEY, next);
        return next;
      });
      withUser((u) => setDoc(userDoc(u.uid, 'profile', 'main'), patch, whole ? { mergeFields: Object.keys(patch) } : { merge: true }).catch((err) => console.error('Update profile error:', err)));
    },
    [withUser]
  );

  // ---- what the app sees: everything in the unit you use now (see units.js)
  const unitBase = profile.unitBase || profile.unit;
  const workouts = useMemo(() => viewWorkouts(rawWorkouts, profile.unit, unitBase), [rawWorkouts, profile.unit, unitBase]);
  const weighIns = useMemo(() => viewWeighIns(rawWeighIns, profile.unit, unitBase), [rawWeighIns, profile.unit, unitBase]);

  // ---- your goals over time, and pauses
  const plan = useMemo(() => planOf(profile), [profile.goalLog, profile.pauses, profile.goalLog ? 0 : profile.weeklyTarget]); // eslint-disable-line react-hooks/exhaustive-deps
  const settled = db ? cloudReady.profile : profileLoaded;
  useEffect(() => {
    if (!settled || !profile.onboarded) return;
    const patch = {};
    // from before these existed: what you had is what every past week gets
    if (!Array.isArray(profile.goalLog) || !profile.goalLog.length) patch.goalLog = goalLogOf(profile);
    if (!profile.unitBase) patch.unitBase = profile.unit;
    // a new goal took over this week
    const now = goalAt({ log: patch.goalLog || goalLogOf(profile) });
    if (now !== profile.weeklyTarget) patch.weeklyTarget = now;
    // days with nothing in them are already gone from the profile here (tidyProfile): take them out of the cloud too
    if (emptyDays.current) {
      emptyDays.current = false;
      patch.routines = profile.routines;
    }
    if (Object.keys(patch).length) updateProfile(patch);
  });

  return {
    user, profile, setProfile, updateProfile, profileLoaded, setProfileLoaded, cloudReady, settled,
    workouts, rawWorkouts, setRawWorkouts, weighIns, rawWeighIns, setRawWeighIns, unitBase, plan,
    withUser, saveSession,
  };
}
