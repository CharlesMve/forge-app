// ============================================================================
// WHAT THE SQUAD CAN ADD TO THE CLUB: the yard, and things to do in it (and in
// the bunk room). Everybody pays for them together: put in as much or as little
// as you like, and once a thing is paid for it's there for the whole squad, for
// good. (Or pay for all of it yourself.) Nothing that goes in the yard can be
// paid toward before the yard's open. Plain data and rules, no engine code.
//
// WHERE IT'S KEPT. What you put in is on your own ledger, one entry each time: c:<id>:<when> (−amount), with which squad
// it was for next to it (plates.puts). Everybody in the squad carries a copy of everybody's totals on their own member doc:
//   chips: { <id>: { <who>: { n: how much so far, at: last time, name, u: their account } } }
// and a copy of everything that's been paid off:
//   house: { <id>: { by: uid, name, at, sq: the squad it was bought in, g: 1 if it was paid for this way } }
// What the squad has is all of those put together. A total only ever grows, so the biggest one is the latest one. So it
// needs no connection to use, no doc of its own, and nothing goes missing when somebody leaves: what they put in stays.
// (<who> is the account you first put something in with (plates.pid). It's in your backup, so moving to a new phone, which is a
// new account, doesn't count you twice.)
//
// WHO KEEPS IT. Paid for by the squad: the squad. Paid for by one person, all of it: them too (it comes along to their next
// squad). What you put in while you were on your own comes along to the first squad you join.
//
// TOO MUCH. Two people can put in the last Plates before they've heard from each other. Whoever was last gets the extra
// back, and if somebody turns up who already owns the thing, everybody does (r:<id>:<squad> on the ledger).
// (h:<id> is from when one person paid for the whole thing.)
// ============================================================================
export const HOUSE = [
  {
    id: 'yard',
    n: 'The yard',
    price: 3750,
    where: 'yard',
    does: 'A lake, a dock, a lawn and a tent',
    gives: [
      ['wave', 'A lake to jump in', 'Cannonballs off the dock, and somewhere to sit and look at the water'],
      ['flag', 'A big lawn', 'Races to the far line and back, and naps in the sun'],
      ['tent', 'A tent that sleeps three', 'Your squad can grow from 9 people to 12'],
    ],
  },
  { id: 'disc', n: 'Frisbee', price: 210, where: 'yard', does: 'Toss it around on the lawn' },
  { id: 'rods', n: 'Fishing rods', price: 315, where: 'yard', does: 'Fish off the end of the dock' },
  { id: 'scope', n: 'Telescope', price: 455, where: 'yard', does: 'Look for planets after dark' },
  { id: 'hoop', n: 'Basketball hoop', price: 560, where: 'yard', does: 'Shoot around, and call your shots' },
  { id: 'fire', n: 'Campfire', price: 665, where: 'yard', does: 'Marshmallows, guitar and three logs to sit on' },
  { id: 'grill', n: 'Grill and cooler', price: 735, where: 'yard', does: 'Burgers for everybody, cold ones in the ice' },
  { id: 'tub', n: 'Hot tub', price: 1050, where: 'yard', does: 'Room for two after leg day' },
  { id: 'record', n: 'Record player', price: 420, where: 'house', does: 'Put one on and the room starts dancing' },
  { id: 'arcade', n: 'Arcade machine', price: 790, where: 'house', does: 'Play REPS and go for the high score' },
];
export const HOUSE_BY = Object.fromEntries(HOUSE.map((q) => [q.id, q]));
export const housePrice = (id) => HOUSE_BY[id]?.price || 0;
// how many people a squad can have: every bed, bunk, bag and couch in the house, and the tent once there's a yard
export const SQUAD_ROOM = { house: 9, yard: 12 };
export const roomFor = (have) => (hasHouse(have, 'yard') ? SQUAD_ROOM.yard : SQUAD_ROOM.house);
export const hasHouse = (have, id) => Boolean(have && have[id]);
export const houseSet = (have) => new Set(HOUSE.map((q) => q.id).filter((id) => hasHouse(have, id)));

// the least you can put in (unless there's less than that to go)
export const CHIP_MIN = 10;
// can you put something toward this right now? '' if so, otherwise why not: 'have', 'yard' (that comes first), 'short' (no Plates)
export function houseBlock(id, have, balance) {
  const q = HOUSE_BY[id];
  if (!q || hasHouse(have, id)) return 'have';
  if (q.where === 'yard' && id !== 'yard' && !hasHouse(have, 'yard')) return 'yard';
  return balance < 1 ? 'short' : '';
}

// ---------------------------------------------------------------- putting in
const num = (v) => Math.max(0, Math.round(Number(v) || 0));
const chipOf = (r) => (r && typeof r === 'object' && num(r.n) > 0 ? { n: num(r.n), at: num(r.at), name: String(r.name || '').slice(0, 24), u: String(r.u || '') } : null);
export const chipTotal = (chips, id) => Object.values(chips?.[id] || {}).reduce((s, c) => s + num(c?.n), 0);
export const chipLeft = (chips, id) => Math.max(0, housePrice(id) - chipTotal(chips, id));
// how far along it is, 0 to 1
export const chipShare = (chips, id) => Math.min(1, chipTotal(chips, id) / Math.max(1, housePrice(id)));
export const chipperId = (plates, uid = 'me') => String(plates?.pid || uid);
// what you've put in yourself, for this squad ('' = while you're on your own). (`base`: how much the squad already had from
// you, when that's more than this phone remembers: it was set up from an older backup)
export function myChips(plates, { uid = 'me', name = '', code = '' } = {}) {
  const out = {};
  const me = chipperId(plates, uid);
  const all = Object.keys(plates?.ledger || {})
    .filter((k) => k.startsWith('c:') && Number(plates.ledger[k]) < 0)
    .map((k) => ({ id: k.split(':')[1], n: -Number(plates.ledger[k]), ...plates.puts?.[k.slice(2)] }))
    .filter((e) => HOUSE_BY[e.id] && String(e.sq || '') === code)
    .sort((a, b) => num(a.at) - num(b.at));
  for (const e of all) out[e.id] = { [me]: { n: Math.max(num(out[e.id]?.[me].n), num(e.base)) + e.n, at: num(e.at), name, u: uid } };
  return out;
}
// everybody's copies put together (a total only grows: the biggest is the latest)
export function mergeChips(lists) {
  const out = {};
  for (const l of lists) {
    for (const id of Object.keys(l || {})) {
      if (!HOUSE_BY[id]) continue;
      for (const uid of Object.keys(l[id] || {})) {
        const c = chipOf(l[id][uid]);
        const was = out[id]?.[uid];
        if (c && (!was || c.n > was.n || (c.n === was.n && c.at > was.at))) (out[id] = out[id] || {})[uid] = { ...c, name: c.name || was?.name || '', u: c.u || was?.u || uid };
      }
    }
  }
  return out;
}
// what a copy hasn't got yet
export function chipsMissing(list, all) {
  const out = {};
  for (const id of Object.keys(all || {})) for (const uid of Object.keys(all[id])) if (num(list?.[id]?.[uid]?.n) < all[id][uid].n) (out[id] = out[id] || {})[uid] = all[id][uid];
  return out;
}
// who put in, most first
export const chippers = (chips, id) =>
  Object.entries(chips?.[id] || {})
    .map(([uid, c]) => ({ uid, ...c }))
    .sort((a, b) => b.n - a.n || a.at - b.at);
// everything the squad's chips have paid off, that isn't on anybody's list yet
export function paidOff(chips, have, code = '') {
  const out = {};
  for (const { id, price } of HOUSE) {
    if (hasHouse(have, id) || chipTotal(chips, id) < price) continue;
    const last = chippers(chips, id).sort((a, b) => b.at - a.at || (a.uid < b.uid ? -1 : 1))[0];
    out[id] = { by: last.u || last.uid, name: last.name, at: last.at || 1, sq: code, g: 1 };
  }
  return out;
}
// what you're owed: the part of what you put in that wasn't needed after all
export function owedBack({ chips, have, me: uid, code = '' }) {
  const out = {};
  for (const { id, price } of HOUSE) {
    const mine = num(chips?.[id]?.[uid]?.n);
    if (!mine) continue;
    const h = have?.[id];
    // (somebody already owns one: nobody has to pay for it)
    if (h && !(h.g && h.sq === code)) {
      out[id] = mine;
      continue;
    }
    let over = chipTotal(chips, id) - price;
    if (over <= 0) continue;
    for (const c of chippers(chips, id).sort((a, b) => b.at - a.at || (a.uid < b.uid ? -1 : 1))) {
      const back = Math.min(over, c.n);
      if (c.uid === uid && back > 0) out[id] = back;
      over -= back;
      if (over <= 0) break;
    }
  }
  return out;
}
export const backKey = (id, code) => `r:${id}:${code || 'me'}`;
// how many different things you've put something toward (or paid for)
export const chippedInto = (ledger) => new Set(Object.keys(ledger || {}).filter((k) => /^[ch]:/.test(k) && Number(ledger[k]) < 0).map((k) => k.split(':')[1])).size;
// three handy amounts, and everything that's left (or everything you've got)
export function chipAmounts(left, balance) {
  const most = Math.min(left, balance);
  const steps = left > 1200 ? [50, 150, 500] : left > 450 ? [25, 100, 250] : left > 150 ? [25, 50, 100] : [10, 25, 50];
  return { steps, most, all: balance >= left };
}

// ---------------------------------------------------------------- whose is it, and what does the squad have
const recOf = (id, r) => (HOUSE_BY[id] && r && typeof r === 'object' && Number(r.at) > 0 ? { by: String(r.by || ''), name: String(r.name || '').slice(0, 24), at: Number(r.at), sq: String(r.sq || ''), ...(r.g ? { g: 1 } : {}) } : null);
// (bought in this squad comes first, then the earliest: every phone picks the same one)
const before = (a, b, code) => {
  const ha = a.sq === code;
  const hb = b.sq === code;
  if (ha !== hb) return ha;
  return a.at !== b.at ? a.at < b.at : a.by < b.by;
};
// what you've paid for yourself, all of it
export function myHouse(plates, { uid = 'me', name = '' } = {}) {
  const out = {};
  for (const { id } of HOUSE) {
    const m = plates?.house?.[id] || {};
    if (!(Number(plates?.ledger?.[`h:${id}`]) < 0) && !m.own) continue;
    out[id] = { by: uid, name, at: Number(m.at) || 1, sq: String(m.sq || ''), ...(m.own ? { g: 1 } : {}) };
  }
  return out;
}
// everybody's lists put together
export function mergeHouse(lists, code = '') {
  const out = {};
  for (const l of lists) {
    for (const id of Object.keys(l || {})) {
      const r = recOf(id, l[id]);
      if (!r) continue;
      const was = out[id];
      if (!was || before(r, was, code)) out[id] = r;
      // (the same one, from somebody whose app didn't know the last bit yet)
      else if (r.g && !was.g && r.at === was.at && r.by === was.by) was.g = 1;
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
  return Object.keys(mine).filter((id) => Number(plates.ledger?.[`h:${id}`]) < 0 && mine[id].sq === code && all[id] && all[id].by !== uid && all[id].sq === code && all[id].at < mine[id].at);
}
// "a hot tub", "fishing rods"
export const aThing = (id) => {
  const n = (HOUSE_BY[id]?.n || '').toLowerCase();
  return /s$/.test(n) ? n : `${/^[aeiou]/.test(n) ? 'an' : 'a'} ${n}`;
};
const theThing = (id) => (id === 'yard' ? 'the yard' : `the ${HOUSE_BY[id]?.n.toLowerCase()}`);
export { theThing };
const list = (names) => (names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
// how it reads on the squad's wall. `names`: everybody else who put in
export const houseNews = (id, names = []) => {
  const does = id === 'yard' ? `It’s open for the whole squad, and there’s room for ${SQUAD_ROOM.yard} of you now` : `${HOUSE_BY[id]?.does || ''}. It’s in the Club`.replace(/\.\. /, '. ');
  if (names.length) return { title: `Put in the last Plates for ${theThing(id)}`, summary: `${does}. ${list(names.length > 4 ? [...names.slice(0, 3), `${names.length - 3} more`] : names)} chipped in too` };
  return id === 'yard' ? { title: 'Unlocked the yard', summary: does } : { title: `Got the squad ${aThing(id)}`, summary: does };
};
