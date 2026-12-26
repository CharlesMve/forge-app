// ============================================================================
// THE CLUB: the pixel-art clubhouse, ported from the standalone Club page.
// One view for the whole app life: the engine boots the first time the tab
// opens and the clubhouse keeps living (state, sprites, camera) between
// visits. It only draws while the tab is on screen and the app is visible.
//
// The app feeds it real data (setData): who's in the squad, their saved
// avatars and gains, who's training right now, finished workouts and PRs,
// and the squad's trash talk, which walks over and gets said out loud.
// Until you've made your avatar the house is grayed out behind a prompt.
// The Customize sheet doubles as the shop: pieces you haven't unlocked can
// be tried on, then unlocked with Plates.
// ============================================================================
import { boot } from '../../club-engine/engine.gen.js';
import { cleanAvatar, fitOf, FIT_KEYS, MAX_FITS } from './clubData.js';
import { noted, putOn, wayOf, hatOn, eyesOn, hatColOf, hairOn } from './colours.js';
import { lockedIn, ownedOnly, priceOf, itemsIn } from './shop.js';
import { PLATE_SVG } from './plateIcon.js';
import { flyCoins, bump } from './coinFx.js';
import { HouseUI } from './HouseUI.js';
import { SQUAD_ROOM } from './house.js';
import { triggerHaptic, playCoin, playTone, playPurr } from '../lib/feedback.js';
import './club.css';

// where the Customize sheet goes: over everything (the app), or inside something (a phone drawn on a page)
let LAYER = null;
export const setClubLayer = (el) => {
  LAYER = el;
};

// ---------------------------------------------------------------- engine
let ENGINE = null;
export function clubEngine() {
  if (!ENGINE) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    ENGINE = boot();
    ENGINE.bootMs = typeof performance !== 'undefined' ? Math.round(performance.now() - t0) : 0;
  }
  return ENGINE;
}

// Places in the house, one per person (where they start, and where they sleep): you and up to eleven more, then
// Marcus, who's always around and sleeps on the futon he rolls out in the gym. Beds fill up in this order: the two
// beds, the four bunks, the sleeping bag, the couch, and only when all of that's taken, the tent
const MARCUS = 'marcus';
const SLOTS = [
  { x: 262, y: 176, sleep: 'bed0' },
  { x: 226, y: 190, sleep: 'bed2' },
  { x: 452, y: 172, sleep: 'bed1' },
  { x: 96, y: 182, sleep: 'bed5' },
  { x: 700, y: 172, sleep: 'bed4' },
  { x: -70, y: 178, sleep: 'bed3' },
  { x: 610, y: 182, sleep: 'bag' },
  { x: 312, y: 186, sleep: 'couch1' },
  { x: 800, y: 184, sleep: 'couch0' },
  { x: 20, y: 190, sleep: 'bed6' },
  { x: 400, y: 188, sleep: 'bed7' },
  { x: 860, y: 170, sleep: 'bed8' },
  { x: 200, y: 192, sleep: 'mat' },
];
const HIS = SLOTS.length - 1; // (Marcus's place)

// Marcus, the coach. He lives here whoever else moves in
export const RESIDENT = { id: MARCUS, name: 'Marcus', color: '#ef4444', cfg: { gender: 'm', build: 2, skin: 'light', hair: 'buzz', hairColor: '#b5622d', top: 'tank', topColor: '#22252f', bottom: 'shorts', bottomColor: '#7f1d1d', shoeColor: '#f4f4f6', accent: '#ef4444', expr: 'mean', shoe: 'court', shoeWay: 1, acc: { hat: 'headband', bandCol: 2, chain: true, watch: true } } };
export const DEFAULT_ME = { gender: 'm', build: 1, skin: 'brown', hair: 'crop', hairColor: '#2c1f1f', top: 'tee', topColor: '#dde0e8', bottom: 'shorts', bottomColor: '#30364a', shoeColor: '#3b82f6', accent: '#3b82f6', expr: 'smile', shoe: 'low', shoeWay: 6, acc: { wrist: true, bandCol: 3 } };

const KINDS = [
  { id: 'nudge', label: 'Nudge', emoji: '👉', a: '#22D3EE', b: '#3B82F6' },
  { id: 'flex', label: 'Flex', emoji: '💪', a: '#FBBF24', b: '#F97316' },
  { id: 'taunt', label: 'Taunt', emoji: '😈', a: '#A855F7', b: '#E11D48' },
  { id: 'mock', label: 'Roast', emoji: '🤡', a: '#A3E635', b: '#10B981' },
  { id: 'glaze', label: 'Glaze', emoji: '🍩', a: '#F9A8D4', b: '#C084FC' },
];
const KIND = Object.fromEntries(KINDS.map((k) => [k.id, k]));
const TAGS = { nudge: 'nudged', flex: 'flexed on', taunt: 'taunted', mock: 'roasted', glaze: 'glazed' };
const KIND_COL = { nudge: '#3B82F6', flex: '#F97316', taunt: '#A855F7', mock: '#10B981', glaze: '#F472B6', train: '#3B82F6', gain: '#22C55E', loss: '#EF4444', pr: '#F5C542', night: '#6366F1', day: '#F59E0B', cat: '#F0994A', info: '#71717A' };
const SVG = (inner, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24">${inner}</svg>`;
const SUN = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>';
const MOON = '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>';
const SUNSET = '<path d="M12 10V2"/><path d="m4.93 10.93 1.41 1.41"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="m19.07 10.93-1.41 1.41"/><path d="M22 22H2"/><path d="m16 6-4 4-4-4"/><path d="M16 18a4 4 0 0 0-8 0"/>';
const SUNRISE = '<path d="M12 2v8"/><path d="m4.93 10.93 1.41 1.41"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="m19.07 10.93-1.41 1.41"/><path d="M22 22H2"/><path d="m8 6 4-4 4 4"/><path d="M16 18a4 4 0 0 0-8 0"/>';
const X_ICON = '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>';
const EXPAND = '<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>';
const SHRINK = '<path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="M14 10l7-7"/><path d="M3 21l7-7"/>';
const LOCK = '<rect width="16" height="11" x="4" y="11" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>';
const PLUS = '<path d="M12 5v14"/><path d="M5 12h14"/>';
const CHECK = '<path d="m5 12.5 4.5 4.5L19 7.5"/>';
const DOTS = '<path d="M5 12h.01"/><path d="M12 12h.01"/><path d="M19 12h.01"/>';
const DICE = '<rect width="16" height="16" x="4" y="4" rx="3.5"/><path d="M9 9h.01"/><path d="M15 9h.01"/><path d="M12 12h.01"/><path d="M9 15h.01"/><path d="M15 15h.01"/>';
const SHIRT = '<path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/>';
const ICON = {
  Hair: '<circle cx="6" cy="6" r="3"/><path d="M8.12 8.12 12 12"/><path d="M20 4 8.12 15.88"/><circle cx="6" cy="18" r="3"/><path d="M14.8 14.8 20 20"/>',
  Face: '<circle cx="12" cy="12" r="9.5"/><path d="M8 14.5s1.5 2 4 2 4-2 4-2"/><path d="M9 9.5h.01M15 9.5h.01"/>',
  Top: SHIRT,
  Jacket: '<path d="M8.5 2.5 4 4.5 2.5 12l2.5.8V21h14v-8.2l2.5-.8L20 4.5l-4.5-2"/><path d="M8.5 2.5c.8 1.8 2 2.7 3.5 2.7s2.7-.9 3.5-2.7"/><path d="M12 5.2V21"/><path d="M8 14h2M14 14h2"/>',
  Bottoms: '<path d="M6 2.5h12l1.2 19h-5.4L12 10l-1.8 11.5H4.8z"/><path d="M6.2 6h11.6"/>',
  Shoes: '<path d="M2.5 18.5h19v.5a1.5 1.5 0 0 1-1.5 1.5h-16A1.5 1.5 0 0 1 2.5 19z"/><path d="M2.5 18.5V8.5l5 1 1.5 3h3.5l6.3 2.2a3.2 3.2 0 0 1 2.7 3.3"/><path d="M10 12.5l1-2M13 13l1-2"/>',
  Outfits: '<path d="M12 9V8.2c0-1.1 2.2-1.4 2.2-3.3A2.2 2.2 0 0 0 9.9 4.3"/><path d="M12 9 2.9 16.1c-1.1.9-.5 2.6.9 2.6h16.4c1.4 0 2-1.7.9-2.6z"/>',
  Club: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9v11.5h14V9"/><path d="M10 20.5v-6h4v6"/>',
  Extras: '<path d="M3.5 15.5a8.5 8 0 0 1 17 0z"/><path d="M3.5 15.5h17.5c.5 1.6-.6 2.5-2 2.5H9"/><path d="M12 7.5v1"/>',
};
const CATS = ['Hair', 'Face', 'Top', 'Jacket', 'Bottoms', 'Shoes', 'Extras', 'Outfits', 'Club'];
const HAIRC = ['#17110f', '#2c1f1f', '#5a3825', '#8a4a26', '#b5622d', '#e8c170', '#d9d4cc', '#3b82f6', '#ec4899'];
const HAIRC_NAMES = { '#3b82f6': 'Blue dye', '#ec4899': 'Pink dye' };
const SKINS = ['pale', 'light', 'tan', 'brown', 'deep'];
// (the categories go A to Z; the styles inside each one keep their own order)
const HAIR_GROUPS = [['Braids & twists', [['rows', 'Cornrows'], ['swirls', 'Swirl rows'], ['twists', 'Twists'], ['boho', 'Boho braids'], ['spacebuns', 'Space buns'], ['beadloops', 'Beaded braids'], ['pigtwists', 'Pigtail twists']]], ['Curls & coils', [['curly', 'Curly'], ['ringlets', 'Ringlets'], ['afro', 'Afro']]], ['Locs', [['freeform', 'Freeforms'], ['locs2', 'Locs'], ['locs', 'Long locs']]], ['Long', [['ponytail', 'Ponytail'], ['bun', 'Bun'], ['long', 'Long']]], ['Short', [['buzz', 'Buzz'], ['crop', 'Crop'], ['fade', 'Skin fade']]], ['Straight & wavy', [['curtains', 'Middle part'], ['fringe', 'Messy fringe'], ['sidepart', 'Side part'], ['flow', 'Flow'], ['mullet', 'Mullet'], ['swept', 'Swept curls']]]];
const BIG_HAIR = ['afro', 'locs', 'locs2', 'curly', 'fade', 'twists', 'freeform', 'ringlets', 'swept', 'swirls', 'boho', 'spacebuns', 'beadloops', 'pigtwists', 'curtains', 'fringe', 'sidepart', 'flow', 'mullet'];
// (these need the whole width, and hang to the chest)
const WIDE_HAIR = ['ringlets', 'curly', 'boho', 'spacebuns', 'beadloops', 'pigtwists', 'swirls'];
const GIRL_HAIR = ['ponytail', 'bun', 'long', 'boho', 'spacebuns', 'beadloops', 'pigtwists']; // what the dice leaves out for guys (anyone can pick them)
const TOP_GROUPS = [['Tees', ['tee', 'graphic', 'boxy', 'babytee']], ['Jerseys & polos', ['jersey', 'polo']], ['Hoodies', ['hoodie', 'boxhood', 'crophood']], ['Long sleeves & shirts', ['pin', 'knit', 'plaid']], ['Tanks', ['tank', 'crop']]];
const OUTER_GROUPS = [['Leather & fur', ['varsity', 'trapper', 'flight', 'studs', 'fur']], ['Sporty', ['zipcrop', 'bomber', 'wind']], ['Workwear', ['work', 'denim']]];
const BOTTOM_GROUPS = [['Denim', ['baggy', 'straight', 'jorts']], ['Cargo', ['cargo', 'para']], ['Sweats & track', ['sweats', 'barrel', 'wind']], ['Gym', ['shorts', 'leggings']]];
// what the dice takes off (the colours of these stay as you left them)
const OFF_KEYS = ['hat', 'eyes', 'ears', 'nose', 'nring', 'brow', 'beads', 'rings', 'cross', 'pearls', 'watch', 'chain', 'belt', 'phones', 'bag'];
// a shoe picture onto a canvas, pixel for pixel
const drawShot = (cv, s) => {
  cv.width = s.w;
  cv.height = s.h;
  const g = cv.getContext('2d');
  s.px.forEach((c, i) => {
    if (!c) return;
    g.fillStyle = c;
    g.fillRect(i % s.w, Math.floor(i / s.w), 1, 1);
  });
};
const SHOE_GROUPS = [['Sneakers', ['low', 'varsity', 'deck', 'retro', 'runner', 'slipon']], ['High-tops', ['skatehi', 'canvas', 'court']], ['Boots & shoes', ['boots', 'leather']], ['Clogs & slides', ['clogs', 'slides']]];
const J8 = [['chain', 'Cuban chain', [8, 20, 28, 28]], ['cross', 'Cross', [8, 20, 28, 28]], ['beads', 'Beads', [8, 20, 28, 28]], ['pearls', 'Pearls', [8, 20, 28, 28]], ['rings', 'Rings', [3, 36, 20, 20]], ['watch', 'Watch', [3, 36, 20, 20]]];
// piercings: the crop shows the part of the face they're in
const PIERCE = [['nose', 'Nose stud', [14, 14, 16, 16]], ['nring', 'Nose ring', [14, 14, 16, 16]], ['brow', 'Eyebrow', [14, 11, 16, 16]], ['studs', 'Ear studs', [8, 10, 28, 28]], ['hoops', 'Hoops', [8, 10, 28, 28]]];
// facial hair (guys)
const BEARDS = [[null, 'None'], ['stubble', 'Stubble'], ['mustache', 'Mustache'], ['goatee', 'Goatee'], ['full', 'Full beard']];
const FACE = [8, 7, 28, 28], CHIN = [10, 11, 24, 24], HEAD = [6, 4, 32, 32], BIGHEAD = [4, 1, 36, 36], WIDEHEAD = [1, 1, 42, 42];
// the crop a face icon uses (the same for everyone, so faces line up next to each other)
export const FACE_CROP = { x: 4, y: 1, w: 36, h: 36 };

export const buildName = (b) => (b < 0.55 ? 'Skinny' : b < 1.0 ? 'Lean' : b < 1.45 ? 'Fit' : b < 1.8 ? 'Buff' : 'Jacked');
// One spelling per look (same keys, same order, no empty extras): the sprite cache is keyed by it,
// so the same outfit written two ways would otherwise be drawn twice
const BEADED = ['spacebuns', 'beadloops', 'swirls'];
const canon = (cfg) => {
  const { build, ...rest } = cfg || {};
  const c = cleanAvatar(rest) || rest;
  // (settings that don't show in this outfit: a number with nothing to print it on, a hood that's down)
  if (!c.hoodUp) delete c.hoodUp;
  if (!BEADED.includes(c.hair)) delete c.bead;
  if (c.hair !== 'pigtwists') delete c.tie;
  if (c.gender === 'f') delete c.beard;
  if (!c.beard) delete c.beardColor;
  if (!c.slit) delete c.slit;
  if (c.top !== 'jersey' && c.outer !== 'varsity') delete c.num;
  if (!c.outer || c.outer === 'none') delete c.outerOpen;
  return build === undefined ? c : { ...c, build };
};
export const canonLook = canon;
// everything an outfit decides, cleared: what a saved one doesn't mention comes off
const blankFit = () => ({ ...Object.fromEntries(FIT_KEYS.map((k) => [k, null])), outer: 'none', acc: {} });
// your own look also remembers the colours of the pieces you're not wearing (never part of a picture, so not in canon)
const lookOf = (cfg) => {
  const { build, ...rest } = cfg || {};
  void build;
  return cleanAvatar(rest, true) || rest;
};
const sameJSON = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isNightHour = (d) => d.getHours() >= 23 || d.getHours() < 6;
// the rooms behind the "create your avatar" prompt: which room, and the sky (0 day .. 1 night)
const GATE_SCENES = [
  { room: 3, tw: 0 },
  { room: 1, tw: 0 },
  { room: -1, tw: 0.26 },
  { room: 3, tw: 0.42 },
  { room: 0, tw: 0.92 },
  { room: 4, tw: 1 },
];
// ---- the sun: today's sunrise and sunset (roughly: 40° north, in your time zone), so the sky outside turns
// gold, pink and purple at the real time for the time of year
export function sunTimes(d) {
  const rad = Math.PI / 180;
  const N = Math.floor((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 0)) / 864e5);
  const lat = 40 * rad, decl = 23.44 * rad * Math.sin((2 * Math.PI * (284 + N)) / 365);
  const cosH = (Math.sin(-0.833 * rad) - Math.sin(lat) * Math.sin(decl)) / (Math.cos(lat) * Math.cos(decl));
  const half = ((Math.acos(Math.max(-1, Math.min(1, cosH))) / rad) / 15) * 60;
  // summer time moves the clock's noon an hour later
  const jan = new Date(d.getFullYear(), 0, 1).getTimezoneOffset(), jul = new Date(d.getFullYear(), 6, 1).getTimezoneOffset();
  const noon = 12 * 60 + (d.getTimezoneOffset() < Math.max(jan, jul) ? 60 : 0);
  return { rise: noon - half, set: noon + half };
}
// how far the sky is from day (0) to night (1): dawn runs from 45 min before sunrise to 30 after, dusk from
// 50 min before sunset (golden hour) to 45 after (the last purple)
export function skyAt(d) {
  const m = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
  const { rise, set } = sunTimes(d);
  const lin = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a)));
  return m < (rise + set) / 2 ? 1 - lin(rise - 45, rise + 30, m) : lin(set - 50, set + 45, m);
}
// how close to lined up with a room (in rooms) the view has to be for it to lock in
const SNAP = 0.3;
// "Today", "Yesterday", "Monday", then the date
const dayText = (d, now = new Date()) => {
  const n = Math.round((new Date(now).setHours(12, 0, 0, 0) - new Date(d).setHours(12, 0, 0, 0)) / 86400000);
  if (n <= 0) return 'Today';
  if (n === 1) return 'Yesterday';
  if (n < 7) return d.toLocaleDateString('en-US', { weekday: 'long' });
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) });
};
// when somebody last had the app open: [what, the finer detail, are they in it right now]
export const seenText = ({ seenAt = 0, here = false, live = null }, now = Date.now()) => {
  const ago = (now - seenAt) / 60000;
  if (live?.active || (here && ago < 6)) return ['Now', '', true];
  if (!seenAt) return ['Not lately', ''];
  const at = new Date(seenAt);
  const clock = at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (ago < 2) return ['Just now', ''];
  if (ago < 60) return [`${Math.floor(ago)} min ago`, clock];
  const day = dayText(at, new Date(now));
  return [ago < 12 * 60 ? `${Math.floor(ago / 60)}h ago` : day, day === 'Today' || ago < 12 * 60 ? clock : ago < 7 * 1440 ? clock : ''];
};
// Customize: full screen or a sheet, the way you left it
const BIG_KEY = 'forge_customize_full_v1';
const readBig = () => {
  try {
    return localStorage.getItem(BIG_KEY) === '1';
  } catch {
    return false;
  }
};
const agoText = (s) => (s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`);
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
// keep a said line short enough for a speech bubble
const bubbleLine = (t, n = 120) => {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[,.;:!?-]+$/, '')}…`;
};
// which station a workout goes to
const stationFor = (name = '') => {
  const n = String(name).toLowerCase();
  if (/run|cardio|hiit|condition|tread|bike|row|sprint|mile/.test(n)) return 'tread';
  if (/leg|lower|squat|glute|quad|hamstring|full/.test(n)) return 'squat';
  if (/push|pull|upper|arm|chest|back|shoulder|bicep|tricep|curl/.test(n)) return 'curl';
  return ['squat', 'curl', 'tread'][Math.abs([...n].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)) % 3];
};
const fmtN = (n) => Math.round(n).toLocaleString('en-US');
const SEEN_KEY = 'forge_club_seen_g';
const readSeen = () => {
  try {
    const v = Number(localStorage.getItem(SEEN_KEY));
    return Number.isFinite(v) && localStorage.getItem(SEEN_KEY) !== null ? v : null;
  } catch {
    return null;
  }
};
const writeSeen = (v) => {
  try {
    localStorage.setItem(SEEN_KEY, String(Math.round(v * 1000) / 1000));
  } catch {
    /* private mode */
  }
};
// trash talk that's already been acted out in the clubhouse (so opening the app again doesn't replay it)
const PLAYED_KEY = 'forge_club_played';
const readPlayed = () => {
  try {
    const v = JSON.parse(localStorage.getItem(PLAYED_KEY) || '[]');
    return new Set(Array.isArray(v) ? v : []);
  } catch {
    return new Set();
  }
};
const addPlayed = (ids) => {
  try {
    localStorage.setItem(PLAYED_KEY, JSON.stringify([...readPlayed(), ...ids].slice(-120)));
  } catch {
    /* private mode */
  }
};
// how fresh trash talk has to be to get acted out when the clubhouse opens
const TALK_FRESH_MS = 15 * 60 * 1000;
// conversations you've already heard (so they don't come round again too soon)
const SAID_KEY = 'forge_club_said';
const SAID = {
  load() {
    try {
      const v = JSON.parse(localStorage.getItem(SAID_KEY) || '[]');
      return Array.isArray(v) ? v.filter((x) => typeof x === 'string').slice(-220) : [];
    } catch {
      return [];
    }
  },
  save(ids) {
    try {
      localStorage.setItem(SAID_KEY, JSON.stringify(ids));
    } catch {
      /* private mode */
    }
  },
};
// what the club regulars get up to when you're not in a squad
const REG_WORKOUTS = ['Leg Day', 'Push Day', 'Pull Day', 'Upper', 'Conditioning', 'Arms', 'Full Body'];

// A face for the squad: your avatar's head (and hair, hat...), as a small PNG
export function faceOf(cfg) {
  const look = cleanAvatar(cfg);
  if (!look) return Promise.resolve(null);
  const { CLUB } = clubEngine();
  const c = canon({ ...look, build: 1 });
  return new Promise((resolve) => {
    let done = false;
    const t = setTimeout(() => {
      if (!done) {
        done = true;
        resolve(null);
      }
    }, 6000);
    // (ahead of the tiles waiting to be drawn: your look isn't saved until its face is)
    const ready = (img) => {
      if (done) return;
      done = true;
      clearTimeout(t);
      try {
        const cv = document.createElement('canvas');
        cv.width = FACE_CROP.w;
        cv.height = FACE_CROP.h;
        const g = cv.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.drawImage(img, FACE_CROP.x, FACE_CROP.y, FACE_CROP.w, FACE_CROP.h, 0, 0, FACE_CROP.w, FACE_CROP.h);
        resolve(cv.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    CLUB.when(c, 'idle', 0, { face: 'normal', yaw: 0 }, ready, true);
  });
}

// ============================================================================
export class ClubView {
  constructor() {
    const E = clubEngine();
    this.E = E;
    const t0 = performance.now();
    this.reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.attached = false;
    this.sheetHosted = false; // the Customize sheet on its own (onboarding)
    this.inView = true;
    this.raf = 0;
    this.pausedAt = 0;
    this.SCALE = 2;
    this.viewW = E.WORLD.RW;
    this.viewH = E.WORLD.H;
    this.camY = 0;
    this.full = false;
    this.cat = 'Hair';
    this.onSave = null;
    this.onCreate = null;
    this.onBuy = null;
    this.onChip = null; // (id, how much) → { n, done } or null
    this.house = new HouseUI(this);
    this.onStatus = null;
    this.onOpenSheet = null;
    this.onFull = null;
    this.data = null;
    this.slotOf = {};
    this.seen = new Set();
    this.seeded = false;
    this.prevById = {};
    this.liveEndTimers = {};
    this.autoNight = null;
    this.statusText = '';
    this.saveTimer = 0;
    this.light = false;
    this.sound = true;
    this.hasAvatar = false;
    // your look: `look` is what the studio shows (it can include a piece you're trying on),
    // `owned` is the same look with only what you own (what's saved and what the squad sees)
    this.look = canon(DEFAULT_ME);
    delete this.look.build;
    this.ownedLook = this.look;
    this.tryOn = null;
    this.myBuild = 0.6;
    this.wallet = { balance: 0, owned: new Set(), started: false };
    this.mode = 'edit';
    this.studio = { yaw: 0, auto: true, drag: null, last: null, t0: 0, flexUntil: 0 };
    this.nextAmbient = 40 + Math.random() * 30;
    this.build();
    // start empty: the cast arrives with the first setData
    this.club = E.CLUB.create([], { clock: () => new Date(), logs: [], pr: [], memory: SAID, unit: () => this.data?.unit, have: [] });
    this.club.sfx = (k) => this.sfx(k);
    this.ren = E.CLUB.makeRenderer(this.club);
    this.club.on(() => this.renderFeed(true));
    this.camX = E.WORLD.RW; // open on the gym
    this.camV = 0;
    this.camTarget = null;
    this.userHold = 0;
    this.loop = this.loop.bind(this);
    this.onVis = () => {
      if (document.visibilityState === 'visible') this.kick();
    };
    this.onResize = () => this.sizeWorld();
    this.onKey = (e) => {
      if (e.key === 'Escape' && this.full && !this.sheet.classList.contains('on')) this.exitFull();
    };
    this.setupMs = Math.round(performance.now() - t0);
  }

  // ---------------------------------------------------------------- DOM
  build() {
    const E = this.E;
    const root = document.createElement('div');
    root.className = 'club';
    root.innerHTML = `
      <div class="world-slot">
        <div class="world">
          <canvas class="wc"></canvas>
          <div class="bubbles"></div>
          <div class="zones">${E.WORLD.ZONES.map((z) => `<button class="zone cglass" data-z="${z.id}"><i></i>${z.id === 'yard' ? SVG(LOCK, 'i zlk') : ''}${z.label}</button>`).join('')}</div>
          <button class="fullbtn cglass" aria-label="Full screen">${SVG(EXPAND)}</button>
          <div class="who cglass">
            <canvas width="28" height="28"></canvas>
            <div style="min-width:0"><div class="n"></div><div class="s"></div><div class="bar"><i></i></div><div class="g"></div></div>
            <button class="x" aria-label="Close">${SVG(X_ICON)}</button>
            <div class="when"><div class="w-train"><small>Last workout</small><b></b><em></em></div><div class="w-seen"><small>Last online</small><b></b><em></em></div></div>
          </div>
          <div class="timechip cglass">${SVG('')}<span></span></div>
          <button class="dress">${SVG(SHIRT)}Customize</button>
          <div class="gate-show" aria-hidden="true"></div>
          <div class="gate" aria-hidden="true">
            <div class="gate-card cglass" role="dialog" aria-label="Create your avatar">
              <canvas class="gate-av" width="44" height="66"></canvas>
              <b>Your spot is waiting</b>
              <p>Create your avatar to move into the Club.</p>
              <button class="gate-go">Create avatar</button>
            </div>
          </div>
          <div class="world-wait" aria-hidden="true"><i></i><i></i><i></i></div>
        </div>
      </div>
      <div class="qslot"></div>
      <div class="sect"><h3>In the club</h3><span class="clk"></span></div>
      <div class="feed"></div>
      <p class="note" hidden></p>`;
    this.root = root;
    const $ = (s) => root.querySelector(s);
    this.worldSlot = $('.world-slot');
    this.worldEl = $('.world');
    this.cv = $('.wc');
    this.vg = this.cv.getContext('2d');
    this.mid = document.createElement('canvas');
    this.mg = this.mid.getContext('2d');
    this.layer = $('.bubbles');
    this.whoEl = $('.who');
    this.timechip = $('.timechip');
    this.dressBtn = $('.dress');
    this.fullBtn = $('.fullbtn');
    this.gateEl = $('.gate');
    this.gateAv = $('.gate-av');
    this.feedEl = $('.feed');
    this.clkEl = $('.clk');
    this.noteEl = $('.note');
    this.waitEl = $('.world-wait');
    this.gateShow = $('.gate-show');
    this.qslot = $('.qslot');
    this.bubbleEls = {};
    this.feedSig = '';
    this.whoId = null;

    // full screen lives on <body> (above the tab bar); the card keeps its place meanwhile
    this.fullHost = document.createElement('div');
    this.fullHost.className = 'club club-full';

    // sheet (lives on <body> while attached)
    const sh = document.createElement('div');
    sh.className = 'club-sheet';
    sh.innerHTML = `
      <div class="shade"></div>
      <section class="sheet" aria-label="Customize" role="dialog" aria-modal="true">
        <div class="sheet-top"><div class="grab"></div><div class="sheet-h"><h2 class="ttl">Customize</h2><div class="sh-r"><span class="bal" aria-label="Plates">${PLATE_SVG}<b>0</b></span><button class="cglass big" aria-label="Full screen">${SVG(EXPAND)}</button><button class="cglass done" aria-label="Done">${SVG(X_ICON)}</button></div></div></div>
        <div class="studio">
          <div class="ped"></div>
          <canvas class="studio-c" width="44" height="66"></canvas>
          <div class="crown-fx" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
          <div class="bodypick cglass"><button data-g="m">Guy</button><button data-g="f">Girl</button></div>
          <div class="gains cglass"><b>Average</b><div class="bar"><i></i></div><em>Train to grow it</em></div>
          <button class="dice cglass" aria-label="Shuffle a look">${SVG(DICE)}</button>
          <button class="spin cglass">💪 Flex</button>
          <div class="unlocked" aria-hidden="true"><span>Unlocked!</span></div>
        </div>
        <div class="cats">${CATS.map((c) => `<button class="cat" data-c="${c}">${SVG(ICON[c])}<span>${c}</span></button>`).join('')}</div>
        <div class="opts"></div>
        <div class="buybar" aria-live="polite">
          <div class="bb-t"><span class="bb-k">Trying on</span><b class="bb-n"></b></div>
          <button class="bb-go"><span class="bb-l">Unlock</span><span class="bb-p">${PLATE_SVG}<b></b></span></button>
          <button class="bb-buy" hidden><span class="bb-l">Buy</span><span class="bb-p">${PLATE_SVG}<b></b></span></button>
        </div>
        <div class="cta"><button class="cta-go">Enter the Club</button></div>
      </section>`;
    this.sheetRoot = sh;
    this.sheet = sh.querySelector('.sheet');
    this.shade = sh.querySelector('.shade');
    this.optsEl = sh.querySelector('.opts');
    this.studioC = sh.querySelector('.studio-c');
    this.sg = this.studioC.getContext('2d');
    this.studioC.width = E.AV.W;
    this.studioC.height = E.AV.H;
    this.balEl = sh.querySelector('.bal');
    this.buyBar = sh.querySelector('.buybar');
    this.ctaBtn = sh.querySelector('.cta-go');
    this.unlockedEl = sh.querySelector('.unlocked');
    this.gateAv.width = E.AV.W;
    this.gateAv.height = E.AV.H;
    this.house.build();
    this.wire();
  }

  wire() {
    const E = this.E;
    const root = this.root;
    root.querySelector('.zones').addEventListener('click', (e) => {
      const b = e.target.closest('.zone');
      if (!b) return;
      const z = E.WORLD.ZONES.find((q) => q.id === b.dataset.z);
      // the bedroom and the yard are two screens wide: the nearest one first, and tapping again goes to the other
      const { RW } = E.WORLD;
      const mid = this.camX + this.viewW / 2;
      const at = z.stops.findIndex((x) => mid >= x && mid < x + RW);
      if (z.id === 'yard' && this.house.locked) {
        this.camTarget = this.house.camMax();
        this.userHold = this.club.S.t + 8;
        this.kick();
        return;
      }
      const to = at >= 0 ? z.stops[(at + 1) % z.stops.length] : [...z.stops].sort((p, q) => Math.abs(p + RW / 2 - mid) - Math.abs(q + RW / 2 - mid))[0];
      this.camTarget = this.full ? to + RW / 2 - this.viewW / 2 : to;
      this.userHold = this.club.S.t + 6;
    });
    // drag to look around, tap someone to see what they're up to
    const w = this.worldEl;
    w.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || this.gated) return;
      const now = performance.now();
      this.drag = { x: e.clientX, y: e.clientY, cam: this.camX, moved: 0, lastX: e.clientX, lastT: now, id: e.pointerId };
      this.camV = 0;
    });
    w.addEventListener('pointermove', (e) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.captured) {
        // let a mostly-vertical swipe scroll the page instead (full screen keeps every gesture)
        if (!this.full && Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
          this.drag = null;
          return;
        }
        if (Math.abs(dx) < 6) return;
        d.captured = true;
        try {
          w.setPointerCapture(e.pointerId);
        } catch {
          /* fine */
        }
        w.classList.add('drag');
      }
      d.moved = Math.max(d.moved, Math.abs(dx), Math.abs(dy));
      this.lockFeel = true;
      this.camX = Math.max(this.E.WORLD.X0, this.house.stretch(d.cam - dx / this.SCALE));
      this.userHold = this.club.S.t + 6;
      this.camTarget = null;
      const now = performance.now();
      this.camV = (-(e.clientX - d.lastX) / this.SCALE / Math.max(1, now - d.lastT)) * 1000;
      d.lastX = e.clientX;
      d.lastT = now;
      this.kick();
    });
    const endDrag = (e) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      w.classList.remove('drag');
      if (!d.captured) {
        if (e.type === 'pointerup') this.tap(e);
        this.camV = 0;
      } else if (this.full) {
        // full screen: glide on a little, no snapping to rooms
        this.camTarget = this.clampCam(this.camX + Math.max(-140, Math.min(140, this.camV * 0.28)));
        this.camV = 0;
      } else {
        // glide to where the swipe was heading, then the soft lock: mostly in one room, it clicks into that room;
        // anywhere in between, it stays right where you left it
        const v = Math.abs(this.camV) < 30 ? 0 : this.camV;
        this.camTarget = this.softLock(this.clampCam(this.camX + Math.max(-150, Math.min(150, v * 0.3))));
        this.camV = 0;
      }
      this.drag = null;
    };
    w.addEventListener('pointerup', endDrag);
    w.addEventListener('pointercancel', endDrag);
    this.whoEl.querySelector('.x').addEventListener('click', () => this.hideWho());
    this.dressBtn.addEventListener('click', () => this.openSheet());
    this.fullBtn.addEventListener('click', () => (this.full ? this.exitFull() : this.enterFull()));
    root.querySelector('.gate-go').addEventListener('click', () => {
      triggerHaptic(10);
      this.openSheet({ mode: 'create' });
    });
    // sheet
    const sh = this.sheetRoot;
    sh.querySelector('.done').addEventListener('click', () => this.closeSheet());
    this.shade.addEventListener('click', () => {
      if (this.house.pop.classList.contains('on')) this.house.closePop();
      else this.closeSheet();
    });
    sh.querySelector('.cats').addEventListener('click', (e) => {
      const b = e.target.closest('.cat');
      if (!b) return;
      this.cat = b.dataset.c;
      this.drawOpts();
      this.optsEl.scrollTop = 0;
      this.syncBuyBar();
    });
    sh.querySelector('.bodypick').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const g = b.dataset.g;
      const c = this.look;
      if (!c || c.gender === g) return;
      // switching body keeps the outfit (every piece fits everyone); only the hair default changes
      const patch = g === 'f' ? { gender: 'f', hair: c.hair === 'crop' || c.hair === 'buzz' ? 'ponytail' : c.hair } : { gender: 'm', hair: ['ponytail', 'bun', 'long'].includes(c.hair) ? 'crop' : c.hair };
      this.setMe(patch);
    });
    sh.querySelector('.spin').addEventListener('click', () => {
      this.studio.flexUntil = performance.now() + 3800;
      this.studio.flexT0 = 0;
      this.kick();
    });
    sh.querySelector('.dice').addEventListener('click', () => {
      triggerHaptic(8);
      this.shuffleLook();
    });
    this.buyBar.querySelector('.bb-go').addEventListener('click', () => this.buyTry());
    this.buyBar.querySelector('.bb-buy').addEventListener('click', (e) => this.house.buyAll(e.currentTarget));
    this.ctaBtn.addEventListener('click', () => this.finishCreate());
    const box = sh.querySelector('.studio');
    box.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button')) return;
      this.studio.drag = { x: e.clientX, yaw: this.studio.yaw };
      this.studio.auto = false;
      try {
        box.setPointerCapture(e.pointerId);
      } catch {
        /* fine */
      }
    });
    box.addEventListener('pointermove', (e) => {
      if (!this.studio.drag) return;
      this.studio.yaw = this.studio.drag.yaw - (e.clientX - this.studio.drag.x) * 1.4;
    });
    const endStudio = () => {
      this.studio.drag = null;
    };
    box.addEventListener('pointerup', endStudio);
    box.addEventListener('pointercancel', endStudio);
    this.wireSheet(sh);
  }

  // ---------------------------------------------------------------- the sheet's height: a sheet, or the whole screen
  // The button switches; so does its top bar (drag up for the whole screen, down for the sheet, down again to close).
  // It opens the way you left it.
  wireSheet(sh) {
    const bar = sh.querySelector('.sheet-top');
    const el = this.sheet;
    this.bigBtn = sh.querySelector('.big');
    this.bigBtn.addEventListener('click', () => {
      triggerHaptic(8);
      this.setBig(!this.big);
    });
    let d = null;
    bar.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || (e.pointerType === 'mouse' && e.button !== 0)) return;
      clearTimeout(this.bigT);
      d = { y: e.clientY, h: el.offsetHeight, at: e.timeStamp, last: e.clientY, v: 0, max: innerHeight, moved: false };
      try {
        bar.setPointerCapture(e.pointerId);
      } catch {
        /* the pointer's already gone */
      }
    });
    bar.addEventListener('pointermove', (e) => {
      if (!d) return;
      const dy = e.clientY - d.y;
      if (!d.moved && Math.abs(dy) < 6) return;
      d.moved = true;
      const dt = Math.max(1, e.timeStamp - d.at);
      d.v = d.v * 0.4 + ((e.clientY - d.last) / dt) * 0.6;
      d.last = e.clientY;
      d.at = e.timeStamp;
      el.classList.add('drag');
      // up makes it taller; down slides the sheet away, or brings the whole screen back down
      if (this.big || dy < 0) {
        el.style.height = `${Math.min(d.max, Math.max(260, d.h - dy))}px`;
        el.style.transform = '';
      } else {
        el.style.height = '';
        el.style.transform = `translateY(${dy}px)`;
      }
    });
    const end = (e) => {
      if (!d) return;
      const { y, v, moved } = d;
      const dy = e.type === 'pointercancel' ? 0 : e.clientY - y;
      const flick = e.timeStamp - d.at < 90 ? v : 0;
      d = null;
      if (!moved) return;
      el.classList.remove('drag');
      if (this.big ? dy > 90 || flick > 0.5 : dy < -60 || flick < -0.45) {
        triggerHaptic(8);
        this.setBig(!this.big);
      } else if (!this.big && (dy > 110 || flick > 0.6)) {
        el.style.transform = '';
        this.closeSheet();
      } else {
        el.style.transform = '';
        this.settleSheet(el.offsetHeight);
      }
    };
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
    // full screen: going down the options, you step back a little so more of them fit
    this.optsEl = sh.querySelector('.opts');
    this.optsEl.addEventListener('scroll', () => this.slimStudio(), { passive: true });
    this.setBig(readBig(), false);
  }

  setBig(on, animate = true) {
    const from = this.sheet.offsetHeight;
    this.big = on;
    this.sheet.classList.toggle('big', on);
    this.bigBtn.innerHTML = SVG(on ? SHRINK : EXPAND);
    this.bigBtn.setAttribute('aria-label', on ? 'Smaller' : 'Full screen');
    if (animate) {
      this.settleSheet(from);
      try {
        localStorage.setItem(BIG_KEY, on ? '1' : '0');
      } catch {
        /* private mode: it just opens as a sheet next time */
      }
    }
    this.slimStudio();
  }

  // glide from the height it has now to the one it should have
  settleSheet(from) {
    const el = this.sheet;
    clearTimeout(this.bigT);
    el.style.transition = 'none';
    el.style.height = '';
    el.style.transform = '';
    const to = el.offsetHeight;
    if (!to || Math.abs(to - from) < 2) {
      el.style.transition = '';
      return;
    }
    el.style.height = `${from}px`;
    void el.offsetHeight;
    el.style.transition = '';
    el.style.height = `${to}px`;
    this.bigT = setTimeout(() => (el.style.height = ''), 460);
  }

  slimStudio() {
    const o = this.optsEl;
    const slim = this.sheet.classList.contains('slim');
    // (only when there's enough below to scroll through once it has: otherwise it would flip back and forth)
    const want = this.big && (slim ? o.scrollTop > 2 : o.scrollTop > 26 && o.scrollHeight - o.clientHeight > 150);
    if (want !== slim) this.sheet.classList.toggle('slim', want);
  }

  // ---------------------------------------------------------------- attach / detach
  attach(host) {
    if (this.attached && this.root.parentNode === host) return;
    host.appendChild(this.root);
    (LAYER || document.body).appendChild(this.sheetRoot);
    this.attached = true;
    addEventListener('resize', this.onResize);
    addEventListener('keydown', this.onKey);
    document.addEventListener('visibilitychange', this.onVis);
    if (typeof IntersectionObserver === 'function') {
      this.io = new IntersectionObserver((entries) => {
        this.inView = entries.some((en) => en.isIntersecting);
        if (this.inView) {
          this.kick();
          if (this.house.waiting.length) setTimeout(() => this.house.settle(), 400);
        }
      });
      this.io.observe(this.worldEl);
    }
    this.sizeWorld();
    // time away: move the feed's "ago" clocks on by the time the tab was hidden
    if (this.pausedAt) {
      const away = (Date.now() - this.pausedAt) / 1000;
      if (away > 1) this.club.S.logs.forEach((l) => (l.at -= away));
      this.pausedAt = 0;
    }
    this.syncNight(true);
    this.syncSky(true);
    this.renderFeed(true);
    this.drawGateAvatar();
    if (this.statusText) this.onStatus?.(this.statusText);
    this.last = performance.now();
    this.kick();
    setTimeout(() => this.house.settle(), 900);
  }

  // on another tab: the picture stays, nothing moves
  setAsleep(on) {
    if (this.asleep === on) return;
    this.asleep = on;
    if (on) return;
    this.kick();
    // (somebody bought something while you were on another tab)
    setTimeout(() => this.house.settle(), 500);
  }
  detach() {
    if (!this.attached) return;
    if (this.full) this.exitFull(true);
    this.closeSheet(true);
    this.hideWho();
    this.attached = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    removeEventListener('resize', this.onResize);
    removeEventListener('keydown', this.onKey);
    document.removeEventListener('visibilitychange', this.onVis);
    this.io?.disconnect();
    this.io = null;
    this.root.remove();
    if (!this.sheetHosted) this.sheetRoot.remove();
    this.pausedAt = Date.now();
    this.flushSave();
  }

  setTheme({ accent, soft, muted, fg, light }) {
    for (const el of [this.root, this.sheetRoot, this.fullHost]) {
      el.style.setProperty('--accent', accent);
      el.style.setProperty('--accent-soft', soft);
      el.style.setProperty('--accent-muted', muted);
      el.style.setProperty('--accent-fg', fg);
    }
    this.light = Boolean(light);
    this.sheetRoot.classList.toggle('light', this.light);
  }

  kick() {
    if (!this.raf && (this.attached || this.sheetHosted)) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  // ---------------------------------------------------------------- data from the app
  // d: { me: { cfg, build, color, live, lastWorkoutAt, lastPR }, hasAvatar, cast: [{ id, name, cfg, build, color, live,
  //      lastWorkoutAt, lastPR }], ambient: [ids the clubhouse runs itself], feed, myUid, pr, race, note, sound }
  setData(d) {
    const club = this.club;
    const S = club.S;
    const first = !this.data;
    const wasGated = this.data ? !this.data.hasAvatar : null;
    this.data = d;
    this.sound = d.sound !== false;
    this.myBuild = Number(d.me?.build) || 0.6;
    this.hasAvatar = Boolean(d.hasAvatar);
    // your look: from the app, unless you're in the middle of changing it
    const editing = this.sheet.classList.contains('on');
    if (d.me?.cfg && !editing) {
      const c = lookOf(d.me.cfg);
      if (!sameJSON(c, this.ownedLook) || this.tryOn) {
        this.look = c;
        this.ownedLook = c;
        this.tryOn = null;
        this.markSaved(c);
      }
    } else if (!d.me?.cfg && !this.hasAvatar && !editing && d.me?.draft && !this.draftSet) {
      // no avatar yet: the studio starts from a basic look in your colour
      const c = lookOf(d.me.draft);
      this.look = c;
      this.ownedLook = c;
      this.draftSet = true;
    }
    // ---- who's here: add, update, remove (each keeps a stable place in the loft)
    const me = this.hasAvatar ? [{ ...d.me, id: 'you', name: 'You', cfg: canon(this.ownedLook) }] : [];
    // (Marcus always has his place; the squad has as many as there are beds)
    const his = (d.cast || []).filter((c) => c.id === MARCUS);
    const want = [...[...me, ...(d.cast || []).filter((c) => c.id !== MARCUS)].slice(0, this.house.locked ? SQUAD_ROOM.house : SQUAD_ROOM.yard), ...his];
    const ids = new Set(want.map((c) => c.id));
    for (const a of [...club.agents]) {
      if (!ids.has(a.id)) {
        club.removeAgent(a.id);
        delete this.slotOf[a.id];
        delete this.prevById[a.id];
        if (this.whoId === a.id) this.hideWho();
      }
    }
    const used = new Set(Object.values(this.slotOf));
    let arrived = null;
    for (const c of want) {
      if (this.slotOf[c.id] === undefined) {
        const k = c.id === 'you' ? 0 : c.id === MARCUS && !used.has(HIS) ? HIS : SLOTS.map((_, i) => (i + 1) % SLOTS.length).find((i) => !used.has(i) && i !== HIS) ?? HIS;
        this.slotOf[c.id] = k;
        used.add(k);
      }
      const slot = SLOTS[this.slotOf[c.id]];
      const cfg = canon({ ...c.cfg, build: c.build });
      let a = club.byId[c.id];
      if (!a) {
        a = club.addAgent({ id: c.id, name: c.name, color: c.color, x: slot.x, y: slot.y, sleep: slot.sleep, cfg });
        this.prevById[c.id] = { build: c.build, lastWorkoutAt: c.lastWorkoutAt || null, prAt: c.lastPR?.at || null, live: false };
        // arriving in the middle of the night: already asleep
        if (S.night > 0.5 && !(c.live && c.live.active)) club.sleepNow(c.id);
        if (!first) this.feedSig = '';
        if (c.id === 'you' && wasGated === true) arrived = c.id;
      } else {
        a.name = c.name;
        a.color = c.color;
        // a new look (they changed it in Customize): swap it in, keeping their current gains
        const { build: _b, ...look } = cfg;
        const { build: _a, ...cur } = canon(a.cfg);
        if (!sameJSON(look, cur) && !(c.id === 'you' && editing)) {
          club.setCfg(c.id, look, c.id !== 'you');
          this.refreshFaces();
        }
      }
    }
    // ---- what they've been up to, for them to talk about
    for (const c of want) if (c.facts) club.setFacts(c.id, c.facts);
    // ---- events: live training, finished workouts, PRs, lost gains
    for (const c of want) this.reconcile(c, first || c.id === arrived);
    if (arrived) this.welcomeIn(arrived);
    // ---- the gym screen: weekly race and the PR board
    club.setRace(d.race || null);
    if (d.pr) club.setPR(d.pr);
    // ---- trash talk out loud, and the feed's history the first time
    this.feedEvents(d.feed || []);
    this.clkEl.textContent = '';
    if (d.note) {
      this.noteEl.hidden = false;
      this.noteEl.textContent = d.note;
    } else this.noteEl.hidden = true;
    this.setGated(!this.hasAvatar);
    if (first) this.warm();
    this.kick();
  }

  // What you can wear: what you've unlocked. Before Plates are set up (offline on update day), whatever
  // you're already wearing counts as yours (it will be, once they start)
  ownedSet() {
    if (this.wallet.started || this.mode === 'onboard') return this.wallet.owned;
    return new Set([...this.wallet.owned, ...itemsIn(this.data?.me?.cfg || null)]);
  }

  // the tent comes with the yard: anybody who had a spot in it gets one in the house while there isn't one
  placeEveryone() {
    const beds = this.house.locked ? SQUAD_ROOM.house : SQUAD_ROOM.yard;
    const used = new Set(Object.values(this.slotOf));
    for (const [id, k] of Object.entries(this.slotOf)) {
      if (k < beds || k === HIS) continue;
      const to = SLOTS.findIndex((_, i) => i < beds && !used.has(i));
      if (to < 0) continue;
      used.delete(k);
      used.add(to);
      this.slotOf[id] = to;
      const a = this.club.byId[id];
      if (a) a.sleepSpot = SLOTS[to].sleep;
    }
  }

  // Plates: your balance and what you've unlocked
  setWallet({ balance = 0, owned = new Set(), started = false } = {}) {
    const prev = this.wallet.balance;
    this.wallet = { balance, owned: owned instanceof Set ? owned : new Set(owned), started };
    this.setBalance(prev, balance);
    if (this.house.pop.classList.contains('on')) this.house.fillPop();
    if (this.sheet.classList.contains('on')) {
      // something you were trying on may be yours now (bought on another phone)
      if (this.tryOn && this.wallet.owned.has(this.tryOn)) this.tryOn = null;
      this.drawOpts();
      this.syncBuyBar();
    }
  }

  setBalance(from, to) {
    const b = this.balEl.querySelector('b');
    cancelAnimationFrame(this.balRaf);
    if (from === to || this.reduce || !this.sheet.classList.contains('on')) {
      b.textContent = fmtN(to);
      return;
    }
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 650);
      const e = 1 - Math.pow(1 - k, 3);
      b.textContent = fmtN(from + (to - from) * e);
      if (k < 1) this.balRaf = requestAnimationFrame(step);
    };
    this.balRaf = requestAnimationFrame(step);
  }

  reconcile(c, first) {
    const club = this.club;
    const a = club.byId[c.id];
    if (!a) return;
    const prev = this.prevById[c.id] || {};
    const fresh = (iso) => iso && Date.now() - new Date(iso).getTime() < 20 * 60 * 1000;
    // finished a workout since we last looked (and it's recent): +GAINS, or the PR ceremony
    const newFinish = c.lastWorkoutAt && c.lastWorkoutAt !== prev.lastWorkoutAt && (!prev.lastWorkoutAt || new Date(c.lastWorkoutAt) > new Date(prev.lastWorkoutAt));
    const newPR = c.lastPR?.at && c.lastPR.at !== prev.prAt;
    let handledBuild = false;
    if (!first && newFinish && fresh(c.lastWorkoutAt)) {
      clearTimeout(this.liveEndTimers[c.id]);
      const prSame = newPR && Math.abs(new Date(c.lastPR.at) - new Date(c.lastWorkoutAt)) < 5 * 60 * 1000;
      if (this.club.S.night > 0.5 && !a.training) {
        club.setBuild(c.id, c.build);
      } else if (prSame) {
        club.pr(c.id, c.lastPR.board, c.lastPR.short || '', c.build);
      } else {
        club.finish(c.id, c.build);
      }
      handledBuild = true;
    }
    // training right now
    const liveOn = Boolean(c.live && c.live.active);
    if (liveOn && !a.training) {
      club.train(c.id, stationFor(c.live.name), Infinity, first, c.live.name || '', Number(c.live.startedAt) || 0);
    } else if (!liveOn && prev.live && a.training && !handledBuild) {
      // stopped without a saved workout (yet): give the save a moment to land, else just stop
      clearTimeout(this.liveEndTimers[c.id]);
      this.liveEndTimers[c.id] = setTimeout(() => {
        const b = club.byId[c.id];
        if (b && b.training) club.stand(c.id);
      }, 25000);
    }
    // your gains since you last looked at the clubhouse (a workout done elsewhere, or days missed)
    if (first && c.id === 'you') {
      const seen = readSeen();
      if (seen !== null && Math.abs(seen - c.build) > 0.004 && !liveOn) {
        club.setBuild('you', seen);
        this.awayPending = true;
        setTimeout(() => {
          this.awayPending = false;
          const b = club.byId.you;
          if (!b) return;
          // where your gains are now (a sync may have moved them meanwhile)
          const to = this.prevById.you?.build ?? c.build;
          if (b.training || b.morph) {
            b.morph = { from: b.build, to, t0: club.S.t, dur: 1.2 };
            return;
          }
          if (club.S.night > 0.5 || b.state === 'sleep') club.setBuild('you', to);
          else if (to < b.build - 0.004) club.skip('you', to);
          else if (to > b.build + 0.004) club.finish('you', to);
        }, 1400);
        handledBuild = true;
      } else club.setBuild(c.id, c.build);
      writeSeen(c.build);
    }
    // gains moved without a workout: a missed day (shrink), or a sync (just settle)
    if (!handledBuild && !(c.id === 'you' && this.awayPending) && Math.abs(c.build - a.build) > 0.004 && !a.morph) {
      if (first || prev.build === undefined) club.setBuild(c.id, c.build);
      else if (c.build < prev.build - 0.006 && club.S.night < 0.5 && a.state !== 'sleep' && !a.training) club.skip(c.id, c.build);
      else a.morph = { from: a.build, to: c.build, t0: club.S.t, dur: 1.2 };
    }
    if (c.id === 'you' && !first) writeSeen(c.build);
    this.prevById[c.id] = { build: c.build, lastWorkoutAt: c.lastWorkoutAt || prev.lastWorkoutAt || null, prAt: c.lastPR?.at || prev.prAt || null, live: liveOn };
  }

  // the test page's slider: these are their gains now (nobody mourns a slider)
  tryBuild(id, v) {
    const a = this.club.byId[id];
    if (!a) return;
    a.morph = null;
    this.club.setBuild(id, v);
    a.cfg.build = Math.round(v * 20) / 20;
    this.prevById[id] = { ...(this.prevById[id] || {}), build: v };
    if (id === 'you') this.myBuild = v;
    this.kick();
  }

  // you just made your avatar: you move in
  welcomeIn(id) {
    const a = this.club.byId[id];
    if (!a) return;
    this.camTarget = this.roomCam(this.E.WORLD.roomAt(a.x) * this.E.WORLD.RW);
    this.userHold = this.club.S.t + 5;
    setTimeout(() => {
      if (this.club.byId[id]) this.club.arrive(id);
      if (this.sound) playTone(1046.5, 0.12, 'triangle', 0.1);
    }, 420);
  }

  feedEvents(items) {
    const S = this.club.S;
    const idOf = (uid) => (uid && uid === this.data.myUid ? 'you' : uid);
    const name = (uid, fallback) => {
      if (uid && uid === this.data.myUid) return 'You';
      const a = this.club.byId[idOf(uid)];
      if (a) return a.id === 'you' ? 'You' : a.name;
      return String(fallback || 'Someone').split(' ')[0];
    };
    const talkish = (f) => (f.type === 'talk' || f.type === 'nudge') && KIND[f.type === 'nudge' ? 'nudge' : f.mode];
    // both people have to be in the clubhouse (someone without an avatar isn't there to talk, or be talked to)
    const present = (f) => Boolean(this.club.byId[idOf(f.uid)] && f.toUid && this.club.byId[idOf(f.toUid)]);
    // said in the last few minutes and not acted out yet: it still happens, even if you sent it from another tab
    const played = readPlayed();
    const due = (f) => talkish(f) && present(f) && !played.has(f.id) && Date.now() - new Date(f.createdAt || 0).getTime() < TALK_FRESH_MS;
    // said just now, but one of them isn't in the clubhouse (yet: the squad's list can load after its feed): look
    // again next time instead of counting it as seen
    const early = (f) => talkish(f) && !present(f) && Date.now() - new Date(f.createdAt || 0).getTime() < TALK_FRESH_MS;
    // the first time the squad's feed shows up, the latest few things in it become the clubhouse's history
    if (!this.seeded) {
      if (!items.length || (this.hasAvatar && !this.club.byId.you)) return;
      this.seeded = true;
      items.forEach((f) => !early(f) && this.seen.add(f.id));
      const nowS = S.t;
      const logs = [];
      for (const f of items.slice(0, 20)) {
        const at = nowS - Math.max(0, (Date.now() - new Date(f.createdAt || 0).getTime()) / 1000);
        if (f.type === 'workout') {
          const w = String(f.title || '').replace(/^Finished\s+/, '') || 'a workout';
          logs.push({ text: `${name(f.uid, f.userName)} finished ${w}${f.prsCount ? ' · PR' : ''}`, kind: f.prsCount ? 'pr' : 'gain', who: this.club.byId[idOf(f.uid)] ? idOf(f.uid) : null, at });
        } else if (talkish(f) && present(f) && !due(f)) {
          const mode = f.type === 'nudge' ? 'nudge' : f.mode;
          const to = name(f.toUid, f.toName);
          logs.push({ text: `${name(f.uid, f.userName)} ${TAGS[mode]} ${to === 'You' ? 'you' : to}`, kind: mode, who: idOf(f.uid), at });
        }
        if (logs.length >= 6) break;
      }
      S.logs = logs.sort((p, q) => q.at - p.at);
      this.renderFeed(true);
      this.playTalk(items.filter(due), idOf);
      return;
    }
    const fresh = items.filter((f) => !this.seen.has(f.id) && !early(f));
    fresh.forEach((f) => this.seen.add(f.id));
    this.playTalk(fresh.filter(due), idOf);
  }

  // trash talk that just happened: they walk right up to the person it's for and say it. The clubhouse plays them
  // one at a time, in the order they were sent (a pile of them: just the latest few)
  playTalk(list, idOf) {
    if (!list.length) return;
    addPlayed(list.map((f) => f.id));
    [...list]
      .sort((p, q) => new Date(p.createdAt || 0) - new Date(q.createdAt || 0))
      .slice(-4)
      .forEach((f) => this.club.talk(f.type === 'nudge' ? 'nudge' : f.mode, idOf(f.uid), idOf(f.toUid), bubbleLine(f.text || f.summary || '')));
  }

  // the club regulars live their lives: a workout now and then, some trash talk between them
  ambientTick() {
    const ids = this.data?.ambient || [];
    const S = this.club.S;
    // lights out: the regulars wrap up and head to bed (real people training at night keep going)
    if (S.night > 0.5) {
      for (const id of ids) if (this.club.byId[id]?.training && !this.club.byId[id].talking) this.club.stand(id);
      return;
    }
    if (!ids.length || S.t < this.nextAmbient) return;
    this.nextAmbient = S.t + 70 + Math.random() * 90;
    const club = this.club;
    const free = (a) => a && !a.training && a.state !== 'sleep' && !a.partner && a.state !== 'walk' && !a.talking;
    const regs = ids.map((id) => club.byId[id]).filter(free);
    if (!regs.length) return;
    const r = Math.random();
    if (r < 0.55 && !club.agents.some((a) => a.training && ids.includes(a.id) && a.trainAt)) {
      const a = rnd(regs);
      const name = rnd(REG_WORKOUTS);
      club.train(a.id, stationFor(name), 45 + Math.random() * 60, false, name);
      a._fakeGains = true;
    } else if (r < 0.85 && !club.talkQueue()) {
      const from = rnd(regs);
      const others = club.agents.filter((o) => o !== from && o.state !== 'sleep' && !o.training && !o.talking);
      if (!others.length) return;
      const to = others.find((o) => o.id === 'you' && Math.random() < 0.3) || rnd(others);
      club.talk(rnd(['flex', 'taunt', 'mock', 'glaze', 'nudge']), from.id, to.id);
    }
  }

  // warm the sprite cache in the background with the walks and turns we'll need first
  warm() {
    const { CLUB } = this.E;
    for (const a of this.club.agents) {
      for (const yaw of [72, -72, 0, 36, -36, 126, -126, 180]) for (let f = 0; f < 6; f++) CLUB.want(a.cfg, 'walk', f, { face: 'normal', yaw });
      for (const yaw of [0, 18, -18, 36, -36, 54, -54]) CLUB.want(a.cfg, 'idle', 0, { face: 'normal', yaw });
    }
  }

  // ---------------------------------------------------------------- gate (no avatar yet)
  setGated(on) {
    const was = this.gated;
    this.gated = on;
    if (!on) setTimeout(() => this.house.settle(), 1400);
    this.worldEl.classList.toggle('gated', on);
    this.gateEl.setAttribute('aria-hidden', on ? 'false' : 'true');
    if (on && this.full) this.exitFull(true);
    if (on) this.hideWho();
    if (on !== was) {
      if (on) {
        this.drawGateAvatar();
        this.scheduleGateShow();
      } else if (was) {
        this.gateTimers?.forEach(clearTimeout);
        this.gateTimers = [];
        // the house opens up
        this.worldEl.classList.add('opening');
        setTimeout(() => this.worldEl.classList.remove('opening'), 900);
      }
    }
  }

  // Behind the prompt: stills of the house, a room at a time (the gym at noon, the bedroom at golden hour, the
  // kitchen, the gym at sunset, lamps on at night), slowly drifting and fading into each other. Drawn once (and
  // again a moment later, once everyone's sprites are in), so nothing renders live back there.
  scheduleGateShow() {
    this.gateTimers?.forEach(clearTimeout);
    this.gateTimers = [60, 1600, 4500].map((ms) => setTimeout(() => this.buildGateShow(), ms));
  }

  buildGateShow() {
    if (!this.gated) return;
    const { WORLD } = this.E;
    if (!WORLD.isReady()) {
      this.gateTimers.push(setTimeout(() => this.buildGateShow(), 300));
      return;
    }
    const S = this.club.S;
    const keep = { tw: S.tw, twT: S.twT, nightT: S.nightT };
    const RW = WORLD.RW;
    const w = RW + 44;
    // (no yard in the pictures if there isn't one yet)
    const urls = GATE_SCENES.map((sc) => (sc.room > 2 && this.house.locked ? { room: 2, tw: sc.tw } : sc)).map((sc) => {
      S.tw = S.twT = sc.tw;
      S.nightT = 0;
      const x0 = Math.max(WORLD.X0, Math.min(WORLD.X1 - w, sc.room * RW - 22));
      const buf = this.ren.frame([x0, x0 + w]);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = WORLD.H;
      c.getContext('2d').drawImage(buf, x0 - WORLD.X0, 0, w, WORLD.H, 0, 0, w, WORLD.H);
      return c.toDataURL('image/png');
    });
    Object.assign(S, keep);
    const box = this.gateShow;
    if (box.children.length !== urls.length) box.innerHTML = urls.map((u, i) => `<img alt="" draggable="false" style="--i:${i}" src="${u}">`).join('');
    else [...box.children].forEach((im, i) => (im.src = urls[i]));
    if (!this.shown) {
      this.shown = true;
      this.waitEl.classList.add('gone');
    }
  }

  drawGateAvatar() {
    if (!this.gated) return;
    const c = this.gateAv;
    const cfg = canon({ ...this.look, build: this.myBuild });
    this.E.CLUB.when(cfg, 'idle', 0, { face: 'normal', yaw: 0, light: 0 }, (img) => {
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      g.imageSmoothingEnabled = false;
      // a silhouette until it's made
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = 'rgba(255,255,255,0.9)';
      g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'source-over';
    });
  }

  // ---------------------------------------------------------------- world
  sizeWorld() {
    const { WORLD } = this.E;
    let w;
    let h;
    if (this.full) {
      const vv = window.visualViewport;
      w = Math.round(vv?.width || innerWidth);
      h = Math.round(vv?.height || innerHeight);
      // cover the screen: tall phones see part of a room and drag around; sideways shows most of the loft
      this.SCALE = Math.max(h / WORLD.H, w / WORLD.W);
      this.worldEl.style.height = '';
    } else {
      w = this.worldEl.clientWidth;
      if (!w) return;
      this.SCALE = w / WORLD.RW;
      h = Math.round(WORLD.H * this.SCALE);
      this.worldEl.style.height = `${h}px`;
    }
    // (four room buttons and the full-screen one in a row: smaller phones get smaller ones)
    this.worldEl.classList.toggle('tight', w < (this.full ? 400 : 388));
    this.worldEl.classList.toggle('tighter', w < (this.full ? 345 : 332));
    this.viewW = Math.min(WORLD.W, w / this.SCALE);
    this.viewH = Math.min(WORLD.H, h / this.SCALE);
    this.camY = Math.max(0, (WORLD.H - this.viewH) / 2);
    const dpr = Math.max(1, Math.min(this.full ? 2 : 3, window.devicePixelRatio || 1));
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (this.cv.width !== cw || this.cv.height !== ch) {
      this.cv.width = cw;
      this.cv.height = ch;
    }
    const k = Math.max(1, Math.ceil(cw / this.viewW));
    const mw = Math.round(this.viewW * k);
    const mh = Math.round(this.viewH * k);
    if (this.mid.width !== mw || this.mid.height !== mh) {
      this.mid.width = mw;
      this.mid.height = mh;
    }
    this.camX = this.clampCam(this.camX);
    this.kick();
  }

  clampCam(x) {
    const { WORLD } = this.E;
    return Math.max(WORLD.X0, Math.min(this.house.camMax(), x));
  }

  // the soft lock. With most of a room in view (70%), you're "in" that room; further off, you're between
  // two rooms and that's fine
  softLock(x) {
    const RW = this.E.WORLD.RW;
    // (the locked yard: you're either in the kitchen, or at the edge of it having a look)
    if (this.house.locked) {
      const edge = this.house.camMax();
      if (x > (edge + 2 * RW) / 2) return edge;
    }
    const room = Math.round(x / RW) * RW;
    return Math.abs(x - room) <= RW * SNAP ? room : x;
  }

  // where the camera goes to show a room (card: the room; full screen: centred on it)
  roomCam(x0) {
    return this.full ? this.clampCam(x0 + this.E.WORLD.RW / 2 - this.viewW / 2) : x0;
  }

  // ---------------------------------------------------------------- full screen
  enterFull() {
    if (this.full || !this.attached || this.gated) return;
    triggerHaptic(8);
    const r = this.worldEl.getBoundingClientRect();
    this.worldSlot.style.height = `${r.height}px`;
    this.full = true;
    this.fullHost.append(this.worldEl);
    document.body.append(this.fullHost);
    this.worldEl.classList.add('full');
    this.fullBtn.innerHTML = SVG(SHRINK);
    this.fullBtn.setAttribute('aria-label', 'Exit full screen');
    document.documentElement.classList.add('club-full-on');
    this.sizeWorld();
    // keep looking at the same spot
    this.camX = this.clampCam(this.camX + this.E.WORLD.RW / 2 - this.viewW / 2);
    this.camTarget = null;
    // grow out of the card
    const W = innerWidth;
    const H = innerHeight;
    const host = this.fullHost;
    host.classList.remove('closing');
    host.style.transition = 'none';
    host.style.clipPath = `inset(${r.top}px ${Math.max(0, W - r.right)}px ${Math.max(0, H - r.bottom)}px ${r.left}px round 26px)`;
    void host.offsetWidth;
    host.style.transition = '';
    host.classList.add('on');
    host.style.clipPath = 'inset(0px 0px 0px 0px round 0px)';
    this.onFull?.(true);
    this.kick();
  }

  exitFull(instant = false) {
    if (!this.full || this.fullClosing) return;
    const host = this.fullHost;
    const RW = this.E.WORLD.RW;
    this.fullClosing = true;
    this.fullBtn.innerHTML = SVG(EXPAND);
    this.fullBtn.setAttribute('aria-label', 'Full screen');
    document.documentElement.classList.remove('club-full-on');
    this.onFull?.(false);
    // the world keeps drawing full size while it shrinks back into the card, then settles on a room
    const done = () => {
      if (!this.fullClosing) return;
      clearTimeout(this.fullT);
      host.removeEventListener('transitionend', onEnd);
      const mid = this.camX + this.viewW / 2;
      this.fullClosing = false;
      this.full = false;
      this.worldEl.classList.remove('full');
      this.worldSlot.append(this.worldEl);
      this.worldSlot.style.height = '';
      host.classList.remove('on', 'closing');
      host.style.clipPath = '';
      host.remove();
      this.sizeWorld();
      this.camX = this.clampCam(Math.floor(mid / RW) * RW);
      this.camTarget = null;
      this.kick();
    };
    const onEnd = (e) => {
      if (e.target === host && e.propertyName === 'clip-path') done();
    };
    if (instant || this.reduce) {
      done();
      return;
    }
    triggerHaptic(6);
    const r = this.worldSlot.getBoundingClientRect();
    host.classList.add('closing');
    host.style.clipPath = `inset(${r.top}px ${Math.max(0, innerWidth - r.right)}px ${Math.max(0, innerHeight - r.bottom)}px ${r.left}px round 26px)`;
    host.addEventListener('transitionend', onEnd);
    this.fullT = setTimeout(done, 620);
  }

  tap(e) {
    const r = this.worldEl.getBoundingClientRect();
    const lx = this.camX + (e.clientX - r.left) / this.SCALE;
    const ly = this.camY + (e.clientY - r.top) / this.SCALE;
    let best = null;
    let bd = 1e9;
    for (const a of this.club.agents) {
      const top = this.ren.headY(a) - 2;
      const bottom = a.state === 'sleep' ? this.ren.headY(a) + 24 : a.y;
      if (lx > a.x - 13 && lx < a.x + 13 && ly > top && ly < bottom + 2) {
        const d = Math.abs(lx - a.x);
        if (d < bd) {
          bd = d;
          best = a;
        }
      }
    }
    // Kitkat: whoever's in front wins the tap, him or the person next to him
    const c = this.club.kitkat.cat;
    const cy = c.y - c.z;
    if (Math.abs(lx - c.x) < 11 && ly > cy - 22 && ly < cy + 6 && (!best || c.y >= best.y || Math.abs(lx - c.x) < bd - 2)) {
      this.petCat();
      return;
    }
    if (best) this.showWho(best);
    else this.hideWho();
  }

  // a pet: he stops what he's doing, leans in and purrs
  petCat() {
    this.club.kitkat.pet();
    triggerHaptic([6, 40, 6, 40, 6, 40, 6]);
    if (this.sound) playPurr();
    this.whoId = 'kitkat';
    this.catCardUntil = this.club.S.t + 7;
    this.whoEl.classList.add('on', 'cat');
    this.crop(this.whoEl.querySelector('canvas'), this.club.kitkat.cat.cfg, 10, 31, 24, 24, 'sit', { face: 'happy', yaw: 0 });
    this.fillWho();
  }

  // a mug meeting a floor
  sfx(k) {
    if (!this.sound || !this.inView || this.asleep || this.gated) return;
    if (k === 'clink') {
      playTone(2350, 0.05, 'triangle', 0.09);
      setTimeout(() => playTone(1720, 0.07, 'triangle', 0.07), 70);
      setTimeout(() => playTone(2050, 0.04, 'triangle', 0.04), 190);
    }
    // something heavy set down
    if (k === 'land') {
      playTone(92, 0.16, 'sine', 0.3);
      setTimeout(() => playTone(784, 0.1, 'triangle', 0.08), 120);
      setTimeout(() => playTone(1174.66, 0.16, 'triangle', 0.08), 220);
    }
  }

  // small crops of a sprite, drawn as soon as the sprite exists (never blocking)
  crop(canvas, cfg, sx, sy, sw, sh, pose = 'idle', opts = {}) {
    canvas.width = sw;
    canvas.height = sh;
    const tag = (canvas._tag = (canvas._tag || 0) + 1);
    canvas.classList.add('pend');
    this.E.CLUB.when(cfg, pose, 0, opts, (img) => {
      if (canvas._tag !== tag) return;
      const g = canvas.getContext('2d');
      g.clearRect(0, 0, sw, sh);
      g.imageSmoothingEnabled = false;
      g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      canvas.classList.remove('pend');
    });
    return canvas;
  }

  headCanvas(a, c = document.createElement('canvas')) {
    return this.crop(c, a.cfg, 8, 5, 28, 28, 'idle', { face: 'normal' });
  }

  showWho(a) {
    this.whoId = a.id;
    this.whoEl.classList.add('on');
    this.whoEl.classList.remove('cat');
    this.headCanvas(a, this.whoEl.querySelector('canvas'));
    this.fillWho();
  }

  hideWho() {
    this.whoId = null;
    this.whoEl.classList.remove('on');
  }

  fillWho() {
    if (!this.whoId) return undefined;
    if (this.whoId === 'kitkat') {
      if (this.club.S.t > this.catCardUntil) {
        this.hideWho();
        return undefined;
      }
      const c = this.club.kitkat.cat;
      this.whoEl.querySelector('.n').textContent = c.name;
      this.whoEl.querySelector('.s').textContent = c.status;
      this.whoEl.querySelector('.g').textContent = c.loved > 4 ? 'Loves you. Purring ♥' : c.loved > 1 ? 'Likes you ♥' : 'The club cat ♥';
      return undefined;
    }
    const a = this.club.byId[this.whoId];
    if (!a) return this.hideWho();
    this.whoEl.querySelector('.n').textContent = a.id === 'you' ? 'You' : a.name;
    this.whoEl.querySelector('.s').textContent = a.status;
    const pct = Math.round((a.build / 2) * 100);
    this.whoEl.querySelector('.bar i').style.width = `${pct}%`;
    this.whoEl.querySelector('.g').textContent = `Gains ${pct}% · ${buildName(a.build)}`;
    // when they last trained, and when they were last in the app (not for Marcus: he never leaves)
    const d = a.id === 'you' ? this.data?.me : this.data?.cast?.find((c) => c.id === a.id);
    const when = this.whoEl.querySelector('.when');
    when.hidden = !d || Boolean(d.resident);
    if (when.hidden) return undefined;
    const put = (sel, [big, small, now]) => {
      const el = when.querySelector(sel);
      el.classList.toggle('now', Boolean(now));
      if (el.children[1].textContent !== big) el.children[1].textContent = big;
      if (el.children[2].textContent !== (small || '')) el.children[2].textContent = small || '';
    };
    put('.w-train', d.live?.active ? ['Training now', d.live.name, true] : d.lastWorkoutAt ? [dayText(new Date(d.lastWorkoutAt)), d.lastWorkoutName] : ['Not yet', '']);
    put('.w-seen', a.id === 'you' ? ['Now', '', true] : seenText(d));
    return undefined;
  }

  // ---------------------------------------------------------------- bubbles
  lightBubble(el, a, b) {
    const { WORLD } = this.E;
    const hex3 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const rgb = (c) => `rgb(${c.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(',')})`;
    const L = this.ren.headLight(a);
    const lum = 0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2];
    const k = Math.max(0.68, Math.min(1, 0.7 + 0.3 * Math.sqrt(Math.min(1, lum))));
    const ch = L.map((v) => (lum > 1e-4 ? v / lum : 1));
    const tint = ch.map((v) => 1 + (Math.min(1.35, Math.max(0.65, v)) - 1) * 0.42);
    const mul = tint.map((v) => v * k);
    const depth = Math.max(0.9, Math.min(1.03, WORLD.pxPerM(Math.min(a.y, WORLD.FLOOR_MAX)) / WORLD.pxPerM(172)));
    const K = this.ren.keyOf(a);
    const sx = K ? Math.max(-3, Math.min(3, -K.h[0] * 4)) : 1;
    const sig = mul.map((v) => v.toFixed(2)).join() + depth.toFixed(2) + sx.toFixed(1);
    if (el.sig === sig) return;
    el.sig = sig;
    const inner = el.firstChild;
    const kd = KIND[b.kind];
    inner.style.setProperty('--bg', rgb(mul.map((v) => 255 * v)));
    inner.style.setProperty('--line', rgb(mul.map((v, i) => [11, 11, 16][i] * v + 10 * (v - k))));
    if (kd) {
      inner.style.setProperty('--ga', rgb(hex3(kd.a).map((c, i) => c * mul[i])));
      inner.style.setProperty('--gb', rgb(hex3(kd.b).map((c, i) => c * mul[i])));
    }
    inner.style.setProperty('--sx', `${sx.toFixed(1)}px`);
    el.style.setProperty('--depth', depth.toFixed(3));
  }

  syncBubbles() {
    const W = this.worldEl.clientWidth;
    const live = [];
    // someone who just left takes their bubble with them
    for (const id of Object.keys(this.bubbleEls)) {
      if (id !== 'kitkat' && !this.club.byId[id] && !this.bubbleEls[id].dying) {
        this.bubbleEls[id].remove();
        delete this.bubbleEls[id];
      }
    }
    for (const a of [...this.club.agents, this.club.kitkat.cat]) {
      let el = this.bubbleEls[a.id];
      const b = a.bubble;
      if (!b) {
        if (el && !el.dying) {
          el.dying = true;
          el.firstChild.classList.add('out');
          const gone = el;
          setTimeout(() => {
            gone.remove();
            if (this.bubbleEls[a.id] === gone) delete this.bubbleEls[a.id];
          }, 200);
        }
        continue;
      }
      if (!el || el.born !== b.born) {
        if (el) el.remove();
        el = document.createElement('div');
        el.className = 'bwrap';
        el.born = b.born;
        const inner = document.createElement('div');
        const k = KIND[b.kind];
        inner.className = `bubble${k ? ' kind' : ''}${b.text.length > 42 ? ' long' : b.text.length > 24 ? ' mid' : ''}${b.kind === 'cat' ? ' cat' : ''}`;
        if (k) {
          inner.style.setProperty('--a', k.a);
          inner.style.setProperty('--b', k.b);
          inner.innerHTML = `<b>${k.emoji}</b>`;
          inner.append(document.createTextNode(b.text));
        } else inner.textContent = b.text;
        el.append(inner);
        this.layer.append(el);
        this.bubbleEls[a.id] = el;
        el.w = el.offsetWidth;
        el.h = el.offsetHeight;
      }
      const x = (a.x - this.camX) * this.SCALE;
      const y = (this.ren.headY(a) - 5 - this.camY) * this.SCALE;
      this.lightBubble(el, a, b);
      live.push({ el, x, y, born: b.born, kind: Boolean(KIND[b.kind]) });
    }
    // Talk that Talk bubbles win the spot; others stack above anything they'd cover
    live.sort((p, q) => q.kind - p.kind || p.born - q.born);
    const placed = [];
    const topMin = this.full ? 64 : 50;
    for (const L of live) {
      const w = L.el.w || 80;
      const h = L.el.h || 24;
      const cx = Math.max(w / 2 + 6, Math.min(W - w / 2 - 6, L.x));
      let top = Math.max(L.y, topMin);
      for (let k = 0; k < 6; k++) {
        const hit = placed.find((p) => cx - w / 2 < p.r + 4 && cx + w / 2 > p.l - 4 && top - h < p.b + 6 && top > p.t - 6);
        if (!hit) break;
        top = hit.t - 8;
      }
      placed.push({ l: cx - w / 2, r: cx + w / 2, t: top - h, b: top });
      L.el.firstChild.style.setProperty('--tx', `${Math.max(-w / 2 + 10, Math.min(w / 2 - 10, L.x - cx))}px`);
      L.el.style.left = `${cx}px`;
      L.el.style.top = `${top}px`;
      L.el.style.visibility = L.x < -40 || L.x > W + 40 ? 'hidden' : 'visible';
      L.el.style.zIndex = L.kind ? 2 : 1;
    }
  }

  // ---------------------------------------------------------------- feed
  renderFeed(force) {
    const S = this.club.S;
    const items = S.logs.slice(0, 3);
    const sig = items.map((l) => `${l.at}|${l.text}`).join() + Math.floor(S.t / 30) + this.club.agents.length;
    if (sig === this.feedSig && !force) return;
    this.feedSig = sig;
    const feed = this.feedEl;
    feed.innerHTML = '';
    if (!items.length) items.push({ text: this.club.agents.length > 1 ? 'Everyone’s hanging out' : this.hasAvatar ? 'Just you for now. Invite your squad' : 'Make your avatar to move in', kind: 'info', who: null, at: S.t });
    for (const l of items) {
      const row = document.createElement('div');
      row.className = 'row';
      const k = document.createElement('i');
      k.className = 'k';
      k.style.background = KIND_COL[l.kind] || '#71717a';
      const who = l.who ? this.club.byId[l.who] : null;
      const cat = l.who === 'kitkat';
      const c = who ? this.headCanvas(who) : cat ? this.crop(document.createElement('canvas'), this.club.kitkat.cat.cfg, 10, 31, 24, 24, 'sit', { face: 'normal', yaw: 0 }) : document.createElement('canvas');
      if (!who && !cat) {
        c.width = 28;
        c.height = 28;
        const g = c.getContext('2d');
        const ic = l.kind === 'night' ? ['#6366F1', '☾'] : l.kind === 'day' ? ['#F59E0B', '☀'] : ['#71717A', '•'];
        g.fillStyle = ic[0];
        g.font = '18px sans-serif';
        g.textAlign = 'center';
        g.fillText(ic[1], 14, 21);
      }
      const t = document.createElement('div');
      t.className = 't';
      t.textContent = l.text;
      const ago = document.createElement('div');
      ago.className = 'ago';
      ago.textContent = agoText(S.t - l.at);
      row.append(k, c, t, ago);
      feed.append(row);
    }
  }

  syncClock() {
    const S = this.club.S;
    const h = S.hour % 12 || 12;
    const m = String(Math.floor(S.minute)).padStart(2, '0');
    this.timechip.querySelector('span').textContent = `${h}:${m} ${S.hour < 12 ? 'AM' : 'PM'}`;
    // the sky outside: sun, sunrise / sunset, moon (lights out, or dark out)
    const tw = S.tw || 0;
    const n = S.night > 0.5 || tw >= 0.62 ? 'moon' : tw > 0.08 ? (S.hour < 12 ? 'rise' : 'set') : 'sun';
    if (n !== this.lastNightIcon) {
      this.lastNightIcon = n;
      this.timechip.querySelector('svg').innerHTML = { moon: MOON, rise: SUNRISE, set: SUNSET, sun: SUN }[n];
    }
    const agents = this.club.agents;
    const awake = agents.filter((a) => a.state !== 'sleep').length;
    const text = agents.length === 0 ? '' : awake === agents.length ? `${agents.length} in the club` : awake === 0 ? 'Everyone’s asleep' : `${agents.length - awake} asleep`;
    if (text !== this.statusText) {
      this.statusText = text;
      this.onStatus?.(text);
    }
  }

  // lights out late at night, morning at 6: only ever the real clock (the time in the corner is just a clock)
  syncNight(initial = false) {
    const want = isNightHour(new Date());
    if (want === this.autoNight) return;
    const S = this.club.S;
    this.autoNight = want;
    if ((S.night > 0.5) === want) return;
    this.club.setNight(want, { quiet: initial, instant: initial });
    if (initial) {
      S.nightT = S.night;
      if (want) this.camX = this.clampCam(this.E.WORLD.LAYOUT.night ?? this.camX);
    }
  }

  // the sky outside, from the real clock (or a time-lapse: watchSky)
  syncSky(initial = false) {
    let tw = null;
    const d = this.skyDemo;
    if (d) {
      const k = (performance.now() - d.t0) / d.dur;
      if (k >= 1 && !d.hold) this.skyDemo = null;
      else tw = d.from + (d.to - d.from) * Math.min(1, k);
    }
    if (tw === null) tw = skyAt(new Date());
    this.club.setSky(tw, { instant: initial });
  }

  // a sunset (or sunrise) in a few seconds, to see it without waiting for the evening
  watchSky(kind = 'sunset', sec = 26) {
    if (this.club.S.night > 0.5) this.setNightNow(false);
    const from = kind === 'sunset' ? 0 : 1;
    this.skyDemo = { t0: performance.now(), dur: sec * 1000, from, to: 1 - from };
    this.club.setSky(from, { instant: true });
    this.camTarget = this.roomCam(this.E.WORLD.RW * 3);
    this.userHold = this.club.S.t + 6;
    this.kick();
  }

  // the Club test page's own switch: flips the lights until the real clock next changes over (nothing in the app does this)
  setNightNow(on) {
    this.autoNight = isNightHour(new Date());
    const S = this.club.S;
    if ((S.night > 0.5) !== on) this.club.setNight(on);
    this.userHold = S.t + 4;
    this.camTarget = this.roomCam(on ? this.E.WORLD.LAYOUT.night : this.E.WORLD.RW);
    this.kick();
  }

  // ---------------------------------------------------------------- customize (and the shop)
  me() {
    return this.club.byId.you;
  }

  // mode: 'edit' (your avatar, saved as you go), 'create' (your first avatar, saved when you tap the
  // button), 'onboard' (the same, for the setup wizard: no clubhouse behind it)
  openSheet({ mode = this.hasAvatar ? 'edit' : 'create', look = null, onDone = null, onClose = null } = {}) {
    this.mode = mode;
    this.onDone = onDone;
    this.onSheetClose = onClose;
    if (look) {
      const c = lookOf(look);
      this.look = c;
      this.ownedLook = lookOf(ownedOnly(c, this.ownedSet(), lookOf(DEFAULT_ME)));
      if (!sameJSON(this.look, this.ownedLook)) this.look = this.ownedLook;
    }
    this.tryOn = null;
    if (mode === 'onboard' && !this.attached) {
      // the setup wizard: just the sheet
      document.body.appendChild(this.sheetRoot);
      this.sheetHosted = true;
    }
    const sh = this.sheetRoot;
    this.homeSheet();
    if (mode !== 'edit' && this.cat === 'Club') this.cat = 'Hair';
    sh.classList.toggle('making', mode !== 'edit');
    sh.querySelector('.ttl').textContent = mode === 'edit' ? 'Customize' : 'Create your avatar';
    this.ctaBtn.textContent = mode === 'onboard' ? 'Save my avatar' : 'Move into the Club';
    this.balEl.querySelector('b').textContent = fmtN(this.wallet.balance);
    this.balEl.hidden = !this.wallet.started && mode === 'onboard';
    this.sheet.classList.remove('closing');
    this.sheet.classList.add('on');
    // (the stills behind the prompt hold still while the sheet covers them)
    this.worldEl.classList.add('sheet-over');
    this.shade.classList.add('on');
    this.drawOpts();
    this.syncBuyBar();
    this.studio.auto = true;
    this.studio.t0 = performance.now() / 1000;
    this.studio.yaw = 0;
    this.dressBtn.classList.remove('hint');
    this.onOpenSheet?.();
    this.kick();
  }

  // (from full screen it has to come up over the full screen)
  homeSheet() {
    const sh = this.sheetRoot;
    const home = this.full ? document.body : LAYER;
    if (LAYER && home && sh.parentNode !== home) home.appendChild(sh);
  }

  canonLook() {
    return canon({ ...this.ownedLook, build: this.myBuild });
  }

  closeSheet(instant = false) {
    if (!this.sheet.classList.contains('on')) return;
    this.house.leave();
    this.sheet.classList.remove('on');
    this.shade.classList.remove('on');
    this.worldEl.classList.remove('sheet-over');
    if (!instant) {
      this.sheet.classList.add('closing');
      setTimeout(() => this.sheet.classList.remove('closing'), 520);
    }
    // whatever you were only trying on comes off
    if (this.tryOn) {
      this.tryOn = null;
      this.look = this.ownedLook;
      if (this.me()) this.club.setCfg('you', canon(this.ownedLook), true);
      this.refreshFaces();
    }
    this.syncBuyBar();
    if (this.mode === 'edit') this.flushSave();
    if (instant) this.house.settle();
    else setTimeout(() => this.house.settle(), 420);
    const cb = this.onSheetClose;
    this.onSheetClose = null;
    this.onDone = null;
    if (this.sheetHosted && !this.attached) {
      const host = this.sheetRoot;
      setTimeout(() => {
        if (!this.sheet.classList.contains('on') && !this.attached) {
          host.remove();
          this.sheetHosted = false;
        }
      }, instant ? 0 : 560);
    }
    cb?.();
  }

  setHint(on) {
    this.dressBtn.classList.toggle('hint', Boolean(on));
  }

  // change your look; a piece you haven't unlocked goes on as a try-on (one at a time)
  setMe(patch) {
    const owned = this.ownedSet();
    const cur = this.look;
    // (the colours of what you had on, and of what you have on now, are noted against each piece)
    const mix = { ...cur, ...patch };
    let next = lookOf({ ...mix, cols: { ...cur.cols, ...noted(this.E, cur), ...noted(this.E, mix) } });
    const before = new Set(lockedIn(cur, owned));
    const now = lockedIn(next, owned);
    const fresh = now.filter((id) => !before.has(id));
    const keep = fresh.length ? fresh[fresh.length - 1] : now.includes(this.tryOn) ? this.tryOn : now[0] || null;
    // one piece on trial at a time: anything else you don't own goes back to what you had
    if (now.some((id) => id !== keep)) next = lookOf(ownedOnly(next, new Set([...owned, keep]), this.ownedLook));
    this.look = next;
    const was = this.tryOn;
    this.tryOn = keep;
    const ownedNext = lookOf(ownedOnly(next, owned, this.ownedLook));
    this.ownedLook = ownedNext;
    if (this.me()) this.club.setCfg('you', canon(next));
    if (keep && keep !== was) {
      triggerHaptic(6);
      this.studio.flexUntil = 0;
    }
    this.drawOpts();
    this.refreshFaces();
    this.syncBuyBar();
    this.drawGateAvatar();
    if (this.mode === 'edit') {
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => this.flushSave(), 1200);
    }
  }

  // a random look from what's free (and what you own)
  shuffleLook() {
    const { WEAR } = this.E;
    const owned = this.ownedSet();
    const ok = (id) => priceOf(id) === 0 || owned.has(id);
    const pick = (list, slot) => {
      const pool = list.filter((x) => ok(`${slot}:${x}`));
      return pool.length ? rnd(pool) : list[0];
    };
    const g = Math.random() < 0.5 ? 'm' : 'f';
    const hairs = HAIR_GROUPS.flatMap(([, l]) => l.map(([h]) => h)).filter((h) => g === 'f' || !GIRL_HAIR.includes(h));
    const top = pick(TOP_GROUPS.flatMap(([, l]) => l), 'top');
    const bottom = pick(BOTTOM_GROUPS.flatMap(([, l]) => l), 'bottom');
    const shoe = pick(SHOE_GROUPS.flatMap(([, l]) => l), 'shoe');
    const T = WEAR.TOPS[top];
    const Bo = WEAR.BOTTOMS[bottom];
    // (in the colours you've given them; anything you've never had on gets a random one)
    const KS = this.E.KICKS.STYLES[shoe];
    const kept = { ...this.look.cols, ...noted(this.E, this.look) };
    const wayFor = (slot, id, n) => (Number.isInteger(kept[`${slot}:${id}`]) && kept[`${slot}:${id}`] < n ? kept[`${slot}:${id}`] : Math.floor(Math.random() * n));
    const tw = wayFor('top', top, T.ways.length);
    const bw = wayFor('bottom', bottom, Bo.ways.length);
    const natural = HAIRC.filter((h) => ok(`hc:${h}`));
    this.setMe({
      gender: g,
      skin: rnd(SKINS),
      hair: rnd(hairs),
      hairColor: rnd(natural),
      beard: g === 'm' && Math.random() < 0.45 ? rnd(BEARDS.slice(1))[0] : null,
      beardColor: null,
      slit: null,
      expr: rnd(['smile', 'grin', 'chill', 'smirk', 'neutral', 'wink']),
      top,
      topWay: tw,
      topColor: T.ways[tw].m,
      outer: 'none',
      bottom,
      bottomWay: bw,
      bottomColor: Bo.ways[bw].m,
      shoe,
      shoeWay: wayFor('shoe', shoe, KS.ways.length),
      acc: { ...this.E.GEAR.norm(this.look.acc), ...Object.fromEntries(OFF_KEYS.map((k) => [k, null])), wrist: Math.random() < 0.5 },
    });
    this.studio.flexUntil = performance.now() + 1000;
  }

  itemName(id) {
    const { WEAR, GEAR, KICKS } = this.E;
    const [slot, style] = id.split(':');
    if (slot === 'hc') return HAIRC_NAMES[style] || 'Hair dye';
    if (slot === 'top') return WEAR.TOPS[style]?.n || 'Top';
    if (slot === 'outer') return WEAR.OUTERS[style]?.n || 'Jacket';
    if (slot === 'bottom') return WEAR.BOTTOMS[style]?.n || 'Bottoms';
    if (slot === 'shoe') return KICKS.STYLES[style]?.n || 'Shoes';
    if (slot === 'hat') return GEAR.HATS[style] || 'Hat';
    if (slot === 'eyes') return GEAR.EYES[style] || 'Eyewear';
    if (slot === 'ears') return style === 'hoops' ? 'Hoops' : 'Studs';
    const J = { wrist: 'Wristbands', phones: 'Headphones', bag: 'Crossbody bag', belt: 'Studded belt' };
    return J[style] || [...J8, ...PIERCE].find((j) => j[0] === style)?.[1] || 'Accessory';
  }

  syncBuyBar() {
    const open = this.sheet.classList.contains('on');
    // the Club tab sells things for the house
    if (open && this.cat === 'Club') {
      if (this.buyBar.querySelector('.bb-buy').classList.contains('paid')) return; // (just bought: it says so, then this closes)
      const q = this.house.bar();
      this.sheetRoot.classList.toggle('trying', Boolean(q));
      if (!q) return;
      const el = this.buyBar;
      // two ways to pay: a bit at a time, or all that's left in one go. (What goes in the yard waits for the yard)
      const go = el.querySelector('.bb-go');
      const all = el.querySelector('.bb-buy');
      el.classList.toggle('two', !q.off);
      el.classList.remove('tell');
      all.hidden = q.off;
      go.querySelector('.bb-p').hidden = !q.off;
      el.querySelector('.bb-n').textContent = q.name;
      for (const b of el.querySelectorAll('.bb-p b')) b.textContent = fmtN(q.price);
      go.classList.toggle('short', q.off);
      go.querySelector('.bb-l').textContent = q.label;
      all.classList.toggle('short', q.short > 0);
      all.querySelector('.bb-l').textContent = 'Buy';
      all.setAttribute('aria-label', q.short > 0 ? `Buy it for ${fmtN(q.price)} Plates. You need ${fmtN(q.short)} more` : `Buy it for ${fmtN(q.price)} Plates`);
      el.querySelector('.bb-k').textContent = q.kind;
      return;
    }
    const id = this.tryOn;
    const on = Boolean(id) && open;
    this.sheetRoot.classList.toggle('trying', on);
    if (!on) return;
    const price = priceOf(id);
    const short = Math.max(0, price - this.wallet.balance);
    const bar = this.buyBar;
    bar.classList.remove('two');
    bar.querySelector('.bb-buy').hidden = true;
    bar.querySelector('.bb-go .bb-p').hidden = false;
    bar.querySelector('.bb-n').textContent = this.itemName(id);
    bar.querySelector('.bb-p b').textContent = fmtN(price);
    const go = bar.querySelector('.bb-go');
    go.classList.toggle('short', short > 0);
    bar.querySelector('.bb-l').textContent = short > 0 ? `Need ${fmtN(short)} more` : 'Unlock';
    bar.querySelector('.bb-k').textContent = this.wallet.started || this.mode === 'onboard' ? 'Trying on' : 'Trying on · Plates start soon';
  }

  buyTry() {
    if (this.cat === 'Club') {
      this.house.buy(this.buyBar.querySelector('.bb-go'));
      return;
    }
    const id = this.tryOn;
    if (!id) return;
    const price = priceOf(id);
    const go = this.buyBar.querySelector('.bb-go');
    const nope = () => {
      triggerHaptic([10, 40, 10]);
      go.classList.remove('nope');
      void go.offsetWidth;
      go.classList.add('nope');
    };
    if (this.wallet.balance < price || !this.onBuy || !this.onBuy(id)) {
      nope();
      return;
    }
    triggerHaptic([12, 50, 20]);
    if (this.sound) playCoin(true);
    const before = this.wallet.balance;
    this.wallet = { ...this.wallet, balance: before - price, owned: new Set([...this.wallet.owned, id]) };
    flyCoins(this.balEl, go, { n: 6, onLand: () => this.celebrateUnlock() });
    this.setBalance(before, before - price);
    bump(this.balEl);
    this.tryOn = null;
    this.ownedLook = this.look;
    this.syncBuyBar();
    this.drawOpts();
    if (this.me()) this.club.setCfg('you', canon(this.look));
    if (this.mode === 'edit') {
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => this.flushSave(), 300);
    }
  }

  celebrateUnlock() {
    const u = this.unlockedEl;
    u.classList.remove('on');
    void u.offsetWidth;
    u.classList.add('on');
    this.studio.flexUntil = performance.now() + 1880;
    if (this.sound) playTone(1567.98, 0.18, 'triangle', 0.08);
  }

  // your first avatar: save it and move in
  finishCreate() {
    const look = this.tryOn ? this.ownedLook : this.look;
    if (this.tryOn) {
      this.tryOn = null;
      this.look = this.ownedLook;
    }
    const cb = this.mode === 'onboard' ? this.onDone : this.onCreate;
    triggerHaptic([12, 40, 18]);
    this.markSaved(look);
    this.drawGateAvatar();
    const done = (face) => cb?.(look, face);
    // the face comes along (a moment, the sprite's usually cached already)
    faceOf(look).then(done, () => done(null));
    this.closeSheet();
  }

  flushSave() {
    clearTimeout(this.saveTimer);
    if (!this.onSave || !this.hasAvatar || this.mode !== 'edit') return;
    const look = this.ownedLook;
    const sig = JSON.stringify(look);
    if (sig === this.savedSig) return;
    this.savedSig = sig;
    faceOf(look).then(
      (face) => this.onSave?.(look, face),
      () => this.onSave?.(look, null)
    );
  }

  markSaved(look) {
    this.savedSig = JSON.stringify(look);
  }

  refreshFaces() {
    this.renderFeed(true);
    if (this.whoId) {
      const a = this.club.byId[this.whoId];
      if (a) this.headCanvas(a, this.whoEl.querySelector('canvas'));
    }
  }

  drawOpts() {
    const { WEAR, GEAR, KICKS, FIG, AV } = this.E;
    const sh = this.sheetRoot;
    sh.querySelectorAll('.cat').forEach((b) => b.classList.toggle('on', b.dataset.c === this.cat));
    sh.querySelectorAll('.bodypick button').forEach((b) => b.classList.toggle('on', b.dataset.g === this.look.gender));
    const host = this.optsEl;
    host.innerHTML = '';
    this.house.syncTab(this.cat === 'Club');
    const c = canon(this.look);
    const E = this.E;
    const on = (slot, id) => putOn(E, this.look, slot, id);
    const owned = this.ownedSet();
    const setMe = (p) => this.setMe(p);
    const crop = (...args) => this.crop(...args);
    const lockBadge = (el, id) => {
      const p = priceOf(id);
      if (!p || owned.has(id)) return;
      el.classList.add('locked');
      if (this.tryOn === id) el.classList.add('trying');
      const i = document.createElement('i');
      i.className = 'lk';
      i.innerHTML = `${SVG(LOCK)}<span>${fmtN(p)}</span>`;
      el.append(i);
    };
    const tile = (gridEl, cfg, region, on, label, onClick, item = null, pose = 'idle') => {
      const b = document.createElement('button');
      b.className = `tile${on ? ' on' : ''}`;
      const cv = document.createElement('canvas');
      crop(cv, cfg, ...region, pose);
      b.append(cv);
      if (!label) b.classList.add('wide');
      if (label) {
        const n = document.createElement('span');
        n.className = `nm${label.length > 12 ? ' long' : ''}`;
        n.textContent = label;
        b.append(n);
      }
      if (item) lockBadge(b, item);
      b.setAttribute('aria-label', item && priceOf(item) && !owned.has(item) ? `${label || 'Option'}, locked, ${priceOf(item)} Plates` : label || 'Option');
      b.addEventListener('click', onClick);
      gridEl.append(b);
    };
    // clothes are shown on their own, laid flat, in the colours they'd go on in
    const wearTile = (gridEl, slot, id, p, isOn, onClick) => {
      const def = { top: WEAR.TOPS, outer: WEAR.OUTERS, bottom: WEAR.BOTTOMS }[slot][id];
      const b = document.createElement('button');
      b.className = `tile shoe wear${isOn ? ' on' : ''}`;
      const cv = document.createElement('canvas');
      drawShot(cv, this.E.WEARSHOTS.shot(slot, id, p[`${slot}Way`], { num: c.num, print: c.print, accent: c.accent }, p[`${slot}Color`]));
      const n = document.createElement('span');
      n.className = `nm${def.n.length > 15 ? ' long' : ''}`;
      n.textContent = def.n;
      b.append(cv, n);
      const item = `${slot}:${id}`;
      lockBadge(b, item);
      b.setAttribute('aria-label', priceOf(item) && !owned.has(item) ? `${def.n}, locked, ${priceOf(item)} Plates` : def.n);
      b.addEventListener('click', onClick);
      gridEl.append(b);
    };
    // hood down or up (up, it goes over a cap or a beanie; the hats it won't go over come off)
    const hoodPick = () => {
      const a = GEAR.norm(c.acc);
      const up = Boolean(c.hoodUp) && !WEAR.NOHOOD.includes(a.hat);
      chips([
        ['Hood down', !up, () => setMe({ hoodUp: 0 })],
        ['Hood up', up, () => setMe({ hoodUp: 1, ...(WEAR.NOHOOD.includes(a.hat) ? { acc: { ...a, hat: null } } : {}) })],
      ]);
    };
    // the number on a jersey or a team jacket: tap, or hold to run through them
    const numberPick = () => {
      const now = Number.isInteger(c.num) ? c.num : 26;
      label('Your number');
      const w = document.createElement('div');
      w.className = 'numpick';
      const out = document.createElement('output');
      out.textContent = String(now).padStart(2, '0');
      let v = now;
      const step = (d) => {
        v = (v + d + 100) % 100;
        out.textContent = String(v).padStart(2, '0');
      };
      const key = (txt, name, d) => {
        const b = document.createElement('button');
        b.textContent = txt;
        b.setAttribute('aria-label', name);
        let t = 0;
        let held = false;
        const stop = () => {
          if (!t) return;
          clearInterval(t);
          t = 0;
          setMe({ num: v });
        };
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          held = false;
          step(d);
          let n = 0;
          t = setInterval(() => {
            if (++n > 5) {
              held = true;
              step(d);
            }
          }, 70);
        });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, stop));
        // (keyboards and screen readers click without a pointer)
        b.addEventListener('click', (e) => {
          if (e.detail === 0 && !held) {
            step(d);
            setMe({ num: v });
          }
        });
        return b;
      };
      w.append(key('−', 'Number down', -1), out, key('+', 'Number up', 1));
      host.append(w);
    };
    // a shoe is shown on its own, side on, in its own colours
    const shoeTile = (gridEl, id, way, isOn, onClick) => {
      const b = document.createElement('button');
      b.className = `tile shoe${isOn ? ' on' : ''}`;
      const cv = document.createElement('canvas');
      drawShot(cv, this.E.KICKSHOTS.shot(id, way));
      const n = document.createElement('span');
      n.className = 'nm';
      n.textContent = KICKS.STYLES[id].n;
      b.append(cv, n);
      const item = `shoe:${id}`;
      lockBadge(b, item);
      b.setAttribute('aria-label', priceOf(item) && !owned.has(item) ? `${KICKS.STYLES[id].n}, locked, ${priceOf(item)} Plates` : KICKS.STYLES[id].n);
      b.addEventListener('click', onClick);
      gridEl.append(b);
    };
    const swatches = (list, cur, onPick, isSkin, itemOf = null) => {
      const w = document.createElement('div');
      w.className = 'sw';
      for (const v of list) {
        const b = document.createElement('button');
        b.className = v === cur ? 'on' : '';
        b.style.background = isSkin ? AV.SKINS[v].base : v;
        b.setAttribute('aria-label', v);
        const id = itemOf ? itemOf(v) : null;
        if (id && priceOf(id) && !owned.has(id)) {
          b.classList.add('locked');
          b.setAttribute('aria-label', `${this.itemName(id)}, locked, ${priceOf(id)} Plates`);
          b.innerHTML = SVG(LOCK, 'i sl');
        }
        b.addEventListener('click', () => onPick(v));
        w.append(b);
      }
      host.append(w);
    };
    const label = (t, sub) => {
      const d = document.createElement('div');
      d.className = 'label';
      d.textContent = t;
      if (sub) {
        const e = document.createElement('em');
        e.textContent = sub;
        d.append(e);
      }
      host.append(d);
    };
    // colourway swatches: each shows its main colour with its second colour cut in
    const waySwatches = (ways, cur, onPick, secondOf) => {
      const w = document.createElement('div');
      w.className = 'sw ways';
      ways.forEach((v, k) => {
        const b = document.createElement('button');
        b.className = k === cur ? 'on' : '';
        const second = secondOf ? secondOf(v) : v.sw || v.a || v.l || (v.t && v.t !== v.m ? v.t : null) || v.f || v.k || null;
        b.style.background = second && second !== v.m ? `linear-gradient(135deg, ${v.m} 0 58%, ${second} 58% 100%)` : v.m;
        if (v.studs) b.classList.add('studs');
        b.setAttribute('aria-label', v.n);
        b.title = v.n;
        b.addEventListener('click', () => onPick(k));
        w.append(b);
      });
      host.append(w);
    };
    const chips = (items) => {
      const w = document.createElement('div');
      w.className = 'chips';
      for (const [t, on, fn, gap] of items) {
        const b = document.createElement('button');
        b.className = `chip${on ? ' on' : ''}${gap ? ' gap' : ''}`;
        b.textContent = t;
        b.addEventListener('click', fn);
        w.append(b);
      }
      host.append(w);
    };
    // the colour the piece in a slot has on
    const curWay = (slot) => wayOf(E, c, slot);
    const grid = () => {
      const d = document.createElement('div');
      d.className = 'tiles';
      host.append(d);
      return d;
    };
    const section = (t, sub) => {
      label(t, sub);
      return grid();
    };
    const accOf = (cc) => GEAR.norm(cc.acc);
    const setAcc = (cc, patch) => setMe({ acc: { ...accOf(cc), ...patch }, ...((patch.hat && patch.hat !== 'cap') || patch.ears || patch.phones ? hoodOff : {}) });
    const cat = this.cat;
    // (picking hair, a hat or something for your ears drops the hood, so you see what you picked)
    const hoodOff = c.hoodUp ? { hoodUp: 0 } : {};

    if (cat === 'Hair') {
      for (const [gname, list] of HAIR_GROUPS) {
        const g = section(gname);
        for (const [h, nm] of list) {
          const p = hairOn(this.look, h);
          tile(g, { ...c, ...(c.hair === h ? {} : p), acc: {}, hoodUp: 0 }, WIDE_HAIR.includes(h) ? WIDEHEAD : BIG_HAIR.includes(h) ? BIGHEAD : HEAD, c.hair === h, nm, () => setMe({ ...(c.hair === h ? {} : p), ...hoodOff }));
        }
        // its beads or its hair tie, right under the row it's in
        const now = list.some(([h]) => h === c.hair) && FIG.HAIRS[c.hair];
        if (!now) continue;
        const { BEADS, TIES } = FIG.HAIRKIT;
        const pickOne = (title, all, cur, paint, key) => {
          label(title, all[cur].n);
          const w = document.createElement('div');
          w.className = 'sw ways';
          all.forEach((v, k) => {
            const b = document.createElement('button');
            b.className = k === cur ? 'on' : '';
            b.style.background = paint(v);
            b.title = v.n;
            b.setAttribute('aria-label', v.n);
            b.addEventListener('click', () => setMe({ [key]: k, ...hoodOff }));
            w.append(b);
          });
          host.append(w);
        };
        const ball = (x, y, col) => `radial-gradient(circle at ${x}% ${y}%, ${col} 0 27%, transparent 30%)`;
        if (now.bead != null) pickOne('Beads', BEADS, BEADS[c.bead] ? c.bead : now.bead, (v) => `${ball(50, 26, v.c[0])}, ${ball(27, 66, v.c[1])}, ${ball(73, 66, v.c[2])}, #2a2a31`, 'bead');
        if (now.tie != null) pickOne('Hair ties', TIES, TIES[c.tie] ? c.tie : now.tie, (v) => v.m, 'tie');
      }
      label('Color', HAIRC_NAMES[c.hairColor] || '');
      swatches(HAIRC, c.hairColor, (v) => setMe({ hairColor: v, ...hoodOff }), false, (v) => `hc:${v}`);
    }
    if (cat === 'Face') {
      const g = section('Skin tone');
      for (const sk of SKINS) tile(g, { ...c, skin: sk }, HEAD, c.skin === sk, '', () => setMe({ skin: sk }));
      const shapes = AV.SHAPES[c.gender === 'f' ? 'f' : 'm'];
      const now = shapes[c.head] ? c.head : 'classic';
      const fs = section('Face shape', shapes[now].n);
      for (const [h, q] of Object.entries(shapes)) tile(fs, { ...c, head: h, acc: {} }, BIG_HAIR.includes(c.hair) ? HEAD : FACE, now === h, q.n, () => setMe({ head: h }));
      if (c.gender !== 'f') {
        const cur = c.beard || null;
        const bs = section('Facial hair', BEARDS.find(([id]) => id === cur)?.[1]);
        bs.classList.add('five');
        for (const [id, nm] of BEARDS) tile(bs, { ...c, beard: id, acc: { ...accOf(c), eyes: null }, hoodUp: 0 }, CHIN, cur === id, nm, () => setMe({ beard: id }));
        if (cur) {
          // the same as your hair, or its own (natural colours)
          label('Beard color', c.beardColor ? '' : 'Same as your hair');
          const all = [{ m: c.hairColor, n: 'Same as your hair', same: true }, ...HAIRC.filter((h) => !priceOf(`hc:${h}`)).map((h) => ({ m: h, n: h }))];
          const w = document.createElement('div');
          w.className = 'sw ways';
          for (const v of all) {
            const b = document.createElement('button');
            const isOn = v.same ? !c.beardColor : c.beardColor === v.m;
            b.className = `${isOn ? 'on' : ''}${v.same ? ' same' : ''}`;
            b.style.background = v.m;
            b.setAttribute('aria-label', v.same ? v.n : `Beard ${v.m}`);
            b.addEventListener('click', () => setMe({ beardColor: v.same ? null : v.m }));
            w.append(b);
          }
          host.append(w);
        }
      }
      const slit = c.slit | 0;
      const br = section('Eyebrows');
      br.classList.add('five');
      // (shown on short hair, so a fringe doesn't hide them)
      const brows = { ...c, hair: 'buzz', acc: { ...accOf(c), eyes: null, brow: false, hat: null }, hoodUp: 0 };
      tile(br, { ...brows, slit: null }, [14, 11, 16, 16], !slit, 'Natural', () => setMe({ slit: null }));
      tile(br, { ...brows, slit: slit || 2 }, [14, 11, 16, 16], Boolean(slit), 'Slit', () => setMe({ slit: slit || 2 }));
      if (slit) chips([['Left', slit === 1, () => setMe({ slit: 1 })], ['Right', slit === 2, () => setMe({ slit: 2 })], ['Both', slit === 3, () => setMe({ slit: 3 })]]);
      const e = section('Expression', FIG.EXPR_NAMES[c.expr || 'neutral']);
      for (const x of Object.keys(FIG.EXPR)) tile(e, { ...c, expr: x, acc: { ...accOf(c), eyes: null } }, [12, 11, 20, 20], (c.expr || 'neutral') === x, FIG.EXPR_NAMES[x], () => setMe({ expr: x }));
    }
    if (cat === 'Top') {
      const T = WEAR.TOPS;
      for (const [gname, list] of TOP_GROUPS) {
        const g = section(gname);
        g.classList.add('shoes');
        for (const t of list) {
          const p = on('top', t);
          wearTile(g, 'top', t, p, c.top === t, () => setMe(p));
        }
        // its colours, and what's printed on it, right under the row it's in
        if (!list.includes(c.top)) continue;
        const k = curWay('top');
        label(`${T[c.top].n} color`, k >= 0 ? T[c.top].ways[k].n : '');
        waySwatches(T[c.top].ways, k, (j) => setMe(putOn(E, c, 'top', c.top, j)));
        if (T[c.top].hood) hoodPick();
        if (T[c.top].number) numberPick();
        if (c.top === 'graphic') {
          const gp = section('Print', WEAR.PRINTS[WEAR.PRINT_IDS[(c.print | 0) % WEAR.PRINT_IDS.length]].n);
          WEAR.PRINT_IDS.forEach((id, j) => tile(gp, { ...c, print: j, outer: 'none', acc: {} }, [10, 27, 24, 24], (c.print | 0) === j, '', () => setMe({ print: j })));
        }
      }
    }
    if (cat === 'Jacket') {
      const O = WEAR.OUTERS;
      chips([['No jacket', !O[c.outer], () => setMe({ outer: 'none' })]]);
      for (const [gname, list] of OUTER_GROUPS) {
        const g = section(gname);
        g.classList.add('shoes');
        for (const t of list) {
          const p = on('outer', t);
          wearTile(g, 'outer', t, p, c.outer === t, () => setMe(c.outer === t ? { outer: 'none' } : p));
        }
        if (!list.includes(c.outer)) continue;
        const k = curWay('outer');
        const J = O[c.outer];
        label(`${J.n} color`, J.ways[k] ? J.ways[k].n : '');
        waySwatches(J.ways, k, (j) => setMe({ outerWay: j }));
        const open = WEAR.isWornOpen(c);
        label('How you wear it');
        chips([
          [J.snaps || J.buttons ? 'Buttoned' : 'Zipped', !open, () => setMe({ outerOpen: 0 })],
          ['Open', open, () => setMe({ outerOpen: 1 })],
          ...(c.outer === 'wind' && !(c.bottom === 'wind' && (c.bottomWay | 0) === k) ? [[c.bottom === 'wind' ? 'Match the pants to it' : 'Wear the matching pants', false, () => setMe(putOn(E, this.look, 'bottom', 'wind', k))]] : []),
        ]);
        if (J.hood) hoodPick();
        if (J.sleeve.team) numberPick();
      }
    }
    if (cat === 'Bottoms') {
      const Bo = WEAR.BOTTOMS;
      const bottomColours = () => {
        const k = curWay('bottom');
        label(`${Bo[c.bottom].n} color`, k >= 0 ? Bo[c.bottom].ways[k].n : '');
        waySwatches(Bo[c.bottom].ways, k, (j) => setMe(putOn(E, c, 'bottom', c.bottom, j)));
        if (c.bottom === 'wind' && !(c.outer === 'wind' && (c.outerWay | 0) === k)) chips([[c.outer === 'wind' ? 'Match the jacket to them' : 'Wear the matching jacket', false, () => setMe(putOn(E, this.look, 'outer', 'wind', Math.max(0, k)))]]);
        if (!Bo[c.bottom].legacy) {
          const on = c.boxers != null && c.boxers >= 0;
          label('Boxer waistband', on ? WEAR.BOXERS[c.boxers % WEAR.BOXERS.length].n : 'Hidden');
          const w = document.createElement('div');
          w.className = 'sw ways';
          const off = document.createElement('button');
          off.className = `off${on ? '' : ' on'}`;
          off.setAttribute('aria-label', 'Hide');
          off.title = 'Hide';
          off.addEventListener('click', () => setMe({ boxers: -1 }));
          w.append(off);
          WEAR.BOXERS.forEach((v, j) => {
            const b = document.createElement('button');
            b.className = on && c.boxers === j ? 'on' : '';
            b.style.background = `linear-gradient(180deg, ${v.m} 0 38%, ${v.l} 38% 52%, ${v.m} 52% 100%)`;
            b.title = v.n;
            b.setAttribute('aria-label', v.n);
            b.addEventListener('click', () => setMe({ boxers: j }));
            w.append(b);
          });
          host.append(w);
        }
      };
      for (const [gname, list] of BOTTOM_GROUPS) {
        const g = section(gname);
        g.classList.add('shoes');
        for (const t of list) {
          const p = on('bottom', t);
          wearTile(g, 'bottom', t, p, c.bottom === t, () => setMe(Bo[t].low && c.boxers == null && c.gender === 'm' ? { ...p, boxers: 0 } : p));
        }
        if (list.includes(c.bottom)) bottomColours();
      }
    }
    if (cat === 'Shoes') {
      const KS = KICKS.STYLES;
      const cur = KICKS.styleOf(c);
      for (const [gname, list] of SHOE_GROUPS) {
        const g = section(gname);
        g.classList.add('shoes');
        for (const id of list) {
          const p = on('shoe', id);
          shoeTile(g, id, p.shoeWay, cur === id && Boolean(c.shoe), () => setMe(p));
        }
        // its colours, right under the row it's in
        if (!list.includes(cur)) continue;
        const w = KICKS.way(c);
        label(`${KS[cur].n} color`, w.n !== 'Custom' ? w.n : '');
        waySwatches(KS[cur].ways, c.shoe ? c.shoeWay | 0 : -1, (j) => setMe({ shoe: cur, shoeWay: j }), (v) => (v.a && v.a !== v.m ? v.a : v.x && v.x !== v.m ? v.x : v.s && v.s !== v.m ? v.s : v.l));
      }
    }
    if (cat === 'Club') this.house.drawTab({ host, label });
    if (cat === 'Outfits') this.drawFits({ host, label, grid });
    if (cat === 'Extras') {
      const a = accOf(c);
      const G = GEAR;
      const hg = section('Hats');
      for (const [id, nm] of Object.entries(G.HATS)) tile(hg, { ...c, hoodUp: 0, acc: { ...a, ...hatOn(this.look, id), ...(a.hat === id ? a : {}) } }, id === 'flap' ? [3, 6, 38, 38] : BIGHEAD, a.hat === id, nm, () => setAcc(c, a.hat === id ? { hat: null } : hatOn(this.look, id)), `hat:${id}`);
      if (a.hat === 'cap') chips([['Forward', !a.capBack, () => setAcc(c, { capBack: false })], ['Backward', Boolean(a.capBack), () => setAcc(c, { capBack: true })]]);
      if (['skully', 'fisher', 'slouch', 'flap'].includes(a.hat)) chips([['Knit', a.knit !== false && !a.fleck, () => setAcc(c, { knit: true, fleck: false })], ['Speckled', a.knit !== false && Boolean(a.fleck), () => setAcc(c, { knit: true, fleck: true })], ['Smooth', a.knit === false, () => setAcc(c, { knit: false, fleck: false })]]);
      if (a.hat && a.hat !== 'crown' && a.hat !== 'headband') {
        if (a.hat === 'cap') label('Color', G.HATCOL[(a.hatCol | 0) % G.HATCOL.length].n);
        waySwatches(G.HATCOL, (a.hatCol | 0) % G.HATCOL.length, (j) => setAcc(c, { hatCol: j }));
      }
      if (a.hat === 'cap') {
        const bk = a.brimCol != null ? a.brimCol % G.HATCOL.length : (a.hatCol | 0) % G.HATCOL.length;
        label('Brim', G.HATCOL[bk].n);
        waySwatches(G.HATCOL, bk, (j) => setAcc(c, { brimCol: j }));
      }
      if (a.hat === 'headband') waySwatches(G.BANDCOL, hatColOf(a), (j) => setAcc(c, { hbCol: j }));
      const eg = section('Eyewear');
      for (const [id, nm] of Object.entries(G.EYES)) tile(eg, { ...c, acc: { ...a, ...eyesOn(this.look, id), ...(a.eyes === id ? a : {}) } }, [8, 12, 28, 28], a.eyes === id, nm, () => setAcc(c, a.eyes === id ? { eyes: null } : eyesOn(this.look, id)), `eyes:${id}`);
      if (a.eyes === 'shades' || a.eyes === 'slim') {
        label('Lenses', G.TINTS[(a.tint | 0) % G.TINTS.length].n);
        waySwatches(G.TINTS, (a.tint | 0) % G.TINTS.length, (j) => setAcc(c, { tint: j }));
      }
      if (a.eyes === 'glasses' || a.eyes === 'wire') {
        label('Frames', G.FRAMES[(a.frame | 0) % G.FRAMES.length].n);
        waySwatches(G.FRAMES, (a.frame | 0) % G.FRAMES.length, (j) => setAcc(c, { frame: j }));
      }
      const metal = (id, nm) => {
        const ag = G.isSilver(a, id);
        label(nm);
        return [['Gold', !ag, () => setAcc(c, { [`ag_${id}`]: false })], ['Silver', ag, () => setAcc(c, { [`ag_${id}`]: true })]];
      };
      const pg = section('Piercings');
      pg.classList.add('five');
      const isEar = (id) => id === 'studs' || id === 'hoops';
      const hasP = (id) => (isEar(id) ? a.ears === id : Boolean(a[id]));
      for (const [id, nm, reg] of PIERCE) {
        // (a stud or a ring in your nose, not both)
        const wear = isEar(id) ? { ears: id } : id === 'nose' ? { nose: true, nring: false } : id === 'nring' ? { nring: true, nose: false } : { brow: true };
        const prev = { ...c, hoodUp: 0, hair: isEar(id) || BIG_HAIR.includes(c.hair) ? 'buzz' : c.hair, acc: { ...a, ...(isEar(id) ? {} : { hat: null, eyes: null }), nose: false, nring: false, brow: false, ears: null, ...wear } };
        tile(pg, prev, reg, hasP(id), nm, () => setAcc(c, hasP(id) ? (isEar(id) ? { ears: null } : { [id]: false }) : wear), isEar(id) ? `ears:${id}` : `acc:${id}`);
      }
      for (const [id, nm] of PIERCE) {
        if (!hasP(id)) continue;
        const m = metal(id, id === 'brow' ? 'Eyebrow piercing' : nm);
        const sideKey = id === 'brow' ? 'browL' : 'noseL';
        if (!isEar(id)) m.push(['Left', Boolean(a[sideKey]), () => setAcc(c, { [sideKey]: true }), true], ['Right', !a[sideKey], () => setAcc(c, { [sideKey]: false })]);
        chips(m);
      }
      const jg = section('Jewelry');
      for (const [id, nm, reg] of J8) tile(jg, { ...c, hoodUp: 0, acc: { ...a, [id]: true } }, reg, Boolean(a[id]), nm, () => setAcc(c, { [id]: !a[id] }), `acc:${id}`);
      // gold or silver, for each piece you've got on
      for (const [id, nm] of J8) if (id !== 'beads' && id !== 'pearls' && a[id]) chips(metal(id, nm));
      const gg = section('Gear');
      tile(gg, { ...c, acc: { ...a, wrist: true } }, [4, 30, 36, 36], Boolean(a.wrist), 'Wristbands', () => setAcc(c, { wrist: !a.wrist }), 'acc:wrist');
      tile(gg, { ...c, hoodUp: 0, acc: { ...a, phones: true } }, a.phonesOn === 'head' ? [4, 1, 36, 36] : [8, 18, 28, 28], Boolean(a.phones), 'Headphones', () => setAcc(c, { phones: !a.phones }), 'acc:phones');
      tile(gg, { ...c, acc: { ...a, bag: true } }, [4, 20, 36, 36], Boolean(a.bag), 'Crossbody bag', () => setAcc(c, { bag: !a.bag }), 'acc:bag');
      tile(gg, { ...c, top: 'babytee', outer: 'none', acc: { ...a, belt: true } }, [8, 28, 28, 28], Boolean(a.belt), 'Studded belt', () => setAcc(c, { belt: !a.belt }), 'acc:belt');
      if (a.wrist) {
        label('Wristbands');
        waySwatches(G.BANDCOL, a.bandCol != null ? a.bandCol : 3, (j) => setAcc(c, { bandCol: j, ...(a.hbCol == null ? { hbCol: hatColOf({ ...a, hat: 'headband' }) } : {}) }));
      }
      if (a.phones) {
        label('Headphones');
        chips([['Round your neck', a.phonesOn !== 'head', () => setAcc(c, { phonesOn: 'neck' })], ['On your head', a.phonesOn === 'head', () => setAcc(c, { phonesOn: 'head' })]]);
        waySwatches(G.PHONECOL, (a.phoneCol | 0) % G.PHONECOL.length, (j) => setAcc(c, { phoneCol: j }));
      }
      if (a.bag) {
        label('Bag');
        waySwatches(G.BAGCOL, (a.bagCol | 0) % G.BAGCOL.length, (j) => setAcc(c, { bagCol: j }));
      }
    }
  }

  // SAVED OUTFITS: tap one to put the whole look on; the dots rename it, swap in what you're wearing, or bin it
  drawFits({ host, label, grid }) {
    const fits = this.look.fits || [];
    const same = (l) => JSON.stringify(fitOf(canon({ ...this.look, ...blankFit(), ...l }))) === JSON.stringify(fitOf(canon(this.look)));
    const worn = fits.find((f) => same(f.l));
    const locked = this.tryOn ? this.itemName(this.tryOn) : null;
    label('Your outfits', fits.length ? `${fits.length} of ${MAX_FITS}` : '');
    const g = grid();
    g.classList.add('fits');
    const cells = [];
    if (fits.length < MAX_FITS) {
      const b = document.createElement('button');
      b.className = `tile fit add${worn && !locked ? ' done-fit' : ''}`;
      b.innerHTML = `<span class="plus">${SVG(worn && !locked ? CHECK : PLUS)}</span><span class="nm"></span>`;
      b.querySelector('.nm').textContent = locked ? 'Unlock it first' : worn ? 'Saved' : 'Save this look';
      b.setAttribute('aria-label', locked ? `Unlock ${locked} to save this look` : worn ? 'This look is saved' : 'Save this look');
      b.disabled = Boolean(locked || worn);
      b.addEventListener('click', () => {
        const names = new Set(fits.map((f) => f.n));
        let k = fits.length + 1;
        while (names.has(`Look ${k}`)) k++;
        const id = Math.random().toString(36).slice(2, 9);
        triggerHaptic([10, 30, 14]);
        this.freshFit = id;
        this.setFits([...fits, { id, n: `Look ${k}`, l: fitOf(canon(this.look)) }]);
        this.studio.flexUntil = performance.now() + 1100;
        this.studio.flexT0 = 0;
      });
      cells.push(b);
    }
    for (const f of fits) {
      const on = f === worn && !locked;
      const d = document.createElement('div');
      d.className = `tile fit${on ? ' on' : ''}${this.freshFit === f.id ? ' fresh' : ''}`;
      const b = document.createElement('button');
      b.className = 'wear-fit';
      b.setAttribute('aria-label', on ? `${f.n}, on now` : `Wear ${f.n}`);
      const cv = document.createElement('canvas');
      this.crop(cv, canon({ ...this.look, ...blankFit(), ...f.l }), 3, 1, 38, 63);
      const n = document.createElement('span');
      n.className = 'nm';
      n.textContent = f.n;
      b.append(cv, n);
      b.addEventListener('click', () => {
        if (on) return;
        triggerHaptic(8);
        this.fitEdit = null;
        this.setMe({ ...blankFit(), ...f.l, acc: { ...f.l.acc } });
      });
      const m = document.createElement('button');
      m.className = 'more';
      m.innerHTML = SVG(DOTS);
      m.setAttribute('aria-label', `${f.n}: rename, change or delete`);
      m.setAttribute('aria-expanded', String(this.fitEdit === f.id));
      m.addEventListener('click', () => {
        this.fitEdit = this.fitEdit === f.id ? null : f.id;
        this.drawOpts();
        const bar = this.optsEl.querySelector('.fitbar');
        if (bar) {
          // (all of it in view, wherever its outfit is)
          const a = bar.getBoundingClientRect(), b = this.optsEl.getBoundingClientRect(), over = a.bottom + 14 - b.bottom;
          if (over > 0) this.optsEl.scrollBy({ top: over, behavior: 'smooth' });
        }
      });
      d.append(b, m);
      cells.push(d);
    }
    this.freshFit = null;
    // the little panel opens under the row its outfit is in
    const at = fits.findIndex((f) => f.id === this.fitEdit);
    if (at >= 0) {
      const f = fits[at];
      const pos = at + (cells.length - fits.length);
      const p = document.createElement('div');
      p.className = 'fitbar';
      p.style.setProperty('--at', pos % 3);
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.maxLength = 14;
      inp.value = f.n;
      inp.setAttribute('aria-label', 'Name');
      inp.autocomplete = 'off';
      inp.enterKeyHint = 'done';
      const rename = () => {
        const v = inp.value.trim().slice(0, 14);
        if (v && v !== f.n) this.setFits((this.look.fits || []).map((x) => (x.id === f.id ? { ...x, n: v } : x)));
      };
      inp.addEventListener('keydown', (e) => e.key === 'Enter' && inp.blur());
      inp.addEventListener('blur', rename);
      const row = document.createElement('div');
      row.className = 'fr';
      const up = document.createElement('button');
      up.className = 'chip';
      up.textContent = same(f.l) ? 'Wearing it now' : 'Swap in this look';
      up.disabled = same(f.l) || Boolean(locked);
      up.addEventListener('click', () => {
        triggerHaptic(10);
        this.fitEdit = null;
        this.setFits((this.look.fits || []).map((x) => (x.id === f.id ? { ...x, l: fitOf(canon(this.look)) } : x)));
      });
      const del = document.createElement('button');
      del.className = 'chip del';
      del.textContent = 'Delete';
      del.addEventListener('click', () => {
        if (!del.classList.contains('sure')) {
          del.classList.add('sure');
          del.textContent = 'Tap again to delete';
          setTimeout(() => {
            del.classList.remove('sure');
            del.textContent = 'Delete';
          }, 2600);
          return;
        }
        triggerHaptic([10, 40, 10]);
        this.fitEdit = null;
        this.setFits((this.look.fits || []).filter((x) => x.id !== f.id));
      });
      row.append(up, del);
      p.append(inp, row);
      cells.splice(Math.min(cells.length, (Math.floor(pos / 3) + 1) * 3), 0, p);
    }
    g.append(...cells);
    const tip = document.createElement('p');
    tip.className = 'fit-tip';
    tip.textContent = fits.length ? 'Tap an outfit to put the whole look on.' : 'Save the look you have on, then switch between them with one tap. Your hair, clothes and accessories are all saved together.';
    host.append(tip);
  }

  // (your saved outfits live with your look, so they're saved along with it)
  setFits(fits) {
    this.look = lookOf({ ...this.look, fits });
    this.ownedLook = lookOf({ ...this.ownedLook, fits });
    this.drawOpts();
    if (this.mode === 'edit') {
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => this.flushSave(), 500);
    }
  }

  drawStudio(now) {
    const { CLUB, AV } = this.E;
    const st = this.studio;
    const t = now / 1000;
    const fl = st.flexUntil > now;
    if (!fl) st.flexT0 = 0;
    else if (!st.flexT0) st.flexT0 = now;
    const flex = fl ? AV.flexAt((now - st.flexT0) / 1000) : null;
    const pose = fl ? 'flex' : Math.floor(t / 0.75) % 2 ? 'breath' : 'idle';
    // your own expression (a blink now and then; gritted teeth on the squeeze)
    const face = fl ? flex.face : t % 3.3 > 3.18 ? 'blink' : 'normal';
    if (fl && !st.drag && st.auto) {
      // flexing faces you, and the turn starts over afterwards
      st.yaw = 0;
      st.t0 = t;
    } else if (!st.drag && st.auto) {
      const k = Math.floor((t - st.t0) / 0.5);
      st.yaw = k < 3 ? 0 : [0, 30, 60, 90, 90, 120, 150, 180, 180, 210, 240, 270, 270, 300, 330, 0, 0, 0][(k - 3) % 18];
    }
    const sy = ((Math.round(st.yaw / 15) * 15 + 540) % 360) - 180;
    const cfg = canon({ ...this.look, build: this.myBuild });
    if (fl) for (const f of [2, 5, 4, 1, 0]) CLUB.want(cfg, 'flex', f, { face: f === 2 || f === 5 ? 'strain' : 'smug', yaw: sy });
    // wearing the crown: it sparkles
    const crowned = cfg.acc?.hat === 'crown';
    if (crowned !== st.crowned) {
      st.crowned = crowned;
      this.studioC.parentElement.classList.toggle('crowned', crowned);
    }
    let img = CLUB.want(cfg, pose, fl ? flex.f : 0, { face, yaw: sy }, true);
    if (img) st.last = img;
    else img = st.last || CLUB.sprite(cfg, 'idle', 0, { face: 'normal', yaw: 0 });
    // only when the picture changes (a few times a second): the glass over the studio doesn't have to redo its blur every frame
    if (img !== st.drawn) {
      st.drawn = img;
      this.sg.clearRect(0, 0, AV.W, AV.H);
      this.sg.drawImage(img, 0, 0);
    }
    const pct = Math.round((this.myBuild / 2) * 100);
    if (pct !== st.pct) {
      st.pct = pct;
      const sh = this.sheetRoot;
      sh.querySelector('.gains .bar i').style.width = `${pct}%`;
      sh.querySelector('.gains b').textContent = `${buildName(this.myBuild)} · ${pct}%`;
    }
  }

  // ---------------------------------------------------------------- loop
  loop(now) {
    const t0 = performance.now();
    this.raf = 0;
    if (document.visibilityState === 'hidden') return;
    const sheetOn = this.sheet.classList.contains('on');
    const worldOn = this.attached && !this.asleep && (this.inView || this.full);
    const staged = this.house.on;
    if (!worldOn && !staged && !(sheetOn && (this.attached || this.sheetHosted))) return;
    const { CLUB, WORLD } = this.E;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    // grayed out behind the prompt, or under the Customize sheet: the house still lives, but only a
    // couple of frames a second
    const slow = this.gated || (sheetOn && !this.full);
    // (behind the prompt there's nothing live: just the stills)
    const drawWorld = worldOn && !staged && !this.gated && (!slow || now - (this.slowDrawn || 0) > 480);
    if (drawWorld) {
      const club = this.club;
      const S = club.S;
      const step = slow ? Math.min(0.5, (now - (this.slowDrawn || now)) / 1000) : dt;
      if (slow) this.slowDrawn = now;
      else this.slowDrawn = 0;
      club.update(this.reduce ? step * 0.8 : step);
      const RW = WORLD.RW;
      const snap = !this.full;
      // camera follows the action unless you've been looking around yourself
      // (left between two rooms, it only goes when something happens out of sight, and not right after you put it there)
      const parked = snap && this.softLock(this.camX) !== this.camX;
      const inSight = snap && S.focus && S.focus.x > this.camX + 24 && S.focus.x < this.camX + this.viewW - 24;
      // (it uses the soft lock too: something by a doorway gets shown whole, not cut off at the edge of a room)
      if (S.focus && S.t > this.userHold + (parked ? 12 : 0) && !inSight) {
        const x = this.clampCam(S.focus.x - this.viewW / 2);
        this.camTarget = snap ? this.softLock(x) : x;
      }
      if (!this.drag || !this.drag.captured) {
        if (snap && this.camTarget === null && this.softLock(this.camX) !== this.camX) this.camTarget = this.softLock(this.camX);
        if (this.camTarget !== null) {
          const d = this.clampCam(this.camTarget) - this.camX;
          this.camX += d * Math.min(1, dt * 4.2);
          if (Math.abs(d) < 0.25) {
            this.camX = this.clampCam(this.camTarget);
            this.camTarget = null;
            // a click you can feel, when it was you who brought it there
            if (snap && this.lockFeel && (this.camX % RW === 0 || (this.house.locked && this.camX === this.house.camMax()))) triggerHaptic(5);
            this.lockFeel = false;
          }
        }
      }
      const cx = snap && Math.abs(this.camX - Math.round(this.camX / RW) * RW) < 0.6 ? Math.round(this.camX / RW) * RW : Math.round(this.house.locked ? Math.max(WORLD.X0, this.camX) : this.clampCam(this.camX));
      // (only what the camera can see gets drawn; the view outside slides along behind it)
      const buf = this.ren.frame([cx, cx + Math.round(this.viewW)]);
      this.mg.imageSmoothingEnabled = false;
      this.mg.drawImage(buf, cx - WORLD.X0, Math.round(this.camY), Math.round(this.viewW), Math.round(this.viewH), 0, 0, this.mid.width, this.mid.height);
      this.vg.imageSmoothingEnabled = true;
      this.vg.imageSmoothingQuality = 'high';
      this.vg.drawImage(this.mid, 0, 0, this.cv.width, this.cv.height);
      if (!this.shown) {
        this.shown = true;
        this.waitEl.classList.add('gone');
      }
      this.syncBubbles();
      this.house.syncLock();
      const cm = this.camX + this.viewW / 2;
      if (!this.zoneEls) this.zoneEls = [...this.root.querySelectorAll('.zone')];
      for (const b of this.zoneEls) {
        const z = WORLD.ZONES.find((q) => q.id === b.dataset.z);
        // between two rooms, both light up halfway
        const share = Math.max(0, Math.min(z.x1, this.camX + this.viewW) - Math.max(z.x0, this.camX)) / RW;
        const peek = this.house.locked && this.camX > (this.house.camMax() + 2 * RW) / 2;
        const on = peek ? (z.id === 'yard' ? 'on' : '') : snap ? (share > 1 - SNAP - 0.01 ? 'on' : share > SNAP ? 'half' : '') : cm >= z.x0 && cm < z.x1 ? 'on' : '';
        if (b._on !== on) {
          b._on = on;
          b.classList.toggle('on', on === 'on');
          b.classList.toggle('half', on === 'half');
        }
      }
      this.slow = (this.slow || 0) + (slow ? 0.5 : dt);
      if (this.slow > 0.3) {
        this.slow = 0;
        this.fillWho();
        this.syncClock();
        this.renderFeed();
        this.syncNight();
        this.syncSky();
        this.ambientTick();
      }
    }
    CLUB.pump(3);
    if (staged) this.house.draw(now);
    else if (sheetOn) this.drawStudio(now);
    const spent = performance.now() - t0;
    this.perf = this.perf || { n: 0, ms: 0, max: 0 };
    this.perf.n++;
    this.perf.ms += spent;
    this.perf.max = Math.max(this.perf.max, spent);
    this.raf = requestAnimationFrame(this.loop);
  }
}

// One clubhouse for the whole app session
let VIEW = null;
export function getClubView() {
  if (!VIEW) {
    VIEW = new ClubView();
    // test hook: lets the automated checks look inside (set by the test harness only)
    if (typeof window !== 'undefined' && window.__FORGE_CLUB_DEBUG === true) window.__club = VIEW;
  }
  return VIEW;
}
