// ============================================================================
// YOUR OTHER SQUADS: the list that rolls down under the title when you tap the
// squad's name (once you're in two or more), and starting or joining another.
// ============================================================================
import { useState } from 'react';
import { ChevronDown, Pencil, Plus, X } from 'lucide-react';
import { triggerHaptic } from '../../lib/feedback.js';
import { MAX_SQUADS, NAME_LONG, squadTitle } from '../../lib/squads.js';
import { SQUAD_ROOM } from '../../club/house.js';
import { Haptic } from '../Haptic.jsx';
import { Sheet } from '../Sheet.jsx';
import '../../styles/panel.css';
import '../../styles/plans.css';

// what the header says: the name, and an arrow if there's anywhere to go
export function SquadName({ title, many, open, onToggle }) {
  if (!many)
    return (
      <span className="sq-title">
        <b>{title}</b>
      </span>
    );
  return (
    <button type="button" className="sq-title vexel-tap" aria-expanded={open} aria-label={`${title}. Switch squads`} onClick={onToggle}>
      <b>{title}</b>
      <ChevronDown strokeWidth={3} className={open ? 'up' : ''} aria-hidden="true" />
    </button>
  );
}

const ofYou = (n) => (n === undefined ? '' : n < 2 ? 'Just you so far' : `${n} of you`);
export function SquadRoll({ open, squads, code, here, away, onPick, onNew }) {
  return (
    <section className="prl sq-roll" data-open={open || undefined} aria-hidden={!open} {...(open ? {} : { inert: '' })}>
      <i className="sq-rail" aria-hidden="true">
        <i className="bolt" />
        <i className="bolt" style={{ '--r': '80deg' }} />
      </i>
      <div className="prl-out">
        <div className="prl-clip">
          <div className="prl-canvas">
            {squads.map((s) => {
              const on = s.code === code;
              const sub = ofYou(on ? here : away[s.code]?.n);
              return (
                <button key={s.code} type="button" aria-pressed={on} className={`prl-row ${on ? 'on' : ''}`} onClick={() => onPick(s.code)}>
                  <i className="pilot" aria-hidden="true" />
                  <span className="flex-1 min-w-0">
                    <b>{squadTitle(s)}</b>
                    {sub && <small>{sub}</small>}
                  </span>
                </button>
              );
            })}
            <div className="prl-foot one">
              <button type="button" className="press" disabled={squads.length >= MAX_SQUADS} onClick={onNew}>
                {squads.length >= MAX_SQUADS ? 'Three is the most' : <><Plus strokeWidth={2.8} /> New squad</>}
              </button>
            </div>
          </div>
          <div className="prl-hem" aria-hidden="true">
            <i className="prl-ring" />
          </div>
        </div>
      </div>
    </section>
  );
}

// Start another one, or join one with its code. `join`: false when the page under it already asks for a code
export function NewSquad({ onCreate, onJoin, join = true, onClose }) {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(''); // 'start' or 'join', while it's asking
  const go = async (what, ask, close) => {
    setBusy(what);
    const ok = await ask();
    setBusy('');
    if (ok) close();
  };
  return (
    <Sheet onClose={onClose} label="New squad" className="p-5 pt-6 space-y-5 max-h-[90dvh] overflow-y-auto overscroll-contain">
      {(close) => (
        <>
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-[21px] tracking-tight">New squad</h3>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="space-y-2.5">
            <p className="gp-ask !mb-0">What’s it called?</p>
            <input value={name} onChange={(e) => setName(e.target.value.slice(0, NAME_LONG))} placeholder="Family, work, the boys" aria-label="Name of the squad" enterKeyHint="done" className="w-full field px-4 py-3.5 text-lg font-semibold outline-none accent-focus" />
            <button
              disabled={Boolean(busy)}
              onClick={() => {
                triggerHaptic([10, 30, 14]);
                go('start', () => onCreate(name), close);
              }}
              className="press relative w-full min-h-[54px] font-extrabold text-[16.5px]"
            >
              {busy === 'start' ? '…' : 'Start it'}
              <Haptic />
            </button>
            <p className="gp-note !mt-3">It gets its own Club, league and trophies. It’s just you and Marcus until your friends join. Up to {SQUAD_ROOM.house} of you.</p>
          </div>
          {join && (
            <div className="space-y-2.5 pt-4 sq-or">
              <p className="gp-ask !mb-0">Got a code?</p>
              <div className="flex gap-2.5">
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 8))}
                  placeholder="Squad code"
                  aria-label="Squad code"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  className="flex-1 min-w-0 field px-4 py-3 text-base font-bold tracking-wider outline-none accent-focus placeholder:font-semibold placeholder:tracking-normal"
                />
                <button
                  disabled={Boolean(busy) || code.trim().length < 4}
                  onClick={() => go('join', () => onJoin(code.trim()), close)}
                  className="press steel min-h-[50px] px-6 font-bold text-base"
                >
                  {busy === 'join' ? '…' : 'Join'}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </Sheet>
  );
}

// the top of the squad's own sheet: its name (whoever runs it can change it) and its code
export function SquadHead({ code, name, canName, onRename, onClose }) {
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState(name);
  const save = () => {
    setEdit(false);
    onRename(text);
  };
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex-1 min-w-0">
        {edit ? (
          <input
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, NAME_LONG))}
            onBlur={save}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            placeholder={code}
            aria-label="Name of the squad"
            enterKeyHint="done"
            className="w-full field px-4 py-2.5 text-[20px] font-extrabold outline-none accent-focus"
          />
        ) : canName ? (
          <button
            onClick={() => {
              triggerHaptic(6);
              setText(name);
              setEdit(true);
            }}
            className="max-w-full min-h-[44px] flex items-center gap-2.5 text-left vexel-tap"
          >
            <span className="text-[25px] leading-tight font-black tracking-tight truncate">{name || 'Name your squad'}</span>
            <Pencil className="w-[18px] h-[18px] accent-text flex-shrink-0" aria-hidden="true" />
          </button>
        ) : (
          <p className="text-[25px] leading-tight font-black tracking-tight truncate min-h-[44px] flex items-center">{name || code}</p>
        )}
        <p className="text-[15px] font-semibold text-zinc-400 mt-1">
          Code <b className="accent-text font-black tracking-[0.12em] ml-1">{code}</b>
        </p>
      </div>
      <button onClick={onClose} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close">
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}
