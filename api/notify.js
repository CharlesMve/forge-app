// POST /api/notify: a squadmate did something that concerns you (nudge, trash
// talk, finished a workout, sent a plan or a day). The app calls this right
// after writing to the squad feed; this sends the push.
import { admin, paths, callerUid, squadsOf, squadMembers } from './_lib/firebase.js';
import { sendToUser, sendJson } from './_lib/send.js';
import { buildNotification } from '../src/lib/notifyContent.js';

const SOCIAL = ['nudge', 'flex', 'taunt', 'mock', 'glaze', 'finished', 'sharePlan', 'shareDay'];
const LIMITED = { nudge: 'nudge', flex: 'talk', taunt: 'talk', mock: 'talk', glaze: 'talk' };
const clean = (s, n = 220) => String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);

export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'POST only' });
  try {
    const uid = await callerUid(req);
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const kind = String(body.kind || '');

    // "Send me a test" from Settings
    if (kind === 'test') {
      const r = await sendToUser(uid, {
        kind: 'test',
        title: '🔔 Notifications are working',
        body: '',
        tag: 'test',
        url: '/',
      });
      return sendJson(res, 200, r);
    }
    // My own workout finished itself while the app was in the background
    if (kind === 'autoFinished') {
      const r = await sendToUser(uid, buildNotification('autoFinished', { workout: clean(body.workout, 40), minutes: Number(body.minutes) || 0, counts: body.counts, canResume: body.canResume }));
      return sendJson(res, 200, r);
    }
    if (!SOCIAL.includes(kind)) return sendJson(res, 400, { error: 'unknown kind' });

    // everybody in any of my squads: [{ t: them, me: my entry in the squad we share }], each person once
    const squads = await squadsOf(uid);
    if (!squads.length) return sendJson(res, 200, { sent: 0, why: 'no-squad' });
    const wanted = Array.isArray(body.to) ? body.to.map(String) : [];
    const everybody = kind === 'finished' && body.all === true;
    const targets = [];
    let mine = 0;
    let big = 0;
    for (const { code } of squads) {
      const members = (await squadMembers(code)).filter((m) => m.uid && !m.removed);
      const me = members.find((m) => m.uid === uid);
      if (!me) continue;
      mine++;
      // Big squads (5+): only workouts with a PR are worth a buzz
      if (kind === 'finished' && members.length > 4 && !(Number(body.prs) > 0)) {
        big++;
        continue;
      }
      for (const t of members) if (t.uid !== uid && (everybody || wanted.includes(t.uid)) && !targets.some((x) => x.t.uid === t.uid)) targets.push({ t, me });
    }
    if (!mine) return sendJson(res, 200, { sent: 0, why: 'not-in-squad' });
    if (!targets.length && big) return sendJson(res, 200, { sent: 0, why: 'big-squad' });

    // Two nudges and two trash talks per 6 hours (the app enforces it too)
    if (LIMITED[kind]) {
      const { db } = admin();
      const since = Date.now() - 6 * 3600 * 1000;
      const mine = await db.collection(paths.feed()).where('uid', '==', uid).get();
      const used = mine.docs
        .map((d) => d.data())
        .filter((f) => (LIMITED[f.mode] || (f.type === 'nudge' ? 'nudge' : null)) === LIMITED[kind] && new Date(f.createdAt || 0).getTime() > since).length;
      if (used > 2) return sendJson(res, 429, { error: 'limit' });
    }

    // (nobody sends twenty plans in an afternoon)
    if (kind === 'sharePlan' || kind === 'shareDay') {
      const { db } = admin();
      const since = Date.now() - 6 * 3600 * 1000;
      const sent = await db.collection(paths.feed()).where('uid', '==', uid).get();
      if (sent.docs.map((d) => d.data()).filter((f) => f.type === 'share' && new Date(f.createdAt || 0).getTime() > since).length > 20) return sendJson(res, 429, { error: 'limit' });
    }

    const results = await Promise.all(
      targets.map(async ({ t, me }) => {
        const data = {
          fromName: me.name,
          text: clean(body.text),
          id: clean(body.itemId, 60),
          mode: clean(body.mode, 12),
          workout: clean(body.workout, 40),
          minutes: Number(body.minutes) || 0,
          sets: Number(body.sets) || 0,
          prs: Number(body.prs) || 0,
          run: clean(body.run, 12),
          uid,
          what: clean(body.what, 40),
          days: Number(body.days) || 0,
        };
        if (kind === 'finished' && me.duel && t.duel && me.duelWeek === t.duelWeek) {
          data.duel = { theirs: Math.round(me.duel.score || 0), mine: Math.round(t.duel.score || 0) };
        }
        const note = buildNotification(kind, data);
        return sendToUser(t.uid, note);
      })
    );
    return sendJson(res, 200, { sent: results.filter((r) => r.sent).length, results });
  } catch (err) {
    return sendJson(res, err.status || 500, { error: err.message });
  }
}
