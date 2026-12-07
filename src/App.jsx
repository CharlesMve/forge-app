import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  signInAnonymously,
  signInWithCustomToken,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  collection,
} from 'firebase/firestore';
import {
  Dumbbell,
  Flame,
  Calendar as CalendarIcon,
  Users,
  Plus,
  Play,
  Pause,
  Check,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  Settings,
  Trophy,
  Timer,
  Copy,
  X,
  RotateCcw,
  Sparkles,
  TrendingUp,
  Trash2,
  ArrowLeftRight,
  Volume2,
  VolumeX,
  Crown,
  Bell,
  Search,
  Download,
  Upload,
  Smartphone,
  SkipForward,
  StickyNote,
  Activity,
  Scale,
  MoreHorizontal,
  Heart,
  ShieldAlert,
  RefreshCw,
  Undo2,
  Link2,
  Unlink,
  Clock,
  Footprints,
  HelpCircle,
  LogOut,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

// ============================================================================
// FIREBASE INITIALIZATION (SAFE, OUTSIDE COMPONENT)
// ============================================================================
let app = null;
let auth = null;
let db = null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'forge-default-app';

try {
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    const firebaseConfig = JSON.parse(__firebase_config);
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  }
} catch (err) {
  console.error('Firebase init fallback (offline mode):', err);
}

// ============================================================================
// SAFE WEB AUDIO API CHIMES (iOS SAFARI FRIENDLY)
// ============================================================================
let sharedAudioCtx = null;

const playTone = (freq = 784, duration = 0.14, type = 'sine', volume = 0.14) => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, sharedAudioCtx.currentTime);
    gain.gain.setValueAtTime(volume, sharedAudioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, sharedAudioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start();
    osc.stop(sharedAudioCtx.currentTime + duration);
  } catch {
    // Gracefully ignore audio restrictions
  }
};

const playChime = () => {
  playTone(587.33, 0.12, 'triangle', 0.15);
  setTimeout(() => playTone(880, 0.24, 'triangle', 0.16), 130);
};

// ============================================================================
// SAFE MATH & SANITIZATION UTILITIES
// ============================================================================
const clampNumber = (val, min = 0, max = 9999) => {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
};

const safe1RM = (weight, reps) => {
  const w = clampNumber(weight, 0, 2500);
  const r = clampNumber(reps, 0, 100);
  if (w <= 0 || r <= 0) return 0;
  if (r === 1) return Math.round(w);
  return Math.round(w * (1 + r / 30));
};

const formatDuration = (totalSec) => {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const getDateKey = (dateInput = new Date()) => {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return getDateKey(new Date());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getStartOfWeek = () => {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
  const start = new Date(now.getFullYear(), now.getMonth(), diff);
  start.setHours(0, 0, 0, 0);
  return start;
};

const getStartOfMonth = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
};

const generateSquadCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
};

// ============================================================================
// CURATED DARK-MODE ACCENT THEMES
// ============================================================================
const ACCENT_THEMES = [
  { id: 'cobalt', name: 'Cobalt', accent: '#3B82F6', soft: '#60A5FA', muted: 'rgba(59, 130, 246, 0.14)', border: 'rgba(59, 130, 246, 0.38)', fg: '#FFFFFF' },
  { id: 'emerald', name: 'Emerald', accent: '#10B981', soft: '#34D399', muted: 'rgba(16, 185, 129, 0.14)', border: 'rgba(16, 185, 129, 0.38)', fg: '#09090B' },
  { id: 'violet', name: 'Violet', accent: '#8B5CF6', soft: '#A78BFA', muted: 'rgba(139, 92, 246, 0.14)', border: 'rgba(139, 92, 246, 0.38)', fg: '#FFFFFF' },
  { id: 'crimson', name: 'Crimson', accent: '#F43F5E', soft: '#FB7185', muted: 'rgba(244, 63, 94, 0.14)', border: 'rgba(244, 63, 94, 0.38)', fg: '#FFFFFF' },
  { id: 'cyan', name: 'Cyan', accent: '#06B6D4', soft: '#22D3EE', muted: 'rgba(6, 182, 212, 0.14)', border: 'rgba(6, 182, 212, 0.38)', fg: '#09090B' },
  { id: 'gold', name: 'Gold', accent: '#EAB308', soft: '#FACC15', muted: 'rgba(234, 179, 8, 0.14)', border: 'rgba(234, 179, 8, 0.38)', fg: '#09090B' },
  { id: 'silver', name: 'Stealth Silver', accent: '#E4E4E7', soft: '#F4F4F5', muted: 'rgba(228, 228, 231, 0.14)', border: 'rgba(228, 228, 231, 0.38)', fg: '#09090B' },
];

const getAccentTheme = (id) => ACCENT_THEMES.find((t) => t.id === id) || ACCENT_THEMES[0];

// ============================================================================
// SMART REST-DAY-AWARE STREAK ENGINE
// ============================================================================
const addDays = (date, delta) => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);
  d.setHours(0, 0, 0, 0);
  return d;
};

const computeRestAwareStreak = (workouts, weeklyTarget = 5) => {
  const goal = clampNumber(weeklyTarget, 1, 7);
  const allowedRest = Math.max(0, 7 - goal);

  if (!Array.isArray(workouts) || workouts.length === 0) {
    return {
      streak: 0,
      allowedRest,
      missedDaysBeforeToday: 0,
      restDaysRemaining: allowedRest,
      streakAliveThisWeek: true,
    };
  }

  const loggedSet = new Set();
  let firstWorkoutDate = null;

  workouts.forEach((w) => {
    if (!w?.date) return;
    const d = new Date(w.date);
    if (Number.isNaN(d.getTime())) return;
    const norm = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    loggedSet.add(getDateKey(norm));
    if (!firstWorkoutDate || norm < firstWorkoutDate) {
      firstWorkoutDate = norm;
    }
  });

  if (!firstWorkoutDate) {
    return {
      streak: 0,
      allowedRest,
      missedDaysBeforeToday: 0,
      restDaysRemaining: allowedRest,
      streakAliveThisWeek: true,
    };
  }

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = addDays(today, -1);
  const currentWeekMonday = getStartOfWeek();

  // 1. Evaluate current week: max(mondayOfCurrentWeek, firstWorkoutDate) through yesterday
  const curStart = firstWorkoutDate > currentWeekMonday ? firstWorkoutDate : currentWeekMonday;
  let missedDaysBeforeToday = 0;
  let lastMissedInCurrentWeek = null;

  if (curStart <= yesterday) {
    for (let d = new Date(curStart); d <= yesterday; d = addDays(d, 1)) {
      if (!loggedSet.has(getDateKey(d))) {
        missedDaysBeforeToday++;
        lastMissedInCurrentWeek = new Date(d);
      }
    }
  }

  const restDaysRemaining = Math.max(0, allowedRest - missedDaysBeforeToday);
  let streak = 0;

  // Count workouts in current week (including today if logged)
  if (missedDaysBeforeToday > allowedRest) {
    // Streak broke this week: count only workouts strictly AFTER lastMissedInCurrentWeek
    for (let d = addDays(lastMissedInCurrentWeek, 1); d <= today; d = addDays(d, 1)) {
      if (loggedSet.has(getDateKey(d))) streak++;
    }
    return {
      streak,
      allowedRest,
      missedDaysBeforeToday,
      restDaysRemaining: 0,
      streakAliveThisWeek: false,
    };
  }

  // Current week is alive: count all unique workout days in current week (up through today)
  for (let d = new Date(curStart); d <= today; d = addDays(d, 1)) {
    if (loggedSet.has(getDateKey(d))) streak++;
  }

  // 2. Walk backward through completed prior weeks (Monday–Sunday)
  let weekMonday = addDays(currentWeekMonday, -7);
  for (let w = 0; w < 104; w++) {
    const weekSunday = addDays(weekMonday, 6);
    if (weekSunday < firstWorkoutDate) break;

    const evalStart = firstWorkoutDate > weekMonday ? firstWorkoutDate : weekMonday;
    let missed = 0;
    let lastMissed = null;
    let loggedInWeek = 0;

    for (let d = new Date(evalStart); d <= weekSunday; d = addDays(d, 1)) {
      if (loggedSet.has(getDateKey(d))) {
        loggedInWeek++;
      } else {
        missed++;
        lastMissed = new Date(d);
      }
    }

    if (missed <= allowedRest) {
      streak += loggedInWeek;
      weekMonday = addDays(weekMonday, -7);
    } else {
      // Streak broke during this prior week: add workouts strictly AFTER lastMissed, then stop
      if (lastMissed) {
        for (let d = addDays(lastMissed, 1); d <= weekSunday; d = addDays(d, 1)) {
          if (loggedSet.has(getDateKey(d))) streak++;
        }
      }
      break;
    }
  }

  return {
    streak,
    allowedRest,
    missedDaysBeforeToday,
    restDaysRemaining,
    streakAliveThisWeek: true,
  };
};

const calculatePlates = (targetWeight, barWeight, unit = 'lbs') => {
  const plateSizes =
    unit === 'lbs'
      ? [
          { weight: 45, color: 'bg-blue-500', height: 'h-20' },
          { weight: 35, color: 'bg-amber-400', height: 'h-16' },
          { weight: 25, color: 'bg-emerald-500', height: 'h-14' },
          { weight: 10, color: 'bg-zinc-200', height: 'h-12' },
          { weight: 5, color: 'bg-rose-500', height: 'h-10' },
          { weight: 2.5, color: 'bg-zinc-400', height: 'h-8' },
          { weight: 1.25, color: 'bg-orange-400', height: 'h-7' },
        ]
      : [
          { weight: 25, color: 'bg-rose-500', height: 'h-20' },
          { weight: 20, color: 'bg-blue-500', height: 'h-18' },
          { weight: 15, color: 'bg-amber-400', height: 'h-16' },
          { weight: 10, color: 'bg-emerald-500', height: 'h-14' },
          { weight: 5, color: 'bg-zinc-200', height: 'h-12' },
          { weight: 2.5, color: 'bg-zinc-400', height: 'h-10' },
          { weight: 1.25, color: 'bg-orange-400', height: 'h-8' },
        ];

  let perSide = (clampNumber(targetWeight, 0, 2000) - clampNumber(barWeight, 0, 100)) / 2;
  if (perSide <= 0) return { plates: [], remainder: 0 };

  const plates = [];
  for (const p of plateSizes) {
    while (perSide >= p.weight - 0.001 && plates.length < 16) {
      plates.push(p);
      perSide = Math.round((perSide - p.weight) * 100) / 100;
    }
  }
  return { plates, remainder: Math.max(0, perSide) };
};

// ============================================================================
// EXERCISE LIBRARY & DEFAULT 5-DAY UPPER/LOWER STRENGTH SPLIT
// ============================================================================
const EXERCISE_LIBRARY = [
  // Chest
  { id: 'bb-bench', name: 'Barbell Bench Press', muscle: 'Chest', equipment: 'Barbell' },
  { id: 'incline-bb-bench', name: 'Incline Barbell Bench Press', muscle: 'Chest', equipment: 'Barbell' },
  { id: 'cg-bb-bench', name: 'Close-Grip Barbell Bench Press', muscle: 'Chest', equipment: 'Barbell' },
  { id: 'db-bench', name: 'Flat Dumbbell Bench Press', muscle: 'Chest', equipment: 'Dumbbell' },
  { id: 'incline-db-bench', name: 'Incline Dumbbell Press', muscle: 'Chest', equipment: 'Dumbbell' },
  { id: 'weighted-dips', name: 'Weighted Dips', muscle: 'Chest', equipment: 'Weighted BW' },
  { id: 'cable-fly', name: 'Cable Chest Fly', muscle: 'Chest', equipment: 'Cable' },
  // Back
  { id: 'pendlay-row', name: 'Pendlay Row', muscle: 'Back', equipment: 'Barbell' },
  { id: 'bb-row', name: 'Barbell Bent-Over Row', muscle: 'Back', equipment: 'Barbell' },
  { id: 'weighted-chinups', name: 'Weighted Chin-Ups', muscle: 'Back', equipment: 'Weighted BW' },
  { id: 'weighted-pullups', name: 'Weighted Pull-Ups', muscle: 'Back', equipment: 'Weighted BW' },
  { id: 'cs-db-row', name: 'Chest-Supported Dumbbell Row', muscle: 'Back', equipment: 'Dumbbell' },
  { id: 'sa-db-row', name: 'Single-Arm Dumbbell Row', muscle: 'Back', equipment: 'Dumbbell' },
  { id: 'lat-pulldown', name: 'Lat Pulldown', muscle: 'Back', equipment: 'Cable' },
  // Shoulders
  { id: 'strict-ohp', name: 'Strict Barbell Overhead Press', muscle: 'Shoulders', equipment: 'Barbell' },
  { id: 'seated-db-ohp', name: 'Seated Dumbbell Shoulder Press', muscle: 'Shoulders', equipment: 'Dumbbell' },
  { id: 'cable-face-pulls', name: 'Cable Face Pulls', muscle: 'Shoulders', equipment: 'Cable' },
  { id: 'cable-lat-raise', name: 'Cable Lateral Raises', muscle: 'Shoulders', equipment: 'Cable' },
  { id: 'db-lat-raise', name: 'Dumbbell Lateral Raises', muscle: 'Shoulders', equipment: 'Dumbbell' },
  // Quads
  { id: 'bb-back-squat', name: 'Barbell Back Squat', muscle: 'Quads', equipment: 'Barbell' },
  { id: 'bb-front-squat', name: 'Barbell Front Squat', muscle: 'Quads', equipment: 'Barbell' },
  { id: 'db-bss', name: 'Dumbbell Bulgarian Split Squat', muscle: 'Quads', equipment: 'Dumbbell' },
  { id: 'leg-press', name: 'Leg Press', muscle: 'Quads', equipment: 'Machine' },
  { id: 'leg-ext', name: 'Leg Extension', muscle: 'Quads', equipment: 'Machine' },
  // Hamstrings & Glutes
  { id: 'conv-deadlift', name: 'Conventional / Trap Bar Deadlift', muscle: 'Hamstrings/Glutes', equipment: 'Barbell' },
  { id: 'bb-rdl', name: 'Barbell RDL', muscle: 'Hamstrings/Glutes', equipment: 'Barbell' },
  { id: 'bb-hip-thrust', name: 'Barbell Hip Thrust', muscle: 'Hamstrings/Glutes', equipment: 'Barbell' },
  { id: 'nordic-curl', name: 'Nordic Hamstring Curls / GHR', muscle: 'Hamstrings/Glutes', equipment: 'Bodyweight' },
  { id: 'seated-leg-curl', name: 'Seated / Lying Leg Curls', muscle: 'Hamstrings/Glutes', equipment: 'Machine' },
  // Biceps & Triceps & Calves
  { id: 'bb-curl', name: 'Barbell / EZ-Bar Curls', muscle: 'Biceps', equipment: 'Barbell' },
  { id: 'hammer-curl', name: 'Hammer Curls', muscle: 'Biceps', equipment: 'Dumbbell' },
  { id: 'cable-oh-tri', name: 'Cable Overhead Tricep Ext.', muscle: 'Triceps', equipment: 'Cable' },
  { id: 'cable-pushdown', name: 'Cable Tricep Pushdown', muscle: 'Triceps', equipment: 'Cable' },
  { id: 'standing-calf', name: 'Standing Calf Raises', muscle: 'Calves', equipment: 'Machine' },
  { id: 'seated-calf', name: 'Seated Calf Raises', muscle: 'Calves', equipment: 'Machine' },
];

const MUSCLE_TARGETS = {
  Chest: { min: 10, max: 16 },
  Back: { min: 12, max: 18 },
  Shoulders: { min: 8, max: 14 },
  Quads: { min: 8, max: 14 },
  'Hamstrings/Glutes': { min: 8, max: 14 },
  Biceps: { min: 6, max: 12 },
  Triceps: { min: 6, max: 12 },
  Calves: { min: 6, max: 12 },
};

const DEFAULT_ABS_MOVES = [
  'Dead Bug (Slow Control)',
  'Hollow Body Hold',
  'Plank Shoulder Taps',
  'Reverse Crunches',
  'Side Plank (Left)',
  'Side Plank (Right)',
  'Bicycle Crunches',
];

const DEFAULT_ROUTINES = [
  {
    id: 'upper-a',
    name: 'Upper A',
    subtitle: 'Horizontal Strength',
    category: 'Upper',
    warmup: [
      {
        id: 'wu-ua-1',
        name: '7-Min Abs Circuit',
        type: 'Circuit Timer',
        detail: '7 moves · 45s work / 15s rest',
        workSec: 45,
        restSec: 15,
        moves: [...DEFAULT_ABS_MOVES],
      },
      { id: 'wu-ua-2', name: 'Band Pull-Aparts', type: 'Mobility / Reps', detail: '2 × 15 reps' },
      { id: 'wu-ua-3', name: 'Arm Circles & Scapular Push-Ups', type: 'Mobility / Reps', detail: '2 min controlled' },
    ],
    exercises: [
      { id: 'bb-bench', targetSets: 4, targetReps: '4-6', restSec: 180, supersetGroup: null, note: '' },
      { id: 'pendlay-row', targetSets: 4, targetReps: '5-8', restSec: 150, supersetGroup: null, note: '' },
      { id: 'seated-db-ohp', targetSets: 3, targetReps: '8-10', restSec: 120, supersetGroup: null, note: '' },
      { id: 'weighted-chinups', targetSets: 3, targetReps: '6-8', restSec: 120, supersetGroup: 'ss-1', note: '' },
      { id: 'cable-face-pulls', targetSets: 3, targetReps: '15', restSec: 120, supersetGroup: 'ss-1', note: '' },
    ],
    cooldown: [
      { id: 'cd-ua-1', name: 'Doorway Pec Stretch', durationSec: 45, perSide: true, note: 'Gentle chest opener' },
      { id: 'cd-ua-2', name: 'Dead Hang Lat Decompression', durationSec: 45, perSide: false, note: 'Relax shoulders' },
      { id: 'cd-ua-3', name: 'Thoracic Thread-the-Needle', durationSec: 45, perSide: true, note: 'Exhale into twist' },
    ],
  },
  {
    id: 'lower-a',
    name: 'Lower A',
    subtitle: 'Quad Focus',
    category: 'Lower',
    warmup: [
      { id: 'wu-la-1', name: '1-Mile Easy Run', type: 'Run / Cardio', detail: 'Conversational warm-up pace' },
      { id: 'wu-la-2', name: 'Bodyweight Deep Squats', type: 'Mobility / Reps', detail: '10 slow reps' },
      { id: 'wu-la-3', name: 'Front & Lateral Leg Swings', type: 'Mobility / Reps', detail: '10 / side' },
    ],
    exercises: [
      { id: 'bb-back-squat', targetSets: 4, targetReps: '5', restSec: 180, supersetGroup: null, note: '' },
      { id: 'bb-rdl', targetSets: 3, targetReps: '8', restSec: 150, supersetGroup: null, note: '205 lb starting anchor' },
      { id: 'db-bss', targetSets: 3, targetReps: '8', restSec: 90, supersetGroup: null, note: '8 / leg' },
      { id: 'standing-calf', targetSets: 4, targetReps: '12', restSec: 90, supersetGroup: 'ss-1', note: '250 lb anchor' },
      { id: 'seated-leg-curl', targetSets: 3, targetReps: '10-12', restSec: 90, supersetGroup: 'ss-1', note: '' },
    ],
    cooldown: [
      { id: 'cd-la-1', name: 'Couch Quad Stretch', durationSec: 60, perSide: true, note: 'Squeeze glute gently' },
      { id: 'cd-la-2', name: 'Seated Hamstring Fold', durationSec: 60, perSide: false, note: 'Keep spine tall' },
      { id: 'cd-la-3', name: 'Wall Calf Stretch', durationSec: 45, perSide: true, note: 'Heel flat to floor' },
    ],
  },
  {
    id: 'upper-b',
    name: 'Upper B',
    subtitle: 'Vertical Strength',
    category: 'Upper',
    warmup: [
      {
        id: 'wu-ub-1',
        name: '7-Min Abs Circuit',
        type: 'Circuit Timer',
        detail: '7 moves · 45s work / 15s rest',
        workSec: 45,
        restSec: 15,
        moves: [...DEFAULT_ABS_MOVES],
      },
      { id: 'wu-ub-2', name: 'Band Dislocates & Pull-Aparts', type: 'Mobility / Reps', detail: '2 × 15 reps' },
      { id: 'wu-ub-3', name: 'Wall Slides', type: 'Mobility / Reps', detail: '2 × 10 reps' },
    ],
    exercises: [
      { id: 'strict-ohp', targetSets: 4, targetReps: '4-6', restSec: 180, supersetGroup: null, note: '85–95 lb starting anchor' },
      { id: 'weighted-pullups', targetSets: 4, targetReps: '5-6', restSec: 150, supersetGroup: null, note: '' },
      { id: 'weighted-dips', targetSets: 3, targetReps: '6-8', restSec: 120, supersetGroup: null, note: '' },
      { id: 'cs-db-row', targetSets: 3, targetReps: '8-10', restSec: 90, supersetGroup: 'ss-1', note: '' },
      { id: 'cable-lat-raise', targetSets: 3, targetReps: '12-15', restSec: 90, supersetGroup: 'ss-1', note: '12–15 / side' },
    ],
    cooldown: [
      { id: 'cd-ub-1', name: 'Overhead Tricep & Lat Stretch', durationSec: 45, perSide: true, note: '' },
      { id: 'cd-ub-2', name: 'Cross-Body Shoulder Stretch', durationSec: 45, perSide: true, note: '' },
      { id: 'cd-ub-3', name: "Child's Pose Lat Reach", durationSec: 60, perSide: false, note: 'Walk hands slightly left/right' },
    ],
  },
  {
    id: 'lower-b',
    name: 'Lower B',
    subtitle: 'Posterior Focus',
    category: 'Lower',
    warmup: [
      { id: 'wu-lb-1', name: '1-Mile Easy Run', type: 'Run / Cardio', detail: 'Conversational warm-up pace' },
      { id: 'wu-lb-2', name: 'Glute Bridges', type: 'Mobility / Reps', detail: '15 reps' },
      { id: 'wu-lb-3', name: "World's Greatest Stretch", type: 'Mobility / Reps', detail: '5 / side' },
    ],
    exercises: [
      { id: 'conv-deadlift', targetSets: 3, targetReps: '5', restSec: 210, supersetGroup: null, note: '' },
      { id: 'bb-front-squat', targetSets: 3, targetReps: '6-8', restSec: 150, supersetGroup: null, note: '' },
      { id: 'bb-hip-thrust', targetSets: 3, targetReps: '8-10', restSec: 120, supersetGroup: null, note: '320 lb anchor' },
      { id: 'nordic-curl', targetSets: 3, targetReps: '6-8', restSec: 120, supersetGroup: 'ss-1', note: '' },
      { id: 'standing-calf', targetSets: 3, targetReps: '12-15', restSec: 120, supersetGroup: 'ss-1', note: '' },
    ],
    cooldown: [
      { id: 'cd-lb-1', name: 'Pigeon / Figure-4 Glute Stretch', durationSec: 60, perSide: true, note: '' },
      { id: 'cd-lb-2', name: 'Supine Hamstring Stretch', durationSec: 60, perSide: true, note: '' },
      { id: 'cd-lb-3', name: 'Lying Spinal Twist', durationSec: 45, perSide: true, note: 'Keep shoulders flat' },
    ],
  },
  {
    id: 'upper-c',
    name: 'Upper C',
    subtitle: 'Lockout & Mass',
    category: 'Upper',
    warmup: [
      {
        id: 'wu-uc-1',
        name: '7-Min Abs Circuit',
        type: 'Circuit Timer',
        detail: '7 moves · 45s work / 15s rest',
        workSec: 45,
        restSec: 15,
        moves: [...DEFAULT_ABS_MOVES],
      },
      { id: 'wu-uc-2', name: 'Band Pull-Aparts', type: 'Mobility / Reps', detail: '2 × 15 reps' },
      { id: 'wu-uc-3', name: 'Light DB External Rotations', type: 'Mobility / Reps', detail: '2 × 12 / side' },
    ],
    exercises: [
      { id: 'incline-bb-bench', targetSets: 4, targetReps: '6-8', restSec: 150, supersetGroup: null, note: '' },
      { id: 'sa-db-row', targetSets: 4, targetReps: '8-10', restSec: 90, supersetGroup: null, note: '8–10 / side' },
      { id: 'cg-bb-bench', targetSets: 3, targetReps: '6-8', restSec: 120, supersetGroup: null, note: '' },
      { id: 'bb-curl', targetSets: 3, targetReps: '8-10', restSec: 90, supersetGroup: 'ss-1', note: '' },
      { id: 'cable-oh-tri', targetSets: 3, targetReps: '10-12', restSec: 90, supersetGroup: 'ss-1', note: '' },
    ],
    cooldown: [
      { id: 'cd-uc-1', name: 'Wall Bicep & Chest Opener', durationSec: 45, perSide: true, note: '' },
      { id: 'cd-uc-2', name: 'Overhead Tricep Stretch', durationSec: 45, perSide: true, note: '' },
      { id: 'cd-uc-3', name: 'Upper Trap & Neck Release', durationSec: 30, perSide: true, note: '' },
    ],
  },
];

const AVATAR_COLORS = [
  'bg-blue-500 text-white',
  'bg-emerald-500 text-zinc-950',
  'bg-violet-500 text-white',
  'bg-rose-500 text-white',
  'bg-cyan-400 text-zinc-950',
  'bg-amber-400 text-zinc-950',
];

const sanitizeRoutine = (r) => ({
  id: r?.id || `day-${Date.now()}`,
  name: String(r?.name || 'Workout Day').slice(0, 40),
  subtitle: String(r?.subtitle || '').slice(0, 60),
  category: ['Upper', 'Lower', 'Custom'].includes(r?.category) ? r.category : 'Custom',
  warmup: Array.isArray(r?.warmup) ? r.warmup : [],
  exercises: Array.isArray(r?.exercises) ? r.exercises : [],
  cooldown: Array.isArray(r?.cooldown) ? r.cooldown : [],
});

// ============================================================================
// ROOT ERROR BOUNDARY (BULLETPROOF CRASH RECOVERY)
// ============================================================================
class ForgeErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMsg: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, errorMsg: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error, info) {
    console.error('FORGE ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[100dvh] bg-[#09090B] text-zinc-100 flex items-center justify-center p-6">
          <div className="max-w-sm w-full bg-[#131316] border border-white/10 rounded-3xl p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-blue-500/15 text-blue-400 flex items-center justify-center mx-auto">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold">FORGE hit a snag</h2>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Your workout data is safely synced. Reload the interface to continue seamlessly.
            </p>
            <p className="text-[11px] font-mono text-zinc-500 bg-black/40 p-2 rounded-xl truncate">
              {this.state.errorMsg}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="w-full py-3 rounded-2xl bg-blue-500 text-white font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition"
            >
              <RefreshCw className="w-4 h-4" /> Reload FORGE
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ============================================================================
// MAIN FORGE APPLICATION (TUNED FOR IPHONE PRO MAX PWA)
// ============================================================================
function ForgeAppInner() {
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  const [profile, setProfile] = useState({
    displayName: 'Athlete',
    avatarColor: AVATAR_COLORS[0],
    accentColor: 'cobalt',
    unit: 'lbs',
    barWeight: 45,
    weeklyTarget: 5,
    soundEnabled: true,
    squadCode: '',
    routines: DEFAULT_ROUTINES,
    pinnedNotes: {},
    customExercises: [],
    onboarded: true,
  });

  const [workouts, setWorkouts] = useState([]);
  const [bodyweightLogs, setBodyweightLogs] = useState([]);
  const [squadMembers, setSquadMembers] = useState([]);
  const [squadFeed, setSquadFeed] = useState([]);
  const [demoRivalEnabled, setDemoRivalEnabled] = useState(true);

  // Navigation & UI
  const [activeTab, setActiveTab] = useState('today');
  const [toast, setToast] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showAddToHome, setShowAddToHome] = useState(false);
  const [showStreakInfo, setShowStreakInfo] = useState(false);
  const [editingRoutineId, setEditingRoutineId] = useState(null);
  const [showRoutineTransfer, setShowRoutineTransfer] = useState(false);

  // Active Workout State (Wall-clock timestamps for iOS lock-screen resilience)
  const [activeWorkout, setActiveWorkout] = useState(null);
  const [workoutMinimized, setWorkoutMinimized] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());
  const [restEndTime, setRestEndTime] = useState(null);
  const [restTotalSec, setRestTotalSec] = useState(120);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals
  const [plateCalcWeight, setPlateCalcWeight] = useState(null);
  const [finishModalOpen, setFinishModalOpen] = useState(false);

  const showToast = useCallback((msg, undoFn = null) => {
    const id = Date.now();
    setToast({ msg, undoFn, id });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, undoFn ? 4500 : 2800);
  }, []);

  const allExercises = useMemo(
    () => [...EXERCISE_LIBRARY, ...(Array.isArray(profile.customExercises) ? profile.customExercises : [])],
    [profile.customExercises]
  );

  const getExerciseMeta = useCallback(
    (id) => allExercises.find((e) => e.id === id) || { id, name: id, muscle: 'Other', equipment: 'Barbell' },
    [allExercises]
  );

  // ============================================================================
  // 1. FIREBASE AUTH INIT
  // ============================================================================
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Auth error:', err);
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // ============================================================================
  // 2. FIRESTORE PRIVATE SYNC
  // ============================================================================
  useEffect(() => {
    if (!user || !db) return;

    const profileRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main');
    const unsubProfile = onSnapshot(
      profileRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setProfile((prev) => ({
            ...prev,
            ...data,
            routines:
              Array.isArray(data.routines) && data.routines.length > 0
                ? data.routines.map(sanitizeRoutine)
                : DEFAULT_ROUTINES,
          }));
        } else {
          setDoc(profileRef, {
            displayName: 'Athlete',
            avatarColor: AVATAR_COLORS[0],
            accentColor: 'cobalt',
            unit: 'lbs',
            barWeight: 45,
            weeklyTarget: 5,
            soundEnabled: true,
            squadCode: '',
            routines: DEFAULT_ROUTINES,
            pinnedNotes: {},
            customExercises: [],
            onboarded: true,
          }).catch((e) => console.error('Profile seed error:', e));
        }
      },
      (err) => console.error('Profile snapshot error:', err)
    );

    const workoutsRef = collection(db, 'artifacts', appId, 'users', user.uid, 'workouts');
    const unsubWorkouts = onSnapshot(
      workoutsRef,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
        setWorkouts(list);
      },
      (err) => console.error('Workouts snapshot error:', err)
    );

    const bwRef = collection(db, 'artifacts', appId, 'users', user.uid, 'bodyweight');
    const unsubBw = onSnapshot(
      bwRef,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => new Date(a.date || 0) - new Date(b.date || 0));
        setBodyweightLogs(list);
      },
      (err) => console.error('Bodyweight snapshot error:', err)
    );

    const sessionRef = doc(db, 'artifacts', appId, 'users', user.uid, 'active_session', 'current');
    const unsubSession = onSnapshot(
      sessionRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (data?.active && data?.payload) {
            setActiveWorkout((prev) => prev || data.payload);
          }
        }
      },
      (err) => console.error('Session recovery error:', err)
    );

    return () => {
      unsubProfile();
      unsubWorkouts();
      unsubBw();
      unsubSession();
    };
  }, [user]);

  useEffect(() => {
    if (!user || !db) return;
    const sessionRef = doc(db, 'artifacts', appId, 'users', user.uid, 'active_session', 'current');
    if (activeWorkout) {
      setDoc(sessionRef, { active: true, payload: activeWorkout, updatedAt: Date.now() }).catch(() => {});
    } else {
      setDoc(sessionRef, { active: false, payload: null, updatedAt: Date.now() }).catch(() => {});
    }
  }, [activeWorkout, user]);

  // ============================================================================
  // 3. FIRESTORE SQUAD SYNC
  // ============================================================================
  useEffect(() => {
    if (!user || !db || !profile.squadCode) {
      setSquadMembers([]);
      setSquadFeed([]);
      return;
    }

    const membersRef = collection(db, 'artifacts', appId, 'public', 'data', 'squad_members');
    const unsubMembers = onSnapshot(
      membersRef,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((m) => m.squadCode === profile.squadCode);
        setSquadMembers(list);
      },
      (err) => console.error('Squad members error:', err)
    );

    const feedRef = collection(db, 'artifacts', appId, 'public', 'data', 'squad_feed');
    const unsubFeed = onSnapshot(
      feedRef,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((f) => f.squadCode === profile.squadCode)
          .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
          .slice(0, 25);
        setSquadFeed(list);
      },
      (err) => console.error('Squad feed error:', err)
    );

    return () => {
      unsubMembers();
      unsubFeed();
    };
  }, [user, profile.squadCode]);

  const updateProfile = useCallback(
    async (patch) => {
      setProfile((prev) => ({ ...prev, ...patch }));
      if (!user || !db) return;
      try {
        const profileRef = doc(db, 'artifacts', appId, 'users', user.uid, 'profile', 'main');
        await setDoc(profileRef, patch, { merge: true });
      } catch (err) {
        console.error('Update profile error:', err);
      }
    },
    [user]
  );

  // ============================================================================
  // WALL-CLOCK HEARTBEAT
  // ============================================================================
  useEffect(() => {
    if (!activeWorkout && !restEndTime) return;
    const iv = setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (restEndTime && now >= restEndTime) {
        setRestEndTime(null);
        if (profile.soundEnabled) playChime();
      }
    }, 500);
    return () => clearInterval(iv);
  }, [activeWorkout, restEndTime, profile.soundEnabled]);

  const workoutElapsedSec = activeWorkout ? Math.max(0, Math.floor((nowTick - activeWorkout.startedAt) / 1000)) : 0;
  const restRemainingSec = restEndTime ? Math.max(0, Math.ceil((restEndTime - nowTick) / 1000)) : 0;

  // ============================================================================
  // DERIVED ANALYTICS & STATS
  // ============================================================================
  const stats = useMemo(() => {
    const startWeek = getStartOfWeek();
    const startMonth = getStartOfMonth();

    const weekWorkouts = workouts.filter((w) => new Date(w.date) >= startWeek);
    const monthWorkouts = workouts.filter((w) => new Date(w.date) >= startMonth);

    const uniqueWeekDaysSet = new Set(weekWorkouts.map((w) => getDateKey(w.date)));
    const uniqueMonthDays = new Set(monthWorkouts.map((w) => getDateKey(w.date))).size;
    const streakInfo = computeRestAwareStreak(workouts, profile.weeklyTarget);

    const weekVolume = weekWorkouts.reduce((sum, w) => sum + (Number(w.totalVolume) || 0), 0);

    const weekStrip = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(startWeek);
      d.setDate(startWeek.getDate() + i);
      const key = getDateKey(d);
      return {
        label: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][i],
        key,
        done: uniqueWeekDaysSet.has(key),
        isToday: key === getDateKey(new Date()),
      };
    });

    const lastExerciseMap = {};
    const prMap = {};
    const recentPRs = [];
    let prsWeek = 0;

    [...workouts].reverse().forEach((w) => {
      if (new Date(w.date) >= startWeek && w.prsCount) prsWeek += w.prsCount;
      if (Array.isArray(w.prs)) {
        w.prs.forEach((p) => recentPRs.push({ ...p, date: w.date }));
      }
      (w.exercises || []).forEach((ex) => {
        const workingSets = (ex.sets || []).filter((s) => s.completed && s.type !== 'W');
        if (workingSets.length > 0) {
          lastExerciseMap[ex.id] = { date: w.date, sets: workingSets };
        }
        workingSets.forEach((s) => {
          const wVal = clampNumber(s.weight, 0, 2500);
          const rVal = clampNumber(s.reps, 0, 100);
          const e1rm = safe1RM(wVal, rVal);
          const cur = prMap[ex.id] || { best1RM: 0, bestWeight: 0, bestVolume: 0, date: w.date };
          if (e1rm > cur.best1RM) {
            cur.best1RM = e1rm;
            cur.date = w.date;
          }
          if (wVal > cur.bestWeight) cur.bestWeight = wVal;
          if (wVal * rVal > cur.bestVolume) cur.bestVolume = Math.round(wVal * rVal);
          prMap[ex.id] = cur;
        });
      });
    });

    const muscleVolume = {};
    Object.keys(MUSCLE_TARGETS).forEach((m) => (muscleVolume[m] = 0));
    weekWorkouts.forEach((w) => {
      (w.exercises || []).forEach((ex) => {
        const meta = getExerciseMeta(ex.id);
        const count = (ex.sets || []).filter((s) => s.completed && s.type !== 'W').length;
        if (muscleVolume[meta.muscle] !== undefined) muscleVolume[meta.muscle] += count;
      });
    });

    let nextRoutine = profile.routines[0] || DEFAULT_ROUTINES[0];
    if (workouts.length > 0 && profile.routines.length > 0) {
      const idx = profile.routines.findIndex((r) => r.id === workouts[0].routineId);
      if (idx !== -1) nextRoutine = profile.routines[(idx + 1) % profile.routines.length];
    }

    const lastByRoutine = {};
    workouts.forEach((w) => {
      if (w.routineId && !lastByRoutine[w.routineId]) {
        lastByRoutine[w.routineId] = w.date;
      }
    });

    return {
      weekWorkouts,
      monthWorkouts,
      weekVolume,
      uniqueWeekDays: uniqueWeekDaysSet.size,
      uniqueMonthDays,
      streak: streakInfo.streak,
      allowedRest: streakInfo.allowedRest,
      restDaysRemaining: streakInfo.restDaysRemaining,
      streakAliveThisWeek: streakInfo.streakAliveThisWeek,
      weekStrip,
      lastExerciseMap,
      prMap,
      recentPRs: recentPRs.reverse().slice(0, 4),
      muscleVolume,
      nextRoutine,
      lastByRoutine,
      prsWeek,
    };
  }, [workouts, profile.routines, profile.weeklyTarget, getExerciseMeta]);

  useEffect(() => {
    if (!user || !db || !profile.squadCode) return;
    const memberRef = doc(
      db,
      'artifacts',
      appId,
      'public',
      'data',
      'squad_members',
      `${profile.squadCode}_${user.uid}`
    );
    setDoc(
      memberRef,
      {
        squadCode: profile.squadCode,
        uid: user.uid,
        name: profile.displayName || 'Athlete',
        avatarColor: profile.avatarColor || AVATAR_COLORS[0],
        weeklyTarget: profile.weeklyTarget || 5,
        workoutsCountWeek: stats.uniqueWeekDays,
        workoutsCountMonth: stats.uniqueMonthDays,
        workoutsCountAll: workouts.length,
        streak: stats.streak,
        prsWeek: stats.prsWeek,
        lastActive: new Date().toISOString(),
      },
      { merge: true }
    ).catch(() => {});
  }, [
    user,
    profile.squadCode,
    profile.displayName,
    profile.avatarColor,
    profile.weeklyTarget,
    stats.uniqueWeekDays,
    stats.uniqueMonthDays,
    stats.streak,
    stats.prsWeek,
    workouts.length,
  ]);

  // ============================================================================
  // START & FINISH WORKOUT
  // ============================================================================
  const startWorkout = (routine = null) => {
    const isCustom = !routine;
    const base = isCustom
      ? { id: 'custom', name: 'Freestyle Session', subtitle: 'Custom Workout', category: 'Custom', warmup: [], exercises: [], cooldown: [] }
      : sanitizeRoutine(routine);

    const exercises = base.exercises.map((ex) => {
      const prev = stats.lastExerciseMap[ex.id];
      const targetSets = ex.targetSets || 3;
      const defaultW = prev?.sets?.[0]?.weight ?? '';
      const parsedReps = parseInt(String(ex.targetReps).split('-')[0], 10) || 8;

      const sets = Array.from({ length: targetSets }, (_, idx) => ({
        id: `${ex.id}-${Date.now()}-${idx}`,
        type: 'N',
        weight: prev?.sets?.[idx]?.weight ?? defaultW,
        reps: prev?.sets?.[idx]?.reps ?? parsedReps,
        rir: '',
        completed: false,
      }));
      return { ...ex, sets };
    });

    setActiveWorkout({
      routineId: base.id,
      name: base.name,
      subtitle: base.subtitle,
      category: base.category,
      startedAt: Date.now(),
      phase: base.warmup.length > 0 ? 'warmup' : 'lifts',
      warmup: base.warmup.map((w) => ({ ...w, completed: false })),
      exercises,
      cooldown: base.cooldown.map((c) => ({ ...c, completed: false })),
      runTime: '',
      sessionNote: '',
    });
    setWorkoutMinimized(false);
    setNowTick(Date.now());
  };

  const finishWorkout = async (sessionNote = '', saveToTemplate = false, shareToSquad = true) => {
    if (!activeWorkout || isSubmitting) return;
    setIsSubmitting(true);

    try {
      const durationSec = Math.max(60, Math.floor((Date.now() - activeWorkout.startedAt) / 1000));
      let totalVolume = 0;
      let completedSets = 0;
      const newPRs = [];

      activeWorkout.exercises.forEach((ex) => {
        const prevPR = stats.prMap[ex.id] || { best1RM: 0, bestWeight: 0 };
        let exBest1RM = 0;
        let exBestWeight = 0;

        ex.sets.forEach((s) => {
          if (s.completed && s.type !== 'W') {
            const w = clampNumber(s.weight, 0, 2500);
            const r = clampNumber(s.reps, 0, 100);
            totalVolume += w * r;
            completedSets++;
            const e1rm = safe1RM(w, r);
            if (e1rm > exBest1RM) exBest1RM = e1rm;
            if (w > exBestWeight) exBestWeight = w;
          }
        });

        if (exBest1RM > 0 && (exBest1RM > prevPR.best1RM || exBestWeight > prevPR.bestWeight)) {
          newPRs.push({
            exerciseId: ex.id,
            name: getExerciseMeta(ex.id).name,
            best1RM: exBest1RM,
            bestWeight: exBestWeight,
          });
        }
      });

      const workoutDoc = {
        routineId: activeWorkout.routineId,
        name: activeWorkout.name,
        category: activeWorkout.category,
        date: new Date().toISOString(),
        durationSec,
        totalVolume: Math.round(totalVolume),
        completedSets,
        prsCount: newPRs.length,
        prs: newPRs,
        warmupDone: activeWorkout.warmup.some((w) => w.completed),
        cooldownDone: activeWorkout.cooldown.some((c) => c.completed),
        runTime: activeWorkout.runTime || '',
        sessionNote: String(sessionNote || '').slice(0, 300),
        exercises: activeWorkout.exercises.map((ex) => ({
          id: ex.id,
          supersetGroup: ex.supersetGroup || null,
          sets: ex.sets.filter((s) => s.completed),
        })),
      };

      if (user && db) {
        await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'workouts'), workoutDoc);
        if (shareToSquad && profile.squadCode) {
          await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'squad_feed'), {
            squadCode: profile.squadCode,
            uid: user.uid,
            userName: profile.displayName || 'Athlete',
            avatarColor: profile.avatarColor || AVATAR_COLORS[0],
            type: 'workout',
            title: `Finished ${activeWorkout.name}`,
            summary: `${Math.round(durationSec / 60)}m · ${completedSets} sets · ${Math.round(totalVolume).toLocaleString()} ${profile.unit}`,
            prsCount: newPRs.length,
            createdAt: new Date().toISOString(),
            reactions: { fire: [], fist: [], trophy: [] },
          });
        }
      } else {
        setWorkouts((prev) => [{ id: `local-${Date.now()}`, ...workoutDoc }, ...prev]);
      }

      if (saveToTemplate && activeWorkout.routineId !== 'custom') {
        const updatedRoutines = profile.routines.map((r) =>
          r.id === activeWorkout.routineId
            ? {
                ...r,
                warmup: activeWorkout.warmup.map(({ completed, ...rest }) => rest),
                exercises: activeWorkout.exercises.map(({ sets, ...rest }) => ({
                  ...rest,
                  targetSets: Math.max(1, sets.filter((s) => s.type !== 'W').length),
                })),
                cooldown: activeWorkout.cooldown.map(({ completed, ...rest }) => rest),
              }
            : r
        );
        await updateProfile({ routines: updatedRoutines });
      }

      setActiveWorkout(null);
      setRestEndTime(null);
      setFinishModalOpen(false);
      showToast(
        newPRs.length > 0
          ? `Workout saved · ${newPRs.length} new PR${newPRs.length > 1 ? 's' : ''}!`
          : 'Workout saved!'
      );
    } catch (err) {
      console.error('Finish workout error:', err);
      showToast('Could not save workout — try again');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeTheme = useMemo(() => getAccentTheme(profile.accentColor), [profile.accentColor]);
  const isCloudSynced = Boolean(user && db);

  if (!authReady) {
    return (
      <div className="min-h-[100dvh] bg-[#09090B] text-zinc-100 flex flex-col items-center justify-center gap-3">
        <div
          className="w-12 h-12 rounded-2xl flex items-center justify-center"
          style={{ backgroundColor: activeTheme.accent, color: activeTheme.fg }}
        >
          <Dumbbell className="w-7 h-7" />
        </div>
        <p className="text-sm font-bold tracking-[0.25em] uppercase text-zinc-500">FORGE</p>
      </div>
    );
  }

  const editingRoutine = profile.routines.find((r) => r.id === editingRoutineId) || null;

  return (
    <div
      className="min-h-[100dvh] bg-[#09090B] text-zinc-100 font-sans antialiased"
      style={{
        '--accent': activeTheme.accent,
        '--accent-soft': activeTheme.soft,
        '--accent-muted': activeTheme.muted,
        '--accent-border': activeTheme.border,
        '--accent-fg': activeTheme.fg,
        WebkitTapHighlightColor: 'transparent',
        overscrollBehaviorY: 'none',
      }}
    >
      <style>{`
        html, body {
          background-color: #09090B;
          overscroll-behavior-y: none;
          -webkit-tap-highlight-color: transparent;
        }
        @keyframes forgeFadeUp {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes forgeSlideUp {
          from { opacity: 0; transform: translateY(24px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes forgePop {
          0% { transform: scale(0.88); }
          50% { transform: scale(1.08); }
          100% { transform: scale(1); }
        }
        .forge-fade { animation: forgeFadeUp 220ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        .forge-sheet { animation: forgeSlideUp 260ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        .forge-pop { animation: forgePop 220ms cubic-bezier(0.22, 1, 0.36, 1); }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        .accent-bg { background-color: var(--accent); color: var(--accent-fg); }
        .accent-text { color: var(--accent-soft); }
        .accent-muted-bg { background-color: var(--accent-muted); color: var(--accent-soft); }
        .accent-border { border-color: var(--accent-border); }
        .accent-stroke { stroke: var(--accent); }
        .accent-left { border-left: 3px solid var(--accent); }
        .accent-focus:focus { box-shadow: 0 0 0 1.5px var(--accent); }
        @media (prefers-reduced-motion: reduce) {
          .forge-fade, .forge-sheet, .forge-pop { animation: none !important; }
        }
      `}</style>

      <div className="w-full max-w-[480px] mx-auto min-h-[100dvh] relative flex flex-col pb-28">
        {/* Toast / Undo Snackbar (Safe-Area Aware) */}
        {toast && (
          <div
            style={{ top: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
            className="fixed left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-full bg-[#1C1C21] border border-white/15 text-zinc-100 text-sm font-semibold shadow-2xl flex items-center gap-3 forge-fade whitespace-nowrap"
          >
            <span>{toast.msg}</span>
            {toast.undoFn && (
              <button
                onClick={() => {
                  toast.undoFn();
                  setToast(null);
                }}
                className="accent-text font-bold flex items-center gap-1"
              >
                <Undo2 className="w-4 h-4" /> Undo
              </button>
            )}
          </div>
        )}

        {/* MAIN TAB CONTENT */}
        <main key={activeTab} className="flex-1 flex flex-col forge-fade">
          {activeTab === 'today' && (
            <TodayTab
              profile={profile}
              activeTheme={activeTheme}
              stats={stats}
              workouts={workouts}
              squadMembers={squadMembers}
              demoRivalEnabled={demoRivalEnabled}
              activeWorkout={activeWorkout}
              isCloudSynced={isCloudSynced}
              getExerciseMeta={getExerciseMeta}
              onStartOrResume={() => (activeWorkout ? setWorkoutMinimized(false) : startWorkout(stats.nextRoutine))}
              onPreviewRoutine={(id) => {
                setEditingRoutineId(id);
                setActiveTab('workouts');
              }}
              onOpenStreakInfo={() => setShowStreakInfo(true)}
              onOpenSettings={() => setShowSettings(true)}
              onGoSquad={() => setActiveTab('squad')}
            />
          )}

          {activeTab === 'workouts' && (
            editingRoutine ? (
              <DayDetailEditor
                routine={editingRoutine}
                allExercises={allExercises}
                getExerciseMeta={getExerciseMeta}
                onBack={() => setEditingRoutineId(null)}
                onStart={() => startWorkout(editingRoutine)}
                onSave={(updated) => {
                  const next = profile.routines.map((r) => (r.id === updated.id ? sanitizeRoutine(updated) : r));
                  updateProfile({ routines: next });
                }}
                onDuplicate={(r) => {
                  const copy = { ...sanitizeRoutine(r), id: `day-${Date.now()}`, name: `${r.name} Copy` };
                  updateProfile({ routines: [...profile.routines, copy] });
                  setEditingRoutineId(copy.id);
                  showToast('Routine duplicated');
                }}
                onDelete={(id) => {
                  updateProfile({ routines: profile.routines.filter((r) => r.id !== id) });
                  setEditingRoutineId(null);
                  showToast('Routine deleted');
                }}
                onAddCustomExercise={(ex) => {
                  updateProfile({ customExercises: [...(profile.customExercises || []), ex] });
                  showToast(`Added ${ex.name}`);
                }}
                showToast={showToast}
              />
            ) : (
              <WorkoutsTab
                routines={profile.routines}
                lastByRoutine={stats.lastByRoutine}
                onSelectRoutine={(id) => setEditingRoutineId(id)}
                onStartRoutine={startWorkout}
                onCreateRoutine={() => {
                  const fresh = {
                    id: `day-${Date.now()}`,
                    name: 'New Day',
                    subtitle: 'Custom Split',
                    category: 'Custom',
                    warmup: [],
                    exercises: [],
                    cooldown: [],
                  };
                  updateProfile({ routines: [...profile.routines, fresh] });
                  setEditingRoutineId(fresh.id);
                }}
                onRestoreDefaults={() => {
                  updateProfile({ routines: DEFAULT_ROUTINES });
                  showToast('Restored 5-Day Upper/Lower Split');
                }}
                onOpenTransfer={() => setShowRoutineTransfer(true)}
                onOpenPlateCalc={() => setPlateCalcWeight(135)}
                onStartFreestyle={() => startWorkout(null)}
              />
            )
          )}

          {activeTab === 'progress' && (
            <ProgressTab
              profile={profile}
              activeTheme={activeTheme}
              stats={stats}
              workouts={workouts}
              bodyweightLogs={bodyweightLogs}
              allExercises={allExercises}
              getExerciseMeta={getExerciseMeta}
              onLogBodyweight={async (w) => {
                const val = clampNumber(w, 20, 800);
                if (!val) return;
                if (user && db) {
                  await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'bodyweight'), {
                    weight: val,
                    date: new Date().toISOString(),
                  });
                } else {
                  setBodyweightLogs((prev) => [...prev, { id: `bw-${Date.now()}`, weight: val, date: new Date().toISOString() }]);
                }
                showToast(`Logged ${val} ${profile.unit}`);
              }}
              onDeleteWorkout={async (id) => {
                if (user && db) {
                  await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'workouts', id));
                } else {
                  setWorkouts((prev) => prev.filter((w) => w.id !== id));
                }
                showToast('Session deleted');
              }}
            />
          )}

          {activeTab === 'squad' && (
            <SquadTab
              user={user}
              profile={profile}
              stats={stats}
              isCloudSynced={isCloudSynced}
              squadMembers={squadMembers}
              squadFeed={squadFeed}
              demoRivalEnabled={demoRivalEnabled}
              setDemoRivalEnabled={setDemoRivalEnabled}
              updateProfile={updateProfile}
              showToast={showToast}
            />
          )}
        </main>

        {/* FLOATING MINIMIZED WORKOUT DOCK */}
        {activeWorkout && workoutMinimized && (
          <div
            style={{ bottom: 'calc(max(calc(env(safe-area-inset-bottom, 0px) + 6px), 14px) + 68px)' }}
            className="fixed left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[448px] z-40 forge-sheet"
          >
            <button
              onClick={() => setWorkoutMinimized(false)}
              className="w-full min-h-[56px] rounded-[20px] bg-[#131316] border accent-border px-4 py-3 shadow-2xl flex items-center justify-between active:scale-[0.98] transition"
            >
              <div className="flex items-center gap-3">
                <span className="w-2.5 h-2.5 rounded-full animate-pulse" style={{ backgroundColor: activeTheme.accent }} />
                <div className="text-left">
                  <p className="text-[15px] font-bold text-zinc-100 leading-tight">{activeWorkout.name}</p>
                  <p className="text-[13px] font-mono text-zinc-400">
                    {formatDuration(workoutElapsedSec)}
                    {restRemainingSec > 0 ? ` · Rest ${formatDuration(restRemainingSec)}` : ' · Tap to resume'}
                  </p>
                </div>
              </div>
              <ChevronUp className="w-5 h-5 accent-text" />
            </button>
          </div>
        )}

        {/* NATIVE IOS BOTTOM TAB BAR */}
        <nav
          className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-30 bg-[#09090B]/90 backdrop-blur-xl border-t border-white/[0.08] pt-2.5"
          style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 6px), 14px)' }}
        >
          <div className="grid grid-cols-4 px-2">
            {[
              { id: 'today', label: 'Today', icon: Flame },
              { id: 'workouts', label: 'Workouts', icon: Dumbbell },
              { id: 'progress', label: 'Progress', icon: TrendingUp },
              { id: 'squad', label: 'Squad', icon: Users },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id !== 'workouts') setEditingRoutineId(null);
                  }}
                  className={`min-h-[48px] flex flex-col items-center justify-center rounded-xl transition active:scale-[0.94] ${
                    active ? 'accent-text' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <Icon className={`w-6 h-6 ${active ? 'stroke-[2.3]' : 'stroke-[1.7]'}`} />
                  <span className="text-xs font-semibold mt-1">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* FULL-SCREEN ACTIVE WORKOUT SHEET */}
        {activeWorkout && !workoutMinimized && (
          <ActiveWorkoutSheet
            activeWorkout={activeWorkout}
            setActiveWorkout={setActiveWorkout}
            elapsedSec={workoutElapsedSec}
            restRemainingSec={restRemainingSec}
            restTotalSec={restTotalSec}
            onStartRest={(sec) => {
              setRestTotalSec(sec);
              setRestEndTime(Date.now() + sec * 1000);
            }}
            onAdjustRest={(delta) => {
              setRestEndTime((prev) => (prev ? Math.max(Date.now() + 5000, prev + delta * 1000) : null));
            }}
            onSkipRest={() => setRestEndTime(null)}
            profile={profile}
            stats={stats}
            allExercises={allExercises}
            getExerciseMeta={getExerciseMeta}
            onMinimize={() => setWorkoutMinimized(true)}
            onDiscard={() => {
              setActiveWorkout(null);
              setRestEndTime(null);
              showToast('Workout discarded');
            }}
            onRequestFinish={() => setFinishModalOpen(true)}
            onOpenPlateCalc={(w) => setPlateCalcWeight(w || 135)}
            onSavePinnedNote={(exId, text) =>
              updateProfile({ pinnedNotes: { ...(profile.pinnedNotes || {}), [exId]: text } })
            }
            showToast={showToast}
          />
        )}

        {/* FINISH WORKOUT MODAL */}
        {finishModalOpen && activeWorkout && (
          <FinishWorkoutModal
            activeWorkout={activeWorkout}
            elapsedSec={workoutElapsedSec}
            profile={profile}
            isSubmitting={isSubmitting}
            onClose={() => setFinishModalOpen(false)}
            onConfirm={finishWorkout}
          />
        )}

        {/* VISUAL BARBELL PLATE CALCULATOR */}
        {plateCalcWeight !== null && (
          <PlateCalculatorModal
            initialWeight={plateCalcWeight}
            barWeight={profile.barWeight}
            unit={profile.unit}
            onClose={() => setPlateCalcWeight(null)}
          />
        )}

        {/* ROUTINE SHARE / IMPORT MODAL */}
        {showRoutineTransfer && (
          <RoutineTransferModal
            routines={profile.routines}
            onImport={(imported) => {
              updateProfile({ routines: imported.map(sanitizeRoutine) });
              setShowRoutineTransfer(false);
              showToast('Imported workout split!');
            }}
            onClose={() => setShowRoutineTransfer(false)}
            showToast={showToast}
          />
        )}

        {/* SETTINGS MODAL */}
        {showSettings && (
          <SettingsModal
            profile={profile}
            workouts={workouts}
            updateProfile={updateProfile}
            onImportBackup={async (data) => {
              if (data?.profile) {
                const { routines, ...restProfile } = data.profile;
                await updateProfile({
                  ...restProfile,
                  routines:
                    Array.isArray(routines) && routines.length > 0
                      ? routines.map(sanitizeRoutine)
                      : profile.routines,
                });
              }
              if (Array.isArray(data?.workouts) && data.workouts.length > 0) {
                if (user && db) {
                  for (const w of data.workouts) {
                    const { id, ...payload } = w;
                    await addDoc(collection(db, 'artifacts', appId, 'users', user.uid, 'workouts'), payload).catch(
                      () => {}
                    );
                  }
                } else {
                  setWorkouts(data.workouts);
                }
              }
              setShowSettings(false);
              showToast('Backup imported!');
            }}
            onOpenAddToHome={() => {
              setShowSettings(false);
              setShowAddToHome(true);
            }}
            onClose={() => setShowSettings(false)}
            showToast={showToast}
          />
        )}

        {/* STREAK RULES INFO MODAL */}
        {showStreakInfo && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
            <div
              style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 16px), 24px)' }}
              className="w-full max-w-[440px] rounded-[28px] bg-[#131316] border border-white/10 p-6 space-y-4 forge-sheet"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Flame className="w-5 h-5 accent-text" /> How Your Streak Works
                </h3>
                <button
                  onClick={() => setShowStreakInfo(false)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-3 text-sm text-zinc-400 leading-relaxed">
                <p>
                  Your streak counts <strong className="text-zinc-100">actual logged workouts</strong> across consecutive qualifying weeks (Mon–Sun).
                </p>
                <p>
                  With a goal of <strong className="text-zinc-100">{profile.weeklyTarget} days/week</strong>, you automatically get{' '}
                  <strong className="text-zinc-100">{stats.allowedRest} unlogged rest {stats.allowedRest === 1 ? 'day' : 'days'}</strong> per week on{' '}
                  <strong className="text-zinc-100">any days</strong>—no need to log rest days.
                </p>
                <p>
                  Example: 5 workouts in Week 1 + 5 workouts in Week 2 (with 2 rest days each week) = a <strong className="text-zinc-100">10-workout streak</strong>. Missing more than {stats.allowedRest} days in a week resets the streak.
                </p>
              </div>
              <button
                onClick={() => setShowStreakInfo(false)}
                className="w-full min-h-[50px] rounded-2xl accent-bg font-bold text-base"
              >
                Got It
              </button>
            </div>
          </div>
        )}

        {/* ADD TO IPHONE HOME SCREEN GUIDE */}
        {showAddToHome && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
            <div
              style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 16px), 24px)' }}
              className="w-full max-w-[440px] rounded-[28px] bg-[#131316] border border-white/10 p-6 space-y-4 forge-sheet"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Smartphone className="w-5 h-5 accent-text" /> Add FORGE to iPhone
                </h3>
                <button
                  onClick={() => setShowAddToHome(false)}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="space-y-3 text-sm text-zinc-400 leading-relaxed">
                <li>1. Open this link in <strong className="text-zinc-100">Safari</strong> on your iPhone.</li>
                <li>2. Tap the <strong className="text-zinc-100">Share</strong> icon at the bottom of Safari.</li>
                <li>3. Tap <strong className="text-zinc-100">Add to Home Screen</strong> to launch FORGE full-screen.</li>
              </ol>
              <button
                onClick={() => setShowAddToHome(false)}
                className="w-full min-h-[50px] rounded-2xl accent-bg font-bold text-base"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TAB 1: TODAY (IPHONE PRO MAX NATIVE DASHBOARD)
// ============================================================================
function TodayTab({
  profile,
  activeTheme,
  stats,
  workouts,
  squadMembers,
  demoRivalEnabled,
  activeWorkout,
  isCloudSynced,
  getExerciseMeta,
  onStartOrResume,
  onPreviewRoutine,
  onOpenStreakInfo,
  onOpenSettings,
  onGoSquad,
}) {
  const [selectedHeatDay, setSelectedHeatDay] = useState(null);

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const pct = Math.min(100, Math.round((stats.uniqueWeekDays / Math.max(1, profile.weeklyTarget)) * 100));
  const r = 48;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;

  const heatmap = useMemo(() => {
    const map = {};
    workouts.forEach((w) => {
      const k = getDateKey(w.date);
      if (!map[k]) map[k] = [];
      map[k].push(w.name);
    });
    const days = [];
    const today = new Date();
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const k = getDateKey(d);
      days.push({ key: k, names: map[k] || [] });
    }
    return days;
  }, [workouts]);

  const rivalWeek =
    squadMembers.length > 1
      ? Math.max(...squadMembers.filter((m) => m.name !== profile.displayName).map((m) => m.workoutsCountWeek || 0))
      : demoRivalEnabled
      ? 3
      : null;

  const next = stats.nextRoutine;
  const lastWorkout = workouts[0] || null;

  return (
    <div className="flex flex-col">
      {/* Sticky Safe-Area iOS Header */}
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="sticky top-0 z-20 px-4 pb-3.5 bg-[#09090B]/85 backdrop-blur-xl border-b border-white/[0.06] flex items-end justify-between"
      >
        <div>
          <p className="text-[13px] font-semibold text-zinc-400 uppercase tracking-wider">{todayFormatted}</p>
          <div className="flex items-center gap-2.5 mt-0.5">
            <h1 className="text-[30px] font-extrabold tracking-tight leading-none text-zinc-50">Today</h1>
            <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#131316] border border-white/[0.08] text-zinc-400 flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${isCloudSynced ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-500'}`} />
              {isCloudSynced ? 'Live' : 'Local'}
            </span>
          </div>
        </div>
        <button
          onClick={onOpenSettings}
          className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#131316] border border-white/[0.08] text-zinc-300 flex items-center justify-center active:scale-95 transition"
          aria-label="Settings"
        >
          <Settings className="w-5 h-5" />
        </button>
      </header>

      <div className="px-4 pt-4 space-y-4">
        {/* Hero Weekly Goal & Rest-Day-Aware Streak Card */}
        <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="relative w-[116px] h-[116px] flex-shrink-0 flex items-center justify-center">
              <svg className="w-[116px] h-[116px] -rotate-90" viewBox="0 0 116 116">
                <circle cx="58" cy="58" r={r} strokeWidth="8" fill="none" className="stroke-zinc-800" />
                <circle
                  cx="58"
                  cy="58"
                  r={r}
                  strokeWidth="8"
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={offset}
                  className="accent-stroke transition-all duration-700"
                />
              </svg>
              <div className="absolute text-center">
                <p className="text-[24px] font-extrabold leading-none tabular-nums">
                  {stats.uniqueWeekDays}/{profile.weeklyTarget}
                </p>
                <p className="text-xs text-zinc-400 font-medium mt-1">This Week</p>
              </div>
            </div>

            <div className="flex-1 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-zinc-400">Active Streak</span>
                <button
                  onClick={onOpenStreakInfo}
                  className="min-w-[36px] min-h-[36px] -mr-2 flex items-center justify-center text-zinc-400 hover:text-zinc-200"
                  aria-label="How streak works"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[32px] font-extrabold leading-none tabular-nums flex items-center gap-1.5">
                <Flame className="w-7 h-7 accent-text" /> {stats.streak}
              </p>
              <button
                onClick={onOpenStreakInfo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold accent-muted-bg"
              >
                {stats.restDaysRemaining > 0
                  ? `${stats.restDaysRemaining} of ${stats.allowedRest} rest ${stats.restDaysRemaining === 1 ? 'day' : 'days'} left`
                  : stats.streakAliveThisWeek
                  ? '0 rest days left this week'
                  : 'Streak reset — start fresh'}
              </button>
            </div>
          </div>

          {/* Interactive Mon–Sun 7-Day Strip */}
          <div className="grid grid-cols-7 gap-1.5 pt-4 border-t border-white/[0.06]">
            {stats.weekStrip.map((d) => (
              <div key={d.key} className="flex flex-col items-center gap-2">
                <span className={`text-[13px] font-semibold ${d.isToday ? 'accent-text' : 'text-zinc-400'}`}>
                  {d.label}
                </span>
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                    d.done
                      ? 'bg-emerald-500 text-zinc-950'
                      : d.isToday
                      ? 'border-2 accent-border bg-transparent'
                      : 'bg-[#1C1C21]'
                  }`}
                >
                  {d.done && <Check className="w-4 h-4 stroke-[3]" />}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Hero "Up Next" Workout Card */}
        {next && (
          <section
            className="rounded-[24px] bg-[#131316] border border-white/[0.08] p-5 space-y-4"
            style={{
              backgroundImage: `linear-gradient(155deg, ${activeTheme.muted} 0%, rgba(19,19,22,0.96) 52%)`,
            }}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest accent-text">
                {activeWorkout ? 'In Progress' : 'Up Next'}
              </span>
              <button
                onClick={() => onPreviewRoutine(next.id)}
                className="min-h-[36px] text-sm font-semibold text-zinc-300 hover:text-white flex items-center gap-1"
              >
                Edit <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div>
              <h2 className="text-[22px] font-extrabold tracking-tight text-zinc-50 leading-snug">
                {activeWorkout ? activeWorkout.name : `${next.name} — ${next.subtitle}`}
              </h2>
              <div className="flex flex-wrap gap-2 mt-2.5">
                {next.warmup.length > 0 && (
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-black/35 text-zinc-300 border border-white/[0.07]">
                    {next.warmup.length} Warm-Up
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-black/35 text-zinc-300 border border-white/[0.07]">
                  {next.exercises.length} Lifts
                </span>
                {next.cooldown.length > 0 && (
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-black/35 text-zinc-300 border border-white/[0.07]">
                    {next.cooldown.length} Cool-Down
                  </span>
                )}
              </div>
            </div>

            {/* Readable 15px Lift Preview */}
            <div className="space-y-2 pt-1">
              {next.exercises.map((ex, i) => {
                const meta = getExerciseMeta(ex.id);
                return (
                  <div key={`${ex.id}-${i}`} className="flex items-center justify-between gap-2 text-[15px]">
                    <span className="text-zinc-200 font-medium truncate">
                      {ex.supersetGroup ? '↳ ' : ''}{meta.name}
                    </span>
                    <span className="text-[13px] font-mono text-zinc-400 flex-shrink-0">
                      {ex.targetSets}×{ex.targetReps}
                    </span>
                  </div>
                );
              })}
            </div>

            <button
              onClick={onStartOrResume}
              className="w-full min-h-[54px] rounded-2xl accent-bg font-bold text-base flex items-center justify-center gap-2 active:scale-[0.98] transition shadow-lg"
            >
              <Play className="w-5 h-5 fill-current" />
              {activeWorkout ? 'Resume Workout' : 'Start Workout'}
            </button>
          </section>
        )}

        {/* 2-Column Quick Glance Cards */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1.5">
            <p className="text-[13px] font-semibold text-zinc-400">Last Session</p>
            {lastWorkout ? (
              <>
                <p className="text-base font-bold text-zinc-100 truncate">{lastWorkout.name}</p>
                <p className="text-[13px] text-zinc-400">
                  {lastWorkout.completedSets} sets · {Math.round((lastWorkout.durationSec || 0) / 60)}m
                </p>
              </>
            ) : (
              <>
                <p className="text-base font-bold text-zinc-100">Ready to lift</p>
                <p className="text-[13px] text-zinc-500">Log your first day</p>
              </>
            )}
          </div>

          <button
            onClick={onGoSquad}
            className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 text-left space-y-1.5 active:scale-[0.98] transition"
          >
            <p className="text-[13px] font-semibold text-zinc-400 flex items-center gap-1.5">
              <Crown className="w-4 h-4 accent-text" /> Squad Race
            </p>
            <p className="text-base font-bold text-zinc-100">
              {rivalWeek !== null ? `You ${stats.uniqueWeekDays} – ${rivalWeek}` : 'Invite Friend'}
            </p>
            <p className="text-[13px] accent-text font-medium">
              {rivalWeek !== null ? 'View leaderboard →' : 'Link permanent Squad →'}
            </p>
          </button>
        </div>

        {/* 12-Week Consistency Heatmap */}
        <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-zinc-100">12-Week Consistency</h3>
            <span className="text-[13px] font-semibold text-zinc-400">{workouts.length} sessions</span>
          </div>
          <div className="grid grid-cols-12 gap-1.5">
            {heatmap.map((d) => (
              <button
                key={d.key}
                onClick={() => setSelectedHeatDay(selectedHeatDay?.key === d.key ? null : d)}
                className={`aspect-square rounded-[6px] transition ${
                  d.names.length > 0 ? 'accent-bg' : 'bg-[#1C1C21]'
                } ${selectedHeatDay?.key === d.key ? 'ring-2 ring-white' : ''}`}
                aria-label={d.key}
              />
            ))}
          </div>
          {selectedHeatDay && (
            <p className="text-sm text-zinc-300 pt-1">
              <span className="font-semibold text-zinc-100">{selectedHeatDay.key}:</span>{' '}
              {selectedHeatDay.names.length > 0 ? selectedHeatDay.names.join(', ') : 'Rest day'}
            </p>
          )}
        </section>

        {/* Recent Personal Records */}
        {stats.recentPRs.length > 0 && (
          <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-3">
            <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
              <Trophy className="w-4 h-4 accent-text" /> Recent Personal Records
            </h3>
            <div className="space-y-2.5">
              {stats.recentPRs.map((pr, idx) => (
                <div key={idx} className="flex items-center justify-between text-[15px]">
                  <span className="text-zinc-200 font-medium truncate pr-2">{pr.name}</span>
                  <span className="text-sm font-bold accent-text tabular-nums flex-shrink-0">
                    {pr.best1RM} {profile.unit} 1RM
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TAB 2: WORKOUTS (RICH ROUTINE CARDS + QUICK UTILITIES)
// ============================================================================
function WorkoutsTab({
  routines,
  lastByRoutine,
  onSelectRoutine,
  onStartRoutine,
  onCreateRoutine,
  onRestoreDefaults,
  onOpenTransfer,
  onOpenPlateCalc,
  onStartFreestyle,
}) {
  return (
    <div className="flex flex-col">
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="sticky top-0 z-20 px-4 pb-3.5 bg-[#09090B]/85 backdrop-blur-xl border-b border-white/[0.06] flex items-center justify-between gap-2"
      >
        <h1 className="text-[30px] font-extrabold tracking-tight text-zinc-50">Workouts</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenTransfer}
            className="min-h-[44px] px-3.5 rounded-2xl bg-[#131316] border border-white/[0.08] text-zinc-200 text-sm font-semibold active:scale-95 transition"
          >
            Share
          </button>
          <button
            onClick={onCreateRoutine}
            className="min-h-[44px] px-3.5 rounded-2xl accent-bg text-sm font-bold flex items-center gap-1 active:scale-95 transition"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" /> Day
          </button>
        </div>
      </header>

      <div className="px-4 pt-4 space-y-4">
        {routines.length === 0 ? (
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-8 text-center space-y-4">
            <p className="text-base text-zinc-400">No workout days in your split yet.</p>
            <button
              onClick={onRestoreDefaults}
              className="min-h-[48px] px-5 rounded-2xl accent-bg text-sm font-bold"
            >
              Restore 5-Day Split
            </button>
          </div>
        ) : (
          <div className="space-y-3.5">
            {routines.map((r) => {
              const lastDate = lastByRoutine[r.id];
              return (
                <div
                  key={r.id}
                  className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-[19px] font-bold text-zinc-100 leading-tight">{r.name}</h3>
                      <p className="text-sm text-zinc-400 mt-0.5">{r.subtitle || r.category}</p>
                    </div>
                    <span className="text-xs font-semibold text-zinc-400 bg-[#1C1C21] px-2.5 py-1 rounded-full">
                      {lastDate
                        ? `Last ${new Date(lastDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                        : `${r.exercises.length} lifts`}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <span className="text-xs font-medium text-zinc-300 bg-[#09090B] px-3 py-1 rounded-full border border-white/[0.06]">
                      {r.warmup.length} Warm-Up
                    </span>
                    <span className="text-xs font-medium text-zinc-300 bg-[#09090B] px-3 py-1 rounded-full border border-white/[0.06]">
                      {r.exercises.length} Exercises
                    </span>
                    <span className="text-xs font-medium text-zinc-300 bg-[#09090B] px-3 py-1 rounded-full border border-white/[0.06]">
                      {r.cooldown.length} Cool-Down
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      onClick={() => onSelectRoutine(r.id)}
                      className="min-h-[46px] rounded-2xl bg-[#1C1C21] text-zinc-200 text-sm font-semibold active:scale-[0.98] transition"
                    >
                      Edit &amp; Warm-Up
                    </button>
                    <button
                      onClick={() => onStartRoutine(r)}
                      className="min-h-[46px] rounded-2xl accent-bg text-sm font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
                    >
                      <Play className="w-4 h-4 fill-current" /> Start
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Quick Utility Cards */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            onClick={onOpenPlateCalc}
            className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 text-left space-y-2 active:scale-[0.98] transition"
          >
            <Dumbbell className="w-5 h-5 accent-text" />
            <p className="text-[15px] font-bold text-zinc-100">Plate Calculator</p>
            <p className="text-[13px] text-zinc-400">Barbell load helper</p>
          </button>
          <button
            onClick={onStartFreestyle}
            className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 text-left space-y-2 active:scale-[0.98] transition"
          >
            <Plus className="w-5 h-5 accent-text" />
            <p className="text-[15px] font-bold text-zinc-100">Freestyle</p>
            <p className="text-[13px] text-zinc-400">Empty custom session</p>
          </button>
        </div>
      </div>
    </div>
  );
}

function DayDetailEditor({
  routine,
  allExercises,
  getExerciseMeta,
  onBack,
  onStart,
  onSave,
  onDuplicate,
  onDelete,
  onAddCustomExercise,
  showToast,
}) {
  const [segment, setSegment] = useState('warmup');
  const [draft, setDraft] = useState(routine);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setDraft(routine);
    setConfirmDelete(false);
  }, [routine.id]);

  const commit = (next) => {
    setDraft(next);
    onSave(next);
  };

  return (
    <div className="flex flex-col forge-fade">
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="sticky top-0 z-20 px-4 pb-3 bg-[#09090B]/85 backdrop-blur-xl border-b border-white/[0.06] flex items-center justify-between"
      >
        <button
          onClick={onBack}
          className="min-h-[44px] flex items-center gap-1 text-base font-semibold text-zinc-300 hover:text-white"
        >
          <ChevronLeft className="w-5 h-5" /> Workouts
        </button>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onDuplicate(draft)}
            className="min-h-[44px] px-3.5 rounded-2xl bg-[#1C1C21] text-zinc-200 text-sm font-semibold"
          >
            Duplicate
          </button>
          <button
            onClick={onStart}
            className="min-h-[44px] px-4 rounded-2xl accent-bg text-sm font-bold flex items-center gap-1.5"
          >
            <Play className="w-4 h-4 fill-current" /> Start
          </button>
        </div>
      </header>

      <div className="px-4 pt-4 space-y-5">
        <div className="space-y-1.5">
          <input
            value={draft.name}
            onChange={(e) => commit({ ...draft, name: e.target.value })}
            className="w-full bg-transparent text-[26px] font-extrabold tracking-tight outline-none"
            placeholder="Day Name"
          />
          <input
            value={draft.subtitle}
            onChange={(e) => commit({ ...draft, subtitle: e.target.value })}
            className="w-full bg-transparent text-base text-zinc-400 outline-none"
            placeholder="Focus (e.g. Horizontal Strength)"
          />
        </div>

        <div className="grid grid-cols-3 p-1.5 rounded-2xl bg-[#131316] border border-white/[0.07]">
          {[
            { id: 'warmup', label: `Warm-Up (${draft.warmup.length})` },
            { id: 'workout', label: `Lifts (${draft.exercises.length})` },
            { id: 'cooldown', label: `Cool-Down (${draft.cooldown.length})` },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setSegment(s.id)}
              className={`min-h-[42px] rounded-xl text-[13px] font-semibold transition ${
                segment === s.id ? 'bg-[#1C1C21] accent-text' : 'text-zinc-400'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {segment === 'warmup' && (
          <div className="space-y-3 forge-fade">
            {draft.warmup.map((item, idx) => (
              <div key={item.id} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <input
                    value={item.name}
                    onChange={(e) => {
                      const next = [...draft.warmup];
                      next[idx] = { ...item, name: e.target.value };
                      commit({ ...draft, warmup: next });
                    }}
                    className="bg-transparent font-bold text-base flex-1 outline-none"
                  />
                  <button
                    onClick={() => commit({ ...draft, warmup: draft.warmup.filter((_, i) => i !== idx) })}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={item.type}
                    onChange={(e) => {
                      const next = [...draft.warmup];
                      next[idx] = {
                        ...item,
                        type: e.target.value,
                        moves: e.target.value === 'Circuit Timer' ? item.moves || [...DEFAULT_ABS_MOVES] : item.moves,
                      };
                      commit({ ...draft, warmup: next });
                    }}
                    className="bg-[#1C1C21] text-base text-zinc-200 rounded-xl px-3 py-2.5 outline-none"
                  >
                    <option value="Circuit Timer">Circuit Timer</option>
                    <option value="Run / Cardio">Run / Cardio</option>
                    <option value="Mobility / Reps">Mobility / Reps</option>
                    <option value="Ramp-Up">Ramp-Up</option>
                  </select>
                  <input
                    value={item.detail || ''}
                    onChange={(e) => {
                      const next = [...draft.warmup];
                      next[idx] = { ...item, detail: e.target.value };
                      commit({ ...draft, warmup: next });
                    }}
                    placeholder="Duration / reps"
                    className="bg-[#1C1C21] text-base text-zinc-200 rounded-xl px-3 py-2.5 outline-none"
                  />
                </div>
                {item.type === 'Circuit Timer' && (
                  <div className="pt-1 space-y-1.5">
                    <p className="text-[13px] text-zinc-400 font-semibold">Circuit Moves (comma-separated)</p>
                    <input
                      value={(item.moves || DEFAULT_ABS_MOVES).join(', ')}
                      onChange={(e) => {
                        const next = [...draft.warmup];
                        next[idx] = {
                          ...item,
                          moves: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        };
                        commit({ ...draft, warmup: next });
                      }}
                      className="w-full bg-[#1C1C21] text-base text-zinc-200 rounded-xl px-3 py-2.5 outline-none"
                    />
                  </div>
                )}
              </div>
            ))}
            <button
              onClick={() =>
                commit({
                  ...draft,
                  warmup: [
                    ...draft.warmup,
                    { id: `wu-${Date.now()}`, name: 'New Warm-Up', type: 'Mobility / Reps', detail: '2 × 10 reps' },
                  ],
                })
              }
              className="w-full min-h-[50px] rounded-2xl border border-dashed border-white/15 text-sm font-semibold text-zinc-300"
            >
              + Add Warm-Up Item
            </button>
          </div>
        )}

        {segment === 'workout' && (
          <div className="space-y-3 forge-fade">
            {draft.exercises.map((ex, idx) => {
              const meta = getExerciseMeta(ex.id);
              const isSS = Boolean(ex.supersetGroup);
              return (
                <div
                  key={`${ex.id}-${idx}`}
                  className={`rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3 ${
                    isSS ? 'accent-left' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-base">{meta.name}</p>
                      <p className="text-[13px] text-zinc-400">{meta.muscle} · {meta.equipment}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          const next = [...draft.exercises];
                          next[idx] = { ...ex, supersetGroup: isSS ? null : 'ss-1' };
                          commit({ ...draft, exercises: next });
                        }}
                        className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center ${
                          isSS ? 'accent-muted-bg' : 'text-zinc-400'
                        }`}
                        title="Toggle Superset Link"
                      >
                        {isSS ? <Link2 className="w-5 h-5" /> : <Unlink className="w-5 h-5" />}
                      </button>
                      <button
                        onClick={() => commit({ ...draft, exercises: draft.exercises.filter((_, i) => i !== idx) })}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-500 hover:text-rose-400"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <label className="space-y-1">
                      <span className="text-xs text-zinc-400 font-semibold uppercase">Sets</span>
                      <input
                        type="number"
                        value={ex.targetSets}
                        onChange={(e) => {
                          const next = [...draft.exercises];
                          next[idx] = { ...ex, targetSets: clampNumber(e.target.value, 1, 20) };
                          commit({ ...draft, exercises: next });
                        }}
                        className="w-full bg-[#1C1C21] rounded-xl px-3 py-2.5 text-base outline-none font-semibold"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs text-zinc-400 font-semibold uppercase">Reps</span>
                      <input
                        value={ex.targetReps}
                        onChange={(e) => {
                          const next = [...draft.exercises];
                          next[idx] = { ...ex, targetReps: e.target.value };
                          commit({ ...draft, exercises: next });
                        }}
                        className="w-full bg-[#1C1C21] rounded-xl px-3 py-2.5 text-base outline-none font-semibold"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs text-zinc-400 font-semibold uppercase">Rest (s)</span>
                      <input
                        type="number"
                        value={ex.restSec}
                        onChange={(e) => {
                          const next = [...draft.exercises];
                          next[idx] = { ...ex, restSec: clampNumber(e.target.value, 15, 600) };
                          commit({ ...draft, exercises: next });
                        }}
                        className="w-full bg-[#1C1C21] rounded-xl px-3 py-2.5 text-base outline-none font-semibold"
                      />
                    </label>
                  </div>
                </div>
              );
            })}
            <button
              onClick={() => setPickerOpen(true)}
              className="w-full min-h-[50px] rounded-2xl border border-dashed border-white/15 text-sm font-semibold text-zinc-300"
            >
              + Add Exercise
            </button>
          </div>
        )}

        {segment === 'cooldown' && (
          <div className="space-y-3 forge-fade">
            {draft.cooldown.map((cd, idx) => (
              <div key={cd.id} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <input
                    value={cd.name}
                    onChange={(e) => {
                      const next = [...draft.cooldown];
                      next[idx] = { ...cd, name: e.target.value };
                      commit({ ...draft, cooldown: next });
                    }}
                    className="bg-transparent font-bold text-base flex-1 outline-none"
                  />
                  <button
                    onClick={() => commit({ ...draft, cooldown: draft.cooldown.filter((_, i) => i !== idx) })}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-500 hover:text-rose-400"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex items-center gap-2.5">
                  <input
                    type="number"
                    value={cd.durationSec}
                    onChange={(e) => {
                      const next = [...draft.cooldown];
                      next[idx] = { ...cd, durationSec: clampNumber(e.target.value, 10, 300) };
                      commit({ ...draft, cooldown: next });
                    }}
                    className="w-24 bg-[#1C1C21] rounded-xl px-3 py-2.5 text-base outline-none font-semibold"
                  />
                  <span className="text-sm text-zinc-400">sec</span>
                  <button
                    onClick={() => {
                      const next = [...draft.cooldown];
                      next[idx] = { ...cd, perSide: !cd.perSide };
                      commit({ ...draft, cooldown: next });
                    }}
                    className={`ml-auto min-h-[44px] px-3.5 rounded-xl text-sm font-semibold ${
                      cd.perSide ? 'accent-muted-bg' : 'bg-[#1C1C21] text-zinc-300'
                    }`}
                  >
                    {cd.perSide ? 'Per Side' : 'Single Hold'}
                  </button>
                </div>
              </div>
            ))}
            <button
              onClick={() =>
                commit({
                  ...draft,
                  cooldown: [
                    ...draft.cooldown,
                    { id: `cd-${Date.now()}`, name: 'New Stretch', durationSec: 45, perSide: true, note: '' },
                  ],
                })
              }
              className="w-full min-h-[50px] rounded-2xl border border-dashed border-white/15 text-sm font-semibold text-zinc-300"
            >
              + Add Cool-Down Stretch
            </button>
          </div>
        )}

        <div className="pt-4 pb-6 text-center">
          {!confirmDelete ? (
            <button
              onClick={() => setConfirmDelete(true)}
              className="min-h-[44px] px-4 text-sm font-semibold text-zinc-500 hover:text-rose-400"
            >
              Delete Workout Day
            </button>
          ) : (
            <div className="inline-flex items-center gap-2.5 bg-rose-500/10 border border-rose-500/20 px-4 py-2.5 rounded-2xl">
              <span className="text-sm text-rose-400 font-semibold">Delete {draft.name}?</span>
              <button onClick={() => onDelete(draft.id)} className="min-h-[38px] px-3.5 rounded-xl bg-rose-500 text-white text-sm font-bold">
                Delete
              </button>
              <button onClick={() => setConfirmDelete(false)} className="min-h-[38px] px-3.5 rounded-xl bg-[#1C1C21] text-zinc-200 text-sm">
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {pickerOpen && (
        <ExercisePickerModal
          title="Add Exercise"
          exercises={allExercises}
          onClose={() => setPickerOpen(false)}
          onAddCustom={onAddCustomExercise}
          onSelect={(ex) => {
            commit({
              ...draft,
              exercises: [
                ...draft.exercises,
                { id: ex.id, targetSets: 3, targetReps: '8-10', restSec: 120, supersetGroup: null, note: '' },
              ],
            });
            setPickerOpen(false);
            showToast(`Added ${ex.name}`);
          }}
        />
      )}
    </div>
  );
}

// ============================================================================
// ACTIVE WORKOUT SHEET (SAFE-AREA AWARE + 44PX TOUCH TARGETS)
// ============================================================================
function ActiveWorkoutSheet({
  activeWorkout,
  setActiveWorkout,
  elapsedSec,
  restRemainingSec,
  onStartRest,
  onAdjustRest,
  onSkipRest,
  profile,
  stats,
  allExercises,
  getExerciseMeta,
  onMinimize,
  onDiscard,
  onRequestFinish,
  onOpenPlateCalc,
  onSavePinnedNote,
  showToast,
}) {
  const [actionExIdx, setActionExIdx] = useState(null);
  const [swapExIdx, setSwapExIdx] = useState(null);
  const [addExOpen, setAddExOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const [absState, setAbsState] = useState({ running: false, moveIdx: 0, phase: 'work', endTime: null });
  const [runState, setRunState] = useState({ running: false, startTime: null, accumulatedSec: 0 });
  const [stretchTimer, setStretchTimer] = useState({ idx: null, endTime: null, halfAlerted: false, perSide: false, totalSec: 45 });
  const [tick, setTick] = useState(Date.now());

  useEffect(() => {
    if (!absState.running && !runState.running && stretchTimer.idx === null) return;
    const iv = setInterval(() => {
      const now = Date.now();
      setTick(now);

      if (absState.running && absState.endTime && now >= absState.endTime) {
        if (profile.soundEnabled) playChime();
        const circuitItem = activeWorkout.warmup.find((w) => w.type === 'Circuit Timer');
        const moves = circuitItem?.moves?.length ? circuitItem.moves : DEFAULT_ABS_MOVES;
        const workSec = circuitItem?.workSec || 45;
        const restSec = circuitItem?.restSec || 15;

        if (absState.phase === 'work') {
          setAbsState((s) => ({ ...s, phase: 'rest', endTime: now + restSec * 1000 }));
        } else if (absState.moveIdx + 1 < moves.length) {
          setAbsState((s) => ({ ...s, moveIdx: s.moveIdx + 1, phase: 'work', endTime: now + workSec * 1000 }));
        } else {
          setAbsState({ running: false, moveIdx: 0, phase: 'work', endTime: null });
          showToast('7-Min Abs Complete!');
        }
      }

      if (stretchTimer.idx !== null && stretchTimer.endTime) {
        const rem = Math.ceil((stretchTimer.endTime - now) / 1000);
        if (stretchTimer.perSide && !stretchTimer.halfAlerted && rem <= Math.floor(stretchTimer.totalSec / 2)) {
          if (profile.soundEnabled) playTone(660, 0.14);
          setStretchTimer((s) => ({ ...s, halfAlerted: true }));
          showToast('Switch sides!');
        }
        if (now >= stretchTimer.endTime) {
          if (profile.soundEnabled) playChime();
          const doneIdx = stretchTimer.idx;
          setActiveWorkout((prev) => ({
            ...prev,
            cooldown: prev.cooldown.map((c, i) => (i === doneIdx ? { ...c, completed: true } : c)),
          }));
          setStretchTimer({ idx: null, endTime: null, halfAlerted: false, perSide: false, totalSec: 45 });
        }
      }
    }, 300);
    return () => clearInterval(iv);
  }, [absState, runState.running, stretchTimer, activeWorkout.warmup, profile.soundEnabled, setActiveWorkout, showToast]);

  const updateSet = (exIdx, setIdx, patch) => {
    const next = [...activeWorkout.exercises];
    const sets = [...next[exIdx].sets];
    const wasDone = sets[setIdx].completed;
    sets[setIdx] = { ...sets[setIdx], ...patch };
    next[exIdx] = { ...next[exIdx], sets };
    setActiveWorkout({ ...activeWorkout, exercises: next });

    if (!wasDone && patch.completed && sets[setIdx].type !== 'W') {
      onStartRest(next[exIdx].restSec || 120);
      if (profile.soundEnabled) playTone(740, 0.08, 'sine', 0.1);
    }
  };

  const removeSetWithUndo = (exIdx, setIdx) => {
    const snapshot = activeWorkout.exercises[exIdx].sets[setIdx];
    const next = [...activeWorkout.exercises];
    next[exIdx].sets = next[exIdx].sets.filter((_, i) => i !== setIdx);
    setActiveWorkout({ ...activeWorkout, exercises: next });
    showToast('Set removed', () => {
      setActiveWorkout((prev) => {
        if (!prev) return prev;
        const restored = [...prev.exercises];
        restored[exIdx].sets.splice(setIdx, 0, snapshot);
        return { ...prev, exercises: restored };
      });
    });
  };

  const insertAutoRamp = (exIdx) => {
    const next = [...activeWorkout.exercises];
    const workingW = clampNumber(next[exIdx].sets.find((s) => s.type !== 'W')?.weight, 0, 2000) || 135;
    const bar = profile.barWeight || 45;
    const r5 = (n) => Math.max(bar, Math.round(n / 5) * 5);
    const ramps = [
      { id: `w1-${Date.now()}`, type: 'W', weight: bar, reps: 10, rir: '', completed: false },
      { id: `w2-${Date.now()}`, type: 'W', weight: r5(workingW * 0.5), reps: 5, rir: '', completed: false },
      { id: `w3-${Date.now()}`, type: 'W', weight: r5(workingW * 0.75), reps: 3, rir: '', completed: false },
      { id: `w4-${Date.now()}`, type: 'W', weight: r5(workingW * 0.9), reps: 1, rir: '', completed: false },
    ];
    next[exIdx].sets = [...ramps, ...next[exIdx].sets.filter((s) => s.type !== 'W')];
    setActiveWorkout({ ...activeWorkout, exercises: next });
    showToast('Inserted 4 ramp-up sets');
  };

  const runElapsedSec =
    runState.accumulatedSec + (runState.running && runState.startTime ? Math.floor((tick - runState.startTime) / 1000) : 0);

  return (
    <div className="fixed inset-0 z-50 bg-[#09090B] text-zinc-100 flex flex-col w-full max-w-[480px] mx-auto forge-sheet">
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="px-4 pb-3 border-b border-white/[0.08] space-y-3 bg-[#09090B]/95 backdrop-blur-xl"
      >
        <div className="flex items-center justify-between">
          <button
            onClick={onMinimize}
            className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#131316] text-zinc-300 flex items-center justify-center active:scale-95 transition"
            aria-label="Minimize"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
          <div className="text-center">
            <p className="text-base font-bold leading-tight">{activeWorkout.name}</p>
            <p className="text-sm font-mono text-zinc-400">{formatDuration(elapsedSec)}</p>
          </div>
          <button
            onClick={onRequestFinish}
            className="min-h-[44px] px-4 rounded-2xl accent-bg font-bold text-sm active:scale-95 transition"
          >
            Finish
          </button>
        </div>

        <div className="grid grid-cols-3 p-1 rounded-2xl bg-[#131316] border border-white/[0.06]">
          {[
            { id: 'warmup', label: 'Warm-Up' },
            { id: 'lifts', label: 'Lifts' },
            { id: 'cooldown', label: 'Cool-Down' },
          ].map((p) => (
            <button
              key={p.id}
              onClick={() => setActiveWorkout({ ...activeWorkout, phase: p.id })}
              className={`min-h-[40px] rounded-xl text-sm font-semibold transition ${
                activeWorkout.phase === p.id ? 'bg-[#1C1C21] accent-text' : 'text-zinc-400'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 pb-32">
        {activeWorkout.phase === 'warmup' && (
          <div className="space-y-3.5 forge-fade">
            {activeWorkout.warmup.length === 0 ? (
              <p className="text-sm text-zinc-500 text-center py-10">No warm-up items for this day.</p>
            ) : (
              activeWorkout.warmup.map((w, idx) => (
                <div key={w.id} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-base">{w.name}</p>
                      <p className="text-sm text-zinc-400">{w.detail}</p>
                    </div>
                    <button
                      onClick={() => {
                        const next = [...activeWorkout.warmup];
                        next[idx] = { ...w, completed: !w.completed };
                        setActiveWorkout({ ...activeWorkout, warmup: next });
                      }}
                      className={`min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center transition ${
                        w.completed ? 'bg-emerald-500 text-zinc-950 forge-pop' : 'bg-[#1C1C21] text-zinc-400'
                      }`}
                    >
                      <Check className="w-5 h-5 stroke-[3]" />
                    </button>
                  </div>

                  {w.type === 'Circuit Timer' && (
                    <div className="rounded-2xl bg-[#09090B] p-4 space-y-3 border border-white/[0.05]">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider accent-text">
                            Move {absState.moveIdx + 1}/{(w.moves || DEFAULT_ABS_MOVES).length} · {absState.phase}
                          </p>
                          <p className="text-base font-bold mt-0.5">
                            {(w.moves || DEFAULT_ABS_MOVES)[absState.moveIdx]}
                          </p>
                        </div>
                        <span className="text-[28px] font-extrabold font-mono text-zinc-100 tabular-nums">
                          {absState.running && absState.endTime
                            ? `${Math.max(0, Math.ceil((absState.endTime - tick) / 1000))}s`
                            : `${w.workSec || 45}s`}
                        </span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            if (absState.running) {
                              setAbsState((s) => ({ ...s, running: false, endTime: null }));
                            } else {
                              setAbsState((s) => ({
                                ...s,
                                running: true,
                                endTime: Date.now() + (w.workSec || 45) * 1000,
                              }));
                            }
                          }}
                          className="flex-1 min-h-[46px] rounded-xl accent-bg font-bold text-sm"
                        >
                          {absState.running ? 'Pause' : 'Start Circuit'}
                        </button>
                        <button
                          onClick={() =>
                            setAbsState({
                              running: false,
                              moveIdx: (absState.moveIdx + 1) % (w.moves || DEFAULT_ABS_MOVES).length,
                              phase: 'work',
                              endTime: null,
                            })
                          }
                          className="min-w-[46px] min-h-[46px] rounded-xl bg-[#1C1C21] text-zinc-300 flex items-center justify-center"
                        >
                          <SkipForward className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  )}

                  {w.type === 'Run / Cardio' && (
                    <div className="rounded-2xl bg-[#09090B] p-4 space-y-3 border border-white/[0.05]">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider accent-text">1-Mile Stopwatch</p>
                          <p className="text-[28px] font-extrabold font-mono mt-0.5 tabular-nums">{formatDuration(runElapsedSec)}</p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => {
                              if (runState.running) {
                                setRunState({ running: false, startTime: null, accumulatedSec: runElapsedSec });
                                setActiveWorkout({ ...activeWorkout, runTime: formatDuration(runElapsedSec) });
                              } else {
                                setRunState((s) => ({ ...s, running: true, startTime: Date.now() }));
                              }
                            }}
                            className="min-h-[44px] px-4 rounded-xl accent-bg font-bold text-sm"
                          >
                            {runState.running ? 'Pause' : 'Start'}
                          </button>
                          <button
                            onClick={() => setRunState({ running: false, startTime: null, accumulatedSec: 0 })}
                            className="min-w-[44px] min-h-[44px] rounded-xl bg-[#1C1C21] text-zinc-300 flex items-center justify-center"
                          >
                            <RotateCcw className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                      <input
                        value={activeWorkout.runTime}
                        onChange={(e) => setActiveWorkout({ ...activeWorkout, runTime: e.target.value })}
                        placeholder="Or enter time manually (e.g. 8:15)"
                        className="w-full bg-[#1C1C21] rounded-xl px-3.5 py-2.5 text-base font-mono outline-none"
                      />
                    </div>
                  )}
                </div>
              ))
            )}
            <button
              onClick={() => setActiveWorkout({ ...activeWorkout, phase: 'lifts' })}
              className="w-full min-h-[50px] rounded-2xl bg-[#1C1C21] text-zinc-100 font-bold text-base"
            >
              Continue to Lifts →
            </button>
          </div>
        )}

        {activeWorkout.phase === 'lifts' && (
          <div className="space-y-4 forge-fade">
            {activeWorkout.exercises.map((ex, exIdx) => {
              const meta = getExerciseMeta(ex.id);
              const prev = stats.lastExerciseMap[ex.id];
              const pinnedNote = profile.pinnedNotes?.[ex.id] || ex.note || '';
              const isSS = Boolean(ex.supersetGroup);

              return (
                <div
                  key={`${ex.id}-${exIdx}`}
                  className={`rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-3.5 ${
                    isSS ? 'accent-left' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      {isSS && (
                        <span className="text-xs font-bold uppercase tracking-wider accent-text">
                          Superset
                        </span>
                      )}
                      <h3 className="font-bold text-[17px] leading-snug">{meta.name}</h3>
                      <p className="text-[13px] text-zinc-400 mt-0.5">
                        {ex.targetSets}×{ex.targetReps} · {ex.restSec}s rest
                      </p>
                    </div>
                    <button
                      onClick={() => setActionExIdx(exIdx)}
                      className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#1C1C21] text-zinc-300 flex items-center justify-center active:scale-95 transition"
                      aria-label="Exercise options"
                    >
                      <MoreHorizontal className="w-5 h-5" />
                    </button>
                  </div>

                  {pinnedNote && (
                    <p className="text-sm text-zinc-300 bg-[#09090B] px-3.5 py-2.5 rounded-xl border border-white/[0.05]">
                      {pinnedNote}
                    </p>
                  )}

                  <div className="grid grid-cols-12 gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400 px-1">
                    <span className="col-span-2 text-center">Set</span>
                    <span className="col-span-2 text-center">Prev</span>
                    <span className="col-span-3 text-center">{profile.unit}</span>
                    <span className="col-span-3 text-center">Reps</span>
                    <span className="col-span-2 text-center">Done</span>
                  </div>

                  <div className="space-y-2">
                    {ex.sets.map((s, sIdx) => {
                      const prevSet = prev?.sets?.[sIdx];
                      const workingNum = ex.sets.slice(0, sIdx + 1).filter((x) => x.type !== 'W').length;
                      const cycleType = () => {
                        const order = ['N', 'W', 'D', 'F'];
                        updateSet(exIdx, sIdx, { type: order[(order.indexOf(s.type) + 1) % order.length] });
                      };

                      return (
                        <div
                          key={s.id}
                          className={`grid grid-cols-12 gap-1.5 items-center p-1 rounded-2xl transition ${
                            s.completed ? 'bg-emerald-500/12' : ''
                          }`}
                        >
                          <button
                            onClick={cycleType}
                            className={`col-span-2 min-h-[44px] rounded-xl text-sm font-bold ${
                              s.type === 'W'
                                ? 'bg-amber-400/15 text-amber-400'
                                : s.type === 'D'
                                ? 'bg-sky-400/15 text-sky-400'
                                : s.type === 'F'
                                ? 'bg-rose-500/15 text-rose-400'
                                : 'bg-[#1C1C21] text-zinc-200'
                            }`}
                          >
                            {s.type === 'N' ? workingNum : s.type}
                          </button>

                          <button
                            onClick={() =>
                              prevSet && updateSet(exIdx, sIdx, { weight: prevSet.weight, reps: prevSet.reps })
                            }
                            className="col-span-2 min-h-[44px] text-center text-xs font-mono text-zinc-400 hover:text-zinc-200 truncate"
                          >
                            {prevSet ? `${prevSet.weight}×${prevSet.reps}` : '—'}
                          </button>

                          <input
                            type="number"
                            inputMode="decimal"
                            value={s.weight}
                            onChange={(e) =>
                              updateSet(exIdx, sIdx, {
                                weight: e.target.value === '' ? '' : clampNumber(e.target.value, 0, 2500),
                              })
                            }
                            placeholder="0"
                            className="col-span-3 min-h-[44px] rounded-xl bg-[#1C1C21] text-center font-bold text-base outline-none accent-focus"
                          />

                          <input
                            type="number"
                            inputMode="numeric"
                            value={s.reps}
                            onChange={(e) =>
                              updateSet(exIdx, sIdx, {
                                reps: e.target.value === '' ? '' : clampNumber(e.target.value, 0, 100),
                              })
                            }
                            placeholder="0"
                            className="col-span-3 min-h-[44px] rounded-xl bg-[#1C1C21] text-center font-bold text-base outline-none accent-focus"
                          />

                          <button
                            onClick={() => updateSet(exIdx, sIdx, { completed: !s.completed })}
                            className={`col-span-2 min-h-[44px] rounded-xl flex items-center justify-center transition active:scale-90 ${
                              s.completed
                                ? 'bg-emerald-500 text-zinc-950 forge-pop'
                                : 'bg-[#1C1C21] text-zinc-400'
                            }`}
                          >
                            <Check className="w-5 h-5 stroke-[3]" />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <button
                      onClick={() => {
                        const next = [...activeWorkout.exercises];
                        const last = next[exIdx].sets[next[exIdx].sets.length - 1];
                        next[exIdx].sets.push({
                          id: `${ex.id}-${Date.now()}`,
                          type: 'N',
                          weight: last?.weight ?? '',
                          reps: last?.reps ?? 8,
                          rir: '',
                          completed: false,
                        });
                        setActiveWorkout({ ...activeWorkout, exercises: next });
                      }}
                      className="min-h-[44px] text-sm font-semibold text-zinc-200 px-3.5 rounded-xl bg-[#1C1C21]"
                    >
                      + Add Set
                    </button>
                    {ex.sets.length > 1 && (
                      <button
                        onClick={() => removeSetWithUndo(exIdx, ex.sets.length - 1)}
                        className="min-h-[44px] px-3 text-sm text-zinc-400 hover:text-rose-400"
                      >
                        Remove Last
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            <button
              onClick={() => setAddExOpen(true)}
              className="w-full min-h-[50px] rounded-2xl border border-dashed border-white/15 text-sm font-semibold text-zinc-300"
            >
              + Add Exercise
            </button>
          </div>
        )}

        {activeWorkout.phase === 'cooldown' && (
          <div className="space-y-3.5 forge-fade">
            {activeWorkout.cooldown.length === 0 ? (
              <p className="text-sm text-zinc-500 text-center py-10">No cool-down stretches for this day.</p>
            ) : (
              activeWorkout.cooldown.map((cd, idx) => {
                const isRunning = stretchTimer.idx === idx;
                const remSec =
                  isRunning && stretchTimer.endTime ? Math.max(0, Math.ceil((stretchTimer.endTime - tick) / 1000)) : cd.durationSec;

                return (
                  <div key={cd.id} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-base">{cd.name}</p>
                      <p className="text-sm text-zinc-400">
                        {cd.durationSec}s {cd.perSide ? 'per side' : 'hold'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          if (isRunning) {
                            setStretchTimer({ idx: null, endTime: null, halfAlerted: false, perSide: false, totalSec: 45 });
                          } else {
                            const total = cd.perSide ? cd.durationSec * 2 : cd.durationSec;
                            setStretchTimer({
                              idx,
                              endTime: Date.now() + total * 1000,
                              halfAlerted: false,
                              perSide: cd.perSide,
                              totalSec: total,
                            });
                          }
                        }}
                        className={`min-h-[44px] px-3.5 rounded-xl text-sm font-mono font-bold ${
                          isRunning ? 'accent-bg' : 'bg-[#1C1C21] text-zinc-200'
                        }`}
                      >
                        {isRunning ? `${remSec}s` : 'Timer'}
                      </button>
                      <button
                        onClick={() => {
                          const next = [...activeWorkout.cooldown];
                          next[idx] = { ...cd, completed: !cd.completed };
                          setActiveWorkout({ ...activeWorkout, cooldown: next });
                        }}
                        className={`min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center ${
                          cd.completed ? 'bg-emerald-500 text-zinc-950' : 'bg-[#1C1C21] text-zinc-400'
                        }`}
                      >
                        <Check className="w-5 h-5 stroke-[3]" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        <div className="pt-4 text-center">
          {!confirmDiscard ? (
            <button onClick={() => setConfirmDiscard(true)} className="min-h-[44px] px-4 text-sm text-zinc-400 hover:text-rose-400">
              Discard Workout
            </button>
          ) : (
            <div className="inline-flex items-center gap-2.5 bg-rose-500/10 border border-rose-500/20 px-4 py-2.5 rounded-2xl">
              <span className="text-sm text-rose-400 font-semibold">Discard session?</span>
              <button onClick={onDiscard} className="min-h-[38px] px-3.5 rounded-xl bg-rose-500 text-white text-sm font-bold">
                Discard
              </button>
              <button onClick={() => setConfirmDiscard(false)} className="min-h-[38px] px-3.5 rounded-xl bg-[#1C1C21] text-zinc-200 text-sm">
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      {/* FLOATING REST TIMER PILL */}
      {restRemainingSec > 0 && (
        <div
          style={{ bottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 14px), 20px)' }}
          className="fixed left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[448px] z-50 forge-sheet"
        >
          <div className="rounded-2xl bg-[#131316] border accent-border px-4 py-3 shadow-2xl flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Timer className="w-5 h-5 accent-text" />
              <span className="text-lg font-extrabold font-mono text-zinc-100 tabular-nums">
                {formatDuration(restRemainingSec)}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onAdjustRest(-15)}
                className="min-h-[40px] px-3 rounded-xl bg-[#1C1C21] text-sm font-semibold text-zinc-200"
              >
                -15s
              </button>
              <button
                onClick={() => onAdjustRest(15)}
                className="min-h-[40px] px-3 rounded-xl bg-[#1C1C21] text-sm font-semibold text-zinc-200"
              >
                +15s
              </button>
              <button
                onClick={onSkipRest}
                className="min-h-[40px] px-3.5 rounded-xl accent-muted-bg text-sm font-bold"
              >
                Skip
              </button>
            </div>
          </div>
        </div>
      )}

      {actionExIdx !== null && activeWorkout.exercises[actionExIdx] && (
        <ExerciseActionSheet
          meta={getExerciseMeta(activeWorkout.exercises[actionExIdx].id)}
          pinnedNote={profile.pinnedNotes?.[activeWorkout.exercises[actionExIdx].id] || ''}
          onClose={() => setActionExIdx(null)}
          onPlateCalc={() => {
            const w = Number(activeWorkout.exercises[actionExIdx].sets.find((s) => s.weight)?.weight) || 135;
            setActionExIdx(null);
            onOpenPlateCalc(w);
          }}
          onAutoRamp={() => {
            insertAutoRamp(actionExIdx);
            setActionExIdx(null);
          }}
          onSwap={() => {
            setSwapExIdx(actionExIdx);
            setActionExIdx(null);
          }}
          onSaveNote={(txt) => onSavePinnedNote(activeWorkout.exercises[actionExIdx].id, txt)}
          onRemove={() => {
            const removed = activeWorkout.exercises[actionExIdx];
            const idx = actionExIdx;
            setActiveWorkout({
              ...activeWorkout,
              exercises: activeWorkout.exercises.filter((_, i) => i !== idx),
            });
            setActionExIdx(null);
            showToast('Exercise removed', () => {
              setActiveWorkout((prev) => {
                if (!prev) return prev;
                const copy = [...prev.exercises];
                copy.splice(idx, 0, removed);
                return { ...prev, exercises: copy };
              });
            });
          }}
        />
      )}

      {swapExIdx !== null && (
        <ExercisePickerModal
          title="Swap Exercise"
          exercises={allExercises.filter(
            (e) => e.muscle === getExerciseMeta(activeWorkout.exercises[swapExIdx]?.id).muscle
          )}
          onClose={() => setSwapExIdx(null)}
          onSelect={(ex) => {
            const next = [...activeWorkout.exercises];
            next[swapExIdx] = { ...next[swapExIdx], id: ex.id };
            setActiveWorkout({ ...activeWorkout, exercises: next });
            setSwapExIdx(null);
            showToast(`Swapped to ${ex.name}`);
          }}
        />
      )}

      {addExOpen && (
        <ExercisePickerModal
          title="Add Exercise"
          exercises={allExercises}
          onClose={() => setAddExOpen(false)}
          onSelect={(ex) => {
            setActiveWorkout({
              ...activeWorkout,
              exercises: [
                ...activeWorkout.exercises,
                {
                  id: ex.id,
                  targetSets: 3,
                  targetReps: '8-10',
                  restSec: 120,
                  supersetGroup: null,
                  sets: Array.from({ length: 3 }, (_, i) => ({
                    id: `${ex.id}-${Date.now()}-${i}`,
                    type: 'N',
                    weight: '',
                    reps: 8,
                    rir: '',
                    completed: false,
                  })),
                },
              ],
            });
            setAddExOpen(false);
          }}
        />
      )}
    </div>
  );
}

function ExerciseActionSheet({
  meta,
  pinnedNote,
  onClose,
  onPlateCalc,
  onAutoRamp,
  onSwap,
  onSaveNote,
  onRemove,
}) {
  const [note, setNote] = useState(pinnedNote);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end justify-center p-4">
      <div
        style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 14px), 20px)' }}
        className="w-full max-w-[440px] rounded-[28px] bg-[#131316] border border-white/10 p-5 space-y-4 forge-sheet"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-base truncate pr-2">{meta.name}</h3>
          <button onClick={onClose} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button onClick={onPlateCalc} className="p-3.5 rounded-2xl bg-[#1C1C21] text-left space-y-1.5 active:scale-95 transition">
            <Dumbbell className="w-5 h-5 accent-text" />
            <p className="text-sm font-semibold">Plate Calculator</p>
          </button>
          <button onClick={onAutoRamp} className="p-3.5 rounded-2xl bg-[#1C1C21] text-left space-y-1.5 active:scale-95 transition">
            <Flame className="w-5 h-5 accent-text" />
            <p className="text-sm font-semibold">Auto-Ramp Sets</p>
          </button>
          <button onClick={onSwap} className="p-3.5 rounded-2xl bg-[#1C1C21] text-left space-y-1.5 active:scale-95 transition">
            <ArrowLeftRight className="w-5 h-5 text-zinc-300" />
            <p className="text-sm font-semibold">Swap Exercise</p>
          </button>
          <button onClick={onRemove} className="p-3.5 rounded-2xl bg-rose-500/10 text-rose-400 text-left space-y-1.5 active:scale-95 transition">
            <Trash2 className="w-5 h-5" />
            <p className="text-sm font-semibold">Remove</p>
          </button>
        </div>

        <div className="space-y-2 pt-1">
          <label className="text-[13px] text-zinc-400 font-semibold">Pinned Form / Seat Note</label>
          <div className="flex gap-2">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Pin #4, 1.25 lb plates..."
              className="flex-1 bg-[#1C1C21] rounded-xl px-3.5 py-2.5 text-base outline-none"
            />
            <button
              onClick={() => {
                onSaveNote(note);
                onClose();
              }}
              className="min-h-[44px] px-4 rounded-xl accent-bg text-sm font-bold"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// TAB 3: PROGRESS (LARGE IOS METRICS, 44PX CALENDAR, 256PX CHARTS)
// ============================================================================
function ProgressTab({
  profile,
  activeTheme,
  stats,
  workouts,
  bodyweightLogs,
  allExercises,
  getExerciseMeta,
  onLogBodyweight,
  onDeleteWorkout,
}) {
  const [selectedExId, setSelectedExId] = useState('bb-bench');
  const [bwInput, setBwInput] = useState('');
  const [showBwPrompt, setShowBwPrompt] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstWeekday = new Date(year, month, 1).getDay();

  const workoutsByDay = useMemo(() => {
    const map = {};
    workouts.forEach((w) => {
      const k = getDateKey(w.date);
      if (!map[k]) map[k] = [];
      map[k].push(w);
    });
    return map;
  }, [workouts]);

  const liftData = useMemo(() => {
    const pts = [];
    [...workouts].reverse().forEach((w) => {
      const ex = (w.exercises || []).find((e) => e.id === selectedExId);
      if (ex?.sets?.length) {
        const best = Math.max(...ex.sets.map((s) => safe1RM(s.weight, s.reps)));
        if (best > 0) {
          pts.push({
            date: new Date(w.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
            e1rm: best,
          });
        }
      }
    });
    return pts;
  }, [workouts, selectedExId]);

  const bwChartData = useMemo(
    () =>
      bodyweightLogs.slice(-14).map((b) => ({
        date: new Date(b.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        weight: b.weight,
      })),
    [bodyweightLogs]
  );

  const pr = stats.prMap[selectedExId];
  const latestBw = bodyweightLogs.length > 0 ? bodyweightLogs[bodyweightLogs.length - 1].weight : null;

  return (
    <div className="flex flex-col">
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="sticky top-0 z-20 px-4 pb-3.5 bg-[#09090B]/85 backdrop-blur-xl border-b border-white/[0.06] flex items-center justify-between"
      >
        <h1 className="text-[30px] font-extrabold tracking-tight text-zinc-50">Progress</h1>
        <button
          onClick={() => setShowBwPrompt(!showBwPrompt)}
          className="min-h-[44px] px-3.5 rounded-2xl bg-[#131316] border border-white/[0.08] text-sm font-semibold text-zinc-200 flex items-center gap-1.5 active:scale-95 transition"
        >
          <Scale className="w-4 h-4 accent-text" /> + Bodyweight
        </button>
      </header>

      <div className="px-4 pt-4 space-y-4">
        {showBwPrompt && (
          <div className="rounded-[24px] bg-[#131316] border accent-border p-4 flex gap-2.5 forge-fade">
            <input
              type="number"
              inputMode="decimal"
              value={bwInput}
              onChange={(e) => setBwInput(e.target.value)}
              placeholder={`Enter weight (${profile.unit})`}
              className="flex-1 bg-[#1C1C21] rounded-xl px-3.5 py-2.5 text-base outline-none"
            />
            <button
              onClick={() => {
                if (!bwInput) return;
                onLogBodyweight(bwInput);
                setBwInput('');
                setShowBwPrompt(false);
              }}
              className="min-h-[44px] px-5 rounded-xl accent-bg font-bold text-sm"
            >
              Log
            </button>
          </div>
        )}

        {/* 2x2 Big Metric Cards */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1">
            <p className="text-[13px] font-semibold text-zinc-400">Total Workouts</p>
            <p className="text-[28px] font-extrabold tabular-nums text-zinc-50">{workouts.length}</p>
          </div>
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1">
            <p className="text-[13px] font-semibold text-zinc-400">Active Streak</p>
            <p className="text-[28px] font-extrabold tabular-nums accent-text">{stats.streak}</p>
          </div>
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1">
            <p className="text-[13px] font-semibold text-zinc-400">Weekly Volume</p>
            <p className="text-[24px] font-extrabold tabular-nums text-zinc-50">
              {stats.weekVolume > 999
                ? `${(stats.weekVolume / 1000).toFixed(1)}k`
                : stats.weekVolume}{' '}
              <span className="text-sm font-semibold text-zinc-400">{profile.unit}</span>
            </p>
          </div>
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1">
            <p className="text-[13px] font-semibold text-zinc-400">Bodyweight</p>
            <p className="text-[24px] font-extrabold tabular-nums text-zinc-50">
              {latestBw ? latestBw : '—'}{' '}
              <span className="text-sm font-semibold text-zinc-400">{latestBw ? profile.unit : ''}</span>
            </p>
          </div>
        </div>

        {/* Interactive Monthly Gym Calendar (44px Cells, 15px Dates) */}
        <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-100">
              {now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </h2>
            <span className="text-sm accent-text font-bold">{stats.uniqueMonthDays} days</span>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[13px] text-zinc-400 font-semibold">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`e-${i}`} />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1;
              const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const hasW = Boolean(workoutsByDay[key]?.length);
              return (
                <button
                  key={key}
                  onClick={() => setSelectedDate(selectedDate === key ? null : key)}
                  className={`min-h-[44px] rounded-xl text-[15px] font-semibold flex flex-col items-center justify-center transition ${
                    selectedDate === key
                      ? 'accent-bg'
                      : hasW
                      ? 'bg-[#1C1C21] text-zinc-50 border accent-border'
                      : 'text-zinc-400'
                  }`}
                >
                  <span>{day}</span>
                  {hasW && (
                    <span
                      className="w-1.5 h-1.5 rounded-full mt-0.5"
                      style={{ backgroundColor: selectedDate === key ? activeTheme.fg : activeTheme.accent }}
                    />
                  )}
                </button>
              );
            })}
          </div>
          {selectedDate && (
            <div className="p-3.5 rounded-2xl bg-[#09090B] text-sm space-y-1">
              <p className="font-bold accent-text">{selectedDate}</p>
              {(workoutsByDay[selectedDate] || []).length === 0 ? (
                <p className="text-zinc-400">Rest day</p>
              ) : (
                (workoutsByDay[selectedDate] || []).map((w) => (
                  <p key={w.id} className="text-zinc-200">
                    {w.name} · {w.completedSets} sets · {w.totalVolume?.toLocaleString()} {profile.unit}
                  </p>
                ))
              )}
            </div>
          )}
        </section>

        {/* Tall Estimated 1RM Progression Chart (256px, 13px Ticks) */}
        <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-zinc-100">Est. 1RM Trend</h2>
              {pr && (
                <span className="text-sm font-bold accent-text">
                  Best: {pr.best1RM} {profile.unit}
                </span>
              )}
            </div>
            <select
              value={selectedExId}
              onChange={(e) => setSelectedExId(e.target.value)}
              className="w-full bg-[#1C1C21] border border-white/[0.08] rounded-2xl px-4 py-3 text-base font-semibold outline-none"
            >
              {allExercises.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          </div>

          {liftData.length >= 2 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={liftData} margin={{ top: 10, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: '#A1A1AA', fontSize: 13 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#A1A1AA', fontSize: 13 }} axisLine={false} tickLine={false} domain={['auto', 'auto']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#131316',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '14px',
                      fontSize: '14px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="e1rm"
                    stroke={activeTheme.accent}
                    strokeWidth={3}
                    dot={{ r: 4, fill: activeTheme.accent }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-zinc-400 text-center py-10">
              Log at least 2 sessions of {getExerciseMeta(selectedExId).name} to plot your 1RM trend.
            </p>
          )}
        </section>

        {/* Weekly Muscle Volume (14px Labels) */}
        <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4">
          <h2 className="text-lg font-bold text-zinc-100">Weekly Working Sets</h2>
          <div className="space-y-3">
            {Object.entries(MUSCLE_TARGETS).map(([muscle, range]) => {
              const count = stats.muscleVolume[muscle] || 0;
              const pct = Math.min(100, Math.round((count / range.max) * 100));
              return (
                <div key={muscle} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="text-zinc-200 font-medium">{muscle}</span>
                    <span className={count >= range.min ? 'text-emerald-400 font-bold' : 'text-zinc-400 font-semibold'}>
                      {count} / {range.min}–{range.max}
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#1C1C21] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        count >= range.min ? 'bg-emerald-500' : 'accent-bg'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Bodyweight Trend */}
        {bwChartData.length >= 2 && (
          <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-3">
            <h2 className="text-lg font-bold text-zinc-100">Bodyweight Trend ({profile.unit})</h2>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={bwChartData} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="date" tick={{ fill: '#A1A1AA', fontSize: 13 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#A1A1AA', fontSize: 13 }} axisLine={false} tickLine={false} domain={['auto', 'auto']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#131316',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '14px',
                      fontSize: '14px',
                    }}
                  />
                  <Line type="monotone" dataKey="weight" stroke={activeTheme.accent} strokeWidth={3} dot={{ r: 4, fill: activeTheme.accent }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {/* Recent Workout History */}
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-zinc-100 px-1">Recent History</h2>
          {workouts.length === 0 ? (
            <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-6 text-center text-sm text-zinc-400">
              No logged workouts yet.
            </div>
          ) : (
            workouts.slice(0, 10).map((w) => {
              const open = expandedId === w.id;
              return (
                <div key={w.id} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-2.5">
                  <button
                    onClick={() => setExpandedId(open ? null : w.id)}
                    className="w-full min-h-[44px] flex items-center justify-between text-left"
                  >
                    <div>
                      <p className="font-bold text-base text-zinc-100">{w.name}</p>
                      <p className="text-[13px] text-zinc-400 mt-0.5">
                        {new Date(w.date).toLocaleDateString()} · {Math.round((w.durationSec || 0) / 60)}m ·{' '}
                        {w.totalVolume?.toLocaleString()} {profile.unit}
                      </p>
                    </div>
                    {open ? <ChevronUp className="w-5 h-5 text-zinc-400" /> : <ChevronDown className="w-5 h-5 text-zinc-400" />}
                  </button>
                  {open && (
                    <div className="pt-2.5 border-t border-white/[0.06] space-y-2 text-sm">
                      {(w.exercises || []).map((ex, i) => (
                        <div key={i} className="flex justify-between text-zinc-200">
                          <span>{getExerciseMeta(ex.id).name}</span>
                          <span className="text-zinc-400 font-mono">{ex.sets?.length || 0} sets</span>
                        </div>
                      ))}
                      {w.sessionNote && <p className="text-zinc-400 italic">“{w.sessionNote}”</p>}
                      <button
                        onClick={() => onDeleteWorkout(w.id)}
                        className="min-h-[44px] text-rose-400 font-semibold pt-1"
                      >
                        Delete Session
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}

// ============================================================================
// TAB 4: SQUAD (PERMANENT CLOUD-SYNCED FRIEND COMPETITION)
// ============================================================================
function SquadTab({
  user,
  profile,
  stats,
  isCloudSynced,
  squadMembers,
  squadFeed,
  demoRivalEnabled,
  setDemoRivalEnabled,
  updateProfile,
  showToast,
}) {
  const [joinCode, setJoinCode] = useState('');
  const [period, setPeriod] = useState('week');
  const [confirmLeave, setConfirmLeave] = useState(false);

  const leaderboard = useMemo(() => {
    const list =
      squadMembers.length > 0
        ? [...squadMembers]
        : [
            {
              uid: user?.uid || 'me',
              name: profile.displayName,
              avatarColor: profile.avatarColor,
              workoutsCountWeek: stats.uniqueWeekDays,
              workoutsCountMonth: stats.uniqueMonthDays,
              streak: stats.streak,
              prsWeek: stats.prsWeek,
            },
          ];

    if (list.length === 1 && demoRivalEnabled) {
      list.push({
        uid: 'demo-rival',
        name: 'Marcus (Demo)',
        avatarColor: 'bg-sky-400 text-zinc-950',
        workoutsCountWeek: 3,
        workoutsCountMonth: 11,
        streak: 10,
        prsWeek: 2,
      });
    }

    const key = period === 'week' ? 'workoutsCountWeek' : 'workoutsCountMonth';
    return list.sort((a, b) => (b[key] || 0) - (a[key] || 0));
  }, [squadMembers, demoRivalEnabled, user, profile, stats, period]);

  const sendNudge = async (customText = null) => {
    if (!user || !db || !profile.squadCode) {
      showToast('Create or join a Squad first');
      return;
    }
    await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'squad_feed'), {
      squadCode: profile.squadCode,
      uid: user.uid,
      userName: profile.displayName,
      type: 'nudge',
      title: 'Gym Nudge',
      summary: customText || `${profile.displayName} says: Time to hit the gym!`,
      createdAt: new Date().toISOString(),
      reactions: { fire: [], fist: [], trophy: [] },
    });
    showToast('Nudge sent!');
  };

  const toggleReaction = async (item, emojiKey) => {
    if (!user || !db) return;
    const cur = item.reactions?.[emojiKey] || [];
    const hasReacted = cur.includes(user.uid);
    const updated = hasReacted ? cur.filter((id) => id !== user.uid) : [...cur, user.uid];
    const feedDoc = doc(db, 'artifacts', appId, 'public', 'data', 'squad_feed', item.id);
    await updateDoc(feedDoc, { [`reactions.${emojiKey}`]: updated }).catch(() => {});
  };

  return (
    <div className="flex flex-col">
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="sticky top-0 z-20 px-4 pb-3.5 bg-[#09090B]/85 backdrop-blur-xl border-b border-white/[0.06] flex items-center justify-between"
      >
        <h1 className="text-[30px] font-extrabold tracking-tight text-zinc-50">Squad</h1>
        <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#131316] border border-white/[0.08] text-zinc-300 flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${isCloudSynced ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-500'}`} />
          {isCloudSynced ? 'Live Sync' : 'Local'}
        </span>
      </header>

      <div className="px-4 pt-4 space-y-4">
        {!profile.squadCode && (
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-100">Permanent Squad</h2>
                <p className="text-[13px] text-zinc-400">Link once — stays synced forever.</p>
              </div>
              <button
                onClick={() => setDemoRivalEnabled(!demoRivalEnabled)}
                className="min-h-[40px] px-3 rounded-xl bg-[#1C1C21] text-xs font-semibold text-zinc-300"
              >
                {demoRivalEnabled ? 'Hide Demo' : 'Show Demo'}
              </button>
            </div>
            <button
              onClick={() => {
                const c = generateSquadCode();
                updateProfile({ squadCode: c });
                showToast(`Permanent Squad ${c} created`);
              }}
              className="w-full min-h-[50px] rounded-2xl accent-bg font-bold text-base"
            >
              Create Your Squad
            </button>
            <div className="flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Enter 6-letter code"
                className="flex-1 bg-[#1C1C21] rounded-2xl px-4 py-3 text-base font-mono uppercase outline-none"
              />
              <button
                onClick={() => {
                  const clean = joinCode.trim().toUpperCase();
                  if (clean.length < 4) return;
                  updateProfile({ squadCode: clean });
                  setJoinCode('');
                  showToast(`Joined Squad ${clean}`);
                }}
                className="min-h-[48px] px-5 rounded-2xl bg-[#1C1C21] accent-text font-bold text-base"
              >
                Join
              </button>
            </div>
          </div>
        )}

        {/* Head-to-Head Weekly Face-Off */}
        <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Crown className="w-5 h-5 accent-text" /> Attendance Race
            </h2>
            <div className="flex bg-[#09090B] p-1 rounded-xl text-xs font-semibold">
              {['week', 'month'].map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`min-h-[34px] px-3 rounded-lg capitalize ${
                    period === p ? 'bg-[#1C1C21] accent-text' : 'text-zinc-400'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {leaderboard.map((m, idx) => {
              const val = period === 'week' ? m.workoutsCountWeek || 0 : m.workoutsCountMonth || 0;
              const max = Math.max(
                1,
                ...leaderboard.map((x) => (period === 'week' ? x.workoutsCountWeek || 0 : x.workoutsCountMonth || 0))
              );
              return (
                <div key={m.uid} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full font-bold text-sm flex items-center justify-center ${m.avatarColor || AVATAR_COLORS[0]}`}>
                        {(m.name || 'A').slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-base font-bold text-zinc-100">{m.name}</p>
                        <p className="text-[13px] text-zinc-400">{m.streak || 0} streak · {m.prsWeek || 0} PRs</p>
                      </div>
                    </div>
                    <span className="text-[24px] font-extrabold accent-text tabular-nums">{val}</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#1C1C21] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${idx === 0 ? 'accent-bg' : 'bg-zinc-500'}`}
                      style={{ width: `${Math.max(8, Math.round((val / max) * 100))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 1-Tap Hype / Trash-Talk Nudges */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => sendNudge(`${profile.displayName}: Get to the gym today! 💪`)}
            className="min-h-[48px] rounded-2xl bg-[#131316] border border-white/[0.07] text-sm font-semibold text-zinc-200 flex items-center justify-center gap-1.5 active:scale-95 transition"
          >
            <Bell className="w-4 h-4 accent-text" /> Gym Nudge
          </button>
          <button
            onClick={() => sendNudge(`${profile.displayName}: Don't let me take the lead this week 👀`)}
            className="min-h-[48px] rounded-2xl bg-[#131316] border border-white/[0.07] text-sm font-semibold text-zinc-200 flex items-center justify-center gap-1.5 active:scale-95 transition"
          >
            <Flame className="w-4 h-4 accent-text" /> Friendly Flex
          </button>
        </div>

        {/* Live Activity Feed */}
        <section className="space-y-3">
          <h3 className="text-base font-bold text-zinc-200 px-1">Activity Feed</h3>
          {squadFeed.length === 0 ? (
            <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-6 text-center text-sm text-zinc-400">
              Completed workouts and nudges appear here in real time.
            </div>
          ) : (
            squadFeed.map((item) => (
              <div key={item.id} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-2.5">
                <div className="flex justify-between text-[13px]">
                  <span className="font-bold text-zinc-200">{item.userName}</span>
                  <span className="text-zinc-400">{new Date(item.createdAt).toLocaleDateString()}</span>
                </div>
                <p className="text-base font-bold accent-text">{item.title}</p>
                <p className="text-sm text-zinc-300">{item.summary}</p>
                <div className="flex items-center gap-2 pt-1">
                  {[
                    { key: 'fire', emoji: '🔥' },
                    { key: 'fist', emoji: '💪' },
                    { key: 'trophy', emoji: '🏆' },
                  ].map(({ key, emoji }) => {
                    const list = item.reactions?.[key] || [];
                    const active = user && list.includes(user.uid);
                    return (
                      <button
                        key={key}
                        onClick={() => toggleReaction(item, key)}
                        className={`min-h-[38px] px-3 rounded-full text-sm flex items-center gap-1.5 transition active:scale-95 ${
                          active ? 'accent-muted-bg font-bold' : 'bg-[#1C1C21] text-zinc-300'
                        }`}
                      >
                        <span>{emoji}</span>
                        {list.length > 0 && <span>{list.length}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </section>

        {/* Permanent Squad Code Card */}
        {profile.squadCode && (
          <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[13px] font-semibold text-zinc-400">Permanent Squad Code</p>
                <p className="text-xl font-extrabold font-mono accent-text tracking-wider mt-0.5">{profile.squadCode}</p>
              </div>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(profile.squadCode);
                  showToast(`Copied invite code ${profile.squadCode}`);
                }}
                className="min-h-[44px] px-4 rounded-2xl bg-[#1C1C21] text-zinc-100 text-sm font-bold flex items-center gap-1.5"
              >
                <Copy className="w-4 h-4 accent-text" /> Copy
              </button>
            </div>
            <div className="pt-2 border-t border-white/[0.06] text-center">
              {!confirmLeave ? (
                <button
                  onClick={() => setConfirmLeave(true)}
                  className="min-h-[44px] text-sm text-zinc-400 hover:text-rose-400 inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" /> Leave Squad
                </button>
              ) : (
                <div className="inline-flex items-center gap-2.5 bg-rose-500/10 border border-rose-500/20 px-4 py-2 rounded-2xl">
                  <span className="text-sm text-rose-400 font-semibold">Leave {profile.squadCode}?</span>
                  <button
                    onClick={() => {
                      updateProfile({ squadCode: '' });
                      setConfirmLeave(false);
                      showToast('Left Squad');
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-rose-500 text-white text-sm font-bold"
                  >
                    Leave
                  </button>
                  <button
                    onClick={() => setConfirmLeave(false)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#1C1C21] text-zinc-200 text-sm"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// SUPPORTING MODALS (SAFE-AREA AWARE + 16PX INPUTS)
// ============================================================================
function FinishWorkoutModal({ activeWorkout, elapsedSec, profile, isSubmitting, onClose, onConfirm }) {
  const [note, setNote] = useState('');
  const [saveTemplate, setSaveTemplate] = useState(false);

  const summary = useMemo(() => {
    let sets = 0;
    let vol = 0;
    activeWorkout.exercises.forEach((ex) => {
      ex.sets.forEach((s) => {
        if (s.completed && s.type !== 'W') {
          sets++;
          vol += clampNumber(s.weight, 0, 2500) * clampNumber(s.reps, 0, 100);
        }
      });
    });
    return { sets, vol: Math.round(vol) };
  }, [activeWorkout.exercises]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <div
        style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 16px), 24px)' }}
        className="w-full max-w-[440px] rounded-[28px] bg-[#131316] border border-white/10 p-6 space-y-4 forge-sheet"
      >
        <div className="text-center space-y-1">
          <h3 className="text-xl font-bold">Finish {activeWorkout.name}?</h3>
          <p className="text-sm text-zinc-400">
            {Math.max(1, Math.round(elapsedSec / 60))}m · {summary.sets} working sets · {summary.vol.toLocaleString()} {profile.unit}
          </p>
        </div>

        {summary.sets === 0 && (
          <p className="text-sm text-amber-400 bg-amber-400/10 p-3.5 rounded-2xl text-center">
            No completed working sets yet. Are you sure you want to log this session?
          </p>
        )}

        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Optional session note..."
          className="w-full bg-[#1C1C21] rounded-2xl px-4 py-3 text-base outline-none"
        />

        {activeWorkout.routineId !== 'custom' && (
          <label className="flex items-center gap-2.5 text-sm text-zinc-200 min-h-[44px]">
            <input
              type="checkbox"
              checked={saveTemplate}
              onChange={(e) => setSaveTemplate(e.target.checked)}
              className="w-5 h-5"
              style={{ accentColor: 'var(--accent)' }}
            />
            Update routine template with today&apos;s changes
          </label>
        )}

        <div className="flex gap-2.5">
          <button onClick={onClose} className="flex-1 min-h-[50px] rounded-2xl bg-[#1C1C21] text-zinc-200 text-base font-semibold">
            Back
          </button>
          <button
            disabled={isSubmitting}
            onClick={() => onConfirm(note, saveTemplate, true)}
            className="flex-1 min-h-[50px] rounded-2xl accent-bg text-base font-bold disabled:opacity-50"
          >
            {isSubmitting ? 'Saving...' : 'Save Workout'}
          </button>
        </div>
      </div>
    </div>
  );
}

function PlateCalculatorModal({ initialWeight, barWeight, unit, onClose }) {
  const [target, setTarget] = useState(initialWeight);
  const [bar, setBar] = useState(barWeight);
  const { plates, remainder } = useMemo(() => calculatePlates(target, bar, unit), [target, bar, unit]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <div
        style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 16px), 24px)' }}
        className="w-full max-w-[440px] rounded-[28px] bg-[#131316] border border-white/10 p-6 space-y-4 forge-sheet"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg">Plate Calculator</h3>
          <button onClick={onClose} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <input
            type="number"
            value={target}
            onChange={(e) => setTarget(clampNumber(e.target.value, 0, 2000))}
            className="bg-[#1C1C21] rounded-2xl px-4 py-3 font-bold text-base outline-none"
          />
          <select
            value={bar}
            onChange={(e) => setBar(Number(e.target.value))}
            className="bg-[#1C1C21] rounded-2xl px-3.5 py-3 font-semibold text-base outline-none"
          >
            {unit === 'lbs' ? (
              <>
                <option value={45}>45 lb Bar</option>
                <option value={35}>35 lb Bar</option>
                <option value={25}>25 lb EZ Bar</option>
                <option value={0}>0 lb</option>
              </>
            ) : (
              <>
                <option value={20}>20 kg Bar</option>
                <option value={15}>15 kg Bar</option>
                <option value={0}>0 kg</option>
              </>
            )}
          </select>
        </div>
        <div className="p-4 rounded-2xl bg-[#09090B] flex items-center justify-center min-h-[112px]">
          <div className="flex items-center">
            <div className="w-8 h-3 bg-zinc-500 rounded-l" />
            <div className="w-2.5 h-7 bg-zinc-400 rounded-sm mr-1" />
            {plates.length === 0 ? (
              <span className="text-sm text-zinc-400 px-3">Empty Bar</span>
            ) : (
              <div className="flex items-center gap-1">
                {plates.map((p, i) => (
                  <div key={i} className={`${p.color} ${p.height} w-4 rounded-sm flex items-center justify-center`}>
                    <span className="text-xs font-black text-zinc-950 -rotate-90">{p.weight}</span>
                  </div>
                ))}
              </div>
            )}
            <div className="w-6 h-3 bg-zinc-500 rounded-r ml-1" />
          </div>
        </div>
        <p className="text-center text-sm font-semibold accent-text">
          Per side: {plates.length > 0 ? plates.map((p) => p.weight).join(' + ') + ` ${unit}` : 'Bar only'}
          {remainder > 0 ? ` (${remainder} ${unit} rem)` : ''}
        </p>
      </div>
    </div>
  );
}

function ExercisePickerModal({ title, exercises, onClose, onSelect, onAddCustom }) {
  const [q, setQ] = useState('');
  const filtered = exercises.filter(
    (e) => e.name.toLowerCase().includes(q.toLowerCase()) || e.muscle.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <div
        style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 14px), 20px)' }}
        className="w-full max-w-[440px] max-h-[82vh] flex flex-col rounded-[28px] bg-[#131316] border border-white/10 p-5 space-y-3 forge-sheet"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg">{title}</h3>
          <button onClick={onClose} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search exercises..."
          className="bg-[#1C1C21] rounded-2xl px-4 py-3 text-base outline-none"
        />
        <div className="flex-1 overflow-y-auto space-y-2">
          {filtered.map((ex) => (
            <button
              key={ex.id}
              onClick={() => onSelect(ex)}
              className="w-full min-h-[52px] text-left p-3.5 rounded-2xl bg-[#09090B] hover:bg-[#1C1C21] transition"
            >
              <p className="font-semibold text-base">{ex.name}</p>
              <p className="text-[13px] text-zinc-400">{ex.muscle} · {ex.equipment}</p>
            </button>
          ))}
          {q.trim().length > 2 && onAddCustom && (
            <button
              onClick={() => {
                const custom = { id: `custom-${Date.now()}`, name: q.trim(), muscle: 'Other', equipment: 'Custom' };
                onAddCustom(custom);
                onSelect(custom);
              }}
              className="w-full min-h-[48px] rounded-2xl accent-muted-bg text-sm font-bold"
            >
              + Create &quot;{q.trim()}&quot;
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function RoutineTransferModal({ routines, onImport, onClose, showToast }) {
  const [code, setCode] = useState('');
  const encoded = useMemo(() => {
    try {
      return btoa(unescape(encodeURIComponent(JSON.stringify(routines))));
    } catch {
      return '';
    }
  }, [routines]);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <div
        style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 16px), 24px)' }}
        className="w-full max-w-[440px] rounded-[28px] bg-[#131316] border border-white/10 p-6 space-y-4 forge-sheet"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg">Share or Import Split</h3>
          <button onClick={onClose} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>
        <button
          onClick={() => {
            navigator.clipboard?.writeText(encoded);
            showToast('Routine code copied!');
          }}
          className="w-full min-h-[48px] rounded-2xl bg-[#1C1C21] text-zinc-100 text-sm font-semibold flex items-center justify-center gap-2"
        >
          <Copy className="w-4 h-4 accent-text" /> Copy My Split Code
        </button>
        <div className="space-y-2.5">
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Paste a friend's split code here..."
            rows={3}
            className="w-full bg-[#1C1C21] rounded-2xl p-3.5 text-base font-mono outline-none"
          />
          <button
            onClick={() => {
              try {
                const parsed = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
                if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('Invalid');
                onImport(parsed);
              } catch {
                showToast('Invalid routine code');
              }
            }}
            className="w-full min-h-[50px] rounded-2xl accent-bg text-base font-bold"
          >
            Import Split
          </button>
        </div>
      </div>
    </div>
  );
}

function SettingsModal({ profile, workouts, updateProfile, onImportBackup, onOpenAddToHome, onClose, showToast }) {
  const fileRef = useRef(null);

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify({ profile, workouts }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forge-backup-${getDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup exported');
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        onImportBackup(parsed);
      } catch {
        showToast('Invalid backup JSON file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <div
        style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 16px), 24px)' }}
        className="w-full max-w-[440px] max-h-[88vh] overflow-y-auto rounded-[28px] bg-[#131316] border border-white/10 p-6 space-y-5 forge-sheet"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-xl">Settings</h3>
          <button onClick={onClose} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          <div>
            <label className="text-zinc-400 font-semibold">Display Name</label>
            <input
              value={profile.displayName}
              onChange={(e) => updateProfile({ displayName: e.target.value.slice(0, 24) })}
              className="w-full mt-1.5 bg-[#1C1C21] rounded-2xl px-4 py-3 text-base font-semibold outline-none"
            />
          </div>

          {/* 7-Color Accent Theme Picker */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-zinc-200 font-semibold">Accent Color</span>
              <span className="text-zinc-400">{getAccentTheme(profile.accentColor).name}</span>
            </div>
            <div className="flex items-center justify-between gap-2 bg-[#09090B] p-3 rounded-2xl border border-white/[0.06]">
              {ACCENT_THEMES.map((theme) => {
                const active = (profile.accentColor || 'cobalt') === theme.id;
                return (
                  <button
                    key={theme.id}
                    onClick={() => {
                      updateProfile({ accentColor: theme.id });
                      showToast(`Theme set to ${theme.name}`);
                    }}
                    className={`w-8 h-8 rounded-full transition active:scale-90 ${
                      active ? 'ring-2 ring-white ring-offset-2 ring-offset-[#09090B] scale-110' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: theme.accent }}
                    title={theme.name}
                    aria-label={theme.name}
                  />
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-zinc-200 font-semibold">Weekly Goal</span>
            <select
              value={profile.weeklyTarget || 5}
              onChange={(e) => updateProfile({ weeklyTarget: Number(e.target.value) })}
              className="bg-[#1C1C21] rounded-xl px-3.5 py-2.5 text-base font-semibold outline-none"
            >
              {[3, 4, 5, 6, 7].map((n) => (
                <option key={n} value={n}>
                  {n} days/wk ({7 - n} rest)
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-zinc-200 font-semibold">Weight Unit</span>
            <div className="flex gap-1.5">
              {['lbs', 'kg'].map((u) => (
                <button
                  key={u}
                  onClick={() => updateProfile({ unit: u, barWeight: u === 'lbs' ? 45 : 20 })}
                  className={`min-h-[42px] px-4 rounded-xl font-bold text-sm ${
                    profile.unit === u ? 'accent-bg' : 'bg-[#1C1C21] text-zinc-400'
                  }`}
                >
                  {u.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-zinc-200 font-semibold">Timer Chimes</span>
            <button
              onClick={() => updateProfile({ soundEnabled: !profile.soundEnabled })}
              className="min-h-[42px] px-4 rounded-xl bg-[#1C1C21] font-semibold flex items-center gap-2"
            >
              {profile.soundEnabled ? <Volume2 className="w-4 h-4 accent-text" /> : <VolumeX className="w-4 h-4 text-zinc-500" />}
              {profile.soundEnabled ? 'On' : 'Muted'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <button onClick={exportJSON} className="min-h-[48px] rounded-2xl bg-[#1C1C21] font-semibold flex items-center justify-center gap-2">
              <Download className="w-4 h-4 accent-text" /> Export JSON
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="min-h-[48px] rounded-2xl bg-[#1C1C21] font-semibold flex items-center justify-center gap-2"
            >
              <Upload className="w-4 h-4 text-zinc-300" /> Import JSON
            </button>
            <input ref={fileRef} type="file" accept=".json" onChange={handleImportFile} className="hidden" />
          </div>

          <button
            onClick={onOpenAddToHome}
            className="w-full min-h-[50px] rounded-2xl accent-muted-bg font-bold flex items-center justify-center gap-2"
          >
            <Smartphone className="w-4 h-4" /> Add FORGE to iPhone Home Screen
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// DEFAULT EXPORT WRAPPED IN ERROR BOUNDARY
// ============================================================================
export default function App() {
  return (
    <ForgeErrorBoundary>
      <ForgeAppInner />
    </ForgeErrorBoundary>
  );
}
