import { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from 'react';
import { signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import {
  doc,
  setDoc,
  addDoc,
  deleteDoc,
  onSnapshot,
  collection,
  query,
  where,
} from 'firebase/firestore';
import {
  Dumbbell,
  Flame,
  Users,
  ChevronUp,
  X,
  TrendingUp,
  Undo2,
} from 'lucide-react';
import { auth, db, appId } from './lib/firebase.js';
import { playChime, playCelebrationChord, playExerciseComplete, triggerHaptic } from './lib/feedback.js';
import {
  LOCAL_PROFILE_KEY,
  LOCAL_WORKOUTS_KEY,
  LOCAL_BW_KEY,
  LOCAL_SESSION_KEY,
  LOCAL_REST_KEY,
  readLocalJSON,
  writeLocalJSON,
  removeLocalKey,
  readSavedRest,
} from './lib/storage.js';
import {
  clampNumber,
  getDateKey,
  getStartOfWeek,
  getStartOfMonth,
  safe1RM,
  formatDuration,
  computeRestAwareStreak,
} from './lib/utils.js';
import { getAccentTheme, EXERCISE_LIBRARY, MUSCLE_TARGETS, AVATAR_COLORS } from './constants.js';
import { sanitizeRoutine, parseWorkoutJSONImport } from './lib/routines.js';
import { splitColors, dayIdentity } from './lib/dayIdentity.js';
import { matchExercise } from './lib/exerciseLibrary.js';
import { useWakeLock } from './hooks/useWakeLock.js';
import { TodayTab } from './components/TodayTab.jsx';
import { WorkoutsTab, DayDetailEditor } from './components/WorkoutsTab.jsx';
import { ActiveWorkoutSheet } from './components/ActiveWorkoutSheet.jsx';
import { ProgressTab } from './components/ProgressTab.jsx';
import { SquadTab } from './components/SquadTab.jsx';
import { FinishWorkoutModal } from './components/modals/FinishWorkoutModal.jsx';
import { PlateCalculatorModal } from './components/modals/PlateCalculatorModal.jsx';
import { RoutineTransferModal } from './components/modals/RoutineTransferModal.jsx';
import { SettingsModal } from './components/modals/SettingsModal.jsx';
import { CelebrationBurst } from './components/CelebrationBurst.jsx';
import { OnboardingFlow, clearOnboardingDraft } from './components/OnboardingFlow.jsx';
import { WorkoutCompleteOverlay } from './components/WorkoutCompleteOverlay.jsx';
import { Aurora } from './components/fx.jsx';
import { CheerOverlay, CHEERS, isLive } from './components/LiveTraining.jsx';
import { MonthlyRecap } from './components/MonthlyRecap.jsx';
import { buildDuelInfo, DEMO_DUEL, demoRivalHistory, duelRecord, pointsPerWorkout, makeDemoDuel } from './lib/duel.js';
import { buildMonthlyRecap, recapMonths, monthKeyOf } from './lib/recap.js';
import { useSticky, clearSticky, pruneSticky, HOUR } from './hooks/useSticky.js';

// Remembered per workout; cleared when it's saved or discarded
const WORKOUT_STICKY_KEYS = ['wk-minimized', 'wk-abs', 'wk-run', 'wk-stretch', 'wk-scroll', 'finish-note', 'finish-template', 'finish-feel'];

const ZERO_DUEL = { score: 0, showUp: 0, work: 0, prs: 0, workouts: 0, sets: 0, prCount: 0, goal: 5, workPct: 0 };
const CHEERS_SEEN_KEY = 'forge_cheers_seen';
const recapSeenKey = (d) => `forge_recap_seen_${monthKeyOf(d)}`;

// ============================================================================
// MAIN FORGE APPLICATION (TUNED FOR IPHONE PRO MAX PWA)
// ============================================================================
const TAB_ITEMS = [
  { id: 'today', label: 'Today', icon: Flame },
  { id: 'workouts', label: 'Workouts', icon: Dumbbell },
  { id: 'progress', label: 'Progress', icon: TrendingUp },
  { id: 'squad', label: 'Squad', icon: Users },
];
const TAB_ORDER = TAB_ITEMS.map((t) => t.id);

export function ForgeAppInner() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [profileLoaded, setProfileLoaded] = useState(false);

  const [profile, setProfile] = useState(() => {
    const saved = readLocalJSON(LOCAL_PROFILE_KEY, null);
    if (saved) {
      return {
        displayName: saved.displayName || 'Athlete',
        avatarColor: saved.avatarColor || AVATAR_COLORS[0],
        accentColor: saved.accentColor || 'cobalt',
        colorMode: saved.colorMode === 'light' ? 'light' : 'dark',
        unit: saved.unit || 'lbs',
        barWeight: saved.barWeight || 45,
        weeklyTarget: saved.weeklyTarget || 5,
        soundEnabled: saved.soundEnabled !== false,
        squadCode: saved.squadCode || '',
        routines: Array.isArray(saved.routines) ? saved.routines.map(sanitizeRoutine) : [],
        pinnedNotes: saved.pinnedNotes || {},
        customExercises: Array.isArray(saved.customExercises) ? saved.customExercises : [],
        onboarded: saved.onboarded !== undefined ? Boolean(saved.onboarded) : true,
        duelStakes: saved.duelStakes || '',
        muscleGoal: saved.muscleGoal && saved.muscleGoal.mode ? saved.muscleGoal : null,
        duelStakesAt: Number(saved.duelStakesAt) || 0,
      };
    }
    return {
      displayName: '',
      avatarColor: AVATAR_COLORS[0],
      accentColor: 'cobalt',
      colorMode: 'dark',
      unit: 'lbs',
      barWeight: 45,
      weeklyTarget: 5,
      soundEnabled: true,
      squadCode: '',
      routines: [],
      pinnedNotes: {},
      customExercises: [],
      onboarded: false,
      duelStakes: '',
      duelStakesAt: 0,
      muscleGoal: null,
    };
  });

  const [workouts, setWorkouts] = useState(() => readLocalJSON(LOCAL_WORKOUTS_KEY, []) || []);
  const [bodyweightLogs, setBodyweightLogs] = useState(() => readLocalJSON(LOCAL_BW_KEY, []) || []);
  const [squadMembers, setSquadMembers] = useState([]);
  const [squadFeed, setSquadFeed] = useState([]);
  const [demoRivalEnabled, setDemoRivalEnabled] = useState(true);

  // Duel / live / cheers / recap
  // The demo rival's week (before you link a squad): about one workout every other day so far
  const [demoDuel, setDemoDuel] = useState(() => {
    const dayIdx = (new Date().getDay() + 6) % 7; // Mon = 0
    return makeDemoDuel(Math.round(((dayIdx + 1) / 7) * 82), 5, Math.max(1, Math.round((dayIdx + 1) * 0.55)));
  });
  const [demoExtraRivals] = useState([]); // extra demo rivals (unused outside the preview)
  const [demoLive, setDemoLive] = useState(null); // the demo rival "training right now"
  const [cheerQueue, setCheerQueue] = useState([]);
  const [recapMonth, setRecapMonth] = useState(null);
  const [recapSeenTick, setRecapSeenTick] = useState(0);
  const enqueueCheers = useCallback((items) => {
    setCheerQueue((q) => [...q, ...items.map((c, i) => ({ id: c.id || `${Date.now()}-${i}`, ...c }))].slice(0, 6));
  }, []);
  const enqueueCheersRef = useRef(enqueueCheers);

  // Navigation & UI
  // Where you were: kept for an hour so iOS reloading the app (e.g. after
  // switching to your music) drops you back on the same tab / day editor
  const [activeTab, setActiveTab] = useSticky('tab', 'today', { ttl: HOUR });
  const [toast, setToast] = useState(null);
  const toastLeaveTimerRef = useRef(null);
  const toastClearTimerRef = useRef(null);
  const [celebrateKey, setCelebrateKey] = useState(0);
  const [celebrateBig, setCelebrateBig] = useState(false);
  const [completion, setCompletion] = useState(null); // Workout Complete screen data
  const [restDoneKey, setRestDoneKey] = useState(0); // "Rest's over" flash
  const tabDirRef = useRef('right');
  const [showSettings, setShowSettings] = useState(false);
  const goTab = useCallback((id) => {
    setActiveTab((cur) => {
      if (id !== cur) tabDirRef.current = TAB_ORDER.indexOf(id) > TAB_ORDER.indexOf(cur) ? 'right' : 'left';
      return id;
    });
  }, [setActiveTab]);
  const [showStreakInfo, setShowStreakInfo] = useState(false);
  const [editingRoutineId, setEditingRoutineId] = useSticky('editing-day', null, { ttl: HOUR });
  useEffect(() => pruneSticky(), []);

  // Each screen keeps its own scroll position, like a native tab bar
  const viewKey = activeTab === 'workouts' && editingRoutineId ? `workouts:${editingRoutineId}` : activeTab;
  const scrollMem = useRef({});
  const viewKeyRef = useRef(viewKey);
  useEffect(() => {
    const onScroll = () => {
      scrollMem.current[viewKeyRef.current] = window.scrollY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useLayoutEffect(() => {
    if (viewKeyRef.current === viewKey) return undefined;
    viewKeyRef.current = viewKey;
    const y = scrollMem.current[viewKey] || 0;
    window.scrollTo(0, y);
    // charts and cards can settle a frame later
    const raf = requestAnimationFrame(() => window.scrollTo(0, y));
    return () => cancelAnimationFrame(raf);
  }, [viewKey]);
  const [showRoutineTransfer, setShowRoutineTransfer] = useState(false);

  // Active Workout State (Wall-clock timestamps for iOS lock-screen resilience)
  // Restored from the phone on launch, so iOS closing the app mid-workout loses nothing
  const [activeWorkout, setActiveWorkout] = useState(() => readLocalJSON(LOCAL_SESSION_KEY, null));
  const [workoutMinimized, setWorkoutMinimized] = useSticky('wk-minimized', false, { ttl: 12 * HOUR, scope: activeWorkout?.startedAt });
  const [nowTick, setNowTick] = useState(Date.now());
  const [restEndTime, setRestEndTime] = useState(() => readSavedRest().restEndTime);
  const [restTotalSec, setRestTotalSec] = useState(() => readSavedRest().restTotalSec);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Cloud session sync bookkeeping
  const sessionHydratedRef = useRef(false);
  const sessionWriteTimerRef = useRef(null);
  const sessionFlushRef = useRef(null);
  const lastSessionClearRef = useRef(0);

  // Modals
  const [plateCalcWeight, setPlateCalcWeight] = useState(null);
  const [finishModalOpen, setFinishModalOpen] = useState(false);

  const dismissToast = useCallback(() => {
    clearTimeout(toastLeaveTimerRef.current);
    clearTimeout(toastClearTimerRef.current);
    setToast((prev) => (prev ? { ...prev, leaving: true } : null));
    toastClearTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 240);
  }, []);

  const showToast = useCallback((msg, undoFn = null) => {
    clearTimeout(toastLeaveTimerRef.current);
    clearTimeout(toastClearTimerRef.current);
    const id = Date.now();
    setToast({ msg, undoFn, id, leaving: false });
    const holdMs = undoFn ? 4400 : 2300;
    toastLeaveTimerRef.current = setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? { ...prev, leaving: true } : prev));
    }, holdMs);
    toastClearTimerRef.current = setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, holdMs + 240);
  }, []);

  useEffect(() => {
    return () => {
      clearTimeout(toastLeaveTimerRef.current);
      clearTimeout(toastClearTimerRef.current);
    };
  }, []);

  const triggerCelebration = useCallback((big = false) => {
    setCelebrateBig(Boolean(big));
    setCelebrateKey((k) => k + 1);
    triggerHaptic([14, 40, 22]);
    if (profile.soundEnabled) playCelebrationChord();
  }, [profile.soundEnabled]);

  const allExercises = useMemo(() => {
    const customs = (Array.isArray(profile.customExercises) ? profile.customExercises : []).map((c) => {
      // Older custom lifts were saved as muscle "Other". If the name is a lift the
      // library knows (e.g. "DB Incline Press"), borrow its muscle + equipment.
      if (c.muscle && c.muscle !== 'Other' && c.pattern) return c;
      const known = matchExercise(c.name);
      if (!known) return c;
      return {
        ...c,
        muscle: c.muscle && c.muscle !== 'Other' ? c.muscle : known.muscle,
        equipment: c.equipment && c.equipment !== 'Custom' && c.equipment !== 'Other' ? c.equipment : known.equipment,
        pattern: c.pattern || known.pattern,
        compound: known.compound,
        recognizedAs: known.id,
      };
    });
    return [...EXERCISE_LIBRARY, ...customs];
  }, [profile.customExercises]);

  const exerciseById = useMemo(() => Object.fromEntries(allExercises.map((e) => [e.id, e])), [allExercises]);
  const getExerciseMeta = useCallback(
    (id) => exerciseById[id] || { id, name: id, muscle: 'Other', equipment: 'Barbell' },
    [exerciseById]
  );

  // Keep iPhone Safari chrome / overscroll synced to Dark or Light mode
  useEffect(() => {
    const isLight = profile.colorMode === 'light';
    const bg = isLight ? '#F3F4F6' : '#09090B';
    document.documentElement.style.backgroundColor = bg;
    document.documentElement.style.colorScheme = isLight ? 'light' : 'dark';
    document.body.style.backgroundColor = bg;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', bg);
    // iOS only reads this at launch: dark clock/battery for light mode, white over the dark app
    const statusBar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (statusBar) statusBar.setAttribute('content', isLight ? 'default' : 'black-translucent');
  }, [profile.colorMode]);

  // ============================================================================
  // 1. FIREBASE AUTH INIT
  // ============================================================================
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      setProfileLoaded(true);
      return;
    }
    const initAuth = async () => {
      try {
        const initToken =
          typeof __initial_auth_token !== 'undefined'
            ? __initial_auth_token
            : typeof window !== 'undefined' && window.__initial_auth_token
            ? window.__initial_auth_token
            : null;
        if (initToken) {
          await signInWithCustomToken(auth, initToken);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Auth error:', err);
        setProfileLoaded(true);
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) setProfileLoaded(true);
    });
    return () => unsub();
  }, []);

  // ============================================================================
  // 2. FIRESTORE PRIVATE SYNC
  // ============================================================================
  useEffect(() => {
    if (!user || !db) return;
    sessionHydratedRef.current = false;

    // Never leave the launch screen hanging if the network is flaky
    const loadFallbackTimer = setTimeout(() => setProfileLoaded(true), 5000);

    const profileRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main');
    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        if (!snap.exists() && snap.metadata.fromCache) {
          // Empty on-device cache (first launch of this version, or offline): keep the profile
          // saved on the phone instead of treating this as a brand-new user.
          const hasLocalProfile = Boolean(readLocalJSON(LOCAL_PROFILE_KEY, null));
          if (hasLocalProfile || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
            setProfileLoaded(true);
          }
          return;
        }
        if (snap.exists()) {
          const data = snap.data();
          setProfile((prev) => {
            const next = {
              ...prev,
              ...data,
              colorMode: data.colorMode === 'light' ? 'light' : 'dark',
              routines: Array.isArray(data.routines) ? data.routines.map(sanitizeRoutine) : [],
              onboarded: data.onboarded !== undefined ? Boolean(data.onboarded) : true,
            };
            writeLocalJSON(LOCAL_PROFILE_KEY, next);
            return next;
          });
        } else {
          setProfile((prev) => ({
            ...prev,
            routines: [],
            onboarded: false,
          }));
        }
        setProfileLoaded(true);
      },
      (err) => {
        console.error('Profile snapshot error:', err);
        setProfileLoaded(true);
      }
    );

    const workoutsRef = collection(db, 'artifacts', appId, 'users', user.uid, 'workouts');
    const unsubWorkouts = onSnapshot(
      workoutsRef,
      (snap) => {
        if (snap.empty && snap.metadata.fromCache) return; // keep phone copy until the server answers
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
        setWorkouts(list);
        writeLocalJSON(LOCAL_WORKOUTS_KEY, list);
      },
      (err) => console.error('Workouts snapshot error:', err)
    );

    const bwRef = collection(db, 'artifacts', appId, 'users', user.uid, 'bodyweight');
    const unsubBw = onSnapshot(
      bwRef,
      (snap) => {
        if (snap.empty && snap.metadata.fromCache) return; // keep phone copy until the server answers
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
        setBodyweightLogs(list);
        writeLocalJSON(LOCAL_BW_KEY, list);
      },
      (err) => console.error('Bodyweight snapshot error:', err)
    );

    const sessionRef = doc(db, 'artifacts', appId, 'users', user.uid, 'active_session', 'current');
    const unsubSession = onSnapshot(
      sessionRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          // Only pick up a cloud session saved after this device last finished/discarded one,
          // so a finished workout can never come back.
          if (data?.active && data?.payload && (Number(data.updatedAt) || 0) > lastSessionClearRef.current) {
            setActiveWorkout((prev) => prev || data.payload);
          }
        }
        // Only after the saved session has been read may this device write its own
        sessionHydratedRef.current = true;
      },
      (err) => {
        console.error('Session recovery error:', err);
        sessionHydratedRef.current = true;
      }
    );

    return () => {
      clearTimeout(loadFallbackTimer);
      unsubProfile();
      unsubWorkouts();
      unsubBw();
      unsubSession();
    };
  }, [user]);

  // Save the in-progress workout: instantly to the phone, batched to the cloud
  useEffect(() => {
    if (activeWorkout) writeLocalJSON(LOCAL_SESSION_KEY, activeWorkout);
    else {
      removeLocalKey(LOCAL_SESSION_KEY);
      WORKOUT_STICKY_KEYS.forEach(clearSticky);
    }

    clearTimeout(sessionWriteTimerRef.current);
    sessionFlushRef.current = null;
    if (!user || !db || !sessionHydratedRef.current) return;

    const sessionRef = doc(db, 'artifacts', appId, 'users', user.uid, 'active_session', 'current');
    if (!activeWorkout) {
      lastSessionClearRef.current = Date.now();
      setDoc(sessionRef, { active: false, payload: null, updatedAt: Date.now() }).catch(() => {});
      return;
    }
    const flush = () => {
      sessionFlushRef.current = null;
      setDoc(sessionRef, { active: true, payload: activeWorkout, updatedAt: Date.now() }).catch(() => {});
    };
    sessionFlushRef.current = flush;
    sessionWriteTimerRef.current = setTimeout(flush, 1500);
  }, [activeWorkout, user]);

  // Push any pending cloud save right away when the app goes to the background
  useEffect(() => {
    const onHide = (e) => {
      if ((e.type === 'pagehide' || document.visibilityState === 'hidden') && sessionFlushRef.current) {
        clearTimeout(sessionWriteTimerRef.current);
        sessionFlushRef.current();
      }
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
    };
  }, []);

  // Keep the rest timer across app restarts
  useEffect(() => {
    if (restEndTime) writeLocalJSON(LOCAL_REST_KEY, { restEndTime, restTotalSec });
    else removeLocalKey(LOCAL_REST_KEY);
  }, [restEndTime, restTotalSec]);

  useWakeLock(Boolean(activeWorkout));

  // ============================================================================
  // 3. FIRESTORE SQUAD SYNC
  // ============================================================================
  useEffect(() => {
    if (!user || !db || !profile.squadCode) {
      setSquadMembers([]);
      setSquadFeed([]);
      return;
    }

    // Filtered on the server: only this squad's members and feed are downloaded
    const membersRef = query(
      collection(db, 'artifacts', appId, 'public', 'data', 'squad_members'),
      where('squadCode', '==', profile.squadCode)
    );
    const unsubMembers = onSnapshot(
      membersRef,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((m) => m.squadCode === profile.squadCode);
        setSquadMembers(list);
      },
      (err) => console.error('Squad members error:', err)
    );

    const feedRef = query(
      collection(db, 'artifacts', appId, 'public', 'data', 'squad_feed'),
      where('squadCode', '==', profile.squadCode)
    );
    const unsubFeed = onSnapshot(
      feedRef,
      (snap) => {
        const all = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((f) => f.squadCode === profile.squadCode);
        // Cheers are delivered as a pop-up to the person they're for, never shown in the feed
        const list = all
          .filter((f) => f.type !== 'cheer')
          .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
          .slice(0, 25);
        setSquadFeed(list);

        const seen = new Set(readLocalJSON(CHEERS_SEEN_KEY, []) || []);
        const fresh = all
          .filter(
            (f) =>
              f.type === 'cheer' &&
              f.toUid === user.uid &&
              !seen.has(f.id) &&
              Date.now() - new Date(f.createdAt || 0).getTime() < 2 * 3600 * 1000
          )
          .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
        if (fresh.length > 0) {
          writeLocalJSON(CHEERS_SEEN_KEY, [...seen, ...fresh.map((f) => f.id)].slice(-80));
          enqueueCheersRef.current(
            fresh.map((f) => ({ id: f.id, emoji: f.emoji || '🔥', fromName: f.userName || 'Your squad', text: f.text || 'is cheering you on' }))
          );
        }
        // Tidy up: delivered or stale cheers addressed to me are removed so the feed stays small
        all
          .filter((f) => f.type === 'cheer' && f.toUid === user.uid && (seen.has(f.id) || fresh.some((x) => x.id === f.id) || Date.now() - new Date(f.createdAt || 0).getTime() >= 2 * 3600 * 1000))
          .forEach((f) => deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'squad_feed', f.id)).catch(() => {}));
      },
      (err) => console.error('Squad feed error:', err)
    );

    return () => {
      unsubMembers();
      unsubFeed();
    };
  }, [user, profile.squadCode]);

  const updateProfile = useCallback(
    async (patch) => {
      setProfile((prev) => {
        const next = { ...prev, ...patch };
        writeLocalJSON(LOCAL_PROFILE_KEY, next);
        return next;
      });
      if (!user || !db) return;
      // Not awaited: Firestore queues the write on the phone and syncs when there's signal
      const profileRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main');
      setDoc(profileRef, patch, { merge: true }).catch((err) => console.error('Update profile error:', err));
    },
    [user]
  );

  const completeOnboarding = useCallback(
    async (setup) => {
      const nextProfile = {
        displayName: (setup.displayName || 'Athlete').trim().slice(0, 24) || 'Athlete',
        avatarColor: setup.avatarColor || AVATAR_COLORS[0],
        accentColor: setup.accentColor || 'cobalt',
        colorMode: setup.colorMode === 'light' ? 'light' : 'dark',
        unit: setup.unit || 'lbs',
        barWeight: setup.unit === 'kg' ? 20 : 45,
        weeklyTarget: clampNumber(setup.weeklyTarget || 5, 3, 7),
        soundEnabled: true,
        squadCode: (setup.squadCode || '').trim().toUpperCase(),
        routines: Array.isArray(setup.routines) ? setup.routines.map(sanitizeRoutine) : [],
        pinnedNotes: {},
        customExercises: Array.isArray(setup.customExercises) ? setup.customExercises : [],
        onboarded: true,
      };
      await updateProfile(nextProfile);
      clearOnboardingDraft();
      triggerCelebration(true);
      showToast(
        nextProfile.routines.length > 0
          ? `Welcome, ${nextProfile.displayName}! Loaded ${nextProfile.routines.length} workout days`
          : `Welcome to FORGE, ${nextProfile.displayName}!`
      );
    },
    [updateProfile, triggerCelebration, showToast]
  );

  // ============================================================================
  // WALL-CLOCK HEARTBEAT
  // ============================================================================
  useEffect(() => {
    if (!activeWorkout && !restEndTime) return;
    const iv = setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (restEndTime && now >= restEndTime) {
        setRestEndTime(null);
        setRestDoneKey((k) => k + 1);
        triggerHaptic([20, 60, 20]);
        if (profile.soundEnabled) playChime();
      }
    }, 500);
    return () => clearInterval(iv);
  }, [activeWorkout, restEndTime, profile.soundEnabled]);

  const workoutElapsedSec = activeWorkout ? Math.max(0, Math.floor((nowTick - activeWorkout.startedAt) / 1000)) : 0;
  const restRemainingSec = restEndTime ? Math.max(0, Math.ceil((restEndTime - nowTick) / 1000)) : 0;

  // ============================================================================
  // DERIVED ANALYTICS & STATS
  // ============================================================================
  const stats = useMemo(() => {
    const startWeek = getStartOfWeek();
    const startMonth = getStartOfMonth();

    const weekWorkouts = workouts.filter((w) => new Date(w.date) >= startWeek);
    const monthWorkouts = workouts.filter((w) => new Date(w.date) >= startMonth);

    const uniqueWeekDaysSet = new Set(weekWorkouts.map((w) => getDateKey(w.date)));
    const uniqueMonthDays = new Set(monthWorkouts.map((w) => getDateKey(w.date))).size;
    const streakInfo = computeRestAwareStreak(workouts, profile.weeklyTarget);

    const weekVolume = weekWorkouts.reduce((sum, w) => sum + (Number(w.totalVolume) || 0), 0);

    const weekStrip = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startWeek);
      d.setDate(startWeek.getDate() + i);
      const key = getDateKey(d);
      return {
        label: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][i],
        key,
        done: uniqueWeekDaysSet.has(key),
        isToday: key === getDateKey(new Date()),
      };
    });

    const lastExerciseMap = {};
    const prMap = {};
    const recentPRs = [];
    let prsWeek = 0;

    [...workouts].reverse().forEach((w) => {
      if (new Date(w.date) >= startWeek && w.prsCount) prsWeek += w.prsCount;
      if (Array.isArray(w.prs)) {
        w.prs.forEach((p) => recentPRs.push({ ...p, date: w.date }));
      }
      (w.exercises || []).forEach((ex) => {
        const workingSets = (ex.sets || []).filter((s) => s.completed && s.type !== 'W');
        if (workingSets.length > 0) {
          lastExerciseMap[ex.id] = { date: w.date, sets: workingSets };
        }
        workingSets.forEach((s) => {
          const wVal = clampNumber(s.weight, 0, 2500);
          const rVal = clampNumber(s.reps, 0, 100);
          const e1rm = safe1RM(wVal, rVal);
          const cur = prMap[ex.id] || { best1RM: 0, bestWeight: 0, bestVolume: 0, date: w.date };
          if (e1rm > cur.best1RM) {
            cur.best1RM = e1rm;
            cur.date = w.date;
          }
          if (wVal > cur.bestWeight) cur.bestWeight = wVal;
          if (wVal * rVal > cur.bestVolume) cur.bestVolume = Math.round(wVal * rVal);
          prMap[ex.id] = cur;
        });
      });
    });

    const muscleVolume = {};
    Object.keys(MUSCLE_TARGETS).forEach((m) => (muscleVolume[m] = 0));
    weekWorkouts.forEach((w) => {
      (w.exercises || []).forEach((ex) => {
        const meta = getExerciseMeta(ex.id);
        const count = (ex.sets || []).filter((s) => s.completed && s.type !== 'W').length;
        if (muscleVolume[meta.muscle] !== undefined) muscleVolume[meta.muscle] += count;
      });
    });

    let nextRoutine = profile.routines.length > 0 ? profile.routines[0] : null;
    if (workouts.length > 0 && profile.routines.length > 0) {
      // The most recent workout that was one of your days (freestyle/roulette sessions don't move the rotation)
      const lastDay = workouts.find((w) => profile.routines.some((r) => r.id === w.routineId));
      const idx = lastDay ? profile.routines.findIndex((r) => r.id === lastDay.routineId) : -1;
      if (idx !== -1) nextRoutine = profile.routines[(idx + 1) % profile.routines.length];
    }

    const lastByRoutine = {};
    workouts.forEach((w) => {
      if (w.routineId && !lastByRoutine[w.routineId]) {
        lastByRoutine[w.routineId] = w.date;
      }
    });

    return {
      weekWorkouts,
      monthWorkouts,
      weekVolume,
      uniqueWeekDays: uniqueWeekDaysSet.size,
      uniqueMonthDays,
      streak: streakInfo.streak,
      allowedRest: streakInfo.allowedRest,
      restDaysRemaining: streakInfo.restDaysRemaining,
      streakAliveThisWeek: streakInfo.streakAliveThisWeek,
      weekStrip,
      lastExerciseMap,
      prMap,
      recentPRs: recentPRs.reverse().slice(0, 4),
      muscleVolume,
      nextRoutine,
      lastByRoutine,
      prsWeek,
    };
  }, [workouts, profile.routines, profile.weeklyTarget, getExerciseMeta]);

  // ============================================================================
  // WEEKLY DUEL · LIVE TRAINING · CHEERS · MONTHLY RECAP
  // ============================================================================
  const duelInfo = useMemo(() => buildDuelInfo(workouts, profile.weeklyTarget), [workouts, profile.weeklyTarget]);

  const squadOthers = useMemo(() => squadMembers.filter((m) => m.uid !== user?.uid), [squadMembers, user]);

  const duelMe = useMemo(
    () => ({
      uid: user?.uid || 'me',
      name: profile.displayName || 'You',
      avatarColor: profile.avatarColor,
      duel: duelInfo.current,
      history: duelInfo.history,
    }),
    [user, profile.displayName, profile.avatarColor, duelInfo]
  );

  const duelOpponents = useMemo(() => {
    if (squadOthers.length > 0) {
      return squadOthers.map((m) => ({
        uid: m.uid,
        name: m.name || 'Athlete',
        avatarColor: m.avatarColor,
        // A score from an older week means they haven't opened the app this week yet
        duel: m.duelWeek === duelInfo.current.weekKey && m.duel ? m.duel : { ...ZERO_DUEL, goal: m.weeklyTarget || 5 },
        history: m.duelHistory || {},
      }));
    }
    if (!demoRivalEnabled) return [];
    return [{ ...DEMO_DUEL, duel: demoDuel, history: demoRivalHistory(duelInfo.history) }, ...demoExtraRivals];
  }, [squadOthers, demoRivalEnabled, demoDuel, demoExtraRivals, duelInfo]);

  // Stakes are shared: whoever edited them last wins
  const duelStakes = useMemo(() => {
    let best = { text: profile.duelStakes || '', at: Number(profile.duelStakesAt) || 0 };
    squadOthers.forEach((m) => {
      if ((Number(m.duelStakesAt) || 0) > best.at) best = { text: m.duelStakes || '', at: Number(m.duelStakesAt) };
    });
    return best.text;
  }, [profile.duelStakes, profile.duelStakesAt, squadOthers]);

  const saveDuelStakes = useCallback(
    (text) => {
      updateProfile({ duelStakes: text, duelStakesAt: Date.now() });
      showToast(text ? 'Stakes set. No backing out now.' : 'Stakes cleared');
    },
    [updateProfile, showToast]
  );

  // Who's training right now
  const livePeople = useMemo(() => {
    const real = squadOthers
      .filter((m) => isLive(m.live))
      .map((m) => ({ uid: m.uid, name: m.name || 'Athlete', avatarColor: m.avatarColor, live: m.live }));
    if (squadOthers.length > 0) return real;
    return demoRivalEnabled && demoLive
      ? [{ uid: DEMO_DUEL.uid, name: DEMO_DUEL.name, avatarColor: DEMO_DUEL.avatarColor, live: demoLive }]
      : [];
  }, [squadOthers, demoRivalEnabled, demoLive]);

  // My own live session, shared with the squad (debounced; cleared when the workout ends)
  const liveSets = useMemo(() => {
    if (!activeWorkout) return { done: 0, total: 0 };
    let done = 0;
    let total = 0;
    (activeWorkout.exercises || []).forEach((ex) =>
      (ex.sets || []).forEach((st) => {
        if (st.type === 'W') return;
        total++;
        if (st.completed) done++;
      })
    );
    return { done, total };
  }, [activeWorkout]);

  const liveSentRef = useRef(false);
  const activeStartedAt = activeWorkout ? activeWorkout.startedAt : 0;
  const activeName = activeWorkout ? activeWorkout.name : '';
  useEffect(() => {
    if (!user || !db || !profile.squadCode) return;
    const memberRef = doc(db, 'artifacts', appId, 'public', 'data', 'squad_members', `${profile.squadCode}_${user.uid}`);
    if (!activeStartedAt) {
      if (!liveSentRef.current) return;
      liveSentRef.current = false;
      setDoc(memberRef, { live: { active: false, updatedAt: Date.now() } }, { merge: true }).catch(() => {});
      return;
    }
    const t = setTimeout(() => {
      liveSentRef.current = true;
      setDoc(
        memberRef,
        {
          live: {
            active: true,
            name: activeName,
            setsDone: liveSets.done,
            setsTotal: liveSets.total,
            startedAt: activeStartedAt,
            updatedAt: Date.now(),
          },
        },
        { merge: true }
      ).catch(() => {});
    }, 3000);
    return () => clearTimeout(t);
  }, [user, profile.squadCode, activeStartedAt, activeName, liveSets.done, liveSets.total]);

  // Send a cheer to someone who's training
  const sendCheer = useCallback(
    (person, cheer) => {
      const first = (person.name || 'them').replace(' (Demo)', '').split(' ')[0];
      if (String(person.uid).startsWith('demo')) {
        // The demo rival "replies" so you can feel both sides
        setTimeout(() => enqueueCheers([{ emoji: '🙌', fromName: first, text: 'says thanks for the hype!' }]), 2200);
        return;
      }
      if (!user || !db || !profile.squadCode) return;
      addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'squad_feed'), {
        squadCode: profile.squadCode,
        type: 'cheer',
        toUid: person.uid,
        emoji: cheer.emoji,
        text: cheer.text,
        uid: user.uid,
        userName: profile.displayName || 'Athlete',
        createdAt: new Date().toISOString(),
      }).catch((err) => console.error('Cheer error:', err));
    },
    [user, profile.squadCode, profile.displayName, enqueueCheers]
  );

  // Incoming cheers: one at a time, ~3 s each, even mid-workout
  const currentCheer = cheerQueue[0] || null;
  useEffect(() => {
    if (!currentCheer) return;
    triggerHaptic([12, 50, 12]);
    if (profile.soundEnabled) playExerciseComplete();
    const t = setTimeout(() => setCheerQueue((q) => q.slice(1)), 2900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCheer?.id]);

  // Demo: before you have a squad, the demo rival cheers you once per workout after your 3rd set
  const demoCheeredRef = useRef(0);
  useEffect(() => {
    if (!activeStartedAt || squadOthers.length > 0 || !demoRivalEnabled) return;
    if (demoCheeredRef.current === activeStartedAt || liveSets.done < 3) return;
    demoCheeredRef.current = activeStartedAt;
    setTimeout(() => enqueueCheers([{ emoji: '🔥', fromName: 'Marcus (Demo)', text: CHEERS[0].text }]), 1400);
  }, [activeStartedAt, liveSets.done, squadOthers.length, demoRivalEnabled, enqueueCheers]);

  // Demo rival's live workout moves along on its own, then lands in the duel
  const demoLiveRef = useRef(demoLive);
  demoLiveRef.current = demoLive;
  useEffect(() => {
    if (!demoLive) return;
    const iv = setInterval(() => {
      const cur = demoLiveRef.current;
      if (!cur) return;
      if (cur.setsDone + 1 < cur.setsTotal) {
        setDemoLive({ ...cur, setsDone: cur.setsDone + 1, updatedAt: Date.now() });
        return;
      }
      const pts = pointsPerWorkout(5);
      setDemoLive(null);
      setDemoDuel((d) => makeDemoDuel(d.score + pts, d.goal || 5, (d.workouts || 0) + 1));
      showToast(`Marcus finished ${cur.name} · +${pts} duel pts`);
    }, 20000);
    return () => clearInterval(iv);
  }, [Boolean(demoLive), showToast]); // eslint-disable-line react-hooks/exhaustive-deps

  // Monthly recap
  const recapList = useMemo(() => recapMonths(workouts), [workouts]);
  const recapData = useMemo(
    () => (recapMonth ? buildMonthlyRecap(workouts, getExerciseMeta, profile.weeklyTarget, recapMonth) : null),
    [recapMonth, workouts, getExerciseMeta, profile.weeklyTarget]
  );
  const recapDuel = useMemo(() => {
    if (!recapData || duelOpponents.length !== 1) return null;
    const rival = duelOpponents[0];
    const mine = {};
    Object.keys(duelInfo.history).forEach((k) => {
      const d = new Date(`${k}T00:00:00`);
      if (d >= recapData.start && d < recapData.end) mine[k] = duelInfo.history[k];
    });
    return { ...duelRecord(mine, rival.history, duelInfo.current.weekKey), rivalName: rival.name.replace(' (Demo)', '') };
  }, [recapData, duelOpponents, duelInfo]);

  // "Your November recap is ready" for the first two weeks of the next month
  const recapPromptMonth = useMemo(() => {
    const now = new Date();
    if (now.getDate() > 14) return null;
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    if (readLocalJSON(recapSeenKey(prev), false)) return null;
    return recapList.some((d) => monthKeyOf(d) === monthKeyOf(prev)) ? prev : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recapList, recapSeenTick]);

  const openRecap = useCallback((month) => {
    triggerHaptic(10);
    writeLocalJSON(recapSeenKey(month), true);
    setRecapSeenTick((t) => t + 1);
    setRecapMonth(month);
  }, []);

  useEffect(() => {
    if (!user || !db || !profile.squadCode) return;
    const memberRef = doc(
      db,
      'artifacts',
      appId,
      'public',
      'data',
      'squad_members',
      `${profile.squadCode}_${user.uid}`
    );
    setDoc(
      memberRef,
      {
        squadCode: profile.squadCode,
        uid: user.uid,
        name: profile.displayName || 'Athlete',
        avatarColor: profile.avatarColor || AVATAR_COLORS[0],
        weeklyTarget: profile.weeklyTarget || 5,
        workoutsCountWeek: stats.uniqueWeekDays,
        workoutsCountMonth: stats.uniqueMonthDays,
        workoutsCountAll: workouts.length,
        streak: stats.streak,
        prsWeek: stats.prsWeek,
        duelWeek: duelInfo.current.weekKey,
        duel: duelInfo.current,
        duelHistory: duelInfo.history,
        duelStakes: profile.duelStakes || '',
        duelStakesAt: Number(profile.duelStakesAt) || 0,
        lastActive: new Date().toISOString(),
      },
      { merge: true }
    ).catch(() => {});
  }, [
    user,
    profile.squadCode,
    profile.displayName,
    profile.avatarColor,
    profile.weeklyTarget,
    stats.uniqueWeekDays,
    stats.uniqueMonthDays,
    stats.streak,
    stats.prsWeek,
    workouts.length,
    duelInfo,
    profile.duelStakes,
    profile.duelStakesAt,
  ]);

  // ============================================================================
  // START & FINISH WORKOUT
  // ============================================================================
  const startWorkout = (routine = null) => {
    const isCustom = !routine;
    const base = isCustom
      ? { id: 'custom', name: 'Freestyle Session', subtitle: 'Custom Workout', category: 'Custom', warmup: [], exercises: [], cooldown: [] }
      : sanitizeRoutine(routine);

    const exercises = base.exercises.map((ex) => {
      const prev = stats.lastExerciseMap[ex.id];
      const targetSets = ex.targetSets || 3;
      const defaultW = prev?.sets?.[0]?.weight ?? '';
      const parsedReps = parseInt(String(ex.targetReps).split('-')[0], 10) || 8;

      const sets = Array.from({ length: targetSets }, (_, idx) => ({
        id: `${ex.id}-${Date.now()}-${idx}`,
        type: 'N',
        weight: prev?.sets?.[idx]?.weight ?? defaultW,
        reps: prev?.sets?.[idx]?.reps ?? parsedReps,
        rir: '',
        completed: false,
      }));
      return { ...ex, sets };
    });

    setActiveWorkout({
      routineId: base.id,
      express: Boolean(routine?.express),
      name: base.name,
      subtitle: base.subtitle,
      category: base.category,
      startedAt: Date.now(),
      phase: base.warmup.length > 0 ? 'warmup' : 'lifts',
      warmup: base.warmup.map((w) => ({ ...w, completed: false })),
      exercises,
      cooldown: base.cooldown.map((c) => ({ ...c, completed: false })),
      runTime: '',
      sessionNote: '',
    });
    setWorkoutMinimized(false);
    setNowTick(Date.now());
  };

  const finishWorkout = async (sessionNote = '', saveToTemplate = false, shareToSquad = true, feel = null) => {
    if (!activeWorkout || isSubmitting) return;
    setIsSubmitting(true);

    try {
      const durationSec = Math.max(60, Math.floor((Date.now() - activeWorkout.startedAt) / 1000));
      let totalVolume = 0;
      let completedSets = 0;
      const newPRs = [];

      activeWorkout.exercises.forEach((ex) => {
        const prevPR = stats.prMap[ex.id]; // undefined = first time logging this lift
        let exBest1RM = 0;
        let exBestWeight = 0;

        ex.sets.forEach((s) => {
          if (s.completed && s.type !== 'W') {
            const w = clampNumber(s.weight, 0, 2500);
            const r = clampNumber(s.reps, 0, 100);
            totalVolume += w * r;
            completedSets++;
            const e1rm = safe1RM(w, r);
            if (e1rm > exBest1RM) exBest1RM = e1rm;
            if (w > exBestWeight) exBestWeight = w;
          }
        });

        if (prevPR && exBest1RM > 0 && (exBest1RM > prevPR.best1RM || exBestWeight > prevPR.bestWeight)) {
          newPRs.push({
            exerciseId: ex.id,
            name: getExerciseMeta(ex.id).name,
            best1RM: exBest1RM,
            bestWeight: exBestWeight,
          });
        }
      });

      const workoutDoc = {
        routineId: activeWorkout.routineId,
        name: activeWorkout.name,
        category: activeWorkout.category,
        date: new Date().toISOString(),
        durationSec,
        totalVolume: Math.round(totalVolume),
        completedSets,
        prsCount: newPRs.length,
        prs: newPRs,
        warmupDone: activeWorkout.warmup.some((w) => w.completed),
        cooldownDone: activeWorkout.cooldown.some((c) => c.completed),
        runTime: activeWorkout.runTime || '',
        sessionNote: String(sessionNote || '').slice(0, 300),
        ...(feel ? { feel } : {}),
        exercises: activeWorkout.exercises.map((ex) => ({
          id: ex.id,
          supersetGroup: ex.supersetGroup || null,
          sets: ex.sets.filter((s) => s.completed),
        })),
      };

      if (user && db) {
        // Not awaited: saved to the on-device cache instantly, synced when there's signal
        addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'workouts'), workoutDoc).catch((err) =>
          console.error('Workout sync error:', err)
        );
        if (shareToSquad && profile.squadCode) {
          addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'squad_feed'), {
            squadCode: profile.squadCode,
            uid: user.uid,
            userName: profile.displayName || 'Athlete',
            avatarColor: profile.avatarColor || AVATAR_COLORS[0],
            type: 'workout',
            title: `Finished ${activeWorkout.name}`,
            summary: `${Math.round(durationSec / 60)}m · ${completedSets} sets · ${Math.round(totalVolume).toLocaleString()} ${profile.unit}`,
            prsCount: newPRs.length,
            createdAt: new Date().toISOString(),
            reactions: { fire: [], fist: [], trophy: [] },
          }).catch((err) => console.error('Squad feed error:', err));
        }
      } else {
        setWorkouts((prev) => {
          const next = [{ id: `local-${Date.now()}`, ...workoutDoc }, ...prev];
          writeLocalJSON(LOCAL_WORKOUTS_KEY, next);
          return next;
        });
      }

      if (saveToTemplate && activeWorkout.routineId !== 'custom' && !activeWorkout.express) {
        const updatedRoutines = profile.routines.map((r) =>
          r.id === activeWorkout.routineId
            ? {
                ...r,
                warmup: activeWorkout.warmup.map(({ completed, ...rest }) => rest),
                exercises: activeWorkout.exercises.map(({ sets, ...rest }) => ({
                  ...rest,
                  targetSets: Math.max(1, sets.filter((s) => s.type !== 'W').length),
                })),
                cooldown: activeWorkout.cooldown.map(({ completed, ...rest }) => rest),
              }
            : r
        );
        await updateProfile({ routines: updatedRoutines });
      }

      setActiveWorkout(null);
      setRestEndTime(null);
      setFinishModalOpen(false);
      triggerCelebration(newPRs.length > 0);
      setCompletion({
        name: activeWorkout.name,
        durationSec,
        sets: completedSets,
        volume: Math.round(totalVolume),
        prs: newPRs,
        warmupDone: workoutDoc.warmupDone,
        cooldownDone: workoutDoc.cooldownDone,
      });
    } catch (err) {
      console.error('Finish workout error:', err);
      showToast('Could not save workout — try again');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isLight = profile.colorMode === 'light';
  const activeTheme = useMemo(
    () => getAccentTheme(profile.accentColor, profile.colorMode),
    [profile.accentColor, profile.colorMode]
  );
  const isCloudSynced = Boolean(user && db);

  if (!authReady || !profileLoaded) {
    return (
      <div
        className={`min-h-[100dvh] flex flex-col items-center justify-center gap-3 ${
          isLight ? 'bg-[#F3F4F6] text-zinc-900' : 'bg-[#09090B] text-zinc-100'
        }`}
      >
        <div
          className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg animate-pulse"
          style={{ backgroundColor: activeTheme.accent, color: activeTheme.fg }}
        >
          <Dumbbell className="w-7 h-7" />
        </div>
        <p className="text-sm font-bold tracking-[0.25em] uppercase text-zinc-500">FORGE</p>
      </div>
    );
  }

  const editingRoutine = profile.routines.find((r) => r.id === editingRoutineId) || null;
  const toastBottomOffset =
    activeWorkout && workoutMinimized
      ? 'calc(max(env(safe-area-inset-bottom, 0px), 14px) + 156px)'
      : 'calc(max(env(safe-area-inset-bottom, 0px), 14px) + 88px)';

  return (
    <div
      className={`min-h-[100dvh] bg-[#09090B] text-zinc-100 font-sans antialiased transition-colors duration-300 ${
        isLight ? 'forge-light' : ''
      }`}
      style={{
        '--accent': activeTheme.accent,
        '--accent-soft': activeTheme.soft,
        '--accent-muted': activeTheme.muted,
        '--accent-border': activeTheme.border,
        '--accent-fg': activeTheme.fg,
        WebkitTapHighlightColor: 'transparent',
        overscrollBehaviorY: 'none',
      }}
    >
      <Aurora />

      {/* Celebration Burst on Workout Finish / Onboarding Launch */}
      {celebrateKey > 0 && <CelebrationBurst key={celebrateKey} big={celebrateBig} accent={activeTheme.accent} />}

      {/* First-Time Onboarding Flow */}
      {!profile.onboarded ? (
        <OnboardingFlow
          profile={profile}
          allExercises={allExercises}
          activeTheme={activeTheme}
          isLight={isLight}
          onPreviewTheme={(patch) => setProfile((prev) => ({ ...prev, ...patch }))}
          onComplete={completeOnboarding}
          showToast={showToast}
        />
      ) : (
        <div className="w-full max-w-[480px] mx-auto min-h-[100dvh] relative z-[1] flex flex-col pb-32">
          {/* MAIN TAB CONTENT (slides in from the side you tapped toward) */}
          <main
            key={activeTab}
            className={`flex-1 flex flex-col ${tabDirRef.current === 'left' ? 'forge-tab-in-left' : 'forge-tab-in-right'}`}
          >
            {activeTab === 'today' && (
              <TodayTab
                profile={profile}
                activeTheme={activeTheme}
                isLight={isLight}
                stats={stats}
                workouts={workouts}
                activeWorkout={activeWorkout}
                isCloudSynced={isCloudSynced}
                getExerciseMeta={getExerciseMeta}
                onStartOrResume={() => {
                  triggerHaptic(12);
                  if (activeWorkout) {
                    setWorkoutMinimized(false);
                  } else if (stats.nextRoutine) {
                    startWorkout(stats.nextRoutine);
                  } else {
                    startWorkout(null);
                  }
                }}
                onPreviewRoutine={(id) => {
                  setEditingRoutineId(id);
                  setActiveTab('workouts');
                }}
                onCreateFirstRoutine={() => {
                  const fresh = {
                    id: `day-${Date.now()}`,
                    name: 'Day 1',
                    subtitle: 'Custom Split',
                    category: 'Custom',
                    warmup: [],
                    exercises: [],
                    cooldown: [],
                  };
                  updateProfile({ routines: [...profile.routines, fresh] });
                  setEditingRoutineId(fresh.id);
                  setActiveTab('workouts');
                }}
                onOpenImport={() => setShowRoutineTransfer(true)}
                onOpenStreakInfo={() => setShowStreakInfo(true)}
                onOpenSettings={() => {
                  triggerHaptic(8);
                  setShowSettings(true);
                }}
                onGoSquad={() => goTab('squad')}
                onGoProgress={() => goTab('progress')}
                duelMe={duelMe}
                duelOpponents={duelOpponents}
                livePeople={livePeople}
                onCheer={sendCheer}
                recapPromptMonth={recapPromptMonth}
                onOpenRecap={openRecap}
              />
            )}

            {activeTab === 'workouts' && (
              editingRoutine ? (
                <DayDetailEditor
                  routine={editingRoutine}
                  allExercises={allExercises}
                  getExerciseMeta={getExerciseMeta}
                  onBack={() => setEditingRoutineId(null)}
                  onStart={() => startWorkout(editingRoutine)}
                  onSave={(updated) => {
                    const next = profile.routines.map((r) => (r.id === updated.id ? sanitizeRoutine(updated) : r));
                    updateProfile({ routines: next });
                  }}
                  onDuplicate={(r) => {
                    const copy = { ...sanitizeRoutine(r), id: `day-${Date.now()}`, name: `${r.name} Copy` };
                    updateProfile({ routines: [...profile.routines, copy] });
                    setEditingRoutineId(copy.id);
                    showToast('Routine duplicated');
                  }}
                  onDelete={(id) => {
                    updateProfile({ routines: profile.routines.filter((r) => r.id !== id) });
                    setEditingRoutineId(null);
                    showToast('Routine deleted');
                  }}
                  onAddCustomExercise={(ex) => {
                    updateProfile({ customExercises: [...(profile.customExercises || []), ex] });
                    showToast(`Added ${ex.name}`);
                  }}
                  showToast={showToast}
                  dayColor={splitColors(profile.routines)[editingRoutine.id]}
                  autoEmoji={dayIdentity(editingRoutine, getExerciseMeta, '').emoji}
                  recentIds={Object.entries(stats.lastExerciseMap)
                    .sort((x, y) => new Date(y[1].date) - new Date(x[1].date))
                    .map(([id]) => id)}
                />
              ) : (
                <WorkoutsTab
                  routines={profile.routines}
                  lastByRoutine={stats.lastByRoutine}
                  onSelectRoutine={(id) => setEditingRoutineId(id)}
                  onStartRoutine={startWorkout}
                  onCreateRoutine={() => {
                    const fresh = {
                      id: `day-${Date.now()}`,
                      name: `Day ${profile.routines.length + 1}`,
                      subtitle: 'Custom Split',
                      category: 'Custom',
                      warmup: [],
                      exercises: [],
                      cooldown: [],
                    };
                    updateProfile({ routines: [...profile.routines, fresh] });
                    setEditingRoutineId(fresh.id);
                  }}
                  onOpenTransfer={() => setShowRoutineTransfer(true)}
                  onOpenPlateCalc={(w) => setPlateCalcWeight(Number(w) || 135)}
                  onStartFreestyle={() => startWorkout(null)}
                  workouts={workouts}
                  allExercises={allExercises}
                  getExerciseMeta={getExerciseMeta}
                  profile={profile}
                  isLight={isLight}
                  nextRoutineId={stats.nextRoutine?.id}
                  showToast={showToast}
                  onReorder={(next) => updateProfile({ routines: next })}
                  lastExerciseMap={stats.lastExerciseMap}
                  onSaveAsDay={(r) => {
                    const day = sanitizeRoutine({ ...r, id: `day-${Date.now()}`, name: r.name.replace(/^\S+\s/, '').replace(/ session$/, '') });
                    updateProfile({ routines: [...profile.routines, day] });
                    triggerCelebration(false);
                    showToast(`Saved “${day.name}” to your days`);
                  }}
                />
              )
            )}

            {activeTab === 'progress' && (
              <ProgressTab
                profile={profile}
                activeTheme={activeTheme}
                isLight={isLight}
                stats={stats}
                workouts={workouts}
                bodyweightLogs={bodyweightLogs}
                allExercises={allExercises}
                getExerciseMeta={getExerciseMeta}
                recapList={recapList}
                onOpenRecap={openRecap}
                updateProfile={updateProfile}
                showToast={showToast}
                nextRoutineName={activeWorkout ? null : stats.nextRoutine?.name || null}
                onStartNext={() => {
                  triggerHaptic(12);
                  if (stats.nextRoutine) startWorkout(stats.nextRoutine);
                }}
                onLogBodyweight={async (w) => {
                  const val = clampNumber(w, 20, 800);
                  if (!val) return;
                  if (user && db) {
                    addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'bodyweight'), {
                      weight: val,
                      date: new Date().toISOString(),
                    }).catch((err) => console.error('Bodyweight sync error:', err));
                  } else {
                    setBodyweightLogs((prev) => {
                      const next = [...prev, { id: `bw-${Date.now()}`, weight: val, date: new Date().toISOString() }];
                      writeLocalJSON(LOCAL_BW_KEY, next);
                      return next;
                    });
                  }
                  showToast(`Logged ${val} ${profile.unit}`);
                }}
                onDeleteWorkout={(id) => {
                  const removed = workouts.find((w) => w.id === id);
                  if (!removed) return;
                  const { id: _removedId, ...removedData } = removed;
                  if (user && db) {
                    deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'workouts', id)).catch((err) =>
                      console.error('Delete workout error:', err)
                    );
                  } else {
                    setWorkouts((prev) => {
                      const next = prev.filter((w) => w.id !== id);
                      writeLocalJSON(LOCAL_WORKOUTS_KEY, next);
                      return next;
                    });
                  }
                  showToast('Session deleted', () => {
                    if (user && db) {
                      // Restore under the same id so nothing that references it breaks
                      setDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'workouts', id), removedData).catch((err) =>
                        console.error('Restore workout error:', err)
                      );
                    } else {
                      setWorkouts((prev) => {
                        const next = [...prev.filter((w) => w.id !== id), removed].sort(
                          (a, b) => new Date(b.date || 0) - new Date(a.date || 0)
                        );
                        writeLocalJSON(LOCAL_WORKOUTS_KEY, next);
                        return next;
                      });
                    }
                  });
                }}
              />
            )}

            {activeTab === 'squad' && (
              <SquadTab
                user={user}
                profile={profile}
                stats={stats}
                isCloudSynced={isCloudSynced}
                squadMembers={squadMembers}
                squadFeed={squadFeed}
                demoRivalEnabled={demoRivalEnabled}
                setDemoRivalEnabled={setDemoRivalEnabled}
                updateProfile={updateProfile}
                showToast={showToast}
                duelMe={duelMe}
                duelOpponents={duelOpponents}
                prevWeekKey={duelInfo.prevWeekKey}
                duelStakes={duelStakes}
                onSaveStakes={saveDuelStakes}
                livePeople={livePeople}
                onCheer={sendCheer}
              />
            )}
          </main>

          {/* FLOATING MINIMIZED WORKOUT DOCK */}
          {activeWorkout && workoutMinimized && (
            <div
              style={{ bottom: 'calc(max(env(safe-area-inset-bottom, 0px), 14px) + 86px)' }}
              className="fixed inset-x-0 mx-auto w-[calc(100%-2rem)] max-w-[448px] z-40"
            >
              <button
                onClick={() => {
                  triggerHaptic(10);
                  setWorkoutMinimized(false);
                }}
                className="glass forge-rise w-full min-h-[58px] rounded-[22px] px-4 py-3 flex items-center justify-between forge-tap"
              >
                <div className="flex items-center gap-3">
                  <span className="forge-live-dot" style={{ backgroundColor: activeTheme.accent }} />
                  <div className="text-left">
                    <p className="text-[15px] font-bold text-zinc-100 leading-tight">{activeWorkout.name}</p>
                    <p className="text-[13px] font-mono text-zinc-400">
                      {formatDuration(workoutElapsedSec)}
                      {restRemainingSec > 0 ? ` · Rest ${formatDuration(restRemainingSec)}` : ' · Tap to resume'}
                    </p>
                  </div>
                </div>
                <ChevronUp className="w-5 h-5 accent-text" />
              </button>
            </div>
          )}

          {/* FLOATING LIQUID-GLASS TAB BAR WITH A SLIDING LENS */}
          <nav
            className="fixed inset-x-0 mx-auto w-[calc(100%-2rem)] max-w-[448px] z-30"
            style={{ bottom: 'max(env(safe-area-inset-bottom, 0px), 14px)' }}
          >
            <div className="glass forge-tabbar rounded-[30px] p-1.5">
              <div className="relative grid grid-cols-4">
                <span
                  className="forge-lens"
                  style={{ transform: `translateX(${TAB_ORDER.indexOf(activeTab) * 100}%)` }}
                  aria-hidden="true"
                >
                  <span key={activeTab} className="forge-lens-inner" />
                </span>
                {TAB_ITEMS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => {
                        triggerHaptic(6);
                        if (tab.id === activeTab) {
                          // Tapping the tab you're on: back to its top (and out of the day editor)
                          if (tab.id === 'workouts' && editingRoutine) setEditingRoutineId(null);
                          else window.scrollTo({ top: 0, behavior: 'smooth' });
                          return;
                        }
                        tabDirRef.current = TAB_ORDER.indexOf(tab.id) > TAB_ORDER.indexOf(activeTab) ? 'right' : 'left';
                        setActiveTab(tab.id);
                      }}
                      className={`relative z-[1] min-h-[54px] flex flex-col items-center justify-center rounded-[24px] forge-tab-btn ${
                        active ? 'accent-text' : 'text-zinc-400'
                      }`}
                      aria-current={active ? 'page' : undefined}
                    >
                      <span key={active ? `${tab.id}-on` : tab.id} className={active ? 'forge-icon-bounce' : ''}>
                        <Icon className={`w-[22px] h-[22px] ${active ? 'stroke-[2.4]' : 'stroke-[1.8]'}`} />
                      </span>
                      <span className={`text-[11px] mt-0.5 ${active ? 'font-bold' : 'font-semibold'}`}>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </nav>

          {/* FULL-SCREEN ACTIVE WORKOUT SHEET */}
          {activeWorkout && !workoutMinimized && (
            <ActiveWorkoutSheet
              activeWorkout={activeWorkout}
              setActiveWorkout={setActiveWorkout}
              elapsedSec={workoutElapsedSec}
              restRemainingSec={restRemainingSec}
              restTotalSec={restTotalSec}
              onStartRest={(sec) => {
                setRestTotalSec(sec);
                setRestEndTime(Date.now() + sec * 1000);
              }}
              onAdjustRest={(delta) => {
                setRestEndTime((prev) => (prev ? Math.max(Date.now() + 5000, prev + delta * 1000) : null));
              }}
              onSkipRest={() => setRestEndTime(null)}
              profile={profile}
              stats={stats}
              allExercises={allExercises}
              getExerciseMeta={getExerciseMeta}
              onMinimize={() => setWorkoutMinimized(true)}
              onDiscard={() => {
                setActiveWorkout(null);
                setRestEndTime(null);
                showToast('Workout discarded');
              }}
              onRequestFinish={() => setFinishModalOpen(true)}
              onOpenPlateCalc={(w) => setPlateCalcWeight(w || 135)}
              onSavePinnedNote={(exId, text) =>
                updateProfile({ pinnedNotes: { ...(profile.pinnedNotes || {}), [exId]: text } })
              }
              showToast={showToast}
            />
          )}

          {/* FINISH WORKOUT MODAL */}
          {finishModalOpen && activeWorkout && (
            <FinishWorkoutModal
              activeWorkout={activeWorkout}
              elapsedSec={workoutElapsedSec}
              profile={profile}
              isSubmitting={isSubmitting}
              onClose={() => setFinishModalOpen(false)}
              onConfirm={finishWorkout}
              canSaveTemplate={profile.routines.some((r) => r.id === activeWorkout.routineId)}
            />
          )}

          {/* VISUAL BARBELL PLATE CALCULATOR */}
          {plateCalcWeight !== null && (
            <PlateCalculatorModal
              initialWeight={plateCalcWeight}
              barWeight={profile.barWeight}
              unit={profile.unit}
              onClose={() => setPlateCalcWeight(null)}
            />
          )}

          {/* ROUTINE SHARE / IMPORT MODAL */}
          {showRoutineTransfer && (
            <RoutineTransferModal
              routines={profile.routines}
              allExercises={allExercises}
              onImport={({ routines: importedRoutines, newCustomExercises, mode }) => {
                const existingCustom = Array.isArray(profile.customExercises) ? profile.customExercises : [];
                const mergedCustom = [...existingCustom];
                newCustomExercises.forEach((ex) => {
                  if (!mergedCustom.some((c) => c.id === ex.id)) mergedCustom.push(ex);
                });

                let nextRoutines = importedRoutines;
                if (mode === 'append') {
                  const usedIds = new Set(profile.routines.map((r) => r.id));
                  const deduped = importedRoutines.map((r, idx) =>
                    usedIds.has(r.id) ? { ...r, id: `day-${Date.now()}-${idx}` } : r
                  );
                  nextRoutines = [...profile.routines, ...deduped];
                }

                updateProfile({ routines: nextRoutines, customExercises: mergedCustom });
                setShowRoutineTransfer(false);
                triggerHaptic(14);
                showToast(
                  mode === 'append'
                    ? `Added ${importedRoutines.length} workout ${importedRoutines.length === 1 ? 'day' : 'days'}!`
                    : `Imported ${importedRoutines.length}-day split!`
                );
              }}
              onClose={() => setShowRoutineTransfer(false)}
              showToast={showToast}
            />
          )}

          {/* SETTINGS MODAL */}
          {showSettings && (
            <SettingsModal
              profile={profile}
              workouts={workouts}
              updateProfile={updateProfile}
              onImportBackup={async (data) => {
                if (!data?.profile && !Array.isArray(data?.workouts)) {
                  try {
                    const { routines: parsedRoutines, newCustomExercises } = parseWorkoutJSONImport(data, allExercises);
                    const existingCustom = Array.isArray(profile.customExercises) ? profile.customExercises : [];
                    const mergedCustom = [...existingCustom];
                    newCustomExercises.forEach((ex) => {
                      if (!mergedCustom.some((c) => c.id === ex.id)) mergedCustom.push(ex);
                    });
                    await updateProfile({
                      routines: [...profile.routines, ...parsedRoutines.map((r, i) => ({ ...r, id: `day-${Date.now()}-${i}` }))],
                      customExercises: mergedCustom,
                    });
                    setShowSettings(false);
                    showToast(`Added ${parsedRoutines.length} workout ${parsedRoutines.length === 1 ? 'day' : 'days'}!`);
                    return;
                  } catch {
                    showToast('Unrecognized JSON format');
                    return;
                  }
                }

                if (data?.profile) {
                  const { routines, ...restProfile } = data.profile;
                  await updateProfile({
                    ...restProfile,
                    routines: Array.isArray(routines) ? routines.map(sanitizeRoutine) : profile.routines,
                  });
                }
                if (Array.isArray(data?.workouts) && data.workouts.length > 0) {
                  if (user && db) {
                    for (const w of data.workouts) {
                      const { id, ...payload } = w;
                      addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'workouts'), payload).catch(
                        () => {}
                      );
                    }
                  } else {
                    setWorkouts(data.workouts);
                    writeLocalJSON(LOCAL_WORKOUTS_KEY, data.workouts);
                  }
                }
                setShowSettings(false);
                showToast('Backup imported!');
              }}
              onClose={() => setShowSettings(false)}
              showToast={showToast}
            />
          )}

          {/* STREAK RULES INFO MODAL */}
          {showStreakInfo && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
              <div
                style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 16px), 24px)' }}
                className="w-full max-w-[440px] rounded-[28px] glass-sheet border border-white/10 p-6 space-y-4 forge-sheet"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-lg flex items-center gap-2">
                    <Flame className="w-5 h-5 accent-text" /> How Your Streak Works
                  </h3>
                  <button
                    onClick={() => setShowStreakInfo(false)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="space-y-3 text-sm text-zinc-400 leading-relaxed">
                  <p>
                    Your streak counts <strong className="text-zinc-100">actual logged workouts</strong> across consecutive qualifying weeks (Mon–Sun).
                  </p>
                  <p>
                    With a goal of <strong className="text-zinc-100">{profile.weeklyTarget} days/week</strong>, you automatically get{' '}
                    <strong className="text-zinc-100">{stats.allowedRest} unlogged rest {stats.allowedRest === 1 ? 'day' : 'days'}</strong> per week on{' '}
                    <strong className="text-zinc-100">any days</strong>—no need to log rest days.
                  </p>
                  <p>
                    Example: 5 workouts in Week 1 + 5 workouts in Week 2 (with 2 rest days each week) = a <strong className="text-zinc-100">10-workout streak</strong>. Missing more than {stats.allowedRest} days in a week resets the streak.
                  </p>
                </div>
                <button
                  onClick={() => setShowStreakInfo(false)}
                  className="w-full min-h-[50px] rounded-2xl accent-bg font-bold text-base forge-tap"
                >
                  Got It
                </button>
              </div>
            </div>
          )}

        </div>
      )}

      {/* WORKOUT COMPLETE CELEBRATION */}
      {completion && (
        <WorkoutCompleteOverlay
          data={completion}
          streak={stats.streak}
          unit={profile.unit}
          soundEnabled={profile.soundEnabled}
          onClose={() => {
            triggerHaptic(8);
            setCompletion(null);
          }}
        />
      )}

      {/* MONTHLY RECAP STORY */}
      {recapData && (
        <MonthlyRecap
          key={recapData.monthKey}
          recap={recapData}
          duel={recapDuel}
          name={profile.displayName || 'Athlete'}
          unit={profile.unit}
          accent={activeTheme.accent}
          soft={activeTheme.soft}
          soundEnabled={profile.soundEnabled}
          showToast={showToast}
          onClose={() => setRecapMonth(null)}
        />
      )}

      {/* INCOMING CHEER */}
      {currentCheer && <CheerOverlay key={currentCheer.id} cheer={currentCheer} />}

      {/* "REST'S OVER" FLASH */}
      {restDoneKey > 0 && activeWorkout && (
        <div key={restDoneKey} className="fixed inset-x-0 top-[38%] z-[72] flex justify-center pointer-events-none">
          <div className="glass forge-go-flash rounded-[28px] px-7 py-4 text-center">
            <p className="text-[34px] font-black tracking-tight accent-text leading-none">GO!</p>
            <p className="text-[13px] font-semibold text-zinc-300 mt-1">Rest&apos;s over — next set</p>
          </div>
        </div>
      )}

      {/* NON-OBSTRUCTING BOTTOM FLOATING TOAST (SMOOTH ENTER & EXIT) */}
      {toast && (
        <div
          key={toast.id}
          style={{ bottom: profile.onboarded ? toastBottomOffset : 'max(calc(env(safe-area-inset-bottom, 0px) + 20px), 24px)' }}
          className="fixed left-1/2 -translate-x-1/2 z-[70] pointer-events-none max-w-[calc(100%-2rem)]"
        >
          <div
            className={`forge-toast-pill glass ${toast.leaving ? 'forge-pill-out' : 'forge-pill-in'} ${
              toast.undoFn ? 'pointer-events-auto' : 'pointer-events-none'
            } px-4 py-3 rounded-full text-zinc-100 text-sm font-semibold flex items-center gap-2.5`}
          >
            <span className="forge-toast-dot flex-shrink-0" style={{ backgroundColor: activeTheme.accent }} />
            <span className="truncate">{toast.msg}</span>
            {toast.undoFn && (
              <button
                onClick={() => {
                  toast.undoFn();
                  dismissToast();
                }}
                className="accent-text font-bold flex items-center gap-1 ml-1 flex-shrink-0"
              >
                <Undo2 className="w-4 h-4" /> Undo
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default ForgeAppInner;
