// GET /api/cron: runs once an hour (vercel.json). Sends the few scheduled
// pushes: one daily reminder (which also covers a streak on the line and the
// duel's last day), Monday's duel result, and the monthly recap. Each goes out
// at most once per day/week/month per person, in their own time zone.
import { admin, APP_ID, squadMembers, squadOf } from './_lib/firebase.js';
import { sendToUser, sendJson, localParts, toMinutes } from './_lib/send.js';
import { buildNotification, DEFAULT_NOTIFY_PREFS } from '../src/lib/notifyContent.js';
import { pointsPerWorkoutFor, weekKeyFor, shiftDate, record } from './_lib/dates.js';
import { autoFinishPass } from './_lib/autofinish.js';

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.authorization || '';
  const key = (req.query && req.query.key) || '';
  if (!secret || (auth !== `Bearer ${secret}` && key !== secret)) return sendJson(res, 401, { error: 'unauthorized' });

  try {
    const { db } = admin();
    // Workouts left running with the app closed: finish them first (so today's reminder knows)
    const autoLog = await autoFinishPass().catch((e) => [{ kind: 'autoFinished', error: e.message }]);
    const snap = await db.collectionGroup('push').get();
    const docs = snap.docs.filter((d) => d.ref.path.startsWith(`artifacts/${APP_ID}/users/`) && d.id === 'main');
    const squadCache = {};
    const membersOf = async (code) => {
      if (!code) return [];
      if (!squadCache[code]) squadCache[code] = squadMembers(code);
      return squadCache[code];
    };
    const log = [];

    for (const d of docs) {
      const data = d.data();
      if (!Array.isArray(data.subs) || data.subs.length === 0) continue;
      const uid = d.ref.parent.parent.id;
      const prefs = { ...DEFAULT_NOTIFY_PREFS, ...(data.prefs || {}) };
      const s = data.summary || {};
      const sent = data.sent || {};
      const local = localParts(data.tz);
      const weekKey = weekKeyFor(local);
      const prevWeek = shiftDate(weekKey, -7);
      const monthKey = `${local.year}-${String(local.month).padStart(2, '0')}`;
      const trainedToday = s.lastWorkoutAt && localParts(data.tz, new Date(s.lastWorkoutAt)).date === local.date;
      const thisWeek = s.weekKey === weekKey ? Number(s.week) || 0 : 0;
      const goal = Number(s.goal) || 5;
      const marks = {};
      const fire = async (kind, payload, markKey, markValue) => {
        const r = await sendToUser(uid, buildNotification(kind, payload), { pushDoc: data });
        // Quiet hours: try again next hour instead of marking it done
        if (r.why !== 'quiet-hours') marks[markKey] = markValue;
        log.push({ uid: uid.slice(0, 6), kind, ...r });
      };

      const members = await membersOf(data.squadCode || (await squadOf(uid)));
      const me = members.find((m) => m.uid === uid && !m.removed);
      // People who left, were removed, or have been gone 45+ days don't count
      const rivals = members.filter((m) => m.uid && m.uid !== uid && !m.removed && (!m.lastActive || Date.now() - new Date(m.lastActive).getTime() < 45 * 86400000));
      const rival = rivals.length === 1 ? rivals[0] : null;
      const scoreOf = (m, wk) => (m ? (m.duelWeek === wk ? Math.round(m.duel?.score || 0) : m.duelHistory?.[wk]) : undefined);
      // In a bigger squad, the person to beat: the leader, or the runner-up if that's you
      const toBeat = (wk) => {
        if (rival) return rival;
        const ranked = [...rivals].sort((a, b) => (scoreOf(b, wk) || 0) - (scoreOf(a, wk) || 0));
        return ranked[0] || null;
      };

      // Monday morning: last week's duel result
      if (prefs.duel !== false && local.weekday === 0 && local.minutes >= 8 * 60 && sent.duelWeek !== weekKey && rivals.length) {
        const mine = scoreOf(me, prevWeek);
        const board = rivals.map((r) => ({ name: r.name, score: scoreOf(r, prevWeek) })).filter((x) => x.score !== undefined);
        const hasStakes = Boolean(me?.stakesIdeas?.[prevWeek] || rivals.some((r) => r.stakesIdeas?.[prevWeek]));
        if (mine !== undefined && board.length) {
          if (rival) {
            const theirs = board[0].score;
            const kind = mine > theirs ? 'duelWin' : mine < theirs ? 'duelLoss' : 'duelTie';
            const r = record(me?.duelHistory, rival.duelHistory, weekKey);
            await fire(kind, { mine, theirs, rivalName: rival.name, hasStakes, record: `${r.w}–${r.l}${r.t ? `–${r.t}` : ''}` }, 'duelWeek', weekKey);
          } else {
            const all = [{ name: '', score: mine, me: true }, ...board].sort((x, y) => y.score - x.score || (x.me ? -1 : 1));
            const best = all[0].score;
            const leaders = all.filter((x) => x.score === best);
            const place = all.findIndex((x) => x.score === mine) + 1;
            const kind = mine === best ? (leaders.length === 1 ? 'duelWin' : 'duelTie') : 'duelLoss';
            const other = kind === 'duelLoss' ? leaders[0] : all.find((x) => !x.me);
            await fire(kind, { mine, theirs: other.score, rivalName: other.name, hasStakes, place, size: all.length }, 'duelWeek', weekKey);
          }
        } else {
          marks.duelWeek = weekKey; // nothing to report (new squad); stay quiet
        }
      }

      // The one daily reminder (only if you haven't trained yet today). On the
      // weekend it warns about a streak that needs saving; on Sunday it's the
      // duel's last day.
      const remindAt = toMinutes(prefs.reminderTime, 17 * 60 + 30);
      if (prefs.reminder !== false && !trainedToday && sent.reminder !== local.date && local.minutes >= remindAt && local.minutes < remindAt + 180) {
        const trainedToday2 = (m) => m.lastWorkoutAt && localParts(data.tz, new Date(m.lastWorkoutAt)).date === local.date;
        const target = toBeat(weekKey);
        const trainedRival = rival ? (trainedToday2(rival) ? rival : null) : rivals.find(trainedToday2) || null;
        const need = goal - thisWeek;
        const streak = Number(s.streak) || 0;
        // Streak on the line: this week's rest days are all used up, so skipping today resets it
        const weekDays = s.weekKey === weekKey && Array.isArray(s.weekDays) ? s.weekDays : [];
        let restUsed = 0;
        for (let i = 0; i < local.weekday; i++) if (!weekDays.includes(shiftDate(weekKey, i))) restUsed++;
        const restLeft = 7 - Math.min(7, Math.max(1, goal)) - restUsed;
        await fire(
          'reminder',
          {
            nextDay: s.nextDay || 'Your workout',
            rivalTrained: Boolean(trainedRival),
            trainedName: trainedRival?.name,
            rivalName: target?.name,
            duel: target ? { mine: scoreOf(me, weekKey) || 0, theirs: scoreOf(target, weekKey) || 0 } : null,
            ppw: pointsPerWorkoutFor(goal),
            week: thisWeek,
            goal,
            streak,
            need,
            streakRisk: streak >= 2 && restLeft === 0,
            lastDuelDay: local.weekday === 6 && Boolean(target),
          },
          'reminder',
          local.date
        );
      }

      // 1st–3rd of the month: last month's recap is ready
      if (prefs.recap !== false && local.day <= 3 && local.minutes >= 10 * 60 && sent.recap !== monthKey && s.lastMonth && s.lastMonth.sessions > 0) {
        await fire('recap', { month: s.lastMonth.name, sessions: s.lastMonth.sessions, prs: s.lastMonth.prs, rival: rivals.length > 0 }, 'recap', monthKey);
      }

      if (Object.keys(marks).length) await d.ref.set({ sent: { ...sent, ...marks } }, { merge: true });
    }
    return sendJson(res, 200, { users: docs.length, log: [...autoLog, ...log] });
  } catch (err) {
    return sendJson(res, err.status || 500, { error: err.message });
  }
}
