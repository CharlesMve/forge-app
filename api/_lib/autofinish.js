// Auto-finish on the server: workouts left running with the app closed. Same rule and the same
// code as the app (src/lib/autoFinish.js): halfway or more through and untouched for 90 minutes,
// the workout is saved ending when you last did something, and you get a push. The app picks it
// up next time it opens (and can resume it the same day).
import { admin, APP_ID, paths, squadMembers } from './firebase.js';
import { sendToUser, localParts } from './send.js';
import { buildNotification } from '../../src/lib/notifyContent.js';
import { autoFinishDue, autoFinishId, autoFeedId, buildAutoFinish, prMapOf, IDLE_MIN } from '../../src/lib/autoFinish.js';
import { LIBRARY_BY_ID } from '../../src/lib/exerciseLibrary.js';

// Midnight after the day you started (in your time zone), plus 2 hours
function resumeByIn(tz, startedAt) {
  try {
    const p = localParts(tz || 'UTC', new Date(startedAt));
    // the offset between your wall clock and UTC at that moment
    const wall = Date.UTC(p.year, p.month - 1, p.day, Math.floor(p.minutes / 60), p.minutes % 60);
    const offset = wall - Math.floor(startedAt / 60000) * 60000;
    return Date.UTC(p.year, p.month - 1, p.day + 1, 2, 0) - offset;
  } catch {
    return startedAt + 12 * 3600 * 1000;
  }
}

export async function autoFinishPass() {
  const { db } = admin();
  const snap = await db.collectionGroup('active_session').get();
  const log = [];
  for (const d of snap.docs) {
    if (d.id !== 'current' || !d.ref.path.startsWith(`artifacts/${APP_ID}/users/`)) continue;
    const s = d.data() || {};
    if (!s.active || !s.payload || !autoFinishDue(s.payload)) continue;
    const uid = d.ref.parent.parent.id;
    const aw = s.payload;
    try {
      // Claim it: only if it's still that same, still-idle session (the app may have finished it meanwhile)
      const claimed = await db.runTransaction(async (tx) => {
        const cur = await tx.get(d.ref);
        const c = cur.data() || {};
        if (!c.active || !c.payload || Number(c.payload.startedAt) !== Number(aw.startedAt) || !autoFinishDue(c.payload)) return false;
        tx.set(d.ref, { active: false, payload: null, updatedAt: Date.now(), autoFinished: { startedAt: aw.startedAt, at: Date.now() } });
        return true;
      });
      if (!claimed) continue;

      const [profSnap, workSnap] = await Promise.all([db.doc(paths.profile(uid)).get(), db.collection(`artifacts/${APP_ID}/users/${uid}/workouts`).get()]);
      const profile = profSnap.exists ? profSnap.data() : {};
      const customs = Array.isArray(profile.customExercises) ? profile.customExercises : [];
      const nameOf = (id) => LIBRARY_BY_ID[id]?.name || customs.find((c) => c.id === id)?.name || id;
      const history = workSnap.docs.map((w) => w.data());
      const { doc: wdoc, newPRs, completedSets, totalVolume, durationSec } = buildAutoFinish(aw, {
        prMap: prMapOf(history),
        nameOf,
        now: Date.now(),
        resumeBy: resumeByIn(aw.tz, Number(aw.startedAt)),
      });
      const wid = autoFinishId(aw);
      const saved = await db
        .doc(`artifacts/${APP_ID}/users/${uid}/workouts/${wid}`)
        .create(wdoc)
        .then(() => true)
        .catch(() => false); // already there (the app got to it first)
      const minutes = Math.round(durationSec / 60);

      // The squad: you're not training any more, your workout is in the feed, and they get the usual push
      const code = String(profile.squadCode || '');
      if (saved && code) {
        const unit = profile.unit || 'lbs';
        const name = profile.displayName || 'Athlete';
        await db
          .doc(`${paths.members()}/${code}_${uid}`)
          .set({ live: { active: false, updatedAt: Date.now() }, lastWorkoutAt: wdoc.date, lastActive: new Date().toISOString() }, { merge: true })
          .catch(() => {});
        const feedId = autoFeedId(uid, aw);
        const posted = await db
          .doc(`${paths.feed()}/${feedId}`)
          .create({
            squadCode: code,
            uid,
            userName: name,
            avatarColor: profile.avatarColor || 'bg-blue-500 text-white',
            type: 'workout',
            title: `Finished ${aw.name}`,
            summary: `${minutes}m · ${completedSets} sets · ${Math.round(totalVolume).toLocaleString()} ${unit}`,
            prsCount: newPRs.length,
            auto: true,
            createdAt: wdoc.date,
            reactions: { fire: [], fist: [], trophy: [] },
          })
          .then(() => true)
          .catch(() => false);
        if (posted) {
          const members = (await squadMembers(code)).filter((m) => m.uid && m.uid !== uid && !m.removed);
          // Big squads: only PRs are worth a buzz (same rule as the app)
          if (members.length < 4 || newPRs.length > 0) {
            await Promise.all(
              members.map((m) =>
                sendToUser(m.uid, buildNotification('finished', { fromName: name, workout: aw.name, minutes, sets: completedSets, prs: newPRs.length, uid })).catch(() => null)
              )
            );
          }
        }
      }
      // And you: a push saying it finished itself (and that you can resume it today)
      const r = saved ? await sendToUser(uid, buildNotification('autoFinished', { workout: aw.name, minutes, idleMin: IDLE_MIN, id: wid })).catch((e) => ({ sent: false, why: e.message })) : { sent: false, why: 'already-saved' };
      log.push({ uid: uid.slice(0, 6), kind: 'autoFinished', saved, ...r });
    } catch (err) {
      log.push({ uid: uid.slice(0, 6), kind: 'autoFinished', error: err.message });
    }
  }
  return log;
}
