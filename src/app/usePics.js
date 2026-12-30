// ============================================================================
// YOUR GYM PICTURES: take one during a workout, it goes up once the workout's
// saved (and counts), and your squad can see it for 14 days.
//   take(file)      for the workout that's going
//   load(uid, key)  anybody's, as something an <img> can show
//   remove(key)     take one of yours down
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { deleteField, doc, updateDoc } from 'firebase/firestore';
import { db, appId } from '../lib/firebase.js';
import { countsFull } from '../lib/rules.js';
import { feedIn, squadCodes } from '../lib/squads.js';
import { triggerHaptic } from '../lib/feedback.js';
import { dropPic, erasePic, forgetPic, getPic, keepPic, newPicKey, picWaiting, sendPic, shrink } from '../lib/pics.js';

const TROUBLE = { old: 'Take a new one. Old pictures don’t count', kind: 'That isn’t a picture', big: 'That one didn’t work. Take another' };

export function usePics({ user, profile, workouts, aw, edit, patchWorkout, comms, showToast }) {
  const myUid = user?.uid || 'me';
  const [busy, setBusy] = useState(false);
  const [loose, setLoose] = useState(null); // one for a run you're typing in (no workout to keep it yet)
  const key = aw?.pic || null;
  const now = picWaiting(key);

  const takeInto = useCallback(
    async (file, put) => {
      if (!file) return;
      setBusy(true);
      try {
        const data = await shrink(file);
        const k = newPicKey();
        if (!keepPic(k, { at: Date.now(), data })) throw new Error('big');
        put(k);
        triggerHaptic([10, 40, 16]);
      } catch (err) {
        showToast(TROUBLE[err.message] || TROUBLE.big);
      } finally {
        setBusy(false);
      }
    },
    [showToast]
  );
  const take = useCallback(
    (file) =>
      takeInto(file, (k) =>
        edit((p) => {
          if (p.pic) dropPic(p.pic);
          return { ...p, pic: k };
        })
      ),
    [takeInto, edit]
  );
  const saved = useRef(new Set());
  const typed = useMemo(
    () => ({
      key: loose,
      now: picWaiting(loose)?.data || null,
      busy,
      take: (file) =>
        takeInto(file, (k) => {
          if (loose) dropPic(loose);
          setLoose(k);
        }),
      // saved with a run: it's that run's now. Otherwise it goes
      done: (kept) => {
        if (kept) saved.current.add(loose);
        else if (loose && !saved.current.has(loose)) dropPic(loose);
        setLoose(null);
      },
    }),
    [loose, busy, takeInto]
  );
  const untake = useCallback(() => {
    if (key) dropPic(key);
    edit(({ pic: _p, ...p }) => p);
  }, [key, edit]);

  // ---- up they go: whatever's saved and still only on this phone
  const sending = useRef(new Set());
  const live = useRef({});
  live.current = { workouts, profile };
  const tell = useCallback(
    (w, pic) => {
      if (!w.feedId) return;
      comms.patchLocal?.((f) => f.workoutId === w.id, { pic });
      if (!db || !user) return;
      const { profile: p } = live.current;
      for (const code of squadCodes(p)) updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'squad_feed', feedIn(w.feedId, code, p.squadCode)), { pic: pic || deleteField() }).catch(() => {});
    },
    [user, comms]
  );
  const flush = useCallback(() => {
    for (const w of live.current.workouts) {
      const pic = w.picKey && !w.pic && picWaiting(w.picKey);
      if (!pic || sending.current.has(w.picKey)) continue;
      if (!countsFull(w)) {
        dropPic(w.picKey);
        continue;
      }
      if (db && !user) continue;
      sending.current.add(w.picKey);
      const up = !db ? Promise.resolve({ at: pic.at }) : sendPic(user, w.picKey, pic);
      up.then((r) => {
        const got = { at: r.at };
        patchWorkout(w.id, { pic: got });
        tell(w, { k: w.picKey, at: r.at });
        if (db) dropPic(w.picKey); // (it's safe up there now)
      })
        .catch(() => {}) // no signal: next time
        .finally(() => sending.current.delete(w.picKey));
    }
  }, [user, patchWorkout, tell]);
  const waits = workouts.some((w) => w.picKey && !w.pic && picWaiting(w.picKey));
  useEffect(() => {
    if (!waits) return undefined;
    const t = setTimeout(flush, 900);
    const iv = setInterval(flush, 60000);
    window.addEventListener('online', flush);
    return () => {
      clearTimeout(t);
      clearInterval(iv);
      window.removeEventListener('online', flush);
    };
  }, [waits, flush]);

  const load = useCallback(
    async (uid, k) => {
      const here = uid === myUid && picWaiting(k);
      if (here) return here.data;
      if (!db || !user) throw new Error('offline');
      return getPic(user, uid, k);
    },
    [user, myUid]
  );
  const remove = useCallback(
    async (k) => {
      const w = live.current.workouts.find((x) => x.picKey === k);
      try {
        if (db && user) await erasePic(user, k);
      } catch {
        showToast('Could not delete it. Check your connection');
        return false;
      }
      dropPic(k);
      forgetPic(myUid, k);
      if (w) {
        patchWorkout(w.id, { pic: null, picKey: null });
        tell(w, null);
      }
      showToast('Picture deleted');
      return true;
    },
    [user, myUid, patchWorkout, tell, showToast]
  );
  // a workout that got deleted takes its picture with it (once it's too late to undo)
  const forget = useCallback(
    (w) => {
      if (!w?.picKey) return;
      setTimeout(() => {
        if (live.current.workouts.some((x) => x.picKey === w.picKey)) return;
        dropPic(w.picKey);
        if (db && user) erasePic(user, w.picKey).catch(() => {});
      }, 12000);
    },
    [user]
  );

  return { now: now?.data || null, busy, take, untake, typed, load, remove, forget };
}
