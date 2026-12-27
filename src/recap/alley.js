// ============================================================================
// THE ALLEY: the pictures the wall's made of, and what's happened to each poster
// (all drawn by our own scripts; nothing's a photo)
// ============================================================================
import wallA from '../assets/alley/wall-a.webp';
import wallB from '../assets/alley/wall-b.webp';
import wallX from '../assets/alley/wall-x.webp';
import wallY from '../assets/alley/wall-y.webp';
import wallH from '../assets/alley/wall-h.webp';
import wallG from '../assets/alley/wall-g.webp';
import wallF from '../assets/alley/wall-f.webp';
import over from '../assets/alley/over.webp';
import bill from '../assets/alley/p-bill.webp';
import days from '../assets/alley/p-days.webp';
import weight from '../assets/alley/p-weight.webp';
import reps from '../assets/alley/p-reps.webp';
import prs from '../assets/alley/p-prs.webp';
import muscles from '../assets/alley/p-muscles.webp';
import missing from '../assets/alley/p-missing.webp';
import squad from '../assets/alley/p-squad.webp';
import title from '../assets/alley/p-title.webp';

const WALL = { wallA, wallB, wallX, wallY, wallH, wallG, wallF, over };
const PLATES = { bill, days, weight, reps, prs, muscles, missing, squad, title };
export const picture = (url) =>
  new Promise((done, fail) => {
    const i = new Image();
    i.onload = () => (i.decode ? i.decode().then(() => done(i), () => done(i)) : done(i));
    i.onerror = fail;
    i.src = url;
  });
const all = async (o) => Object.fromEntries(await Promise.all(Object.entries(o).map(async ([k, v]) => [k, await picture(v)])));
export const loadWall = () => all(WALL);
export const loadPlates = (names) => all(Object.fromEntries(names.map((n) => [n, PLATES[n]])));
// (have the big ones here before anybody presses play)
export const warmWall = () => Object.values(WALL).forEach((u) => { new Image().src = u; });
