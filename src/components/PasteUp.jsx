// ============================================================================
// PASTE-UP: your Club avatar as a cut-out glued to the wall. Drawn by the
// clubhouse's own renderer (loaded the first time it's needed) and kept, so
// next time it's there straight away.
// ============================================================================
import { useEffect, useState } from 'react';
import { usePane } from '../app/pane.jsx';
import { readLocalJSON, writeLocalJSON } from '../lib/storage.js';

const KEY = 'forge_cutouts_v1';
const PAPER = '#F4ECDB';

// one pose, trimmed to what's there, with a paper edge around it
function cutOut(eng, look, pose, frame, bare) {
  const { CLUB } = eng.clubEngine();
  return new Promise((resolve) => {
    CLUB.when(eng.canonLook(look), pose, frame, { face: 'normal', yaw: 0 }, (img) => {
      const w = img.width;
      const h = img.height;
      const c = document.createElement('canvas');
      c.width = w + 4;
      c.height = h + 4;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingEnabled = false;
      if (!bare) for (let y = 0; y <= 4; y++) for (let x = 0; x <= 4; x++) if ((x - 2) ** 2 + (y - 2) ** 2 <= 5) g.drawImage(img, x, y);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = PAPER;
      g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'source-over';
      g.drawImage(img, 2, 2);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const box = { l: c.width, r: 0, t: c.height, b: 0 };
      for (let y = 0; y < c.height; y++)
        for (let x = 0; x < c.width; x++)
          if (d[(y * c.width + x) * 4 + 3] > 40) {
            box.l = Math.min(box.l, x);
            box.r = Math.max(box.r, x + 1);
            box.t = Math.min(box.t, y);
            box.b = Math.max(box.b, y + 1);
          }
      resolve({ url: c.toDataURL(), w: c.width, h: c.height, ...box });
    });
  });
}

// What's been drawn before, newest last (a dozen small pictures at most)
const keep = (key, art) => {
  const all = readLocalJSON(KEY, null) || {};
  delete all[key];
  all[key] = art;
  const keys = Object.keys(all);
  keys.slice(0, Math.max(0, keys.length - 12)).forEach((k) => delete all[k]);
  writeLocalJSON(KEY, all);
};
const keyOf = (w) => JSON.stringify([w.look, Math.round(Math.max(0, Math.min(2, Number(w.build) || 0)) * 5) / 5, w.pose || 'idle', w.frame || 0, ...(w.bare ? ['bare'] : [])]);

// people: [{ look, build, pose, frame, bare }]; look null = nobody, bare = no paper edge. Gives back, in the same order,
// { url, w, h, l, r, t, b } in sprite pixels, or null until it's drawn
export function useCutOuts(people) {
  const pane = usePane();
  const keys = people.map((w) => (w?.look ? keyOf(w) : null));
  const [art, setArt] = useState(() => readLocalJSON(KEY, null) || {});
  const missing = keys.filter((k) => k && !art[k]).join('|');
  useEffect(() => {
    if (!pane.active || !missing) return undefined;
    let live = true;
    const t = setTimeout(async () => {
      try {
        const eng = await import('../club/ClubView.js');
        for (const w of people) {
          if (!live) return;
          const key = w?.look && keyOf(w);
          if (!key || art[key]) continue;
          const drawn = await cutOut(eng, { ...w.look, build: JSON.parse(key)[1] }, w.pose || 'idle', w.frame || 0, w.bare);
          keep(key, drawn);
          if (live) setArt((a) => ({ ...a, [key]: drawn }));
        }
      } catch {
        /* no avatars this time; whatever they stand next to works without them */
      }
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [pane.active, missing]); // eslint-disable-line react-hooks/exhaustive-deps
  return keys.map((k) => (k && art[k]) || null);
}
