// ============================================================================
// PROGRESS: your history, your strength, what you're training, your weight.
// ============================================================================
import { useMemo, useState } from 'react';
import { Scale, TrendingUp } from 'lucide-react';
import { TabHeader } from './TabHeader.jsx';
import { convertBody } from '../lib/units.js';
import { useCountUp } from '../hooks/useCountUp.js';
import { TrainingCalendar } from './TrainingCalendar.jsx';
import { MuscleMap } from './MuscleMap.jsx';
import { Strength } from './Strength.jsx';
import { WeightCard, WeighInSheet } from './Weight.jsx';

const big = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1000)}k` : Math.round(n).toLocaleString());

export function ProgressTab({
  profile, plan, stats, lifts, workouts, weighIns, allExercises, getExerciseMeta, updateProfile,
  onSettings, onHelp, onDelete, onEdit, onAdd, onResume, recapList, onRecap, onStartNext, onLogWeight, onDeleteWeight, onAddLift, onPlates, showToast, calFocus,
}) {
  const [weigh, setWeigh] = useState(null); // null | 'log' | 'goal' | 'all'
  const goalWeight = Number(profile.goalWeight) > 0 ? convertBody(profile.goalWeight, profile.goalWeightUnit || profile.unit, profile.unit) : null;
  const life = useMemo(() => workouts.reduce((a, w) => ({ hours: a.hours + (Number(w.durationSec) || 0) / 3600, volume: a.volume + (Number(w.totalVolume) || 0) }), { hours: 0, volume: 0 }), [workouts]);
  const n = useCountUp(workouts.length, { duration: 900, delay: 80 });
  const h = useCountUp(life.hours, { duration: 1000, delay: 160 });
  const v = useCountUp(life.volume, { duration: 1100, delay: 240 });
  return (
    <div className="flex flex-col">
      <TabHeader
        onSettings={onSettings}
        onHelp={onHelp}
        title="Progress"
        icon={TrendingUp}
        fx="chart"
        eyebrow={<span>{workouts.length ? `${stats.uniqueMonthDays} day${stats.uniqueMonthDays === 1 ? '' : 's'} trained this month` : 'Everything you log ends up here'}</span>}
        compactExtra={`${stats.uniqueMonthDays} this month`}
        actions={[{ icon: Scale, label: 'Weigh in', text: 'Weigh in', onClick: () => setWeigh('log') }]}
      />
      <div className="px-4 pt-2 space-y-4">
        {workouts.length > 0 && (
          <div className="grid grid-cols-3 px-1 pb-1">
            {[
              [Math.round(n).toLocaleString(), workouts.length === 1 ? 'workout' : 'workouts'],
              [Math.round(h).toLocaleString(), 'hours'],
              [big(v), `${profile.unit} lifted`],
            ].map(([b, l]) => (
              <p key={l}>
                <b className="block text-[28px] leading-8 font-black tracking-[-0.03em] tabular-nums">{b}</b>
                <span className="text-[14px] font-semibold text-zinc-400">{l}</span>
              </p>
            ))}
          </div>
        )}
        <TrainingCalendar
          workouts={workouts}
          profile={profile}
          plan={plan}
          getExerciseMeta={getExerciseMeta}
          onDeleteWorkout={onDelete}
          onEditWorkout={onEdit}
          onAddWorkout={onAdd}
          recapList={recapList}
          onOpenRecap={onRecap}
          nextRoutineName={stats.nextRoutine?.name}
          onStartNext={onStartNext}
          onResumeWorkout={onResume}
          focus={calFocus}
        />
        <Strength lifts={lifts} allExercises={allExercises} getExerciseMeta={getExerciseMeta} unit={profile.unit} onLoadBar={onPlates} />
        <MuscleMap workouts={workouts} profile={profile} getExerciseMeta={getExerciseMeta} updateProfile={updateProfile} onAddLift={onAddLift} showToast={showToast} />
        <WeightCard weighIns={weighIns} unit={profile.unit} goal={goalWeight} onOpen={setWeigh} />
      </div>
      {weigh && (
        <WeighInSheet
          start={weigh}
          weighIns={weighIns}
          unit={profile.unit}
          goal={goalWeight}
          onLog={onLogWeight}
          onDelete={onDeleteWeight}
          onGoal={(g) => updateProfile({ goalWeight: g || null, goalWeightUnit: profile.unit })}
          onClose={() => setWeigh(null)}
        />
      )}
    </div>
  );
}
