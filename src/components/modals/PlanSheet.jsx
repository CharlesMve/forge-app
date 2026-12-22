// ============================================================================
// PLANS. The front page says what a plan is (your days, in order) and what you
// can do with one: take a ready-made one, bring your own the way you'd write it
// in your notes, or send yours to a friend.
// ============================================================================
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { X, ClipboardPaste, FileUp, Share, Copy, Check, ChevronLeft, ChevronRight, CalendarDays, NotebookPen, Send, ArrowDown } from 'lucide-react';
import { Sheet } from '../Sheet.jsx';
import { Segmented } from '../ui.jsx';
import { Haptic } from '../Haptic.jsx';
import { AutoHeight } from '../AutoHeight.jsx';
import { StarterPlans } from '../StarterPlans.jsx';
import { readFileAsText } from '../../lib/utils.js';
import { readPlan, planToText } from '../../lib/planText.js';
import { plantPlan } from '../../lib/starterPlans.js';
import { dayIdentity, splitColors } from '../../lib/dayIdentity.js';
import { triggerHaptic } from '../../lib/feedback.js';
import { useSticky, HOUR } from '../../hooks/useSticky.js';
import { DayIcon } from '../DayIcon.jsx';

const EXAMPLE = `Push
Bench 4x5-8, rest 3 min
Lateral raises 3x12 + Pushdowns 3x12

Pull
Pull-ups 3x8
Cable row 3x10-12`;

// ---------------------------------------------------------------- what a plan is: your days, going round
const SAMPLE_DAYS = [
  { id: 'a', name: 'Push', emoji: '💥', color: '#EC4899' },
  { id: 'b', name: 'Pull', emoji: '🧲', color: '#3B82F6' },
  { id: 'c', name: 'Legs', emoji: '🦵', color: '#F97316' },
];
export function PlanLoop({ days = SAMPLE_DAYS, on = true }) {
  const list = days.length >= 2 ? days.slice(0, 5) : SAMPLE_DAYS;
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (!on) return undefined;
    const iv = setInterval(() => setAt((x) => (x + 1) % (list.length + 1)), 1500);
    return () => clearInterval(iv);
  }, [on, list.length]);
  // the extra beat: every day ticked, then it all starts over
  const now = at === list.length ? -1 : at;
  return (
    <div className="loop" style={{ '--n': list.length }} aria-hidden="true">
      <svg className="loop-back" viewBox="0 0 100 20" preserveAspectRatio="none">
        <path d="M99.5 1 V8 Q99.5 17 96 17 H4 Q0.5 17 0.5 8 V1" vectorEffect="non-scaling-stroke" />
      </svg>
      {list.map((d, i) => (
        <span key={d.id} className={`loop-day ${i === now ? 'now' : ''} ${now === -1 || i < now ? 'done' : ''}`} style={{ '--day': d.color }}>
          <span className="loop-tile">
            <DayIcon emoji={d.emoji} size={32} />
            <i>
              <Check strokeWidth={4} />
            </i>
          </span>
          <b>{d.name}</b>
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- a line from your notes, and what it turns into
const READS = [
  { note: 'Bench 4x5-8, rest 3 min', rows: [['1', 'Barbell Bench Press', '4 × 5–8', '3:00']] },
  { note: 'Lat raises 3x12 + Pushdowns 3x12', rows: [['A1', 'Dumbbell Lateral Raises', '3 × 12'], ['A2', 'Cable Tricep Pushdown', '3 × 12']] },
  { note: 'Pull ups 3xAMRAP', rows: [['1', 'Pull-Ups', '3 × max']] },
];
export function NoteToLift({ on = true }) {
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!on) return undefined;
    const iv = setInterval(() => setK((x) => (x + 1) % READS.length), 3200);
    return () => clearInterval(iv);
  }, [on]);
  const r = READS[k];
  return (
    <div className="reads" aria-hidden="true">
      <p key={`n${k}`} className="reads-note">
        {r.note}
      </p>
      <ArrowDown className="reads-arrow" strokeWidth={2.6} />
      <div className="reads-out">
        {r.rows.map(([n, name, sets, rest], i) => (
          <span key={`${k}-${n}`} className={`reads-row ${n.length > 1 ? 'pair' : ''}`} style={{ animationDelay: `${340 + i * 110}ms` }}>
            <i>{n}</i>
            <b>{name}</b>
            <em>
              {sets}
              {rest && <small>{rest}</small>}
            </em>
          </span>
        ))}
      </div>
    </div>
  );
}

// What we understood, day by day, before anything is saved
function Reading({ found, nameOf, isNew }) {
  return (
    <div className="space-y-2">
      {found.routines.map((r) => (
        <div key={r.id} className="rounded-2xl bg-[#1C1C21] px-4 py-3">
          <p className="text-[15.5px] font-extrabold">{r.name}</p>
          <ul className="day-list mt-0.5">
            {r.exercises.map((e, i) => (
              <li key={`${e.id}-${i}`}>
                <span className="day-lift">
                  {nameOf(e.id)}
                  {isNew(e.id) && <span className="plan-new">New lift</span>}
                </span>
                <span className="day-target plain">
                  {e.targetSets} × {String(e.targetReps).replace('-', '–')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

const WAYS = {
  ready: { title: 'Ready-made', line: 'A full week, ready to go', Icon: CalendarDays },
  type: { title: 'Bring your own', line: 'Type or paste it like a note', Icon: NotebookPen },
  send: { title: 'Send yours', line: 'Give a friend your week', Icon: Send },
};

export function PlanSheet({ routines, allExercises, goal, onImport, onClose, showToast, startOn = null }) {
  const has = routines.length > 0;
  const [page, setPage] = useState(startOn || 'home');
  const [dir, setDir] = useState(1);
  const [text, setText] = useSticky('plan-text', '', { ttl: 12 * HOUR });
  const [mode, setMode] = useState('add');
  const [swap, setSwap] = useState(null); // a ready-made plan waiting for "replace or add?"
  const file = useRef(null);
  const slow = useDeferredValue(text);
  const found = useMemo(() => {
    if (!slow.trim()) return null;
    try {
      return { ok: true, ...readPlan(slow, allExercises) };
    } catch (err) {
      return { ok: false, error: err?.message || 'I couldn’t read that one' };
    }
  }, [slow, allExercises]);
  const byId = useMemo(() => Object.fromEntries(allExercises.map((e) => [e.id, e])), [allExercises]);
  const nameOf = (id) => (found?.newCustomExercises || []).find((e) => e.id === id)?.name || byId[id]?.name || id;
  const isNew = (id) => (found?.newCustomExercises || []).some((e) => e.id === id);
  const shareText = useMemo(() => planToText(routines, (id) => byId[id]?.name || id), [routines, byId]);
  const myDays = useMemo(() => {
    const colors = splitColors(routines);
    return routines.map((r) => ({ id: r.id, name: r.name.split(/\s[—–-]\s/)[0], color: colors[r.id], emoji: dayIdentity(r, (id) => byId[id] || {}, colors[r.id]).emoji }));
  }, [routines, byId]);

  const go = (to) => {
    triggerHaptic(6);
    setDir(to === 'home' ? -1 : 1);
    setSwap(null);
    setPage(to);
  };
  const back = () => {
    if (!swap) return go('home');
    triggerHaptic(6);
    setDir(-1);
    return setSwap(null);
  };
  const where = swap ? 'swap' : page;

  return (
    <Sheet onClose={onClose} label="Plans" className="flex flex-col pt-6 overflow-hidden">
      {(close) => {
        const take = (days, custom, how) => {
          onImport({ routines: days, newCustomExercises: custom, mode: how });
          setText('');
          close();
        };
        return (
          <>
            <div className="px-5 flex items-center gap-1">
              {where !== 'home' && (
                <button onClick={back} className="min-w-[44px] min-h-[44px] -ml-3 flex items-center justify-center text-zinc-300 forge-tap forge-pop-in" aria-label="Back">
                  <ChevronLeft className="w-6 h-6" strokeWidth={2.4} />
                </button>
              )}
              <h3 key={where} className="flex-1 font-extrabold text-[21px] tracking-tight forge-fade">
                {swap ? swap.name : page === 'home' ? 'Plans' : WAYS[page].title}
              </h3>
              <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>

            <AutoHeight on={where} max="calc(92dvh - 170px)">
              <div key={where} className={`px-5 pt-1.5 pb-1 ${dir > 0 ? 'step-in-r' : 'step-in-l'}`}>
                {where === 'home' && (
                  <div className="space-y-4">
                    <div>
                      <PlanLoop days={has ? myDays : undefined} />
                      <p className="text-[15px] leading-snug text-zinc-400 text-center text-balance mt-3">
                        Your days, in order. Finish one and the next is up. Skip a day and it waits for you.
                      </p>
                    </div>
                    <div className="space-y-2">
                      {Object.entries(WAYS)
                        .filter(([k]) => k !== 'send' || has)
                        .map(([k, { title, line, Icon }], i) => (
                          <button key={k} onClick={() => go(k)} className="way forge-tap forge-list-in" style={{ animationDelay: `${80 + i * 60}ms` }}>
                            <span className="way-ic">
                              <Icon strokeWidth={2.2} />
                            </span>
                            <span className="flex-1 min-w-0">
                              <b>{title}</b>
                              <span>{line}</span>
                            </span>
                            <ChevronRight className="w-5 h-5 text-zinc-500 flex-shrink-0" />
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                {where === 'swap' && (
                  <div className="space-y-2.5">
                    <p className="text-[15px] text-zinc-400 leading-relaxed pb-1">
                      You already have {routines.length} day{routines.length === 1 ? '' : 's'}. Your history and records stay either way.
                    </p>
                    <button onClick={() => take(plantPlan(swap), [], 'replace')} className="relative w-full min-h-[54px] rounded-[18px] accent-bg font-extrabold text-[16.5px] forge-tap">
                      Replace my days
                      <Haptic />
                    </button>
                    <button onClick={() => take(plantPlan(swap), [], 'append')} className="w-full min-h-[52px] rounded-[18px] bg-[#1C1C21] font-bold text-[16px] forge-tap">
                      Add them after mine
                    </button>
                  </div>
                )}

                {where === 'ready' && (
                  <StarterPlans
                    goal={goal}
                    onPick={(p) => {
                      if (!has) return take(plantPlan(p), [], 'replace');
                      setDir(1);
                      return setSwap(p);
                    }}
                  />
                )}

                {where === 'type' && (
                  <div className="space-y-3">
                    {!text && <NoteToLift />}
                    <textarea
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={EXAMPLE}
                      rows={text ? Math.min(12, Math.max(6, text.split('\n').length + 1)) : 8}
                      aria-label="Your plan"
                      spellCheck={false}
                      className="block w-full bg-[#1C1C21] rounded-[18px] p-4 text-base leading-relaxed outline-none accent-focus resize-none"
                    />
                    {!text && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={async () => {
                            triggerHaptic(8);
                            try {
                              const t = await navigator.clipboard.readText();
                              if (t.trim()) setText(t);
                              else showToast('Nothing copied yet');
                            } catch {
                              showToast('Hold your finger in the box to paste');
                            }
                          }}
                          className="min-h-[50px] rounded-2xl bg-[#1C1C21] font-bold text-[15px] flex items-center justify-center gap-2 forge-tap"
                        >
                          <ClipboardPaste className="w-[18px] h-[18px] accent-text" /> Paste
                        </button>
                        <button onClick={() => file.current?.click()} className="min-h-[50px] rounded-2xl bg-[#1C1C21] font-bold text-[15px] flex items-center justify-center gap-2 forge-tap">
                          <FileUp className="w-[18px] h-[18px] accent-text" /> From a file
                        </button>
                        <input
                          ref={file}
                          type="file"
                          accept=".txt,.md,.json,text/plain,application/json"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            try {
                              setText(await readFileAsText(f));
                            } catch {
                              showToast('Could not read that file');
                            }
                          }}
                        />
                      </div>
                    )}
                    {found && !found.ok && <p className="text-[15px] font-semibold text-zinc-400 px-1">{found.error}</p>}
                    {found?.ok && (
                      <>
                        <Reading found={found} nameOf={nameOf} isNew={isNew} />
                        {has && <Segmented size="sm" value={mode} onChange={setMode} options={[{ value: 'add', label: 'Add to mine' }, { value: 'replace', label: 'Replace mine' }]} />}
                      </>
                    )}
                  </div>
                )}

                {where === 'send' && <pre className="plan-share">{shareText}</pre>}
              </div>
            </AutoHeight>

            {where === 'type' && found?.ok && (
              <div className="px-5 pt-3 forge-fade">
                <button
                  onClick={() => {
                    triggerHaptic([10, 30, 16]);
                    take(found.routines, found.newCustomExercises, has && mode === 'add' ? 'append' : 'replace');
                  }}
                  className="relative w-full min-h-[54px] rounded-[18px] accent-bg font-extrabold text-[16.5px] flex items-center justify-center gap-2 forge-tap"
                >
                  <Check className="w-5 h-5" strokeWidth={2.8} /> {has && mode === 'add' ? 'Add' : 'Use'} {found.routines.length === 1 ? 'this day' : `these ${found.routines.length} days`}
                  <Haptic />
                </button>
              </div>
            )}
            {where === 'send' && (
              <div className="px-5 pt-3 space-y-3 forge-fade">
                <p className="text-[14.5px] text-zinc-400 text-center">They paste it under “Bring your own”.</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      navigator.clipboard?.writeText(shareText);
                      showToast('Plan copied');
                    }}
                    className="min-h-[52px] rounded-[18px] bg-[#1C1C21] font-bold text-[16px] flex items-center justify-center gap-2 forge-tap"
                  >
                    <Copy className="w-[18px] h-[18px] accent-text" /> Copy
                  </button>
                  <button
                    onClick={async () => {
                      try {
                        await navigator.share({ title: 'My plan', text: shareText });
                      } catch (err) {
                        if (err?.name === 'AbortError') return;
                        navigator.clipboard?.writeText(shareText);
                        showToast('Plan copied');
                      }
                    }}
                    className="min-h-[52px] rounded-[18px] accent-bg font-extrabold text-[16px] flex items-center justify-center gap-2 forge-tap"
                  >
                    <Share className="w-[18px] h-[18px]" /> Send it
                  </button>
                </div>
              </div>
            )}
          </>
        );
      }}
    </Sheet>
  );
}
