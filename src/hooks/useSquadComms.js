import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, addDoc, updateDoc, deleteDoc, collection, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db, appId } from '../lib/firebase.js';
import { readLocalJSON, writeLocalJSON, removeLocalKey } from '../lib/storage.js';
import { weekVerdict, placeWeek } from '../lib/league.js';
import { triggerHaptic, playTone } from '../lib/feedback.js';
import { AVATAR_COLORS } from '../constants.js';
import { buildNotification, firstName } from '../lib/notifyContent.js';
import { limitStatus, limitGroup, talkMode, talkDone, TALK_WINDOW_MS } from '../lib/trashTalk.js';
import { notifyServer } from '../lib/push.js';
import { houseNews } from '../club/house.js';

const SENT_KEY = 'forge_talk_sent';
const SEEN_KEY = 'forge_notice_seen';
// Things that only live on this phone: sent with no cloud to send them to
const LOCAL_FEED_KEY = 'forge_local_feed';
export const FEED_DAYS = 30;
const feedRef = () => collection(db, 'artifacts', appId, 'public', 'data', 'squad_feed');

// The line itself shows up in the feed once it's sent
const SENT_TAILS = ['No take-backs.', 'It\'s out there now.', 'They\'ll see it soon.', 'Delivered.', 'Bold.', 'Good luck.'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const nowIso = () => new Date().toISOString();
const readSeen = () => new Set(readLocalJSON(SEEN_KEY, []) || []);
const addSeen = (keys) => {
  const list = [...readSeen(), ...keys];
  writeLocalJSON(SEEN_KEY, list.slice(-400));
};
const readSent = () => {
  const s = readLocalJSON(SENT_KEY, null) || {};
  return { nudge: Array.isArray(s.nudge) ? s.nudge : [], talk: Array.isArray(s.talk) ? s.talk : [] };
};

// ============================================================================
// SQUAD COMMS: trash talk, nudges, reactions, stakes and the notifications
// they trigger.
// ============================================================================
export function useSquadComms({
  user,
  profile,
  updateProfile,
  showToast,
  goTab,
  squadOthers,
  weekKey: duelWeekKey,
  prevWeekKey,
  people: leaguePeople = [], // everyone in the league, you included (see lib/league.js)
}) {
  const me = user?.uid || 'me';
  const [notices, setNotices] = useState([]);
  const [highlightId, setHighlightId] = useState(null);
  const [realFeed, setRealFeed] = useState([]);
  const [realRecentTids, setRealRecentTids] = useState([]);
  const [realSends, setRealSends] = useState({ nudge: [], talk: [] });
  const [sentTick, setSentTick] = useState(0);
  const [localFeed, setLocalFeed] = useState(() => (readLocalJSON(LOCAL_FEED_KEY, null) || []).filter((f) => Date.now() - new Date(f.createdAt || 0).getTime() < FEED_DAYS * 86400000));
  useEffect(() => {
    // (what the demo rival used to leave behind)
    removeLocalKey('forge_demo_feed');
    removeLocalKey('forge_demo_stakes');
  }, []);
  useEffect(() => {
    writeLocalJSON(LOCAL_FEED_KEY, localFeed.slice(0, 80));
  }, [localFeed]);

  const inRealSquad = squadOthers.length > 0 && Boolean(profile.squadCode);
  // What's kept on this phone belongs to one squad (or to you alone). The feed below shows those next to whatever
  // the cloud has, so something you did is always in the list, whichever way it was delivered.
  const scope = profile.squadCode ? `squad:${profile.squadCode}` : 'me';
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const addLocal = useCallback((item) => {
    const it = { scope: scopeRef.current, ...item };
    setLocalFeed((f) => [it, ...f].slice(0, 80));
    return it;
  }, []);
  const removeLocal = useCallback((match) => setLocalFeed((f) => f.filter((x) => !match(x))), []);

  // ---------- notices ----------
  const pushNotice = useCallback((n) => {
    setNotices((q) => (q.some((x) => x.id === n.id) ? q : [...q, n].slice(-5)));
    if (profile.soundEnabled) {
      const base = { nudge: 660, flex: 523, taunt: 392, mock: 440, glaze: 784, stakes: 587, finished: 659 }[n.kind] || 600;
      playTone(base, 0.09, 'triangle', 0.06);
      setTimeout(() => playTone(base * 1.5, 0.12, 'sine', 0.05), 90);
    }
  }, [profile.soundEnabled]);
  const dismissNotice = useCallback(() => setNotices((q) => q.slice(1)), []);
  const openNotice = useCallback(
    (n) => {
      goTab(n.tab || 'squad');
      if (n.itemId) {
        setHighlightId(n.itemId);
        setTimeout(() => setHighlightId(null), 3600);
        setTimeout(() => document.getElementById(`feed-${n.itemId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 420);
      }
    },
    [goTab]
  );

  const noticeFromItem = (item, peopleLookup) => {
    const sender = peopleLookup(item.uid) || { name: item.userName, avatarColor: item.avatarColor };
    if (item.type === 'talk' || item.type === 'nudge') {
      const mode = item.type === 'nudge' ? 'nudge' : item.mode || 'flex';
      const n = buildNotification(mode, { fromName: sender.name, text: item.text || item.summary, id: item.id });
      return { id: `item:${item.id}`, kind: mode, title: n.title, body: n.body, fromName: sender.name, fromUid: item.uid, avatarColor: sender.avatarColor, itemId: item.id };
    }
    if (item.type === 'stakesPick') {
      const n = buildNotification('stakesPicked', { fromName: sender.name, text: item.text });
      return { id: `item:${item.id}`, kind: 'stakes', title: n.title, body: n.body, fromName: sender.name, fromUid: item.uid, avatarColor: sender.avatarColor, itemId: item.id };
    }
    if (item.type === 'workout') {
      const n = buildNotification('finished', { fromName: sender.name, workout: String(item.title || '').replace(/^Finished\s+/, ''), prs: item.prsCount || 0 });
      return { id: `item:${item.id}`, kind: n.kind, title: n.title, body: item.summary || n.body, fromName: sender.name, fromUid: item.uid, avatarColor: sender.avatarColor, itemId: item.id };
    }
    // something new in the Club: tapping it goes and looks
    if (item.type === 'house') {
      const t = String(item.title || '');
      return { id: `item:${item.id}`, kind: 'house', title: `${firstName(sender.name)} ${t.charAt(0).toLowerCase()}${t.slice(1)}`, body: item.summary || '', fromName: sender.name, fromUid: item.uid, avatarColor: sender.avatarColor, tab: 'club' };
    }
    return null;
  };

  // ---------- real squad feed (called by the app's Firestore listener) ----------
  const peopleRef = useRef({});
  peopleRef.current = useMemo(() => {
    const map = { [me]: { name: profile.displayName || 'You', avatarColor: profile.avatarColor } };
    squadOthers.forEach((m) => (map[m.uid] = { name: m.name, avatarColor: m.avatarColor }));
    return map;
  }, [me, profile.displayName, profile.avatarColor, squadOthers]);

  const feedLoadedRef = useRef(false);
  // another squad (or none): nothing from the last one lingers while the new one loads
  useEffect(() => {
    setRealFeed([]);
    setRealRecentTids([]);
    setRealSends({ nudge: [], talk: [] });
    feedLoadedRef.current = false;
  }, [profile.squadCode, user?.uid]);
  const squadOthersRef = useRef(squadOthers);
  squadOthersRef.current = squadOthers;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const handleFeed = useCallback(
    (all) => {
      if (!user) return;
      const now = Date.now();
      const visible = all
        .filter((f) => f.type !== 'cheer')
        .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      setRealFeed(visible.filter((f) => now - new Date(f.createdAt || 0).getTime() < FEED_DAYS * 86400000).slice(0, 120));
      setRealRecentTids(visible.filter((f) => f.tid).slice(0, 50).reverse().map((f) => f.tid));
      const sends = { nudge: [], talk: [] };
      visible.forEach((f) => {
        if (f.uid !== user.uid || (f.type !== 'talk' && f.type !== 'nudge')) return;
        const t = new Date(f.createdAt || 0).getTime();
        if (now - t < TALK_WINDOW_MS) sends[f.type === 'nudge' ? 'nudge' : 'talk'].push(t);
      });
      setRealSends(sends);

      // New things for me → in-app notifications. Only for things that land
      // while the app is open: whatever was already waiting when you opened it
      // is in the feed (and if push is on, you already got it on your phone).
      const seen = readSeen();
      const fresh = [];
      const lookup = (uid) => peopleRef.current[uid];
      visible.forEach((f) => {
        const age = now - new Date(f.createdAt || 0).getTime();
        const key = `item:${f.id}`;
        if (f.uid === user.uid || seen.has(key)) return;
        // Big squads: only workouts with a PR get a banner (they're all in the feed)
        if (f.type === 'workout' && age < 3 * 3600 * 1000 && (squadOthersRef.current.length < 4 || f.prsCount > 0)) fresh.push(f);
        else if ((f.type === 'talk' || f.type === 'nudge') && (!f.toUid || f.toUid === user.uid) && age < 12 * 3600 * 1000) fresh.push(f);
        else if (f.type === 'house' && age < 48 * 3600 * 1000) fresh.push(f);
        else if (f.type === 'stakesPick' && (f.toUids || []).includes(user.uid) && age < 48 * 3600 * 1000) fresh.push(f);
      });
      addSeen(fresh.map((f) => `item:${f.id}`));
      const firstLoad = !feedLoadedRef.current;
      feedLoadedRef.current = true;
      let toShow;
      if (firstLoad) {
        // Opening the app: at most one heads-up, only if push is off and it's aimed at you
        const pushOn = Boolean(profileRef.current?.notify?.enabled);
        toShow = pushOn ? [] : fresh.filter((f) => f.type !== 'workout').slice(0, 1);
      } else {
        toShow = fresh.slice(0, 2);
      }
      toShow.map((f) => noticeFromItem(f, lookup)).filter(Boolean).forEach(pushNotice);

      // Nothing in the feed is older than a month: each phone clears its own (and the server sweeps up after
      // anyone who stopped opening the app)
      visible
        .filter((f) => f.uid === user.uid && now - new Date(f.createdAt || 0).getTime() > FEED_DAYS * 86400000)
        .forEach((f) => deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'squad_feed', f.id)).catch(() => {}));
    },
    [user, pushNotice] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ---------- limits ----------
  const limits = useMemo(() => {
    const local = readSent();
    const merge = (a, b) => {
      const out = [...a];
      b.forEach((t) => {
        if (!out.some((x) => Math.abs(x - t) < 8000)) out.push(t);
      });
      return out;
    };
    const now = Date.now();
    return {
      nudge: limitStatus(merge(local.nudge, realSends.nudge), now),
      talk: limitStatus(merge(local.talk, realSends.talk), now),
    };
  }, [realSends, sentTick]); // eslint-disable-line react-hooks/exhaustive-deps
  // Re-check when a slot comes back
  useEffect(() => {
    const next = [limits.nudge.nextAt, limits.talk.nextAt].filter(Boolean).sort()[0];
    if (!next) return undefined;
    const t = setTimeout(() => setSentTick((x) => x + 1), Math.max(1000, next - Date.now() + 500));
    return () => clearTimeout(t);
  }, [limits]);

  const logSend = (group) => {
    const s = readSent();
    s[group] = [...s[group].filter((t) => Date.now() - t < TALK_WINDOW_MS), Date.now()];
    writeLocalJSON(SENT_KEY, s);
    setSentTick((x) => x + 1);
  };

  const unlogSend = (group) => {
    const s = readSent();
    s[group] = s[group].slice(0, -1);
    writeLocalJSON(SENT_KEY, s);
    setSentTick((x) => x + 1);
  };

  // ---------- send ----------
  const sendTalk = useCallback(
    ({ mode, text, tid, target }) => {
      const group = limitGroup(mode);
      if (limits[group].left <= 0) {
        showToast('Out for now. Slots come back after 6 hours.');
        return;
      }
      const isNudge = mode === 'nudge';
      const meta = talkMode(mode);
      const item = {
        squadCode: profile.squadCode || '',
        type: isNudge ? 'nudge' : 'talk',
        mode,
        tid,
        text,
        // older app versions show these two
        title: isNudge ? 'Gym nudge' : `${meta.emoji} ${meta.feedTitle}`,
        summary: text,
        uid: me,
        userName: profile.displayName || 'Athlete',
        avatarColor: profile.avatarColor || AVATAR_COLORS[0],
        toUid: target.uid,
        toName: target.name || '',
        createdAt: nowIso(),
        reactions: { laugh: [], skull: [] },
      };
      logSend(group);
      showToast(`${talkDone(mode, firstName(target.name))} ${talkMode(mode).emoji} ${pick(SENT_TAILS)}`);

      if (!db || !user) {
        addLocal({ ...item, id: `local-${Date.now()}` });
        return;
      }
      addDoc(feedRef(), item).then(
        (ref) => {
          notifyServer(user, { kind: mode, to: [target.uid], itemId: ref.id, text });
        },
        (err) => {
          // refused (offline just waits and sends later): say so, and give the slot back
          console.error('Talk error:', err);
          unlogSend(group);
          showToast('That didn’t send. Try again in a bit.');
        }
      );
    },
    [limits, profile, me, user, showToast] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ---------- reactions ----------
  const react = useCallback(
    (item, key) => {
      triggerHaptic(6);
      const cur = item.reactions?.[key] || [];
      const has = cur.includes(me);
      if (String(item.id).startsWith('local')) {
        setLocalFeed((feed) =>
          feed.map((f) =>
            f.id === item.id ? { ...f, reactions: { ...(f.reactions || {}), [key]: has ? cur.filter((u) => u !== me) : [...cur, me] } } : f
          )
        );
        return;
      }
      if (!db || !user) return;
      updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'squad_feed', item.id), {
        [`reactions.${key}`]: has ? arrayRemove(me) : arrayUnion(me),
      }).catch(() => {});
    },
    [me, user]
  );

  // ---------- stakes ----------
  // Each person suggests what last place has to do (once a week). After the
  // week, the winner picks one of the suggestions and last place owes it.
  const ideasOf = (uid) => {
    if (uid === me) return profile.stakesIdeas || {};
    return squadOthers.find((m) => m.uid === uid)?.stakesIdeas || {};
  };
  const picksOf = (uid) => {
    if (uid === me) return profile.stakesPicks || {};
    return squadOthers.find((m) => m.uid === uid)?.stakesPicks || {};
  };
  const stakes = useMemo(() => {
    const people = leaguePeople.map((p) => ({ uid: p.uid, name: p.name, mine: Boolean(p.isMe) }));
    const ideasFor = (week) => people.map((p) => ({ ...p, text: ideasOf(p.uid)[week] || '' }));
    const current = { week: duelWeekKey, ideas: ideasFor(duelWeekKey) };
    // Last week: who won, who came last, and has the winner picked yet?
    const lastIdeas = ideasFor(prevWeekKey).filter((i) => i.text);
    const verdict = weekVerdict(placeWeek(leaguePeople, prevWeekKey));
    let last = null;
    if (lastIdeas.length && verdict) {
      const who = (r) => ({ uid: r.uid, name: r.name, mine: Boolean(r.isMe), score: r.score });
      const winner = verdict.winner ? who(verdict.winner) : null;
      last = {
        week: prevWeekKey,
        ideas: lastIdeas,
        tied: verdict.tied,
        winner,
        losers: verdict.losers.map(who),
        pick: winner ? picksOf(winner.uid)[prevWeekKey] || '' : '',
        iWon: Boolean(winner?.mine),
        iLost: verdict.losers.some((l) => l.isMe),
      };
    }
    return { current, last, myIdea: ideasOf(me)[duelWeekKey] || '' };
  }, [leaguePeople, duelWeekKey, prevWeekKey, profile.stakesIdeas, profile.stakesPicks, squadOthers]); // eslint-disable-line react-hooks/exhaustive-deps

  const keepRecent = (obj) =>
    Object.fromEntries(Object.entries(obj || {}).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 4));

  const postStakesItem = (item, notify) => {
    const full = {
      squadCode: profile.squadCode || '',
      uid: me,
      userName: profile.displayName || 'Athlete',
      avatarColor: profile.avatarColor || AVATAR_COLORS[0],
      createdAt: nowIso(),
      reactions: { laugh: [], skull: [] },
      ...item,
    };
    if (!db || !user || !inRealSquad) {
      addLocal({ ...full, id: `local-${item.type}-${Date.now()}` });
      return;
    }
    addDoc(feedRef(), full)
      .then((ref) => notify && notifyServer(user, { ...notify, itemId: ref.id }))
      .catch(() => {});
  };

  // you put in the last of what something for the Club cost: it goes up on the wall, so everybody knows to go and look
  const postHouse = useCallback(
    (id, names = []) => {
      if (inRealSquad) postStakesItem({ type: 'house', thing: id, ...houseNews(id, names), reactions: { fire: [], fist: [], trophy: [] } }, null);
    },
    [profile.squadCode, profile.displayName, profile.avatarColor, user, inRealSquad] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const setIdea = useCallback(
    (text) => {
      if (stakes.myIdea) {
        showToast('Your idea is locked for this week.');
        return;
      }
      const clean = String(text || '').trim().slice(0, 60);
      if (!clean) return;
      updateProfile({ stakesIdeas: keepRecent({ ...(profile.stakesIdeas || {}), [duelWeekKey]: clean }) });
      showToast('Locked in 🔒 The winner picks on Monday.');
      postStakesItem({ type: 'stakes', text: clean, title: '🎲 Stakes idea', summary: `Last place has to: ${clean}` }, null);
    },
    [stakes.myIdea, profile, duelWeekKey, user, inRealSquad] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const pickPunishment = useCallback(
    (text) => {
      const last = stakes.last;
      if (!last || !last.iWon || last.pick) return;
      updateProfile({ stakesPicks: keepRecent({ ...(profile.stakesPicks || {}), [last.week]: text }) });
      const loserNames = last.losers.map((l) => firstName(l.name)).join(' & ');
      const has = last.losers.length > 1 ? 'have' : 'has';
      showToast(`Done. ${loserNames} ${has} to ${text.replace(/^to\s+/i, '')} 😈`);
      postStakesItem(
        { type: 'stakesPick', text, toUids: last.losers.map((l) => l.uid), title: '🎲 Punishment picked', summary: `${loserNames} ${has} to: ${text}` },
        { kind: 'stakesPicked', to: last.losers.map((l) => l.uid), text }
      );
    },
    [stakes.last, profile, user, inRealSquad] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ---------- what the Squad tab shows ----------
  const localItems = useMemo(() => localFeed.filter((f) => (f.scope || 'me') === scope), [localFeed, scope]);
  const feedItems = useMemo(() => {
    const cloud = profile.squadCode ? realFeed : [];
    if (!localItems.length) return cloud;
    if (!cloud.length) return localItems;
    const t = (f) => new Date(f.createdAt || 0).getTime();
    return [...localItems, ...cloud].sort((a, b) => t(b) - t(a)).slice(0, 120);
  }, [localItems, realFeed, profile.squadCode]);
  const recentTids = useMemo(
    () => [...(profile.squadCode ? realRecentTids : []), ...localItems.filter((f) => f.tid).map((f) => f.tid).reverse()],
    [localItems, realRecentTids, profile.squadCode]
  );

  return {
    notices,
    currentNotice: notices[0] || null,
    pushNotice,
    dismissNotice,
    openNotice,
    highlightId,
    handleFeed,
    feedItems,
    addLocal,
    removeLocal,
    people: peopleRef.current,
    recentTids,
    limits,
    sendTalk,
    react,
    stakes,
    setIdea,
    pickPunishment,
    postHouse,
  };
}
