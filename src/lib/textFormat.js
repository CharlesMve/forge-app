// ============================================================================
// DATES AND NUMBERS AS TEXT. The browser builds a whole formatter every time it's
// asked for one date (toLocaleDateString), and a list asks for dozens. One of each
// kind is made here, and kept.
// ============================================================================
const made = new Map();

// the same as date.toLocaleDateString(where, how) or toLocaleTimeString. (`how` has to say what to show.) A phone that's
// travelled to another time zone gets new ones
export function dateText(date, where, how) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return 'Invalid Date';
  const key = `${where}|${JSON.stringify(how)}|${new Date().getTimezoneOffset()}`;
  let f = made.get(key);
  if (!f) made.set(key, (f = new Intl.DateTimeFormat(where, how)));
  return f.format(d);
}

// 12,345 the way this phone writes it
let nf = null;
export const numText = (n) => (nf || (nf = new Intl.NumberFormat())).format(n);
// and shorter once it's long: 14.2k
export const shortNum = (n) => (n >= 10000 ? `${(n / 1000).toFixed(1)}k` : numText(Math.round(n)));
