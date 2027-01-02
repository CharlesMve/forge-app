// ============================================================================
// CONNECT GOOGLE. Everybody has an account from the moment they open the app, with
// no name on it. Google goes onto that same account (same workouts, same squads), and
// from then on signing in with it gets you back in on any phone.
//
// It's a trip: the whole page goes to Google and comes back (the iPhone Home Screen
// can't do it in a pop-up window). forge_google remembers that you're on your way.
//
// If that Google is on another account already (your old phone's), you go over to that
// one. forge_google_move says so, and until it's finished the app doesn't start:
// app/Switching.jsx is what you see, and it carries on where it was if it's interrupted.
// Your workouts from here stay in this phone's own copy until they're safely in the other.
// ============================================================================
import { GoogleAuthProvider, getRedirectResult, linkWithRedirect, signInWithCredential, signInWithRedirect } from 'firebase/auth';
import { collection, doc, getDocFromServer, getDocsFromServer, setDoc, waitForPendingWrites, writeBatch } from 'firebase/firestore';
import { auth, db, appId } from './firebase.js';
import { LOCAL_BW_KEY, LOCAL_PROFILE_KEY, LOCAL_WORKOUTS_KEY, readLocalJSON, removeLocalKey, writeLocalJSON } from './storage.js';
import { stampUnits } from './units.js';
import { enterSquad, openSquad, roomForSquad, squadCodes, tidySquads } from './squads.js';
import { weekKeyOf } from './league.js';
import { moveSquads } from './squad.js';
import { rejoinPush } from './push.js';

const TRIP = 'forge_google';
const MOVE = 'forge_google_move';
const SAY = 'forge_google_said';
const MINUTE = 60000;

export const googleOf = (user) => (user?.providerData || []).find((p) => p?.providerId === 'google.com') || null;
export const moving = () => (auth ? readLocalJSON(MOVE, null) : null);

// what's waiting to be said once you're back
export const takeSaid = () => {
  const said = readLocalJSON(SAY, null);
  if (said) removeLocalKey(SAY);
  return said;
};

// ---------------------------------------------------------------- there
export async function goToGoogle(user) {
  writeLocalJSON(TRIP, { at: Date.now() });
  const google = new GoogleAuthProvider();
  google.setCustomParameters({ prompt: 'select_account' }); // (always asks which one, even with only one on the phone)
  try {
    await linkWithRedirect(user, google);
  } catch (err) {
    removeLocalKey(TRIP);
    throw err;
  }
}

// ---------------------------------------------------------------- and back
// → null (you weren't on your way) | { ok } | { found: { way: the key to the other account, if Google gave us one, email } }
//   | { why: what to say }
export async function backFromGoogle() {
  const trip = auth && readLocalJSON(TRIP, null);
  if (!trip) return null;
  removeLocalKey(TRIP);
  if (Date.now() - Number(trip.at) > 15 * MINUTE) return null;
  try {
    const r = await getRedirectResult(auth);
    return r?.user || googleOf(auth.currentUser) ? { ok: true } : { why: 'Google didn’t finish. Try again' };
  } catch (err) {
    const code = String(err?.code || '');
    if (/credential-already-in-use|email-already-in-use/.test(code)) return { found: { way: GoogleAuthProvider.credentialFromError(err), email: err.customData?.email || '' } };
    if (code.includes('provider-already-linked')) return { ok: true };
    console.error('Google sign-in:', err);
    return { why: googleTrouble(err) };
  }
}
export const googleTrouble = (err) => {
  const code = String(err?.code || '');
  if (/cancelled|closed-by-user/.test(code)) return '';
  if (/network|timeout/.test(code)) return 'Could not reach Google. Check your connection';
  if (/operation-not-allowed|unauthorized-domain/.test(code)) return 'Signing in with Google isn’t working right now';
  return 'Google didn’t finish. Try again';
};

// ---------------------------------------------------------------- over to the other account
// `add`: your workouts from this phone come along
export async function startMove(user, found, add) {
  const token = await user.getIdToken(true);
  await Promise.race([waitForPendingWrites(db).catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
  writeLocalJSON(MOVE, { from: user.uid, token, add: Boolean(add) });
  try {
    if (found.way) {
      const inNow = await signInWithCredential(auth, found.way).then(() => true, (err) => {
        // (it's only good for a while: after that, Google has to hear it from you again)
        if (/invalid-credential|expired/.test(String(err?.code))) return false;
        throw err;
      });
      if (inNow) {
        window.location.reload();
        return;
      }
    }
    const google = new GoogleAuthProvider();
    google.setCustomParameters(found.email ? { login_hint: found.email } : { prompt: 'select_account' });
    await signInWithRedirect(auth, google);
  } catch (err) {
    removeLocalKey(MOVE);
    throw err;
  }
}

const isOld = (list, k) => new Set((Array.isArray(list) ? list : []).map((x) => x?.[k]));
// everything that's left to do, each bit of it safe to do twice
export async function finishMove(onProgress) {
  const move = moving();
  await auth.authStateReady();
  const user = auth.currentUser;
  // (it never got as far as signing in: you're still who you were)
  if (!move || !user || user.uid === move.from) {
    removeLocalKey(MOVE);
    return;
  }
  const at = (...path) => doc(db, 'artifacts', appId, 'users', user.uid, ...path);
  const all = (name) => collection(db, 'artifacts', appId, 'users', user.uid, name);
  const here = readLocalJSON(LOCAL_PROFILE_KEY, null) || {};
  const snap = await getDocFromServer(at('profile', 'main'));
  const there = snap.exists() ? snap.data() : {};
  const lived = there.onboarded !== undefined ? Boolean(there.onboarded) : snap.exists();
  let next = { ...there, ...tidySquads(there.squads, there.squadCode) };
  let added = 0;

  if (move.add) {
    const unit = here.unitBase || here.unit || 'lbs';
    const workouts = stampUnits(readLocalJSON(LOCAL_WORKOUTS_KEY, []), unit).filter((w) => w?.id);
    const weighIns = stampUnits(readLocalJSON(LOCAL_BW_KEY, []), unit).filter((w) => w?.id);
    // (that account was never set up: all of what's here goes to it)
    if (!lived) {
      const { backup, notify, squads, squadCode, placings, placingsBy, ...mine } = here;
      next = { ...next, ...mine, onboarded: true };
    } else {
      const has = isOld(there.customExercises, 'id');
      next.customExercises = [...(there.customExercises || []), ...(here.customExercises || []).filter((x) => x?.id && !has.has(x.id))];
    }
    const writes = [];
    for (const [name, list] of [['workouts', workouts], ['bodyweight', weighIns]]) {
      if (!list.length) continue;
      const has = new Set((await getDocsFromServer(all(name))).docs.map((d) => d.id));
      const fresh = list.filter((x) => !has.has(x.id));
      if (name === 'workouts') added = fresh.length;
      fresh.forEach(({ id, ...rest }) => writes.push([at(name, id), rest]));
    }
    for (let i = 0; i < writes.length; i += 300) {
      const batch = writeBatch(db);
      writes.slice(i, i + 300).forEach(([ref, data]) => batch.set(ref, data));
      await batch.commit();
      onProgress?.(Math.min(1, (i + 300) / writes.length));
    }
  }

  // the squads you were in here, as far as there's room
  const mine = tidySquads(here.squads, here.squadCode).squads;
  const week = weekKeyOf(new Date());
  const keep = [];
  for (const s of mine) {
    if (squadCodes(next).includes(s.code)) keep.push(s.code);
    else if (roomForSquad(next)) {
      keep.push(s.code);
      const open = next.squadCode;
      const medals = s.code === here.squadCode ? here.placings : here.placingsBy?.[s.code];
      if (medals) next = { ...next, placingsBy: { ...(next.placingsBy || {}), [s.code]: medals } };
      next = { ...next, ...enterSquad(next, s, week, move.add ? s.at : Date.now()) };
      if (open) next = { ...next, ...openSquad(next, open, week) };
    }
  }
  await moveSquads(user, { token: move.token }, mine.map((s) => s.code), { keep, counted: move.add }).catch((err) => {
    // (signed in an hour ago and only back now: that spot goes stale by itself)
    if (!/ 4\d\d/.test(String(err?.message))) throw err;
  });

  const patch = { squads: next.squads, squadCode: next.squadCode, ...(next.placings !== undefined ? { placings: next.placings } : {}), placingsBy: next.placingsBy || {}, ...(move.add ? { customExercises: next.customExercises || [] } : {}) };
  const write = lived ? patch : next;
  if (lived || move.add) await setDoc(at('profile', 'main'), write, { mergeFields: Object.keys(write) });
  await rejoinPush(user, next).catch(() => {});

  // this phone's own copy is the other account's from here on
  Object.keys(window.localStorage).filter((k) => k.startsWith('forge_') && k !== MOVE).forEach(removeLocalKey);
  if (lived || move.add) writeLocalJSON(LOCAL_PROFILE_KEY, next);
  const name = String(next.displayName || '').split(' ')[0];
  writeLocalJSON(SAY, { text: !lived && !move.add ? 'Google connected. Now set up your account' : `${added ? `${added} workout${added === 1 ? '' : 's'} added. ` : ''}Welcome back${name ? `, ${name}` : ''}` });
  removeLocalKey(MOVE);
}
