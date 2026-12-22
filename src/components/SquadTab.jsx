// ============================================================================
// SQUAD: who's training, the league, trash talk, and what everyone's been up to
// ============================================================================
import { useState } from 'react';
import { Copy, Crown, LogOut, Users, MoreHorizontal, UserMinus, Undo2, Share, User, X } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { useSticky, HOUR } from '../hooks/useSticky.js';
import { LeagueCard, useStandings } from './LeagueCard.jsx';
import { LiveTrainingCard } from './LiveTraining.jsx';
import { TabHeader } from './TabHeader.jsx';
import { TrashTalkCard } from './squad/TrashTalkCard.jsx';
import { SQUAD_MAX } from '../lib/squad.js';
import { SquadFeed } from './squad/SquadFeed.jsx';
import { FaceIcon } from './FaceIcon.jsx';
import { Haptic } from './Haptic.jsx';
import { Sheet } from './Sheet.jsx';

// Who's in the squad, and (for its owner) removing people / handing it over
function SquadMembers({ me, members, ownerUid, removed = [], profile, onRemove, onReadmit, onClaim, onHandOver }) {
  const [open, setOpen] = useState(null); // uid whose actions are showing
  const [confirm, setConfirm] = useState(null); // { uid, what: 'remove' | 'owner' }
  const iOwn = Boolean(ownerUid && ownerUid === me);
  const rows = [
    ...members.filter((m) => m.uid === me),
    ...members.filter((m) => m.uid !== me).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))),
  ];
  if (!rows.some((m) => m.uid === me)) rows.unshift({ uid: me, name: profile.displayName || 'You', avatarColor: profile.avatarColor });
  const count = rows.length;
  const first = (n) => String(n || 'them').split(' ')[0];
  return (
    <div className="pt-3 border-t border-white/[0.06] space-y-2.5">
      <div className="flex items-center justify-between px-0.5">
        <p className="text-[16px] font-extrabold">Members</p>
        <span className={`text-[12.5px] font-bold px-2.5 py-1 rounded-full ${count >= SQUAD_MAX ? 'bg-amber-400/15 text-amber-400' : 'bg-[#1C1C21] text-zinc-400'}`}>
          {count >= SQUAD_MAX ? `Full · ${count}/${SQUAD_MAX}` : `${count}/${SQUAD_MAX}`}
        </span>
      </div>
      {!ownerUid && (
        <div className="rounded-2xl bg-[#1C1C21] p-3.5 flex items-center gap-3 forge-pop-in">
          <Crown className="w-5 h-5 text-amber-400 flex-shrink-0" />
          <p className="text-[13px] text-zinc-300 leading-snug flex-1">Nobody runs this squad yet. Claim it to manage who&apos;s in.</p>
          <button onClick={() => { triggerHaptic(10); onClaim(); }} className="min-h-[38px] px-3.5 rounded-xl accent-bg text-sm font-bold flex-shrink-0 forge-tap">
            Claim
          </button>
        </div>
      )}
      <div className="space-y-1.5">
        {rows.map((m) => {
          const isMe = m.uid === me;
          const owner = m.uid === ownerUid;
          const showing = open === m.uid;
          const asking = confirm && confirm.uid === m.uid ? confirm.what : null;
          return (
            <div key={m.uid} className="rounded-2xl bg-[#1C1C21] forge-pop-in">
              <div className="flex items-center gap-3 px-3 py-2.5">
                <FaceIcon uid={m.uid} name={m.name} color={m.avatarColor || 'bg-blue-500 text-white'} className="w-9 h-9 text-[12px]">
                  {owner && <Crown className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-4 h-4 text-amber-400 fill-amber-400" aria-label="Owner" />}
                </FaceIcon>
                <div className="min-w-0 flex-1">
                  <p className={`text-[15px] font-bold truncate ${isMe ? 'accent-text' : 'text-zinc-100'}`}>{isMe ? 'You' : m.name || 'Athlete'}</p>
                  <p className="text-[12.5px] text-zinc-400">{owner ? 'Owner' : 'Member'}</p>
                </div>
                {iOwn && !isMe && (
                  <button
                    onClick={() => {
                      triggerHaptic(6);
                      setConfirm(null);
                      setOpen(showing ? null : m.uid);
                    }}
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-400 forge-tap"
                    aria-label={`Manage ${first(m.name)}`}
                    aria-expanded={showing}
                  >
                    <MoreHorizontal className="w-5 h-5" />
                  </button>
                )}
              </div>
              {iOwn && !isMe && showing && (
                <div className="px-3 pb-3 forge-fade">
                  {!asking ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => setConfirm({ uid: m.uid, what: 'owner' })} className="min-h-[42px] rounded-xl bg-[#131316] text-[13.5px] font-semibold text-zinc-200 flex items-center justify-center gap-1.5 forge-tap">
                        <Crown className="w-4 h-4 text-amber-400" /> Make owner
                      </button>
                      <button onClick={() => setConfirm({ uid: m.uid, what: 'remove' })} className="min-h-[42px] rounded-xl bg-rose-500/10 text-[13.5px] font-bold text-rose-400 flex items-center justify-center gap-1.5 forge-tap">
                        <UserMinus className="w-4 h-4" /> Remove
                      </button>
                    </div>
                  ) : (
                    <div className={`rounded-xl px-3 py-2.5 flex items-center gap-2 ${asking === 'remove' ? 'bg-rose-500/10 border border-rose-500/20' : 'bg-[#131316]'}`}>
                      <span className={`text-[13px] font-semibold flex-1 leading-snug ${asking === 'remove' ? 'text-rose-400' : 'text-zinc-200'}`}>
                        {asking === 'remove' ? `Remove ${first(m.name)}? They can't rejoin unless you let them back.` : `Make ${first(m.name)} the owner? You'll be a member.`}
                      </span>
                      <button
                        onClick={() => {
                          triggerHaptic(12);
                          if (asking === 'remove') onRemove(m);
                          else onHandOver(m);
                          setConfirm(null);
                          setOpen(null);
                        }}
                        className={`min-h-[36px] px-3 rounded-lg text-[13px] font-bold flex-shrink-0 ${asking === 'remove' ? 'bg-rose-500 text-white' : 'accent-bg'}`}
                      >
                        {asking === 'remove' ? 'Remove' : 'Confirm'}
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
      {iOwn && removed.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[14px] font-bold text-zinc-400 px-0.5">Removed</p>
          {removed.map((m) => (
            <div key={m.uid} className="rounded-2xl border border-white/[0.06] px-3 py-2 flex items-center gap-3">
              <p className="text-[14px] font-semibold text-zinc-400 truncate flex-1">{m.name || 'Athlete'}</p>
              <button onClick={() => { triggerHaptic(8); onReadmit(m); }} className="min-h-[36px] px-3 rounded-xl bg-[#1C1C21] text-[13px] font-semibold accent-text flex items-center gap-1.5 forge-tap">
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
const invite = async (code, showToast) => {
  triggerHaptic(10);
  const text = `Join my squad on FORGE. The code is ${code}`;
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
    <section className="sq-join rounded-[26px] bg-[#131316] border border-white/[0.07] p-5 space-y-5 text-center">
      <div className="sq-faces" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={i === 2 ? 'you' : ''} style={{ animationDelay: `${Math.abs(i - 2) * 90}ms` }}>
            <User className="w-6 h-6" />
          </span>
        ))}
      </div>
      <div className="space-y-1.5">
        <h2 className="text-[24px] font-extrabold tracking-tight text-balance">Better with friends watching</h2>
        <p className="text-[15px] text-zinc-400 leading-relaxed text-pretty">Up to {SQUAD_MAX} of you: a weekly league, trash talk, and a clubhouse where your avatars live.</p>
      </div>
      <button onClick={() => { triggerHaptic(12); onCreate(); }} className="relative w-full min-h-[54px] rounded-2xl accent-bg font-extrabold text-[17px] forge-tap forge-shine">
        Start a squad
        <Haptic />
      </button>
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 8))}
          onKeyDown={(e) => e.key === 'Enter' && go()}
          placeholder="Got a code?"
          aria-label="Squad code"
          autoCapitalize="characters"
          autoCorrect="off"
          className="flex-1 min-w-0 bg-[#1C1C21] rounded-2xl px-4 py-3 text-base font-bold tracking-wider outline-none accent-focus placeholder:font-semibold placeholder:tracking-normal"
        />
        <button onClick={go} disabled={joining || code.trim().length < 4} className="min-h-[50px] px-6 rounded-2xl bg-[#1C1C21] accent-text font-bold text-base forge-tap disabled:opacity-40">
          {joining ? '…' : 'Join'}
        </button>
      </div>
    </section>
  );
}

export function SquadTab({
  onOpenSettings, onHelp, squad, profile, isCloudSynced, showToast, onStreak,
  stakes, onSetIdea, onPickPunishment, onCheer, talk, feed,
}) {
  const [manage, setManage] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { code, people, weekKey, livePeople, others, members, myUid } = squad;
  const alone = others.length === 0;
  const { me } = useStandings(people, weekKey);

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
              <span>
                <b className="tracking-wider">{code}</b>
              </span>
              <span aria-hidden="true">·</span>
              <span>{alone ? 'just you so far' : `${others.length + 1} of you`}</span>
            </>
          ) : (
            <span>Train together, sort of</span>
          )
        }
        compactExtra={!alone && me && !me.out ? `${['', '1st', '2nd', '3rd', '4th', '5th'][me.place]} · ${me.score}` : null}
        actions={code ? [{ icon: MoreHorizontal, label: 'Manage squad', onClick: () => setManage(true) }] : []}
      />

      <div className="px-4 pt-2 space-y-4">
        {!code && <JoinSquad onCreate={squad.create} onJoin={squad.join} />}

        {code && alone && (
          <section className="rounded-[26px] bg-[#131316] border border-white/[0.07] p-5 text-center space-y-4">
            <div>
              <p className="text-[14.5px] font-semibold text-zinc-400">Your squad code</p>
              <p className="sq-code accent-text mt-1">{code}</p>
            </div>
            <p className="text-[15px] text-zinc-400 leading-relaxed text-pretty">The league starts as soon as someone joins.</p>
            <button onClick={() => invite(code, showToast)} className="relative w-full min-h-[54px] rounded-2xl accent-bg font-extrabold text-[16.5px] flex items-center justify-center gap-2 forge-tap forge-shine">
              <Share className="w-5 h-5" /> Invite a friend
              <Haptic />
            </button>
          </section>
        )}

        <LiveTrainingCard people={livePeople} onCheer={onCheer} />

        {code && !alone && (
          <>
            <LeagueCard people={people} weekKey={weekKey} stakes={stakes} onSetIdea={onSetIdea} onPickPunishment={onPickPunishment} onStreak={onStreak} />
            <TrashTalkCard rivals={talk.rivals} buildContext={talk.buildContext} recentTids={talk.recentTids} limits={talk.limits} onSend={talk.onSend} hasSquad />
          </>
        )}

        {(code || feed.items.length > 0) && (
          <section className="space-y-3">
            <h2 className="text-[19px] font-extrabold tracking-tight px-1">Activity</h2>
            <SquadFeed items={feed.items} me={feed.me} people={feed.people} onReact={feed.onReact} highlightId={feed.highlightId} down={feed.down} />
          </section>
        )}
      </div>

      {manage && (
        <Sheet onClose={() => setManage(false)} label="Your squad" className="max-h-[90dvh] overflow-y-auto overscroll-contain p-5 pt-6 space-y-4">
          {(close) => (
            <>
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[14px] font-semibold text-zinc-400">Squad code</p>
                  <p className="text-[28px] leading-tight font-black tracking-[0.12em] accent-text">{code}</p>
                </div>
                <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => invite(code, showToast)} className="min-h-[50px] rounded-2xl accent-bg font-bold text-[15px] flex items-center justify-center gap-2 forge-tap">
                  <Share className="w-4 h-4" /> Invite
                </button>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(code);
                    showToast(`Copied ${code}`);
                  }}
                  className="min-h-[50px] rounded-2xl bg-[#1C1C21] font-bold text-[15px] flex items-center justify-center gap-2 forge-tap"
                >
                  <Copy className="w-4 h-4 accent-text" /> Copy code
                </button>
              </div>
              <SquadMembers
                me={myUid}
                members={members}
                ownerUid={squad.ownerUid}
                removed={squad.removed}
                profile={profile}
                onRemove={squad.remove}
                onReadmit={squad.readmit}
                onClaim={squad.claim}
                onHandOver={squad.handOver}
              />
              <div className="pt-2 border-t border-white/[0.06] text-center">
                {!leaving ? (
                  <button onClick={() => setLeaving(true)} className="min-h-[44px] text-[14.5px] font-semibold text-zinc-400 inline-flex items-center gap-1.5">
                    <LogOut className="w-4 h-4" /> Leave squad
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-2.5 bg-rose-500/10 border border-rose-500/20 pl-4 pr-2 py-2 rounded-2xl forge-pop-in">
                    <span className="text-[14px] text-rose-400 font-bold">Leave {code}?</span>
                    <button
                      onClick={() => {
                        squad.leave();
                        close();
                      }}
                      className="min-h-[40px] px-4 rounded-xl bg-rose-500 text-white text-[14px] font-bold"
                    >
                      Leave
                    </button>
                    <button onClick={() => setLeaving(false)} className="min-h-[40px] px-3 rounded-xl bg-[#1C1C21] text-zinc-200 text-[14px] font-semibold">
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
