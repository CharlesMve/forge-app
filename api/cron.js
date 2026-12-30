// GET /api/cron: runs once an hour (vercel.json). Sends the few scheduled
// pushes: one daily reminder (which also covers a streak on the line and the
// league week's last day), Monday's league result, the end of a season, and the
// monthly recap. Each goes out at most once per day/week/month per person, in
// their own time zone. It also clears squad activity older than 30 days,
// and gym pictures older than 14.
import { admin, APP_ID, paths, squadMembers, squadsIn, squadsOf } from './_lib/firebase.js';
import { sendToUser, sendJson, localParts, toMinutes } from './_lib/send.js';
import { buildNotification, DEFAULT_NOTIFY_PREFS } from '../src/lib/notifyContent.js';
import { weekKeyFor, shiftDate } from './_lib/dates.js';
import { leaguePerson, placeWeek, weekVerdict, pointsPerWorkout, seasonOf, seasonName, SEASONS_FROM } from '../src/lib/league.js';
import { payOf, seasonPlaces } from '../src/lib/hardware.js';
import { autoFinishPass } from './_lib/autofinish.js';
import { sweepPics } from './pic.js';

const FEED_DAYS = 30;
// Old activity goes for good (a few hundred at a time; the next hour gets the rest)
async function sweepFeed(db) {
  const before = new Date(Date.now() - FEED_DAYS * 86400000).toISOString();
  const old = await db.collection(paths.feed()).where('createdAt', '<', before).limit(300).get();
  if (old.empty) return 0;
  const batch = db.batch();
  old.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  return old.size;
}

export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.authorization || '';
  const key = (req.query && req.query.key) || '';
  if (!secret || (auth !== `Bearer ${secret}` && key !== secret)) return sendJson(res, 401, { error: 'unauthorized' });

  try {
    const { db } = admin();
    // Workouts left running with the app closed: finish them first (so today's reminder knows)
    const autoLog = await autoFinishPass().catch((e) => [{ kind: 'autoFinished', error: e.message }]);
    const swept = await sweepFeed(db).catch(() => 0);
    const pics = await sweepPics(db).catch(() => 0);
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

      // the squads they're in, the open one first, with who's in each
      const squads = data.squads?.length || data.squadCode ? squadsIn(data) : await squadsOf(uid);
      const rooms = [];
      for (const { code, name } of squads) {
        const members = await membersOf(code);
        const me = members.find((m) => m.uid === uid && !m.removed);
        // People who left, were removed, or have been gone 45+ days don't count
        const rivals = members.filter((m) => m.uid && m.uid !== uid && !m.removed && (!m.lastActive || Date.now() - new Date(m.lastActive).getTime() < 45 * 86400000));
        rooms.push({ code, name, rivals, people: me ? [me, ...rivals].map((m) => ({ ...leaguePerson(m, weekKey), isMe: m.uid === uid })) : [] });
      }
      const { rivals, people } = rooms[0] || { rivals: [], people: [] };
      const rival = rivals.length === 1 ? rivals[0] : null;
      const standing = placeWeek(people, weekKey);
      const mineNow = standing.find((r) => r.isMe);
      // The person to beat: whoever's in front, or the runner-up if that's you
      const toBeat = standing.find((r) => !r.isMe && !r.out) || null;

      // Monday morning: how last week's league ended, in every squad they're in
      if (prefs.duel !== false && local.weekday === 0 && local.minutes >= 8 * 60 && sent.duelWeek !== weekKey) {
        const season = seasonOf(prevWeek);
        const seasonDone = season !== seasonOf(weekKey) && season >= SEASONS_FROM && sent.season !== season;
        const many = rooms.filter((r) => r.rivals.length).length > 1;
        const paid = {}; // (a win pays once, however many squads it's in)
        let held = false; // quiet hours: the lot of it waits
        for (const room of rooms) {
          if (!room.rivals.length || held) continue;
          const squad = many ? room.name || room.code : '';
          const rows = placeWeek(room.people, prevWeek);
          const verdict = weekVerdict(rows);
          const row = rows.find((r) => r.isMe);
          if (verdict && row && !row.out) {
            const won = verdict.winners.some((r) => r.isMe);
            const lost = verdict.losers.some((r) => r.isMe);
            const kind = won ? (verdict.tied ? 'duelTie' : 'duelWin') : lost ? 'duelLoss' : 'duelMid';
            const inIt = rows.filter((r) => !r.out);
            const other = won ? inIt.find((r) => !r.isMe) : verdict.winners[0];
            await fire(
              kind,
              { mine: row.score, theirs: other.score, rivalName: other.name, place: row.place, size: inIt.length, pts: row.pts, pay: won && !paid.week ? payOf(prevWeek) : 0, squad, id: room.code },
              'duelWeek',
              weekKey
            );
            if (!marks.duelWeek) {
              held = true;
              continue;
            }
            if (won) paid.week = true;
          }
          // ...and if that was the month's last week, the season
          if (!seasonDone) continue;
          const places = seasonPlaces(room.people, season, weekKey); // { uid: [place, of, points, tied] }
          const mine = places[uid];
          const champ = room.people.find((p) => p.uid !== uid && places[p.uid]?.[0] === 1);
          if (mine?.[0] === 1) {
            await fire('seasonWin', { season: seasonName(season), pts: mine[2], pay: paid.season ? 0 : payOf(season), rivalName: champ?.name, squad, id: room.code }, 'season', season);
            paid.season = true;
          } else if (champ) await fire('seasonOver', { season: seasonName(season), theirs: places[champ.uid][2], mine: mine?.[2], rivalName: champ.name, squad, id: room.code }, 'season', season);
        }
        // nothing to report (a new squad, on a break): stay quiet, and don't look again until next week
        if (!held && rooms.some((r) => r.rivals.length)) {
          marks.duelWeek = weekKey;
          if (seasonDone) marks.season = season;
        }
      }

      // The one daily reminder (only if you haven't trained yet today). On the
      // weekend it warns about a streak that needs saving; on Sunday it's the
      // league week's last day. Never while you're on a break.
      const remindAt = toMinutes(prefs.reminderTime, 17 * 60 + 30);
      const onBreak = s.pausedUntil && String(s.pausedUntil) >= local.date;
      if (prefs.reminder !== false && !trainedToday && !onBreak && sent.reminder !== local.date && local.minutes >= remindAt && local.minutes < remindAt + 180) {
        const trainedToday2 = (m) => m.lastWorkoutAt && localParts(data.tz, new Date(m.lastWorkoutAt)).date === local.date;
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
            rivalName: toBeat?.name,
            duel: toBeat && mineNow && !mineNow.out ? { mine: mineNow.score, theirs: toBeat.score } : null,
            ppw: pointsPerWorkout(goal),
            week: thisWeek,
            goal,
            streak,
            need,
            streakRisk: streak >= 2 && restLeft === 0,
            lastDuelDay: local.weekday === 6 && Boolean(toBeat),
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
    return sendJson(res, 200, { users: docs.length, swept, pics, log: [...autoLog, ...log] });
  } catch (err) {
    return sendJson(res, err.status || 500, { error: err.message });
  }
}
