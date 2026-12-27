
// ============================================================================
// CURATED DARK & LIGHT ACCENT THEMES
// ============================================================================
export const ACCENT_THEMES = [
  {
    id: 'cobalt',
    name: 'Cobalt',
    accent: '#3B82F6',
    soft: '#60A5FA',
    muted: 'rgba(59, 130, 246, 0.14)',
    border: 'rgba(59, 130, 246, 0.38)',
    fg: '#FFFFFF',
    lightAccent: '#2563EB',
    lightSoft: '#1D4ED8',
    lightMuted: 'rgba(37, 99, 235, 0.11)',
    lightBorder: 'rgba(37, 99, 235, 0.32)',
    lightFg: '#FFFFFF',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    accent: '#10B981',
    soft: '#34D399',
    muted: 'rgba(16, 185, 129, 0.14)',
    border: 'rgba(16, 185, 129, 0.38)',
    fg: '#09090B',
    lightAccent: '#059669',
    lightSoft: '#047857',
    lightMuted: 'rgba(5, 150, 105, 0.11)',
    lightBorder: 'rgba(5, 150, 105, 0.32)',
    lightFg: '#FFFFFF',
  },
  {
    id: 'violet',
    name: 'Violet',
    accent: '#8B5CF6',
    soft: '#A78BFA',
    muted: 'rgba(139, 92, 246, 0.14)',
    border: 'rgba(139, 92, 246, 0.38)',
    fg: '#FFFFFF',
    lightAccent: '#7C3AED',
    lightSoft: '#6D28D9',
    lightMuted: 'rgba(124, 58, 237, 0.11)',
    lightBorder: 'rgba(124, 58, 237, 0.32)',
    lightFg: '#FFFFFF',
  },
  {
    id: 'crimson',
    name: 'Crimson',
    accent: '#F43F5E',
    soft: '#FB7185',
    muted: 'rgba(244, 63, 94, 0.14)',
    border: 'rgba(244, 63, 94, 0.38)',
    fg: '#FFFFFF',
    lightAccent: '#E11D48',
    lightSoft: '#BE123C',
    lightMuted: 'rgba(225, 29, 72, 0.11)',
    lightBorder: 'rgba(225, 29, 72, 0.32)',
    lightFg: '#FFFFFF',
  },
  {
    id: 'cyan',
    name: 'Cyan',
    accent: '#06B6D4',
    soft: '#22D3EE',
    muted: 'rgba(6, 182, 212, 0.14)',
    border: 'rgba(6, 182, 212, 0.38)',
    fg: '#09090B',
    lightAccent: '#0891B2',
    lightSoft: '#0E7490',
    lightMuted: 'rgba(8, 145, 178, 0.11)',
    lightBorder: 'rgba(8, 145, 178, 0.32)',
    lightFg: '#FFFFFF',
  },
  {
    id: 'gold',
    name: 'Gold',
    accent: '#EAB308',
    soft: '#FACC15',
    muted: 'rgba(234, 179, 8, 0.14)',
    border: 'rgba(234, 179, 8, 0.38)',
    fg: '#09090B',
    lightAccent: '#CA8A04',
    lightSoft: '#A16207',
    lightMuted: 'rgba(202, 138, 4, 0.13)',
    lightBorder: 'rgba(202, 138, 4, 0.34)',
    lightFg: '#FFFFFF',
  },
  {
    id: 'silver',
    name: 'Stealth Silver',
    accent: '#E4E4E7',
    soft: '#F4F4F5',
    muted: 'rgba(228, 228, 231, 0.14)',
    border: 'rgba(228, 228, 231, 0.38)',
    fg: '#09090B',
    lightAccent: '#18181B',
    lightSoft: '#27272A',
    lightMuted: 'rgba(24, 24, 27, 0.09)',
    lightBorder: 'rgba(24, 24, 27, 0.28)',
    lightFg: '#FFFFFF',
  },
];
export const getAccentTheme = (id, colorMode = 'dark') => {
  const base = ACCENT_THEMES.find((t) => t.id === id) || ACCENT_THEMES[0];
  if (colorMode === 'light') {
    return {
      ...base,
      accent: base.lightAccent,
      soft: base.lightSoft,
      muted: base.lightMuted,
      border: base.lightBorder,
      fg: base.lightFg,
    };
  }
  return base;
};
// ============================================================================
// EXERCISE LIBRARY & MUSCLE TARGETS
// ============================================================================
// The full library (~230 lifts with aliases) lives in lib/exerciseLibrary.js
export { EXERCISE_LIBRARY } from './lib/exerciseLibrary.js';
export const MUSCLE_TARGETS = {
  Chest: { min: 10, max: 16 },
  Back: { min: 12, max: 18 },
  Shoulders: { min: 8, max: 14 },
  Quads: { min: 8, max: 14 },
  'Hamstrings/Glutes': { min: 8, max: 14 },
  Biceps: { min: 6, max: 12 },
  Triceps: { min: 6, max: 12 },
  Calves: { min: 6, max: 12 },
};
export const AVATAR_COLORS = [
  'bg-blue-500 text-white',
  'bg-emerald-500 text-zinc-950',
  'bg-violet-500 text-white',
  'bg-rose-500 text-white',
  'bg-cyan-400 text-zinc-950',
  'bg-amber-400 text-zinc-950',
  'bg-slate-300 text-zinc-950',
];
// setup asks for one color: it's your accent, and what's behind your face
export const avatarColorFor = (accentId) => AVATAR_COLORS[Math.max(0, ACCENT_THEMES.findIndex((t) => t.id === accentId))] || AVATAR_COLORS[0];
