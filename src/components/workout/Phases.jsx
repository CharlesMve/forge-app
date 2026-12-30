// ============================================================================
// WARM-UP AND COOL-DOWN, mid-workout. The same cards as the lifts: one open at a
// time, a big button, and the next one opens when it's done.
//
//   reps     tap once for every set
//   a hold   a timer that says when to switch sides and when to rest
//   cardio   a stopwatch, with the time you were going for
//   circuit  one move into the next, with what's coming up
//
// There's one clock, and it only remembers when it was started and how far it had
// got. So it's right however long the app was away.
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, FastForward, MoreHorizontal, Pause, Play, Plus, Repeat, RotateCcw, Sparkles } from 'lucide-react';
import { playTone, playChime, triggerHaptic, playSetPop, playTick } from '../../lib/feedback.js';
import { formatDuration } from '../../lib/utils.js';
import { doseText, isCardio, listSecs, moveFor, nameOfMove, nameOfPrep, sideOf, suggestPrep } from '../../lib/prep.js';
import { howTo } from '../../lib/howTo.js';
import { useSticky, HOUR } from '../../hooks/useSticky.js';
import { Haptic } from '../Haptic.jsx';
import { HowToButton } from '../HowTo.jsx';
import { MuscleTags } from '../MuscleTags.jsx';
import { CircuitCard, CircuitSheet, MoveCard } from '../Prep.jsx';
import { Sheet } from '../Sheet.jsx';
import { Toggle } from '../ui.jsx';
import { Tick } from '../ink.jsx';
import { OnWall } from '../../app/Wall.jsx';
import { ExercisePickerModal } from '../modals/ExercisePickerModal.jsx';

const SWITCH = 5; // seconds to turn round
const BREATH = 10; // between two holds
const READY = 5; // before the next one starts by itself
const STOPPED = { id: null, on: false, t0: 0, acc: 0, lead: 0 };

// a timed one, as the stretches of time it's made of
function trackOf(it, metaOf, lead = 0) {
  const out = lead ? [{ k: 'ready', secs: lead, say: 'Get ready' }] : [];
  if (it.circuit) {
    for (let r = 0; r < it.rounds; r++)
      it.moves.forEach((m, i) => {
        out.push({ k: 'work', secs: it.work, i, r, say: nameOfMove(m, metaOf), side: sideOf(it.moves, i) });
        if (it.rest && !(r === it.rounds - 1 && i === it.moves.length - 1)) out.push({ k: 'rest', secs: it.rest, i, r, say: 'Rest' });
      });
    return out;
  }
  const sets = Number(it.sets) || 1;
  for (let s = 0; s < sets; s++) {
    if (s) out.push({ k: 'rest', secs: BREATH, say: 'Breathe' });
    const nth = sets > 1 ? `Set ${s + 1} of ${sets}` : 'Hold it';
    out.push({ k: 'work', secs: it.secs, say: it.sides ? 'First side' : nth });
    if (it.sides) out.push({ k: 'switch', secs: SWITCH, say: 'Switch sides' }, { k: 'work', secs: it.secs, say: 'Other side' });
  }
  return out;
}
function whereIn(track, t) {
  let from = 0;
  for (let i = 0; i < track.length; i++) {
    if (t < from + track[i].secs) return { i, seg: track[i], left: Math.ceil(from + track[i].secs - t), from };
    from += track[i].secs;
  }
  return { i: track.length, seg: null, left: 0, from };
}

function Dial({ track, t, on, big }) {
  const at = whereIn(track, t);
  const seg = at.seg || track[track.length - 1];
  return (
    <div className={`pt-dial ${seg.k}`}>
      <p className="pt-say">
        {big ? seg.say : seg.k === 'work' && !on && !t ? 'Ready when you are' : seg.say}
        {seg.side && <small>{seg.side}</small>}
      </p>
      <span className="led" role="timer">
        <b>{formatDuration(at.seg ? at.left : 0)}</b>
      </span>
      <span className="pt-track" aria-hidden="true">
        {track.map((s, i) => (
          <i key={i} className={s.k} style={{ flexGrow: s.secs, '--p': i < at.i ? 1 : i === at.i ? 1 - at.left / s.secs : 0 }} />
        ))}
      </span>
    </div>
  );
}

export function Phases({ aw, edit, sound, showToast, phase, onNext, onFinish, metaOf, allExercises, recentIds, onAddCustom }) {
  const at = phase;
  const list = aw[at];
  const opts = { ttl: 12 * HOUR, scope: aw.startedAt };
  const [clock, setClock] = useSticky('wk-prep', STOPPED, opts);
  const [flow, setFlow] = useSticky('prep-flow', true, { ttl: Infinity }); // one runs into the next
  const [picked, setPicked] = useSticky(`wk-open-${at}`, null, opts); // the one you opened yourself
  const [now, setNow] = useState(Date.now());
  const [pick, setPick] = useState(null); // {} add, { swap }, or { circuit, move }
  const [menu, setMenu] = useState(null);
  const [circuits, setCircuits] = useState(false);
  const cards = useRef({});
  const firstLeft = list.find((x) => !x.completed);
  const openId = picked === 'none' ? null : list.some((x) => x.id === picked) ? picked : firstLeft?.id;
  const done = list.filter((x) => x.completed).length;
  const allDone = list.length > 0 && done === list.length;

  const running = list.find((x) => x.id === clock.id) || null;
  const track = useMemo(() => (running && (running.circuit || running.secs) && !isCardio(running.ex ? metaOf(running.ex) : null) ? trackOf(running, metaOf, clock.lead) : null), [running, metaOf, clock.lead]);
  const secs = clock.id ? clock.acc + (clock.on ? Math.max(0, (now - clock.t0) / 1000) : 0) : 0;

  const patch = useCallback((id, p) => edit((x) => ({ ...x, [at]: x[at].map((it) => (it.id === id ? { ...it, ...p } : it)) })), [edit, at]);
  const setList = (fn) => edit((x) => ({ ...x, [at]: fn(x[at]) }));
  const start = useCallback(
    (id, { acc = 0, lead = 0 } = {}) => {
      setNow(Date.now());
      setClock({ id, on: true, t0: Date.now(), acc, lead });
    },
    [setClock]
  );
  const show = (id) => setTimeout(() => cards.current[id]?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }), 160);

  // one's done: on to the next (which starts itself, if you like it that way)
  const finish = useCallback(
    (it, did) => {
      patch(it.id, { completed: true, doneSets: undefined, ...(did ? { did: Math.round(did) } : {}) });
      if (did && isCardio(it.ex ? metaOf(it.ex) : null)) edit((x) => ({ ...x, runTime: formatDuration(did) }));
      triggerHaptic([12, 40, 16]);
      if (sound) playSetPop(list.indexOf(it) + 1);
      const i = list.findIndex((x) => x.id === it.id);
      const next = [...list.slice(i + 1), ...list.slice(0, i)].find((x) => !x.completed);
      setPicked(null);
      const nextTimed = next && (next.circuit || (next.secs && !isCardio(next.ex ? metaOf(next.ex) : null)));
      if (flow && nextTimed && it.id === clock.id) start(next.id, { lead: READY });
      else if (it.id === clock.id) setClock(STOPPED);
      if (next) show(next.id);
    },
    [patch, metaOf, edit, sound, list, setPicked, flow, clock.id, start, setClock]
  );

  // ---- the clock
  const said = useRef({ i: -1, tick: 0, goal: false });
  useEffect(() => {
    if (!clock.on || !running) return undefined;
    const look = () => {
      const t = clock.acc + (Date.now() - clock.t0) / 1000;
      setNow(Date.now());
      if (!track) {
        // cardio: a chime when you get to the time you were going for
        if (running.secs && !said.current.goal && t >= running.secs && t < running.secs + 3) {
          said.current.goal = true;
          if (sound) playChime();
          triggerHaptic([20, 60, 20]);
        }
        return;
      }
      const w = whereIn(track, t);
      if (!w.seg) {
        if (sound) playChime();
        said.current = { i: -1, tick: 0, goal: false };
        finish(running);
        return;
      }
      if (said.current.i !== w.i) {
        if (said.current.i >= 0 || w.i > 0) {
          if (sound) playTone(w.seg.k === 'work' ? 880 : 520, 0.16);
          triggerHaptic(w.seg.k === 'work' ? [16, 40, 16] : 12);
        }
        said.current = { ...said.current, i: w.i, tick: 0 };
      }
      if (w.left <= 3 && said.current.tick !== w.left) {
        said.current.tick = w.left;
        if (sound) playTick(w.left === 1);
      }
    };
    look();
    const iv = setInterval(look, 200);
    return () => clearInterval(iv);
  }, [clock, running, track, sound, finish]);
  // (its card went away: so does the clock)
  useEffect(() => {
    if (clock.id && !aw.warmup.concat(aw.cooldown).some((x) => x.id === clock.id)) setClock(STOPPED);
  }, [aw.warmup, aw.cooldown, clock.id, setClock]);

  const pause = () => {
    triggerHaptic(8);
    setClock({ ...clock, on: false, acc: secs });
  };
  const jump = (to) => {
    triggerHaptic(6);
    said.current.i = -1;
    setNow(Date.now());
    setClock({ ...clock, t0: Date.now(), acc: to });
  };
  const undo = (it) => {
    triggerHaptic(6);
    patch(it.id, { completed: false, doneSets: undefined, did: undefined });
    setPicked(it.id);
  };
  const add = (it, open = true) => {
    setList((l) => [...l, { ...it, completed: false }]);
    if (open) {
      setPicked(it.id);
      show(it.id);
    }
  };
  const fill = () => {
    triggerHaptic([10, 30, 14]);
    setList(() => suggestPrep(aw.exercises, metaOf, at, new Date().getDate()).map((x) => ({ ...x, completed: false })));
  };

  const words = at === 'warmup' ? { add: 'Add a warm-up', build: 'Build my warm-up', none: 'Nothing planned to warm up with.', all: 'Warmed up' } : { add: 'Add a cool-down', build: 'Build my cool-down', none: 'No stretches for this one yet.', all: 'All stretched out' };
  const card = (it, i) => {
    const open = it.id === openId;
    const meta = it.ex ? metaOf(it.ex) : null;
    const name = nameOfPrep(it, metaOf);
    const mine = clock.id === it.id;
    const cardio = isCardio(meta);
    const timed = Boolean(it.circuit || it.secs) && !cardio;
    const setsDone = Number(it.doneSets) || 0;
    const t = mine ? secs : 0;
    const tr = timed ? (mine && track) || trackOf(it, metaOf) : null;
    const w = tr ? whereIn(tr, t) : null;
    return (
      <div key={it.id} ref={(el) => (cards.current[it.id] = el)} className={`ws-card ${open ? 'now' : ''} ${it.completed ? 'over' : ''}`}>
        <div className="ws-head">
          <button
            type="button"
            className="flex-1 min-w-0 flex items-center gap-3 text-left"
            aria-expanded={open}
            onClick={() => {
              triggerHaptic(6);
              setPicked(open ? (it.id === firstLeft?.id ? 'none' : null) : it.id);
              if (!open) show(it.id);
            }}
          >
            <span className="ws-badge">{it.completed ? <Tick /> : it.circuit ? <Repeat className="w-6 h-6" /> : i + 1}</span>
            <span className="flex-1 min-w-0">
              <span className="ws-name block">{name}</span>
              <span className="ws-sub block">{it.completed && it.did ? formatDuration(it.did) : doseText(it)}</span>
            </span>
          </button>
          {open ? (
            <button type="button" className="ws-tool vexel-tap" onClick={() => setMenu(it.id)} aria-label={`${name} options`}>
              <MoreHorizontal className="w-[18px] h-[18px]" />
            </button>
          ) : (
            mine && clock.on && <span className="ws-target">{tr ? formatDuration(w.left) : formatDuration(t)}</span>
          )}
        </div>
        {open && (
          <div className="ws-body space-y-3">
            {meta && <MuscleTags ex={meta} small className="px-0.5" />}
            {meta?.prep?.how && !it.completed && <p className="pt-how">{meta.prep.how}</p>}
            {it.completed ? (
              <button type="button" onClick={() => undo(it)} className="chip vexel-tap">
                <RotateCcw className="w-4 h-4" /> Do it again
              </button>
            ) : cardio ? (
              <>
                <div className="pt-dial work">
                  <p className="pt-say">{it.secs ? `Going for ${formatDuration(it.secs)}` : 'As long as you like'}</p>
                  <span className="led" role="timer">
                    <b>{formatDuration(t)}</b>
                  </span>
                  <span className="pt-track" aria-hidden="true">
                    <i className="work" style={{ flexGrow: 1, '--p': Math.min(1, t / Math.max(1, it.secs)) }} />
                  </span>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => (mine && clock.on ? pause() : (triggerHaptic(10), (said.current = { i: -1, tick: 0, goal: false }), start(it.id, { acc: t })))} className="press steel flex-1 min-h-[52px] font-bold text-[16px] flex items-center justify-center gap-2">
                    {mine && clock.on ? <Pause className="w-[18px] h-[18px] fill-current" /> : <Play className="w-[18px] h-[18px] fill-current" />}
                    {mine && clock.on ? 'Pause' : t > 0 ? 'Keep going' : 'Start'}
                    <Haptic />
                  </button>
                  <button type="button" onClick={() => finish(it, t >= 20 ? t : it.secs)} className="press flex-1 min-h-[52px] font-bold text-[16px] flex items-center justify-center gap-2">
                    <Check className="w-5 h-5" strokeWidth={3} /> Done
                    <Haptic />
                  </button>
                </div>
              </>
            ) : timed ? (
              <>
                <Dial track={tr} t={t} on={mine && clock.on} big={it.circuit} />
                {it.circuit && (
                  <ol className="pt-moves">
                    {it.moves.map((m, k) => {
                      const cur = w.seg && w.seg.i === k && w.seg.k === 'work';
                      const next = w.seg && w.seg.k !== 'work' && (w.seg.k === 'ready' ? k === 0 : k === (w.seg.i + 1) % it.moves.length);
                      const past = w.seg?.i !== undefined && (k < w.seg.i || (k === w.seg.i && w.seg.k === 'rest')) && !next;
                      return (
                        <li key={`${m}-${k}`} className={`${cur ? 'cur' : ''} ${next ? 'next' : ''} ${past ? 'past' : ''}`}>
                          <b>{k + 1}</b>
                          <span>
                            {nameOfMove(m, metaOf)}
                            {sideOf(it.moves, k) && <small>{sideOf(it.moves, k)}</small>}
                          </span>
                          {next && <em>next</em>}
                          <HowToButton meta={metaOf(m)} kind="dot" />
                        </li>
                      );
                    })}
                    {it.rounds > 1 && <li className="round">Round {(w.seg?.r ?? 0) + 1} of {it.rounds}</li>}
                  </ol>
                )}
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (mine && clock.on) return pause();
                      triggerHaptic(10);
                      if (!mine) said.current = { i: -1, tick: 0, goal: false };
                      return mine ? start(it.id, { acc: t, lead: clock.lead }) : start(it.id, { lead: it.circuit ? READY : 0 });
                    }}
                    className="press flex-1 min-h-[52px] font-extrabold text-[17px] flex items-center justify-center gap-2"
                  >
                    {mine && clock.on ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                    {mine && clock.on ? 'Pause' : mine && t > 0 ? 'Keep going' : 'Start'}
                    <Haptic />
                  </button>
                  {mine && tr.length > 1 && w.i < tr.length - 1 && (
                    <button type="button" onClick={() => jump(w.from + w.seg.secs)} className="press steel min-w-[52px] min-h-[52px] flex items-center justify-center" aria-label="Skip ahead">
                      <FastForward className="w-5 h-5 fill-current" />
                    </button>
                  )}
                  <button type="button" onClick={() => finish(it)} className="press steel min-w-[52px] min-h-[52px] flex items-center justify-center" aria-label={`${name}, done`}>
                    <Check className="w-5 h-5" strokeWidth={3} />
                    <Haptic />
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                className="ws-done !mt-4"
                onClick={() => {
                  const n = setsDone + 1;
                  if (n >= (Number(it.sets) || 1)) finish(it);
                  else {
                    triggerHaptic(10);
                    if (sound) playSetPop(n);
                    patch(it.id, { doneSets: n });
                  }
                }}
              >
                <Check className="w-5 h-5" strokeWidth={3} />
                {Number(it.sets) > 1 ? `Set ${setsDone + 1} of ${it.sets}` : `${doseText({ ...it, note: '' })}`}
                <Haptic />
              </button>
            )}
            {!it.circuit && meta && !it.completed && howTo(meta.id) && (
              <div className="flex">
                <HowToButton meta={meta} />
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const mi = list.findIndex((x) => x.id === menu);
  const m = list[mi];
  const patchMenu = (p) => {
    const next = { ...m, ...p };
    Object.keys(next).forEach((k) => next[k] === undefined && delete next[k]);
    setList((l) => l.map((x) => (x.id === m.id ? next : x)));
  };
  const cardProps = m && {
    it: m, idx: mi, n: list.length, color: 'var(--accent)', metaOf, meta: m.ex ? metaOf(m.ex) : null, onPatch: patchMenu,
    onMove: (d) => {
      const j = mi + d;
      if (j < 0 || j >= list.length) return;
      triggerHaptic(6);
      setList((l) => {
        const c = [...l];
        [c[mi], c[j]] = [c[j], c[mi]];
        return c;
      });
    },
    onRemove: () => {
      const gone = m;
      setMenu(null);
      setList((l) => l.filter((x) => x.id !== gone.id));
      showToast(`${nameOfPrep(gone, metaOf)} is out`, () => setList((l) => (l.some((x) => x.id === gone.id) ? l : [...l.slice(0, mi), gone, ...l.slice(mi)])));
    },
    onSwap: () => setPick({ swap: m.id }),
    onAddMove: () => setPick({ circuit: m.id }),
    onSwapMove: (k) => setPick({ circuit: m.id, move: k }),
  };
  const timedLeft = list.some((x) => !x.completed && (x.circuit || (x.secs && !isCardio(x.ex ? metaOf(x.ex) : null))));

  return (
    <div className="space-y-3 vexel-fade">
      {list.length > 0 && (
        <div className="flex items-center justify-between gap-3 px-1 min-h-[34px]">
          <OnWall as="p" className="w-note">
            {allDone ? words.all : `about ${Math.max(1, Math.round(listSecs(list.filter((x) => !x.completed)) / 60))} min ${done ? 'left' : ''}`}
          </OnWall>
          {timedLeft && list.length > 1 && (
            <label className="flex items-center gap-2 text-[14px] font-semibold text-zinc-300">
              One into the next
              <Toggle on={flow} onChange={setFlow} label="Start the next one by itself" />
            </label>
          )}
        </div>
      )}
      {!list.length && (
        <div className="pt-empty">
          <OnWall as="p" className="w-note text-center px-4">
            {words.none}
          </OnWall>
          {aw.exercises.length > 0 && (
            <button type="button" onClick={fill} className="press w-full min-h-[54px] font-extrabold text-[17px] flex items-center justify-center gap-2">
              <Sparkles className="w-5 h-5" /> {words.build}
              <Haptic />
            </button>
          )}
        </div>
      )}
      {list.map(card)}
      <div className="flex gap-2 pt-1">
        <button type="button" onClick={() => setPick({})} className="press steel flex-1 min-h-[50px] text-[15px] font-bold flex items-center justify-center gap-1.5">
          <Plus className="w-4 h-4" strokeWidth={2.6} /> {words.add}
        </button>
        <button type="button" onClick={() => setCircuits(true)} className="press steel min-h-[50px] px-4 text-[15px] font-bold flex items-center gap-1.5">
          <Repeat className="w-4 h-4" /> Circuit
        </button>
      </div>
      {at === 'warmup' ? (
        <button onClick={onNext} className={`press w-full min-h-[54px] font-extrabold text-[17px] flex items-center justify-center gap-2 ${allDone || !list.length ? '' : 'steel'}`}>
          On to the lifts <ArrowRight className="w-5 h-5" />
        </button>
      ) : (
        allDone && (
          <button onClick={onFinish} className="ws-done vexel-pop-in">
            <Check className="w-5 h-5" strokeWidth={3} /> That&apos;s everything. Finish
            <Haptic />
          </button>
        )
      )}

      {m && (
        <Sheet onClose={() => setMenu(null)} label={nameOfPrep(m, metaOf)} className="max-h-[86dvh] overflow-y-auto overscroll-contain p-4 pt-7 space-y-3">
          {(close) => (
            <>
              {m.circuit ? <CircuitCard {...cardProps} /> : <MoveCard {...cardProps} />}
              <button onClick={close} className="w-full min-h-[50px] rounded-2xl accent-bg font-bold text-[16px] vexel-tap">
                Done
              </button>
            </>
          )}
        </Sheet>
      )}
      {circuits && <CircuitSheet at={at} onClose={() => setCircuits(false)} onPick={(c, own) => { add(c); if (own) setTimeout(() => setPick({ circuit: c.id }), 320); }} />}
      {pick && (
        <ExercisePickerModal
          title={pick.circuit ? (pick.move !== undefined ? 'Change this move' : 'Add a move') : pick.swap ? 'Change it' : words.add}
          at={at}
          forDay={!pick.circuit && aw.exercises.length ? suggestPrep(aw.exercises, metaOf, at, new Date().getDate()).map((x) => x.ex).filter((id) => !list.some((x) => x.ex === id)) : []}
          forName={aw.routineId === 'custom' ? '' : aw.name}
          exercises={allExercises}
          recentIds={recentIds}
          onAddCustom={onAddCustom}
          onClose={() => setPick(null)}
          onSelect={(ex) => {
            if (pick.circuit) setList((l) => l.map((x) => (x.id !== pick.circuit ? x : { ...x, moves: pick.move !== undefined ? x.moves.map((k, j) => (j === pick.move ? ex.id : k)) : [...x.moves, ex.id] })));
            else if (pick.swap) setList((l) => l.map((x) => (x.id === pick.swap ? { ...moveFor(ex, at), id: x.id, completed: false } : x)));
            else add(moveFor(ex, at));
            setPick(null);
          }}
        />
      )}
    </div>
  );
}
