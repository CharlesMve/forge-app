// ============================================================================
// GOOGLE, as the screens see it: whether it's connected, connecting it, and what to do
// when it turns out to be on another account already (components/GoogleFound.jsx asks)
// ============================================================================
import { useCallback, useEffect, useRef, useState } from 'react';
import { backFromGoogle, goToGoogle, googleOf, googleTrouble, startMove, takeSaid } from '../lib/google.js';
import { auth } from '../lib/firebase.js';
import { cloudBackup, buildBackup } from '../lib/backup.js';

export function useGoogle({ cloud, training, showToast }) {
  const { user, profile, rawWorkouts, rawWeighIns } = cloud;
  const [email, setEmail] = useState(null); // null: not connected
  const [busy, setBusy] = useState(false);
  const [found, setFound] = useState(null); // the way in to the other account
  const now = useRef({});
  now.current = { user, profile, rawWorkouts, rawWeighIns };

  const move = useCallback(
    async (way, add) => {
      const s = now.current;
      setBusy(true);
      try {
        // (what's here stays behind its recovery code, whatever happens next)
        if (s.profile.backup?.code && s.rawWorkouts.length) await cloudBackup(s.profile.backup.code, buildBackup({ uid: s.user.uid, profile: s.profile, workouts: s.rawWorkouts, bodyweight: s.rawWeighIns }));
        await startMove(s.user, way, add);
      } catch (err) {
        console.error('Switching accounts:', err);
        setBusy(false);
        setFound(null);
        showToast(googleTrouble(err) || 'Google didn’t finish. Try again');
      }
    },
    [showToast]
  );

  // back from Google (or from switching accounts)
  const asked = useRef(false);
  useEffect(() => {
    if (!user) return;
    setEmail(googleOf(user) ? googleOf(user).email || '' : null);
    if (asked.current) return;
    asked.current = true;
    const said = takeSaid();
    if (said?.text) setTimeout(() => showToast(said.text), 900);
    backFromGoogle().then((r) => {
      if (!r) return;
      if (r.found) {
        const s = now.current;
        // nothing here to ask about: straight over
        if (!s.rawWorkouts.length && !s.rawWeighIns.length) move(r.found, !s.profile.onboarded ? false : true);
        else setFound(r.found);
        return;
      }
      if (r.ok) {
        setEmail(googleOf(auth.currentUser)?.email || '');
        showToast(now.current.profile.onboarded ? 'Google connected' : 'Google connected. Now set up your account');
      } else if (r.why) showToast(r.why);
    });
  }, [user, move, showToast]);

  const connect = useCallback(async () => {
    if (training) {
      showToast('Finish the workout you have going first');
      return;
    }
    if (!user) {
      showToast('Could not reach Google. Check your connection');
      return;
    }
    setBusy(true);
    try {
      await goToGoogle(user);
    } catch (err) {
      console.error('Google sign-in:', err);
      setBusy(false);
      const why = googleTrouble(err);
      if (why) showToast(why);
    }
  }, [user, training, showToast]);
  // (the back button brings the page back just as it was)
  useEffect(() => {
    const back = (e) => e.persisted && setBusy(false);
    window.addEventListener('pageshow', back);
    return () => window.removeEventListener('pageshow', back);
  }, []);

  return { email, busy, connect, found, move, forget: () => setFound(null) };
}
