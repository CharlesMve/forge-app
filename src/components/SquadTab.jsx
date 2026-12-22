import { useState, useMemo } from 'react';
import { Copy, Crown, LogOut, Users, MoreHorizontal, UserMinus, Undo2 } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { AVATAR_COLORS } from '../constants.js';
import { useMounted } from '../hooks/useCountUp.js';
import { useSticky, HOUR, FOREVER } from '../hooks/useSticky.js';
import { DuelCard } from './DuelCard.jsx';
import { LiveTrainingCard } from './LiveTraining.jsx';
import { TabHeader } from './TabHeader.jsx';
import { TrashTalkCard } from './squad/TrashTalkCard.jsx';
import { monthKeyOf, SQUAD_MAX } from '../lib/squad.js';
import { SquadFeed } from './squad/SquadFeed.jsx';
import { FaceIcon } from './FaceIcon.jsx';

// ============================================================================
// TAB 4: SQUAD (PERMANENT CLOUD-SYNCED FRIEND COMPETITION)
// ============================================================================
const RACE_PREVIEW = 5;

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
        <p className="text-[13px] font-bold uppercase tracking-wider text-zinc-400">Members</p>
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
          <p className="text-[12px] font-bold uppercase tracking-wider text-zinc-500 px-0.5">Removed</p>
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

export function SquadTab({
  onOpenSettings,
  onJoinSquad,
  onCreateSquad,
  onLeaveSquad,
  ownerUid = null,
  removedMembers = [],
  onRemoveMember,
  onReadmitMember,
  onClaimOwner,
  onHandOver,
  demoMembers = [],
  user,
  profile,
  stats,
  isCloudSynced,
  squadMembers,
  squadFeed,
  demoRivalEnabled,
  setDemoRivalEnabled,
  updateProfile,
  showToast,
  duelMe,
  duelOpponents = [],
  prevWeekKey,
  stakes = null,
  onSetIdea,
  onPickPunishment,
  livePeople = [],
  onCheer,
  talk,
  feed,
}) {
  const [joinCode, setJoinCode] = useSticky('squad-join-code', '', { ttl: HOUR });
  const [period, setPeriod] = useSticky('squad-period', 'week', { ttl: FOREVER }); // a preference
  const [confirmLeave, setConfirmLeave] = useState(false);

  const mounted = useMounted(150);
  const [raceAll, setRaceAll] = useState(false);
  const [joining, setJoining] = useState(false);
  const weekKey = duelMe?.duel?.weekKey;
  const leaderboard = useMemo(() => {
    const myUid = user?.uid || 'me';
    // You: always your live numbers (your own synced copy can lag a little)
    const meRow = {
      uid: myUid,
      name: profile.displayName || 'Athlete',
      avatarColor: profile.avatarColor,
      workoutsCountWeek: stats.uniqueWeekDays,
      workoutsCountMonth: stats.uniqueMonthDays,
      streak: stats.streak,
      prsWeek: stats.prsWeek,
      isMe: true,
    };
    const thisMonth = monthKeyOf();
    // Others: numbers from an older week/month (they haven't opened the app since) count as 0
    const others =
      squadMembers.length > 0
        ? squadMembers
            .filter((m) => m.uid !== myUid)
            .map((m) => ({
              ...m,
              workoutsCountWeek: !m.duelWeek || m.duelWeek === weekKey ? m.workoutsCountWeek || 0 : 0,
              workoutsCountMonth: !m.monthKey || m.monthKey === thisMonth ? m.workoutsCountMonth || 0 : 0,
              prsWeek: !m.duelWeek || m.duelWeek === weekKey ? m.prsWeek || 0 : 0,
            }))
        : demoMembers;
    const key = period === 'week' ? 'workoutsCountWeek' : 'workoutsCountMonth';
    const list = [meRow, ...others].sort((a, b) => (b[key] || 0) - (a[key] || 0) || (a.isMe ? -1 : b.isMe ? 1 : 0));
    // Ties share a rank
    let rank = 0;
    let prev = null;
    return list.map((m, i) => {
      const val = m[key] || 0;
      if (val !== prev) rank = i + 1;
      prev = val;
      return { ...m, val, rank };
    });
  }, [squadMembers, demoMembers, user, profile.displayName, profile.avatarColor, stats, period, weekKey]);
  const raceMax = Math.max(1, ...leaderboard.map((m) => m.val));
  const topVal = leaderboard[0]?.val || 0;
  // Big squads: top 5 (plus you, if you're further down) until "Show all"
  const raceRows =
    raceAll || leaderboard.length <= RACE_PREVIEW + 1
      ? leaderboard
      : leaderboard.filter((m, i) => i < RACE_PREVIEW || m.isMe);

  return (
    <div className="flex flex-col">
      <TabHeader
        onSettings={onOpenSettings}
        title="Squad"
        icon={Users}
        fx="squad"
        synced={isCloudSynced}
        eyebrow={
          profile.squadCode ? (
            <>
              <span>
                Squad <b className="font-mono tracking-wider">{profile.squadCode}</b>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {Math.max(1, squadMembers.length)} {Math.max(1, squadMembers.length) === 1 ? 'member' : 'members'}
              </span>
            </>
          ) : (
            <span>{demoRivalEnabled ? 'Demo squad · join a real one below' : 'No squad yet'}</span>
          )
        }
        compactExtra={
          duelMe && duelOpponents.length === 1 ? `⚔️ ${duelMe.duel.score}–${duelOpponents[0].duel.score}` : null
        }
      />

      <div className="px-4 pt-2 space-y-4">
        {!profile.squadCode && (
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-100">Permanent Squad</h2>
              </div>
              <button
                onClick={() => setDemoRivalEnabled(!demoRivalEnabled)}
                className="min-h-[40px] px-3 rounded-xl bg-[#1C1C21] text-xs font-semibold text-zinc-300"
              >
                {demoRivalEnabled ? 'Hide Demo' : 'Show Demo'}
              </button>
            </div>
            <button
              onClick={() => onCreateSquad()}
              className="w-full min-h-[50px] rounded-2xl accent-bg font-bold text-base forge-tap"
            >
              Create Your Squad
            </button>
            <div className="flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Enter 6-letter code"
                className="flex-1 min-w-0 bg-[#1C1C21] rounded-2xl px-4 py-3 text-base font-mono uppercase outline-none"
              />
              <button
                onClick={async () => {
                  const clean = joinCode.trim().toUpperCase();
                  if (clean.length < 4 || joining) return;
                  setJoining(true);
                  const ok = await onJoinSquad(clean);
                  setJoining(false);
                  if (ok) setJoinCode('');
                }}
                disabled={joining}
                className="min-h-[48px] px-5 rounded-2xl bg-[#1C1C21] accent-text font-bold text-base disabled:opacity-50"
              >
                {joining ? '…' : 'Join'}
              </button>
            </div>
          </div>
        )}

        {/* Live: squadmates training right now */}
        <LiveTrainingCard people={livePeople} onCheer={onCheer} />

        {/* Weekly Duel */}
        {duelMe && (
          <DuelCard
            me={duelMe}
            opponents={duelOpponents}
            prevWeekKey={prevWeekKey}
            stakes={stakes}
            onSetIdea={onSetIdea}
            onPickPunishment={onPickPunishment}
          />
        )}

        {/* Talk that Talk: nudges, flexes, taunts, roasts, hype */}
        <TrashTalkCard
          rivals={talk.rivals}
          buildContext={talk.buildContext}
          recentTids={talk.recentTids}
          limits={talk.limits}
          onSend={talk.onSend}
          hasSquad={talk.rivals.length > 0}
        />

        {/* Attendance Race */}
        <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Crown className="w-5 h-5 accent-text" /> Attendance Race
            </h2>
            <div className="flex bg-[#09090B] p-1 rounded-xl text-xs font-semibold">
              {['week', 'month'].map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`min-h-[34px] px-3 rounded-lg capitalize ${
                    period === p ? 'bg-[#1C1C21] accent-text' : 'text-zinc-400'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className={leaderboard.length > 3 ? 'space-y-3' : 'space-y-4'}>
            {raceRows.map((m, idx) => {
              const big = leaderboard.length > 3;
              const gap = raceRows[idx - 1] && m.rank - raceRows[idx - 1].rank > 1 && m.isMe && !raceAll;
              return (
                <div key={m.uid} className={`space-y-2 forge-slide-in-left ${gap ? 'pt-2 border-t border-white/[0.06]' : ''}`} style={{ animationDelay: `${120 + Math.min(idx, 6) * 80}ms` }}>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {big && <span className="w-5 text-center text-sm font-black text-zinc-500 tabular-nums flex-shrink-0">{m.rank}</span>}
                      <FaceIcon uid={m.uid} name={m.name} color={m.avatarColor || AVATAR_COLORS[0]} className={big ? 'w-9 h-9 text-[12px]' : 'w-10 h-10 text-sm'}>
                        {m.val === topVal && m.val > 0 && (
                          <Crown
                            className="forge-crown absolute -top-3.5 left-1/2 w-5 h-5 text-amber-400 fill-amber-400 drop-shadow"
                            aria-label="Leader"
                          />
                        )}
                      </FaceIcon>
                      <div className="min-w-0">
                        <p className={`${big ? 'text-[15px]' : 'text-base'} font-bold truncate ${m.isMe ? 'accent-text' : 'text-zinc-100'}`}>{m.isMe ? 'You' : m.name}</p>
                        <p className="text-[13px] text-zinc-400">{m.streak || 0} streak · {m.prsWeek || 0} PR{(m.prsWeek || 0) === 1 ? '' : 's'}</p>
                      </div>
                    </div>
                    <span className={`${big ? 'text-[20px]' : 'text-[24px]'} font-extrabold accent-text tabular-nums flex-shrink-0`}>{m.val}</span>
                  </div>
                  <div className={`${big ? 'h-2' : 'h-2.5'} rounded-full bg-[#1C1C21] overflow-hidden`}>
                    <div
                      className={`h-full rounded-full forge-bar-grow ${m.val === topVal && m.val > 0 ? 'accent-bg' : 'bg-zinc-500'}`}
                      style={{ width: mounted ? `${Math.max(8, Math.round((m.val / raceMax) * 100))}%` : '0%' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {leaderboard.length > RACE_PREVIEW + 1 && (
            <button onClick={() => setRaceAll(!raceAll)} className="forge-show-all forge-tap">
              {raceAll ? 'Show less' : `Show all ${leaderboard.length}`}
            </button>
          )}
        </section>

        {/* Live Activity Feed */}
        <section className="space-y-3">
          <h3 className="text-[17px] font-extrabold text-zinc-100 px-1 flex items-center gap-2">
            <span aria-hidden="true">📡</span> Activity
          </h3>
          <SquadFeed items={feed.items} me={feed.me} people={feed.people} onReact={feed.onReact} highlightId={feed.highlightId} down={feed.down} />
        </section>

        {/* Permanent Squad Code Card */}
        {profile.squadCode && (
          <section className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[13px] font-semibold text-zinc-400">Permanent Squad Code</p>
                <p className="text-xl font-extrabold font-mono accent-text tracking-wider mt-0.5">{profile.squadCode}</p>
              </div>
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(profile.squadCode);
                  showToast(`Copied invite code ${profile.squadCode}`);
                }}
                className="min-h-[44px] px-4 rounded-2xl bg-[#1C1C21] text-zinc-100 text-sm font-bold flex items-center gap-1.5"
              >
                <Copy className="w-4 h-4 accent-text" /> Copy
              </button>
            </div>
            <SquadMembers
              me={user?.uid || 'me'}
              members={squadMembers}
              ownerUid={ownerUid}
              removed={removedMembers}
              profile={profile}
              onRemove={onRemoveMember}
              onReadmit={onReadmitMember}
              onClaim={onClaimOwner}
              onHandOver={onHandOver}
            />
            <div className="pt-2 border-t border-white/[0.06] text-center">
              {!confirmLeave ? (
                <button
                  onClick={() => setConfirmLeave(true)}
                  className="min-h-[44px] text-sm text-zinc-400 hover:text-rose-400 inline-flex items-center gap-1.5"
                >
                  <LogOut className="w-4 h-4" /> Leave Squad
                </button>
              ) : (
                <div className="inline-flex items-center gap-2.5 bg-rose-500/10 border border-rose-500/20 px-4 py-2 rounded-2xl">
                  <span className="text-sm text-rose-400 font-semibold">Leave {profile.squadCode}?</span>
                  <button
                    onClick={() => {
                      onLeaveSquad();
                      setConfirmLeave(false);
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-rose-500 text-white text-sm font-bold"
                  >
                    Leave
                  </button>
                  <button
                    onClick={() => setConfirmLeave(false)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#1C1C21] text-zinc-200 text-sm"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
