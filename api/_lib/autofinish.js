// Auto-finish on the server: workouts left running with the app closed. Same rule and the same
// code as the app (src/lib/autoFinish.js): halfway or more through and untouched for 90 minutes,
// the workout is saved ending when you last did something, and you get a push. The app picks it
// up next time it opens (and can resume it the same day).
import { admin, APP_ID, paths, squadMembers, squadsIn } from './firebase.js';
import { feedIn } from '../../src/lib/squads.js';
import { sendToUser, localParts } from './send.js';
import { buildNotification } from '../../src/lib/notifyContent.js';
import { canResume, autoFinishDue, autoFinishId, autoFeedId, buildAutoFinish, IDLE_MIN } from '../../src/lib/autoFinish.js';
import { LIBRARY_BY_ID } from '../../src/lib/exerciseLibrary.js';
import { bestsOf } from '../../src/lib/records.js';
import { convertBody, convertSession, viewWorkouts } from '../../src/lib/units.js';
import { countsFull } from '../../src/lib/rules.js';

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

      const mine = `artifacts/${APP_ID}/users/${uid}`;
      const [profSnap, workSnap, bodySnap] = await Promise.all([
        db.doc(paths.profile(uid)).get(),
        db.collection(`${mine}/workouts`).get(),
        db.collection(`${mine}/bodyweight`).orderBy('date', 'desc').limit(1).get().catch(() => ({ docs: [] })),
      ]);
      const profile = profSnap.exists ? profSnap.data() : {};
      const unit = profile.unit === 'kg' ? 'kg' : 'lbs';
      const base = profile.unitBase || unit;
      const customs = Array.isArray(profile.customExercises) ? profile.customExercises : [];
      const metaOf = (id) => LIBRARY_BY_ID[id] || customs.find((c) => c.id === id) || { id, name: id, muscle: 'Other', equipment: 'Other' };
      const history = viewWorkouts(workSnap.docs.map((w) => ({ ...w.data(), id: w.id })), unit, base);
      const scale = bodySnap.docs[0]?.data();
      const { doc: built, newPRs, completedSets, totalVolume, durationSec } = buildAutoFinish(convertSession(aw, unit, base), {
        bests: bestsOf(history, metaOf),
        metaOf,
        bw: scale ? convertBody(scale.weight, scale.unit || base, unit) || 0 : 0,
        unit,
        now: Date.now(),
        resumeBy: resumeByIn(aw.tz, Number(aw.startedAt)),
      });
      const wdoc = JSON.parse(JSON.stringify({ ...built, feedId: autoFeedId(uid, aw) })); // (nothing undefined: Firestore refuses it)
      const counts = countsFull(wdoc);
      const wid = autoFinishId(aw);
      const saved = await db
        .doc(`artifacts/${APP_ID}/users/${uid}/workouts/${wid}`)
        .create(wdoc)
        .then(() => true)
        .catch(() => false); // already there (the app got to it first)
      const minutes = Math.round(durationSec / 60);

      // The squad: you're not training any more, your workout is in the feed, and they get the usual push
      const squads = squadsIn(profile);
      if (saved && squads.length) {
        const name = profile.displayName || 'Athlete';
        const told = new Set([uid]); // (somebody who's in two squads with you hears about it once)
        for (const { code } of squads) {
          await db
            .doc(`${paths.members()}/${code}_${uid}`)
            .set({ live: { active: false, updatedAt: Date.now() }, ...(counts ? { lastWorkoutAt: wdoc.date } : {}), lastActive: new Date().toISOString() }, { merge: true })
            .catch(() => {});
          // too short to count: nothing to tell the squad
          const posted = counts && (await db
            .doc(`${paths.feed()}/${feedIn(autoFeedId(uid, aw), code, String(profile.squadCode || ''))}`)
            .create({
              squadCode: code,
              uid,
              userName: name,
              avatarColor: profile.avatarColor || 'bg-blue-500 text-white',
              type: 'workout',
              title: `Finished ${aw.name}`,
              summary: `${minutes}m · ${completedSets} sets · ${Math.round(totalVolume).toLocaleString()} ${unit}`,
              prsCount: newPRs.length,
              workoutId: wid,
              auto: true,
              createdAt: wdoc.date,
              reactions: { fire: [], fist: [], trophy: [] },
            })
            .then(() => true)
            .catch(() => false));
          if (!posted) continue;
          const members = (await squadMembers(code)).filter((m) => m.uid && m.uid !== uid && !m.removed);
          // Big squads: only PRs are worth a buzz (same rule as the app)
          if (members.length >= 4 && !newPRs.length) continue;
          const fresh = members.filter((m) => !told.has(m.uid));
          fresh.forEach((m) => told.add(m.uid));
          await Promise.all(
            fresh.map((m) => sendToUser(m.uid, buildNotification('finished', { fromName: name, workout: aw.name, minutes, sets: completedSets, prs: newPRs.length, uid })).catch(() => null))
          );
        }
      }
      // And you: a push saying it finished itself (and that you can resume it today)
      const r = saved ? await sendToUser(uid, buildNotification('autoFinished', { workout: aw.name, minutes, idleMin: IDLE_MIN, id: wid, counts, canResume: canResume(wdoc) })).catch((e) => ({ sent: false, why: e.message })) : { sent: false, why: 'already-saved' };
      log.push({ uid: uid.slice(0, 6), kind: 'autoFinished', saved, ...r });
    } catch (err) {
      log.push({ uid: uid.slice(0, 6), kind: 'autoFinished', error: err.message });
    }
  }
  return log;
}
