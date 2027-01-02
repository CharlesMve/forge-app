// ============================================================================
// SQUAD: who's training, the league, trash talk, and what everyone's been up to
// ============================================================================
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Copy, Crown, LogOut, Users, MoreHorizontal, UserMinus, Undo2, Share, User, Plus } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { useSticky, HOUR } from '../hooks/useSticky.js';
import { LeagueCard, useStandings } from './LeagueCard.jsx';
import { CaseDoor, TrophyCase } from './TrophyCase.jsx';
import { LiveTrainingCard } from './LiveTraining.jsx';
import { TabHeader } from './TabHeader.jsx';
import { TrashTalkCard } from './squad/TrashTalkCard.jsx';
import { ordinal } from '../lib/league.js';
import { SquadFeed } from './squad/SquadFeed.jsx';
import { NewSquad, SquadHead, SquadName, SquadRoll } from './squad/Squads.jsx';
import { MAX_SQUADS, squadTitle } from '../lib/squads.js';
import { swapRows } from '../app/swapRows.js';
import { FaceIcon } from './FaceIcon.jsx';
import { Haptic } from './Haptic.jsx';
import { Sheet } from './Sheet.jsx';
import { OnWall } from '../app/Wall.jsx';
import { usePane } from '../app/pane.jsx';
import { still } from '../lib/slide.js';
import { avatarOf, memberGains } from '../club/clubData.js';
import { hasHouse, roomFor, SQUAD_ROOM } from '../club/house.js';
import { medalsOf, trophiesOf } from '../lib/hardware.js';

// Who's in the squad, and (for whoever runs it) removing people. The owner picks co-owners; nobody can be handed the
// squad: once its owner leaves, the first one to claim it has it
function SquadMembers({ me, house, members, ownerUid, coOwners, unowned, removed = [], profile, onRemove, onReadmit, onClaim, onCoOwner, onPerson }) {
  const [open, setOpen] = useState(null); // uid whose actions are showing
  const [confirm, setConfirm] = useState(null); // uid: sure you want them out?
  const iOwn = Boolean(ownerUid && ownerUid === me);
  const iRun = iOwn || coOwners.has(me);
  const rows = [
    ...members.filter((m) => m.uid === me),
    ...members.filter((m) => m.uid !== me).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))),
  ];
  if (!rows.some((m) => m.uid === me)) rows.unshift({ uid: me, name: profile.displayName || 'You', avatarColor: profile.avatarColor });
  const count = rows.length;
  const room = roomFor(house);
  const first = (n) => String(n || 'them').split(' ')[0];
  return (
    <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
      <div className="flex items-center justify-between px-0.5">
        <p className="text-[16px] font-extrabold">Members</p>
        <span className={`text-[12.5px] font-bold px-2.5 py-1 rounded-full ${count >= room ? 'bg-amber-400/15 text-amber-400' : 'bg-[#1C1C21] text-zinc-400'}`}>
          {count >= room ? `Full · ${count}/${room}` : `${count}/${room}`}
        </span>
      </div>
      {count >= room && !hasHouse(house, 'yard') && <p className="text-[13px] text-zinc-400 leading-snug px-0.5">The house is full. Unlock the yard in the Club and there’s room for {SQUAD_ROOM.yard}.</p>}
      {unowned && (
        <div className="rounded-2xl bg-[#1C1C21] p-3.5 flex items-center gap-3 vexel-pop-in">
          <Crown className="w-5 h-5 text-amber-400 flex-shrink-0" />
          <p className="text-[13px] text-zinc-300 leading-snug flex-1">This squad has no owner. The first one to claim it gets it.</p>
          <button onClick={() => { triggerHaptic(10); onClaim(); }} className="min-h-[38px] px-3.5 rounded-xl accent-bg text-sm font-bold flex-shrink-0 vexel-tap">
            Claim
          </button>
        </div>
      )}
      <div className="space-y-1.5">
        {rows.map((m) => {
          const isMe = m.uid === me;
          const owner = m.uid === ownerUid;
          const co = coOwners.has(m.uid);
          const can = !isMe && (iOwn || (iRun && !owner && !co));
          const showing = open === m.uid;
          const asking = confirm === m.uid;
          return (
            <div key={m.uid} className="rounded-2xl bg-[#1C1C21] vexel-pop-in">
              <div className="flex items-center gap-3 px-3 py-2.5">
                <button type="button" className="flex-1 min-w-0 flex items-center gap-3 text-left vexel-tap" aria-label={`${isMe ? 'Your' : `${first(m.name)}’s`} page`} onClick={() => { triggerHaptic(8); onPerson(m.uid); }}>
                <FaceIcon uid={m.uid} name={m.name} color={m.avatarColor || 'bg-blue-500 text-white'} className="w-9 h-9 text-[12px]">
                  {owner && <Crown className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-4 h-4 text-amber-400 fill-amber-400" aria-label="Owner" />}
                  {co && <Crown className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-4 h-4 text-zinc-300 fill-zinc-300 sq-co" aria-label="Co-owner" />}
                </FaceIcon>
                <div className="min-w-0 flex-1">
                  <p className={`text-[15px] font-bold truncate ${isMe ? 'accent-text' : 'text-zinc-100'}`}>{isMe ? 'You' : m.name || 'Athlete'}</p>
                  <p className="text-[12.5px] text-zinc-400">{owner ? 'Owner' : co ? 'Co-owner' : 'Member'}</p>
                </div>
                </button>
                {can && (
                  <button
                    onClick={() => {
                      triggerHaptic(6);
                      setConfirm(null);
                      setOpen(showing ? null : m.uid);
                    }}
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-400 vexel-tap"
                    aria-label={`Manage ${first(m.name)}`}
                    aria-expanded={showing}
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>
                )}
              </div>
              {can && showing && (
                <div className="px-3 pb-3 vexel-fade">
                  {!asking ? (
                    <div className={`grid gap-2 ${iOwn ? 'grid-cols-2' : ''}`}>
                      {iOwn && <button onClick={() => { triggerHaptic(10); onCoOwner(m, !co); setOpen(null); }} className="min-h-[42px] rounded-xl bg-[#131316] text-[13.5px] font-semibold text-zinc-200 flex items-center justify-center gap-1.5 vexel-tap">
                        <Crown className="w-4 h-4 text-zinc-300" /> {co ? 'Back to member' : 'Make co-owner'}
                      </button>}
                      <button onClick={() => setConfirm(m.uid)} className="min-h-[42px] rounded-xl bg-rose-500/10 text-[13.5px] font-bold text-rose-400 flex items-center justify-center gap-1.5 vexel-tap">
                        <UserMinus className="w-4 h-4" /> Remove
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl px-3 py-2.5 flex items-center gap-2 bg-rose-500/10 border border-rose-500/20">
                      <span className="text-[13px] font-semibold flex-1 leading-snug text-rose-400">
                        {`Remove ${first(m.name)}? They can’t rejoin unless you let them back.`}
                      </span>
                      <button
                        onClick={() => {
                          triggerHaptic(12);
                          onRemove(m);
                          setConfirm(null);
                          setOpen(null);
                        }}
                        className="min-h-[36px] px-3 rounded-lg text-[13px] font-bold flex-shrink-0 bg-rose-500 text-white"
                      >
                        Remove
                      </button>
                      <button onClick={() => setConfirm(null)} className="min-h-[36px] px-2.5 rounded-lg bg-[#1C1C21] text-zinc-300 text-[13px] flex-shrink-0">
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {iRun && removed.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[14px] font-bold text-zinc-400 px-0.5">Removed</p>
          {removed.map((m) => (
            <div key={m.uid} className="rounded-2xl border border-white/[0.06] px-3 py-2 flex items-center gap-3">
              <p className="text-[14px] font-semibold text-zinc-400 truncate flex-1">{m.name || 'Athlete'}</p>
              <button onClick={() => { triggerHaptic(8); onReadmit(m); }} className="min-h-[36px] px-3 rounded-xl bg-[#1C1C21] text-[13px] font-semibold accent-text flex items-center gap-1.5 vexel-tap">
                <Undo2 className="w-3.5 h-3.5" /> Let back in
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Send the code (and the app) to a friend
const invite = async (code, name, showToast) => {
  triggerHaptic(10);
  const text = `Join ${name || 'my squad'} on Vexel. The code is ${code}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Join my squad', text, url: window.location.origin.startsWith('http') ? window.location.origin : undefined });
      return;
    }
  } catch (err) {
    if (err?.name === 'AbortError') return;
  }
  navigator.clipboard?.writeText(text);
  showToast(`Copied. Send it to them`);
};

// No squad yet: start one or join one
function JoinSquad({ onCreate, onJoin }) {
  const [code, setCode] = useSticky('squad-join-code', '', { ttl: HOUR });
  const [joining, setJoining] = useState(false);
  const go = async () => {
    const clean = code.trim().toUpperCase();
    if (clean.length < 4 || joining) return;
    setJoining(true);
    const ok = await onJoin(clean);
    setJoining(false);
    if (ok) setCode('');
  };
  return (
    <section className="paper flyer space-y-4 !pb-6">
      <i className="tape t1" aria-hidden="true" />
      <i className="tape t2" aria-hidden="true" />
      <div className="sq-faces" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={i === 2 ? 'you' : ''} style={{ animationDelay: `${Math.abs(i - 2) * 90}ms` }}>
            <User className="w-6 h-6" />
          </span>
        ))}
      </div>
      <div className="space-y-2">
        <h2>Better with friends watching</h2>
        <p>Up to {SQUAD_ROOM.house} of you: a weekly league, trash talk, and a clubhouse where your avatars live.</p>
      </div>
      <button onClick={() => { triggerHaptic(12); onCreate(); }} className="press w-full min-h-[54px] font-extrabold text-[17px]">
        Start a squad
        <Haptic />
      </button>
      <div className="flex gap-2.5">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 8))}
          onKeyDown={(e) => e.key === 'Enter' && go()}
          placeholder="Got a code?"
          aria-label="Squad code"
          autoCapitalize="characters"
          autoCorrect="off"
          className="flex-1 min-w-0 px-4 py-3 text-base font-bold tracking-wider outline-none placeholder:font-semibold placeholder:tracking-normal"
        />
        <button onClick={go} disabled={joining || code.trim().length < 4} className="press steel min-h-[50px] px-6 font-bold text-base">
          {joining ? '…' : 'Join'}
        </button>
      </div>
    </section>
  );
}

export function SquadTab({
  onOpenSettings, onHelp, squad, house, profile, isCloudSynced, showToast,
  onCheer, talk, feed, build, caseFor = null, onCaseShown, onPerson,
}) {
  const [manage, setManage] = useState(false);
  const [leaving, setLeaving] = useState(false); // false, 'sure?', or true: on your way out
  const { code, people, weekKey, livePeople, others, members, myUid } = squad;
  const alone = others.length === 0;
  const { name, squads } = squad;
  const title = squadTitle({ name, code });
  const [listing, setListing] = useState(false); // the list of your squads is down
  const [starting, setStarting] = useState(false);
  // from one squad to another: every row makes way for the same one of the other squad's
  const body = useRef(null);
  const swap = useRef(null); // { code, go, stop, timer }
  const change = useCallback(
    (act) => {
      triggerHaptic([8, 30, 8]);
      setListing(false);
      swap.current?.stop();
      const s = swapRows(body.current);
      const from = code;
      swap.current = { ...s, from };
      act();
      // (it doesn't wait forever: no signal, and it goes with what there is)
      swap.current.timer = setTimeout(() => swap.current && land(), 1500);
    },
    [code] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const land = () => {
    const s = swap.current;
    if (!s) return;
    clearTimeout(s.timer);
    swap.current = null;
    s.go();
  };
  // (joining, starting and leaving: the server's said yes, and whatever was open over the page closes first)
  const later = useCallback((act) => setTimeout(() => change(act), 240), [change]);
  const there = squad.docs.code === code;
  useLayoutEffect(() => {
    if (!swap.current || swap.current.from === code || !there) return undefined;
    const t = setTimeout(land, 90); // (a moment for everybody's picture)
    return () => clearTimeout(t);
  }, [code, there]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => swap.current?.stop(), []);
  const { me } = useStandings(people, weekKey);
  // who stands on the boxes: everyone's avatar, as big as they are today
  const bodies = useMemo(
    () => Object.fromEntries([[myUid, { look: avatarOf(profile), build }], ...others.map((m) => [m.uid, { look: avatarOf(m), build: memberGains(m) }])]),
    [myUid, others, build, profile.avatar, profile.avatarV] // eslint-disable-line react-hooks/exhaustive-deps
  );

  // the Trophy Case, under the board. (On your own, it's there if there's something in it)
  const [caseOpen, setCaseOpen] = useState(null); // { fresh: what's just been won }
  const door = useRef(null);
  const pane = usePane();
  const full = trophiesOf(squad.placings).length + medalsOf(squad.placings).length > 0;
  // (or something else opened it: the news that you've won. That one goes in while you're watching)
  useEffect(() => {
    if (!caseFor) return undefined;
    const timers = [];
    timers.push(setTimeout(() => {
      // to where it hangs first, so you can see where it is
      const at = door.current?.getBoundingClientRect();
      const el = pane.scroller();
      const away = at && el && (at.top < 90 || at.bottom > window.innerHeight - 190);
      if (away) el.scrollBy({ top: at.top - window.innerHeight * 0.42, behavior: still() ? 'auto' : 'smooth' });
      timers.push(setTimeout(() => {
        setCaseOpen({ fresh: caseFor });
        onCaseShown();
      }, away ? 560 : 60));
    }, 520));
    return () => timers.forEach(clearTimeout);
  }, [caseFor]); // eslint-disable-line react-hooks/exhaustive-deps
  const closeCase = useCallback(() => setCaseOpen(null), []);
  const caseDoor = <CaseDoor ref={door} full={full} away={Boolean(caseOpen)} onOpen={() => setCaseOpen({ fresh: [] })} />;

  return (
    <div className="flex flex-col">
      <TabHeader
        onSettings={onOpenSettings}
        onHelp={onHelp}
        title="Squad"
        icon={Users}
        fx="squad"
        synced={isCloudSynced}
        eyebrow={
          code ? (
            <>
              <SquadName
                title={title}
                many={squads.length > 1}
                open={listing}
                onToggle={() => {
                  triggerHaptic(listing ? [6, 30, 10] : [8, 30, 6]);
                  if (!listing) squad.lookIn();
                  setListing(!listing);
                }}
              />
              <span aria-hidden="true">·</span>
              <span>{alone ? 'just you so far' : `${others.length + 1} of you`}</span>
            </>
          ) : null
        }
        compactExtra={!alone && me && !me.out ? `${ordinal(me.place)} · ${me.score}` : null}
        actions={code ? [{ icon: MoreHorizontal, label: 'Manage squad', fresh: squad.unowned, onClick: () => setManage(true) }] : []}
      />

      {squads.length > 1 && (
        <SquadRoll
          open={listing}
          squads={squads}
          code={code}
          here={others.length + 1}
          away={squad.away}
          onPick={(c) => (c === code ? setListing(false) : change(() => squad.open(c)))}
          onNew={() => {
            triggerHaptic(8);
            setListing(false);
            setStarting(true);
          }}
        />
      )}
      <div className="relative">
        <div ref={body} className="px-4 pt-2 space-y-4">
          {!code && <JoinSquad onCreate={() => setStarting(true)} onJoin={squad.join} />}

          {code && alone && (
            <section>
              <div className="paper flyer torn space-y-3">
                <i className="tape t1" aria-hidden="true" />
                <i className="tape t2" aria-hidden="true" />
                <h2>Gym buddies wanted</h2>
                <p>The league starts as soon as someone joins. They need this code:</p>
                <p className="flyer-code">{code}</p>
                <div className="flyer-tabs" aria-hidden="true">
                  {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                    <span key={i}>
                      <b>{code}</b>
                    </span>
                  ))}
                </div>
              </div>
              <button onClick={() => invite(code, name, showToast)} className="press w-full min-h-[54px] mt-6 font-extrabold text-[16.5px] flex items-center justify-center gap-2">
                <Share className="w-5 h-5" /> Invite a friend
                <Haptic />
              </button>
            </section>
          )}

          <LiveTrainingCard people={livePeople} onCheer={onCheer} />

          {code && !alone && (
            <>
              <LeagueCard people={people} weekKey={weekKey} bodies={bodies} onPerson={onPerson} />
              {caseDoor}
              <TrashTalkCard rivals={talk.rivals} buildContext={talk.buildContext} recentTids={talk.recentTids} limits={talk.limits} onSend={talk.onSend} hasSquad />
            </>
          )}

          {alone && (full || caseFor || caseOpen) && caseDoor}

          {(code || feed.items.length > 0) && (
            <section className="pt-2">
              <OnWall as="h2" className="w-head px-1">
                On the wall
              </OnWall>
              <SquadFeed items={feed.items} me={feed.me} people={feed.people} onReact={feed.onReact} highlightId={feed.highlightId} down={feed.down} />
            </section>
          )}
        </div>
      </div>

      {caseOpen && <TrophyCase people={people} code={code || ''} weekKey={weekKey} door={door} fresh={caseOpen.fresh} onClose={closeCase} />}

      {starting && (
        <NewSquad
          join={Boolean(code)}
          onClose={() => setStarting(false)}
          onCreate={(n) => squad.create(n, code ? later : undefined)}
          onJoin={(c) => squad.join(c, code ? later : undefined)}
        />
      )}
      {manage && (
        <Sheet onClose={() => setManage(false)} label="Your squad" className="max-h-[90dvh] overflow-y-auto overscroll-contain p-5 pt-6 space-y-4">
          {(close) => (
            <>
              <SquadHead key={code} code={code} name={name} canName={squad.iRun} onRename={squad.rename} onClose={close} />
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => invite(code, name, showToast)} className="min-h-[50px] rounded-2xl accent-bg font-bold text-[15px] flex items-center justify-center gap-2 vexel-tap">
                  <Share className="w-4 h-4" /> Invite
                </button>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(code);
                    showToast(`Copied ${code}`);
                  }}
                  className="min-h-[50px] rounded-2xl bg-[#1C1C21] font-bold text-[15px] flex items-center justify-center gap-2 vexel-tap"
                >
                  <Copy className="w-4 h-4 accent-text" /> Copy code
                </button>
              </div>
              <SquadMembers
                me={myUid}
                house={house}
                members={members}
                ownerUid={squad.ownerUid}
                coOwners={squad.coOwners}
                unowned={squad.unowned}
                removed={squad.removed}
                profile={profile}
                onRemove={squad.remove}
                onReadmit={squad.readmit}
                onClaim={squad.claim}
                onCoOwner={squad.makeCoOwner}
                onPerson={onPerson}
              />
              <button
                disabled={squads.length >= MAX_SQUADS}
                onClick={() => {
                  triggerHaptic(8);
                  close();
                  setTimeout(() => setStarting(true), 240);
                }}
                className="way vexel-tap disabled:opacity-50"
              >
                <span className="way-ic">
                  <Plus strokeWidth={2.6} />
                </span>
                <span className="flex-1 min-w-0">
                  <b>New squad</b>
                  <span>{squads.length >= MAX_SQUADS ? 'You’re in three, and that’s the most' : 'Start or join another one'}</span>
                </span>
              </button>
              <div className="pt-2 border-t border-white/[0.06] text-center">
                {!leaving ? (
                  <button onClick={() => setLeaving('sure?')} className="min-h-[44px] text-[14.5px] font-semibold text-zinc-400 inline-flex items-center gap-1.5">
                    <LogOut className="w-4 h-4" /> Leave squad
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-2.5 bg-rose-500/10 border border-rose-500/20 pl-4 pr-2 py-2 rounded-2xl vexel-pop-in">
                    <span className="text-[14px] text-rose-400 font-bold">Leave {title}?</span>
                    <button
                      disabled={leaving === true}
                      onClick={async () => {
                        setLeaving(true);
                        // (to one of your others, if you have any)
                        const ok = await squad.leave(squads.length > 1 ? later : undefined);
                        setLeaving(ok ? false : 'sure?');
                        if (ok) close();
                      }}
                      className="min-h-[40px] min-w-[72px] px-4 rounded-xl bg-rose-500 text-white text-[14px] font-bold disabled:opacity-60"
                    >
                      {leaving === true ? '…' : 'Leave'}
                    </button>
                    <button disabled={leaving === true} onClick={() => setLeaving(false)} className="min-h-[40px] px-3 rounded-xl bg-[#1C1C21] text-zinc-200 text-[14px] font-semibold">
                      Stay
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </Sheet>
      )}
    </div>
  );
}
