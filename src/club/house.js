// ============================================================================
// WHAT OPENS UP IN THE CLUB: the yard, and things to do in it and in the house.
// Every workout anybody in the squad does counts toward the same number, and each
// thing opens by itself when the squad gets there. (On your own, it's your own.)
// Plain data and rules, no engine code.
//
// WHERE IT'S KEPT. How many each of you has done since joining is on your member
// doc (`did`: see lib/squads.js). What's open is written down there too, by everybody:
//   house: { <id>: { at: when it opened, sq: the squad it's in, n: how many workouts that was } }
// so once it's open it stays open, whatever happens to the number after that.
//
// (It used to be paid for with Plates. What had been paid off stays open for that
// squad, and everybody got back exactly what they'd put in: refundOf.)
// ============================================================================
export const HOUSE = [
  { id: 'record', n: 'Record player', at: 25, where: 'house', does: 'Put one on and the room starts dancing' },
  { id: 'arcade', n: 'Arcade machine', at: 50, where: 'house', does: 'Play REPS and go for the high score' },
  {
    id: 'yard',
    n: 'The yard',
    at: 100,
    where: 'yard',
    does: 'A lake, a dock, a lawn and a tent',
    gives: [
      ['wave', 'A lake to jump in', 'Cannonballs off the dock, and somewhere to sit and look at the water'],
      ['flag', 'A big lawn', 'Races to the far line and back, and naps in the sun'],
      ['tent', 'A tent that sleeps three', 'Your squad can grow from 9 people to 12'],
    ],
  },
  { id: 'disc', n: 'Frisbee', at: 105, where: 'yard', does: 'Toss it around on the lawn' },
  { id: 'rods', n: 'Fishing rods', at: 115, where: 'yard', does: 'Fish off the end of the dock' },
  { id: 'hoop', n: 'Basketball hoop', at: 125, where: 'yard', does: 'Shoot around, and call your shots' },
  { id: 'fire', n: 'Campfire', at: 135, where: 'yard', does: 'Marshmallows, guitar and three logs to sit on' },
  { id: 'grill', n: 'Grill and cooler', at: 145, where: 'yard', does: 'Burgers for everybody, cold ones in the ice' },
  { id: 'scope', n: 'Telescope', at: 155, where: 'yard', does: 'Look for planets after dark' },
  { id: 'tub', n: 'Hot tub', at: 170, where: 'yard', does: 'Room for two after leg day' },
];
export const HOUSE_BY = Object.fromEntries(HOUSE.map((q) => [q.id, q]));
export const opensAt = (id) => HOUSE_BY[id]?.at || 0;
// how many people a squad can have: every bed, bunk, bag and couch in the house, and the tent once there's a yard
export const SQUAD_ROOM = { house: 9, yard: 12 };
export const hasHouse = (have, id) => Boolean(have && have[id]);
export const roomFor = (have) => (hasHouse(have, 'yard') ? SQUAD_ROOM.yard : SQUAD_ROOM.house);
export const houseSet = (have) => new Set(HOUSE.map((q) => q.id).filter((id) => hasHouse(have, id)));
// what's next, and how many workouts away it is (null: it's all open)
export const nextUp = (have, total) => {
  const q = HOUSE.find((x) => !hasHouse(have, x.id));
  return q ? { ...q, left: Math.max(0, q.at - total) } : null;
};

// ---------------------------------------------------------------- what's open
const recOf = (id, r) => (HOUSE_BY[id] && r && typeof r === 'object' && Number(r.at) > 0 ? { at: Number(r.at), sq: String(r.sq || ''), ...(Number(r.n) > 0 ? { n: Number(r.n) } : {}) } : null);
// everybody's lists put together (whoever wrote it down first: every phone picks the same one)
export function mergeHouse(lists) {
  const out = {};
  for (const l of lists)
    for (const id of Object.keys(l || {})) {
      const r = recOf(id, l[id]);
      if (r && (!out[id] || r.at < out[id].at)) out[id] = r;
    }
  return out;
}
// what a list is still missing (or has a later story about)
export function houseMissing(list, all) {
  const out = {};
  for (const id of Object.keys(all || {})) if (recOf(id, list?.[id])?.at !== all[id].at) out[id] = all[id];
  return out;
}
// what the number has opened that nobody's written down yet
export function openedBy(total, have, code = '', now = Date.now()) {
  const out = {};
  for (const q of HOUSE) if (total >= q.at && !hasHouse(have, q.id)) out[q.id] = { at: now, sq: code, n: q.at };
  return out;
}
// from when it was paid for: what one of you bought outright stays open in the squad it was bought in
export function boughtFor(plates, code = '', first = false) {
  const out = {};
  for (const { id } of HOUSE) {
    const m = plates?.house?.[id] || {};
    if (!(Number(plates?.ledger?.[`h:${id}`]) < 0) && !m.own) continue;
    if (String(m.sq || '') === code || first) out[id] = { at: Number(m.at) || 1, sq: code };
  }
  return out;
}
// every Plate you ever put into it, less what had already come back
export const refundOf = (ledger) => Math.max(0, -Math.round(Object.entries(ledger || {}).reduce((a, [k, v]) => (/^[chr]:/.test(k) ? a + (Number(v) || 0) : a), 0)));
export const BACK = 'rf:house'; // (where it is on the ledger)

// ---------------------------------------------------------------- in words
const theThing = (id) => (id === 'yard' ? 'the yard' : `the ${HOUSE_BY[id]?.n.toLowerCase()}`);
export { theThing };
export const listWords = (names) => (names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
// how it reads on the squad's wall, under whoever's workout did it
export const houseNews = (ids) => {
  const last = HOUSE_BY[ids[ids.length - 1]];
  const yard = `There’s a lake, a lawn, and room for ${SQUAD_ROOM.yard} of you now`;
  const said = `That’s ${last.at} workouts between all of you.`;
  // (a squad that had done plenty already gets a lot of it at once)
  if (ids.length > 3) return { title: ids.includes('yard') ? `Unlocked the yard and ${ids.length - 1} more things` : `Unlocked ${ids.length} things for the Club`, summary: `${said} ${ids.includes('yard') ? yard : 'Go and have a look'}.` };
  return { title: `Unlocked ${listWords(ids.map(theThing))}`, summary: `${said} ${last.id === 'yard' ? yard : last.does}.` };
};
