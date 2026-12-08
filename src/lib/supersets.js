// ============================================================================
// SUPERSETS: neighbouring exercises that share a supersetGroup value form a
// group. Groups get letters (A, B, C…) and members get gym-style labels
// (A1, A2) so it's always clear what pairs with what.
// ============================================================================
export const SS_COLORS = ['#F59E0B', '#EC4899', '#14B8A6', '#8B5CF6', '#EF4444', '#0EA5E9'];

// For each exercise: null, or { letter, label, pos, size, first, last, color, groupStart }
export const supersetLayout = (exercises = []) => {
  const out = exercises.map(() => null);
  let letterIdx = 0;
  let i = 0;
  while (i < exercises.length) {
    const g = exercises[i]?.supersetGroup;
    if (!g) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < exercises.length && exercises[j + 1]?.supersetGroup === g) j++;
    const size = j - i + 1;
    if (size >= 2) {
      const letter = String.fromCharCode(65 + (letterIdx % 26));
      const color = SS_COLORS[letterIdx % SS_COLORS.length];
      for (let k = i; k <= j; k++) {
        out[k] = { letter, label: `${letter}${k - i + 1}`, pos: k - i + 1, size, first: k === i, last: k === j, color, groupStart: i };
      }
      letterIdx++;
    }
    i = j + 1;
  }
  return out;
};

const newGroupId = () => `ss-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

// Lone "superset" exercises (nothing to pair with) go back to normal
const tidy = (list) => {
  const layout = supersetLayout(list);
  return list.map((ex, i) => (ex.supersetGroup && !layout[i] ? { ...ex, supersetGroup: null } : ex));
};

export const isLinked = (exercises, i) =>
  Boolean(exercises[i]?.supersetGroup && exercises[i]?.supersetGroup === exercises[i + 1]?.supersetGroup);

// Link exercise i with i+1 (joining any group either one is already in)
export const linkWithNext = (exercises, i) => {
  if (i < 0 || i + 1 >= exercises.length) return exercises;
  const list = exercises.map((e) => ({ ...e }));
  const a = list[i].supersetGroup;
  const b = list[i + 1].supersetGroup;
  if (a && b) {
    // merge b's run into a
    for (let k = i + 1; k < list.length && list[k].supersetGroup === b; k++) list[k].supersetGroup = a;
  } else if (a) list[i + 1].supersetGroup = a;
  else if (b) list[i].supersetGroup = b;
  else {
    const id = newGroupId();
    list[i].supersetGroup = id;
    list[i + 1].supersetGroup = id;
  }
  return tidy(list);
};

// Break the link between i and i+1 (splitting the group in two)
export const unlinkFromNext = (exercises, i) => {
  if (!isLinked(exercises, i)) return exercises;
  const list = exercises.map((e) => ({ ...e }));
  const g = list[i].supersetGroup;
  const id = newGroupId();
  for (let k = i + 1; k < list.length && list[k].supersetGroup === g; k++) list[k].supersetGroup = id;
  return tidy(list);
};

// Keep groups intact when lifts move: anything that ends up alone is cleared
export const tidySupersets = tidy;
