import { matchExercise, guessExercise } from './exerciseLibrary.js';
import { clampNumber } from './utils.js';

export const sanitizeRoutine = (r) => ({
  id: r?.id || `day-${Date.now()}`,
  name: String(r?.name || 'Workout Day').slice(0, 40),
  subtitle: String(r?.subtitle || '').slice(0, 60),
  category: ['Upper', 'Lower', 'Custom'].includes(r?.category) ? r.category : 'Custom',
  warmup: Array.isArray(r?.warmup) ? r.warmup : [],
  exercises: Array.isArray(r?.exercises) ? r.exercises : [],
  cooldown: Array.isArray(r?.cooldown) ? r.cooldown : [],
  ...(r?.emoji ? { emoji: String(r.emoji).slice(0, 8) } : {}),
  ...(r?.color && /^#[0-9a-f]{6}$/i.test(r.color) ? { color: r.color } : {}),
});
// Anything in it at all? A day with no lifts, no warm-up and no stretches is never kept
export const dayHasWork = (r) => Boolean(r && ((r.exercises || []).length || (r.warmup || []).length || (r.cooldown || []).length));
// ============================================================================
// FLEXIBLE WORKOUT JSON IMPORTER (FILES, RAW JSON, FENCED MD, OR SHARE CODES)
// ============================================================================
export const SAMPLE_WORKOUT_JSON = JSON.stringify(
  [
    {
      name: 'Push Day',
      subtitle: 'Chest, Shoulders & Triceps',
      category: 'Upper',
      warmup: ['5 min incline walk', 'Band pull-aparts 2x15'],
      exercises: [
        { name: 'Barbell Bench Press', sets: 4, reps: '5-8', restSec: 180 },
        { name: 'Seated Dumbbell Shoulder Press', sets: 3, reps: '8-10', restSec: 120 },
        { name: 'Cable Lateral Raises', sets: 3, reps: '12-15', restSec: 90 },
        { name: 'Cable Tricep Pushdown', sets: 3, reps: '10-12', restSec: 90 },
      ],
      cooldown: [{ name: 'Doorway Pec Stretch', durationSec: 45, perSide: true }],
    },
  ],
  null,
  2
);
export const parseWorkoutJSONImport = (rawInput, existingExercises = []) => {
  if (rawInput === null || rawInput === undefined) {
    throw new Error('Nothing to read yet');
  }

  let parsed = rawInput;
  if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim();
    if (!trimmed) throw new Error('Paste your plan or pick a file');

    let cleaned = trimmed;
    const btFence = '\x60\x60\x60';
    const tildeFence = '~~~';

    // Extract JSON from inside backtick or tilde code blocks (even with surrounding text)
    const btMatch = cleaned.match(new RegExp(`${btFence}(?:json)?\\s*([\\s\\S]*?)\\s*${btFence}`, 'i'));
    const tildeMatch = cleaned.match(new RegExp(`${tildeFence}(?:json)?\\s*([\\s\\S]*?)\\s*${tildeFence}`, 'i'));
    if (btMatch) {
      cleaned = btMatch[1].trim();
    } else if (tildeMatch) {
      cleaned = tildeMatch[1].trim();
    }

    try {
      parsed = JSON.parse(cleaned);
    } catch {
      // Fallback: legacy Base64-encoded FORGE split code
      try {
        parsed = JSON.parse(decodeURIComponent(escape(atob(cleaned))));
      } catch {
        // Fallback: JSON with surrounding notes (e.g. a saved split file with a title line)
        const start = cleaned.search(/[[{]/);
        const end = Math.max(cleaned.lastIndexOf(']'), cleaned.lastIndexOf('}'));
        try {
          if (start === -1 || end <= start) throw new Error('No plan');
          parsed = JSON.parse(cleaned.slice(start, end + 1));
        } catch {
          throw new Error('That plan didn’t read right. Copy all of it and try again');
        }
      }
    }
  }

  let rawRoutines = null;
  if (Array.isArray(parsed)) {
    rawRoutines = parsed;
  } else if (Array.isArray(parsed?.profile?.routines)) {
    rawRoutines = parsed.profile.routines;
  } else if (Array.isArray(parsed?.routines)) {
    rawRoutines = parsed.routines;
  } else if (Array.isArray(parsed?.days)) {
    rawRoutines = parsed.days;
  } else if (Array.isArray(parsed?.split)) {
    rawRoutines = parsed.split;
  } else if (parsed && typeof parsed === 'object' && Array.isArray(parsed.exercises)) {
    rawRoutines = [parsed];
  }

  if (!Array.isArray(rawRoutines) || rawRoutines.length === 0) {
    throw new Error('No workout days in that one');
  }

  const knownExercises = [...existingExercises];
  const newCustomExercises = [];
  const seed = Date.now();

  const resolveExerciseId = (exInput, fallbackIdx) => {
    const isStr = typeof exInput === 'string';
    const rawId = !isStr && exInput?.id ? String(exInput.id).trim() : '';
    const rawName = isStr
      ? exInput.trim()
      : String(exInput?.name || exInput?.exercise || rawId || `Exercise ${fallbackIdx + 1}`).trim();

    if (rawId) {
      const byId = knownExercises.find((e) => e.id === rawId);
      if (byId) return byId.id;
    }

    const lowerName = rawName.toLowerCase();
    const byName = knownExercises.find((e) => e.name.toLowerCase() === lowerName);
    if (byName) return byName.id;
    // Library lifts by nickname / abbreviation ("DB Incline Press", "skullcrushers", "RDLs")
    const recognised = matchExercise(rawName, knownExercises);
    if (recognised) return recognised.id;

    const slug = lowerName.replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    const customId = rawId && !rawId.includes(' ') ? rawId : `custom-${slug || `${seed}-${fallbackIdx}`}`;
    const customEx = {
      id: customId,
      name: rawName,
      muscle: !isStr && exInput?.muscle ? String(exInput.muscle) : guessExercise(rawName).muscle,
      equipment: !isStr && exInput?.equipment ? String(exInput.equipment) : guessExercise(rawName).equipment,
    };
    knownExercises.push(customEx);
    newCustomExercises.push(customEx);
    return customId;
  };

  const routines = rawRoutines.map((r, rIdx) => {
    const warmup = Array.isArray(r?.warmup)
      ? r.warmup.map((w, wIdx) =>
          typeof w === 'string'
            ? { id: `wu-${seed}-${rIdx}-${wIdx}`, name: w.trim() || 'Warm-Up', type: 'Mobility / Reps', detail: '' }
            : {
                id: w?.id || `wu-${seed}-${rIdx}-${wIdx}`,
                name: String(w?.name || 'Warm-Up'),
                type: w?.type || 'Mobility / Reps',
                detail: String(w?.detail || w?.duration || ''),
                ...(w?.workSec ? { workSec: clampNumber(w.workSec, 5, 300) } : {}),
                ...(w?.restSec ? { restSec: clampNumber(w.restSec, 5, 300) } : {}),
                ...(Array.isArray(w?.moves) ? { moves: w.moves.map(String) } : {}),
              }
        )
      : [];

    const exercises = Array.isArray(r?.exercises)
      ? r.exercises.map((ex, exIdx) => {
          const id = resolveExerciseId(ex, exIdx);
          if (typeof ex === 'string') {
            return { id, targetSets: 3, targetReps: '8-10', restSec: 120, supersetGroup: null, note: '' };
          }
          return {
            id,
            targetSets: clampNumber(ex?.targetSets ?? ex?.sets ?? 3, 1, 20),
            targetReps: String(ex?.targetReps ?? ex?.reps ?? '8-10'),
            restSec: clampNumber(ex?.restSec ?? ex?.rest ?? 120, 15, 600),
            supersetGroup: ex?.supersetGroup ?? ex?.superset ?? null,
            note: String(ex?.note ?? ex?.notes ?? ''),
          };
        })
      : [];

    const cooldown = Array.isArray(r?.cooldown)
      ? r.cooldown.map((c, cIdx) =>
          typeof c === 'string'
            ? { id: `cd-${seed}-${rIdx}-${cIdx}`, name: c.trim() || 'Stretch', durationSec: 45, perSide: true, note: '' }
            : {
                id: c?.id || `cd-${seed}-${rIdx}-${cIdx}`,
                name: String(c?.name || 'Stretch'),
                durationSec: clampNumber(c?.durationSec ?? c?.seconds ?? 45, 10, 300),
                perSide: Boolean(c?.perSide ?? true),
                note: String(c?.note || ''),
              }
        )
      : [];

    return sanitizeRoutine({
      id: r?.id || `day-${seed}-${rIdx}`,
      name: r?.name || `Workout Day ${rIdx + 1}`,
      subtitle: r?.subtitle || r?.focus || '',
      category: r?.category || 'Custom',
      warmup,
      exercises,
      cooldown,
    });
  });

  return { routines, newCustomExercises };
};
// Full FORGE-compatible export (readable names + all warm-up / cool-down detail)
export const buildSplitExportJSON = (routines, getName) =>
  JSON.stringify(
    (routines || []).map((r) => ({
      id: r.id,
      name: r.name,
      subtitle: r.subtitle,
      category: r.category,
      warmup: (r.warmup || []).map(({ completed, ...rest }) => rest),
      exercises: (r.exercises || []).map((ex) => ({
        id: ex.id,
        name: getName(ex.id),
        sets: ex.targetSets,
        reps: ex.targetReps,
        restSec: ex.restSec,
        supersetGroup: ex.supersetGroup ?? null,
        note: ex.note || '',
      })),
      cooldown: (r.cooldown || []).map(({ completed, ...rest }) => rest),
    })),
    null,
    2
  );
