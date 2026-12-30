// ============================================================================
// PROGRESS: your history, your strength, what you're training, your weight.
// ============================================================================
import { useMemo, useState } from 'react';
import { Scale, TrendingUp } from 'lucide-react';
import { OnWall } from '../app/Wall.jsx';
import { TabHeader } from './TabHeader.jsx';
import { convertBody } from '../lib/units.js';
import { avatarOf, myDefaultAvatar } from '../club/clubData.js';
import { Count } from './Count.jsx';
import { TrainingCalendar } from './TrainingCalendar.jsx';
import { MuscleMap } from './MuscleMap.jsx';
import { Strength } from './Strength.jsx';
import { WeightCard, WeighInSheet } from './Weight.jsx';
import { numText } from '../lib/textFormat.js';
import { tidyGoals } from '../lib/goals.js';

const big = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1000)}k` : numText(Math.round(n)));

const whole = (n) => numText(Math.round(n));

export function ProgressTab({
  profile, plan, stats, lifts, preps, workouts, weighIns, allExercises, getExerciseMeta, updateProfile,
  onSettings, onHelp, onDelete, onEdit, onAdd, onResume, recapList, onRecap, onStartNext, onLogWeight, onDeleteWeight, onAddLift, onPlates, showToast, calFocus, build, onGoals,
}) {
  const [weigh, setWeigh] = useState(null); // null | 'log' | 'goal' | 'all'
  const goalWeight = Number(profile.goalWeight) > 0 ? convertBody(profile.goalWeight, profile.goalWeightUnit || profile.unit, profile.unit) : null;
  const life = useMemo(() => workouts.reduce((a, w) => ({ hours: a.hours + (Number(w.durationSec) || 0) / 3600, volume: a.volume + (Number(w.totalVolume) || 0) }), { hours: 0, volume: 0 }), [workouts]);
  const look = useMemo(() => avatarOf(profile) || myDefaultAvatar(profile.avatarColor), [profile.avatar, profile.avatarV, profile.avatarColor]); // eslint-disable-line react-hooks/exhaustive-deps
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
          <OnWall as="div" className="totals">
            {[
              [<Count key="n" to={workouts.length} duration={900} delay={80} show={whole} />, workouts.length === 1 ? 'workout' : 'workouts'],
              [<Count key="h" to={life.hours} duration={1000} delay={160} show={whole} />, 'hours'],
              [<Count key="v" to={life.volume} duration={1100} delay={240} show={big} />, `${profile.unit} lifted`],
            ].map(([b, l]) => (
              <span key={l}>
                <b>{b}</b>
                <span className="w-note">{l}</span>
              </span>
            ))}
          </OnWall>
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
          build={build}
        />
        {/* (nothing to show on these two before your first workout) */}
        {workouts.length > 0 && <Strength lifts={lifts} preps={preps} allExercises={allExercises} getExerciseMeta={getExerciseMeta} unit={profile.unit} onLoadBar={onPlates} look={look} build={build} />}
        {workouts.length > 0 && <MuscleMap workouts={workouts} profile={profile} getExerciseMeta={getExerciseMeta} updateProfile={updateProfile} onAddLift={onAddLift} onGoals={onGoals} showToast={showToast} />}
        <WeightCard weighIns={weighIns} unit={profile.unit} goal={goalWeight} goals={profile.goals} onOpen={setWeigh} />
      </div>
      {weigh && (
        <WeighInSheet
          start={weigh}
          weighIns={weighIns}
          unit={profile.unit}
          goal={goalWeight}
          goals={profile.goals}
          onLog={onLogWeight}
          onDelete={onDeleteWeight}
          onGoal={(g, join) =>
            updateProfile({
              goalWeight: g || null,
              goalWeightUnit: profile.unit,
              ...(join ? { goals: tidyGoals({ gear: ['gym'], level: 1, ...profile.goals, list: [...(profile.goals?.list || []), { id: join }] }), goalsAsked: true } : {}),
            })
          }
          onClose={() => setWeigh(null)}
        />
      )}
    </div>
  );
}
