// ============================================================================
// EXERCISE PICKER: the Lift Collection, to add from. Smart search (nicknames,
// abbreviations, plurals), muscle filters, your recent lifts first, and a create
// flow that figures out the muscle + equipment for anything new.
//
// It has two pages, Lifts and Prep & recovery. Adding a lift opens it on the
// first, adding a warm-up or a cool-down (`at`) on the second. Either can take
// anything from both.
// ============================================================================
import { useMemo, useRef, useState, useEffect } from 'react';
import { X, Search, Plus, Sparkles, Check, ChevronRight } from 'lucide-react';
import { Sheet } from '../Sheet.jsx';
import { MuscleTags } from '../MuscleTags.jsx';
import { HowToButton } from '../HowTo.jsx';
import { triggerHaptic } from '../../lib/feedback.js';
import { searchExercises, guessExercise, ALL_MUSCLES, ALL_EQUIPMENT, normalizeName, titleCase } from '../../lib/exerciseLibrary.js';
import { musclesOf } from '../../lib/exerciseData.js';
import { PREP_NAME } from '../../lib/prepLibrary.js';
import { PrepTag, kindName } from '../PrepHow.jsx';
import { PrepPage } from '../PrepPage.jsx';
import { Segmented } from '../ui.jsx';
import { normalizeMuscle, muscleLabel, muscleSort } from '../../lib/muscleNames.js';

const highlight = (text, query) => {
  const q = normalizeName(query).split(' ').filter((t) => t.length >= 2);
  if (!q.length) return text;
  const re = new RegExp(`(${q.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'ig');
  return String(text)
    .split(re)
    .map((part, i) => (i % 2 === 1 ? <mark key={i} className="vexel-mark">{part}</mark> : part));
};

export function ExercisePickerModal({ title, exercises: everything, onClose, onSelect, onAddCustom, recentIds = [], subtitle, at = null, forDay = [], forName = '' }) {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(at ? 'prep' : 'lifts');
  const exercises = useMemo(() => everything.filter((e) => !e.prepOnly), [everything]);
  const preps = useMemo(() => everything.filter((e) => e.prep), [everything]);
  const [muscle, setMuscle] = useState('All');
  const [creating, setCreating] = useState(null); // { name, muscle, equipment }
  const inputRef = useRef(null);

  useEffect(() => {
    // Focus after the sheet has sprung in (iOS opens the keyboard on focus)
    const t = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 320);
    return () => clearTimeout(t);
  }, []);

  const muscles = useMemo(
    () => ['All', ...[...new Set(exercises.map((e) => normalizeMuscle(e.muscle)))].sort(muscleSort)],
    [exercises]
  );
  const pool = useMemo(
    () => (muscle === 'All' ? exercises : exercises.filter((e) => normalizeMuscle(e.muscle) === muscle)),
    [exercises, muscle]
  );
  const recentRank = useMemo(() => Object.fromEntries(recentIds.map((id, i) => [id, Math.max(2, 8 - i * 0.2)])), [recentIds]);
  const results = useMemo(() => searchExercises(pool, q, 80, (ex) => recentRank[ex.id] || 0), [pool, q, recentRank]);
  // what a search finds on the other page
  const other = useMemo(() => (q.trim().length > 1 ? searchExercises(page === 'lifts' ? everything.filter((e) => e.prepOnly) : exercises, q, 8).filter((x) => x.score >= 60) : []), [q, page, everything, exercises]);
  // lifts filed under another muscle that still work this one
  const alsoWork = useMemo(() => {
    if (muscle === 'All') return [];
    const help = exercises.filter((e) => musclesOf(e).some((x) => x.m === muscle && !x.main));
    return searchExercises(help, q, 40, (ex) => recentRank[ex.id] || 0);
  }, [exercises, muscle, q, recentRank]);
  const recent = useMemo(() => {
    if (q.trim()) return [];
    const byId = Object.fromEntries(pool.map((e) => [e.id, e]));
    return recentIds.map((id) => byId[id]).filter(Boolean).slice(0, 6);
  }, [recentIds, pool, q]);
  const recentSet = new Set(recent.map((e) => e.id));
  const exact = [results[0], alsoWork[0], other[0], page === 'prep' && q.trim() ? searchExercises(preps, q, 1)[0] : null].some((r) => r && r.score >= 100);
  const guess = useMemo(() => guessExercise(q), [q]);

  const pick = (ex) => {
    triggerHaptic(10);
    onSelect(ex);
  };

  const renderRow = ({ ex, via, i, key }) => (
    <div key={key} className="rounded-2xl bg-[#1C1C21]/70 vexel-list-in flex items-center pr-2" style={{ animationDelay: `${Math.min(i, 12) * 22}ms` }}>
      <button onClick={() => pick(ex)} className="flex-1 min-w-0 min-h-[56px] text-left pl-3.5 pr-1.5 py-2.5 vexel-tap flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-[15px] text-zinc-100 truncate">{highlight(ex.name, q)}</span>
          {via && !ex.name.toLowerCase().includes(via.toLowerCase()) && <span className="block text-[13px] text-zinc-400 truncate">aka “{highlight(via, q)}”</span>}
          <MuscleTags ex={ex} small className="mt-1" after={ex.prep && page === 'lifts' ? <PrepTag /> : null} />
        </span>
        <span className="mus-gear flex-shrink-0">{ex.prepOnly ? (ex.equipment === 'Bodyweight' ? kindName(ex.prep.kind) : ex.equipment) : ex.equipment}</span>
      </button>
      <HowToButton meta={ex} kind="dot" />
    </div>
  );

  const more = (
    <>
      {other.length > 0 && (
        <>
          <p className="pick-head">
            {page === 'lifts' ? PREP_NAME : 'Lifts'} <ChevronRight />
          </p>
          {other.map((r, i) => renderRow({ key: `o-${r.ex.id}`, ex: r.ex, via: r.via, i }))}
        </>
      )}
      {/* Create something new, with the muscle already figured out */}
      {q.trim().length > 2 && onAddCustom && !exact && (
              <div className="pt-1">
                {!creating ? (
                  <button
                    onClick={() => {
                      triggerHaptic(8);
                      setCreating({ name: titleCase(q), muscle: guess.muscle, equipment: guess.equipment });
                    }}
                    className="w-full min-h-[52px] rounded-2xl border border-dashed border-white/15 text-[14px] font-bold flex items-center justify-center gap-2 vexel-tap"
                  >
                    <Plus className="w-4 h-4 accent-text" /> Create “{titleCase(q)}”
                    {guess.muscle !== 'Other' && <span className="text-[12px] font-semibold text-zinc-400">· {muscleLabel(guess.muscle)}</span>}
                  </button>
                ) : (
                  <div className="rounded-2xl bg-[#1C1C21] p-3.5 space-y-3 vexel-pop-in">
                    <p className="text-[13px] font-bold text-zinc-100 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 accent-text" /> New: {creating.name}
                    </p>
                    <div>
                      <p className="text-[14px] font-semibold text-zinc-500 mb-1.5">Muscle {guess.muscle !== 'Other' && '· guessed for you'}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_MUSCLES.map((m) => (
                          <button
                            key={m}
                            onClick={() => setCreating((c) => ({ ...c, muscle: m }))}
                            className={`px-2.5 py-1.5 rounded-xl text-[12.5px] font-semibold vexel-tap ${creating.muscle === m ? 'accent-bg' : 'bg-[#131316] text-zinc-300'}`}
                          >
                            {muscleLabel(m)}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="text-[14px] font-semibold text-zinc-500 mb-1.5">Equipment</p>
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_EQUIPMENT.map((m) => (
                          <button
                            key={m}
                            onClick={() => setCreating((c) => ({ ...c, equipment: m }))}
                            className={`px-2.5 py-1.5 rounded-xl text-[12.5px] font-semibold vexel-tap ${creating.equipment === m ? 'accent-bg' : 'bg-[#131316] text-zinc-300'}`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        triggerHaptic([10, 30, 10]);
                        const custom = { id: `custom-${Date.now()}`, ...creating };
                        onAddCustom(custom);
                        onSelect(custom);
                      }}
                      className="w-full min-h-[48px] rounded-2xl accent-bg text-sm font-bold flex items-center justify-center gap-1.5 vexel-tap"
                    >
                      <Check className="w-4 h-4" /> Add {creating.name}
                    </button>
                  </div>
                )}
              </div>
            )}
    </>
  );

  return (
    <Sheet onClose={onClose} label={title} className="h-[88dvh] flex flex-col pt-6 px-5 gap-3">
      {(close) => (
        <>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-lg">{title}</h3>
              {subtitle && <p className="text-[12.5px] text-zinc-400">{subtitle}</p>}
            </div>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setCreating(null);
              }}
              placeholder={page === 'prep' ? 'Try “hip flexor”, “bike”, “cat cow”…' : 'Try “db incline”, “skullcrushers”, “RDL”…'}
              className="w-full bg-[#1C1C21] rounded-2xl pl-10 pr-10 py-3 text-base outline-none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
            {q && (
              <button onClick={() => setQ('')} className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-zinc-500" aria-label="Clear search">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <Segmented size="sm" className="flex-shrink-0" value={page} onChange={setPage} options={[{ value: 'lifts', label: 'Lifts' }, { value: 'prep', label: PREP_NAME }]} />
          {page === 'prep' ? (
            <PrepPage list={preps} q={q} at={at} forDay={forDay} forName={forName} row={renderRow} more={more} />
          ) : (
          <>
          <div className="flex gap-1.5 overflow-x-auto -mx-5 px-5 no-scrollbar flex-shrink-0" data-no-sheet-drag>
            {muscles.map((m) => (
              <button
                key={m}
                onClick={() => {
                  triggerHaptic(5);
                  setMuscle(m);
                }}
                className={`flex-shrink-0 min-h-[34px] px-3 rounded-full text-[12.5px] font-semibold vexel-tap transition-colors ${muscle === m ? 'accent-bg' : 'bg-[#1C1C21] text-zinc-300'}`}
              >
                {muscleLabel(m)}
              </button>
            ))}
          </div>

          <div key={muscle} className="flex-1 overflow-y-auto space-y-1.5 -mx-1 px-1 pb-1 overscroll-contain">
            {recent.length > 0 && (
              <>
                <p className="text-[14px] font-semibold text-zinc-500 px-1 pt-1">Your lifts</p>
                {recent.map((ex, i) => renderRow({ key: `r-${ex.id}`, ex, i }))}
                <p className="text-[14px] font-semibold text-zinc-500 px-1 pt-2">Everything</p>
              </>
            )}
            {results
              .filter((r) => !recentSet.has(r.ex.id))
              .map((r, i) => renderRow({ key: r.ex.id, ex: r.ex, via: r.via, i }))}
            {alsoWork.length > 0 && (
              <>
                <p className="text-[14px] font-semibold text-zinc-500 px-1 pt-3">Also works {muscleLabel(muscle).toLowerCase()}</p>
                {alsoWork.map((r, i) => renderRow({ key: `h-${r.ex.id}`, ex: r.ex, via: r.via, i }))}
              </>
            )}

            {q.trim().length > 1 && results.length === 0 && alsoWork.length === 0 && other.length === 0 && (
              <p className="text-[14px] text-zinc-400 text-center py-4">Nothing like that in the collection yet.</p>
            )}

            {more}
          </div>
          </>
          )}
        </>
      )}
    </Sheet>
  );
}
