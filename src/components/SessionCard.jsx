// ============================================================================
// ONE WORKOUT FROM YOUR HISTORY: tap for every set. For a week you can fix or
// delete it; after that it's locked.
// ============================================================================
import { useMemo, useState } from 'react';
import { ChevronDown, Trophy, Trash2, RotateCcw, Pencil, Lock } from 'lucide-react';
import { canResume } from '../lib/autoFinish.js';
import { triggerHaptic } from '../lib/feedback.js';
import { muscleSort } from '../lib/muscles.js';
import { muscleLabel } from '../lib/muscleNames.js';
import { creditsOf, isTimed } from '../lib/exerciseData.js';
import { canEdit, countsFull, editableUntil, isRun, isWorking, leftText, setsOf } from '../lib/rules.js';
import { prFigure, prLabel, scoredPRs, setText } from '../lib/records.js';
import { EFFORTS } from '../lib/coach.js';
import { runLine } from '../lib/runs.js';
import { FEEL_EMOJI } from './modals/FinishWorkoutModal.jsx';
import { dateText, numText } from '../lib/textFormat.js';
import { formatDuration } from '../lib/utils.js';
import { isCardio, metaOfPrep } from '../lib/prep.js';
import { Pics } from './DayIcon.jsx';

const fmtVol = (v) => (v >= 10000 ? `${(v / 1000).toFixed(1)}k` : numText(Math.round(v)));
// "until 2 AM" / "until midnight": how long an auto-completed workout can still be resumed
export const resumeUntil = (w) => {
  const d = new Date(Number(w.autoFinished?.resumeBy) || 0);
  return dateText(d, 'en-US', { hour: 'numeric', minute: d.getMinutes() ? '2-digit' : undefined });
};

// "185 × 8, 8, 7" when the weight stays put, every set otherwise
const setsLine = (meta, sets) => {
  const w = sets[0]?.weight;
  if (!isTimed(meta) && sets.length > 1 && sets.every((s) => Number(s.weight || 0) === Number(w || 0))) {
    const first = setText(meta, sets[0]).replace(/ reps$/, '');
    return `${first}${sets.slice(1).map((s) => `, ${s.reps || 0}`).join('')}${Number(w) ? '' : ' reps'}`;
  }
  return sets.map((s) => setText(meta, s)).join(', ');
};

// what you did before the lifts, or after them: a circuit by its name, the rest one by one
function PrepDone({ list, at, label, metaOf }) {
  const mine = (list || []).filter((p) => p.at === at);
  if (!mine.length) return null;
  const said = [...new Set(mine.map((p) => p.in || `${metaOfPrep(p, metaOf).name}${isCardio(metaOfPrep(p, metaOf)) && p.secs ? ` ${formatDuration(p.secs)}` : ''}`))];
  return (
    <div>
      <p className="text-[15px] font-semibold">{label}</p>
      <p className="text-[14px] text-zinc-400 font-medium">{said.join(', ')}</p>
    </div>
  );
}

export function SessionCard({ w, unit, getExerciseMeta, onDelete, onEdit, onResume, defaultOpen = false, index = 0, du = 'mi' }) {
  const [open, setOpen] = useState(defaultOpen);
  const [sure, setSure] = useState(false);
  const muscles = useMemo(() => {
    const got = {};
    (w.exercises || []).forEach((ex) => {
      if ((ex.sets || []).some(isWorking)) Object.entries(creditsOf(getExerciseMeta(ex.id))).forEach(([m, k]) => (got[m] = Math.max(got[m] || 0, k)));
    });
    return Object.keys(got).filter((m) => got[m] === 1).sort(muscleSort);
  }, [w, getExerciseMeta]);
  const prs = scoredPRs(w.prs);
  const d = new Date(w.date);
  const open_ = canEdit(w);
  const resumable = w.autoFinished && onResume && canResume(w);
  const tag = w.autoFinished ? { text: 'Auto-completed', cls: 'text-amber-400' } : w.late ? { text: 'Added later', cls: 'text-sky-400' } : !countsFull(w) ? { text: 'Too short to count', cls: 'text-zinc-500' } : w.light ? { text: 'Light day', cls: 'text-emerald-400' } : null;
  return (
    <div className="niche session vexel-pop-in" style={{ animationDelay: `${index * 50}ms` }}>
      <button
        onClick={() => {
          triggerHaptic(6);
          setOpen(!open);
        }}
        aria-expanded={open}
        className="w-full min-h-[48px] flex items-center justify-between gap-2 text-left"
      >
        <span className="min-w-0">
          <span className="font-bold text-[16px] flex items-center gap-1.5">
            <span className="truncate">{w.name}</span>
            {w.feel && FEEL_EMOJI[w.feel] && <span className="text-[15px]"><Pics>{FEEL_EMOJI[w.feel]}</Pics></span>}
            {prs.length > 0 && (
              <span className="text-[13px] font-bold text-amber-400 flex items-center gap-0.5 flex-shrink-0">
                <Trophy className="w-3.5 h-3.5" />
                {prs.length}
              </span>
            )}
          </span>
          <span className="block text-[13.5px] font-medium text-zinc-400 mt-0.5">
            {w.late ? '' : `${dateText(d, 'en-US', { hour: 'numeric', minute: '2-digit' })}, `}{isRun(w) ? runLine(w.run, du) : `${Math.round((w.durationSec || 0) / 60)} min, ${setsOf(w)} sets`}
            {tag && (
              <span className={`font-bold ${tag.cls}`}>
                {' · '}
                {tag.text}
              </span>
            )}
          </span>
        </span>
        <ChevronDown className={`w-5 h-5 text-zinc-500 flex-shrink-0 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      {resumable && (
        <button onClick={() => onResume(w)} className="w-full min-h-[48px] mt-2 rounded-2xl accent-bg font-bold text-[15px] flex items-center justify-center gap-2 vexel-tap">
          <RotateCcw className="w-4 h-4" /> Resume workout
          <span className="font-semibold opacity-80 text-[13px]">until {resumeUntil(w)}</span>
        </button>
      )}
      {open && (
        <div className="pt-3 mt-2 border-t border-white/[0.07] space-y-3 vexel-fade">
          {muscles.length > 0 && (
            <p className="text-[13.5px] font-semibold text-zinc-400">
              {muscles.map(muscleLabel).join(', ')}
              {Number(w.totalVolume) > 0 && ` · ${fmtVol(Number(w.totalVolume))} ${unit} lifted`}
            </p>
          )}
          {prs.length > 0 && (
            <div className="rounded-2xl bg-amber-400/10 px-3.5 py-2.5 space-y-1.5">
              {prs.map((p, i) => {
                const f = prFigure(p, unit);
                return (
                  <p key={i} className="text-[14px] text-amber-400 font-bold flex items-center gap-2">
                    <Trophy className="w-4 h-4 flex-shrink-0" />
                    <span className="min-w-0">
                      {p.name}: {f.big} {f.small}
                      <span className="font-semibold opacity-75">, {prLabel(p)}</span>
                    </span>
                  </p>
                );
              })}
            </div>
          )}
          <PrepDone list={w.prep} at="warmup" label="Warm-up" metaOf={getExerciseMeta} />
          <div className="space-y-2.5">
            {(w.exercises || []).map((ex, i) => {
              const done = (ex.sets || []).filter(isWorking);
              if (!done.length) return null;
              const meta = getExerciseMeta(ex.id);
              const eff = EFFORTS.find((e) => e.id === ex.effort);
              return (
                <div key={i}>
                  <p className="text-[15px] font-semibold flex items-baseline gap-1.5">
                    {meta.name} {eff && <span className="text-[13px]" title={eff.label}><Pics>{eff.emoji}</Pics></span>}
                  </p>
                  <p className="text-[14px] text-zinc-400 font-medium tabular-nums">{setsLine(meta, done)}</p>
                  {ex.note && <p className="text-[13.5px] text-zinc-500">{ex.note}</p>}
                </div>
              );
            })}
          </div>
          <PrepDone list={w.prep} at="cooldown" label="Cool-down" metaOf={getExerciseMeta} />
          {w.sessionNote && <p className="text-[14.5px] text-zinc-400">“{w.sessionNote}”</p>}
          {open_ ? (
            sure ? (
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => { setSure(false); onDelete(w.id); }} className="min-h-[46px] rounded-2xl bg-rose-500 text-white font-bold text-[15px] vexel-tap">
                  Delete it
                </button>
                <button onClick={() => setSure(false)} className="min-h-[46px] rounded-2xl ses-btn font-bold text-[15px] vexel-tap">
                  Keep it
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button onClick={() => onEdit(w)} className="flex-1 min-h-[46px] rounded-2xl ses-btn font-bold text-[15px] flex items-center justify-center gap-2 vexel-tap">
                  <Pencil className="w-4 h-4 accent-text" /> Edit
                  <span className="text-[13px] font-semibold text-zinc-400">{leftText(editableUntil(w) - Date.now())} left</span>
                </button>
                <button onClick={() => { triggerHaptic(8); setSure(true); }} className="w-[52px] min-h-[46px] rounded-2xl ses-btn text-rose-400 flex items-center justify-center vexel-tap" aria-label={`Delete ${w.name}`}>
                  <Trash2 className="w-[18px] h-[18px]" />
                </button>
              </div>
            )
          ) : (
            <p className="text-[13.5px] font-semibold text-zinc-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Locked. Workouts can be changed for a week.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
