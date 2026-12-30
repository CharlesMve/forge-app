// ============================================================================
// SOMEBODY'S PAGE: tap them on the chalkboard, on the boxes, in the Club or in the
// squad's three dots. Them on the ledge, their week on the board, their last
// workouts on the wall, what they lift next to what you lift, and what they've won.
// ============================================================================
import { useMemo, useState } from 'react';
import { ChevronDown, Crown, Megaphone, Send, X } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { ordinal } from '../lib/league.js';
import { medalsOf, trophiesOf } from '../lib/hardware.js';
import { seasonName } from '../lib/league.js';
import { bestDone, liftLine } from '../lib/person.js';
import { fmtW } from '../lib/records.js';
import { distText, distUnit } from '../lib/runs.js';
import { convertWeight } from '../lib/units.js';
import { avatarHex, avatarOf, dayText, gainsPct, memberGains, seenText } from '../club/clubData.js';
import { AVATAR_COLORS } from '../constants.js';
import { OnWall } from '../app/Wall.jsx';
import { FaceIcon } from './FaceIcon.jsx';
import { Haptic } from './Haptic.jsx';
import { Polaroid } from './GymPics.jsx';
import { alivePics } from '../lib/pics.js';
import { MEDAL_W, Medal, TROPHY_W, Trophy, pixel } from './Hardware.jsx';
import { Days } from './LeagueCard.jsx';
import { isLive } from './LiveTraining.jsx';
import { useCutOuts } from './PasteUp.jsx';
import { Sheet } from './Sheet.jsx';
import { TrashTalkCard } from './squad/TrashTalkCard.jsx';
import '../styles/person.css';

const first = (n) => String(n || '').split(' ')[0];
const TALL = 196; // how tall somebody full-grown stands, in points
const some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const whenOf = (iso) => dayText(new Date(iso));

// what's under a workout once you tap it
function Session({ w, from, unit, du }) {
  const [open, setOpen] = useState(false);
  const facts = [whenOf(w.at), w.mins ? `${w.mins} min` : '', w.sets ? some(w.sets, 'set') : '', w.run?.mi > 0 ? distText(w.run.mi, du) : '', w.note || ''].filter(Boolean).join(', ');
  const can = w.lifts?.length > 0;
  return (
    <li className={open ? 'open' : ''}>
      <button
        type="button"
        disabled={!can}
        aria-expanded={can ? open : undefined}
        onClick={() => {
          triggerHaptic(6);
          setOpen(!open);
        }}
      >
        <span className="flex-1 min-w-0">
          <b className="truncate">{w.name}</b>
          <span>
            {facts}
            {w.prs > 0 && <em>{some(w.prs, 'PR')}</em>}
          </span>
        </span>
        {can && <ChevronDown aria-hidden="true" />}
      </button>
      {open && (
        <dl>
          {w.lifts.map((l, i) => {
            const [sets, big] = liftLine(l, from, unit);
            return (
              <div key={i}>
                <dt>{l.n}</dt>
                <dd>
                  {sets}
                  <b>{big}</b>
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </li>
  );
}

export function PersonPage({ who, member, row, rows, build, profile, mine, unit, feed, role = '', talk, onPlan, onClose }) {
  const isMe = who.isMe;
  const name = isMe ? profile.displayName || 'You' : member?.name || who.name || 'Athlete';
  const color = (isMe ? profile.avatarColor : member?.avatarColor) || AVATAR_COLORS[0];
  const [look] = useState(() => (isMe ? avatarOf(profile) : member ? avatarOf(member) : null));
  const size = isMe ? build : member ? memberGains(member) : 0.5;
  const [body] = useCutOuts([{ look, build: size }]);
  const [talking, setTalking] = useState(false);
  const live = !isMe && isLive(member?.live) ? member.live : null;
  const [seen, , now] = isMe ? ['', '', true] : seenText({ seenAt: Number(member?.seenAt) || new Date(member?.lastActive || 0).getTime() || 0, here: member?.here, live });
  const status = live ? `Training now, ${live.name || 'freestyle'}` : isMe ? '' : now ? 'On now' : `On ${/^[JTYFMSNW]/.test(seen) && !/ago/.test(seen) ? seen.replace(/^(Today|Yesterday|Just|Not)/, (t) => t.toLowerCase()) : seen}`;
  const streak = Number(isMe ? who.streak : member?.streak) || 0;

  // the week
  const me = rows.find((r) => r.isMe);
  const gap = row && me && !row.isMe && !row.out && !me.out ? row.score - me.score : null;
  const against = gap === null ? '' : gap > 0 ? `${gap} ahead of you` : gap < 0 ? `${-gap} behind you` : 'Level with you';

  // their training. (Somebody who hasn't got this version yet: what went up on the wall)
  const story = isMe ? mine.story : member?.story;
  const recent = useMemo(
    () =>
      story?.recent?.length
        ? story.recent
        : feed
            .filter((f) => f.type === 'workout' && f.uid === who.uid)
            .slice(0, 5)
            .map((f) => ({ id: f.id, at: f.createdAt, name: String(f.title || '').replace(/^Finished /, ''), note: String(f.summary || '').split(' · ').slice(0, 2).map((t) => t.replace(/^(\d+)m$/, '$1 min')).join(', '), prs: f.prsCount || 0 })),
    [story, feed, who.uid]
  );
  const from = story?.u || 'lbs';
  const tops = (story?.tops || []).map((t) => {
    const yours = isMe ? null : bestDone(mine.lifts[t.id]);
    return { ...t, w: convertWeight(t.w, from, unit), you: yours };
  });
  const most = Math.max(1, ...tops.flatMap((t) => [t.w, t.you?.w || 0]));
  const placings = isMe ? profile.placings : member?.placings;
  const medals = medalsOf(placings);
  const trophies = trophiesOf(placings);
  const big = pixel(1.34);
  const shots = alivePics(isMe ? mine.pics : member?.pics);

  const px = body ? TALL / (body.b - body.t) : 1;
  return (
    <Sheet onClose={onClose} label={name} wall z={58} className="ps-page">
      {(close) => (
        <div className="wall-page">
          <div className="wall-in ps">
            <button onClick={close} className="vexel-head-btn wall-x" aria-label="Close">
              <X className="w-5 h-5" />
            </button>

            <header className="ps-top">
              <div className="ps-who">
                {body ? (
                  <span className="ps-body" style={{ width: (body.r - body.l) * px, height: TALL }}>
                    <img src={body.url} alt="" draggable={false} style={{ width: body.w * px, height: body.h * px, left: -body.l * px, top: -body.t * px }} />
                  </span>
                ) : (
                  !look && <FaceIcon uid={who.uid} name={name} color={color} className="ps-face" />
                )}
              </div>
              <OnWall as="div" className="ps-id">
                <h2>{first(name)}</h2>
                {role && (
                  <p className="ps-role">
                    <Crown aria-hidden="true" /> {role}
                  </p>
                )}
                {status && <p className={`ps-now ${live || now ? 'on' : ''}`}>{status}</p>}
                {streak > 0 && (
                  <p className="ps-streak">
                    <b>{streak}</b> day streak
                  </p>
                )}
                {look && <p>Gains {gainsPct(size)}%</p>}
              </OnWall>
            </header>
            <i className="ledge" aria-hidden="true" />

            {row && (
              <div className="board ps-board">
                <div className="ps-week">
                  <span className="flex-1 min-w-0">
                    <b>This week</b>
                    {row.out ? <span className="lg-off">on a break</span> : <Days p={row} weekKey={who.weekKey} />}
                  </span>
                  {!row.out && (
                    <span className="ps-score">
                      <b>{row.score}</b>
                      {rows.length > 1 && row.score > 0 && <small>{ordinal(row.place)}</small>}
                    </span>
                  )}
                </div>
                {against && row.score + (me?.score || 0) > 0 && <p className="board-foot">{against}</p>}
                <i className="board-tray" aria-hidden="true" />
              </div>
            )}

            <section>
              <OnWall as="h3" className="w-head">Lately</OnWall>
              {recent.length ? (
                <ul className="paper ps-log">
                  <i className="tape t1" aria-hidden="true" />
                  <i className="tape t2" aria-hidden="true" />
                  {recent.map((w) => (
                    <Session key={w.id} w={w} from={from} unit={unit} du={distUnit(profile)} />
                  ))}
                </ul>
              ) : (
                <OnWall as="p" className="w-note">{isMe ? 'Your workouts show up here.' : 'Hasn’t finished a workout yet.'}</OnWall>
              )}
            </section>

            {tops.length > 0 && (
              <section>
                <OnWall as="h3" className="w-head">Heaviest lifts</OnWall>
                <div className="plate ps-lifts" style={{ '--them': avatarHex(color) }}>
                  {['tl', 'tr', 'bl', 'br'].map((c) => (
                    <i key={c} className={`bolt ${c}`} aria-hidden="true" />
                  ))}
                  {tops.map((t) => (
                    <div key={t.id} className={`ps-lift ${isMe ? 'solo' : ''}`}>
                      <b>{t.n}</b>
                      <p className="them">
                        {!isMe && <span>{first(name)}</span>}
                        <i style={{ '--w': t.w / most }} />
                        <em>
                          {fmtW(t.w)} <small>× {t.r}</small>
                        </em>
                      </p>
                      {!isMe && (
                        <p className="me">
                          <span>You</span>
                          <i style={{ '--w': (t.you?.w || 0) / most }} />
                          <em>
                            {t.you ? (
                              <>
                                {fmtW(t.you.w)} <small>× {t.you.r}</small>
                              </>
                            ) : (
                              <small>not yet</small>
                            )}
                          </em>
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {shots.length > 0 && (
              <section>
                <OnWall as="h3" className="w-head">At the gym</OnWall>
                <div className="ps-pics" data-no-swipe>
                  {shots.map((s) => (
                    <Polaroid key={s.k} uid={who.uid} pic={s} name={isMe ? 'You' : first(name)} what={s.n} caption={whenOf(s.at)} />
                  ))}
                </div>
              </section>
            )}

            {medals.length + trophies.length > 0 && (
              <section>
                <OnWall as="h3" className="w-head">Won</OnWall>
                <div className="ps-won">
                  {trophies.slice(0, 3).map((t) => (
                    <span key={t.key} aria-label={`${seasonName(t.key)} trophy`} role="img">
                      <Trophy season={t.key} px={big} style={{ width: TROPHY_W * big }} />
                    </span>
                  ))}
                  {medals.length > 0 && (
                    <span className="ps-medals" role="img" aria-label={some(medals.length, 'medal')}>
                      {medals.slice(0, 4).map((m, i) => (
                        <Medal key={m.key} px={big} style={{ width: MEDAL_W * big, '--i': i }} />
                      ))}
                    </span>
                  )}
                  {medals.length > 0 && <OnWall as="em" className="w-note ps-weeks">{medals.length === 1 ? '1 week' : `${medals.length} weeks`}</OnWall>}
                  <i className="ledge" aria-hidden="true" />
                </div>
              </section>
            )}

            {!isMe && (
              <div className="ps-do">
                <button
                  className="press"
                  onClick={() => {
                    triggerHaptic(10);
                    setTalking(true);
                  }}
                >
                  <Megaphone aria-hidden="true" /> Talk trash
                  <Haptic />
                </button>
                <button
                  className="press steel"
                  onClick={() => {
                    triggerHaptic(8);
                    close();
                    setTimeout(onPlan, 240);
                  }}
                >
                  <Send aria-hidden="true" /> Send a plan
                </button>
              </div>
            )}
          </div>
          {talking && (
            <Sheet onClose={() => setTalking(false)} label={`Talk to ${first(name)}`} z={59} className="ps-talk">
              {(shut) => (
                <TrashTalkCard
                  {...talk}
                  rivals={[{ uid: who.uid, name, avatarColor: color }]}
                  onSend={(x) => {
                    talk.onSend(x);
                    setTimeout(shut, 1100);
                  }}
                  hasSquad
                />
              )}
            </Sheet>
          )}
        </div>
      )}
    </Sheet>
  );
}
