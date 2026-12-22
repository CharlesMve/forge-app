import { useState, useRef, useEffect } from 'react';
import {
  Dumbbell,
  Users,
  Flame,
  Trophy,
  ChevronLeft,
  Sparkles,
  Upload,
  Sun,
  Moon,
  ArrowRight,
  CheckCircle2,
  Shirt,
  House,
} from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { clampNumber, generateSquadCode, readFileAsText } from '../lib/utils.js';
import { ACCENT_THEMES, AVATAR_COLORS } from '../constants.js';
import { SAMPLE_WORKOUT_JSON, parseWorkoutJSONImport } from '../lib/routines.js';
import { useSticky, clearSticky, HOUR } from '../hooks/useSticky.js';
import { myDefaultAvatar } from '../club/clubData.js';

// Setup answers survive iOS reloading the app halfway through (for an hour)
const ONB = { ttl: HOUR };
export const ONBOARDING_STICKY_KEYS = ['onb-step', 'onb-name', 'onb-avatar', 'onb-unit', 'onb-target', 'onb-squad', 'onb-import-text', 'onb-imported', 'onb-look', 'onb-club'];
export const clearOnboardingDraft = () => ONBOARDING_STICKY_KEYS.forEach(clearSticky);

// The Club's code (avatar editor) is loaded the first time it's needed
const loadClubView = () => import('../club/ClubView.js');

// Your Club avatar, drawn by the clubhouse's own renderer
function ClubAvatarPreview({ look, ghost }) {
  const ref = useRef(null);
  const [eng, setEng] = useState(null);
  useEffect(() => {
    let live = true;
    loadClubView()
      .then((m) => live && setEng(m))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const key = JSON.stringify(look);
  useEffect(() => {
    if (!eng || !ref.current) return undefined;
    const { CLUB, AV } = eng.clubEngine();
    const c = ref.current;
    c.width = AV.W;
    c.height = AV.H;
    let live = true;
    CLUB.when(eng.canonLook({ ...look, build: 0.6 }), 'idle', 0, { face: 'normal', yaw: 0 }, (img) => {
      if (!live) return;
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0);
    });
    return () => {
      live = false;
    };
  }, [eng, key]); // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas key={key} ref={ref} className={ghost ? 'ghost' : 'pop'} aria-hidden="true" />;
}

// ============================================================================
// FIRST-TIME ONBOARDING WIZARD
// ============================================================================
export const ONBOARDING_STEPS = ['welcome', 'profile', 'avatar', 'look', 'training', 'split', 'squad'];
export function OnboardingFlow({ profile, allExercises, activeTheme, isLight, onPreviewTheme, onComplete, onExploreDemo, onRestore, showToast }) {
  const [step, setStep] = useSticky('onb-step', 0, ONB);
  const [dir, setDir] = useState('right');
  const [displayName, setDisplayName] = useSticky('onb-name', profile.displayName || '', ONB);
  const [avatarColor, setAvatarColor] = useSticky('onb-avatar', profile.avatarColor || AVATAR_COLORS[0], ONB);
  const [unit, setUnit] = useSticky('onb-unit', profile.unit || 'lbs', ONB);
  const [weeklyTarget, setWeeklyTarget] = useSticky('onb-target', clampNumber(profile.weeklyTarget || 5, 3, 7), ONB);
  const [squadCode, setSquadCode] = useSticky('onb-squad', '', ONB);
  const [importText, setImportText] = useSticky('onb-import-text', '', ONB);
  const [imported, setImported] = useSticky('onb-imported', null, ONB);
  const [look, setLook] = useSticky('onb-look', null, ONB);
  const [clubLook, setClubLook] = useSticky('onb-club', null, ONB); // { look, face } once you've made your avatar
  const draftLook = myDefaultAvatar(avatarColor);
  const openAvatarEditor = async () => {
    triggerHaptic(8);
    try {
      const m = await loadClubView();
      const v = m.getClubView();
      v.setTheme({ accent: activeTheme.accent, soft: activeTheme.soft, muted: activeTheme.muted, fg: activeTheme.fg, light: isLight });
      v.openSheet({ mode: 'onboard', look: clubLook?.look || draftLook, onDone: (cfg, face) => setClubLook({ look: cfg, face: face || null }) });
    } catch {
      showToast('Couldn’t open the avatar maker. You can make it later in the Club tab.');
    }
  };
  // fetch the avatar maker while you type your name
  useEffect(() => {
    const t = setTimeout(() => loadClubView().catch(() => {}), 1200);
    return () => clearTimeout(t);
  }, []);
  // Re-apply the colors picked before a reload
  useEffect(() => {
    if (look) onPreviewTheme(look);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const previewTheme = (patch) => {
    setLook((l) => ({ ...(l || {}), ...patch }));
    onPreviewTheme(patch);
  };
  const [launching, setLaunching] = useState(false);
  const fileRef = useRef(null);

  const stepId = ONBOARDING_STEPS[step];
  const isLast = step === ONBOARDING_STEPS.length - 1;
  const initials = (displayName.trim() || 'A').slice(0, 2).toUpperCase();

  const tryParse = (raw) => {
    try {
      const result = parseWorkoutJSONImport(raw, allExercises);
      setImported(result);
      triggerHaptic(12);
      showToast(`Loaded ${result.routines.length} workout ${result.routines.length === 1 ? 'day' : 'days'}`);
    } catch (err) {
      setImported(null);
      showToast(err?.message || 'Could not read that JSON');
    }
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const raw = await readFileAsText(file);
      setImportText(raw);
      tryParse(raw);
    } catch {
      showToast('Could not read that file');
    }
  };

  const goNext = async () => {
    triggerHaptic(8);
    if (!isLast) {
      setDir('right');
      setStep((s) => s + 1);
      return;
    }
    if (launching) return;
    setLaunching(true);
    try {
      await onComplete({
        displayName,
        avatarColor,
        accentColor: profile.accentColor,
        colorMode: profile.colorMode,
        unit,
        weeklyTarget,
        squadCode,
        routines: imported?.routines || [],
        customExercises: [...(profile.customExercises || []), ...(imported?.newCustomExercises || [])],
        avatar: clubLook?.look || null,
        face: clubLook?.face || null,
      });
    } finally {
      setLaunching(false);
    }
  };

  const optionBtn = (active) =>
    `min-h-[52px] rounded-2xl font-bold text-base flex items-center justify-center gap-2 forge-tap ${
      active ? 'accent-bg' : 'bg-[#1C1C21] text-zinc-300'
    }`;

  return (
    <div className="w-full max-w-[480px] mx-auto min-h-[100dvh] relative z-[1] flex flex-col px-5">
      {/* Progress */}
      <div
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 16px), 22px)' }}
        className="flex items-center gap-1.5"
      >
        {ONBOARDING_STEPS.map((s, i) => (
          <div
            key={s}
            className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${i <= step ? 'accent-bg' : 'bg-[#1C1C21]'}`}
          />
        ))}
      </div>

      <div key={stepId} className={`flex-1 flex flex-col pt-8 pb-6 ${dir === 'left' ? 'forge-step-in-left' : 'forge-step-in-right'}`}>
        {stepId === 'welcome' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center space-y-5">
            <div className="relative forge-float">
              <span className="forge-glow-ring" />
              <div
                className="relative w-24 h-24 rounded-[30px] flex items-center justify-center forge-badge-in"
                style={{
                  background: `linear-gradient(145deg, ${activeTheme.soft}, ${activeTheme.accent})`,
                  color: activeTheme.fg,
                  boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.4), 0 18px 40px -12px rgba(0,0,0,0.5)',
                }}
              >
                <Dumbbell className="w-12 h-12" />
              </div>
            </div>
            <div className="space-y-2">
              <h1 className="text-[36px] font-extrabold tracking-tight text-zinc-50 forge-pop-in" style={{ animationDelay: '150ms' }}>
                Welcome to FORGE
              </h1>
              <p
                className="text-base text-zinc-400 leading-relaxed max-w-[320px] mx-auto forge-pop-in"
                style={{ animationDelay: '230ms' }}
              >
                Log your lifts. Race your squad.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {[
                { icon: Dumbbell, label: 'Log every set' },
                { icon: Flame, label: 'Smart streaks' },
                { icon: Trophy, label: 'PR celebrations' },
                { icon: Users, label: 'Squad races' },
              ].map(({ icon: Icon, label }, i) => (
                <span
                  key={label}
                  className="glass inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-[13px] font-semibold text-zinc-200 forge-pop-in"
                  style={{ animationDelay: `${330 + i * 80}ms` }}
                >
                  <Icon className="w-4 h-4 accent-text" /> {label}
                </span>
              ))}
            </div>
            {onRestore && (
              <button
                onClick={() => {
                  triggerHaptic(8);
                  onRestore();
                }}
                className="forge-restore-entry forge-pop-in forge-tap"
                style={{ animationDelay: '620ms' }}
              >
                <span className="text-[20px]" aria-hidden="true">🛡️</span>
                <span className="text-left">
                  <span className="block text-[14.5px] font-bold text-zinc-100">Been here before?</span>
                </span>
              </button>
            )}
            {onExploreDemo && (
              <button
                onClick={() => {
                  triggerHaptic(8);
                  onExploreDemo();
                }}
                className="text-sm font-semibold accent-text underline underline-offset-4 decoration-2 min-h-[44px] px-3 forge-pop-in"
                style={{ animationDelay: '700ms' }}
              >
                Preview only: skip setup &amp; explore with demo data
              </button>
            )}
          </div>
        )}

        {stepId === 'profile' && (
          <div className="space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-[28px] font-extrabold tracking-tight text-zinc-50">What should we call you?</h2>
            </div>
            <div className="flex items-center gap-3.5">
              <div className={`w-14 h-14 rounded-full font-bold text-lg flex items-center justify-center flex-shrink-0 ${avatarColor}`}>
                {initials}
              </div>
              <input
                autoFocus
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value.slice(0, 24))}
                placeholder="Your name"
                className="flex-1 min-w-0 bg-[#131316] border border-white/[0.08] rounded-2xl px-4 py-3.5 text-lg font-semibold outline-none accent-focus"
              />
            </div>
            <div className="space-y-2.5">
              <p className="text-[13px] font-semibold text-zinc-400">Avatar Color</p>
              <div className="flex gap-2.5">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setAvatarColor(c)}
                    className={`w-10 h-10 rounded-full forge-tap ${c} ${
                      avatarColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-[#09090B] scale-110' : 'opacity-80'
                    }`}
                    aria-label="Avatar color"
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {stepId === 'avatar' && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h2 className="text-[28px] font-extrabold tracking-tight text-zinc-50">Make your Club avatar</h2>
              <p className="text-[15px] text-zinc-400 leading-relaxed">Your squad&apos;s pixel clubhouse. Train to bulk it up, earn Plates to dress it up.</p>
            </div>
            <div className="forge-onb-stage">
              <span className="forge-onb-badge">
                <House /> The Club
              </span>
              <ClubAvatarPreview look={clubLook?.look || draftLook} ghost={!clubLook} />
            </div>
            <button
              onClick={openAvatarEditor}
              className={`w-full min-h-[54px] rounded-2xl font-bold text-base flex items-center justify-center gap-2 forge-tap ${clubLook ? 'bg-[#1C1C21] text-zinc-100' : 'accent-bg shadow-lg forge-shine'}`}
            >
              <Shirt className={`w-5 h-5 ${clubLook ? 'accent-text' : ''}`} /> {clubLook ? 'Edit my avatar' : 'Create my avatar'}
            </button>
            {clubLook && (
              <p className="text-sm text-zinc-400 text-center flex items-center justify-center gap-1.5 forge-pop-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Looking good. You can change it any time in the Club.
              </p>
            )}
          </div>
        )}

        {stepId === 'look' && (
          <div className="space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-[28px] font-extrabold tracking-tight text-zinc-50">Pick your look</h2>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'light', label: 'Light', icon: Sun },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    onClick={() => previewTheme({ colorMode: m.id })}
                    className={optionBtn((isLight ? 'light' : 'dark') === m.id)}
                  >
                    <Icon className="w-5 h-5" /> {m.label}
                  </button>
                );
              })}
            </div>
            <div className="space-y-2.5">
              <p className="text-[13px] font-semibold text-zinc-400">Accent Color</p>
              <div className="grid grid-cols-4 gap-2.5">
                {ACCENT_THEMES.map((theme) => {
                  const active = (profile.accentColor || 'cobalt') === theme.id;
                  return (
                    <button
                      key={theme.id}
                      onClick={() => previewTheme({ accentColor: theme.id })}
                      className={`min-h-[72px] rounded-2xl bg-[#131316] border flex flex-col items-center justify-center gap-1.5 forge-tap ${
                        active ? 'accent-border' : 'border-white/[0.07]'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full ${active ? 'forge-pop' : ''}`}
                        style={{ backgroundColor: isLight ? theme.lightAccent : theme.accent }}
                      />
                      <span className={`text-[11px] font-semibold ${active ? 'accent-text' : 'text-zinc-400'}`}>
                        {theme.name.replace('Stealth ', '')}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {stepId === 'training' && (
          <div className="space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-[28px] font-extrabold tracking-tight text-zinc-50">Training basics</h2>
            </div>
            <div className="space-y-2.5">
              <p className="text-[13px] font-semibold text-zinc-400">Weight Unit</p>
              <div className="grid grid-cols-2 gap-2.5">
                {['lbs', 'kg'].map((u) => (
                  <button key={u} onClick={() => setUnit(u)} className={optionBtn(unit === u)}>
                    {u.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2.5">
              <p className="text-[13px] font-semibold text-zinc-400">Weekly Goal</p>
              <div className="grid grid-cols-5 gap-2">
                {[3, 4, 5, 6, 7].map((n) => (
                  <button key={n} onClick={() => setWeeklyTarget(n)} className={`${optionBtn(weeklyTarget === n)} text-lg`}>
                    {n}
                  </button>
                ))}
              </div>
              <p className="text-sm text-zinc-400 pt-1">
                {weeklyTarget} days/week · <span className="accent-text font-semibold">{7 - weeklyTarget} free rest {7 - weeklyTarget === 1 ? 'day' : 'days'}</span> before your streak resets.
              </p>
            </div>
          </div>
        )}

        {stepId === 'split' && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h2 className="text-[28px] font-extrabold tracking-tight text-zinc-50">Bring your split</h2>
            </div>

            {imported ? (
              <div className="rounded-[24px] bg-[#131316] border accent-border p-5 space-y-3 forge-fade">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-base flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" /> {imported.routines.length}{' '}
                    {imported.routines.length === 1 ? 'day' : 'days'} ready
                  </p>
                  <button
                    onClick={() => {
                      setImported(null);
                      setImportText('');
                    }}
                    className="min-h-[36px] px-3 rounded-xl bg-[#1C1C21] text-xs font-semibold text-zinc-300"
                  >
                    Clear
                  </button>
                </div>
                <div className="space-y-2">
                  {imported.routines.map((r) => (
                    <div key={r.id} className="flex items-center justify-between text-[15px]">
                      <span className="text-zinc-100 font-semibold truncate pr-2">
                        {r.name}
                        {r.subtitle ? <span className="text-zinc-400 font-medium"> · {r.subtitle}</span> : null}
                      </span>
                      <span className="text-[13px] font-mono text-zinc-400 flex-shrink-0">{r.exercises.length} lifts</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <textarea
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder="Paste JSON here..."
                  rows={6}
                  className="w-full bg-[#131316] border border-white/[0.08] rounded-2xl p-3.5 text-sm font-mono outline-none"
                />
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="min-h-[46px] rounded-2xl bg-[#1C1C21] text-zinc-100 text-sm font-semibold flex items-center justify-center gap-1.5 forge-tap"
                  >
                    <Upload className="w-4 h-4 accent-text" /> File
                  </button>
                  <button
                    onClick={() => setImportText(SAMPLE_WORKOUT_JSON)}
                    className="min-h-[46px] rounded-2xl bg-[#1C1C21] text-zinc-100 text-sm font-semibold flex items-center justify-center gap-1.5 forge-tap"
                  >
                    <Sparkles className="w-4 h-4 accent-text" /> Sample
                  </button>
                  <button
                    disabled={!importText.trim()}
                    onClick={() => tryParse(importText)}
                    className="min-h-[46px] rounded-2xl accent-bg text-sm font-bold disabled:opacity-40 forge-tap"
                  >
                    Load
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".json,.txt,.md,application/json,text/plain"
                    onChange={handleFile}
                    className="hidden"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {stepId === 'squad' && (
          <div className="space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-[28px] font-extrabold tracking-tight text-zinc-50">Train with friends?</h2>
            </div>
            <div className="space-y-3">
              <input
                value={squadCode}
                onChange={(e) => setSquadCode(e.target.value.toUpperCase().slice(0, 8))}
                placeholder="Enter 6-letter code"
                className="w-full bg-[#131316] border border-white/[0.08] rounded-2xl px-4 py-3.5 text-lg font-mono uppercase tracking-widest outline-none accent-focus"
              />
              <button
                onClick={() => setSquadCode(generateSquadCode())}
                className="w-full min-h-[48px] rounded-2xl bg-[#1C1C21] text-zinc-100 text-sm font-semibold flex items-center justify-center gap-2 forge-tap"
              >
                <Users className="w-4 h-4 accent-text" /> Create a new Squad code
              </button>
              {squadCode && (
                <p className="text-sm text-zinc-400 text-center">
                  You&apos;ll join Squad <span className="accent-text font-mono font-bold">{squadCode}</span>
                </p>
              )}
            </div>
            <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1.5">
              <p className="text-[13px] font-semibold text-zinc-400">Ready to go</p>
              <p className="text-base font-bold text-zinc-100">
                {(displayName.trim() || 'Athlete')} · {weeklyTarget} days/wk · {unit.toUpperCase()}
              </p>
              <p className="text-[13px] text-zinc-400">
                {imported ? `${imported.routines.length}-day split loaded` : 'Starting with a blank split'}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Footer Nav */}
      <div
        style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 16px), 24px)' }}
        className="flex gap-2.5"
      >
        {step > 0 && (
          <button
            onClick={() => {
              triggerHaptic(6);
              setDir('left');
              setStep((s) => s - 1);
            }}
            className="min-w-[56px] min-h-[54px] rounded-2xl bg-[#131316] border border-white/[0.08] text-zinc-300 flex items-center justify-center forge-tap"
            aria-label="Back"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        <button
          onClick={goNext}
          disabled={launching}
          className="flex-1 min-h-[54px] rounded-2xl accent-bg font-bold text-base flex items-center justify-center gap-2 forge-tap shadow-lg disabled:opacity-60"
        >
          {stepId === 'welcome'
            ? 'Get Started'
            : isLast
            ? 'Launch FORGE'
            : (stepId === 'split' && !imported) || (stepId === 'avatar' && !clubLook)
            ? 'Skip for now'
            : 'Continue'}
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
