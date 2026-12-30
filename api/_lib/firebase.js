// Server-side Firebase (admin): reads push settings and squad info, verifies
// who's calling. Needs the FIREBASE_SERVICE_ACCOUNT environment variable on Vercel
// (the JSON key from Firebase console → Project settings → Service accounts).
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';

export const APP_ID = process.env.FORGE_APP_ID || 'forge-gym-app';

let ready = null;
export function admin() {
  if (ready) return ready;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw Object.assign(new Error('FIREBASE_SERVICE_ACCOUNT is not set'), { status: 503 });
  let creds;
  try {
    creds = JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
  } catch {
    throw Object.assign(new Error('FIREBASE_SERVICE_ACCOUNT is not valid JSON'), { status: 503 });
  }
  const app = getApps()[0] || initializeApp({ credential: cert(creds) });
  ready = { db: getFirestore(app), auth: getAuth(app) };
  return ready;
}

export const paths = {
  push: (uid) => `artifacts/${APP_ID}/users/${uid}/push/main`,
  profile: (uid) => `artifacts/${APP_ID}/users/${uid}/profile/main`,
  members: () => `artifacts/${APP_ID}/public/data/squad_members`,
  feed: () => `artifacts/${APP_ID}/public/data/squad_feed`,
  pics: () => `artifacts/${APP_ID}/pics`, // gym pictures: only the server opens these (api/pic.js)
};

// The caller's Firebase ID token → their uid
export async function callerUid(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw Object.assign(new Error('Not signed in'), { status: 401 });
  const { auth } = admin(); // missing server setup → 503, not "bad token"
  try {
    const decoded = await auth.verifyIdToken(token);
    return decoded.uid;
  } catch {
    throw Object.assign(new Error('Bad token'), { status: 401 });
  }
}

// every squad somebody's in, the open one first: [{ code, name }]
export const squadsIn = (data) => {
  const list = (Array.isArray(data?.squads) ? data.squads : []).filter((s) => s && s.code).map((s) => ({ code: String(s.code), name: String(s.name || '') }));
  const open = String(data?.squadCode || '');
  if (open && !list.some((s) => s.code === open)) list.unshift({ code: open, name: '' });
  return list.sort((a, b) => (b.code === open) - (a.code === open)).slice(0, 3);
};
export async function squadsOf(uid) {
  const { db } = admin();
  const snap = await db.doc(paths.profile(uid)).get();
  return snap.exists ? squadsIn(snap.data()) : [];
}

export async function squadMembers(code) {
  if (!code) return [];
  const { db } = admin();
  const snap = await db.collection(paths.members()).where('squadCode', '==', code).get();
  return snap.docs.map((d) => d.data());
}
