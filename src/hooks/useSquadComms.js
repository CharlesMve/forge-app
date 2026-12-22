import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { doc, addDoc, updateDoc, deleteDoc, collection, arrayUnion, arrayRemove } from 'firebase/firestore';
import { db, appId } from '../lib/firebase.js';
import { readLocalJSON, writeLocalJSON, removeLocalKey } from '../lib/storage.js';
import { triggerHaptic, playTone } from '../lib/feedback.js';
import { AVATAR_COLORS } from '../constants.js';
import { buildNotification, firstName } from '../lib/notifyContent.js';
import { generateLine, flipContext, limitStatus, limitGroup, talkMode, talkDone, TALK_WINDOW_MS } from '../lib/trashTalk.js';
import { notifyServer } from '../lib/push.js';

const SENT_KEY = 'forge_talk_sent';
const SEEN_KEY = 'forge_notice_seen';
const DEMO_FEED_KEY = 'forge_demo_feed';
const DEMO_STAKES_KEY = 'forge_demo_stakes';
const feedRef = () => collection(db, 'artifacts', appId, 'public', 'data', 'squad_feed');

// The line itself shows up in the feed once it's sent
const SENT_TAILS = ['No take-backs.', 'It\'s out there now.', 'They\'ll see it soon.', 'Delivered.', 'Bold.', 'Good luck.'];
const DEMO_STAKES = [
  'buy the post-workout smoothies',
  '100 burpees on camera',
  'post "my rival is stronger than me" on my story',
  "carry the winner's gym bag for a week",
  "do the winner's cardio",
  'wear a "I lost the duel" shirt to the gym',
];
// What the demo rival fires back with
const REPLY_MODE = { nudge: ['flex', 'taunt'], flex: ['mock', 'taunt'], taunt: ['taunt', 'mock'], mock: ['mock', 'taunt'], glaze: ['glaze', 'flex'] };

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

// Seed so the demo feed isn't empty the first time you look
const seedDemoFeed = (me) => {
  const t = Date.now();
  return [
    {
      id: 'demo-seed-2',
      type: 'talk',
      mode: 'taunt',
      tid: 'taunt:t7',
      text: 'hope you like the view from second place 🥈 bring snacks',
      uid: 'demo-rival',
      userName: 'Marcus (Demo)',
      avatarColor: 'bg-sky-400 text-zinc-950',
      toUid: me,
      createdAt: new Date(t - 3 * 3600 * 1000).toISOString(),
      reactions: { laugh: [], skull: [] },
    },
    {
      id: 'demo-seed-1',
      type: 'workout',
      title: 'Finished Pull Day',
      summary: '54m · 19 sets · 11,840 lbs',
      prsCount: 1,
      uid: 'demo-rival',
      userName: 'Marcus (Demo)',
      avatarColor: 'bg-sky-400 text-zinc-950',
      createdAt: new Date(t - 20 * 3600 * 1000).toISOString(),
      reactions: { fire: [], fist: [], trophy: [] },
    },
  ];
};

// ============================================================================
// SQUAD COMMS: trash talk, nudges, reactions, stakes and the notifications
// they trigger. Works against Firestore in a real squad, and against a local
// demo rival (who reacts and fires back) before you've joined one.
// ============================================================================
export function useSquadComms({
  user,
  profile,
  updateProfile,
  showToast,
  goTab,
  squadOthers,
  duelWeekKey,
  prevWeekKey,
  duelMe,
  duelOpponents = [],
  demoActive,
  demoRival,
  demoPeople = [],
  buildTalkCtx,
  enabled,
}) {
  const me = user?.uid || 'me';
  const [notices, setNotices] = useState([]);
  const [highlightId, setHighlightId] = useState(null);
  const [realFeed, setRealFeed] = useState([]);
  const [realRecentTids, setRealRecentTids] = useState([]);
  const [realSends, setRealSends] = useState({ nudge: [], talk: [] });
  const [sentTick, setSentTick] = useState(0);
  const [demoFeed, setDemoFeed] = useState(() => readLocalJSON(DEMO_FEED_KEY, null) || seedDemoFeed(me));
  // The demo rival's stakes ideas and picks: { ideas: { week: text }, picks: { week: text } }
  const [demoStakes, setDemoStakes] = useState(() => readLocalJSON(DEMO_STAKES_KEY, null) || { ideas: {}, picks: {} });
  useEffect(() => {
    writeLocalJSON(DEMO_STAKES_KEY, demoStakes);
  }, [demoStakes]);
  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (fn, ms) => timers.current.push(setTimeout(fn, ms));

  useEffect(() => {
    writeLocalJSON(DEMO_FEED_KEY, demoFeed.slice(0, 80));
  }, [demoFeed]);

  const inRealSquad = squadOthers.length > 0 && Boolean(profile.squadCode);
  const useDemo = !inRealSquad && demoActive;
  // What's kept on this phone belongs to one place: the demo squad, or (no cloud: the preview, or not signed in
  // yet) one squad's code. The feed below shows that place's items next to whatever the cloud has, so something
  // you send is always in the list, whichever way it was delivered.
  const scope = inRealSquad ? `squad:${profile.squadCode}` : 'demo';
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const addLocal = useCallback((item) => {
    const it = { scope: scopeRef.current, ...item };
    setDemoFeed((f) => [it, ...f].slice(0, 80));
    return it;
  }, []);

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
      goTab('squad');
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
    return null;
  };

  // ---------- real squad feed (called by the app's Firestore listener) ----------
  const peopleRef = useRef({});
  peopleRef.current = useMemo(() => {
    const map = { [me]: { name: profile.displayName || 'You', avatarColor: profile.avatarColor } };
    squadOthers.forEach((m) => (map[m.uid] = { name: m.name, avatarColor: m.avatarColor }));
    if (demoRival) map[demoRival.uid] = { name: demoRival.name, avatarColor: demoRival.avatarColor };
    demoPeople.forEach((p) => (map[p.uid] = { name: p.name, avatarColor: p.avatarColor }));
    return map;
  }, [me, profile.displayName, profile.avatarColor, squadOthers, demoRival, demoPeople]);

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
      setRealFeed(visible.slice(0, 120));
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

      // Housekeeping keeps the feed small for big squads: my own trash talk
      // goes after 3 weeks, my own workout posts after 2 months
      visible
        .filter((f) => {
          if (f.uid !== user.uid) return false;
          const age = now - new Date(f.createdAt || 0).getTime();
          return f.type === 'workout' ? age > 60 * 86400000 : age > 21 * 86400000;
        })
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

  // ---------- demo rival behaviour ----------
  const demoTalkToMe = useCallback(
    (mode = null, from = null) => {
      const sender = from || demoRival;
      if (!sender) return;
      const ctx = buildTalkCtx(sender);
      if (!ctx) return;
      const m = mode || pick(['taunt', 'mock', 'flex', 'nudge', 'glaze']);
      const recent = demoFeed.filter((f) => f.tid).map((f) => f.tid);
      const line = generateLine(m, flipContext(ctx), { recent });
      const item = {
        id: `demo-${Date.now()}`,
        type: m === 'nudge' ? 'nudge' : 'talk',
        mode: m,
        tid: line.tid,
        text: line.text,
        uid: sender.uid,
        userName: sender.name,
        avatarColor: sender.avatarColor,
        toUid: me,
        createdAt: nowIso(),
        reactions: { laugh: [], skull: [] },
      };
      addLocal(item);
      pushNotice(noticeFromItem(item, (uid) => peopleRef.current[uid]));
    },
    [demoRival, buildTalkCtx, demoFeed, me, pushNotice, addLocal] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // The demo rival 😂/💀s something you sent (shows in the feed, no notification)
  const demoReactToMine = useCallback(
    (itemId = null, key = null, by = null) => {
      const reactor = by || demoRival;
      if (!reactor) return false;
      let found = false;
      setDemoFeed((feed) => {
        const here = (f) => (f.scope || 'demo') === scopeRef.current;
        const idx = itemId ? feed.findIndex((f) => f.id === itemId) : feed.findIndex((f) => here(f) && f.uid === me && ['talk', 'nudge', 'stakes'].includes(f.type));
        if (idx < 0) return feed;
        const k = key || (Math.random() < 0.5 ? 'laugh' : 'skull');
        const it = feed[idx];
        if ((it.reactions?.[k] || []).includes(reactor.uid)) return feed;
        found = true;
        const next = [...feed];
        next[idx] = { ...it, reactions: { ...(it.reactions || {}), [k]: [...(it.reactions?.[k] || []), reactor.uid] } };
        return next;
      });
      return found || feedHasMine();
    },
    [demoRival, me] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const feedHasMine = () => demoFeed.some((f) => (f.scope || 'demo') === scopeRef.current && f.uid === me && ['talk', 'nudge', 'stakes'].includes(f.type));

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

      if (String(target.uid).startsWith('demo') || !db || !user) {
        const local = addLocal({ ...item, id: `demo-${Date.now()}` });
        // The demo rival reacts, then sometimes fires back
        const them = { uid: target.uid, name: target.name, avatarColor: target.avatarColor };
        if (Math.random() < 0.75) later(() => demoReactToMine(local.id, null, them), 2400 + Math.random() * 1200);
        if (Math.random() < 0.6) later(() => demoTalkToMe(pick(REPLY_MODE[mode] || ['taunt']), them), 6200 + Math.random() * 1800);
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
    [limits, profile, me, user, showToast, demoReactToMine, demoTalkToMe] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ---------- reactions ----------
  const react = useCallback(
    (item, key) => {
      triggerHaptic(6);
      const cur = item.reactions?.[key] || [];
      const has = cur.includes(me);
      if (String(item.id).startsWith('demo')) {
        setDemoFeed((feed) =>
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
  // Each person suggests what the loser has to do (once a week). After the
  // week, the winner picks one of the suggestions and the loser owes it.
  const ideasOf = (uid) => {
    if (uid === me) return profile.stakesIdeas || {};
    if (demoRival && uid === demoRival.uid) return demoStakes.ideas || {};
    return squadOthers.find((m) => m.uid === uid)?.stakesIdeas || {};
  };
  const picksOf = (uid) => {
    if (uid === me) return profile.stakesPicks || {};
    if (demoRival && uid === demoRival.uid) return demoStakes.picks || {};
    return squadOthers.find((m) => m.uid === uid)?.stakesPicks || {};
  };
  const people = useMemo(
    () => [
      { uid: me, name: profile.displayName || 'You', mine: true },
      ...duelOpponents.map((o) => ({ uid: o.uid, name: o.name, mine: false })),
    ],
    [me, profile.displayName, duelOpponents]
  );

  const stakes = useMemo(() => {
    const ideasFor = (week) => people.map((p) => ({ ...p, text: ideasOf(p.uid)[week] || '' }));
    const current = { week: duelWeekKey, ideas: ideasFor(duelWeekKey) };
    // Last week: who won, and has the winner picked yet?
    const scores = people.map((p) => ({
      ...p,
      // No entry for last week means no workouts, so 0
      score: (p.mine ? duelMe?.history?.[prevWeekKey] : duelOpponents.find((o) => o.uid === p.uid)?.history?.[prevWeekKey]) || 0,
    }));
    const lastIdeas = ideasFor(prevWeekKey).filter((i) => i.text);
    let last = null;
    if (lastIdeas.length && scores.length > 1) {
      const top = Math.max(...scores.map((x) => x.score));
      const winners = scores.filter((x) => x.score === top);
      const winner = winners.length === 1 ? winners[0] : null;
      const pick = winner ? picksOf(winner.uid)[prevWeekKey] || '' : '';
      last = {
        week: prevWeekKey,
        ideas: lastIdeas,
        tied: !winner,
        winner,
        losers: winner ? scores.filter((x) => x.uid !== winner.uid) : [],
        pick,
        iWon: Boolean(winner?.mine),
      };
    }
    return { current, last, myIdea: ideasOf(me)[duelWeekKey] || '' };
  }, [people, duelWeekKey, prevWeekKey, duelMe, duelOpponents, profile.stakesIdeas, profile.stakesPicks, squadOthers, demoStakes]); // eslint-disable-line react-hooks/exhaustive-deps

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
    if (useDemo || !db || !user || !inRealSquad) {
      addLocal({ ...full, id: `demo-${item.type}-${Date.now()}` });
      return;
    }
    addDoc(feedRef(), full)
      .then((ref) => notify && notifyServer(user, { ...notify, itemId: ref.id }))
      .catch(() => {});
  };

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
      postStakesItem({ type: 'stakes', text: clean, title: '🎲 Stakes idea', summary: `Loser has to: ${clean}` }, null);
      if (useDemo && !(demoStakes.ideas || {})[duelWeekKey]) later(() => demoAddIdea(duelWeekKey, clean), 4200);
    },
    [stakes.myIdea, profile, duelWeekKey, useDemo, demoStakes, user, inRealSquad] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const pickPunishment = useCallback(
    (text) => {
      const last = stakes.last;
      if (!last || !last.iWon || last.pick) return;
      updateProfile({ stakesPicks: keepRecent({ ...(profile.stakesPicks || {}), [last.week]: text }) });
      const loserNames = last.losers.length > 2 ? 'Everyone else' : last.losers.map((l) => firstName(l.name)).join(' & ');
      const has = last.losers.length === 2 ? 'have' : 'has';
      showToast(`Done. ${loserNames} ${has} to ${text.replace(/^to\s+/i, '')} 😈`);
      postStakesItem(
        { type: 'stakesPick', text, toUids: last.losers.map((l) => l.uid), title: '🎲 Punishment picked', summary: `${loserNames} ${has} to: ${text}` },
        { kind: 'stakesPicked', to: last.losers.map((l) => l.uid), text }
      );
    },
    [stakes.last, profile, user, useDemo, inRealSquad] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // Demo rival: adds an idea, or picks your punishment after beating you
  const demoAddIdea = useCallback(
    (week = duelWeekKey, avoid = '') => {
      const mineIdea = avoid || (profile.stakesIdeas || {})[week] || '';
      const text = pick(DEMO_STAKES.filter((t) => t !== mineIdea));
      setDemoStakes((d) => ({ ...d, ideas: { ...(d.ideas || {}), [week]: text } }));
      if (!demoRival) return;
      setDemoFeed((f) =>
        [
          {
            id: `demo-stakes-${Date.now()}`,
            type: 'stakes',
            text,
            uid: demoRival.uid,
            userName: demoRival.name,
            avatarColor: demoRival.avatarColor,
            createdAt: nowIso(),
            reactions: { laugh: [], skull: [] },
          },
          ...f,
        ].slice(0, 80)
      );
    },
    [duelWeekKey, profile.stakesIdeas, demoRival]
  );
  const demoPickForMe = useCallback(
    (week, options) => {
      if (!demoRival || !options.length) return;
      const text = pick(options);
      setDemoStakes((d) => ({ ...d, picks: { ...(d.picks || {}), [week]: text } }));
      const item = {
        id: `demo-pick-${Date.now()}`,
        type: 'stakesPick',
        text,
        toUids: [me],
        uid: demoRival.uid,
        userName: demoRival.name,
        avatarColor: demoRival.avatarColor,
        createdAt: nowIso(),
        reactions: { laugh: [], skull: [] },
      };
      addLocal(item);
      pushNotice(noticeFromItem(item, (uid) => peopleRef.current[uid]));
    },
    [demoRival, me, pushNotice, addLocal] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // ---------- what the Squad tab shows ----------
  const localItems = useMemo(
    () => (scope === 'demo' && !useDemo ? [] : demoFeed.filter((f) => (f.scope || 'demo') === scope)),
    [demoFeed, scope, useDemo]
  );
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
    enabled,
    notices,
    currentNotice: notices[0] || null,
    pushNotice,
    dismissNotice,
    openNotice,
    highlightId,
    handleFeed,
    feedItems,
    addLocal,
    people: peopleRef.current,
    recentTids,
    limits,
    sendTalk,
    react,
    stakes,
    setIdea,
    pickPunishment,
    // test helpers (Test Lab)
    lab: {
      demoTalkToMe,
      demoReactToMine,
      demoAddIdea,
      // Fill in last week's ideas (yours + the demo rival's) so the winner can pick
      prepareLastWeek: () => {
        const mine = (profile.stakesIdeas || {})[prevWeekKey] || 'carry the other one\'s gym bag for a week';
        const theirs = pick(DEMO_STAKES.filter((t) => t !== mine));
        const withoutWeek = (o) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => k !== prevWeekKey));
        updateProfile({ stakesIdeas: keepRecent({ ...(profile.stakesIdeas || {}), [prevWeekKey]: mine }), stakesPicks: withoutWeek(profile.stakesPicks) });
        setDemoStakes((d) => ({ ideas: { ...(d.ideas || {}), [prevWeekKey]: theirs }, picks: withoutWeek(d.picks) }));
        return [mine, theirs];
      },
      demoPickForMe: (options) => demoPickForMe(prevWeekKey, options),
      resetLimits: () => {
        removeLocalKey(SENT_KEY);
        setSentTick((x) => x + 1);
      },
      resetStakes: () => {
        updateProfile({ stakesIdeas: {}, stakesPicks: {} });
        setDemoStakes({ ideas: {}, picks: {} });
        removeLocalKey(DEMO_STAKES_KEY);
      },
      clearDemoFeed: () => setDemoFeed(seedDemoFeed(me)),
      // A busy squad: lots of trash talk and workouts between everyone
      fillDemoFeed: (count = 24) => {
        const crew = [{ uid: me, name: profile.displayName || 'You', avatarColor: profile.avatarColor }, ...(inRealSquad ? squadOthers : demoPeople)];
        if (crew.length < 2) return;
        const t = Date.now();
        const extra = Array.from({ length: count }, (_, i) => {
          const from = crew[(i * 5 + 1) % crew.length];
          const others = crew.filter((p) => p.uid !== from.uid);
          const to = others[(i * 3) % others.length];
          const at = new Date(t - (i + 1) * 47 * 60000).toISOString();
          if (i % 4 === 3) {
            return { id: `demo-fill-${t}-${i}`, type: 'workout', title: `Finished ${pick(['Push Day', 'Pull Day', 'Leg Day', 'Upper', 'Lower'])}`, summary: `${40 + (i % 5) * 6}m · ${14 + (i % 7)} sets`, prsCount: i % 8 === 3 ? 1 : 0, uid: from.uid, userName: from.name, avatarColor: from.avatarColor, createdAt: at, reactions: { fire: [], fist: [], trophy: [] } };
          }
          const mode = ['taunt', 'mock', 'flex', 'nudge', 'glaze'][i % 5];
          const ctx = buildTalkCtx(to.uid === me ? from : to);
          if (!ctx) return null;
          const line = generateLine(mode, to.uid === me ? flipContext(ctx) : ctx, {});
          return { id: `demo-fill-${t}-${i}`, type: mode === 'nudge' ? 'nudge' : 'talk', mode, tid: line.tid, text: line.text, uid: from.uid, userName: from.name, avatarColor: from.avatarColor, toUid: to.uid, toName: to.name, createdAt: at, reactions: { laugh: i % 3 === 0 ? [crew[(i + 2) % crew.length].uid] : [], skull: [] } };
        }).filter(Boolean);
        addSeen(extra.map((f) => `item:${f.id}`));
        extra.forEach((f) => (f.scope = scopeRef.current));
        setDemoFeed((f) => [...f, ...extra].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 80));
      },
    },
  };
}
