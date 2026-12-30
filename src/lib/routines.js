import { tidyPrepList } from './prep.js';

export const sanitizeRoutine = (r) => ({
  id: r?.id || `day-${Date.now()}`,
  name: String(r?.name || 'Workout Day').slice(0, 40),
  subtitle: String(r?.subtitle || '').slice(0, 60),
  category: ['Upper', 'Lower', 'Custom'].includes(r?.category) ? r.category : 'Custom',
  warmup: tidyPrepList(r?.warmup, 'warmup'),
  exercises: Array.isArray(r?.exercises) ? r.exercises : [],
  cooldown: tidyPrepList(r?.cooldown, 'cooldown'),
  ...(r?.emoji ? { emoji: String(r.emoji).slice(0, 8) } : {}),
  ...(r?.color && /^#[0-9a-f]{6}$/i.test(r.color) ? { color: r.color } : {}),
});
// Anything in it at all? A day with no lifts, no warm-up and no stretches is never kept
export const dayHasWork = (r) => Boolean(r && ((r.exercises || []).length || (r.warmup || []).length || (r.cooldown || []).length));
