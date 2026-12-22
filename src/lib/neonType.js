// ============================================================================
// FORGE NEON: the sign's own letters, each one tube bent into a hollow outline.
// (assets/fonts/forge-neon-*.woff2: capitals, digits and the usual punctuation.)
// This picks the biggest size a name fits the sign at.
// ============================================================================
const EM = {
  "×": 0.433,
  "A": 0.5, "B": 0.5, "C": 0.5, "D": 0.5, "E": 0.426, "F": 0.426, "G": 0.5, "H": 0.5, "I": 0.217,
  "J": 0.447, "K": 0.5, "L": 0.419, "M": 0.647, "N": 0.5, "O": 0.501, "P": 0.5, "Q": 0.504, "R": 0.5,
  "S": 0.476, "T": 0.5, "U": 0.5, "V": 0.5, "W": 0.647, "X": 0.5, "Y": 0.5, "Z": 0.476, "0": 0.476,
  "1": 0.326, "2": 0.476, "3": 0.487, "4": 0.483, "5": 0.476, "6": 0.483, "9": 0.483, "7": 0.476, "8": 0.49,
  "&": 0.47, "+": 0.47, "-": 0.361, "–": 0.361, "—": 0.361, ".": 0.211, "·": 0.211, ",": 0.211, "'": 0.204,
  "’": 0.204, "‘": 0.204, "/": 0.476, "(": 0.311, ")": 0.311, ":": 0.211, "!": 0.217, "?": 0.476, "#": 0.533,
  " ": 0.236,
};
// how wide a line is, in ems
export const wide = (s) => [...s].reduce((a, c) => a + (EM[c.toUpperCase()] ?? 0.62), 0);

// letters it doesn't have an accent for lose the accent
export const signText = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// the words over `n` lines, split where the widest line comes out shortest
function split(words, n) {
  if (n === 1) return [words.join(' ')];
  let best = null;
  for (let i = 1; i <= words.length - n + 1; i++) {
    const lines = [words.slice(0, i).join(' '), ...split(words.slice(i), n - 1)];
    const w = Math.max(...lines.map(wide));
    if (!best || w < best.w) best = { w, lines };
  }
  return best.lines;
}
// → { lines, size, weight }: one line if it can stay big, two or three if it can't
export function fitSign(name, room) {
  const words = signText(name).split(/\s+/).filter(Boolean);
  let got = { lines: [words.join(' ')], size: 0 };
  for (const [n, most, enough] of [[1, 78, 54], [2, 62, 40], [3, 48, 0]]) {
    if (n > words.length) break;
    const lines = split(words, n);
    const size = Math.min(most, Math.floor(room / Math.max(0.1, ...lines.map(wide))));
    if (size > got.size) got = { lines, size };
    if (got.size >= enough) break;
  }
  const size = Math.max(24, got.size);
  // small letters need a thicker tube to hold together
  return { lines: got.lines, size, weight: size >= 58 ? 400 : 700 };
}
