// ============================================================================
// THE YARD AND THE THINGS THE SQUAD CAN GET FOR THE CLUB, on screen: the lock on
// the greyed-out yard, the page every one of them has (what it is, how far along
// it is, who's in, and how much you're putting in), the Club tab in Customize,
// and the little staged scenes in both (your own avatar using the thing, drawn
// by the same engine as the house). ClubView owns one of these.
// ============================================================================
import { CHIP_MIN, HOUSE, HOUSE_BY, aThing, chipAmounts, chipLeft, chipTotal, chippers, houseBlock, housePrice, houseSet, hasHouse, theThing, SQUAD_ROOM } from './house.js';
import { PLATE_SVG } from './plateIcon.js';
import { flyCoins, bump } from './coinFx.js';
import { triggerHaptic, playCoin, playTone } from '../lib/feedback.js';

const svg = (inner, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24">${inner}</svg>`;
const LOCK = '<rect width="16" height="11" x="4" y="11" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>';
const CHECK = '<path d="m5 12.5 4.5 4.5L19 7.5"/>';
const X_ICON = '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>';
const GIVES = {
  wave: '<path d="M2 8c1.7 0 1.7 1.6 3.4 1.6S7 8 8.7 8s1.7 1.6 3.4 1.6S13.8 8 15.4 8s1.7 1.6 3.4 1.6S20.4 8 22 8"/><path d="M2 14.5c1.7 0 1.7 1.6 3.4 1.6S7 14.5 8.7 14.5s1.7 1.6 3.4 1.6 1.7-1.6 3.3-1.6 1.7 1.6 3.4 1.6 1.6-1.6 3.2-1.6"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4.5c4-2 7 2 13.5 0v9c-6.5 2-9.5-2-13.5 0"/>',
  tent: '<path d="M12 4 2.5 20h19z"/><path d="M12 11.5 7.5 20"/><path d="M12 11.5 16.5 20"/>',
};
const MINUS = '<path d="M5 12h14"/>';
const PLUS = '<path d="M5 12h14"/><path d="M12 5v14"/>';
const fmtN = (n) => Math.round(n).toLocaleString('en-US');
const esc = (t) => String(t || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// what this phone has already watched arrive, for each squad
const SEEN_KEY = 'forge_house_seen_v1';
// ...and how much everybody had put in, the last time you looked
const CHIPS_KEY = 'forge_chips_seen_v1';
const readSeen = (key = SEEN_KEY) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    return {};
  }
};
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export class HouseUI {
  constructor(view) {
    this.v = view;
    this.have = {};
    this.chips = {}; // what everybody's put in: { id: { who: { n, at, name, u } } }
    this.people = {}; // whose face goes with it: { account: { name, face, hex } }
    this.amt = 0; // how much you're about to put in
    this.hold = false; // (the tour's on: nothing new turns up until it's over)
    this.scope = null; // whose house this is (a squad's code, or 'me')
    this.pick = null;
    this.waiting = []; // bought while Customize was open: they come down once it's closed
    this.st = null;
    this.perWorkout = 60;
  }

  // ---------------------------------------------------------------- the pieces on the page
  build() {
    const { v } = this;
    const b = document.createElement('button');
    b.className = 'ylock';
    b.hidden = true;
    b.innerHTML = `<span class="yl-disc"><i></i>${svg(LOCK)}</span><span class="yl-price">${PLATE_SVG}<b></b></span>`;
    v.worldEl.querySelector('.zones').before(b);
    b.addEventListener('click', () => this.openPop('yard'));
    this.lockEl = b;
    this.fillLock();

    // the stage in Customize, where your avatar is on the other tabs
    const box = v.sheetRoot.querySelector('.studio');
    const s = document.createElement('div');
    s.className = 'hstage';
    s.innerHTML = '<canvas></canvas><div class="hs-cap"><b></b><span></span></div>';
    box.append(s);
    this.capEl = s.querySelector('.hs-cap');
    this.stageC = s.querySelector('canvas');

    const p = document.createElement('section');
    p.className = 'ypop';
    p.setAttribute('role', 'dialog');
    p.setAttribute('aria-modal', 'true');
    p.innerHTML = `
      <div class="yp-view"><canvas></canvas><button class="yp-x cglass" aria-label="Close">${svg(X_ICON)}</button></div>
      <div class="yp-body">
        <h2></h2>
        <p class="yp-lead"></p>
        <div class="yp-prog">
          <p class="yp-nums"><b></b><span></span></p>
          <div class="yp-bar"><i></i><u></u></div>
          <div class="yp-who"></div>
        </div>
        <ul></ul>
        <p class="yp-more"></p>
      </div>
      <div class="yp-foot">
        <div class="yp-amts" role="group" aria-label="How much"></div>
        <div class="yp-row">
          <button class="yp-st" data-d="-1" aria-label="Less">${svg(MINUS)}</button>
          <button class="yp-go"><span class="yp-l"></span><span class="bb-p">${PLATE_SVG}<b></b></span></button>
          <button class="yp-st" data-d="1" aria-label="More">${svg(PLUS)}</button>
        </div>
        <p class="yp-bal"></p>
      </div>`;
    const veil = document.createElement('div');
    veil.className = 'yveil';
    v.sheetRoot.append(veil, p);
    this.pop = p;
    this.veil = veil;
    this.popId = 'yard';
    veil.addEventListener('click', () => this.closePop());
    p.querySelector('.yp-x').addEventListener('click', () => this.closePop());
    p.querySelector('.yp-go').addEventListener('click', () => this.putIn());
    p.querySelector('.yp-amts').addEventListener('click', (e) => {
      const q = e.target.closest('button');
      if (q) this.setAmt(Number(q.dataset.n), true);
    });
    // less and more: a tap is one step, holding it keeps going
    for (const st of p.querySelectorAll('.yp-st')) {
      let t = 0;
      const stop = () => clearTimeout(t);
      const step = (wait) => {
        this.nudge(Number(st.dataset.d));
        t = setTimeout(() => step(70), wait);
      };
      st.addEventListener('pointerdown', (e) => {
        if (e.button) return;
        stop();
        step(420);
      });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) st.addEventListener(ev, stop);
      st.addEventListener('click', (e) => e.detail === 0 && this.nudge(Number(st.dataset.d))); // (a keyboard)
    }
    p.addEventListener('keydown', (e) => e.key === 'Escape' && this.closePop());
  }

  get locked() {
    return !hasHouse(this.have, 'yard');
  }

  // how far to the right you can look. The yard's edge while it's locked: enough of it to wonder what's there
  camMax() {
    const { WORLD } = this.v.E;
    const { viewW } = this.v;
    return this.locked ? Math.min(WORLD.X1 - viewW, 540 + Math.min(102, viewW * 0.58) - viewW) : WORLD.X1 - viewW;
  }

  // pulling past that: it gives a little, less and less, and lets go when you do
  stretch(x) {
    const m = this.camMax();
    if (!this.locked || x <= m) return x;
    const give = Math.min(58, this.v.viewW * 0.36);
    return m + give * (1 - Math.exp(-(x - m) / (give * 1.7)));
  }

  // ---------------------------------------------------------------- what the squad has
  // have: { id: { by, name, at } }. perWorkout: what a workout pays you these days (for "about 4 more workouts")
  // me: which of the squad this phone belongs to; who: the name your Plates go under (see chipperId). chips, people: see above
  setHouse(have, { perWorkout, me, who, chips = {}, people = {}, scope = 'me' } = {}) {
    const { club } = this.v;
    const was = houseSet(this.have);
    const now = houseSet(have || {});
    this.have = have || {};
    if (perWorkout) this.perWorkout = perWorkout;
    if (me) this.me = me;
    if (who) this.who = who;
    this.people = people;
    const news = JSON.stringify(chips) !== JSON.stringify(this.chips) || scope !== this.scope;
    this.chips = chips;
    if (news) {
      this.fillLock();
      this.tellChips(scope);
    }
    this.v.worldEl.classList.toggle('yard-shut', this.locked);
    if (scope !== this.scope) {
      // opening the Club, or a different squad: whatever's new since this phone last looked still gets its moment
      // (a long list doesn't: then it's only the yard, or nothing)
      this.scope = scope;
      const seen = new Set(readSeen()[scope] || []);
      let fresh = [...now].filter((id) => !seen.has(id));
      if (fresh.length > 3) fresh = fresh.filter((id) => id === 'yard');
      this.waiting = fresh;
      club.setHave(new Set([...now].filter((id) => !fresh.includes(id))), { quiet: true });
      this.keepSeen([...now].filter((id) => !fresh.includes(id)));
      this.v.camX = Math.min(this.v.camX, this.camMax());
      this.refresh();
      this.settle();
      return;
    }
    const fresh = [...now].filter((id) => !was.has(id));
    const gone = [...was].filter((id) => !now.has(id));
    if (!fresh.length && !gone.length) {
      if (news) this.refresh();
      return;
    }
    if (gone.length || fresh.length > 2) {
      // (the test page putting everything back, or everything at once)
      this.waiting = [];
      club.setHave(now, { quiet: true });
      this.keepSeen([...now]);
      if (this.st) this.dress(this.st.id);
      this.v.camTarget = null;
      this.v.camX = Math.min(this.v.camX, this.camMax());
    } else this.waiting.push(...fresh);
    this.refresh();
    this.settle();
  }

  buyer(id) {
    const q = this.have[id];
    return !q ? '' : q.by && q.by === this.me ? 'You' : q.name || '';
  }

  // did more than one of you pay for it?
  shared(id) {
    return chippers(this.chips, id).length > 1;
  }

  // somebody put Plates in since you last looked: it's in the clubhouse's news
  tellChips(scope) {
    const all = readSeen(CHIPS_KEY);
    const was = all[scope];
    const now = Object.fromEntries(Object.keys(this.chips).map((id) => [id, Object.fromEntries(Object.entries(this.chips[id]).map(([k, c]) => [k, c.n]))]));
    if (was) {
      const L = [];
      for (const id of Object.keys(now)) for (const k of Object.keys(now[id])) if (k !== this.who && now[id][k] > (was[id]?.[k] || 0)) L.push({ id, c: this.chips[id][k], n: now[id][k] - (was[id]?.[k] || 0) });
      for (const { id, c, n } of L.sort((a, b) => a.c.at - b.c.at).slice(-4)) this.v.club.log(`${c.name || 'Somebody'} put ${fmtN(n)} toward ${theThing(id)}`, 'gain', this.v.club.byId[c.u] ? c.u : null);
    }
    try {
      all[scope] = now;
      localStorage.setItem(CHIPS_KEY, JSON.stringify(all));
    } catch {
      // (told again next time)
    }
  }

  refresh() {
    const { v } = this;
    v.placeEveryone?.();
    if (v.sheet.classList.contains('on') && v.cat === 'Club') {
      v.drawOpts();
      v.syncBuyBar();
    }
    if (this.pop.classList.contains('on')) {
      // (whatever you had open just got paid off by somebody else)
      if (hasHouse(this.have, this.popId) && !this.pop.querySelector('.yp-go').classList.contains('paid')) this.closePop();
      else this.fillPop();
    }
    v.kick();
  }

  keepSeen(ids) {
    try {
      const all = readSeen();
      all[this.scope] = ids;
      localStorage.setItem(SEEN_KEY, JSON.stringify(all));
    } catch {
      // (it just plays again next time)
    }
  }

  // everything that's been bought and isn't in the house yet: in it goes, once you're looking at the house
  settle() {
    const { v } = this;
    if (!this.waiting.length || this.hold || !v.attached || v.asleep || !v.inView) return;
    if (!v.E.WORLD.isReady() || document.querySelector('.sp')) {
      // (still being drawn, or there's a card over it)
      clearTimeout(this.later);
      this.later = setTimeout(() => this.settle(), 700);
      return;
    }
    if (v.sheet.classList.contains('on') || this.pop.classList.contains('on') || v.gated) return;
    const L = this.waiting.splice(0);
    let wait = 0;
    for (const id of ['yard', ...HOUSE.map((q) => q.id).filter((q) => q !== 'yard')].filter((q) => L.includes(q))) {
      setTimeout(() => {
        if (!hasHouse(this.have, id)) return;
        this.keepSeen([...new Set([...(readSeen()[this.scope] || []), id])]);
        const name = this.buyer(id);
        const { by } = this.have[id];
        v.club.log(this.shared(id) ? `You all paid for ${theThing(id)}. ${name || 'Somebody'} put in the last of it` : id === 'yard' ? `${name || 'Somebody'} unlocked the yard for everybody` : `${name || 'Somebody'} got everybody ${aThing(id)}`, 'gain', by === this.me ? 'you' : v.club.byId[by] ? by : null);
        if (id === 'yard') this.openYard();
        else {
          v.club.place(id, name);
          v.userHold = 0;
        }
        v.kick();
      }, wait);
      wait += id === 'yard' ? 5200 : 2600;
    }
  }

  // the lock comes off: the door swings open, the color runs back into the yard, and everybody goes to look
  openYard() {
    const { v } = this;
    const { club } = v;
    const { S, OUT } = club;
    const RW = v.E.WORLD.RW;
    club.setHave(new Set([...S.have, 'yard']));
    S.doorTill = S.t + 6;
    const to = (x) => {
      v.camTarget = v.full ? v.clampCam(x + RW / 2 - v.viewW / 2) : x;
      v.userHold = S.t + 7;
      v.kick();
    };
    to(540);
    if (v.sound) [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => setTimeout(() => playTone(f, 0.22, 'triangle', 0.09), i * 110));
    triggerHaptic([10, 60, 10, 60, 24]);
    const rnd = (a, b) => a + Math.random() * (b - a);
    [900, 1500, 2100, 2700].forEach((ms, i) => setTimeout(() => {
      const x = 590 + i * 82;
      for (let k = 0; k < 34; k++) S.particles.push({ type: 'confetti', x: x + rnd(-40, 40), y: rnd(6, 40), vx: rnd(-12, 12), vy: rnd(4, 26), life: rnd(2.4, 3.8), age: 0, c: ['#ef4444', '#f97316', '#fde047', '#22c55e', '#3b82f6', '#a855f7', '#f9a8d4', '#ffffff'][Math.floor(Math.random() * 8)] });
    }, ms));
    setTimeout(() => to(720), 2900);
    setTimeout(() => {
      if (S.night > 0.5) return;
      if (S.twT > 0.5) OUT.show(12, 7);
      OUT.start('cannonball');
    }, 3400);
    setTimeout(() => S.night < 0.5 && OUT.start('race'), 9000);
  }

  // ---------------------------------------------------------------- the lock out in the yard
  // (the ring round it fills up as the squad pays it off)
  fillLock() {
    const price = housePrice('yard');
    const n = Math.min(price, chipTotal(this.chips, 'yard'));
    this.lockEl.style.setProperty('--p', `${(n / price) * 360}deg`);
    this.lockEl.classList.toggle('going', n > 0);
    this.lockEl.querySelector('.yl-price b').textContent = n > 0 ? `${fmtN(n)} / ${fmtN(price)}` : fmtN(price);
    this.lockEl.setAttribute('aria-label', `The yard is locked. ${fmtN(n)} of ${fmtN(price)} Plates are in`);
  }

  syncLock() {
    const { v } = this;
    const el = this.lockEl;
    const on = this.locked && !v.gated && v.camX + v.viewW > 566;
    if (el.hidden === on) el.hidden = !on;
    if (!on) return;
    const max = this.camMax();
    const right = max + v.viewW;
    const x = (548 + right) / 2;
    const over = Math.max(0, v.camX - max);
    const left = (x - v.camX) * v.SCALE;
    const top = (v.full ? 100 : 98) * v.SCALE - v.camY * v.SCALE;
    const sig = `${left.toFixed(1)}|${top.toFixed(1)}|${over.toFixed(1)}`;
    if (sig === this.lockSig) return;
    this.lockSig = sig;
    el.style.transform = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px) translate(-50%, -50%) rotate(${(-over * 0.16).toFixed(2)}deg)`;
  }

  // ---------------------------------------------------------------- staged scenes
  // which looks to dress them in: you, then whoever's here
  casting() {
    const { club, E } = this.v;
    const you = this.v.canonLook();
    const rest = club.agents.filter((a) => a.id !== 'you').map((a) => ({ ...a.cfg }));
    return [you, ...rest, ...(rest.length < 3 ? [E.DEFAULT_CFG || you, you, you] : [])];
  }

  dress(id) {
    // (the house as it is, with this in it)
    this.v.E.WORLD.setHave(new Set([...this.v.club.S.have, ...(HOUSE_BY[id].where === 'yard' ? ['yard'] : []), id]));
  }

  play(id, canvas) {
    if (this.st && this.st.id === id && this.st.canvas === canvas) return;
    this.dress(id);
    const q = this.v.club.OUT.stage(id, this.casting());
    this.st = { id, canvas, q, t0: performance.now(), last: 0, mid: this.st?.mid || document.createElement('canvas') };
    this.v.kick();
  }

  // (Customize sliding shut keeps the last picture up until it's gone)
  leave() {
    if (this.st?.canvas === this.stageC) this.stop();
    setTimeout(() => !this.v.sheet.classList.contains('on') && this.syncTab(false), 460);
  }

  stop() {
    if (!this.st) return;
    this.st = null;
    this.v.E.WORLD.setHave(this.v.club.S.have);
    this.v.kick();
  }

  get on() {
    return Boolean(this.st);
  }

  draw(now) {
    const { st, v } = this;
    if (!st || !v.E.WORLD.isReady() || now - st.last < 30) return;
    const { canvas, q, mid } = st;
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    if (!W || !H) return;
    st.last = now;
    const { WORLD } = v.E;
    const t = 1 + (reduced() ? 0.6 : (now - st.t0) / 1000);
    const h = Math.min(WORLD.H, q.h);
    const w = Math.round((h * W) / H);
    // (the yard's too wide to see all of: the camera strolls along it)
    // (starting clear of the end of the house, all the way to the trees)
    const span = Math.max(0, WORLD.X1 - w - 562);
    const pan = q.pan ? 562 + w / 2 + (span * (1 - Math.cos((t - 1) * 0.23))) / 2 : q.at[0];
    const x0 = Math.max(WORLD.X0, Math.min(WORLD.X1 - w, Math.round(pan - w / 2)));
    const y0 = Math.max(0, Math.min(WORLD.H - h, Math.round(q.at[1] - h / 2)));
    const buf = v.ren.scene([x0, x0 + w], { t, tw: q.tw, cast: q.cast, S: q.tick(t) });
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const cw = Math.round(W * dpr);
    const ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    const k = Math.max(1, Math.ceil(cw / w));
    if (mid.width !== w * k || mid.height !== h * k) {
      mid.width = w * k;
      mid.height = h * k;
    }
    const mg = mid.getContext('2d');
    mg.imageSmoothingEnabled = false;
    mg.drawImage(buf, x0 - WORLD.X0, y0, w, h, 0, 0, mid.width, mid.height);
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(mid, 0, 0, cw, ch);
  }

  // ---------------------------------------------------------------- the page
  // amt: how much is picked when it opens
  openPop(id = 'yard', { amt = 0 } = {}) {
    const { v } = this;
    if (hasHouse(this.have, id) || v.gated) return;
    // (from Customize it comes up over it, and that's where you are again when you close it)
    this.over = v.sheet.classList.contains('on');
    v.homeSheet();
    triggerHaptic(10);
    this.popId = id;
    this.pop.classList.remove('just');
    this.pop.querySelector('.yp-go').classList.remove('paid');
    this.pop.querySelector('.yp-body').scrollTop = 0;
    const { steps, most } = chipAmounts(chipLeft(this.chips, id), v.wallet.balance);
    this.amt = Math.min(most, amt || steps[1]);
    this.fillPop();
    this.pop.classList.add('on');
    if (this.over) this.veil.classList.add('on');
    else v.shade.classList.add('on');
    this.play(id, this.pop.querySelector('canvas'));
    setTimeout(() => this.pop.querySelector('.yp-x').focus({ preventScroll: true }), 60);
  }

  closePop() {
    if (!this.pop.classList.contains('on')) return;
    const { v } = this;
    this.pop.classList.remove('on');
    this.veil.classList.remove('on');
    if (this.over && v.sheet.classList.contains('on')) {
      this.over = false;
      this.syncTab(v.cat === 'Club');
      v.syncBuyBar();
      return;
    }
    v.shade.classList.remove('on');
    this.stop();
    this.settle();
  }

  fillPop() {
    const { v } = this;
    const p = this.pop;
    const id = this.popId;
    const q = HOUSE_BY[id];
    const yard = id === 'yard';
    const squad = v.data?.inSquad !== false;
    p.classList.toggle('yard', yard);
    p.setAttribute('aria-label', yard ? 'Unlock the yard' : q.n);
    p.querySelector('h2').textContent = yard ? 'Unlock the yard' : q.n;
    p.querySelector('.yp-lead').textContent = `${yard ? '' : `${q.does}. `}${squad ? 'Put in what you like. Once it’s paid for, it’s everybody’s.' : 'Put in a bit at a time, or all at once.'}`;
    p.querySelector('ul').innerHTML = (q.gives || []).map(([ic, t, d]) => `<li><i>${svg(GIVES[ic])}</i><div><b>${t}</b><span>${d}</span></div></li>`).join('');
    const names = HOUSE.filter((x) => x.where === 'yard' && x.id !== 'yard').map((x) => x.n.toLowerCase());
    const more = p.querySelector('.yp-more');
    more.hidden = !yard;
    if (yard) more.innerHTML = `Then make it yours. You can add a <b>${names.slice().reverse().slice(0, 5).join('</b>, <b>')}</b> and more in Customize.`;
    this.fillProgress();
    this.fillFoot();
  }

  // how far along it is, and who's in
  fillProgress() {
    const id = this.popId;
    const p = this.pop;
    const price = housePrice(id);
    const L = chippers(this.chips, id).sort((a, b) => (b.uid === this.who) - (a.uid === this.who)); // (you first, then most first)
    const n = Math.min(price, chipTotal(this.chips, id));
    p.querySelector('.yp-nums b').textContent = fmtN(n);
    p.querySelector('.yp-nums span').textContent = `of ${fmtN(price)} Plates`;
    p.querySelector('.yp-bar i').style.width = `${(n / price) * 100}%`;
    const who = p.querySelector('.yp-who');
    const squad = this.v.data?.inSquad !== false;
    const sig = JSON.stringify([id, L, squad]);
    if (who.sig === sig) return;
    who.sig = sig;
    if (!L.length) {
      who.innerHTML = `<p>${squad ? 'Nobody’s put anything in yet. Be the first.' : 'When you’re in a squad, they can put in too.'}</p>`;
      return;
    }
    const row = (c) => {
      const m = this.people[c.u] || {};
      const you = c.uid === this.who;
      const name = you ? 'You' : c.name || m.name || 'Somebody';
      return `<span class="${you ? 'me' : ''}"><i style="background:${esc(m.hex || '#52525b')}">${m.face ? `<img src="${esc(m.face)}" alt="">` : esc(name.slice(0, 1).toUpperCase())}</i><em>${esc(name)}</em><b>${fmtN(c.n)}</b></span>`;
    };
    who.innerHTML = L.map(row).join('');
  }

  // how much you're putting in
  fillFoot() {
    const { v } = this;
    const p = this.pop;
    const go = p.querySelector('.yp-go');
    const bal = v.wallet.balance;
    const left = chipLeft(this.chips, this.popId);
    const { steps, most, all } = chipAmounts(left, bal);
    const low = Math.min(CHIP_MIN, left, bal);
    this.amt = Math.max(low, Math.min(most, this.amt));
    const none = bal < 1;
    const amts = p.querySelector('.yp-amts');
    amts.hidden = none;
    const list = [...steps.filter((n) => n < left).map((n) => [n, fmtN(n), n > bal]), [most, all ? `All ${fmtN(most)}` : `Max ${fmtN(most)}`, none]];
    amts.innerHTML = list.map(([n, t, off]) => `<button data-n="${n}" aria-pressed="${n === this.amt}"${n === this.amt ? ' class="on"' : ''}${off ? ' disabled' : ''}>${t}</button>`).join('');
    for (const st of p.querySelectorAll('.yp-st')) {
      st.hidden = none;
      st.disabled = Number(st.dataset.d) < 0 ? this.amt <= low : this.amt >= most;
    }
    // (what it would look like, on the bar)
    const price = housePrice(this.popId);
    const u = p.querySelector('.yp-bar u');
    u.style.left = `${((price - left) / price) * 100}%`;
    u.style.width = `${(this.amt / price) * 100}%`;
    if (go.classList.contains('paid')) return;
    const n = Math.max(1, Math.ceil(Math.min(left, 150) / Math.max(20, this.perWorkout)));
    go.classList.toggle('short', none);
    go.disabled = none;
    go.querySelector('.bb-p').hidden = none;
    go.querySelector('.bb-p b').textContent = fmtN(this.amt);
    p.querySelector('.yp-l').textContent = none ? 'You’re out of Plates' : this.amt >= left ? (this.popId === 'yard' ? 'Unlock it' : 'Get it') : 'Put in';
    p.querySelector('.yp-bal').textContent = none ? `${n === 1 ? 'Your next workout pays' : `${n} workouts pay`} about ${fmtN(n * Math.max(20, this.perWorkout))}` : `You have ${fmtN(bal)} Plates`;
  }

  setAmt(n, tap = false) {
    if (this.pop.querySelector('.yp-go').classList.contains('paid')) return;
    const was = this.amt;
    this.pop.classList.remove('just');
    this.amt = n;
    this.fillFoot();
    if (tap || this.amt !== was) triggerHaptic(tap ? 8 : 4);
  }

  // less, more: small steps while it's little, bigger ones after that, always landing on round numbers
  nudge(d) {
    const by = this.amt + (d < 0 ? -1 : 0) < 100 ? 10 : this.amt + (d < 0 ? -1 : 0) < 500 ? 25 : 50;
    this.setAmt(d > 0 ? Math.floor(this.amt / by) * by + by : Math.ceil(this.amt / by) * by - by);
  }

  // in it goes. `stamp`: see usePlates (the tour puts in its 150 once, however often it's asked)
  putIn(stamp) {
    const { v } = this;
    const go = this.pop.querySelector('.yp-go');
    if (go.classList.contains('paid')) return null;
    const id = this.popId;
    const got = houseBlock(id, this.have, v.wallet.balance) ? null : v.onChip?.(id, this.amt, stamp);
    if (!got) {
      this.nope(go);
      return null;
    }
    if (v.sound) playCoin(true);
    triggerHaptic(got.done ? [12, 50, 20] : [10, 40, 14]);
    go.classList.add('paid');
    this.pop.classList.add('just');
    go.querySelector('.bb-p b').textContent = fmtN(got.n);
    this.pop.querySelector('.yp-l').textContent = got.done ? (id === 'yard' ? 'Unlocked!' : 'It’s yours!') : 'You’re in';
    const bar = this.pop.querySelector('.yp-bar');
    flyCoins(go, bar.querySelector('i'), { n: Math.min(12, 4 + Math.round(got.n / 60)), toEnd: true, onLand: () => { bump(bar); if (v.sound) playTone(got.done ? 1567.98 : 1318.51, 0.18, 'triangle', 0.08); } });
    const { over } = this;
    setTimeout(() => {
      if (got.done) {
        // back to the house, to see it arrive
        this.closePop();
        if (over) v.closeSheet();
        setTimeout(() => go.classList.remove('paid'), 320);
        return;
      }
      go.classList.remove('paid');
      if (this.pop.classList.contains('on')) this.fillPop();
      this.v.syncBuyBar();
    }, got.done ? 1250 : 1150);
    return got;
  }

  nope(el) {
    triggerHaptic([10, 40, 10]);
    el.classList.remove('nope');
    void el.offsetWidth;
    el.classList.add('nope');
  }

  // ---------------------------------------------------------------- the Club tab in Customize
  // (opened or left: the stage takes the place of your avatar)
  syncTab(on) {
    const { v } = this;
    v.sheet.classList.toggle('house', on);
    if (!on) {
      if (this.st?.canvas === this.stageC) this.stop();
      return;
    }
    if (!this.pick) this.pick = this.locked ? 'yard' : (HOUSE.find((q) => !hasHouse(this.have, q.id)) || HOUSE[1]).id;
    this.play(this.pick, this.stageC);
    const q = HOUSE_BY[this.pick];
    this.capEl.querySelector('b').textContent = q.n;
    const got = this.have[this.pick];
    this.capEl.querySelector('span').textContent = got ? (this.shared(this.pick) ? 'You all paid for this' : this.buyer(this.pick) ? `${this.buyer(this.pick)} got this for everybody` : 'The squad has this') : q.does;
  }

  choose(id) {
    if (this.pick === id) return;
    this.pick = id;
    triggerHaptic(6);
    const { v } = this;
    const at = v.optsEl.scrollTop;
    v.drawOpts();
    v.optsEl.scrollTop = at;
    v.syncBuyBar();
  }

  drawTab({ host, label }) {
    const { v } = this;
    const { WORLD } = v.E;
    const badge = (id) => {
      const i = document.createElement('i');
      const got = hasHouse(this.have, id);
      i.className = `lk${got ? ' got' : ''}`;
      i.innerHTML = got ? svg(CHECK) : `${svg(LOCK)}<span>${fmtN(housePrice(id))}</span>`;
      return i;
    };
    const aria = (q) => (hasHouse(this.have, q.id) ? `${q.n}, the squad has it` : `${q.n}, locked, ${fmtN(chipTotal(this.chips, q.id))} of ${fmtN(q.price)} Plates in`);
    // (how far along it is)
    const along = (id) => {
      const u = document.createElement('u');
      const n = chipTotal(this.chips, id);
      u.className = 'along';
      u.innerHTML = `<i style="width:${Math.min(100, (n / housePrice(id)) * 100)}%"></i>`;
      return n > 0 && !hasHouse(this.have, id) ? [u] : [];
    };
    const yardCard = () => {
      const q = HOUSE_BY.yard;
      const b = document.createElement('button');
      b.className = `yardcard${this.pick === 'yard' ? ' on' : ''}`;
      b.setAttribute('aria-label', aria(q));
      const cv = document.createElement('canvas');
      cv.width = 150;
      cv.height = 96;
      this.postcard(cv);
      const d = document.createElement('div');
      d.innerHTML = `<b>${q.n}</b><span>${q.does} for three</span>`;
      d.append(...along('yard'));
      b.append(cv, d, badge('yard'));
      b.addEventListener('click', () => this.choose('yard'));
      host.append(b);
    };
    const section = (name, note, list) => {
      label(name, note);
      const g = document.createElement('div');
      g.className = 'tiles three';
      for (const q of list) {
        const got = hasHouse(this.have, q.id);
        const b = document.createElement('button');
        b.className = `tile thing${this.pick === q.id ? ' on' : ''}${got ? ' have' : ' locked'}${this.pick === q.id && !got ? ' trying' : ''}`;
        b.setAttribute('aria-label', aria(q));
        const cv = document.createElement('canvas');
        this.picture(cv, q.id, WORLD);
        const n = document.createElement('span');
        n.className = `nm${q.n.length > 13 ? ' long' : ''}`;
        n.textContent = q.n;
        b.append(cv, n, badge(q.id), ...along(q.id));
        b.dataset.id = q.id;
        b.addEventListener('click', () => this.choose(q.id));
        g.append(b);
      }
      host.append(g);
    };
    // (what goes in the house first: that's what you can always get)
    section('For the house', '', HOUSE.filter((q) => q.where === 'house'));
    if (this.locked) {
      label('The yard', '');
      yardCard();
    }
    section('For the yard', this.locked ? 'Unlock the yard first' : '', HOUSE.filter((q) => q.where === 'yard' && q.id !== 'yard'));
    const tip = document.createElement('p');
    tip.className = 'fit-tip';
    tip.textContent = v.data?.inSquad === false ? 'Put in a bit at a time, or pay for something in one go. Once it’s in the Club, it’s there for good.' : `Everything here is for the whole squad. Put in as much or as little as you like, or pay for all of something yourself.${this.locked ? ` The yard also makes room for ${SQUAD_ROOM.yard} of you.` : ''}`;
    host.append(tip);
  }

  // the thing itself, cut out of the house's own picture
  picture(cv, id, WORLD) {
    const im = WORLD.CUT[`${id}day`];
    const W = 72;
    const H = 58;
    cv.width = W;
    cv.height = H;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (id === 'disc') {
      [['#1d1210', 0, 0], ['#ff5b45', 0, 0]].forEach(([c], k) => {
        g.fillStyle = c;
        for (let y = -11; y <= 11; y++) for (let x = -20; x <= 20; x++) if ((x / (k ? 18.5 : 20)) ** 2 + (y / (k ? 9 : 10.5)) ** 2 <= 1) g.fillRect(36 + x, 29 + y, 1, 1);
      });
      g.fillStyle = '#e2442f';
      for (let y = -11; y <= 11; y++) for (let x = -20; x <= 20; x++) { const r = (x / 18.5) ** 2 + (y / 9) ** 2; if (r <= 1 && y > 3 && r > 0.55) g.fillRect(36 + x, 29 + y, 1, 1); if (r > 0.34 && r < 0.42) { g.fillStyle = '#ff8a76'; g.fillRect(36 + x, 28 + y, 1, 1); g.fillStyle = '#e2442f'; } }
      g.fillStyle = '#fff1dc';
      g.fillRect(24, 23, 6, 1);
      g.fillRect(22, 24, 4, 1);
      return;
    }
    if (!im) return;
    // tall and wide things shrink to fit; small ones are shown at their own size (or twice it)
    const box = { hoop: [0, 0, im.width, 78], fire: [22, 0, im.width - 22, im.height], grill: [0, 0, Math.min(im.width, 62), im.height] }[id] || [0, 0, im.width, im.height];
    const [sx, sy, sw, sh] = box;
    let k = Math.min((W - 6) / sw, (H - 4) / sh);
    if (k >= 2) k = 2;
    else if (k >= 1) k = 1;
    if (k < 1) {
      g.imageSmoothingEnabled = true;
      g.imageSmoothingQuality = 'high';
    }
    const w = Math.round(sw * k);
    const h = Math.round(sh * k);
    g.drawImage(im, sx, sy, sw, sh, Math.round((W - w) / 2), Math.round((H - h) / 2) + 1, w, h);
  }

  // a still of the yard for its card
  postcard(cv) {
    const { v } = this;
    const { WORLD } = v.E;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (this.post) {
      g.drawImage(this.post, 0, 0);
      return;
    }
    const have = new Set([...v.club.S.have, 'yard']);
    const cur = new Set([...(this.st ? [this.st.id, 'yard'] : []), ...v.club.S.have]);
    WORLD.setHave(have);
    const buf = v.ren.scene([672, 822], { t: 4, tw: 0, cast: [], S: {} });
    g.drawImage(buf, 672 - WORLD.X0, 26, 150, 96, 0, 0, 150, 96);
    WORLD.setHave(cur);
    this.post = cv;
  }

  // the bar at the bottom of Customize
  bar() {
    const id = this.pick;
    if (!id || hasHouse(this.have, id)) return null;
    const n = chipTotal(this.chips, id);
    const why = houseBlock(id, this.have, this.v.wallet.balance);
    return {
      name: HOUSE_BY[id].n,
      price: chipLeft(this.chips, id),
      kind: n > 0 ? `${fmtN(n)} of ${fmtN(housePrice(id))} in` : this.v.data?.inSquad === false ? 'For the Club' : 'For the squad',
      label: why === 'yard' ? 'Yard first' : 'Chip in',
      off: why === 'yard',
      short: Math.max(0, chipLeft(this.chips, id) - this.v.wallet.balance), // (how far off buying it outright they are)
    };
  }

  // everything has its own page: that's where you put Plates in. (What goes in the yard: the yard's, while it's locked)
  buy() {
    this.openPop(houseBlock(this.pick, this.have, this.v.wallet.balance) === 'yard' ? 'yard' : this.pick);
  }

  // or all of what's left in one tap, and straight back to the house to see it arrive
  buyAll(el) {
    const { v } = this;
    const id = this.pick;
    if (!id || el.classList.contains('paid') || hasHouse(this.have, id)) return;
    const left = chipLeft(this.chips, id);
    const bal = v.wallet.balance;
    const kind = v.buyBar.querySelector('.bb-k');
    if (bal < left) {
      this.nope(el);
      kind.textContent = `Need ${fmtN(left - bal)} more`;
      v.buyBar.classList.add('tell');
      clearTimeout(this.kindT);
      this.kindT = setTimeout(() => v.syncBuyBar(), 2600);
      return;
    }
    el.classList.add('paid'); // (the bar holds still while it's this)
    const got = houseBlock(id, this.have, bal) ? null : v.onChip?.(id, left);
    if (!got) {
      el.classList.remove('paid');
      this.nope(el);
      return;
    }
    clearTimeout(this.kindT);
    el.querySelector('.bb-l').textContent = id === 'yard' ? 'Unlocked!' : 'It’s yours!';
    if (v.sound) playCoin(true);
    triggerHaptic([12, 50, 20]);
    flyCoins(v.balEl, el, { n: Math.min(12, 4 + Math.round(got.n / 60)), onLand: () => { if (v.sound) playTone(1567.98, 0.18, 'triangle', 0.08); } });
    setTimeout(() => {
      if (v.sheet.classList.contains('on')) v.closeSheet();
      setTimeout(() => {
        el.classList.remove('paid');
        v.syncBuyBar();
      }, 320);
    }, 1250);
  }
}
