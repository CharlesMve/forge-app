// ============================================================================
// WORKOUTS: your plan on the pull-down, its days on the wheel. Spin it (or tap a
// slice) and that day opens underneath. Then a quick session for days that don't go to plan.
// ============================================================================
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Plus, ArrowUpDown, X, Dumbbell, Sparkles } from 'lucide-react';
import { Bend } from '../lib/glass/bend.jsx';
import { TabHeader } from './TabHeader.jsx';
import { triggerHaptic } from '../lib/feedback.js';
import { splitColors, dayIdentity, timesDone } from '../lib/dayIdentity.js';
import { dayHasWork } from '../lib/routines.js';
import { usePane } from '../app/pane.jsx';
import { DayIcon } from './DayIcon.jsx';
import { SplitWheel } from './workouts/SplitWheel.jsx';
import { DayPeek } from './workouts/DayPeek.jsx';
import { PlanRoll } from './workouts/PlanRoll.jsx';
import { DayEditor } from './workouts/DayEditor.jsx';
import { RunPlate } from './run/RunPlate.jsx';
import { QuickBuilder } from './workouts/QuickBuilder.jsx';
import { ReorderList, moved } from './workout/ReorderList.jsx';
import { Haptic } from './Haptic.jsx';
import { Sheet } from './Sheet.jsx';

function OrderSheet({ routines, identities, onReorder, onClose }) {
  return (
    <Sheet onClose={onClose} label="Order of your days" className="p-5 pt-6 space-y-4 max-h-[88dvh] overflow-y-auto">
      {(close) => (
        <>
          <div className="flex items-start justify-between">
            <div>
              <h3 className="font-extrabold text-[20px]">Order of your days</h3>
              <p className="text-[14px] text-zinc-400 mt-0.5">Hold the grip and drag. After the last one it starts over.</p>
            </div>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
          <ReorderList
            rowHeight={62}
            items={routines.map((r, i) => ({
              key: r.id,
              node: (
                <>
                  <span className="w-5 text-center text-[15px] font-extrabold text-zinc-500 tabular-nums">{i + 1}</span>
                  <span className="day-badge" style={{ '--day': identities[r.id].color }}>
                    <DayIcon emoji={identities[r.id].emoji} size={28} />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-bold text-[16px] truncate">{r.name}</span>
                    <span className="block text-[13px] text-zinc-400">{identities[r.id].estMin} min</span>
                  </span>
                </>
              ),
            }))}
            onMove={(from, to) => onReorder(moved(routines, from, to))}
          />
          <button onClick={close} className="w-full min-h-[52px] rounded-2xl accent-bg font-bold text-[16px] vexel-tap">
            Done
          </button>
        </>
      )}
    </Sheet>
  );
}

export function WorkoutsTab({
  profile, routines, plans, waiting = 0, stats, workouts, allExercises, getExerciseMeta, targetsFor, editing, setEditing, editor, leave,
  onStart, onCreate, onSaveDay, onDuplicate, onDelete, onReorder, onSaveAsDay, onAddCustomExercise,
  onPlan, onPickPlan, onHelp, onSettings, showToast, run,
}) {
  const pane = usePane();
  const [ordering, setOrdering] = useState(false);
  const nextId = stats.nextRoutine?.id;
  const [picked, setPicked] = useState(nextId);
  const colors = useMemo(() => splitColors(routines), [routines]);
  const identities = useMemo(() => Object.fromEntries(routines.map((r) => [r.id, dayIdentity(r, getExerciseMeta, colors[r.id])])), [routines, getExerciseMeta, colors]);
  const sessions = useMemo(() => timesDone(workouts), [workouts]);
  const day = routines.find((r) => r.id === picked) || stats.nextRoutine || routines[0];
  // while the wheel's being repainted for another plan, the plate under it is still the old one
  const kept = useRef(null);
  const [upNow, setUpNow] = useState(profile.planId);
  const face = day && { day, identity: identities[day.id], isNext: day.id === nextId, lastDate: stats.lastByRoutine[day.id], sessions: sessions[day.id] || 0 };
  if (day && upNow === profile.planId) kept.current = face;
  useEffect(() => {
    if (!routines.length) setUpNow(profile.planId); // (nothing to repaint)
  }, [routines.length, profile.planId]);
  const targets = useMemo(() => (day ? targetsFor(day) : []), [day, targetsFor]);
  const recentIds = useMemo(() => Object.entries(stats.lastExerciseMap || {}).sort((a, b) => new Date(b[1].date) - new Date(a[1].date)).map(([id]) => id), [stats.lastExerciseMap]);
  // a day that's still being made isn't one of your days yet: it only lives in the editor
  const making = editing?.day || null;
  const editDay = making || routines.find((r) => r.id === editing);
  const makingColor = useMemo(() => (making ? splitColors([...routines, making])[making.id] : null), [routines, making]);

  // the editor opens at its top, and closing it puts you back where you were
  const place = useRef(0);
  const wasEditing = useRef(false);
  useLayoutEffect(() => {
    const el = pane.scroller();
    if (!el) return;
    if (editDay && !wasEditing.current) {
      place.current = el.scrollTop;
      el.scrollTop = 0;
    } else if (!editDay && wasEditing.current) el.scrollTop = place.current;
    wasEditing.current = Boolean(editDay);
  }, [editDay, pane]);

  const shown = upNow !== profile.planId && kept.current ? kept.current : face;

  if (editDay) {
    return (
      <DayEditor
        key={editDay.id}
        routine={editDay}
        isNew={Boolean(making)}
        editor={editor}
        dayColor={makingColor || colors[editDay.id]}
        autoEmoji={identities[editDay.id]?.emoji}
        recentIds={recentIds}
        allExercises={allExercises}
        getExerciseMeta={getExerciseMeta}
        onBack={() =>
          leave((day) => {
            if (day) setPicked(day.id);
            setEditing(null);
          })
        }
        onStart={() =>
          leave((day) => {
            setEditing(null);
            if (dayHasWork(day || editDay)) onStart(day || editDay);
          }, 'Save your changes first?')
        }
        onSave={onSaveDay}
        onSaved={(day) => {
          setPicked(day.id);
          setEditing(null);
        }}
        onDuplicate={() =>
          leave((day) => {
            if (dayHasWork(day || editDay)) onDuplicate(day || editDay);
            else setEditing(null);
          }, 'Save your changes first?')
        }
        onDelete={onDelete}
        onAddCustomExercise={onAddCustomExercise}
        showToast={showToast}
      />
    );
  }

  return (
    <div className="flex flex-col">
      <TabHeader
        onSettings={onSettings}
        onHelp={onHelp}
        title="Workouts"
        icon={Dumbbell}
        fx="lift"
        eyebrow={
          <span>
            {routines.length > 0 ? (
              <>
                <b>{routines.length}</b> {routines.length === 1 ? 'day' : 'days'}, {stats.goal} a week
              </>
            ) : (
              'No days yet'
            )}
          </span>
        }
        compactExtra={day ? day.name.split(/\s[—–-]\s/)[0].slice(0, 14) : null}
        actions={[
          { icon: Plus, label: 'New day', text: 'Day', onClick: onCreate, primary: true },
        ]}
      />

      <div className="px-4 pt-2 space-y-5">
        {plans.length > 0 && (
          <PlanRoll
            plans={plans}
            metaOf={getExerciseMeta}
            waiting={waiting}
            onPick={onPickPlan}
            onNew={() => onPlan('new')}
            onAll={() => onPlan('home')}
            onShared={() => onPlan('shared')}
          />
        )}
        {routines.length === 0 ? (
          <div>
            <section className="niche p-5 space-y-3">
              <h2 className="text-[23px] font-extrabold tracking-tight">{plans.length ? 'Nothing in this one yet' : 'Set up your week'}</h2>
              {!plans.length && (
                <button onClick={() => onPlan('new')} className="press w-full min-h-[54px] font-extrabold text-[17px] flex items-center justify-center gap-2">
                  <Sparkles className="w-5 h-5" /> Get a plan
                  <Haptic />
                </button>
              )}
              <button onClick={onCreate} className={`press ${plans.length ? '' : 'steel'} w-full min-h-[52px] font-bold text-[16px] flex items-center justify-center gap-2`}>
                <Plus className="w-5 h-5" /> {plans.length ? 'Add the first day' : 'Build a day myself'}
              </button>
            </section>
          </div>
        ) : (
          <>
            <SplitWheel
              routines={routines}
              colors={colors}
              identities={identities}
              planId={profile.planId}
              nextId={nextId}
              picked={day?.id}
              onPick={setPicked}
              onTurn={(on) => !on && setUpNow(profile.planId)}
              soundEnabled={profile.soundEnabled}
              corner={
                routines.length > 1 && (
                  <button
                    onClick={() => {
                      triggerHaptic(8);
                      setOrdering(true);
                    }}
                    className="wheel-corner glass cap left vexel-tap"
                    aria-label="Change the order of your days"
                  >
                    <Bend />
                    <span className="g-mark" data-ink="">
                      <ArrowUpDown className="w-5 h-5" />
                    </span>
                  </button>
                )
              }
            />
            <DayPeek
              key={shown.day.id}
              r={shown.day}
              identity={shown.identity}
              isNext={shown.isNext}
              lastDate={shown.lastDate}
              sessions={shown.sessions}
              targets={targets}
              getExerciseMeta={getExerciseMeta}
              onEdit={setEditing}
              onStart={onStart}
            />
          </>
        )}

        <RunPlate {...run} workouts={workouts} profile={profile} onStart={onStart} />

        <QuickBuilder
          workouts={workouts}
          profile={profile}
          allExercises={allExercises}
          getExerciseMeta={getExerciseMeta}
          lastExerciseMap={stats.lastExerciseMap}
          nextRoutine={stats.nextRoutine}
          onStart={onStart}
          onSaveAsDay={onSaveAsDay}
        />

      </div>
      {ordering && <OrderSheet routines={routines} identities={identities} onReorder={onReorder} onClose={() => setOrdering(false)} />}
    </div>
  );
}
