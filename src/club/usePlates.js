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
import { backKey, chipLeft, chipperId, chippers, myChips, houseBlock, houseTwice, owedBack, theThing } from './house.js';
import { TOUR } from './tour.js';
import { coinsHome } from './coinFx.js';
import { avatarOf } from './clubData.js';
import { goalAt } from '../lib/trainPlan.js';
import { winsToPay } from '../lib/hardware.js';

// what the message at the bottom says you've got goes to your balance
const fromToast = (n) => setTimeout(() => !document.querySelector('.sp, .rs-page') && coinsHome(document.querySelector('.forge-toast-pill'), n), 700); // (not across something you're reading)

const mergePlates = (cur = {}, patch = {}) => ({
  ...cur,
  ...patch,
  ledger: { ...(cur.ledger || {}), ...(patch.ledger || {}) },
  done: { ...(cur.done || {}), ...(patch.done || {}) },
  marks: { ...(cur.marks || {}), ...(patch.marks || {}) },
  ...(cur.house || patch.house ? { house: { ...(cur.house || {}), ...(patch.house || {}) } } : {}),
  ...(cur.puts || patch.puts ? { puts: { ...(cur.puts || {}), ...(patch.puts || {}) } } : {}),
  ...(cur.tut || patch.tut ? { tut: { ...(cur.tut || {}), ...(patch.tut || {}) } } : {}),
});

// workouts: the ones that count (countsFull). streakWorkouts: the ones the streak counts. plan: goals and pauses.
export function usePlates({
  user, db, appId, profile, setProfile, localProfileKey, ready, workouts, streakWorkouts, plan, todayKey, squadOthers, feedItems, activeWorkout, showToast, quiet = false, house: squadHouse = null, onHouse = null,
}) {
  const plates = profile.plates || null;
  const house = squadHouse?.have || null; // what the squad has, and what's been put toward the rest
  const chips = squadHouse?.chips || null;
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
    const pay = winsToPay(profile.placings, ledger);
    if (Object.keys(pay).length) write({ ledger: pay });
  }, [started, ready, profile.placings, ledger, write]);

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
    () => lifetimeStats({ workouts, streakWorkouts, goal: plan, hasAvatar, inSquad, gainsSince: started ? sinceDay : null, ledger, now: new Date(`${todayKey}T12:00:00`) }),
    [workouts, streakWorkouts, plan, hasAvatar, inSquad, started, sinceDay, ledger, todayKey]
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
  // put something toward a thing for the whole squad (house.js). `stamp`: names this one, so doing it twice is the same as
  // once. Gives back { n: how much went in, done: that paid it off }, or null
  const code = profile.squadCode || '';
  const me = chipperId(plates, myUid);
  const chip = useCallback(
    (id, amount, stamp = Date.now().toString(36)) => {
      const key = `${id}:${stamp}`;
      if (!started || houseBlock(id, house, balance) || ledger[`c:${key}`] !== undefined) return null;
      const left = chipLeft(chips, id);
      const n = Math.min(Math.floor(Number(amount) || 0), left, balance);
      if (n < 1) return null;
      const now = Date.now();
      const others = chippers(chips, id).filter((c) => c.uid !== me);
      const had = Number(chips?.[id]?.[me]?.n) || 0;
      const base = had > (Number(myChips(plates, { uid: myUid, code })[id]?.[me]?.n) || 0) ? had : 0;
      const paid = n >= left;
      write({
        ledger: { [`c:${key}`]: -n },
        puts: { [key]: { sq: code, at: now, ...(base ? { base } : {}) } },
        ...(plates.pid ? {} : { pid: me }),
        // (all of it out of your own pocket: it's yours to keep, too)
        ...(paid && !others.length ? { house: { [id]: { at: now, sq: code, own: 1 } } } : {}),
      });
      if (paid) onHouse?.(id, others.map((c) => c.name).filter(Boolean));
      return { n, done: paid };
    },
    [started, house, chips, plates, ledger, balance, write, code, me, myUid, onHouse]
  );
  // what you put in while you were on your own comes along to the squad you've joined...
  useEffect(() => {
    if (!started || !ready || !code) return;
    const mine = Object.keys(ledger).filter((k) => k.startsWith('c:') && !plates.puts?.[k.slice(2)]?.sq && !plates.house?.[k.split(':')[1]]?.own);
    if (mine.length) write({ puts: Object.fromEntries(mine.map((k) => [k.slice(2), { sq: code, at: Date.now() }])) });
  }, [started, ready, code, ledger]); // eslint-disable-line react-hooks/exhaustive-deps
  // ...and comes with you again if you leave a squad with nobody else in it
  const takeAlong = useCallback(
    (from) => {
      const mine = Object.keys(plates?.puts || {}).filter((k) => plates.puts[k]?.sq === from && !plates.house?.[k.split(':')[0]]?.own);
      if (mine.length) write({ puts: Object.fromEntries(mine.map((k) => [k, { sq: '', at: plates.puts[k].at, base: 0 }])) });
    },
    [plates, write]
  );
  // more went in than it cost (two of you put in the last of it at once), or somebody already owned one: the rest comes back
  useEffect(() => {
    if (!started || !ready || !house) return;
    const pay = {};
    const own = {};
    let sum = 0;
    let what = '';
    for (const [id, n] of Object.entries(owedBack({ chips, have: house, me, code }))) {
      const key = backKey(id, code);
      const more = n - (Number(ledger[key]) || 0);
      if (more <= 0) continue;
      pay[key] = n;
      if (plates.house?.[id]?.own) own[id] = { own: 0 };
      sum += more;
      what = id;
    }
    if (!sum) return;
    write({ ledger: pay, ...(Object.keys(own).length ? { house: own } : {}) });
    showToast?.(`${theThing(what).replace(/^t/, 'T')} didn’t need all of it. You have ${sum} Plates back`);
    fromToast(sum);
  }, [started, ready, house, chips, ledger, code]); // eslint-disable-line react-hooks/exhaustive-deps
  // (from when one person paid for everything) somebody had already got it: theirs counts, and yours is paid back
  useEffect(() => {
    if (!started || !ready || !house) return;
    const twice = houseTwice(plates, house, { uid: myUid, code });
    if (!twice.length) return;
    const id = twice[0];
    const was = -Number(ledger[`h:${id}`]) || 0;
    write({ ledger: Object.fromEntries(twice.map((q) => [`h:${q}`, 0])) });
    showToast?.(`${house[id].name || 'Somebody'} got ${theThing(id)} first. You have your ${was} Plates back`);
    if (was > 0) fromToast(was);
  }, [started, ready, house, ledger, code]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the tour of all that (tour.js): what it's up to, and the 400 it hands out, once
  const setTour = useCallback((patch) => write({ tut: patch }), [write]);
  const tourGift = useCallback(() => {
    if (!started || ledger.tut !== undefined) return 0;
    write({ ledger: { tut: TOUR.gift } });
    return TOUR.gift;
  }, [started, ledger, write]);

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
    chip,
    takeAlong,
    tour: plates?.tut || null,
    setTour,
    tourGift,
    unpay,
    plan,
    collectBackPay,
    write,
  };
}
