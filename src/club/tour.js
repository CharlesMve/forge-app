// ============================================================================
// THE TOUR of paying for things together: what it does, in what order, and where
// you are in it. Plain rules, no screens (those are components/ClubTour.jsx).
//
// Where you are isn't written down step by step: it follows from what's really
// happened (did you get the 400, are the 150 in). So however the app gets closed,
// it picks up in the right place, and nothing's handed out or put in twice.
//   plates.tut = { on: when it started, id: what the 150 are for, done: when it was over }
//   ledger: tut (the 400), c:<id>:tut (the 150)
// ============================================================================
import { HOUSE, chipLeft, houseBlock } from './house.js';

export const TOUR = { gift: 400, put: 150 };
// (with the yard open already: the most fun one that still needs that much, first)
const LIKED = ['tub', 'arcade', 'hoop', 'record', 'fire', 'grill', 'scope', 'rods', 'disc'];

// what the 150 go toward: the yard, or something else if you've got that. null: there's nothing left to get
export function tourTarget({ have, chips }, id = null) {
  const open = HOUSE.map((q) => q.id).filter((q) => !houseBlock(q, have, 1) && chipLeft(chips, q) > 0);
  if (!open.length) return null;
  if (id && open.includes(id)) return id;
  if (open.includes('yard')) return 'yard';
  return LIKED.find((q) => open.includes(q) && chipLeft(chips, q) >= TOUR.put) || open.sort((a, b) => chipLeft(chips, b) - chipLeft(chips, a))[0];
}
export const tourPaid = (ledger) => ledger?.tut !== undefined;
export const tourPutIn = (ledger) => Object.keys(ledger || {}).some((k) => k.startsWith('c:') && k.endsWith(':tut'));

// everything that's left of it
export function tourSteps({ ledger, target }) {
  const end = ['custom', 'club', 'bye'];
  if (tourPutIn(ledger)) return end;
  const gift = tourPaid(ledger) ? [] : ['gift'];
  return target === 'yard' ? [...gift, 'lock', 'put', 'in', ...end] : [...gift, 'custom', 'club', 'item', 'chip', 'put', 'in', 'bye'];
}
