// /api/pic: gym pictures. They live where no phone can read them directly: this
// is the only way in, and it checks who's asking.
//   POST   { key, at, data }   put up yours (a small JPEG)
//   GET    ?u=<who>&k=<key>    see one: your own, or somebody's you share a squad with
//   DELETE ?k=<key>            take yours down
// After 14 days one can't be opened any more, and the hourly job deletes it for good.
import { admin, callerUid, paths, squadsOf } from './_lib/firebase.js';
import { sendJson } from './_lib/send.js';
import { PIC_DAYS, PIC_MAX, picAlive } from '../src/lib/picRules.js';

const KEY = /^[a-z0-9]{8,40}$/;
const UID = /^[A-Za-z0-9_-]{4,128}$/;
const bad = (status, message) => Object.assign(new Error(message), { status });

async function together(db, a, b) {
  for (const { code } of await squadsOf(a)) {
    const [mine, theirs] = await Promise.all([a, b].map((u) => db.doc(`${paths.members()}/${code}_${u}`).get()));
    if (mine.exists && theirs.exists && !mine.data().removed && !theirs.data().removed) return true;
  }
  return false;
}

export async function sweepPics(db) {
  const old = await db.collection(paths.pics()).where('at', '<', Date.now() - PIC_DAYS * 86400000).select('at').limit(300).get();
  if (old.empty) return 0;
  const batch = db.batch();
  old.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  return old.size;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    const me = await callerUid(req);
    const { db } = admin();
    const ref = (uid, key) => db.doc(`${paths.pics()}/${uid}_${key}`);
    const q = req.query || {};

    if (req.method === 'GET') {
      const uid = String(q.u || me);
      const key = String(q.k || '');
      if (!KEY.test(key) || !UID.test(uid)) throw bad(400, 'which one?');
      if (uid !== me && !(await together(db, me, uid))) throw bad(403, 'not in a squad together');
      const snap = await ref(uid, key).get();
      if (!snap.exists || !picAlive(snap.data().at)) throw bad(404, 'gone');
      return sendJson(res, 200, { data: snap.data().data, at: snap.data().at });
    }
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
      const key = String(body.key || '');
      const data = String(body.data || '');
      if (!KEY.test(key)) throw bad(400, 'bad key');
      if (!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(data)) throw bad(400, 'not a picture');
      if (data.length > PIC_MAX) throw bad(413, 'too big');
      const now = Date.now();
      const at = Math.min(now, Number(body.at) || now);
      if (!picAlive(at, now)) throw bad(410, 'too old');
      // (a few a day is plenty)
      const mine = await db.collection(paths.pics()).where('uid', '==', me).select('at').get();
      if (mine.docs.filter((d) => d.id !== `${me}_${key}` && d.data().at > now - 86400000).length >= 6) throw bad(429, 'limit');
      await ref(me, key).set({ uid: me, at, data });
      return sendJson(res, 200, { ok: true, at });
    }
    if (req.method === 'DELETE') {
      const key = String(q.k || '');
      if (!KEY.test(key)) throw bad(400, 'which one?');
      await ref(me, key).delete();
      return sendJson(res, 200, { ok: true });
    }
    return sendJson(res, 405, { error: 'GET, POST or DELETE' });
  } catch (err) {
    return sendJson(res, err.status || 500, { error: err.message });
  }
}
