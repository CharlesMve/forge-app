// ============================================================================
// EVERYBODY WHO'S ON THE POSTERS, drawn by the Club: you, your squad, and the lift
// you did most (from the how-to films)
// ============================================================================
import { filmLift, frameFor, howTo, STAGE } from '../lib/howTo.js';
import { BONE, poseArt } from './kit.js';

export async function castMe(eng, look) {
  const one = (pose, i, o) => poseArt(eng, look, pose, i, { edge: 1, ...o });
  const [f0, f4, strain, box, curl, normal, smug] = await Promise.all([one('flex', 0), one('flex', 4), one('cheer', 0, { face: 'strain' }), one('box', 0, { yaw: 30 }), one('curl', 1), one('idle', 0), one('idle', 0, { face: 'smug' })]);
  return { flex: { 0: f0, 4: f4 }, strain, box: [box], curl: [curl, curl], face: { normal, smug } };
}

export const castMates = (eng, list) => Promise.all(list.map((look, i) => (look ? poseArt(eng, look, i ? 'idle' : 'flex', i ? 0 : 4, { edge: 1 }) : null)));

// One frame of the how-to film for a lift, with a paper edge round you and whatever you're on
export function castFilm(id, look, late = 9000) {
  const how = howTo(id);
  if (!how) return Promise.resolve(null);
  return new Promise((done) => {
    let over = false;
    const finish = (v) => {
      if (over) return;
      over = true;
      clearTimeout(clock);
      stop?.();
      done(v);
    };
    const wrap = () => {
      const [x0, y0, x1, y1] = how.box;
      const edge = (img) => {
        const w = x1 - x0 + 4;
        const h = y1 - y0 + 4;
        const a = document.createElement('canvas');
        a.width = STAGE.W;
        a.height = STAGE.H;
        a.getContext('2d').putImageData(img, 0, 0);
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const g = c.getContext('2d');
        for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (Math.abs(x) + Math.abs(y) < 2) g.drawImage(a, 2 - x0 + x, 2 - y0 + y);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = BONE;
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = 'source-over';
        g.drawImage(a, 2 - x0, 2 - y0);
        return { c, w, h, mid: w / 2, foot: h - 2 };
      };
      return {
        about: film.about,
        box: how.box,
        at: (u) => {
          const img = frameFor(film, u);
          return img ? edge(img) : { c: document.createElement('canvas'), w: 1, h: 1, mid: 0, foot: 0 };
        },
      };
    };
    const clock = setTimeout(() => finish(film?.about && film.frames.filter(Boolean).length > 1 ? wrap() : null), late);
    const { film, stop } = filmLift(id, look, () => film.done && finish(wrap()), () => finish(null));
  });
}
