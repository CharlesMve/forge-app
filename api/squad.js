// POST /api/squad: everything about who's in a squad. Starting one, joining, leaving,
// taking somebody out, letting them back in, co-owners, claiming one nobody runs, its
// name, and taking your place with you to another account. Phones only ever write their
// own entry (the database rules see to that): whatever touches anybody else's, or needs
// checking first, happens here.
//   { do: 'start', code, name, me }   { do: 'join' | 'back', code, me }   { do: 'leave', code }
//   { do: 'remove' | 'readmit', code, who }   { do: 'cohelp', code, who, on }
//   { do: 'claim', code }   { do: 'rename', code, name }
//   { do: 'move', token | from + key, codes, keep, counted }
// → { ok: true, ... } or { ok: false, why }
import { FieldValue } from 'firebase-admin/firestore';
import { admin, callerUid, paths } from './_lib/firebase.js';
import { sendJson } from './_lib/send.js';
import { isActiveMember, isRemoved, squadOwnerOf } from '../src/lib/squadPeople.js';
import { didOf, squadNameIn, squadTotal, tidySquadName } from '../src/lib/squads.js';
import { hasHouse, mergeHouse, openedBy, roomFor } from '../src/club/house.js';

const CODE = /^[^/.\u0000-\u001f]{1,24}$/; // (six letters and numbers, but the first squads picked their own)
const UID = /^[A-Za-z0-9_-]{2,128}$/;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const bad = (status, message) => Object.assign(new Error(message), { status });
const newCode = () => Array.from({ length: 6 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
// every workout somebody's done for the squad that's about to be off their own entry: this time, and any time before
const doneBy = (all, m) => all.reduce((n, x) => Math.max(n, Number(x.gone?.[m.uid]) || 0), 0) + didOf(m);
const sayName = (m) => String(m?.name || 'They').split(' ')[0];

// what an entry starts with. (The phone fills in the rest of it a moment later)
const entryOf = (code, uid, me) => ({
  uid,
  squadCode: code,
  name: String(me?.name || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 40) || 'Athlete',
  ...(/^[a-z0-9\-/[\]#. ]{1,80}$/i.test(String(me?.avatarColor || '')) ? { avatarColor: String(me.avatarColor) } : {}),
  lastActive: new Date().toISOString(),
});

export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'POST only' });
  try {
    const uid = await callerUid(req);
    const { db, auth } = admin();
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const what = String(body.do || '');
    const ref = (code, who) => db.doc(`${paths.members()}/${code}_${who}`);
    const inIt = (code) => db.collection(paths.members()).where('squadCode', '==', code);
    const codeOf = (v) => {
      const c = String(v || '').trim().toUpperCase();
      if (!CODE.test(c)) throw bad(400, 'bad code');
      return c;
    };
    // one thing at a time in a squad: two people claiming it, or taking the last bed, can't both get it
    const change = (code, fn) => db.runTransaction(async (tx) => fn(tx, (await tx.get(inIt(code))).docs.map((d) => d.data())));

    // Somebody goes: what's open in the Club, the workouts they did toward the rest, and its name stay with the squad.
    // true: that was the last one out
    const takeOut = (tx, code, who, all) => {
      const mine = all.find((m) => m.uid === who);
      if (!mine) return false;
      const rest = all.filter((m) => m.uid && m.uid !== who && !isRemoved(m));
      if (isRemoved(mine)) return false; // (taken out already: that stays written down)
      tx.delete(ref(code, who));
      if (!rest.length) return true;
      const to = rest.find((m) => m.uid === squadOwnerOf(rest)) || rest[0];
      const named = squadNameIn(all);
      tx.set(
        ref(code, to.uid),
        {
          house: mergeHouse(all.map((m) => m.house)),
          gone: { ...(mine.gone || {}), [who]: doneBy(all, mine) },
          ...(named && Number(mine.squadNameAt) === named.at ? { squadName: named.name, squadNameAt: named.at } : {}),
        },
        { merge: true }
      );
      return false;
    };
    // The last one out: the squad's gone, and what was on its wall with it (a plan somebody hasn't opened yet still waits for them)
    const close = async (code) => {
      const [left, said] = await Promise.all([inIt(code).get(), db.collection(paths.feed()).where('squadCode', '==', code).get()]);
      if (left.docs.some((d) => !isRemoved(d.data()))) return; // (somebody joined just now)
      const gone = [...left.docs, ...said.docs.filter((d) => d.data().type !== 'share')];
      for (let i = 0; i < gone.length; i += 400) {
        const batch = db.batch();
        gone.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    };

    if (what === 'start') {
      const title = tidySquadName(body.name);
      let code = body.code ? codeOf(body.code) : newCode();
      for (let i = 0; i < 6; i++) {
        const free = await change(code, (tx, all) => {
          if (all.length) return all.length === 1 && all[0].uid === uid && Number(all[0].ownerSince) > 0; // (asked twice: it's yours already)
          tx.set(ref(code, uid), { ...entryOf(code, uid, body.me), ownerSince: Date.now(), ...(title ? { squadName: title, squadNameAt: Date.now() } : {}) });
          return true;
        });
        if (free) return sendJson(res, 200, { ok: true, code, name: title });
        code = newCode();
      }
      throw bad(503, 'no code free');
    }

    if (what === 'move') {
      // from the account this phone was on before. Proof it's yours: you're still signed in to it, or you have its recovery code
      let from = '';
      if (body.token) {
        from = await auth.verifyIdToken(String(body.token)).then((d) => d.uid, () => '');
      } else if (UID.test(String(body.from || '')) && body.key) {
        const bare = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(-12);
        const old = await db.doc(paths.profile(String(body.from))).get();
        const key = old.exists ? bare(old.data().backup?.code) : '';
        if (key.length === 12 && key === bare(body.key)) from = String(body.from);
      }
      if (!from) return sendJson(res, 200, { ok: false, why: 'not-yours' });
      if (from === uid) return sendJson(res, 200, { ok: true, moved: [] });
      const moved = [];
      for (const code of [...new Set((Array.isArray(body.codes) ? body.codes : []).slice(0, 6).map(codeOf))]) {
        const keep = Array.isArray(body.keep) ? body.keep.includes(code) : true;
        const r = await change(code, (tx, all) => {
          const was = all.find((m) => m.uid === from);
          const mine = all.find((m) => m.uid === uid);
          if (!was) return mine ? 'here' : '';
          if (!keep) return takeOut(tx, code, from, all) ? 'last' : '';
          // (workouts that don't come along still count for the squad)
          const left = body.counted === false && didOf(was) ? { [from]: doneBy(all, was) } : {};
          const gone = { ...(was.gone || {}), ...(mine?.gone || {}), ...left };
          const extra = Object.keys(gone).length ? { gone } : {};
          if (!mine) tx.set(ref(code, uid), { ...was, ...extra, ...(body.counted === false ? { did: 0 } : {}), uid, lastActive: new Date().toISOString(), live: { active: false, updatedAt: Date.now() } });
          else
            tx.set(
              ref(code, uid),
              {
                house: mergeHouse([mine.house, was.house]),
                ...extra,
                ...(!isRemoved(was) && Number(was.ownerSince) > 0 && !(Number(mine.ownerSince) <= Number(was.ownerSince)) ? { ownerSince: was.ownerSince } : {}),
                ...(!isRemoved(was) && was.coOwner ? { coOwner: true } : {}),
                ...(Number(was.squadNameAt) > (Number(mine.squadNameAt) || 0) ? { squadName: was.squadName || '', squadNameAt: was.squadNameAt } : {}),
              },
              { merge: true }
            );
          tx.delete(ref(code, from));
          return 'here';
        });
        if (r === 'here') moved.push(code);
        if (r === 'last') await close(code);
      }
      // (that account's done with on this phone: it doesn't get its notifications any more)
      if (body.token) await db.doc(paths.push(from)).set({ subs: [] }, { merge: true }).catch(() => {});
      return sendJson(res, 200, { ok: true, moved });
    }

    const code = codeOf(body.code);

    // 'back': you're in it as far as your phone knows, but your entry's gone
    if (what === 'join' || what === 'back') {
      const r = await change(code, (tx, all) => {
        const mine = all.find((m) => m.uid === uid);
        if (isRemoved(mine)) return { ok: false, why: 'removed' };
        const name = squadNameIn(all)?.name || '';
        if (mine) return { ok: true, name };
        if (what === 'join' && !all.some((m) => !isRemoved(m))) return { ok: false, why: 'gone' }; // (everybody's left it, or there never was one)
        const others = all.filter((m) => !isRemoved(m) && isActiveMember(m, uid));
        // (a yard makes room)
        const kept = mergeHouse(all.map((m) => m.house));
        const house = { ...kept, ...openedBy(squadTotal(all), kept, code) };
        if (others.length >= roomFor(house)) return { ok: false, why: 'full', yard: hasHouse(house, 'yard') };
        tx.set(ref(code, uid), entryOf(code, uid, body.me));
        return { ok: true, name };
      });
      return sendJson(res, 200, r);
    }

    if (what === 'leave') {
      const last = await change(code, (tx, all) => takeOut(tx, code, uid, all));
      if (last) await close(code);
      return sendJson(res, 200, { ok: true });
    }

    if (what === 'claim') {
      const r = await change(code, (tx, all) => {
        const mine = all.find((m) => m.uid === uid);
        if (!mine || isRemoved(mine)) return { ok: false, why: 'not-in-it' };
        const has = squadOwnerOf(all.filter((m) => isActiveMember(m, uid)));
        if (has && has !== uid) return { ok: false, why: 'taken', by: sayName(all.find((m) => m.uid === has)) };
        tx.set(ref(code, uid), { ownerSince: Number(mine.ownerSince) || Date.now(), coOwner: FieldValue.delete() }, { merge: true });
        // (an owner who's been gone for months doesn't get it back by opening the app)
        all.filter((m) => m.uid !== uid && !isRemoved(m) && Number(m.ownerSince) > 0).forEach((m) => tx.set(ref(code, m.uid), { ownerSince: FieldValue.delete() }, { merge: true }));
        return { ok: true };
      });
      return sendJson(res, 200, r);
    }

    // ---- the rest is up to whoever runs it: the owner, and the people they've picked to help
    if (!['remove', 'readmit', 'cohelp', 'rename'].includes(what)) throw bad(400, 'unknown');
    const who = String(body.who || '');
    if (what !== 'rename' && (!UID.test(who) || who === uid)) throw bad(400, 'who?');
    const r = await change(code, (tx, all) => {
      const mine = all.find((m) => m.uid === uid);
      const them = all.find((m) => m.uid === who);
      if (!mine || isRemoved(mine)) return { ok: false, why: 'not-in-it' };
      const owner = squadOwnerOf(all.filter((m) => isActiveMember(m, uid)));
      const own = owner === uid;
      if (!own && (!mine.coOwner || what === 'cohelp')) return { ok: false, why: 'not-yours' };
      if (what === 'rename') {
        // (the latest one counts)
        tx.set(ref(code, uid), { squadName: tidySquadName(body.name), squadNameAt: Math.max(Date.now(), (squadNameIn(all)?.at || 0) + 1) }, { merge: true });
        return { ok: true };
      }
      if (!them) return what === 'cohelp' ? { ok: false, why: 'left' } : { ok: true };
      if (what === 'cohelp') {
        if (isRemoved(them)) return { ok: false, why: 'left' };
        tx.set(ref(code, who), { coOwner: body.on ? true : FieldValue.delete() }, { merge: true });
        return { ok: true };
      }
      if (what === 'remove') {
        // (a co-owner can't take out the owner, or another co-owner)
        if (!own && (who === owner || them.coOwner)) return { ok: false, why: 'not-yours' };
        tx.set(
          ref(code, who),
          { removed: true, removedAt: Date.now(), removedBy: uid, ownerSince: FieldValue.delete(), coOwner: FieldValue.delete(), live: { active: false, updatedAt: Date.now() } },
          { merge: true }
        );
        return { ok: true };
      }
      // let back in: they rejoin with the code like anyone else, and what they did the first time still counts
      if (!isRemoved(them)) return { ok: true };
      tx.set(ref(code, uid), { house: mergeHouse([mine.house, them.house]), gone: { ...(them.gone || {}), [who]: doneBy(all, them) } }, { merge: true });
      tx.delete(ref(code, who));
      return { ok: true };
    });
    return sendJson(res, 200, r);
  } catch (err) {
    return sendJson(res, err.status || 500, { error: err.message });
  }
}
