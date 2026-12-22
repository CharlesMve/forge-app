import { useState, useRef, useEffect } from 'react';
import { Users, ChevronLeft, Sun, Moon, ArrowRight, CheckCircle2, Shirt, House, ClipboardPaste, FileUp } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { clampNumber, generateSquadCode, readFileAsText } from '../lib/utils.js';
import { ACCENT_THEMES, AVATAR_COLORS } from '../constants.js';
import { readPlan } from '../lib/planText.js';
import { plantPlan } from '../lib/starterPlans.js';
import { MIN_MINUTES, MIN_SETS } from '../lib/rules.js';
import { StarterPlans } from './StarterPlans.jsx';
import { Haptic } from './Haptic.jsx';
import { Tube } from './NeonSign.jsx';
import { OnWall } from '../app/Wall.jsx';
import { Segmented } from './ui.jsx';
import { useSticky, clearSticky, HOUR } from '../hooks/useSticky.js';
import { myDefaultAvatar } from '../club/clubData.js';

// Setup answers survive iOS reloading the app halfway through (for an hour)
const ONB = { ttl: HOUR };
export const ONBOARDING_STICKY_KEYS = ['onb-step', 'onb-name', 'onb-avatar', 'onb-unit', 'onb-target', 'onb-squad', 'onb-import-text', 'onb-imported', 'onb-plan-tab', 'onb-look', 'onb-club'];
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
export function OnboardingFlow({ profile, allExercises, activeTheme, isLight, onPreviewTheme, onComplete, onRestore, showToast }) {
  const [step, setStep] = useSticky('onb-step', 0, ONB);
  const [dir, setDir] = useState('right');
  const [displayName, setDisplayName] = useSticky('onb-name', profile.displayName || '', ONB);
  const [avatarColor, setAvatarColor] = useSticky('onb-avatar', profile.avatarColor || AVATAR_COLORS[0], ONB);
  const [unit, setUnit] = useSticky('onb-unit', profile.unit || 'lbs', ONB);
  const [weeklyTarget, setWeeklyTarget] = useSticky('onb-target', clampNumber(profile.weeklyTarget || 5, 3, 7), ONB);
  const [squadCode, setSquadCode] = useSticky('onb-squad', '', ONB);
  const [importText, setImportText] = useSticky('onb-import-text', '', ONB);
  const [imported, setImported] = useSticky('onb-imported', null, ONB);
  const [planTab, setPlanTab] = useSticky('onb-plan-tab', 'ready', ONB);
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
      const result = readPlan(raw, allExercises);
      setImported(result);
      triggerHaptic([10, 30, 14]);
    } catch (err) {
      setImported(null);
      showToast(err?.message || 'I couldn’t read that one');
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

  // typed a plan but didn't tap Read it: read it now instead of skipping past it
  const unread = stepId === 'split' && !imported && planTab === 'type' && Boolean(importText.trim());
  const goNext = async () => {
    triggerHaptic(8);
    if (unread) {
      tryParse(importText);
      return;
    }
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
    `press min-h-[52px] font-bold text-base flex items-center justify-center gap-2 ${active ? '' : 'steel'}`;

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
            className={`h-[7px] flex-1 rounded-[2px] transition-all duration-300 ${i <= step ? 'accent-bg' : 'step-off'}`}
          />
        ))}
      </div>

      <div key={stepId} className={`flex-1 flex flex-col pt-8 pb-6 ${dir === 'left' ? 'forge-step-in-left' : 'forge-step-in-right'}`}>
        {stepId === 'welcome' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center">
            <OnWall as="p" className="w-head !text-[27px] mb-4">
              Welcome to
            </OnWall>
            <h1 className="sign on onb-sign" aria-label="FORGE" style={{ '--accent': activeTheme.accent }}>
              <span className="sign-board" aria-hidden="true">
                <i className="bolt tl" />
                <i className="bolt tr" />
                <i className="bolt bl" />
                <i className="bolt br" />
              </span>
              <span className="sign-sheen" aria-hidden="true" />
              <Tube text="Forge" className="line" />
            </h1>
            <OnWall as="p" className="w-note !text-[24px] mt-8">
              Log your lifts. Race your squad.
            </OnWall>
            {onRestore && (
              <button
                onClick={() => {
                  triggerHaptic(8);
                  onRestore();
                }}
                className="min-h-[48px] mt-5 px-4 text-[15px] font-bold accent-text forge-pop-in forge-tap"
                style={{ animationDelay: '420ms' }}
              >
                Been here before? Restore a backup
              </button>
            )}
          </div>
        )}

        {stepId === 'profile' && (
          <div className="space-y-6">
            <div className="space-y-1.5">
              <OnWall as="h2" className="w-head !text-[29px]">What should we call you?</OnWall>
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
                className="flex-1 min-w-0 field px-4 py-3.5 text-lg font-semibold outline-none accent-focus"
              />
            </div>
            <div className="space-y-2.5">
              <OnWall as="p" className="w-note">Your color</OnWall>
              <div className="flex gap-2.5">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setAvatarColor(c)}
                    className={`w-10 h-10 rounded-full forge-tap ${c} ${
                      avatarColor === c ? 'on-dot scale-110' : 'opacity-80'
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
              <OnWall as="h2" className="w-head !text-[29px]">Make your Club avatar</OnWall>
              <OnWall as="p" className="w-note">Your squad&apos;s pixel clubhouse. Train and it gets bigger. Earn Plates and it gets dressed.</OnWall>
            </div>
            <div className="forge-onb-stage">
              <span className="forge-onb-badge">
                <House /> The Club
              </span>
              <ClubAvatarPreview look={clubLook?.look || draftLook} ghost={!clubLook} />
            </div>
            <button
              onClick={openAvatarEditor}
              className={`press w-full min-h-[54px] font-bold text-base flex items-center justify-center gap-2 ${clubLook ? 'steel' : ''}`}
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
              <OnWall as="h2" className="w-head !text-[29px]">Pick your look</OnWall>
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
              <OnWall as="p" className="w-note">Accent</OnWall>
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
              <OnWall as="h2" className="w-head !text-[29px]">How do you train?</OnWall>
            </div>
            <div className="space-y-2.5">
              <OnWall as="p" className="w-note">Weights in</OnWall>
              <div className="grid grid-cols-2 gap-2.5">
                {['lbs', 'kg'].map((u) => (
                  <button key={u} onClick={() => setUnit(u)} className={optionBtn(unit === u)}>
                    {u}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-2.5">
              <OnWall as="p" className="w-note">Days a week</OnWall>
              <div className="grid grid-cols-5 gap-2">
                {[3, 4, 5, 6, 7].map((n) => (
                  <button key={n} onClick={() => setWeeklyTarget(n)} className={`${optionBtn(weeklyTarget === n)} text-lg`}>
                    {n}
                  </button>
                ))}
              </div>
              <OnWall as="p" className="w-note">
                {7 - weeklyTarget === 0 ? 'No rest days' : <>That&apos;s <b className="accent-text">{7 - weeklyTarget} rest day{7 - weeklyTarget === 1 ? '' : 's'}</b></>} a week before your streak starts over. A workout counts from {MIN_SETS} sets and {MIN_MINUTES} minutes.
              </OnWall>
            </div>
          </div>
        )}

        {stepId === 'split' && (
          <div className="space-y-4">
            <OnWall as="h2" className="w-head !text-[29px]">{imported ? 'That’s your week' : 'What’s the plan?'}</OnWall>
            {imported ? (
              <>
                <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] px-5 py-3 pr-rows">
                  {imported.routines.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-3 py-3">
                      <span className="min-w-0">
                        <b className="block text-[16.5px] font-bold truncate">
                          {r.emoji ? `${r.emoji} ` : ''}
                          {r.name}
                        </b>
                        {r.subtitle ? <span className="block text-[14px] text-zinc-400 truncate">{r.subtitle}</span> : null}
                      </span>
                      <span className="text-[14px] font-semibold text-zinc-400 flex-shrink-0">{r.exercises.length} lift{r.exercises.length === 1 ? '' : 's'}</span>
                    </div>
                  ))}
                </div>
                <button onClick={() => setImported(null)} className="w-full min-h-[44px] text-[15px] font-bold text-zinc-400">
                  Pick something else
                </button>
              </>
            ) : (
              <>
                <Segmented value={planTab} onChange={setPlanTab} options={[{ value: 'ready', label: 'Give me one' }, { value: 'type', label: 'I have one' }]} />
                {planTab === 'ready' ? (
                  <StarterPlans goal={weeklyTarget} onPick={(p) => setImported({ routines: plantPlan(p), newCustomExercises: [] })} />
                ) : (
                  <div className="space-y-3">
                    <textarea
                      value={importText}
                      onChange={(e) => setImportText(e.target.value)}
                      placeholder={'Push\nBench 4x5-8\nLateral raises 3x12\n\nPull\nPull-ups 3x8\nCable row 3x10'}
                      rows={9}
                      spellCheck={false}
                      aria-label="Your plan"
                      className="w-full bg-[#131316] border border-white/[0.08] rounded-[20px] p-4 text-base leading-relaxed outline-none accent-focus resize-none"
                    />
                    <div className={`grid gap-2 ${importText.trim() ? 'grid-cols-1' : 'grid-cols-2'}`}>
                      {importText.trim() ? (
                        <button onClick={() => tryParse(importText)} className="relative min-h-[52px] rounded-2xl accent-muted-bg text-[16px] font-bold forge-tap">
                          Read it
                          <Haptic />
                        </button>
                      ) : (
                        <>
                          <button
                            onClick={async () => {
                              try {
                                const t = await navigator.clipboard.readText();
                                if (t.trim()) setImportText(t);
                                else showToast('Nothing copied yet');
                              } catch {
                                showToast('Hold your finger in the box to paste');
                              }
                            }}
                            className="press steel min-h-[50px] text-[15px] font-bold flex items-center justify-center gap-2"
                          >
                            <ClipboardPaste className="w-[18px] h-[18px] accent-text" /> Paste
                          </button>
                          <button onClick={() => fileRef.current?.click()} className="press steel min-h-[50px] text-[15px] font-bold flex items-center justify-center gap-2">
                            <FileUp className="w-[18px] h-[18px] accent-text" /> From a file
                          </button>
                        </>
                      )}
                      <input ref={fileRef} type="file" accept=".txt,.md,.json,text/plain,application/json" onChange={handleFile} className="hidden" />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {stepId === 'squad' && (
          <div className="space-y-6">
            <div className="space-y-1.5">
              <OnWall as="h2" className="w-head !text-[29px]">Train with friends?</OnWall>
            </div>
            <div className="space-y-3">
              <input
                value={squadCode}
                onChange={(e) => setSquadCode(e.target.value.toUpperCase().slice(0, 8))}
                placeholder="Squad code"
                className="w-full field px-4 py-3.5 text-lg font-bold tracking-widest placeholder:font-semibold placeholder:tracking-normal outline-none accent-focus"
              />
              <button
                onClick={() => setSquadCode(generateSquadCode())}
                className="press steel w-full min-h-[50px] text-[15px] font-bold flex items-center justify-center gap-2"
              >
                <Users className="w-4 h-4 accent-text" /> Start a new squad
              </button>
              {squadCode && (
                <p className="text-sm text-zinc-400 text-center">
                  Your squad code: <span className="accent-text font-bold tracking-wider">{squadCode}</span>
                </p>
              )}
            </div>
            <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-1.5">
              <p className="text-[14px] font-medium text-zinc-400">Ready to go</p>
              <p className="text-base font-bold text-zinc-100">
                {displayName.trim() || 'Athlete'}, {weeklyTarget} days a week, in {unit}
              </p>
              <p className="text-[13px] text-zinc-400">
                {imported ? `${imported.routines.length} day${imported.routines.length === 1 ? '' : 's'} ready to go` : 'No plan yet. You can grab one any time.'}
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
            ? 'Let’s go'
            : isLast
            ? 'Start training'
            : (stepId === 'split' && !imported && !unread) || (stepId === 'avatar' && !clubLook)
            ? 'Skip for now'
            : 'Continue'}
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
