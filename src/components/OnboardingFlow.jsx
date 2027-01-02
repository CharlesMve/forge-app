import { useState, useRef, useEffect, useMemo } from 'react';
import { Users, ChevronLeft, ChevronRight, Sun, Moon, ArrowRight, CheckCircle2, Shirt, House, Dices } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { clampNumber, generateSquadCode } from '../lib/utils.js';
import { ACCENT_THEMES, AVATAR_COLORS, avatarColorFor } from '../constants.js';
import { LIBRARY_BY_ID } from '../lib/exerciseLibrary.js';
import { GOAL_BY_ID, goalsText, planTitle, tidyGoals, weightGoalOf } from '../lib/goals.js';
import { makePlan, plantDays } from '../lib/planMaker.js';
import { plantPlan } from '../lib/starterPlans.js';
import { MIN_MINUTES, MIN_SETS } from '../lib/rules.js';
import { runRule } from '../lib/runs.js';
import { StarterPlans } from './StarterPlans.jsx';
import { GoalPicker, PlanSetup } from './plans/Goals.jsx';
import { PlanDays } from './plans/PlanDays.jsx';
import { Tube } from './NeonSign.jsx';
import { OnWall } from '../app/Wall.jsx';
import { useSticky, clearSticky, HOUR } from '../hooks/useSticky.js';
import { myDefaultAvatar } from '../club/clubData.js';
import { DayIcon } from './DayIcon.jsx';

// Setup answers survive iOS reloading the app halfway through (for an hour)
const ONB = { ttl: HOUR };
export const ONBOARDING_STICKY_KEYS = ['onb-step', 'onb-name', 'onb-avatar', 'onb-unit', 'onb-target', 'onb-squad', 'onb-squad-new', 'onb-goals', 'onb-goal-weight', 'onb-plan', 'onb-plan-page', 'onb-look', 'onb-club'];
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
export const ONBOARDING_STEPS = ['welcome', 'profile', 'avatar', 'training', 'goals', 'plan', 'squad'];
export function OnboardingFlow({ profile, activeTheme, isLight, onPreviewTheme, onComplete, onRestore, google, showToast }) {
  const [kept, setStep] = useSticky('onb-step', 0, ONB);
  const step = Math.min(kept, ONBOARDING_STEPS.length - 1);
  const [dir, setDir] = useState('right');
  const [displayName, setDisplayName] = useSticky('onb-name', profile.displayName || '', ONB);
  const [avatarColor, setAvatarColor] = useSticky('onb-avatar', profile.avatarColor || AVATAR_COLORS[0], ONB);
  const [unit, setUnit] = useSticky('onb-unit', profile.unit || 'lbs', ONB);
  const [weeklyTarget, setWeeklyTarget] = useSticky('onb-target', clampNumber(profile.weeklyTarget || 5, 3, 7), ONB);
  const [squadCode, setSquadCode] = useSticky('onb-squad', '', ONB);
  const [started, setStarted] = useSticky('onb-squad-new', '', ONB); // the code of a squad you're starting (any other one is a squad to join)
  const [goals, setGoals] = useSticky('onb-goals', { list: [], gear: ['gym'], level: 1 }, ONB);
  const [goalWeight, setGoalWeight] = useSticky('onb-goal-weight', 0, ONB);
  const [plan, setPlan] = useSticky('onb-plan', null, ONB); // { name, kind, made?, days }
  const [planPage, setPlanPage] = useSticky('onb-plan-page', 'pick', ONB); // pick | setup | look | ready | done
  const [planBack, setPlanBack] = useState(false);
  const [turn, setTurn] = useState(0);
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

  const stepId = ONBOARDING_STEPS[step];
  const isLast = step === ONBOARDING_STEPS.length - 1;
  const initials = (displayName.trim() || 'A').slice(0, 2).toUpperCase();

  // ---- the plan step has a few pages of its own
  const days = Math.min(6, weeklyTarget);
  const made = useMemo(() => (stepId === 'plan' && planPage === 'look' && goals.list.length ? plantDays(makePlan({ goals, days, turn }), 1) : null), [stepId, planPage, goals, days, turn]);
  const toPlan = (p, back = false) => {
    triggerHaptic(6);
    setPlanBack(back);
    setPlanPage(p);
    window.scrollTo?.(0, 0);
  };

  const goNext = async () => {
    triggerHaptic(8);
    if (stepId === 'plan' && planPage === 'setup') {
      setTurn(0);
      toPlan('look');
      return;
    }
    if (stepId === 'plan' && planPage === 'look') setPlan({ name: planTitle(goals), kind: 'goals', made: { goals: goals.list, gear: goals.gear, level: goals.level, days, turn }, days: made });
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
        newSquad: Boolean(started) && started === squadCode.trim(),
        goals: tidyGoals(goals),
        goalWeight: weightGoalOf(goals) && goalWeight ? goalWeight : null,
        plan,
        customExercises: profile.customExercises || [],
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

      <div key={stepId} className={`flex-1 flex flex-col pt-8 pb-6 ${dir === 'left' ? 'vexel-step-in-left' : 'vexel-step-in-right'}`}>
        {stepId === 'welcome' && (
          <div className="flex-1 flex flex-col items-center justify-center text-center">
            <OnWall as="p" className="w-head !text-[27px] mb-4">
              Welcome to
            </OnWall>
            <h1 className="sign on onb-sign" aria-label="Vexel" style={{ '--accent': activeTheme.accent }}>
              <span className="sign-board" aria-hidden="true">
                <i className="bolt tl" />
                <i className="bolt tr" />
                <i className="bolt bl" />
                <i className="bolt br" />
              </span>
              <span className="sign-sheen" aria-hidden="true" />
              <Tube text="Vexel" className="line" />
            </h1>
            <OnWall as="p" className="w-note !text-[24px] mt-8">
              Log your lifts. Race your squad.
            </OnWall>
            {onRestore && (
              <div className="w-full mt-9 vexel-pop-in" style={{ animationDelay: '420ms' }}>
                <p className="text-[15px] font-semibold text-zinc-400">Been here before?</p>
                <div className="grid grid-cols-2 gap-2.5 mt-3">
                  <button
                    disabled={google.busy || google.email !== null}
                    onClick={() => {
                      triggerHaptic(8);
                      google.connect();
                    }}
                    className="press steel min-h-[50px] px-2 text-[15px] font-bold"
                  >
                    {google.busy ? '…' : google.email !== null ? 'Google connected' : 'Use Google'}
                  </button>
                  <button
                    onClick={() => {
                      triggerHaptic(8);
                      onRestore();
                    }}
                    className="press steel min-h-[50px] px-2 text-[15px] font-bold"
                  >
                    Use a backup
                  </button>
                </div>
              </div>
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
              <div className="flex justify-between">
                {ACCENT_THEMES.map((theme) => {
                  const active = (profile.accentColor || 'cobalt') === theme.id;
                  return (
                    <button
                      key={theme.id}
                      onClick={() => {
                        triggerHaptic(6);
                        previewTheme({ accentColor: theme.id });
                        setAvatarColor(avatarColorFor(theme.id));
                      }}
                      className={`w-10 h-10 rounded-full vexel-tap ${active ? 'on-dot scale-110' : 'opacity-80'}`}
                      style={{ backgroundColor: isLight ? theme.lightAccent : theme.accent }}
                      aria-label={theme.name}
                      aria-pressed={active}
                    />
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'light', label: 'Light', icon: Sun },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button key={m.id} onClick={() => previewTheme({ colorMode: m.id })} className={optionBtn((isLight ? 'light' : 'dark') === m.id)}>
                    <Icon className="w-5 h-5" /> {m.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {stepId === 'avatar' && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <OnWall as="h2" className="w-head !text-[29px]">Make your Club avatar</OnWall>
              <OnWall as="p" className="w-note">Your squad&apos;s pixel clubhouse. Train and it gets bigger. Earn Plates and it gets dressed.</OnWall>
            </div>
            <div className="vexel-onb-stage">
              <span className="vexel-onb-badge">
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
              <p className="text-sm text-zinc-400 text-center flex items-center justify-center gap-1.5 vexel-pop-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Looking good. You can change it any time in the Club.
              </p>
            )}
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
                {7 - weeklyTarget === 0 ? 'No rest days' : <>That&apos;s <b className="accent-text">{7 - weeklyTarget} rest day{7 - weeklyTarget === 1 ? '' : 's'}</b></>} a week before your streak starts over. A workout counts from {MIN_SETS} sets and {MIN_MINUTES} minutes, a run from {runRule(unit === 'kg' ? 'km' : 'mi')}.
              </OnWall>
            </div>
          </div>
        )}

        {stepId === 'goals' && (
          <div className="space-y-4">
            <OnWall as="h2" className="w-head !text-[29px]">What are you going for?</OnWall>
            <GoalPicker list={goals.list} onChange={(list) => setGoals((g) => ({ ...g, list }))} />
          </div>
        )}

        {stepId === 'plan' && (
          <div key={planPage} className={`space-y-4 ${planBack ? 'step-in-l' : 'step-in-r'}`}>
            <OnWall as="h2" className="w-head !text-[29px]">
              {{ pick: 'Pick your plan', setup: 'A few quick ones', look: 'Here’s your week', ready: 'Ready-made', done: 'That’s your week' }[planPage]}
            </OnWall>
            {planPage === 'pick' && (
              <div className="space-y-2.5">
                <button className="pl-main vexel-tap" onClick={() => toPlan('setup')}>
                  <span className="pl-pics" aria-hidden="true">
                    {goals.list.map((g) => (
                      <DayIcon key={g.id} emoji={GOAL_BY_ID[g.id].emoji} size={36} />
                    ))}
                  </span>
                  <b>Made for your goals</b>
                  <span>{goalsText(goals)}</span>
                  <em>Recommended</em>
                </button>
                {[
                  ['ready', '🗓️', 'Ready-made', 'Three to choose from'],
                  ['own', '✏️', 'Build your own', 'Day by day, your way'],
                ].map(([to, pic, title, line]) => (
                  <button
                    key={to}
                    className={`way vexel-tap ${to === 'own' && plan?.kind === 'own' ? 'on' : ''}`}
                    onClick={() => {
                      if (to === 'ready') return toPlan('ready');
                      triggerHaptic([10, 20, 6]);
                      return setPlan({ name: '', kind: 'own', days: [] });
                    }}
                  >
                    <span className="way-ic">
                      <DayIcon emoji={pic} size={30} />
                    </span>
                    <span className="flex-1 min-w-0">
                      <b>{title}</b>
                      <span>{to === 'own' && plan?.kind === 'own' ? 'You’ll add your days in the Workouts tab' : line}</span>
                    </span>
                    {to === 'own' && plan?.kind === 'own' ? <CheckCircle2 className="w-6 h-6 accent-text flex-shrink-0" /> : <ChevronRight className="w-5 h-5 text-zinc-500 flex-shrink-0" />}
                  </button>
                ))}
              </div>
            )}
            {planPage === 'setup' && (
              <div className="niche p-5">
                <PlanSetup goals={goals} onChange={setGoals} weight={{ value: goalWeight, now: null, unit, onChange: setGoalWeight }} />
              </div>
            )}
            {planPage === 'look' && made && (
              <>
                <PlanDays days={made} metaOf={(id) => LIBRARY_BY_ID[id]} turn={turn} />
                <button
                  onClick={() => {
                    triggerHaptic([8, 30, 8]);
                    setTurn((t) => t + 1);
                  }}
                  className="press steel w-full min-h-[50px] font-bold text-[15.5px] flex items-center justify-center gap-2"
                >
                  <Dices className="w-5 h-5" /> Other lifts
                </button>
              </>
            )}
            {planPage === 'ready' && (
              <StarterPlans
                goal={weeklyTarget}
                onPick={(p) => {
                  setPlan({ name: p.name, kind: 'ready', days: plantPlan(p) });
                  toPlan('done');
                }}
              />
            )}
            {planPage === 'done' && plan && <PlanDays days={plan.days} metaOf={(id) => LIBRARY_BY_ID[id]} />}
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
                onClick={() => {
                  const c = generateSquadCode();
                  setSquadCode(c);
                  setStarted(c);
                }}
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
              if (stepId === 'plan' && planPage !== 'pick') {
                if (planPage === 'done') setPlan(null);
                toPlan(planPage === 'look' ? 'setup' : planPage === 'done' ? 'ready' : 'pick', true);
                return;
              }
              triggerHaptic(6);
              setDir('left');
              setStep((s) => s - 1);
            }}
            className="min-w-[56px] min-h-[54px] rounded-2xl bg-[#131316] border border-white/[0.08] text-zinc-300 flex items-center justify-center vexel-tap"
            aria-label="Back"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}
        <button
          onClick={goNext}
          disabled={launching || (stepId === 'goals' && !goals.list.length) || (stepId === 'plan' && (planPage === 'ready' || (planPage === 'pick' && !plan)))}
          className="flex-1 min-h-[54px] rounded-2xl accent-bg font-bold text-base flex items-center justify-center gap-2 vexel-tap shadow-lg disabled:opacity-60"
        >
          {stepId === 'welcome'
            ? 'Let’s go'
            : isLast
            ? 'Start training'
            : stepId === 'avatar' && !clubLook
            ? 'Skip for now'
            : stepId === 'plan' && planPage === 'setup'
            ? 'Make my plan'
            : stepId === 'plan' && planPage === 'look'
            ? 'Use this plan'
            : 'Continue'}
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
