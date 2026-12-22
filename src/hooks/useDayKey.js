import { useEffect, useState } from 'react';
import { getDateKey } from '../lib/utils.js';

// Today's date key ("2026-12-21"), moving on at midnight (and checked again when the app comes back),
// so anything that depends on the day (gains, quests) catches up without a reload
export function useDayKey() {
  const [key, setKey] = useState(() => getDateKey(new Date()));
  useEffect(() => {
    let t = 0;
    const sync = () => {
      const k = getDateKey(new Date());
      setKey((cur) => (cur === k ? cur : k));
    };
    const arm = () => {
      clearTimeout(t);
      const now = new Date();
      const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
      t = setTimeout(() => {
        sync();
        arm();
      }, Math.min(next - now, 6 * 3600 * 1000));
    };
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        sync();
        arm();
      }
    };
    arm();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);
  return key;
}
