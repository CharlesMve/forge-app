// ============================================================================
// THE WALLET IN THE APP: starts it on update day (back pay), pays each day's
// first workout, keeps quests and milestones up to date, and does claims and
// unlocks. Everything is a keyed entry merged into the profile (see plates.js),
// so writes are safe to repeat and two phones can't double-pay.
// ============================================================================
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { doc, setDoc, deleteField } from 'firebase/firestore';
import { getDateKey, addDays } from '../lib/utils.js';
import { writeLocalJSON } from '../lib/storage.js';
import {
  balanceOf, ownedOf, workoutCredits, startWallet, lifetimeStats, milestoneList, weekFacts, weeklyQuests, squadFacts, squadQuests, weekKeyOf, PLATES_V, countedWorkouts, levelCredits, LEVELS_V,
} from './plates.js';
import { priceOf } from './shop.js';
import { BACK, refundOf } from './house.js';
import { coinsHome } from './coinFx.js';
import { avatarOf } from './clubData.js';
import { goalAt } from '../lib/trainPlan.js';
import { winsToPay } from '../lib/hardware.js';
import { everyPlacing } from '../lib/squads.js';

// what the message at the bottom says you've got goes to your balance
const fromToast = (n) => setTimeout(() => !document.querySelector('.sp, .rs-page') && coinsHome(document.querySelector('.vexel-toast-pill'), n), 700); // (not across something you're reading)

const mergePlates = (cur = {}, patch = {}) => ({
  ...cur,
  ...patch,
  ledger: { ...(cur.ledger || {}), ...(patch.ledger || {}) },
  done: { ...(cur.done || {}), ...(patch.done || {}) },
  marks: { ...(cur.marks || {}), ...(patch.marks || {}) },
  ...(cur.house || patch.house ? { house: { ...(cur.house || {}), ...(patch.house || {}) } } : {}),
});

// workouts: the ones that count (countsFull). streakWorkouts: the ones the streak counts. plan: goals and pauses.
export function usePlates({
  user, db, appId, profile, setProfile, localProfileKey, ready, workouts, streakWorkouts, plan, todayKey, squadOthers, feedItems, activeWorkout, showToast, quiet = false,
}) {
  const plates = profile.plates || null;
  const ledger = plates?.ledger || null;
  const done = plates?.done || null;
  const goal = goalAt(plan, new Date(`${todayKey}T12:00:00`));
  const myUid = user?.uid || 'me';
  const myAvatar = avatarOf(profile);
  const hasAvatar = Boolean(myAvatar);
  const inSquad = Boolean(profile.squadCode);
  // (a wallet from before the launch, from testing, doesn't count: it starts over)
  const started = Boolean(plates && plates.v === PLATES_V && ledger);
  const sinceDay = started ? getDateKey(plates.since) || todayKey : todayKey;

  // ---- one write path: the phone right away, the cloud merged in
  const userRef = useRef(user);
  userRef.current = user;
  // replace: the whole wallet is new (starting it): nothing from an older one is kept
  const write = useCallback(
    (patch, replace = false) => {
      setProfile((prev) => {
        const next = { ...prev, plates: replace ? mergePlates({}, patch) : mergePlates(prev.plates, patch) };
        writeLocalJSON(localProfileKey, next);
        return next;
      });
      const u = userRef.current;
      if (!u || !db) return;
      const ref = doc(db, 'artifacts', appId, 'users', u.uid, 'profile', 'main');
      (replace ? setDoc(ref, { plates: patch }, { mergeFields: ['plates'] }) : setDoc(ref, { plates: patch }, { merge: true })).catch((err) =>
        console.error('Plates save error:', err)
      );
    },
    [setProfile, db, appId, localProfileKey]
  );

  // ---- update day: start the wallet (only once the cloud copy of the profile and workouts are in)
  const startingRef = useRef(false);
  useEffect(() => {
    if (started) {
      startingRef.current = false;
      return;
    }
    if (!ready || !profile.onboarded || startingRef.current) return;
    startingRef.current = true;
    write(startWallet({ workouts, goal: plan, avatar: myAvatar, hasAvatar, inSquad, now: new Date() }), true);
  }, [started, ready, profile.onboarded]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- pay each day's first workout (from the day the wallet started)
  useEffect(() => {
    if (!started || !ready) return;
    const fresh = workoutCredits(
      ledger,
      (workouts || []).filter((w) => getDateKey(w.date) >= sinceDay),
      streakWorkouts,
      plan
    );
    if (Object.keys(fresh).length) write({ ledger: fresh });
  }, [started, ready, workouts, streakWorkouts, ledger, sinceDay, plan, write]);

  // ---- a day of your plan that's reached a new level. (Levels from before they paid anything are only marked, the first time)
  useEffect(() => {
    if (!started || !ready) return;
    const first = plates.lv !== LEVELS_V;
    const up = levelCredits(ledger, profile.routines, workouts, first);
    if (first || Object.keys(up).length) write({ ledger: up, ...(first ? { lv: LEVELS_V } : {}) });
  }, [started, ready, workouts, profile.routines, ledger, plates?.lv, write]);

  // ---- a week or a season you won (hardware.js). The pop-up that says so shows how much
  useEffect(() => {
    if (!started || !ready) return;
    // (whichever squads you won it in: a week pays once)
    const pay = Object.assign({}, ...everyPlacing(profile).map((p) => winsToPay(p, ledger)));
    if (Object.keys(pay).length) write({ ledger: pay });
  }, [started, ready, profile.placings, profile.placingsBy, ledger, write]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- a deleted workout gives back what it paid (if it was that day's only one that counted)
  const unpay = useCallback(
    (dayKey) => {
      const k = `w:${dayKey}`;
      if (!started || !(Number(ledger?.[k]) > 0)) return;
      setProfile((prev) => {
        const led = { ...(prev.plates?.ledger || {}) };
        delete led[k];
        const next = { ...prev, plates: { ...prev.plates, ledger: led } };
        writeLocalJSON(localProfileKey, next);
        return next;
      });
      const u = userRef.current;
      if (!u || !db) return;
      setDoc(doc(db, 'artifacts', appId, 'users', u.uid, 'profile', 'main'), { plates: { ledger: { [k]: deleteField() } } }, { merge: true }).catch(() => {});
    },
    [started, ledger, setProfile, db, appId, localProfileKey]
  );

  const balance = useMemo(() => Math.max(0, balanceOf(ledger)), [ledger]);
  const owned = useMemo(() => ownedOf(ledger), [ledger]);
  const weekKey = useMemo(() => weekKeyOf(new Date(`${todayKey}T12:00:00`)), [todayKey]);

  // ---- this week's quests
  const facts = useMemo(() => weekFacts(workouts, weekKey, profile.unit || 'lbs'), [workouts, weekKey, profile.unit]);
  const weekly = useMemo(() => weeklyQuests({ uid: myUid, weekKey, facts, goal, ledger, done }), [myUid, weekKey, facts, goal, ledger, done]);
  const inRealSquad = squadOthers.length > 0;
  const squadF = useMemo(
    () => (inRealSquad ? squadFacts({ myUid, weekKey, myDays: facts.days, feed: feedItems, members: squadOthers, liveMark: plates?.marks?.[`live:${weekKey}`] }) : null),
    [inRealSquad, myUid, weekKey, facts.days, feedItems, squadOthers, plates?.marks] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const squad = useMemo(() => (squadF ? squadQuests({ uid: myUid, weekKey, squad: squadF, ledger, done }) : []), [squadF, myUid, weekKey, ledger, done]);

  // ---- milestones (lifetime; the first two workouts of a day count)
  const life = useMemo(
    () => lifetimeStats({ workouts, streakWorkouts, goal: plan, hasAvatar, inSquad, gainsSince: started ? sinceDay : null, now: new Date(`${todayKey}T12:00:00`) }),
    [workouts, streakWorkouts, plan, hasAvatar, inSquad, started, sinceDay, todayKey]
  );
  const milestones = useMemo(() => milestoneList(life, ledger), [life, ledger]);

  // ---- a finished quest is remembered (squad facts don't last), so it can still be collected later
  useEffect(() => {
    if (!started) return;
    const add = {};
    for (const q of [...weekly, ...squad]) if (q.progress >= q.target && done?.[q.key] === undefined && ledger?.[q.key] === undefined) add[q.key] = q.reward;
    if (Object.keys(add).length) write({ done: add });
  }, [started, weekly, squad, done, ledger, write]);

  // ---- a new week: anything finished last week (or before) and not collected is paid out
  const sweptRef = useRef('');
  useEffect(() => {
    if (!started || !ready || sweptRef.current === weekKey) return;
    sweptRef.current = weekKey;
    const pay = {};
    for (const [k, v] of Object.entries(done || {})) if (k.startsWith('q:') && k.slice(2, 12) < weekKey && ledger?.[k] === undefined) pay[k] = Number(v) || 0;
    // last week's workout quests, worked out again (in case the app wasn't open when they were done)
    const prevWeek = getDateKey(addDays(new Date(`${weekKey}T12:00:00`), -7));
    if (prevWeek >= weekKeyOf(new Date(plates.since))) {
      const pf = weekFacts(workouts, prevWeek, profile.unit || 'lbs');
      for (const q of weeklyQuests({ uid: myUid, weekKey: prevWeek, facts: pf, goal: goalAt(plan, new Date(`${prevWeek}T12:00:00`)), ledger, done })) if (q.progress >= q.target && !q.claimed) pay[q.key] = q.reward;
    }
    const total = Object.values(pay).reduce((s, v) => s + v, 0);
    if (total > 0) {
      write({ ledger: pay });
      setTimeout(() => {
        showToast?.(`Last week's quests paid out: +${total} Plates`);
        fromToast(total);
      }, 1800);
    }
  }, [started, ready, weekKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- "Train together": working out while a squadmate is live
  useEffect(() => {
    if (!started || !activeWorkout || !inRealSquad) return;
    const k = `live:${weekKey}`;
    if (plates?.marks?.[k]) return;
    const live = squadOthers.some((m) => m.live && m.live.active && Date.now() - Number(m.live.updatedAt || m.live.startedAt || 0) < 15 * 60000);
    if (live) write({ marks: { [k]: true } });
  }, [started, activeWorkout, inRealSquad, squadOthers, weekKey, plates?.marks, write]);

  // ---- actions
  const claim = useCallback(
    (q) => {
      if (!started || !q || q.claimed || !(q.reached || q.progress >= q.target)) return 0;
      write({ ledger: { [q.key]: q.reward } });
      return q.reward;
    },
    [started, write]
  );
  // everything that's waiting, in one go
  const claimAll = useCallback(
    (list) => {
      const got = (list || []).filter((q) => q.reached && !q.claimed);
      if (!started || !got.length) return 0;
      write({ ledger: Object.fromEntries(got.map((q) => [q.key, q.reward])) });
      return got.reduce((s, q) => s + q.reward, 0);
    },
    [started, write]
  );
  const buy = useCallback(
    (itemId) => {
      const price = priceOf(itemId);
      if (!started || price <= 0 || owned.has(itemId) || balance < price) return false;
      write({ ledger: { [`o:${itemId}`]: -price } });
      return true;
    },
    [started, owned, balance, write]
  );
  // everything you ever put toward the Club comes back: it opens up with workouts now (house.js)
  useEffect(() => {
    if (!started || !ready) return;
    const back = refundOf(ledger);
    const more = back - (Number(ledger[BACK]) || 0);
    if (more <= 0) return;
    write({ ledger: { [BACK]: back } });
    const t = more.toLocaleString('en-US');
    setTimeout(() => {
      showToast?.(`${t} Plates back to you. The Club opens up with workouts now`);
      fromToast(more);
    }, 2200);
  }, [started, ready, ledger]); // eslint-disable-line react-hooks/exhaustive-deps

  // the welcome card: the 500 everyone starts with, plus back pay
  const welcomeOpen = started && ledger.gift === undefined;
  const gift = welcomeOpen ? Number(plates.gift) || 0 : 0;
  const backPay = welcomeOpen ? Number(plates.backPay) || 0 : 0;
  const collectBackPay = useCallback(() => {
    if (!started || ledger?.gift !== undefined) return 0;
    const g = Number(plates.gift) || 0;
    const bp = Number(plates.backPay) || 0;
    write({ ledger: { gift: g, bp } });
    return g + bp;
  }, [started, ledger, plates, write]);

  // something to collect: back pay, finished quests, reached milestones (the Club tab shows a badge)
  const readyList = useMemo(() => [...weekly, ...squad, ...milestones].filter((q) => q.reached && !q.claimed), [weekly, squad, milestones]);
  const readyCount = readyList.length + (gift + backPay > 0 ? 1 : 0);
  // a quest you just finished (not ones already done when the app opened): a heads-up
  const knownRef = useRef(null);
  useEffect(() => {
    if (!started) return;
    const keys = readyList.map((q) => q.key);
    if (!knownRef.current) {
      knownRef.current = new Set(keys);
      return;
    }
    const fresh = readyList.filter((q) => !knownRef.current.has(q.key));
    keys.forEach((k) => knownRef.current.add(k));
    // the workout-complete screen lists them itself
    if (!fresh.length || quiet) return;
    const q = fresh[0];
    const more = fresh.length > 1 ? ` (+${fresh.length - 1} more)` : '';
    setTimeout(() => showToast?.(`🏆 ${q.kind === 'weekly' || q.kind === 'squad' ? 'Quest' : 'Milestone'} done: ${q.title}${more}. Claim it in the Club`), 2600);
  }, [started, readyList, quiet]); // eslint-disable-line react-hooks/exhaustive-deps

  // how many workouts today still count toward quests
  const countsToday = useMemo(() => countedWorkouts(workouts).filter((w) => getDateKey(w.date) === todayKey).length, [workouts, todayKey]);

  return {
    started,
    balance,
    owned,
    ledger: ledger || {},
    weekKey,
    weekly,
    squad,
    inRealSquad,
    milestones,
    gift,
    backPay,
    welcome: gift + backPay,
    backPayDays: Number(plates?.backPayDays) || 0,
    since: started ? sinceDay : null,
    goal,
    readyCount,
    readyList,
    countsToday,
    claim,
    claimAll,
    buy,
    unpay,
    plan,
    collectBackPay,
    write,
  };
}
