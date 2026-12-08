import { useState, useMemo } from 'react';
import {
  doc,
  addDoc,
  updateDoc,
  collection,
  arrayUnion,
  arrayRemove,
} from 'firebase/firestore';
import {
  Flame,
  Copy,
  Crown,
  Bell,
  LogOut,
} from 'lucide-react';
import { db, appId } from '../lib/firebase.js';
import { triggerHaptic } from '../lib/feedback.js';
import { generateSquadCode } from '../lib/utils.js';
import { AVATAR_COLORS } from '../constants.js';
import { useMounted } from '../hooks/useCountUp.js';
import { useSticky, HOUR, FOREVER } from '../hooks/useSticky.js';
import { DuelCard } from './DuelCard.jsx';
import { LiveTrainingCard } from './LiveTraining.jsx';

// ============================================================================
// TAB 4: SQUAD (PERMANENT CLOUD-SYNCED FRIEND COMPETITION)
// ============================================================================
export function SquadTab({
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
  duelStakes,
  onSaveStakes,
  livePeople = [],
  onCheer,
}) {
  const [joinCode, setJoinCode] = useSticky('squad-join-code', '', { ttl: HOUR });
  const [period, setPeriod] = useSticky('squad-period', 'week', { ttl: FOREVER }); // a preference
  const [confirmLeave, setConfirmLeave] = useState(false);

  const mounted = useMounted(150);
  const leaderboard = useMemo(() => {
    const list =
      squadMembers.length > 0
        ? [...squadMembers]
        : [
            {
              uid: user?.uid || 'me',
              name: profile.displayName || 'Athlete',
              avatarColor: profile.avatarColor,
              workoutsCountWeek: stats.uniqueWeekDays,
              workoutsCountMonth: stats.uniqueMonthDays,
              streak: stats.streak,
              prsWeek: stats.prsWeek,
            },
          ];

    if (list.length === 1 && demoRivalEnabled) {
      list.push({
        uid: 'demo-rival',
        name: 'Marcus (Demo)',
        avatarColor: 'bg-sky-400 text-zinc-950',
        workoutsCountWeek: 3,
        workoutsCountMonth: 11,
        streak: 10,
        prsWeek: 2,
      });
    }

    const key = period === 'week' ? 'workoutsCountWeek' : 'workoutsCountMonth';
    return list.sort((a, b) => (b[key] || 0) - (a[key] || 0));
  }, [squadMembers, demoRivalEnabled, user, profile, stats, period]);

  const sendNudge = async (customText = null) => {
    if (!user || !db || !profile.squadCode) {
      showToast('Create or join a Squad first');
      return;
    }
    addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'squad_feed'), {
      squadCode: profile.squadCode,
      uid: user.uid,
      userName: profile.displayName,
      type: 'nudge',
      title: 'Gym Nudge',
      summary: customText || `${profile.displayName} says: Time to hit the gym!`,
      createdAt: new Date().toISOString(),
      reactions: { fire: [], fist: [], trophy: [] },
    }).catch((err) => console.error('Nudge error:', err));
    showToast('Nudge sent!');
  };

  const toggleReaction = async (item, emojiKey) => {
    if (!user || !db) return;
    const cur = item.reactions?.[emojiKey] || [];
    const hasReacted = cur.includes(user.uid);
    const feedDoc = doc(db, 'artifacts', appId, 'public', 'data', 'squad_feed', item.id);
    triggerHaptic(6);
    // Atomic add/remove: two people reacting at once can't overwrite each other
    updateDoc(feedDoc, {
      [`reactions.${emojiKey}`]: hasReacted ? arrayRemove(user.uid) : arrayUnion(user.uid),
    }).catch(() => {});
  };

  return (
    <div className="flex flex-col">
      <header
        style={{ paddingTop: 'max(calc(env(safe-area-inset-top, 0px) + 12px), 18px)' }}
        className="sticky top-0 z-20 px-4 pb-3.5 glass-bar border-b border-white/[0.06] flex items-center justify-between"
      >
        <h1 className="text-[30px] font-extrabold tracking-tight text-zinc-50">Squad</h1>
        <span className="px-3 py-1.5 rounded-full text-xs font-semibold bg-[#131316] border border-white/[0.08] text-zinc-300 flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${isCloudSynced ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-500'}`} />
          {isCloudSynced ? 'Live Sync' : 'Local'}
        </span>
      </header>

      <div className="px-4 pt-4 space-y-4">
        {!profile.squadCode && (
          <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-100">Permanent Squad</h2>
                <p className="text-[13px] text-zinc-400">Link once — stays synced forever.</p>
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
                onClick={() => {
                  const clean = joinCode.trim().toUpperCase();
                  if (clean.length < 4) return;
                  updateProfile({ squadCode: clean });
                  setJoinCode('');
                  showToast(`Joined Squad ${clean}`);
                }}
                className="min-h-[48px] px-5 rounded-2xl bg-[#1C1C21] accent-text font-bold text-base"
              >
                Join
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
            stakes={duelStakes}
            onSaveStakes={onSaveStakes}
          />
        )}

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

          <div className="space-y-4">
            {leaderboard.map((m, idx) => {
              const val = period === 'week' ? m.workoutsCountWeek || 0 : m.workoutsCountMonth || 0;
              const max = Math.max(
                1,
                ...leaderboard.map((x) => (period === 'week' ? x.workoutsCountWeek || 0 : x.workoutsCountMonth || 0))
              );
              return (
                <div key={m.uid} className="space-y-2 forge-slide-in-left" style={{ animationDelay: `${120 + idx * 110}ms` }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`relative w-10 h-10 rounded-full font-bold text-sm flex items-center justify-center ${m.avatarColor || AVATAR_COLORS[0]}`}>
                        {idx === 0 && val > 0 && (
                          <Crown
                            className="forge-crown absolute -top-3.5 left-1/2 w-5 h-5 text-amber-400 fill-amber-400 drop-shadow"
                            aria-label="Leader"
                          />
                        )}
                        {(m.name || 'A').slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-base font-bold text-zinc-100">{m.name}</p>
                        <p className="text-[13px] text-zinc-400">{m.streak || 0} streak · {m.prsWeek || 0} PRs</p>
                      </div>
                    </div>
                    <span className="text-[24px] font-extrabold accent-text tabular-nums">{val}</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#1C1C21] overflow-hidden">
                    <div
                      className={`h-full rounded-full forge-bar-grow ${idx === 0 ? 'accent-bg' : 'bg-zinc-500'}`}
                      style={{ width: mounted ? `${Math.max(8, Math.round((val / max) * 100))}%` : '0%' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 1-Tap Hype / Trash-Talk Nudges */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => sendNudge(`${profile.displayName}: Get to the gym today! 💪`)}
            className="min-h-[48px] rounded-2xl bg-[#131316] border border-white/[0.07] text-sm font-semibold text-zinc-200 flex items-center justify-center gap-1.5 forge-tap forge-wiggle"
          >
            <Bell className="w-4 h-4 accent-text" /> Gym Nudge
          </button>
          <button
            onClick={() => sendNudge(`${profile.displayName}: Don't let me take the lead this week 👀`)}
            className="min-h-[48px] rounded-2xl bg-[#131316] border border-white/[0.07] text-sm font-semibold text-zinc-200 flex items-center justify-center gap-1.5 forge-tap forge-wiggle"
          >
            <Flame className="w-4 h-4 accent-text" /> Friendly Flex
          </button>
        </div>

        {/* Live Activity Feed */}
        <section className="space-y-3">
          <h3 className="text-base font-bold text-zinc-200 px-1">Activity Feed</h3>
          {squadFeed.length === 0 ? (
            <div className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-6 text-center text-sm text-zinc-400">
              Completed workouts and nudges appear here in real time.
            </div>
          ) : (
            squadFeed.map((item) => (
              <div key={item.id} className="rounded-[24px] bg-[#131316] border border-white/[0.07] p-4 space-y-2.5">
                <div className="flex justify-between text-[13px]">
                  <span className="font-bold text-zinc-200">{item.userName}</span>
                  <span className="text-zinc-400">{new Date(item.createdAt).toLocaleDateString()}</span>
                </div>
                <p className="text-base font-bold accent-text">{item.title}</p>
                <p className="text-sm text-zinc-300">{item.summary}</p>
                <div className="flex items-center gap-2 pt-1">
                  {[
                    { key: 'fire', emoji: '🔥' },
                    { key: 'fist', emoji: '💪' },
                    { key: 'trophy', emoji: '🏆' },
                  ].map(({ key, emoji }) => {
                    const list = item.reactions?.[key] || [];
                    const active = user && list.includes(user.uid);
                    return (
                      <button
                        key={key}
                        onClick={() => toggleReaction(item, key)}
                        className={`min-h-[38px] px-3 rounded-full text-sm flex items-center gap-1.5 forge-tap ${
                          active ? 'accent-muted-bg font-bold' : 'bg-[#1C1C21] text-zinc-300'
                        }`}
                      >
                        <span>{emoji}</span>
                        {list.length > 0 && <span>{list.length}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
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
                      updateProfile({ squadCode: '' });
                      setConfirmLeave(false);
                      showToast('Left Squad');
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
