// Sending web push: respects each person's settings, quiet hours, and skips
// social pings while they're looking at the app (the in-app banner shows instead).
import webpush from 'web-push';
import { FieldValue } from 'firebase-admin/firestore';
import { admin, paths } from './firebase.js';
import { categoryOf, respectsQuietHours, DEFAULT_NOTIFY_PREFS } from '../../src/lib/notifyContent.js';

let vapidSet = false;
const setupVapid = () => {
  if (vapidSet) return;
  const pub = process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) throw Object.assign(new Error('VAPID keys are not set'), { status: 503 });
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:forge-app@example.com', pub, priv);
  vapidSet = true;
};

// "HH:MM" in their time zone
export const localParts = (tz, date = new Date()) => {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: tz || 'UTC', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short',
  });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  const hour = Number(p.hour) % 24;
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    minutes: hour * 60 + Number(p.minute),
    weekday: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday), // Mon = 0
    day: Number(p.day),
    month: Number(p.month),
    year: Number(p.year),
  };
};
export const toMinutes = (hhmm, fallback) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : fallback;
};
export const inQuietHours = (prefs, tz) => {
  if (prefs.quiet === false) return false;
  const now = localParts(tz).minutes;
  const from = toMinutes(prefs.quietFrom, 22 * 60 + 30);
  const to = toMinutes(prefs.quietTo, 7 * 60 + 30);
  return from <= to ? now >= from && now < to : now >= from || now < to;
};

// Send one notification to one person. Returns why it did or didn't go.
export async function sendToUser(uid, note, { force = false, pushDoc = null } = {}) {
  setupVapid();
  const { db } = admin();
  const ref = db.doc(paths.push(uid));
  const data = pushDoc || (await ref.get()).data();
  if (!data || !Array.isArray(data.subs) || data.subs.length === 0) return { sent: false, why: 'no-subscription' };
  const prefs = { ...DEFAULT_NOTIFY_PREFS, ...(data.prefs || {}) };
  const kind = note.kind;
  if (!force) {
    if (kind !== 'test' && prefs[categoryOf(kind)] === false) return { sent: false, why: 'turned-off' };
    if (respectsQuietHours(kind) && inQuietHours(prefs, data.tz)) return { sent: false, why: 'quiet-hours' };
    // Looking at the app right now: the in-app banner already showed it
    const social = !['rest', 'reminder', 'recap', 'duelWin', 'duelLoss', 'duelMid', 'duelTie', 'seasonWin', 'seasonOver', 'test'].includes(kind);
    if (social && Date.now() - (Number(data.activeAt) || 0) < 70 * 1000) return { sent: false, why: 'in-app' };
  }
  const payload = JSON.stringify({ title: note.title, body: note.body, tag: note.tag, url: note.url, kind, badge: note.badge });
  const dead = [];
  let ok = 0;
  await Promise.all(
    data.subs.map(async (sub) => {
      try {
        await webpush.sendNotification(sub, payload, { TTL: kind === 'rest' ? 120 : 6 * 3600, urgency: kind === 'rest' ? 'high' : 'normal' });
        ok++;
      } catch (err) {
        if (err.statusCode === 404 || err.statusCode === 410) dead.push(sub.endpoint);
      }
    })
  );
  if (dead.length) await ref.set({ subs: data.subs.filter((s) => !dead.includes(s.endpoint)) }, { merge: true });
  if (ok) await ref.set({ lastPushAt: Date.now(), pushCount: FieldValue.increment(1) }, { merge: true });
  return { sent: ok > 0, why: ok ? 'sent' : 'failed' };
}

export const sendJson = (res, status, body) => {
  res.status(status).setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
};
