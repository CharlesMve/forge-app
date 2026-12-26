// POST /api/rest-alarm: "my rest ends at T". Waits until then (Vercel functions
// can run up to 5 minutes), checks the rest wasn't skipped and that you're not
// looking at the app (it calls the alarm off itself a few seconds before the end),
// then sends the "Rest's up" push. Longer rests hand off to a second call.
import { admin, paths, callerUid } from './_lib/firebase.js';
import { sendToUser, sendJson } from './_lib/send.js';
import { buildNotification } from '../src/lib/notifyContent.js';

const MAX_WAIT = 285 * 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'POST only' });
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const internal = process.env.CRON_SECRET && req.headers['x-forge-internal'] === process.env.CRON_SECRET;
    const uid = internal ? String(body.uid || '') : await callerUid(req);
    if (!uid) return sendJson(res, 400, { error: 'no user' });
    const id = String(body.id || '');
    const endsAt = Number(body.endsAt) || 0;
    if (!id || !endsAt || endsAt < Date.now() - 5000 || endsAt > Date.now() + 15 * 60 * 1000) return sendJson(res, 400, { error: 'bad alarm' });

    // Set in the last moment before the phone was locked, this call can get out when the app's own note about it didn't.
    // Only ever a newer alarm over an older one, so one that's been called off stays off.
    const at = Number(body.at) || 0;
    if (!internal && at) {
      const { db } = admin();
      const ref = db.doc(paths.push(uid));
      await db.runTransaction(async (tx) => {
        const cur = (await tx.get(ref)).data()?.restAlarm;
        if (cur && (cur.id === id || (Number(cur.at) || 0) >= at)) return;
        tx.set(ref, { restAlarm: { id, endsAt, at, cancelled: false } }, { merge: true });
      });
    }

    const wait = endsAt - Date.now();
    if (wait > MAX_WAIT) {
      // Hand off: wait as long as we can, then a fresh call waits the rest
      await sleep(MAX_WAIT - 10000);
      const host = req.headers['x-forwarded-host'] || req.headers.host;
      if (process.env.CRON_SECRET && host) {
        await fetch(`https://${host}/api/rest-alarm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-forge-internal': process.env.CRON_SECRET },
          body: JSON.stringify({ ...body, uid }),
        }).catch(() => {});
      }
      return sendJson(res, 202, { handedOff: true });
    }
    if (wait > 0) await sleep(wait);

    const { db } = admin();
    const snap = await db.doc(paths.push(uid)).get();
    const data = snap.data() || {};
    const alarm = data.restAlarm || {};
    if (alarm.id !== id || alarm.cancelled) return sendJson(res, 200, { sent: false, why: 'cancelled' });
    const note = buildNotification('rest', {
      exercise: String(body.exercise || '').slice(0, 40),
      setLabel: String(body.setLabel || '').slice(0, 20),
      weight: body.weight,
      reps: body.reps,
      unit: body.unit,
    });
    const r = await sendToUser(uid, note, { pushDoc: data });
    return sendJson(res, 200, r);
  } catch (err) {
    return sendJson(res, err.status || 500, { error: err.message });
  }
}
