// How much of the stage each lift takes up (so the app can crop to it): club-engine/src/liftboxes.json.
//
//   node club-engine/boxes.mjs     after adding or changing a lift, before build.mjs
//
// Every lift is drawn at a few moments by people with big hair and by a big person, and the box holds all of them.
import { writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { bootLifts } from './lifts.gen.js';

const here = dirname(fileURLToPath(import.meta.url));
const E = bootLifts(), { W, H } = E.size, out = {};
const base = { gender: 'm', skin: 'brown', hairColor: '#17110f', top: 'tee', topWay: 0, outer: 'none', bottom: 'shorts', bottomColor: '#30364a', shoe: 'court', shoeWay: 0, accent: '#3b82f6', acc: {} };
const PEOPLE = [{ ...base, build: 1.6, hair: 'afro' }, { ...base, gender: 'f', build: 0.8, hair: 'spacebuns' }];
for (const id of Object.keys(E.lifts)) {
  const n = E.info(id).count, b = [W, H, 0, 0];
  for (const cfg of PEOPLE) for (const i of [0, 0.25, 0.5, 0.75, 1].map((u) => Math.round(u * (n - 1)))) { const px = E.paint(id, i, cfg); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3]) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x >= b[2]) b[2] = x + 1; if (y >= b[3]) b[3] = y + 1; } }
  out[id] = [Math.max(0, b[0] - 1), Math.max(0, b[1] - 2), Math.min(W, b[2] + 1), Math.min(H, b[3] + 1)];
}
writeFileSync(join(here, 'src', 'liftboxes.json'), `{\n${Object.entries(out).map(([k, v]) => `  "${k}": ${JSON.stringify(v)}`).join(',\n')}\n}\n`);
console.log(Object.entries(out).map(([k, v]) => `${k} ${v[2] - v[0]}x${v[3] - v[1]}${v[1] <= 0 || v[0] <= 0 || v[2] >= W || v[3] >= H ? ' TOUCHES THE EDGE' : ''}`).join('\n'));
