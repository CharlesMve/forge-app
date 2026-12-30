/* The gym's moves (gymlifts.js draws them): how many pictures each one has, and how long each picture stays up. Their
   pictures are bigger than the everyday ones: a bar and a punch need the room. */
// (at the bag: which pictures are the moment a punch lands, and how hard)
const HITS = { 3: 0.7, 6: 0.8, 8: 1.3, 13: 1.2, 17: 1.1, 20: 1.4 };
const MOVES = {
  bench: { n: 12, per: 0.16 }, row: { n: 16, per: 0.125 }, pulldown: { n: 12, per: 0.17 }, swing: { n: 14, per: 0.095 }, pushup: { n: 12, per: 0.15 },
  bagL: { n: 24, per: 0.105, hits: HITS }, bagR: { n: 24, per: 0.105, hits: HITS }, sparL: { n: 16 }, sparR: { n: 16 },
};
AV.BIG = { W: 128, H: 104, AX: 64, AY: 90 };
AV.isBig = (pose) => pose.charCodeAt(1) === 58; // ('g:' + its name)
// Getting on, and (backwards) getting off again: 'bench+' starts with them standing next to the bench and ends where the
// move itself starts. yaw: which way they stand for it. at: how far from the machine's own spot they're standing
// rest: the pictures a move can be left at; turn: it can go backwards to get to one
const ON = {
  bench: { n: 14, per: 0.095, yaw: 90, at: [24, 3], rest: [0], turn: 1 }, row: { n: 13, per: 0.095, yaw: 90, at: [0, 11], rest: [0] }, pulldown: { n: 13, per: 0.095, yaw: 90, at: [-2, 12], rest: [0], turn: 1 },
  bagL: { n: 9, per: 0.085, yaw: -72, rest: [0, 1, 5, 10, 11, 15, 22, 23] }, bagR: { n: 9, per: 0.085, yaw: 72, rest: [0, 1, 5, 10, 11, 15, 22, 23] },
  sparL: { n: 9, per: 0.085, yaw: -72, rest: [0, 1] }, sparR: { n: 9, per: 0.085, yaw: 72, rest: [0, 1] }, swing: { n: 9, per: 0.09, yaw: 72, rest: [0] }, pushup: { n: 10, per: 0.09, yaw: 90, rest: [0], turn: 1 },
};
for (const k of Object.keys(ON)) { MOVES[k].on = ON[k]; MOVES[k + '+'] = { n: ON[k].n }; }
for (const k of Object.keys(MOVES)) AV.FRAMES['g:' + k] = MOVES[k].n;
if (typeof module !== 'undefined') module.exports = MOVES;
