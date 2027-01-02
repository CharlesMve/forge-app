// ============================================================================
// Vexel. This file only puts the pieces together:
//   app/useCloud      your data, on this phone and in the cloud
//   app/useStats      everything worked out from it
//   app/useSquad      your squad and the league
//   app/useWorkout    the workout you're in (and fixing past ones)
//   app/Pager*, TabBar  sliding between the five tabs
// ============================================================================
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { doc, setDoc, deleteDoc } from 'firebase/firestore';
import { Dumbbell, Flame, House, TrendingUp, Undo2, Users } from 'lucide-react';
import { db, appId } from './lib/firebase.js';
import { triggerHaptic } from './lib/feedback.js';
import { LOCAL_BW_KEY, LOCAL_PROFILE_KEY, writeLocalJSON } from './lib/storage.js';
import { clampNumber, getDateKey } from './lib/utils.js';
import { getAccentTheme, EXERCISE_LIBRARY, AVATAR_COLORS } from './constants.js';
import { matchExercise } from './lib/exerciseLibrary.js';
import { endPause, startPause, withGoal, activePause } from './lib/trainPlan.js';
import { canResume } from './lib/autoFinish.js';
import { countsFull, isRun } from './lib/rules.js';
import { RUN, distUnit } from './lib/runs.js';
import { storyOf } from './lib/person.js';
import { picsOf } from './lib/pics.js';
import { usePics } from './app/usePics.js';
import { CamSpot } from './components/CamSpot.jsx';
import { PicsContext, PicView } from './components/GymPics.jsx';
import { PersonPage } from './components/PersonPage.jsx';
import { buildTalkContext } from './lib/trashTalk.js';
import { placeWeek, pointsPerWorkout, resultOf } from './lib/league.js';
import { entryFor, joinTrouble, squadDo } from './lib/squad.js';
import { AVATAR_V, avatarOf, cleanAvatar, myDefaultAvatar } from './club/clubData.js';
import { usePlates } from './club/usePlates.js';
import { earnedBy, levelUp, streakBoosted, streakWith } from './club/plates.js';
import { useWakeLock } from './hooks/useWakeLock.js';
import { useDayKey } from './hooks/useDayKey.js';
import { useSticky, pruneSticky, writeSticky, HOUR } from './hooks/useSticky.js';
import { useSquadComms } from './hooks/useSquadComms.js';
import { useStillness } from './hooks/useStillness.js';
import { useCloud } from './app/useCloud.js';
import { useStats } from './app/useStats.js';
import { useSquad, usePublishMe, sendCheerTo } from './app/useSquad.js';
import { useHouse } from './app/useHouse.js';
import { useWorkout } from './app/useWorkout.js';
import { useBackups, usePushSync } from './app/useHousekeeping.js';
import { useGoogle } from './app/useGoogle.js';
import { GoogleFound } from './components/GoogleFound.jsx';
import { useUi } from './app/useUi.js';
import { useClub, loadClub } from './app/useClub.js';
import { useDays, useLeaving, draftLeft } from './app/useDays.js';
import { usePlans } from './app/usePlans.js';
import { useShares } from './app/useShares.js';
import { addPlan, plansOf } from './lib/plans.js';
import { useRecap } from './app/useRecap.js';
import { Pager } from './app/pager.js';
import { PagerView, makeTurns } from './app/PagerView.jsx';
import { Dock } from './app/Dock.jsx';
import { TabBar } from './components/TabBar.jsx';
import { startGel } from './lib/glass/gel.js';
import { lookAgain, startInk } from './lib/glass/ink.js';
import { TabHeader } from './components/TabHeader.jsx';
import { TodayTab } from './components/TodayTab.jsx';
import { WorkoutsTab } from './components/WorkoutsTab.jsx';
import { ProgressTab } from './components/ProgressTab.jsx';
import { SquadTab } from './components/SquadTab.jsx';
import { WorkoutSheet } from './components/workout/WorkoutSheet.jsx';
import { RunScreen } from './components/run/RunScreen.jsx';
import { RunSheet } from './components/run/RunSheet.jsx';
import { PastWorkoutSheet } from './components/PastWorkoutSheet.jsx';
import { StreakSheet } from './components/StreakSheet.jsx';
import { RestFlash } from './components/RestFlash.jsx';
import { WhatsNew } from './components/WhatsNew.jsx';
import { Splash, tapPoint } from './components/splash/Splash.jsx';
import { HelpSplash } from './components/splash/help.jsx';
import { ALL_SEEN } from './components/splash/updates.jsx';
import { useUpdates } from './app/useUpdates.js';
import { useNewVersion } from './app/useNewVersion.js';
import { MustUpdate } from './components/MustUpdate.jsx';
import { Results } from './components/Results.jsx';
import { OnboardingFlow, clearOnboardingDraft } from './components/OnboardingFlow.jsx';
import { WorkoutCompleteOverlay } from './components/WorkoutCompleteOverlay.jsx';
import { CelebrationBurst } from './components/CelebrationBurst.jsx';
import { CheerOverlay, isLive } from './components/LiveTraining.jsx';
import { VexelNotice } from './components/VexelNotice.jsx';
import { MonthlyRecap } from './components/MonthlyRecap.jsx';
import { FaceContext } from './components/FaceIcon.jsx';
import { HowToProvider } from './components/HowTo.jsx';
import { Layer } from './app/pane.jsx';
import { SwitchWorkoutSheet } from './components/modals/SwitchWorkoutSheet.jsx';
import { FinishWorkoutModal } from './components/modals/FinishWorkoutModal.jsx';
import { PlateCalculatorModal } from './components/modals/PlateCalculatorModal.jsx';
import { PlanSheet } from './components/modals/PlanSheet.jsx';
import { AskSave } from './components/workouts/AskSave.jsx';
import { SettingsModal } from './components/modals/SettingsModal.jsx';
import { BackupSheet } from './components/modals/BackupSheet.jsx';
import { Pics } from './components/DayIcon.jsx';
import './styles/pager.css';
import './styles/wall.css';
import './styles/coach.css';
import './styles/charts.css';
import './styles/workout.css';
import './styles/workouts.css';
import './styles/progress.css';
import './styles/today.css';
import './styles/squad.css';
import './styles/muscles.css';
import './styles/splash.css';
import './styles/misc.css';
import './styles/glass.css';

const ClubTab = lazy(loadClub);
function ClubPane(props) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col">
          <TabHeader title="Club" icon={House} fx="club" synced={props.isCloudSynced} onSettings={props.onOpenSettings} eyebrow={<span>Opening the clubhouse…</span>} />
          <div className="px-4 pt-2">
            <div className="w-full rounded-[26px] bg-black border border-white/[0.07]" style={{ aspectRatio: '180 / 216' }} />
          </div>
        </div>
      }
    >
      <ClubTab {...props} />
    </Suspense>
  );
}

const TABS = [
  { id: 'today', label: 'Today', icon: Flame },
  { id: 'workouts', label: 'Workouts', icon: Dumbbell },
  { id: 'progress', label: 'Progress', icon: TrendingUp },
  { id: 'squad', label: 'Squad', icon: Users },
  { id: 'club', label: 'Club', icon: House },
];
const IDX = Object.fromEntries(TABS.map((t, i) => [t.id, i]));
// something full-screen that swiping between tabs would fight with
const COVERED = '.vexel-sheet, .tc-room, .ask-save, .club-sheet.on, .club-full, .sp';

export function VexelAppInner() {
  // ---------------------------------------------------------------- your data
  const sessionIn = useRef(() => {});
  const cloud = useCloud({ onSession: (aw) => sessionIn.current(aw) });
  const { user, profile, setProfile, updateProfile, profileLoaded, cloudReady, settled, workouts, weighIns, setRawWeighIns, plan, withUser } = cloud;
  const ui = useUi(profile.soundEnabled);
  const { showToast, celebrate } = ui;
  // everything below follows the calendar: phones keep the app asleep for days, so a new day has to land when it wakes
  const todayKey = useDayKey();
  useEffect(() => pruneSticky(), []);

  // ---------------------------------------------------------------- lifts
  const allExercises = useMemo(() => {
    const customs = profile.customExercises.map((c) => {
      // Older custom lifts were saved as muscle "Other". If the name is one the library knows, borrow what it knows.
      if (c.muscle && c.muscle !== 'Other' && c.pattern) return c;
      const known = matchExercise(c.name);
      if (!known) return c;
      const keep = (v) => (v && !['Other', 'Custom'].includes(v) ? v : null);
      return { ...c, muscle: keep(c.muscle) || known.muscle, equipment: keep(c.equipment) || known.equipment, pattern: c.pattern || known.pattern, compound: known.compound, recognizedAs: known.id };
    });
    return [...EXERCISE_LIBRARY, ...customs];
  }, [profile.customExercises]);
  const byId = useMemo(() => Object.fromEntries(allExercises.map((e) => [e.id, e])), [allExercises]);
  const metaOf = useCallback((id) => byId[id] || { id, name: id, muscle: 'Other', equipment: 'Barbell' }, [byId]);

  const { counted, streaked, lifts, preps, bests, stats } = useStats({ workouts, routines: profile.routines, plan, metaOf, todayKey });

  // ---------------------------------------------------------------- the five tabs
  const [tab, setTab] = useSticky('tab', 'today', { ttl: HOUR });
  // the day open in the editor: its id, or `{ day }` for one that isn't in the wheel yet
  const [editing, setEditing] = useSticky('editing-day', draftLeft, { ttl: HOUR });
  const { editor, ask, leave, answer } = useLeaving(ui.dismissToast);
  const scrollers = useRef({});
  // pages drawn so far: the one you're on, then the others one by one once the app has settled, and the Club last
  const [drawn, setDrawn] = useState(() => new Set([tab]));
  const turns = useRef(null); // (whose turn it is to catch up: only that tab hears about it, not the whole app)
  if (!turns.current) turns.current = makeTurns();
  const catchUp = turns.current.give;
  const draw = useCallback((ids) => setDrawn((d) => (ids.every((id) => d.has(id)) ? d : new Set([...d, ...ids]))), []);
  const pagerRef = useRef(null);
  if (!pagerRef.current) {
    pagerRef.current = new Pager(TABS.length, {
      start: IDX[tab] ?? 0,
      onSettle: (i) => setTab(TABS[i].id),
      onReach: (i) => {
        draw([TABS[i].id]);
        catchUp(TABS[i].id);
      },
    });
  }
  const pager = pagerRef.current;
  useEffect(() => () => pager.destroy(), [pager]);
  const goTab = useCallback((id) => pager.go(IDX[id] ?? 0), [pager]);
  // one at a time, each in a quiet moment, so none of it is ever in the way of your finger
  const quietly = useCallback((ids, first, fn) => {
    const idle = window.requestIdleCallback ? (f) => window.requestIdleCallback(f, { timeout: 1200 }) : (f) => setTimeout(f, 60);
    let timer = 0;
    let off = false;
    const next = (k, wait) => {
      if (k >= ids.length) return;
      timer = setTimeout(
        () =>
          idle(() => {
            if (off) return;
            fn(ids[k]);
            next(k + 1, 220);
          }),
        wait
      );
    };
    next(0, first);
    return () => {
      off = true;
      clearTimeout(timer);
    };
  }, []);
  const near = useCallback((id) => ['today', 'workouts', 'progress', 'squad'].filter((t) => t !== id).sort((a, b) => Math.abs(IDX[a] - IDX[id]) - Math.abs(IDX[b] - IDX[id])), []);
  const tabRef = useRef(tab);
  tabRef.current = tab;
  useEffect(() => (profile.onboarded ? quietly(near(tabRef.current), 700, (id) => draw([id])) : undefined), [profile.onboarded, quietly, near, draw]);
  useEffect(startGel, []);
  useEffect(startInk, []);
  useLayoutEffect(() => {
    document.documentElement.dataset.glass = profile.glass;
  }, [profile.glass]);
  useEffect(lookAgain, [tab, profile.colorMode, profile.glass]); // (another page behind the glass)
  // the clubhouse is set up right after them, so everybody's already in there when you walk in
  useEffect(() => {
    if (!profile.onboarded) return undefined;
    const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 60));
    const t = setTimeout(() => idle(() => draw(['club'])), 5200);
    return () => clearTimeout(t);
  }, [profile.onboarded, draw]);
  // the tabs you're not on catch up with what changed while nothing else is going on
  useEffect(() => quietly(TABS.map((t) => t.id), 1500, catchUp), [workouts, profile, stats, quietly, catchUp]);
  const onTap = useCallback(
    (id) => {
      if (pager.rest !== IDX[id]) {
        goTab(id);
        return;
      }
      // the tab you're already on: back to its top (and out of the day editor)
      if (id === 'workouts' && editing) leave(() => setEditing(null));
      else scrollers.current[id]?.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [pager, goTab, editing, setEditing, leave]
  );
  const canSwipe = useCallback(() => !document.querySelector(COVERED), []);

  // ---------------------------------------------------------------- squad, club, workout
  const myPics = useMemo(() => picsOf(workouts, getDateKey), [workouts, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const squad = useSquad({ user, profile, updateProfile, showToast, settled, counted, plan, todayKey, pics: myPics });
  const { people, weekKey, prevWeekKey, others, league, myUid } = squad;
  const comms = useSquadComms({ user, profile, showToast, goTab, squadOthers: others });
  squad.onFeedRef.current = comms.handleFeed;
  squad.onCheersRef.current = ui.addCheers;
  squad.onNudgeRef.current = comms.handleAway;
  comms.onSquadRef.current = squad.open;
  // what's open in the Club, and how many workouts you've all done toward the rest
  const house = useHouse({ user, profile, updateProfile, squad, counted, ready: settled && profile.onboarded, onOpened: comms.postHouse });
  const [done, setDone] = useState(null); // the Workout Complete screen
  const [active, setActive] = useState(null); // (what the Plates hook needs to know about the workout)
  const plates = usePlates({
    user, db, appId, profile, setProfile, localProfileKey: LOCAL_PROFILE_KEY,
    ready: db ? profileLoaded && cloudReady.profile && cloudReady.workouts : profileLoaded,
    workouts: counted, streakWorkouts: streaked, plan, todayKey, squadOthers: others, feedItems: comms.feedItems, activeWorkout: active, showToast, quiet: Boolean(done),
  });

  // straight to the Trophy Case, with what you've just won on its way in
  const [caseFor, setCaseFor] = useState(null);
  const openCase = (keys) => {
    goTab('squad');
    setCaseFor(keys);
  };
  const badge = useMemo(() => ({ club: plates.readyCount }), [plates.readyCount]);

  const onSaved = useCallback(
    (w, aw) => {
      const good = countsFull(w);
      const i = profile.routines.findIndex((r) => r.id === w.routineId);
      const next = i >= 0 ? profile.routines[(i + 1) % profile.routines.length] : stats.nextRoutine;
      const earned = plates.started && good ? earnedBy(w, counted, plates.ledger, plan) : null;
      const streak = good ? streakWith(w, streaked, plan) : 0;
      if (good) celebrate(w.prsCount > 0);
      // training while on a break ends the break
      if (good && activePause(profile.pauses)) updateProfile({ pauses: endPause(profile.pauses) });
      setSheet(null);
      setDone({
        counts: good, run: w.run || null, next: next?.name || null, plates: good ? earned : null, streakBonus: earned && streakBoosted(w, streak) ? streak : 0, readyBefore: plates.readyList.map((q) => q.key),
        level: plates.started && i >= 0 ? levelUp(w, counted, plates.ledger) : null, name: aw.name, durationSec: w.durationSec, sets: w.completedSets, volume: Math.round(w.totalVolume), prs: w.prs, warmupDone: w.warmupDone, cooldownDone: w.cooldownDone,
      });
    },
    [profile.routines, profile.pauses, stats.nextRoutine, plates, counted, streaked, plan, celebrate, updateProfile]
  );
  const onAutoFinished = useCallback(
    (w, aw, idle) => {
      setSheet(null);
      comms.pushNotice({
        id: `auto-${aw.startedAt}`,
        kind: 'autoFinished',
        title: `${aw.name} auto-completed`,
        body: `No progress for ${idle} min, so it ended when you last logged a set: ${Math.round(w.durationSec / 60)} min, ${w.completedSets} sets.${w.counts === false ? ' Too short to count.' : ''}${canResume(w) ? ' Tap to pick it back up.' : ''}`,
        dayKey: getDateKey(w.date),
      });
    },
    [comms.pushNotice] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const picsRef = useRef(null);
  const workout = useWorkout({ cloud, comms, bests, lifts, metaOf, plates, showToast, onSaved, onAutoFinished, onDropped: (w) => picsRef.current?.forget(w) });
  const { aw, live, minimized, setMinimized, rest } = workout;
  sessionIn.current = (saved) => {
    if (!workout.awRef.current) workout.setAw(saved);
  };
  useEffect(() => setActive(aw), [aw]);
  // gym pictures
  const pics = usePics({ user, profile, workouts, aw, edit: workout.edit, patchWorkout: workout.patchWorkout, comms, showToast });
  picsRef.current = pics;
  const [shot, setShot] = useState(null); // the one you're looking at
  const picsHere = useMemo(() => ({ load: pics.load, open: setShot }), [pics.load]);
  const inWorkout = Boolean(aw && !minimized);
  useWakeLock(inWorkout);

  const club = useClub({ cloud, squadDocs: squad.docs.list, counted, bests, stats, metaOf, aw, todayKey, celebrate, showToast });
  const days = useDays({ profile, updateProfile, showToast, celebrate, setEditing, goTab });
  const plans = usePlans({ profile, updateProfile, showToast });
  const shares = useShares({ user, profile, squad, comms, plans, showToast, onOpen: () => { goTab('workouts'); setSheet({ kind: 'plan', tab: 'shared' }); } });
  const myPlans = useMemo(() => plansOf(profile), [profile.plans, profile.planId, profile.routines]); // eslint-disable-line react-hooks/exhaustive-deps
  // what you're going for: the Muscle Map goes by it (unless you've set your own numbers), and so does your goal weight
  const saveGoals = useCallback(
    (goals, weight) =>
      updateProfile({
        goals,
        goalsAsked: true,
        ...(profile.muscleGoal?.mode === 'custom' ? {} : { muscleGoal: { mode: 'goals', custom: profile.muscleGoal?.custom || {} } }),
        ...(weight ? { goalWeight: weight, goalWeightUnit: profile.unit } : {}),
      }),
    [updateProfile, profile.muscleGoal, profile.unit]
  );
  // (one you've already started making is still there)
  const newDay = useCallback(() => (editing?.day ? goTab('workouts') : leave(days.create)), [editing, goTab, leave, days.create]); // eslint-disable-line react-hooks/exhaustive-deps
  const recap = useRecap({ workouts, metaOf, goal: plan, people, others: squad.others, weekKey, todayKey, profile, build: club.gains.current, myUid });
  // what your page shows about your training (and what the squad gets of it)
  const story = useMemo(() => storyOf({ counted, lifts, metaOf, unit: profile.unit }), [counted, lifts, metaOf, profile.unit]);
  usePublishMe({ user, profile, squad, story, pics: myPics, stats, workouts, counted, league, clubGains: club.gains, bestLift: club.best, activeWorkout: aw, liveSets: live });
  usePushSync({ user, profile, stats, workouts, counted, league, people, workout, metaOf, todayKey });
  const restore = useBackups({ cloud, onRestored: () => celebrate(true) });
  const google = useGoogle({ cloud, training: Boolean(aw), showToast });

  // ---------------------------------------------------------------- what's open on top
  // null | { kind: 'settings' | 'streak' | 'plan' | 'plates' | 'finish' | 'edit' | 'add' | 'backup', ... }
  const [sheet, setSheet] = useState(null);
  const [person, setPerson] = useState(null); // whose page is open
  // (`from`: what it was opened from is still there under it)
  const close = useCallback((kind) => setSheet((s) => (s?.kind === kind ? (s.from ? { kind: s.from } : null) : s)), []);
  const closeSettings = useCallback(() => setSheet((s) => (s?.kind === 'settings' || s?.from === 'settings' ? null : s)), []);
  const openSettings = useCallback(() => setSheet({ kind: 'settings' }), []);
  const openPlates = useCallback((w) => setSheet({ kind: 'plates', weight: Number(w) || 135 }), []);
  const [calFocus, setCalFocus] = useState(null);
  const openDay = useCallback(
    (dayKey) => {
      writeSticky('cal-view', 'month');
      writeSticky('cal-month', null);
      writeSticky('cal-day', dayKey);
      setCalFocus((f) => ({ key: dayKey, n: (f?.n || 0) + 1 }));
      goTab('progress');
      setTimeout(() => document.getElementById('training-calendar')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 480);
    },
    [goTab]
  );

  // taps on a notification (or links like /?tab=squad) land on the right screen
  const openUrl = useRef(() => {});
  openUrl.current = (href) => {
    try {
      const q = new URL(href, window.location.origin).searchParams;
      if (IDX[q.get('tab')] !== undefined) goTab(q.get('tab'));
      if (q.get('backup')) setSheet({ kind: 'backup' });
      if (q.get('plans')) setSheet({ kind: 'plan', tab: q.get('plans') });
      if (q.get('recap')) recap.ask();
      if (q.get('resume')) openDay(getDateKey(workouts.find((w) => canResume(w))?.date || new Date()));
    } catch {
      // not a link we know
    }
  };
  useEffect(() => {
    if (window.location.search) {
      openUrl.current(window.location.href);
      window.history.replaceState(null, '', window.location.pathname);
    }
    const onMsg = (e) => e.data?.type === 'vexel-open' && openUrl.current(e.data.url || '/');
    navigator.serviceWorker?.addEventListener?.('message', onMsg);
    return () => navigator.serviceWorker?.removeEventListener?.('message', onMsg);
  }, []);

  const version = useNewVersion();

  // ---------------------------------------------------------------- shown once
  // (update splashes, What's New, and the ? on each tab)
  const [help, setHelp] = useState(null); // { tab, from }
  const [news, setNews] = useState(false);
  const openHelp = useCallback((id) => (e) => setHelp({ tab: id, from: tapPoint(e) }), []);
  // new here? Each tab's ? opens by itself the first time you get to it (closing the app halfway doesn't count as seeing it)
  const tips = import.meta.env.VITE_VEXEL_PREVIEW ? null : profile.tipsSeen;
  const quiet = settled && profile.onboarded && !aw && !sheet && !google.found && !done && !person && !recap.data && !squad.results.length && !help && !news && !ask && !workout.switchTo && !comms.currentNotice;
  useEffect(() => {
    if (!tips || !quiet || tab === 'club' || tips[tab]) return undefined;
    const t = setTimeout(() => setHelp({ tab, from: null, first: true }), tab === 'today' ? 1500 : 750); // (Today: after the welcome)
    return () => clearTimeout(t);
  }, [tips, quiet, tab]);
  const closeHelp = useCallback(() => {
    if (help?.first) updateProfile({ tipsSeen: { ...(profile.tipsSeen || {}), [help.tab]: true } });
    setHelp(null);
  }, [help, profile.tipsSeen, updateProfile]);
  const newsFor = useMemo(
    () => ({
      hasAvatar: Boolean(avatarOf(profile)), sawClub: Boolean(profile.clubSeen?.splash), inSquad: others.length > 0, people,
      look: { ...(avatarOf(profile) || myDefaultAvatar(profile.avatarColor)), build: 1.2 },
      du: distUnit(profile),
    }),
    [profile.avatar, profile.avatarV, profile.clubSeen, profile.runUnit, profile.unit, others.length, people] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const updates = useUpdates({
    profile, updateProfile, me: newsFor, ready: Boolean(settled && profile.onboarded),
    free: tab === 'today' && !aw && !sheet && !google.found && !done && !recap.data && !squad.results.length && !help && !news && !workout.switchTo,
    moment: Boolean(aw || done || recap.data || squad.results.length),
  });
  // somebody who's been here since before there were goals gets asked, once, in a quiet moment
  const askGoals = Boolean(
    settled && profile.onboarded && !profile.goals && !profile.goalsAsked && ['today', 'workouts'].includes(tab) && !editing &&
      !aw && !sheet && !done && !recap.data && !squad.results.length && !help && !news && !updates.open && !ask && !workout.switchTo && !comms.currentNotice
  );
  useEffect(() => {
    if (!askGoals) return undefined;
    const t = setTimeout(() => setSheet({ kind: 'plan', tab: 'ask' }), 2600);
    return () => clearTimeout(t);
  }, [askGoals]);
  // moving in counts as the end of the Club update: the next one waits its turn from here
  const saveAvatar = useCallback(
    (...args) => {
      const first = !avatarOf(profile);
      const out = club.saveAvatar(...args);
      if (first) updates.mark([]);
      return out;
    },
    [club.saveAvatar, updates.mark, profile.avatar, profile.avatarV] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ---------------------------------------------------------------- small actions
  const cheer = useCallback((person, c) => sendCheerTo({ user, profile, person, cheer: c }), [user, profile]);
  const putWeight = useCallback(
    (fn) =>
      setRawWeighIns((prev) => {
        const next = fn(prev).sort((a, b) => new Date(a.date) - new Date(b.date));
        writeLocalJSON(LOCAL_BW_KEY, next);
        return next;
      }),
    [setRawWeighIns]
  );
  const weightRef = (u, id) => doc(db, 'artifacts', appId, 'users', u.uid, 'bodyweight', id);
  const dropWeight = useCallback(
    (id) => {
      const was = weighIns.find((b) => b.id === id);
      putWeight((prev) => prev.filter((b) => b.id !== id));
      withUser((u) => deleteDoc(weightRef(u, id)).catch(() => {}));
      return was;
    },
    [weighIns, putWeight, withUser]
  );
  const saveWeight = useCallback(
    (entry) => {
      const { id, ...data } = entry;
      putWeight((prev) => [...prev.filter((b) => b.id !== id), entry]);
      withUser((u) => setDoc(weightRef(u, id), data).catch((err) => console.error('Bodyweight sync error:', err)));
    },
    [putWeight, withUser]
  );
  // a second weigh-in on the same day replaces the first; `id`: fixing an old one
  const logWeight = useCallback(
    (value, id = null) => {
      const v = Math.round((Number(value) || 0) * 10) / 10;
      const kg = profile.unit === 'kg';
      if (v < (kg ? 25 : 55) || v > (kg ? 320 : 700)) {
        showToast('That doesn’t look like a bodyweight');
        return false;
      }
      const old = weighIns.find((b) => (id ? b.id === id : getDateKey(b.date) === getDateKey(new Date())));
      saveWeight({ id: old?.id || `bw-${Date.now()}`, weight: v, unit: profile.unit, date: id ? old.date : new Date().toISOString() });
      showToast(id ? 'Fixed' : `Logged ${v} ${profile.unit}`);
      return true;
    },
    [profile.unit, weighIns, saveWeight, showToast]
  );
  const deleteWeight = useCallback(
    (id) => {
      const was = dropWeight(id);
      if (was) showToast('Weigh-in deleted', () => saveWeight(was));
    },
    [dropWeight, saveWeight, showToast]
  );
  const startNext = useCallback(() => {
    triggerHaptic(12);
    if (aw) setMinimized(false);
    else workout.start(stats.nextRoutine || null);
  }, [aw, setMinimized, workout.start, stats.nextRoutine]); // eslint-disable-line react-hooks/exhaustive-deps

  // what trash talk can be about
  const talkCtx = useCallback(
    (target) => {
      const m = target && others.find((x) => x.uid === target.uid);
      const p = target && people.find((x) => x.uid === target.uid);
      if (!m || !p) return null;
      const me = people.find((x) => x.isMe);
      const pr = stats.recentPRs[0];
      const last = placeWeek([me, p], prevWeekKey);
      const [a, b] = [resultOf(me, prevWeekKey), resultOf(p, prevWeekKey)];
      return buildTalkContext({
        me: { name: profile.displayName || 'You', week: stats.uniqueWeekDays, goal: stats.goal, streak: stats.streak, score: league.current.score, lastWorkoutAt: counted[0]?.date || null, live: Boolean(aw), pr: pr ? { name: pr.name, weight: pr.bestWeight || pr.weight || 0, at: pr.date } : null },
        them: { name: m.name || 'Athlete', week: p.current?.workouts || 0, goal: m.weeklyTarget || 5, streak: m.streak || 0, score: p.current?.score || 0, lastWorkoutAt: m.lastWorkoutAt || null, live: isLive(m.live), pr: m.lastPR || null },
        duel: { has: true, lastWeek: last.length < 2 || a === 'out' || b === 'out' || a === null || b === null ? null : a > b ? 'won' : a < b ? 'lost' : 'tied', ppw: pointsPerWorkout(stats.goal) },
        unit: profile.unit,
      });
    },
    [others, people, stats, profile.displayName, profile.unit, league, counted, aw, prevWeekKey]
  );
  // somebody's page: who they are, their entry in the squad, and where they are this week
  const week = useMemo(() => placeWeek(people, weekKey), [people, weekKey]);
  const rivals = useMemo(() => others.map((m) => ({ uid: m.uid, name: m.name || 'Athlete', avatarColor: m.avatarColor })), [others]);

  // ---------------------------------------------------------------- setting up
  const finishSetup = useCallback(
    async (s) => {
      const look = cleanAvatar(s.avatar, true);
      const goal = clampNumber(s.weeklyTarget || 5, 3, 7);
      const next = {
        displayName: (s.displayName || 'Athlete').trim().slice(0, 24) || 'Athlete',
        avatarColor: s.avatarColor || AVATAR_COLORS[0],
        accentColor: s.accentColor || 'cobalt',
        colorMode: s.colorMode === 'light' ? 'light' : 'dark',
        unit: s.unit || 'lbs',
        unitBase: s.unit || 'lbs',
        barWeight: s.unit === 'kg' ? 20 : 45,
        weeklyTarget: goal,
        goalLog: withGoal([], goal, { fresh: true }),
        soundEnabled: true,
        squadCode: (s.squadCode || '').trim().toUpperCase(),
        ...(s.plan ? addPlan({ plans: [], planId: '', routines: [] }, s.plan) : { routines: [], plans: [], planId: '' }),
        goals: s.goals || null,
        goalsAsked: true,
        muscleGoal: s.goals ? { mode: 'goals', custom: {} } : null,
        ...(s.goalWeight ? { goalWeight: s.goalWeight, goalWeightUnit: s.unit || 'lbs' } : {}),
        pinnedNotes: {},
        customExercises: s.customExercises || [],
        onboarded: true,
        ...(look ? { avatar: look, avatarV: AVATAR_V } : {}),
        ...(look && String(s.face || '').startsWith('data:image/') ? { face: s.face } : {}),
        clubSeen: { ...ALL_SEEN, splash: Boolean(import.meta.env.VITE_VEXEL_PREVIEW) }, // (new here: the Club explains itself on your first visit)
        tipsSeen: {}, // (and so does every other tab. Somebody from before this doesn't have it, and isn't bothered)
      };
      let msg = `Welcome, ${next.displayName}!`;
      if (next.squadCode) {
        let code = next.squadCode;
        next.squadCode = '';
        next.squads = [];
        try {
          const chk = db ? await squadDo(user, { do: s.newSquad ? 'start' : 'join', code, me: entryFor(next) }) : { ok: true };
          if (chk.ok) {
            code = chk.code || code;
            next.squadCode = code;
            next.squads = [{ code, name: chk.name || '', at: Date.now() }];
          } else msg = `${joinTrouble(chk, code)}. Try another one in the Squad tab`;
        } catch {
          msg = s.newSquad ? 'Could not start your squad. Try again in the Squad tab' : 'Could not join your squad. Try again in the Squad tab';
        }
      }
      updateProfile(next);
      clearOnboardingDraft();
      celebrate(true);
      showToast(msg);
    },
    [updateProfile, celebrate, showToast, user]
  );

  // ---------------------------------------------------------------- looks
  const isLight = profile.colorMode === 'light';
  const theme = useMemo(() => getAccentTheme(profile.accentColor, profile.colorMode), [profile.accentColor, profile.colorMode]);
  // you on the treadmill
  const myLook = useMemo(() => avatarOf(profile) || myDefaultAvatar(profile.avatarColor), [profile.avatar, profile.avatarV, profile.avatarColor]); // eslint-disable-line react-hooks/exhaustive-deps
  const setRunUnit = useCallback((runUnit) => updateProfile({ runUnit }), [updateProfile]);
  const runStage = useMemo(() => ({ look: myLook, build: club.gains.current, accent: theme.accent, onAdd: () => setSheet({ kind: 'run' }) }), [myLook, club.gains.current, theme.accent]);
  const clubTheme = useMemo(() => ({ accent: theme.accent, soft: theme.soft, muted: theme.muted, fg: theme.fg, light: isLight }), [theme, isLight]);
  useEffect(() => {
    const bg = isLight ? '#E9E7E3' : '#151416'; // the wall, from far enough away
    const root = document.documentElement;
    root.style.backgroundColor = bg;
    root.style.colorScheme = isLight ? 'light' : 'dark';
    document.body.style.backgroundColor = bg;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
    // (iOS only reads this at launch: a dark clock and battery for light mode, white over the dark app)
    document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.setAttribute('content', isLight ? 'default' : 'black-translucent');
  }, [isLight]);
  useStillness(profile.onboarded && profileLoaded);

  if (!profileLoaded) {
    return (
      <div className={`fixed inset-0 flex items-center justify-center ${isLight ? 'bg-[#F3F4F6]' : 'bg-[#09090B]'}`}>
        <span className="w-16 h-16 rounded-[22px] flex items-center justify-center animate-pulse" style={{ backgroundColor: theme.accent, color: theme.fg }}>
          <Dumbbell className="w-8 h-8" />
        </span>
      </div>
    );
  }

  const synced = Boolean(user && db);
  const docked = Boolean(aw && minimized);
  const pages = [
    {
      id: 'today',
      node: (
        <TodayTab
          profile={profile} theme={theme} isLight={isLight} stats={stats} workouts={workouts} workout={workout} people={people} weekKey={weekKey} livePeople={squad.livePeople}
          inSquad={others.length > 0} isCloudSynced={synced} getExerciseMeta={metaOf} onStart={startNext} onRun={() => workout.start(RUN)} onFreestyle={() => workout.start(null)}
          onQuick={() => {
            leave(() => {
              setEditing(null);
              goTab('workouts');
              setTimeout(() => document.querySelector('.vexel-qb')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 520);
            });
          }}
          onPreview={(id) => {
            if (editing === id) goTab('workouts');
            else
              leave(() => {
                setEditing(id);
                goTab('workouts');
              });
          }}
          onCreateFirst={newDay} onStarter={() => setSheet({ kind: 'plan', tab: 'new' })} onStreak={() => setSheet({ kind: 'streak' })} onSettings={openSettings}
          onHelp={openHelp('today')} onNews={() => setNews(true)} freshNews={updates.fresh}
          onSquad={() => goTab('squad')} onHistory={(w) => (w ? openDay(getDateKey(w.date)) : goTab('progress'))} onCheer={cheer} recapMonth={recap.prompt} onRecap={recap.open} build={club.gains.current}
        />
      ),
    },
    {
      id: 'workouts',
      node: (
        <WorkoutsTab
          profile={profile} routines={profile.routines} stats={stats} workouts={workouts} allExercises={allExercises} getExerciseMeta={metaOf} targetsFor={workout.targetsFor}
          editing={editing} setEditing={setEditing} editor={editor} leave={leave} onStart={workout.start} onCreate={newDay} onSaveDay={days.save} onDuplicate={days.duplicate}
          onDelete={days.remove} onReorder={days.reorder} onSaveAsDay={days.keep} onAddCustomExercise={days.addCustom} onPlan={(tab) => setSheet({ kind: 'plan', tab })}
          plans={myPlans} waiting={shares.inbox.length} onPickPlan={plans.pick}
          onSettings={openSettings} onHelp={openHelp('workouts')} showToast={showToast} run={runStage}
        />
      ),
    },
    {
      id: 'progress',
      node: (
        <ProgressTab
          profile={profile} plan={plan} stats={stats} lifts={lifts} preps={preps} workouts={workouts} weighIns={weighIns} allExercises={allExercises} getExerciseMeta={metaOf} updateProfile={updateProfile}
          onSettings={openSettings} onHelp={openHelp('progress')} onDelete={workout.deletePast} onEdit={(w) => setSheet({ kind: 'edit', workout: w })} onAdd={(dayKey) => setSheet({ kind: 'add', dayKey })} onResume={workout.resume}
          recapList={recap.list} onRecap={recap.open} onStartNext={aw ? null : startNext} onLogWeight={logWeight} onDeleteWeight={deleteWeight} onAddLift={days.addLift} onPlates={openPlates}
          showToast={showToast} calFocus={calFocus} build={club.gains.current} onGoals={() => setSheet({ kind: 'plan', tab: 'goals' })}
        />
      ),
    },
    {
      id: 'squad',
      node: (
        <SquadTab
          onOpenSettings={openSettings} onHelp={openHelp('squad')} squad={squad} house={house.have} profile={profile} isCloudSynced={synced} showToast={showToast}
          build={club.gains.current} onCheer={cheer} caseFor={caseFor} onCaseShown={() => setCaseFor(null)} onPerson={setPerson}
          talk={{ rivals, buildContext: talkCtx, recentTids: comms.recentTids, limits: comms.limits, onSend: comms.sendTalk }}
          feed={{ items: comms.feedItems, me: myUid, people: comms.people, onReact: comms.react, highlightId: comms.highlightId, down: Boolean(profile.squadCode) && squad.feedDown }}
        />
      ),
    },
    {
      id: 'club',
      node: (
        <ClubPane
          onOpenSettings={openSettings} isCloudSynced={synced} profile={profile} myUid={myUid} myGains={club.gains.current} myLive={club.live} myLastWorkoutAt={counted[0]?.date || null} myLastWorkoutName={counted[0]?.name || ''}
          myLastPR={club.lastPR} myBest={club.best} myWeek={stats.uniqueWeekDays} myStreak={stats.streak} members={others} champ={squad.champ} weekKey={weekKey} todayKey={todayKey} feedItems={comms.feedItems} theme={clubTheme}
          onSaveAvatar={saveAvatar} onPerson={(id) => setPerson(id === 'you' ? myUid : id)} plates={plates} house={house} splashSeen={Boolean(profile.clubSeen?.splash)} onSplashSeen={() => updates.mark(['splash'])} goTab={goTab}
        />
      ),
    },
  ].map((p) => (drawn.has(p.id) ? p : { id: p.id, node: null }));

  const vars = {
    '--accent': theme.accent, '--accent-soft': theme.soft, '--accent-muted': theme.muted, '--accent-border': theme.border, '--accent-fg': theme.fg,
    WebkitTapHighlightColor: 'transparent',
  };
  return (
    <FaceContext.Provider value={club.faces}>
    <PicsContext.Provider value={picsHere}>
      <div className={`vexel-shell bg-[#09090B] text-zinc-100 font-sans antialiased ${isLight ? 'vexel-light' : ''} ${docked ? 'has-dock' : ''}`} style={vars}>
        <HowToProvider profile={profile} gains={club.gains.current}>
        {!profile.onboarded ? (
          <div className="vexel-solo">
            <OnboardingFlow
              profile={profile} allExercises={allExercises} activeTheme={theme} isLight={isLight} onPreviewTheme={(patch) => setProfile((prev) => ({ ...prev, ...patch }))}
              onComplete={finishSetup} onRestore={() => setSheet({ kind: 'backup', restore: true })} google={google} showToast={showToast}
            />
          </div>
        ) : (
          <>
            <PagerView pages={pages} active={tab} covered={inWorkout} turns={turns.current} pager={pager} scrollers={scrollers} canSwipe={canSwipe} />
            {docked && <Dock aw={aw} live={live} rest={rest} onOpen={() => setMinimized(false)} />}
            <TabBar tabs={TABS} active={tab} badge={badge} pager={pager} onTap={onTap} look={`${profile.colorMode} ${profile.accentColor} ${profile.glass}`} />
            {inWorkout && isRun(aw) && (
              <RunScreen
                aw={aw} edit={workout.edit} profile={profile} look={myLook} build={club.gains.current} accent={theme.accent} pics={pics}
                onMinimize={() => setMinimized(true)} onDiscard={workout.discard} onFinish={() => setSheet({ kind: 'finish' })}
              />
            )}
            {inWorkout && !isRun(aw) && (
              <WorkoutSheet
                aw={aw} edit={workout.edit} stats={stats} bests={bests} lifts={lifts} profile={profile} allExercises={allExercises} getExerciseMeta={metaOf}
                lastNote={stats.lastOfRoutine[aw.routineId]?.sessionNote || null} planLift={workout.planLift} onAddCustomExercise={days.addCustom}
                rest={rest} onStartRest={workout.startRest} onAdjustRest={workout.adjustRest} onStopRest={workout.stopRest}
                onMinimize={() => setMinimized(true)} onDiscard={workout.discard} onFinish={() => setSheet({ kind: 'finish' })} onPlates={openPlates}
                onPinNote={(id, text) => updateProfile({ pinnedNotes: { ...profile.pinnedNotes, [id]: text } })} showToast={showToast} pics={pics}
              />
            )}
          </>
        )}
        <div id="vexel-layers" />
        {/* a new version: nothing else until it's on, unless you're in the middle of a workout */}
        {version.ready && !aw && !done && (
          <MustUpdate
            onUpdate={() => {
              if (editor.current?.dirty) editor.current.save(); // (a day you were changing)
              version.go();
            }}
          />
        )}

        {/* ---------- sheets ---------- */}
        {sheet?.kind === 'finish' && isRun(aw) && <RunSheet aw={aw} profile={profile} pics={pics} busy={workout.busy} onUnit={setRunUnit} onSave={workout.saveRun} onClose={() => close('finish')} />}
        {sheet?.kind === 'run' && (
          <RunSheet
            dayKey={sheet.dayKey} profile={profile} pics={pics.typed} onUnit={setRunUnit}
            onSave={(r) => {
              if (!sheet.dayKey) {
                pics.typed.done(true);
                workout.saveRun({ ...r, picKey: pics.typed.key, typed: true });
              } else if (workout.addPast({ dayKey: sheet.dayKey, run: r, note: r.note })) showToast('Run added. Log the next one the same day and it pays');
            }}
            onClose={() => {
              pics.typed.done(false);
              close('run');
            }}
          />
        )}
        {sheet?.kind === 'edit' && isRun(sheet.workout) && <RunSheet workout={sheet.workout} profile={profile} onUnit={setRunUnit} onSave={(r) => workout.editPast(sheet.workout, r)} onClose={() => close('edit')} />}
        {sheet?.kind === 'finish' && aw && !isRun(aw) && (
          <FinishWorkoutModal
            activeWorkout={aw} metaOf={metaOf} profile={profile} bw={workout.bw} busy={workout.busy} onClose={() => close('finish')} onConfirm={workout.finish}
            pics={pics} canSaveTemplate={!aw.express && profile.routines.some((r) => r.id === aw.routineId)}
          />
        )}
        {person && (person === myUid || others.some((m) => m.uid === person)) && (
          <PersonPage
            key={person}
            who={{ uid: person, isMe: person === myUid, streak: stats.streak, weekKey }}
            member={others.find((m) => m.uid === person)} row={week.find((r) => r.uid === person)} rows={week} role={squad.ownerUid === person ? 'Owner' : squad.coOwners.has(person) ? 'Co-owner' : ''}
            profile={profile} build={club.gains.current} mine={{ story, lifts, pics: myPics }} unit={profile.unit} feed={comms.feedItems}
            talk={{ buildContext: talkCtx, recentTids: comms.recentTids, limits: comms.limits, onSend: comms.sendTalk }}
            onPlan={() => setSheet({ kind: 'plan', tab: 'pick', to: person })} onClose={() => setPerson(null)}
          />
        )}
        {shot && <PicView key={shot.k} pic={shot} isMe={shot.uid === myUid} onRemove={pics.remove} onClose={() => setShot(null)} />}
        {sheet?.kind === 'plates' && <PlateCalculatorModal initialWeight={sheet.weight} barWeight={profile.barWeight} unit={profile.unit} onClose={() => close('plates')} />}
        {sheet?.kind === 'plan' && (
          <PlanSheet
            profile={profile} metaOf={metaOf} plans={plans} shares={shares} goal={profile.weeklyTarget} weighNow={Number(weighIns[weighIns.length - 1]?.weight) || null}
            startOn={sheet.tab} sendTo={sheet.to} onGoals={saveGoals} onNewDay={newDay}
            onClose={() => {
              if (sheet.tab === 'ask' && !profile.goals) updateProfile({ goalsAsked: true });
              close('plan');
            }}
          />
        )}
        {(sheet?.kind === 'settings' || sheet?.from === 'settings') && (
          <SettingsModal
            tab={tab} pager={pager} user={user} profile={profile} workouts={workouts} updateProfile={updateProfile} showToast={showToast}
            google={google} onOpenBackup={() => setSheet({ kind: 'backup', from: 'settings' })} onStreak={() => setSheet({ kind: 'streak', pause: true, from: 'settings' })} onClose={closeSettings}
          />
        )}
        {google.found && (
          <GoogleFound
            workouts={cloud.rawWorkouts.length} weighIns={cloud.rawWeighIns.length} code={profile.backup?.code || ''} busy={google.busy}
            onMove={(add) => google.move(google.found, add)} onClose={google.forget} showToast={showToast}
          />
        )}
        {sheet?.kind === 'backup' && (
          <BackupSheet
            user={user} profile={profile} workouts={cloud.rawWorkouts} bodyweightLogs={cloud.rawWeighIns} updateProfile={updateProfile} onRestore={restore} showToast={showToast}
            startOnRestore={Boolean(sheet.restore)} google={google} onClose={() => close('backup')}
          />
        )}
        {sheet?.kind === 'streak' && (
          <StreakSheet
            du={distUnit(profile)} stats={stats} pauses={profile.pauses} startOpen={Boolean(sheet.pause)} onClose={() => close('streak')}
            onPause={({ days: n, why }) => {
              updateProfile({ pauses: startPause(profile.pauses, { days: n, why, trainedToday: stats.trainedToday }) });
              showToast(`Streak frozen for ${n} day${n === 1 ? '' : 's'} ❄️`);
            }}
            onBack={() => {
              updateProfile({ pauses: endPause(profile.pauses) });
              showToast('Welcome back. The streak’s running again');
            }}
          />
        )}
        {((sheet?.kind === 'edit' && !isRun(sheet.workout)) || sheet?.kind === 'add') && (
          <PastWorkoutSheet
            workout={sheet.workout} dayKey={sheet.dayKey} routines={profile.routines} unit={profile.unit} lifts={lifts} stats={stats} allExercises={allExercises} getExerciseMeta={metaOf}
            onSaveEdit={workout.editPast}
            onAdd={(x) => {
              const w = workout.addPast(x);
              if (w) showToast(`${w.name} added. Log the next one live and it pays`);
            }}
            onRun={() => setSheet({ kind: 'run', dayKey: sheet.dayKey })} onClose={() => close(sheet.kind)}
          />
        )}
        {ask && <AskSave ask={ask} onAnswer={answer} />}
        {workout.switchTo && aw && (
          <SwitchWorkoutSheet
            current={workout.switchTo.current} run={workout.switchTo.run} setsDone={workout.switchTo.setsDone} next={workout.switchTo.routine?.kind === 'run' ? 'a run' : workout.switchTo.routine?.name || 'a freestyle one'} onResume={() => setMinimized(false)}
            onSwitch={() => workout.start(workout.switchTo.routine, true)} onClose={() => workout.setSwitchTo(null)}
          />
        )}

        {/* ---------- moments ---------- */}
        {ui.burst.n > 0 && <CelebrationBurst key={ui.burst.n} big={ui.burst.big} accent={theme.accent} />}
        {news && <WhatsNew covered={Boolean(updates.open)} onOpen={updates.show} onClose={() => setNews(false)} />}
        {updates.open && (
          <Splash
            key={updates.open.id} label={updates.open.name} badge={news ? null : 'New'} from={updates.from} pages={updates.open.pages({ ...newsFor, accent: theme.accent })} dismissible={news}
            cta={(() => {
              const c = updates.open.cta?.(newsFor);
              return c
                ? {
                    label: c.label,
                    onClick: () => {
                      setNews(false);
                      goTab(c.go);
                    },
                  }
                : null;
            })()}
            onClose={updates.close}
          />
        )}
        {help && <HelpSplash tab={help.tab} me={{ look: myLook, accent: theme.accent, du: distUnit(profile) }} from={help.from} onClose={closeHelp} />}
        {done && (
          <WorkoutCompleteOverlay
            du={distUnit(profile)} data={done} questsDone={plates.readyList.filter((q) => !done.readyBefore.includes(q.key))} streak={stats.streak} week={stats.weekStrip} unit={profile.unit} soundEnabled={profile.soundEnabled}
            onClose={() => {
              triggerHaptic(8);
              setDone(null);
            }}
          />
        )}
        {squad.results.length > 0 && !done && !inWorkout && <Results key={squad.results[0].kind + squad.results[0].key} res={squad.results[0]} more={squad.results.length > 1} soundEnabled={profile.soundEnabled} onClose={squad.clearResult} onCase={openCase} />}
        {recap.data && (
          <MonthlyRecap
            key={recap.data.monthKey} recap={recap.data} crew={recap.crew} bodies={recap.bodies} look={recap.look} name={profile.displayName || ''} unit={profile.unit} accent={theme.accent} light={isLight}
            soundEnabled={profile.soundEnabled} showToast={showToast} onClose={recap.close}
          />
        )}
        {ui.cheer && <CheerOverlay key={ui.cheer.id} cheer={ui.cheer} />}
        {comms.currentNotice && !recap.data && (
          <VexelNotice
            key={comms.currentNotice.id}
            notice={comms.currentNotice}
            onDone={comms.dismissNotice}
            onOpen={(n) => {
              if (inWorkout) setMinimized(true);
              if (n.kind === 'autoFinished') openDay(n.dayKey || todayKey);
              else comms.openNotice(n);
            }}
          />
        )}
        {inWorkout && <RestFlash n={workout.restDone} />}
        {/* the first workout they open: here's the camera */}
        {inWorkout && settled && !profile.clubSeen?.cam && !sheet && !done && !workout.switchTo && <CamSpot inSquad={others.length > 0} onDone={() => updates.mark(['cam'], false)} />}
        {ui.toast && !recap.data && !squad.results.length && (
          <Layer>
            <div className="toast-at" style={profile.onboarded ? undefined : { bottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 90px), 100px)' }} key={ui.toast.id}>
              <div className={`vexel-toast-pill glass ${ui.toast.leaving ? 'vexel-pill-out' : 'vexel-pill-in'} ${ui.toast.undoFn ? 'pointer-events-auto' : ''}`} role="status">
                <span data-ink="free"><Pics>{ui.toast.msg}</Pics></span>
                {ui.toast.undoFn && (
                  <button
                    onClick={() => {
                      triggerHaptic(10);
                      ui.toast.undoFn();
                      ui.dismissToast();
                    }}
                  >
                    <Undo2 className="w-4 h-4" /> Undo
                  </button>
                )}
              </div>
            </div>
          </Layer>
        )}
        </HowToProvider>
      </div>
    </PicsContext.Provider>
    </FaceContext.Provider>
  );
}

export default VexelAppInner;
