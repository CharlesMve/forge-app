// ============================================================================
// YOUR SQUAD: who's in it, who runs it, the league, and what you publish to it
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, setDoc, addDoc, deleteDoc, getDocs, onSnapshot, collection, query, where } from 'firebase/firestore';
import { db, appId } from '../lib/firebase.js';
import { readLocalJSON, writeLocalJSON } from '../lib/storage.js';
import { AVATAR_COLORS } from '../constants.js';
import { entryFor, isActiveMember, isRemoved, joinTrouble, squadDo, squadOwnerOf } from '../lib/squad.js';
import { MAX_SQUADS, enterSquad, everyPlacing, exitSquad, nameSquad, openSquad, placingsAll, roomForSquad, squadCodes, squadNameIn, squadTitle, tidySquadName, workoutsSince } from '../lib/squads.js';
import { generateSquadCode, streakNow } from '../lib/utils.js';
import { buildLeague, leaguePerson, weekKeyOf, weeksToSave, keepWeeks, seasonOf, prevSeason, seasonName, seasonTable, placeWeek } from '../lib/league.js';
import { PAYS_FROM, PRESEASON, championsOf, medalsOf, payOf, placingsOut, placingsToSave, seasonPlaces, trophiesOf } from '../lib/hardware.js';
import { activePause } from '../lib/trainPlan.js';
import { monthKeyOf } from '../lib/recap.js';
import { isLive } from '../components/LiveTraining.jsx';
import { avatarOf, faceOfDoc, toLbs, AVATAR_V } from '../club/clubData.js';
import { docsFrom, perItem, sameList, useSame } from '../lib/same.js';

const CHEERS_SEEN_KEY = 'forge_cheers_seen';
const squadCol = (name) => collection(db, 'artifacts', appId, 'public', 'data', name);
const read = (d) => ({ id: d.id, ...d.data() });
const first = (m) => String(m?.name || 'They').split(' ')[0];
// (a name as the little letters in the Club can write it)
const clubName = (n) => String(n || '').split(' ')[0].normalize('NFD').replace(/[^A-Za-z0-9.-]/g, '').toUpperCase().slice(0, 8);

const said = (code, name) => (name ? name : `Squad ${code}`);
const straight = (fn) => fn();
const refused = (err) => String(err?.code || '').includes('permission-denied');
const leavingNow = new Set(); // (squads you're on your way out of: nothing gets written to them any more)

export function useSquad({ user, profile, updateProfile, showToast, settled, counted, plan, todayKey, pics }) {
  const myUid = user?.uid || 'me';
  const whole = useRef(profile);
  whole.current = profile;
  const put = useCallback(
    (patch) => {
      if (!patch) return false;
      whole.current = { ...whole.current, ...patch };
      updateProfile(patch, { whole: true });
      return true;
    },
    [updateProfile]
  );
  const weekNow = () => weekKeyOf(new Date());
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

  // ---- the database says you're not in a squad your phone thinks you're in. Either your spot got lost (the server puts
  // it back), or you've been taken out of it
  const [back, setBack] = useState(0); // (publish yourself again)
  const askedBack = useRef({});
  const notIn = useCallback(
    (c, chk) => {
      const q = (whole.current.squads || []).find((x) => x.code === c);
      if (!q || !put(exitSquad(whole.current, c, weekKeyOf(new Date())))) return;
      showToast(chk.why === 'removed' ? `You were removed from ${said(c, q.name)}` : joinTrouble(chk, c));
    },
    [put, showToast]
  );
  const onRefused = useCallback(
    async (c) => {
      if (!user || !squadCodes(whole.current).includes(c) || leavingNow.has(c) || Date.now() - (askedBack.current[c] || 0) < 30000) return;
      askedBack.current[c] = Date.now();
      try {
        const r = await squadDo(user, { do: 'back', code: c, me: entryFor(whole.current) });
        if (!r.ok) {
          notIn(c, r);
          return;
        }
        setBack((n) => n + 1);
        setRetry((q) => ({ n: q.n + 1, wait: 4000 }));
      } catch {
        // no signal: it's asked again the next time something's refused
      }
    },
    [user, notIn]
  );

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
    if (docsRef.current.code !== code) setMembers([]); // (nobody from the last squad hangs around in this one)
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
        if (refused(err)) onRefused(code);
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

  // ---- what's been sent to you, from anybody in any of your squads: cheers (a pop-up, never a feed item, and gone once
  // delivered), and plans and days (they wait in Plans until you say)
  const [sent, setSent] = useState([]);
  const onNudgeRef = useRef(() => {}); // (trash talk from a squad that isn't open)
  useEffect(() => {
    if (!user || !db || !code) {
      if (db) setSent([]);
      return undefined;
    }
    let was = [];
    let timer = 0;
    const off = onSnapshot(
      query(squadCol('squad_feed'), where('toUid', '==', user.uid)),
      (snap) => {
        const all = docsFrom(snap, was, read);
        was = all;
        const seen = new Set(readLocalJSON(CHEERS_SEEN_KEY, []) || []);
        const mine = all.filter((f) => f.type === 'cheer');
        const age = (f) => Date.now() - new Date(f.createdAt || 0).getTime();
        const fresh = mine.filter((f) => !seen.has(f.id) && age(f) < 2 * 3600 * 1000).sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
        if (fresh.length) {
          writeLocalJSON(CHEERS_SEEN_KEY, [...seen, ...fresh.map((f) => f.id)].slice(-80));
          onCheersRef.current(fresh.map((f) => ({ id: f.id, emoji: f.emoji || '🔥', fromName: f.userName || 'Your squad', text: f.text || 'is cheering you on' })));
        }
        mine
          .filter((f) => seen.has(f.id) || fresh.includes(f) || age(f) > 6 * 3600 * 1000)
          .forEach((f) => deleteDoc(doc(squadCol('squad_feed'), f.id)).catch(() => {}));
        onNudgeRef.current(all.filter((f) => (f.type === 'talk' || f.type === 'nudge') && f.squadCode !== whole.current.squadCode));
        const shares = all.filter((f) => f.type === 'share').sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        setSent((q) => (sameList(q, shares) ? q : shares));
      },
      (err) => {
        console.error('Sent to you error:', err);
        timer = setTimeout(() => setRetry((q) => ({ ...q, n: q.n + 1 })), 20000);
      }
    );
    return () => {
      clearTimeout(timer);
      off();
    };
  }, [user, Boolean(code), retry.n]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- a squad that only lives on this phone (no cloud: the preview)
  const setLocalSquad = useCallback((c, list) => {
    removedRef.current = new Set(list.filter(isRemoved).map((m) => m.uid));
    setDocs({ code: c, list, fromServer: true, local: true });
  }, []);
  const localEdit = useCallback((fn) => setLocalSquad(docsRef.current.code || code, fn(docsRef.current.list)), [setLocalSquad, code]);
  useEffect(() => {
    if (!db && docs.local) setMembers(docs.list.filter((m) => !isRemoved(m)));
  }, [docs]);

  // ---- joining, starting, leaving, and going from one to another
  // (`via`: how the page goes from one squad to another, once the server's said yes)
  const noSignal = (what) => {
    showToast(`Could not ${what}. Check your connection`);
    return false;
  };
  const join = useCallback(
    async (c, via = straight) => {
      if (squadCodes(whole.current).includes(c)) {
        showToast('You’re already in that one');
        via(() => put(openSquad(whole.current, c, weekNow())));
        return true;
      }
      if (!roomForSquad(whole.current)) {
        showToast(`${MAX_SQUADS} squads is the most. Leave one first`);
        return false;
      }
      let chk = { ok: true };
      try {
        if (db) chk = await squadDo(user, { do: 'join', code: c, me: entryFor(whole.current) });
      } catch {
        return noSignal('join');
      }
      if (!chk.ok) {
        showToast(joinTrouble(chk, c));
        return false;
      }
      via(() => put(enterSquad(whole.current, { code: c, name: chk.name || '' }, weekNow())));
      showToast(`Joined ${said(c, chk.name)}`);
      return true;
    },
    [user, put, showToast] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const create = useCallback(
    async (name = '', via = straight) => {
      if (!roomForSquad(whole.current)) {
        showToast(`${MAX_SQUADS} squads is the most. Leave one first`);
        return false;
      }
      let c = generateSquadCode();
      const title = tidySquadName(name);
      try {
        if (db) c = (await squadDo(user, { do: 'start', code: c, name: title, me: entryFor(whole.current) })).code;
      } catch {
        return noSignal('start it');
      }
      if (!db) setLocalSquad(c, [{ uid: myUid, squadCode: c, name: profile.displayName || 'You', avatarColor: profile.avatarColor, ownerSince: Date.now(), ...(title ? { squadName: title, squadNameAt: Date.now() } : {}) }]);
      via(() => put(enterSquad(whole.current, { code: c, name: title }, weekNow())));
      showToast(`${said(c, title)} is yours. Send your friends the code`);
      return true;
    },
    [user, myUid, put, showToast, profile.displayName, profile.avatarColor, setLocalSquad] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const open = useCallback((c) => put(openSquad(whole.current, c, weekNow())), [put]);
  const leave = useCallback(
    async (via = straight) => {
      const title = squadTitle((whole.current.squads || []).find((q) => q.code === code));
      leavingNow.add(code);
      try {
        if (db) await squadDo(user, { do: 'leave', code });
      } catch {
        leavingNow.delete(code);
        return noSignal('leave');
      }
      via(() => put(exitSquad(whole.current, code, weekNow())));
      setTimeout(() => leavingNow.delete(code), 5000);
      showToast(`Left ${title === code ? 'the squad' : title}`);
      return true;
    },
    [code, user, put, showToast] // eslint-disable-line react-hooks/exhaustive-deps
  );
  // your other squads, for the list you switch from: what they're called now, and how many of you there are
  const [away, setAway] = useState({}); // { code: { n, at } }
  const lookIn = useCallback(() => {
    if (!db || !user) return;
    for (const q of whole.current.squads || []) {
      if (q.code === whole.current.squadCode || Date.now() - (away[q.code]?.at || 0) < 120000) continue;
      getDocs(query(squadCol('squad_members'), where('squadCode', '==', q.code)))
        .then((snap) => {
          const all = snap.docs.map((d) => d.data());
          const name = squadNameIn(all)?.name;
          const in_ = all.filter((x) => !isRemoved(x) && isActiveMember(x, user.uid));
          setAway((m) => ({ ...m, [q.code]: { n: in_.length, at: Date.now(), people: in_.filter((x) => x.uid !== user.uid).map((x) => ({ uid: x.uid, name: x.name || 'Athlete', avatarColor: x.avatarColor || AVATAR_COLORS[0] })) } }));
          if (name && name !== q.name) put(nameSquad(whole.current, q.code, name));
        })
        .catch(() => {});
    }
  }, [user, put, away]);

  // ---- the owner, and whoever they've picked to help
  const here = docs.code === code;
  const ownerUid = useMemo(() => (here ? squadOwnerOf(docs.list.filter((m) => isActiveMember(m, myUid))) : null), [docs, here, myUid]);
  const removed = useMemo(() => (here ? docs.list.filter(isRemoved) : []), [docs, here]);
  const iOwn = ownerUid === myUid;
  const coOwners = useMemo(() => new Set(here ? docs.list.filter((m) => m.coOwner && !isRemoved(m) && m.uid !== ownerUid).map((m) => m.uid) : []), [docs, here, ownerUid]);
  const iRun = iOwn || coOwners.has(myUid);
  const unowned = Boolean(code) && here && docs.fromServer && docs.list.length > 0 && !ownerUid; // (whoever claims it first)
  const act = useCallback(
    (cloud, local, done, failed) => {
      if (!db) {
        localEdit(local);
        showToast(done);
        return;
      }
      squadDo(user, { code, ...cloud })
        .then((r) => showToast(r.ok ? done : failed))
        .catch(() => showToast(`${failed} Check your connection`));
    },
    [localEdit, showToast, user, code]
  );
  // what it's called. (Up to who runs it; everybody keeps a copy for when they're offline or in another one)
  const kept = (profile.squads || []).find((q) => q.code === code)?.name || '';
  const named = useMemo(() => (here ? squadNameIn(docs.list) : null), [docs, here]);
  const name = named ? named.name : kept;
  useEffect(() => {
    if (code && here && docs.fromServer && named && named.name !== kept) put(nameSquad(whole.current, code, named.name));
  }, [code, here, docs.fromServer, named, kept, put]);
  const rename = useCallback(
    (v) => {
      const title = tidySquadName(v);
      if (!iRun || !code || title === name) return;
      const at = Date.now();
      put(nameSquad(whole.current, code, title));
      act(
        { do: 'rename', name: title },
        (list) => (list.some((x) => x.uid === myUid) ? list : [...list, { uid: myUid, squadCode: code, name: profile.displayName }]).map((x) => (x.uid === myUid ? { ...x, squadName: title, squadNameAt: at } : x)),
        title ? `It’s ${title} now` : 'Back to the code',
        'Could not rename it.'
      );
    },
    [iRun, code, name, myUid, put, act, profile.displayName]
  );
  const remove = useCallback(
    (m) => {
      // (a co-owner can't take out the owner, or another co-owner)
      if (!iRun || !m?.uid || m.uid === myUid || (!iOwn && (m.uid === ownerUid || coOwners.has(m.uid)))) return;
      act(
        { do: 'remove', who: m.uid },
        (list) => list.map((x) => (x.uid === m.uid ? { ...x, removed: true, removedAt: Date.now(), removedBy: myUid, ownerSince: undefined, coOwner: undefined } : x)),
        `Removed ${first(m)} from the squad`,
        'Could not remove them.'
      );
    },
    [iRun, iOwn, ownerUid, coOwners, myUid, code, act]
  );
  const readmit = useCallback(
    (m) => iRun && m?.uid && act({ do: 'readmit', who: m.uid }, (list) => list.filter((x) => x.uid !== m.uid), `${first(m)} can rejoin with the code`, 'Could not do that.'),
    [iRun, code, act]
  );
  const claim = useCallback(() => {
    if (!code || ownerUid) return;
    const yours = `${said(code, name)} is yours now`;
    if (!db) {
      localEdit((list) => (list.some((x) => x.uid === myUid) ? list : [...list, { uid: myUid, squadCode: code, name: profile.displayName }]).map((x) => (x.uid === myUid ? { ...x, ownerSince: Date.now(), coOwner: undefined } : x)));
      showToast(yours);
      return;
    }
    squadDo(user, { do: 'claim', code })
      .then((r) => showToast(r.ok ? yours : r.by ? `${r.by} claimed it first` : 'Could not claim it.'))
      .catch(() => showToast('Could not claim it. Check your connection'));
  }, [user, myUid, code, name, ownerUid, profile.displayName, localEdit, showToast]);
  const makeCoOwner = useCallback(
    (m, on) =>
      iOwn &&
      m?.uid &&
      m.uid !== myUid &&
      act(
        { do: 'cohelp', who: m.uid, on: Boolean(on) },
        (list) => list.map((x) => (x.uid === m.uid ? { ...x, coOwner: on || undefined } : x)),
        on ? `${first(m)} is a co-owner now` : `${first(m)} is a member again`,
        'Could not do that.'
      ),
    [iOwn, myUid, code, act]
  );
  // you've been taken out of it
  const outOfIt = here && docs.fromServer && !docs.local && docs.list.some((m) => m.uid === myUid && isRemoved(m));
  useEffect(() => {
    if (outOfIt) notIn(code, { why: 'removed' });
  }, [outOfIt, code, notIn]);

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
  // (with no squad at all, everything you've ever won in one)
  const placings = useMemo(() => (code ? profile.placings || null : everyPlacing(profile).length ? { ...(profile.placings || {}), ...placingsAll(profile) } : null), [code, profile.placings, profile.placingsBy]); // eslint-disable-line react-hooks/exhaustive-deps
  const won = useMemo(() => trophiesOf(placings).map((t) => t.key), [placings]);
  const meInIt = useMemo(
    () => ({
      uid: myUid, name: profile.displayName || 'You', avatarColor: profile.avatarColor, isMe: true,
      placings, trophies: won, pausedUntil: pausedNow?.to || null,
      history: league.history, satOut: league.satOut, current: league.current, pics,
    }),
    [myUid, profile.displayName, profile.avatarColor, placings, won, pausedNow?.to, league, pics]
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
  // (each squad has its own; the first one's are where they've always been)
  const oldest = !(profile.squads || []).find((q) => q.code === code)?.at;
  const saw = (oldest ? profile.resultsSeen : profile.resultsSeen?.by?.[code]) || {};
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
      const now = { ...(weekDue ? { w: lastWeek } : {}), ...(seasonDue ? { s: lastSeason } : {}) };
      const all = profile.resultsSeen || {};
      updateProfile({ resultsSeen: oldest ? { ...all, ...now } : { ...all, by: { ...(all.by || {}), [code]: { ...saw, ...now } } } });
      setResults(list);
    }, 1600);
    return () => clearTimeout(t);
  }, [allIn, code, people, weekDue, seasonDue, lastWeek, lastSeason]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    code, name, squads: profile.squads || [], away, lookIn, open, rename, sent, setSent, onNudgeRef, myUid, members, others, livePeople, docs, feedDown, onFeedRef, onCheersRef,
    ownerUid, coOwners, unowned, removed, iOwn, iRun, people, league, weekKey, prevWeekKey: league.prevWeekKey, results, clearResult, placings, champ,
    join, create, leave, remove, readmit, claim, makeCoOwner, setLocalSquad, localEdit, back, onRefused,
  };
}

// ============================================================================
// WHAT THE SQUAD SEES OF YOU: your numbers, your look, and when you're training
// ============================================================================
export function usePublishMe({ user, profile, squad, story, pics, stats, workouts, counted, league, clubGains, bestLift, activeWorkout, liveSets }) {
  const { back, onRefused } = squad;
  const codes = squadCodes(profile);
  const code = codes.join('|'); // (which squads: the same words, the same list)
  const last = counted[0] || null;
  useEffect(() => {
    if (!user || !db || !code) return;
    const pr = stats.recentPRs[0];
    const me = {
      uid: user.uid,
      name: profile.displayName || 'Athlete',
      avatarColor: profile.avatarColor || AVATAR_COLORS[0],
      weeklyTarget: stats.goal,
      pauses: (profile.pauses || []).slice(-4),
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
      pics, // which days you took a gym picture (lib/pics.js), never the picture
      story, // your last workouts and your heaviest lifts (lib/person.js)
      lastActive: new Date().toISOString(),
      seenAt: Date.now(),
      here: document.visibilityState === 'visible',
    };
    // Each field is replaced as a whole: a removed hat, an old week's score or idea doesn't linger
    // (every squad you're in: the same you, with what you've won there and what you've done since you joined)
    for (const q of profile.squads || []) {
      if (leavingNow.has(q.code)) continue;
      const at = q.code === profile.squadCode ? profile.placings : profile.placingsBy?.[q.code];
      const mine = { ...me, squadCode: q.code, did: workoutsSince(counted, q.at), trophies: trophiesOf(at).map((t) => t.key), ...(at ? { placings: placingsOut(at) } : {}) };
      setDoc(doc(squadCol('squad_members'), `${q.code}_${user.uid}`), mine, { mergeFields: Object.keys(mine) }).catch((err) => refused(err) && onRefused(q.code));
    }
  }, [
    user, code, back, profile.avatar, profile.avatarV, profile.face, profile.unit, profile.displayName, profile.avatarColor, profile.pauses, profile.placings, profile.placingsBy, profile.squads,
    clubGains.snap.g, clubGains.snap.day, clubGains.snap.trained, clubGains.snap.used, bestLift?.v, bestLift?.lift, league, stats, workouts, last, story, pics,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  // when you were last in the app (your squad sees it when they tap you in the clubhouse): on opening it, coming back to
  // it, every five minutes while it's open, and on the way out. (`lastActive` isn't that: the server touches it too.)
  useEffect(() => {
    if (!user || !db || !code) return undefined;
    const refs = code.split('|').map((c) => doc(squadCol('squad_members'), `${c}_${user.uid}`));
    let last = { at: Date.now(), here: true }; // (opening it is in the write above)
    const say = (here) => {
      if (here === last.here && Date.now() - last.at < 60 * 1000) return;
      last = { at: Date.now(), here };
      refs.forEach((ref) => setDoc(ref, { seenAt: Date.now(), here }, { merge: true }).catch(() => {}));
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
    const refs = code.split('|').map((c) => doc(squadCol('squad_members'), `${c}_${user.uid}`));
    if (!at) {
      if (!sent.current) return undefined;
      sent.current = false;
      refs.forEach((ref) => setDoc(ref, { live: { active: false, updatedAt: Date.now() } }, { merge: true }).catch(() => {}));
      return undefined;
    }
    const t = setTimeout(() => {
      sent.current = true;
      refs.forEach((ref) => setDoc(ref, { live: { active: true, name, setsDone: liveSets.done, setsTotal: liveSets.total, startedAt: at, updatedAt: Date.now() } }, { merge: true }).catch(() => {}));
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
