// ============================================================================
// WHAT THE SQUAD CAN ADD TO THE CLUB: the yard, and things to do in it (and in
// the bunk room). One person buys it with their own Plates and it's there for
// everybody, for good. Nothing that goes in the yard can be bought before the
// yard is. Plain data and rules, no engine code.
//
// The yard costs two weeks of hard training or more (a good two weeks pay roughly 500 to 1,400
// Plates, 3 to 5 days a week, new streak to long one, with quests on top), and more than anybody starts with (1,150).
//
// WHERE IT'S KEPT. Whoever pays has it in their own ledger as h:<id> (−price), with when and in which squad next to
// it (plates.house). Everybody in the squad carries a copy of the whole list on their own member doc:
//   house: { <id>: { by: uid, name, at, sq: the squad it was bought in } }
// and what the squad has is everybody's lists put together. So it needs no connection to use, no doc of its own, and
// it's still there when the person who paid leaves (they keep it too, and bring it along to their next squad).
// Two people paying for the same thing before they've heard from each other: the first one keeps it, and the other
// gets their Plates back.
// ============================================================================
export const HOUSE = [
  {
    id: 'yard',
    n: 'The yard',
    price: 1300,
    where: 'yard',
    does: 'A lake, a dock, a lawn and a tent',
    gives: [
      ['wave', 'A lake to jump in', 'Cannonballs off the dock, and somewhere to sit and look at the water'],
      ['flag', 'A big lawn', 'Races to the far line and back, and naps in the sun'],
      ['tent', 'A tent that sleeps three', 'Your squad can grow from 9 people to 12'],
    ],
  },
  { id: 'disc', n: 'Frisbee', price: 120, where: 'yard', does: 'Toss it around on the lawn' },
  { id: 'rods', n: 'Fishing rods', price: 180, where: 'yard', does: 'Fish off the end of the dock' },
  { id: 'scope', n: 'Telescope', price: 260, where: 'yard', does: 'Look for planets after dark' },
  { id: 'hoop', n: 'Basketball hoop', price: 320, where: 'yard', does: 'Shoot around, and call your shots' },
  { id: 'fire', n: 'Campfire', price: 380, where: 'yard', does: 'Marshmallows, guitar and three logs to sit on' },
  { id: 'grill', n: 'Grill and cooler', price: 420, where: 'yard', does: 'Burgers for everybody, cold ones in the ice' },
  { id: 'tub', n: 'Hot tub', price: 600, where: 'yard', does: 'Room for two after leg day' },
  { id: 'record', n: 'Record player', price: 240, where: 'house', does: 'Put one on and the room starts dancing' },
  { id: 'arcade', n: 'Arcade machine', price: 450, where: 'house', does: 'Play REPS and go for the high score' },
];
export const HOUSE_BY = Object.fromEntries(HOUSE.map((q) => [q.id, q]));
export const housePrice = (id) => HOUSE_BY[id]?.price || 0;
// how many people a squad can have: every bed, bunk, bag and couch in the house, and the tent once there's a yard
export const SQUAD_ROOM = { house: 9, yard: 12 };
export const roomFor = (have) => (hasHouse(have, 'yard') ? SQUAD_ROOM.yard : SQUAD_ROOM.house);
export const hasHouse = (have, id) => Boolean(have && have[id]);
export const houseSet = (have) => new Set(HOUSE.map((q) => q.id).filter((id) => hasHouse(have, id)));

// can this be bought right now? '' if so, otherwise why not: 'have', 'yard' (that comes first), 'short' (not enough Plates)
export function houseBlock(id, have, balance) {
  const q = HOUSE_BY[id];
  if (!q || hasHouse(have, id)) return 'have';
  if (q.where === 'yard' && id !== 'yard' && !hasHouse(have, 'yard')) return 'yard';
  return balance < q.price ? 'short' : '';
}

// ---------------------------------------------------------------- whose is it, and what does the squad have
const recOf = (id, r) => (HOUSE_BY[id] && r && typeof r === 'object' && Number(r.at) > 0 ? { by: String(r.by || ''), name: String(r.name || '').slice(0, 24), at: Number(r.at), sq: String(r.sq || '') } : null);
// (bought in this squad comes first, then the earliest: every phone picks the same one)
const before = (a, b, code) => {
  const ha = a.sq === code;
  const hb = b.sq === code;
  if (ha !== hb) return ha;
  return a.at !== b.at ? a.at < b.at : a.by < b.by;
};
// what you've paid for yourself
export function myHouse(plates, { uid = 'me', name = '' } = {}) {
  const out = {};
  for (const { id } of HOUSE) {
    if (!(Number(plates?.ledger?.[`h:${id}`]) < 0)) continue;
    const m = plates.house?.[id] || {};
    out[id] = { by: uid, name, at: Number(m.at) || 1, sq: String(m.sq || '') };
  }
  return out;
}
// everybody's lists put together
export function mergeHouse(lists, code = '') {
  const out = {};
  for (const l of lists) {
    for (const id of Object.keys(l || {})) {
      const r = recOf(id, l[id]);
      if (r && (!out[id] || before(r, out[id], code))) out[id] = r;
    }
  }
  return out;
}
// what a list is still missing (or has an older story about)
export function houseMissing(list, all) {
  const out = {};
  for (const id of Object.keys(all || {})) {
    const r = recOf(id, list?.[id]);
    if (!r || r.at !== all[id].at || r.sq !== all[id].sq) out[id] = all[id];
  }
  return out;
}
// what you paid for that somebody in this squad had already got (you both bought it before hearing from each other)
export function houseTwice(plates, all, { uid, code }) {
  if (!code) return [];
  const mine = myHouse(plates, { uid });
  return Object.keys(mine).filter((id) => mine[id].sq === code && all[id] && all[id].by !== uid && all[id].sq === code && all[id].at < mine[id].at);
}
// "a hot tub", "fishing rods"
export const aThing = (id) => {
  const n = (HOUSE_BY[id]?.n || '').toLowerCase();
  return /s$/.test(n) ? n : `${/^[aeiou]/.test(n) ? 'an' : 'a'} ${n}`;
};
// how it reads on the squad's wall
export const houseNews = (id) =>
  id === 'yard'
    ? { title: 'Unlocked the yard', summary: `It’s open for the whole squad, and there’s room for ${SQUAD_ROOM.yard} of you now` }
    : { title: `Got the squad ${aThing(id)}`, summary: `${HOUSE_BY[id]?.does || ''}. It’s in the Club`.replace(/\.\. /, '. ') };
