// ============================================================================
// YOUR SQUAD: who's in it, who runs it, the league, and what you publish to it
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, setDoc, addDoc, deleteDoc, onSnapshot, collection, query, where } from 'firebase/firestore';
import { db, appId } from '../lib/firebase.js';
import { readLocalJSON, writeLocalJSON } from '../lib/storage.js';
import { AVATAR_COLORS } from '../constants.js';
import { isActiveMember, isRemoved, removeMembership, handOnHouse, squadCheck, joinTrouble, squadOwnerOf, kickMember, readmitMember, claimOwner, transferOwner, dropOwnerClaim } from '../lib/squad.js';
import { generateSquadCode, streakNow } from '../lib/utils.js';
import { buildLeague, leaguePerson, weeksToSave, keepWeeks, seasonOf, prevSeason, seasonName, seasonTable, placeWeek } from '../lib/league.js';
import { PAYS_FROM, PRESEASON, championsOf, medalsOf, payOf, placingsOut, placingsToSave, seasonPlaces, trophiesOf } from '../lib/hardware.js';
import { activePause } from '../lib/trainPlan.js';
import { monthKeyOf } from '../lib/recap.js';
import { isLive } from '../components/LiveTraining.jsx';
import { avatarOf, faceOfDoc, toLbs, AVATAR_V } from '../club/clubData.js';
import { myHouse } from '../club/house.js';
import { docsFrom, perItem, sameList, useSame } from '../lib/same.js';

const CHEERS_SEEN_KEY = 'forge_cheers_seen';
const squadCol = (name) => collection(db, 'artifacts', appId, 'public', 'data', name);
const read = (d) => ({ id: d.id, ...d.data() });
const first = (m) => String(m?.name || 'They').split(' ')[0];
// (a name as the little letters in the Club can write it)
const clubName = (n) => String(n || '').split(' ')[0].normalize('NFD').replace(/[^A-Za-z0-9.-]/g, '').toUpperCase().slice(0, 8);

export function useSquad({ user, profile, updateProfile, showToast, settled, counted, plan, todayKey }) {
  const myUid = user?.uid || 'me';
  const code = profile.squadCode;
  const [membersRaw, setMembers] = useState([]);
  // everyone's docs as they are (removed and stale people too): for the owner and removals
  const [docs, setDocs] = useState({ code: '', list: [], fromServer: false });
  const docsRef = useRef(docs);
  docsRef.current = docs;
  const removedRef = useRef(new Set());
  const [feedDown, setFeedDown] = useState(false);
  const [retry, setRetry] = useState({ n: 0, wait: 2000 });
  const onFeedRef = useRef(() => {});
  const onCheersRef = useRef(() => {});
  const onAloneRef = useRef(() => {}); // (you left a squad with nobody else in it)

  // ---- live members and feed
  useEffect(() => {
    if (!user || !db || !code) {
      if (!db && docsRef.current.local && docsRef.current.code === code) return undefined; // the preview's own squad
      setMembers([]);
      setDocs({ code: '', list: [], fromServer: false });
      removedRef.current = new Set();
      return undefined;
    }
    // Firestore ends a listener for good when it's refused once (a hiccup while signing in is enough), and the
    // squad would stay frozen until the app is reopened. So: listen again, a little later each time.
    let timer = 0;
    const again = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setRetry((q) => ({ n: q.n + 1, wait: Math.min(60000, q.wait * 2) })), retry.wait);
    };
    let was = []; // everybody as of the last time, and the feed
    let fed = [];
    const offMembers = onSnapshot(
      query(squadCol('squad_members'), where('squadCode', '==', code)),
      (snap) => {
        const all = docsFrom(snap, was, read);
        was = all;
        removedRef.current = new Set(all.filter(isRemoved).map((m) => m.uid));
        const fromServer = !snap.metadata.fromCache;
        setDocs((d) => (d.code === code && d.fromServer === fromServer && sameList(d.list, all) ? d : { code, list: all, fromServer }));
        // people who left, were removed, or have been gone 45+ days don't count
        const active = all.filter((m) => !isRemoved(m) && isActiveMember(m, user.uid));
        setMembers((q) => (sameList(q, active) ? q : active));
      },
      (err) => {
        console.error('Squad members error:', err);
        again();
      }
    );
    const offFeed = onSnapshot(
      query(squadCol('squad_feed'), where('squadCode', '==', code)),
      (snap) => {
        setFeedDown(false);
        fed = docsFrom(snap, fed, read);
        const all = fed.filter((f) => !removedRef.current.has(f.uid));
        onFeedRef.current(all);
        // cheers for me: a pop-up, never a feed item, and gone once delivered
        const seen = new Set(readLocalJSON(CHEERS_SEEN_KEY, []) || []);
        const mine = all.filter((f) => f.type === 'cheer' && f.toUid === user.uid);
        const age = (f) => Date.now() - new Date(f.createdAt || 0).getTime();
        const fresh = mine.filter((f) => !seen.has(f.id) && age(f) < 2 * 3600 * 1000).sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
        if (fresh.length) {
          writeLocalJSON(CHEERS_SEEN_KEY, [...seen, ...fresh.map((f) => f.id)].slice(-80));
          onCheersRef.current(fresh.map((f) => ({ id: f.id, emoji: f.emoji || '🔥', fromName: f.userName || 'Your squad', text: f.text || 'is cheering you on' })));
        }
        mine
          .filter((f) => seen.has(f.id) || fresh.includes(f) || age(f) > 6 * 3600 * 1000)
          .forEach((f) => deleteDoc(doc(squadCol('squad_feed'), f.id)).catch(() => {}));
      },
      (err) => {
        console.error('Squad feed error:', err);
        setFeedDown(true);
        again();
      }
    );
    return () => {
      clearTimeout(timer);
      offMembers();
      offFeed();
    };
  }, [user, code, retry.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- a squad that only lives on this phone (no cloud: the preview)
  const setLocalSquad = useCallback((c, list) => {
    removedRef.current = new Set(list.filter(isRemoved).map((m) => m.uid));
    setDocs({ code: c, list, fromServer: true, local: true });
  }, []);
  const localEdit = useCallback((fn) => setLocalSquad(docsRef.current.code || code, fn(docsRef.current.list)), [setLocalSquad, code]);
  useEffect(() => {
    if (!db && docs.local) setMembers(docs.list.filter((m) => !isRemoved(m)));
  }, [docs]);

  // ---- joining, starting, leaving
  const join = useCallback(
    async (c) => {
      const chk = await squadCheck(c, user?.uid, myHouse(profile.plates, { uid: user?.uid }));
      if (!chk.ok) {
        showToast(joinTrouble(chk, c));
        return false;
      }
      updateProfile({ squadCode: c });
      if (chk.empty && user) claimOwner(c, user.uid).catch(() => {}); // nobody in it yet: you started it
      showToast(chk.empty ? `Started Squad ${c}` : `Joined Squad ${c}`);
      return true;
    },
    [user, updateProfile, showToast, profile.plates]
  );
  const create = useCallback(() => {
    const c = generateSquadCode();
    if (!db) setLocalSquad(c, [{ uid: myUid, squadCode: c, name: profile.displayName || 'You', avatarColor: profile.avatarColor, ownerSince: Date.now() }]);
    updateProfile({ squadCode: c });
    if (user) claimOwner(c, user.uid).catch(() => {});
    showToast(`Squad ${c} is yours. Send your friends the code`);
  }, [user, myUid, updateProfile, showToast, profile.displayName, profile.avatarColor, setLocalSquad]);
  const leave = useCallback(() => {
    if (docsRef.current.code === code) {
      handOnHouse(code, user?.uid, docsRef.current.list);
      if (!docsRef.current.list.some((m) => m.uid !== myUid && !isRemoved(m))) onAloneRef.current(code);
    }
    removeMembership(code, user?.uid);
    updateProfile({ squadCode: '' });
    showToast('Left the squad');
  }, [code, user, myUid, updateProfile, showToast]);

  // ---- the owner
  const here = docs.code === code;
  const ownerUid = useMemo(() => (here ? squadOwnerOf(docs.list.filter((m) => isActiveMember(m, myUid))) : null), [docs, here, myUid]);
  const removed = useMemo(() => (here ? docs.list.filter(isRemoved) : []), [docs, here]);
  const iOwn = ownerUid === myUid;
  const act = useCallback(
    (cloud, local, done, failed) => {
      if (!db) {
        localEdit(local);
        showToast(done);
        return;
      }
      cloud()
        .then(() => showToast(done))
        .catch(() => showToast(`${failed} Check your connection`));
    },
    [localEdit, showToast]
  );
  const remove = useCallback(
    (m) => {
      if (!iOwn || !m?.uid || m.uid === myUid) return;
      act(
        () => kickMember(code, m.uid, myUid),
        (list) => list.map((x) => (x.uid === m.uid ? { ...x, removed: true, removedAt: Date.now(), removedBy: myUid, ownerSince: undefined } : x)),
        `Removed ${first(m)} from the squad`,
        'Could not remove them.'
      );
    },
    [iOwn, myUid, code, act]
  );
  const readmit = useCallback(
    (m) => iOwn && m?.uid && act(() => readmitMember(code, m.uid), (list) => list.filter((x) => x.uid !== m.uid), `${first(m)} can rejoin with the code`, 'Could not do that.'),
    [iOwn, code, act]
  );
  const claim = useCallback(() => {
    if (!code || ownerUid) return;
    act(
      () => claimOwner(code, myUid),
      (list) => (list.some((x) => x.uid === myUid) ? list : [...list, { uid: myUid, squadCode: code, name: profile.displayName }]).map((x) => (x.uid === myUid ? { ...x, ownerSince: Date.now() } : x)),
      `Squad ${code} is yours to run`,
      'Could not claim it.'
    );
  }, [myUid, code, ownerUid, profile.displayName, act]);
  const handOver = useCallback(
    (m) =>
      iOwn &&
      m?.uid &&
      act(
        () => transferOwner(code, myUid, m.uid),
        (list) => list.map((x) => (x.uid === m.uid ? { ...x, ownerSince: Date.now() } : x.uid === myUid ? { ...x, ownerSince: undefined } : x)),
        `${first(m)} runs the squad now`,
        'Could not hand it over.'
      ),
    [iOwn, myUid, code, act]
  );
  // someone else's claim won: drop my own stale one so the docs stay tidy
  useEffect(() => {
    if (!user || !docs.fromServer || !here || !ownerUid || ownerUid === user.uid) return;
    const mine = docs.list.find((m) => m.uid === user.uid);
    if (mine && Number(mine.ownerSince) > 0) dropOwnerClaim(code, user.uid);
  }, [docs, ownerUid, user, code, here]);

  // ---- people
  // everyone's streak as of today (theirs only syncs when they open the app)
  // (somebody whose entry hasn't changed is the same person as before: only whoever did something is worked out again)
  const [asOf] = useState(() => perItem((m, _day) => (m.streak ? { ...m, streak: streakNow(m.streak, m.lastWorkoutAt, m.weeklyTarget || 5, new Date(), Array.isArray(m.pauses) ? m.pauses : []) } : m)));
  const [inLeague] = useState(() => perItem((m, week, _day) => leaguePerson(m, week)));
  const members = useMemo(() => membersRaw.map((m) => asOf(m, todayKey)), [membersRaw, asOf, todayKey]);
  const others = useSame(useMemo(() => members.filter((m) => m.uid !== myUid), [members, myUid]));
  const livePeople = useMemo(() => others.filter((m) => isLive(m.live)).map((m) => ({ uid: m.uid, name: m.name || 'Athlete', avatarColor: m.avatarColor, live: m.live })), [others]);

  // ---- the league
  const league = useMemo(() => buildLeague(counted, plan, profile.leagueWeeks || {}), [counted, plan, profile.leagueWeeks, todayKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // finished weeks are written down for good
  useEffect(() => {
    if (!settled) return;
    const add = weeksToSave(league, profile.leagueWeeks || {});
    if (Object.keys(add).length) updateProfile({ leagueWeeks: keepWeeks({ ...(profile.leagueWeeks || {}), ...add }) });
  }, [settled, league, profile.leagueWeeks, updateProfile]);
  const weekKey = league.current.weekKey;
  const pausedNow = activePause(profile.pauses);
  const placings = profile.placings || null;
  const won = useMemo(() => trophiesOf(placings).map((t) => t.key), [placings]);
  const meInIt = useMemo(
    () => ({
      uid: myUid, name: profile.displayName || 'You', avatarColor: profile.avatarColor, isMe: true,
      placings, trophies: won, pausedUntil: pausedNow?.to || null,
      history: league.history, satOut: league.satOut, current: league.current,
    }),
    [myUid, profile.displayName, profile.avatarColor, placings, won, pausedNow?.to, league]
  );
  const people = useMemo(() => [meInIt, ...others.map((m) => inLeague(m, weekKey, todayKey))], [meInIt, others, inLeague, weekKey, todayKey]);
  // where everyone finished is written down once it's over (hardware.js), as soon as the whole squad's in
  const allIn = settled && profile.onboarded && (!code || (docs.code === code && (docs.fromServer || Boolean(docs.local))));
  useEffect(() => {
    if (!allIn) return undefined;
    const t = setTimeout(() => {
      const add = placingsToSave(profile.placings || null, { uid: myUid, code: code || '', people, thisWeekKey: weekKey });
      if (add) updateProfile({ placings: add });
    }, 900);
    return () => clearTimeout(t);
  }, [allIn, code, myUid, people, weekKey, profile.placings, updateProfile]);
  // whose trophy's up in the Club: { key: '01'..'12' or 'pre', names }
  const champ = useMemo(() => {
    const c = code ? championsOf(people, weekKey) : null;
    return c ? { key: c.season === PRESEASON ? 'pre' : c.season.slice(5), names: c.uids.map((id) => clubName(people.find((p) => p.uid === id)?.name)).filter(Boolean) } : null;
  }, [code, people, weekKey]);
  // what ended since you were last here: the week, then the season. Shown one at a time (components/Results.jsx)
  const [results, setResults] = useState([]);
  const clearResult = useCallback(() => setResults((q) => q.slice(1)), []);
  const lastWeek = league.prevWeekKey;
  const lastSeason = prevSeason(seasonOf(weekKey));
  const saw = profile.resultsSeen || {};
  const weekDue = lastWeek >= PAYS_FROM && saw.w !== lastWeek && Boolean(placings?.w?.[lastWeek]);
  const seasonDue = lastSeason >= PRESEASON && saw.s !== lastSeason && Boolean(placings?.s?.[lastSeason]);
  useEffect(() => {
    if (!allIn || !code || people.length < 2 || (!weekDue && !seasonDue)) return undefined;
    const t = setTimeout(() => {
      const list = [];
      if (weekDue) list.push({ kind: 'week', key: lastWeek, rows: placeWeek(people, lastWeek), mine: placings.w[lastWeek], pay: placings.w[lastWeek][0] === 1 ? payOf(lastWeek) : 0 });
      if (seasonDue) {
        const at = seasonPlaces(people, lastSeason, weekKey);
        const rows = seasonTable(people, lastSeason, weekKey).rows.filter((r) => at[r.uid]).map((r) => ({ ...r, place: at[r.uid][0] })).sort((a, b) => a.place - b.place);
        const first = placings.s[lastSeason][0] === 1;
        if (rows.length) list.push({ kind: 'season', key: lastSeason, name: seasonName(lastSeason), rows, mine: placings.s[lastSeason], pay: first ? payOf(lastSeason) : 0, medals: lastSeason === PRESEASON ? medalsOf(placings).length : 0, also: weekDue && placings.w[lastWeek][0] === 1 ? lastWeek : null }); // (also: a medal that came with it)
      }
      updateProfile({ resultsSeen: { ...saw, ...(weekDue ? { w: lastWeek } : {}), ...(seasonDue ? { s: lastSeason } : {}) } });
      setResults(list);
    }, 1600);
    return () => clearTimeout(t);
  }, [allIn, code, people, weekDue, seasonDue, lastWeek, lastSeason]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    code, myUid, members, others, livePeople, docs, feedDown, onFeedRef, onCheersRef, onAloneRef,
    ownerUid, removed, iOwn, people, league, weekKey, prevWeekKey: league.prevWeekKey, results, clearResult, placings, champ,
    join, create, leave, remove, readmit, claim, handOver, setLocalSquad, localEdit,
  };
}

// ============================================================================
// WHAT THE SQUAD SEES OF YOU: your numbers, your look, and when you're training
// ============================================================================
export function usePublishMe({ user, profile, stats, workouts, counted, league, clubGains, bestLift, activeWorkout, liveSets }) {
  const code = profile.squadCode;
  const last = counted[0] || null;
  useEffect(() => {
    if (!user || !db || !code) return;
    const pr = stats.recentPRs[0];
    const me = {
      squadCode: code,
      uid: user.uid,
      name: profile.displayName || 'Athlete',
      avatarColor: profile.avatarColor || AVATAR_COLORS[0],
      weeklyTarget: stats.goal,
      pauses: (profile.pauses || []).slice(-4),
      trophies: trophiesOf(profile.placings).map((t) => t.key),
      ...(profile.placings ? { placings: placingsOut(profile.placings) } : {}),
      workoutsCountWeek: league.current.workouts,
      workoutsCountMonth: stats.uniqueMonthDays,
      monthKey: monthKeyOf(new Date()),
      workoutsCountAll: workouts.length,
      streak: stats.streak,
      prsWeek: stats.prsWeek,
      duelWeek: league.current.weekKey,
      duel: league.current,
      duelHistory: league.history,
      satOut: league.satOut,
      lastWorkoutAt: last?.date || null,
      lastWorkoutName: last?.name || '',
      lastPR: pr ? { name: pr.name, weight: pr.bestWeight || 0, at: pr.date } : null,
      // The Club: your look and face, your gains today (the squad carries them forward on days you don't open
      // the app) and your best lift (in lbs). club.av marks a look made since the Club launched.
      ...(avatarOf(profile) ? { avatar: avatarOf(profile) } : {}),
      ...(faceOfDoc(profile) ? { face: faceOfDoc(profile) } : {}),
      club: {
        ...clubGains.snap,
        ...(avatarOf(profile) ? { av: AVATAR_V } : {}),
        unit: profile.unit,
        best: bestLift ? { v: Math.round(toLbs(bestLift.v, profile.unit)), lift: bestLift.lift } : null,
      },
      lastActive: new Date().toISOString(),
      seenAt: Date.now(),
      here: document.visibilityState === 'visible',
    };
    // Each field is replaced as a whole: a removed hat, an old week's score or idea doesn't linger
    setDoc(doc(squadCol('squad_members'), `${code}_${user.uid}`), me, { mergeFields: Object.keys(me) }).catch(() => {});
  }, [
    user, code, profile.avatar, profile.avatarV, profile.face, profile.unit, profile.displayName, profile.avatarColor, profile.pauses, profile.placings,
    clubGains.snap.g, clubGains.snap.day, clubGains.snap.trained, clubGains.snap.used, bestLift?.v, bestLift?.lift, league, stats, workouts, last,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  // when you were last in the app (your squad sees it when they tap you in the clubhouse): on opening it, coming back to
  // it, every five minutes while it's open, and on the way out. (`lastActive` isn't that: the server touches it too.)
  useEffect(() => {
    if (!user || !db || !code) return undefined;
    const ref = doc(squadCol('squad_members'), `${code}_${user.uid}`);
    let last = { at: Date.now(), here: true }; // (opening it is in the write above)
    const say = (here) => {
      if (here === last.here && Date.now() - last.at < 60 * 1000) return;
      last = { at: Date.now(), here };
      setDoc(ref, { seenAt: Date.now(), here }, { merge: true }).catch(() => {});
    };
    const onVis = () => say(document.visibilityState === 'visible');
    const iv = setInterval(() => document.visibilityState === 'visible' && say(true), 5 * 60 * 1000);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [user, code]);

  // training right now (a few seconds behind, so ticking sets doesn't write every time)
  const sent = useRef(false);
  const at = activeWorkout?.startedAt || 0;
  const name = activeWorkout?.name || '';
  useEffect(() => {
    if (!user || !db || !code) return undefined;
    const ref = doc(squadCol('squad_members'), `${code}_${user.uid}`);
    if (!at) {
      if (!sent.current) return undefined;
      sent.current = false;
      setDoc(ref, { live: { active: false, updatedAt: Date.now() } }, { merge: true }).catch(() => {});
      return undefined;
    }
    const t = setTimeout(() => {
      sent.current = true;
      setDoc(ref, { live: { active: true, name, setsDone: liveSets.done, setsTotal: liveSets.total, startedAt: at, updatedAt: Date.now() } }, { merge: true }).catch(() => {});
    }, 3000);
    return () => clearTimeout(t);
  }, [user, code, at, name, liveSets.done, liveSets.total]);
}

export const sendCheerTo = ({ user, profile, person, cheer }) => {
  if (!user || !db || !profile.squadCode) return;
  addDoc(squadCol('squad_feed'), {
    squadCode: profile.squadCode,
    type: 'cheer',
    toUid: person.uid,
    emoji: cheer.emoji,
    text: cheer.text,
    uid: user.uid,
    userName: profile.displayName || 'Athlete',
    createdAt: new Date().toISOString(),
  }).catch((err) => console.error('Cheer error:', err));
};
