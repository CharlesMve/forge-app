// ============================================================================
// THE CLUB'S SIDE OF YOU: gains from your training, your best lift for the PR
// board, your look, and everybody's faces
// ============================================================================
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { db, appId } from '../lib/firebase.js';
import { LOCAL_PROFILE_KEY, writeLocalJSON } from '../lib/storage.js';
import { getDateKey } from '../lib/utils.js';
import { keepFields } from '../lib/same.js';
import { gainsFromWorkouts, bestLift, cleanAvatar, avatarOf, faceOfDoc, AVATAR_V, FACE_V } from '../club/clubData.js';
import { PLATES_V } from '../club/plates.js';

// The heaviest screen: its code loads on demand, and is fetched quietly a few seconds after launch
export const loadClub = () => import('../club/ClubTab.jsx');

export function useClub({ cloud, squadDocs, counted, bests, stats, metaOf, aw, todayKey, celebrate, showToast }) {
  const { user, profile, setProfile, plan, withUser, profileLoaded } = cloud;
  const myUid = user?.uid || 'me';
  // gains count from the day the Club started for you (everyone at 25%); until then, from today
  const since = profile.plates?.v === PLATES_V && profile.plates.since ? getDateKey(profile.plates.since) : todayKey;
  const gains = useMemo(() => gainsFromWorkouts(counted, plan, new Date(), since), [counted, plan, todayKey, since]); // eslint-disable-line react-hooks/exhaustive-deps
  const best = useMemo(() => bestLift(bests, (id) => metaOf(id).name), [bests, metaOf]);
  const live = useMemo(() => (aw ? { active: true, name: aw.name || '', startedAt: aw.startedAt } : null), [aw?.startedAt, aw?.name]); // eslint-disable-line react-hooks/exhaustive-deps
  const lastPR = useMemo(() => {
    const p = stats.recentPRs[0];
    return p ? { at: p.date, weight: p.bestWeight || p.weight || 0, name: p.name } : null;
  }, [stats.recentPRs]);

  // your look (and its face, your icon around the squad). `first`: you just made it in the Club
  const saveAvatar = useCallback(
    (cfg, face = null, first = false) => {
      const clean = cleanAvatar(cfg, true);
      if (!clean) return;
      const patch = { avatar: clean, avatarV: AVATAR_V, ...(typeof face === 'string' && face.startsWith('data:image/') ? { face, faceV: FACE_V } : {}) };
      setProfile((prev) => {
        const next = { ...prev, ...patch };
        writeLocalJSON(LOCAL_PROFILE_KEY, next);
        return next;
      });
      if (first) {
        celebrate(true);
        setTimeout(() => showToast('Welcome to the Club! 🏠'), 700);
      }
      // the whole look is replaced (a plain merge would keep a hat you just took off)
      withUser((u) =>
        setDoc(doc(db, 'artifacts', appId, 'users', u.uid, 'profile', 'main'), patch, { mergeFields: Object.keys(patch) }).catch((err) => console.error('Save avatar error:', err))
      );
    },
    [setProfile, celebrate, showToast, withUser]
  );

  // everyone's avatar face is their icon around the squad (no avatar yet: initials)
  const had = useRef({});
  const faces = useMemo(() => {
    const m = {};
    for (const x of squadDocs || []) if (x.uid && faceOfDoc(x)) m[x.uid] = faceOfDoc(x);
    const mine = faceOfDoc(profile);
    if (mine) {
      m[myUid] = mine;
      m.me = mine;
    }
    // (every icon in the app listens to this: only a face that's really new may wake them)
    had.current = keepFields(had.current, m);
    return had.current;
  }, [squadDocs, profile.face, profile.avatarV, myUid]); // eslint-disable-line react-hooks/exhaustive-deps

  const now = useRef(profile);
  now.current = profile;
  useEffect(() => {
    if (!profileLoaded) return undefined;
    const t = setTimeout(() => {
      const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1));
      idle(() =>
        loadClub()
          .then((m) => {
            // an avatar from before faces existed, or drawn before the avatars changed: draw its face once
            const p = now.current;
            if (avatarOf(p) && (!faceOfDoc(p) || p.faceV !== FACE_V)) m.faceOf(avatarOf(p)).then((f) => f && saveAvatar(avatarOf(now.current, true), f));
          })
          .catch(() => {})
      );
    }, 3500);
    return () => clearTimeout(t);
  }, [profileLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  return { gains, best, live, lastPR, saveAvatar, faces };
}
