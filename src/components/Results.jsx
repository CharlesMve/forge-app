// ============================================================================
// HOW IT ENDED: the first time you open the app after a week or a season is over.
// The light comes on over a stretch of the wall, everyone's place is chalked up from
// the bottom, and then the medal drops onto its nail (or the trophy onto its shelf).
//
// res: { kind: 'week' | 'season', key, name, rows, mine: [place, of, score, tied], pay, medals } (app/useSquad.js)
// ============================================================================
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Snowflake, X } from 'lucide-react';
import { audioCtx, triggerHaptic } from '../lib/feedback.js';
import { PRESEASON } from '../lib/hardware.js';
import { dayFromKey, shiftKey } from '../lib/trainPlan.js';
import { dateText } from '../lib/textFormat.js';
import { coinsHome } from '../club/coinFx.js';
import { PLATE_SVG } from '../club/plateIcon.js';
import { AVATAR_COLORS } from '../constants.js';
import { OnWall } from '../app/Wall.jsx';
import { Count } from './Count.jsx';
import { BoardPages, PER_BOARD_PAGE } from './BoardPages.jsx';
import { FaceIcon } from './FaceIcon.jsx';
import { Haptic } from './Haptic.jsx';
import { Sheet } from './Sheet.jsx';
import { MEDAL_H, Medal, TROPHY_H, Trophy, pixel } from './Hardware.jsx';

const first = (n) => String(n || '').split(' ')[0];
const day = (key) => dateText(dayFromKey(key), 'en-US', { month: 'short', day: 'numeric' });
const list = (names) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

// what it says on the wall
export function headline(res) {
  const won = res.rows.filter((r) => !r.out && r.place === 1);
  const me = won.some((r) => r.isMe);
  const names = [...(me ? ['You'] : []), ...won.filter((r) => !r.isMe).map((r) => first(r.name))];
  if (res.kind === 'week') return won.length > 1 ? `${list(names)} tied` : `${names[0]} won the week`;
  const what = res.key === PRESEASON ? 'the preseason' : res.name;
  if (won.length > 1) return `${list(names)} share ${what}`;
  return me ? `${what.charAt(0).toUpperCase()}${what.slice(1)} is yours` : `${names[0]} won ${what}`;
}

// steel on steel (only if the phone's already letting the app make noise)
function clank(heavy) {
  try {
    const ctx = audioCtx();
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    (heavy ? [[172, 0.5, 0.16], [431, 0.36, 0.07], [1127, 0.22, 0.035]] : [[1240, 0.42, 0.05], [2310, 0.3, 0.035], [3470, 0.18, 0.02]]).forEach(([f, d, v]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = heavy ? 'triangle' : 'sine';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(v, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + d);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + d);
    });
  } catch {
    // no sound, then
  }
}

// what flies off where it lands
function Sparks({ n, at }) {
  const bits = useMemo(
    () =>
      Array.from({ length: n }, (_, i) => {
        const side = i % 2 ? 1 : -1;
        return { '--x': `${side * (26 + Math.random() * 104)}px`, '--y': `${-(14 + Math.random() * 74)}px`, '--s': `${2 + Math.floor(Math.random() * 3)}px`, '--d': `${520 + Math.random() * 420}ms`, '--c': ['#FFF1C2', '#FFC95E', '#F28A2C', '#B9B3AC'][i % 4] };
      }),
    [n]
  );
  return (
    <span className="rs-sparks" style={{ '--at': `${at}ms` }} aria-hidden="true">
      {bits.map((b, i) => (
        <i key={i} style={b} />
      ))}
    </span>
  );
}

// `more`: there's another one after this
export function Results({ res, more = false, soundEnabled = false, onCase, onClose }) {
  const { kind, rows, mine, pay = 0, medals = 0, also = null } = res;
  const week = kind === 'week';
  const inIt = rows.filter((r) => !r.out);
  const won = mine?.[0] === 1;
  const pay$ = useRef(null);
  const T = useMemo(() => {
    const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = Math.min(170, 900 / rows.length);
    const row = (i) => (still ? 0 : Math.round(700 + (rows.length - 1 - i) * step));
    const drop = still ? 0 : Math.round(700 + rows.length * step + 180);
    return { row, drop, land: still ? 0 : drop + 330 };
  }, [rows.length]);
  // as big as there's room for (a full squad and a short phone leave it less)
  const tall = week ? MEDAL_H : TROPHY_H;
  const [px, setPx] = useState(() => pixel(Math.min(week ? 3 : 2.7, (window.innerHeight * (week ? 0.23 : 0.29)) / tall)));
  const box = useRef(null);
  useLayoutEffect(() => {
    const page = box.current?.closest('.wall-page');
    const over = page ? page.scrollHeight - page.clientHeight : 0;
    if (over > 0) setPx((was) => pixel(Math.max(1.34, was - over / tall)));
  }, [tall]);
  useEffect(() => {
    const t = setTimeout(() => {
      triggerHaptic(won ? [30, 50, 14, 60, 10] : [18]);
      if (soundEnabled) clank(!week);
    }, T.land);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toCase = !more && (won || Boolean(also) || medals > 0);
  const go = (close, there) => {
    triggerHaptic(10);
    const at = pay$.current?.getBoundingClientRect();
    if (pay > 0 && !there && !more) setTimeout(() => coinsHome(at, pay), 280);
    close();
    if (there) onCase([won ? res.key : null, also].filter(Boolean));
  };
  const tag = pay > 0 && (
    <span ref={pay$} className="rs-pay" aria-label={`Plus ${pay} Plates`}>
      <i aria-hidden="true" dangerouslySetInnerHTML={{ __html: PLATE_SVG }} />+<Count to={pay} duration={700} delay={T.land + 900} /> Plates
    </span>
  );
  const champs = inIt.filter((r) => r.place === 1);
  return (
    <Sheet onClose={onClose} label={headline(res)} wall className="rs-page">
      {(close) => (
        <div className="wall-page">
          <div ref={box} className={`rs ${week ? 'week' : 'season'}`} style={{ '--drop': `${T.drop}ms`, '--land': `${T.land}ms`, '--px': `${px}px` }}>
            <i className="rs-lamp" aria-hidden="true" />
            <button onClick={() => go(close, false)} className="vexel-head-btn wall-x" aria-label="Close">
              <X className="w-5 h-5" />
            </button>

            <div className="rs-prize">
              {week ? (
                <>
                  <i className="rs-nail" />
                  <Medal px={px} glint={T.land + 520} className="rs-thing" />
                </>
              ) : (
                <>
                  <span className="rs-puff" />
                  <Trophy season={res.key} px={px} glint={T.land + 380} className="rs-thing" />
                </>
              )}
              <Sparks n={week ? 10 : 26} at={T.land} />
            </div>
            {!week && <div className={`rs-shelf ${pay > 0 ? 'paid' : ''}`}>{tag}</div>}

            <div className="rs-say">
              <OnWall as="h2" className="rs-title">
                {headline(res)}
              </OnWall>
              <OnWall as="p" className="w-note rs-sub">
                {week ? `${day(res.key)} to ${day(shiftKey(res.key, 6))}` : `${champs[0].pts} league points${champs[0].wins ? `, ${champs[0].wins} week${champs[0].wins === 1 ? '' : 's'} won` : ''}`}
              </OnWall>
              {week && tag}
            </div>

            <div className="board rs-board">
              <BoardPages mine={rows.findIndex((r) => r.isMe)}>
              {rows.map((r, i) => (
                <div key={r.uid} className={`lg-row ${r.isMe ? 'me' : ''}`} style={{ animationDelay: `${T.row(i % PER_BOARD_PAGE)}ms` }}>
                  <span className="lg-place">{r.out ? <Snowflake className="w-4 h-4" /> : r.place}</span>
                  <FaceIcon uid={r.uid} name={r.name} color={r.avatarColor || AVATAR_COLORS[0]} className="w-9 h-9 text-[12px]" />
                  <span className="rs-who">
                    <b className="lg-name truncate">{r.isMe ? 'You' : first(r.name)}</b>
                    {r.out && <span className="lg-off">on a break</span>}
                    {!week && (
                      <span className="lg-weeks" aria-label="Place each week">
                        {r.weeks.map((w) => (
                          <i key={w.key} className={w.out ? 'out' : w.place && w.pts ? `p${Math.min(w.place, 4)}` : ''}>
                            {w.out ? <Snowflake className="w-3 h-3" /> : w.pts ? w.place : '–'}
                          </i>
                        ))}
                      </span>
                    )}
                  </span>
                  {!r.out && (
                    <span className="lg-score">
                      {week ? r.score : r.pts}
                      {week && r.pts > 0 && <small>+{r.pts}</small>}
                    </span>
                  )}
                </div>
              ))}
              </BoardPages>
              {!week && won ? (
                <p className="board-foot">It’s up in the Club until somebody else wins</p>
              ) : (
                medals > 0 && <p className="board-foot">Your {medals === 1 ? 'earlier medal is' : `${medals} earlier medals are`} in the Trophy Case</p>
              )}
              <i className="board-tray" aria-hidden="true" />
            </div>

            <button onClick={() => go(close, toCase)} className="press rs-go">
              {more ? 'Next' : won && also ? 'Put them in the Trophy Case' : won || also ? 'Put it in the Trophy Case' : toCase ? 'Open the Trophy Case' : 'Got it'}
              <Haptic />
            </button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
