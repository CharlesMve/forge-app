import { useState, useMemo } from 'react';
import { Copy, Crown, LogOut, Users } from 'lucide-react';
import { generateSquadCode } from '../lib/utils.js';
import { AVATAR_COLORS } from '../constants.js';
import { useMounted } from '../hooks/useCountUp.js';
import { useSticky, HOUR, FOREVER } from '../hooks/useSticky.js';
import { DuelCard } from './DuelCard.jsx';
import { LiveTrainingCard } from './LiveTraining.jsx';
import { TabHeader } from './TabHeader.jsx';
import { TrashTalkCard } from './squad/TrashTalkCard.jsx';
import { monthKeyOf } from '../lib/squad.js';
import { SquadFeed } from './squad/SquadFeed.jsx';

// ============================================================================
// TAB 4: SQUAD (PERMANENT CLOUD-SYNCED FRIEND COMPETITION)
// ============================================================================
const RACE_PREVIEW = 5;

export function SquadTab({
  onOpenSettings,
  onJoinSquad,
  onLeaveSquad,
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
              onClick={() => {
                const c = generateSquadCode();
                updateProfile({ squadCode: c });
                showToast(`Permanent Squad ${c} created`);
              }}
              className="w-full min-h-[50px] rounded-2xl accent-bg font-bold text-base forge-tap"
            >
              Create Your Squad
            </button>
            <div className="flex gap-2">
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Enter 6-letter code"
                className="flex-1 bg-[#1C1C21] rounded-2xl px-4 py-3 text-base font-mono uppercase outline-none"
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
                      <div className={`relative ${big ? 'w-9 h-9 text-[12px]' : 'w-10 h-10 text-sm'} rounded-full font-bold flex items-center justify-center flex-shrink-0 ${m.avatarColor || AVATAR_COLORS[0]}`}>
                        {m.val === topVal && m.val > 0 && (
                          <Crown
                            className="forge-crown absolute -top-3.5 left-1/2 w-5 h-5 text-amber-400 fill-amber-400 drop-shadow"
                            aria-label="Leader"
                          />
                        )}
                        {(m.name || 'A').slice(0, 2).toUpperCase()}
                      </div>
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
          <SquadFeed items={feed.items} me={feed.me} people={feed.people} onReact={feed.onReact} highlightId={feed.highlightId} />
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
