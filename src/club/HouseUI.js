// ============================================================================
// WHAT OPENS UP IN THE CLUB, on screen: the lock on the greyed-out yard, the page
// it has (how close you all are, and who's done what), the Club tab in Customize,
// and the little staged scenes in both (your own avatar using the thing, drawn
// by the same engine as the house). ClubView owns one of these.
// ============================================================================
import { HOUSE, HOUSE_BY, opensAt, houseSet, hasHouse, nextUp, theThing } from './house.js';
import { triggerHaptic, playTone } from '../lib/feedback.js';

const svg = (inner, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24">${inner}</svg>`;
const LOCK = '<rect width="16" height="11" x="4" y="11" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>';
const CHECK = '<path d="m5 12.5 4.5 4.5L19 7.5"/>';
const X_ICON = '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>';
const GIVES = {
  wave: '<path d="M2 8c1.7 0 1.7 1.6 3.4 1.6S7 8 8.7 8s1.7 1.6 3.4 1.6S13.8 8 15.4 8s1.7 1.6 3.4 1.6S20.4 8 22 8"/><path d="M2 14.5c1.7 0 1.7 1.6 3.4 1.6S7 14.5 8.7 14.5s1.7 1.6 3.4 1.6 1.7-1.6 3.3-1.6 1.7 1.6 3.4 1.6 1.6-1.6 3.2-1.6"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4.5c4-2 7 2 13.5 0v9c-6.5 2-9.5-2-13.5 0"/>',
  tent: '<path d="M12 4 2.5 20h19z"/><path d="M12 11.5 7.5 20"/><path d="M12 11.5 16.5 20"/>',
};
// (a workout)
const BAR = '<path d="M6.5 7v10"/><path d="M17.5 7v10"/><path d="M3 9.5v5"/><path d="M21 9.5v5"/><path d="M6.5 12h11"/>';
const fmtN = (n) => Math.round(n).toLocaleString('en-US');
const esc = (t) => String(t || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export class HouseUI {
  constructor(view) {
    this.v = view;
    this.have = {};
    this.total = 0; // how many workouts you've all done
    this.did = []; // ...and who did how many: [{ uid, name, n }], most first
    this.people = {}; // whose face goes with it: { account: { name, face, hex } }
    this.scope = null; // whose house this is (a squad's code, or 'me')
    this.pick = null;
    this.waiting = []; // opened while you were looking at something else: they come down once you're back
    this.played = new Set(); // (nothing in here comes down again: your profile hears about it a moment later)
    this.falling = new Set(); // on its way down right now, or has been
    this.st = null;
  }

  // ---------------------------------------------------------------- the pieces on the page
  build() {
    const { v } = this;
    const b = document.createElement('button');
    b.className = 'ylock';
    b.hidden = true;
    b.innerHTML = `<span class="yl-disc"><i></i>${svg(LOCK)}</span><span class="yl-price">${svg(BAR)}<b></b></span>`;
    v.fullBtn.before(b);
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
        <h3 class="yp-then">Then</h3>
        <div class="yp-more"></div>
      </div>
      <div class="yp-foot"><button class="yp-go">Got it</button></div>`;
    const veil = document.createElement('div');
    veil.className = 'yveil';
    v.sheetRoot.append(veil, p);
    this.pop = p;
    this.veil = veil;
    this.popId = 'yard';
    veil.addEventListener('click', () => this.closePop());
    p.querySelector('.yp-x').addEventListener('click', () => this.closePop());
    p.querySelector('.yp-go').addEventListener('click', () => this.closePop());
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
  // have: { id: { at } }. total: how many workouts you've all done. did, people: who, and their faces
  // me: which of the squad this phone belongs to
  // known: the squad's own list is in (until then it's only what we remember, and nothing's new yet)
  // seen: what you've already watched arrive here, null before there's a list of it. onSeen(ids): and now these
  setHouse(have, { me, total = 0, did = [], people = {}, scope = 'me', known = true, seen = null, onSeen = null } = {}) {
    const { club } = this.v;
    const now = [...houseSet(have || {})];
    this.have = have || {};
    if (me) this.me = me;
    this.people = people;
    const news = total !== this.total || JSON.stringify(did) !== JSON.stringify(this.did) || scope !== this.scope;
    this.total = total;
    this.did = did;
    this.onSeen = onSeen;
    if (news) this.fillLock();
    this.v.worldEl.classList.toggle('yard-shut', this.locked);
    const moved = scope !== this.scope;
    if (moved) {
      this.scope = scope;
      this.played = new Set();
      this.falling = new Set();
    }
    // each thing comes down once, ever. Anything you've seen arrive is simply there
    // (a long list doesn't come down one by one: then it's only the yard, or nothing)
    let fresh = known && seen ? now.filter((id) => !seen.includes(id) && !this.played.has(id)) : [];
    if (fresh.length > 3) {
      this.keepSeen(fresh.filter((id) => id !== 'yard'));
      fresh = fresh.filter((id) => id === 'yard');
    }
    this.waiting = fresh;
    const there = now.filter((id) => !fresh.includes(id) && (known || !seen || seen.includes(id) || this.played.has(id)));
    const is = club.S.have;
    // (on its way down right now: that's as good as there)
    const same = !moved && there.every((id) => is.has(id) || this.falling.has(id)) && [...is].every((id) => there.includes(id));
    if (!same) {
      club.setHave(new Set(there), { quiet: true });
      if (this.st) this.dress(this.st.id);
      if ([...is].some((id) => !there.includes(id))) this.v.camTarget = null;
      this.v.camX = Math.min(this.v.camX, this.camMax());
    }
    if (!same || news || fresh.length) this.refresh();
    this.settle();
  }

  refresh() {
    const { v } = this;
    v.placeEveryone?.();
    if (v.sheet.classList.contains('on') && v.cat === 'Club') {
      v.drawOpts();
      v.syncBuyBar();
    }
    if (this.pop.classList.contains('on')) {
      // (somebody's workout just opened it)
      if (hasHouse(this.have, this.popId)) this.closePop();
      else this.fillPop();
    }
    v.kick();
  }

  // (remembered on your profile, so it's once for you and not once for every phone or every time the app opens)
  keepSeen(ids) {
    ids.forEach((id) => this.played.add(id));
    if (ids.length) this.onSeen?.(ids);
  }

  // everything that's opened and isn't in the house yet: in it goes, once you're looking at the house
  settle() {
    const { v } = this;
    if (!this.waiting.length || !v.attached || v.asleep || !v.inView) return;
    if (!v.E.WORLD.isReady() || document.querySelector('.sp')) {
      // (still being drawn, or there's a card over it)
      clearTimeout(this.later);
      this.later = setTimeout(() => this.settle(), 700);
      return;
    }
    if (v.sheet.classList.contains('on') || this.pop.classList.contains('on') || v.gated) return;
    const L = this.waiting.splice(0);
    this.keepSeen(L);
    L.forEach((id) => this.falling.add(id));
    let wait = 0;
    for (const id of ['yard', ...HOUSE.map((q) => q.id).filter((q) => q !== 'yard')].filter((q) => L.includes(q))) {
      setTimeout(() => {
        if (!hasHouse(this.have, id)) return;
        const n = opensAt(id);
        v.club.log(id === 'yard' ? `${n} workouts between you. The yard’s open` : `${n} workouts between you, and there’s ${/s$/.test(HOUSE_BY[id].n) ? '' : /^[aeiou]/i.test(HOUSE_BY[id].n) ? 'an ' : 'a '}${HOUSE_BY[id].n.toLowerCase()}`, 'gain');
        if (id === 'yard') this.openYard();
        else {
          v.club.place(id, '');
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
  // (the ring round it fills up as you all train)
  fillLock() {
    const at = opensAt('yard');
    const n = Math.min(at, this.total);
    this.lockEl.style.setProperty('--p', `${(n / at) * 360}deg`);
    this.lockEl.classList.toggle('going', n > 0);
    this.lockEl.querySelector('.yl-price b').textContent = `${n} / ${at}`;
    this.lockEl.setAttribute('aria-label', `The yard is locked. It opens at ${at} workouts, and you’ve done ${n}`);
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
  openPop(id = 'yard') {
    const { v } = this;
    if (hasHouse(this.have, id) || v.gated) return;
    triggerHaptic(10);
    this.popId = id;
    this.pop.querySelector('.yp-body').scrollTop = 0;
    this.fillPop();
    this.pop.classList.add('on');
    v.shade.classList.add('on');
    this.play(id, this.pop.querySelector('canvas'));
    setTimeout(() => this.pop.querySelector('.yp-x').focus({ preventScroll: true }), 60);
  }

  closePop() {
    if (!this.pop.classList.contains('on')) return;
    const { v } = this;
    this.pop.classList.remove('on');
    this.veil.classList.remove('on');
    v.shade.classList.remove('on');
    this.stop();
    this.settle();
  }

  fillPop() {
    const p = this.pop;
    const id = this.popId;
    const q = HOUSE_BY[id];
    const squad = this.v.data?.inSquad !== false;
    p.classList.add('yard');
    p.setAttribute('aria-label', q.n);
    p.querySelector('h2').textContent = `${q.n} opens at ${q.at}`;
    p.querySelector('.yp-lead').textContent = squad ? 'Every workout any of you does counts toward it.' : 'Every workout you do counts toward it.';
    p.querySelector('ul').innerHTML = (q.gives || []).map(([ic, t, d]) => `<li><i>${svg(GIVES[ic])}</i><div><b>${t}</b><span>${d}</span></div></li>`).join('');
    // what comes after it, a little picture each
    const more = p.querySelector('.yp-more');
    if (!more.childElementCount) {
      for (const x of HOUSE.filter((y) => y.at > q.at)) {
        const d = document.createElement('div');
        const cv = document.createElement('canvas');
        const n = document.createElement('b');
        d.setAttribute('role', 'img');
        d.setAttribute('aria-label', `${x.n} at ${x.at} workouts`);
        n.textContent = String(x.at);
        d.append(cv, n);
        more.append(d);
        this.picture(cv, x.id, this.v.E.WORLD);
      }
    }
    // how close you are, and who's done what
    const n = Math.min(q.at, this.total);
    p.querySelector('.yp-nums b').textContent = String(n);
    p.querySelector('.yp-nums span').textContent = `of ${q.at} workouts`;
    p.querySelector('.yp-bar i').style.width = `${(n / q.at) * 100}%`;
    const who = p.querySelector('.yp-who');
    const L = squad ? this.did : [];
    const sig = JSON.stringify([id, L]);
    if (who.sig === sig) return;
    who.sig = sig;
    who.hidden = !L.length;
    who.innerHTML = L.map((c) => {
      const m = this.people[c.uid] || {};
      const you = c.uid === this.me;
      const name = you ? 'You' : c.name.split(' ')[0] || m.name || 'Somebody';
      return `<span class="${you ? 'me' : ''}"><i style="background:${esc(m.hex || '#52525b')}">${m.face ? `<img src="${esc(m.face)}" alt="">` : esc(name.slice(0, 1).toUpperCase())}</i><em>${esc(name)}</em><b>${c.n}</b></span>`;
    }).join('');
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
    if (!this.pick) this.pick = nextUp(this.have, this.total)?.id || 'arcade';
    this.play(this.pick, this.stageC);
    const q = HOUSE_BY[this.pick];
    this.capEl.querySelector('b').textContent = q.n;
    const got = this.have[this.pick];
    const left = q.at - this.total;
    this.capEl.querySelector('span').textContent = got ? q.does : left > 0 ? `Opens at ${q.at} workouts, ${left} to go` : `Opens at ${q.at} workouts`;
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
      i.innerHTML = got ? svg(CHECK) : `${svg(LOCK)}<span>${opensAt(id)}</span>`;
      return i;
    };
    const aria = (q) => (hasHouse(this.have, q.id) ? `${q.n}, open` : `${q.n}, opens at ${q.at} workouts`);
    // (how far along it is: only on the one that's next, or every one of them would say nearly the same)
    const next = nextUp(this.have, this.total);
    const along = (id) => {
      if (next?.id !== id || !this.total) return [];
      const u = document.createElement('u');
      u.className = 'along';
      u.innerHTML = `<i style="width:${Math.min(100, (this.total / next.at) * 100)}%"></i>`;
      return [u];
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
    const tip = document.createElement('p');
    tip.className = 'fit-tip top';
    tip.innerHTML = `<b>${fmtN(this.total)}</b> workout${this.total === 1 ? '' : 's'} ${v.data?.inSquad === false ? 'so far' : 'together'}${next ? `. ${esc(theThing(next.id).replace(/^t/, 'T'))} is next, ${next.left ? `${next.left} to go` : 'any moment now'}` : '. Everything’s open'}.`;
    host.append(tip);
    section('In the house', '', HOUSE.filter((q) => q.where === 'house'));
    if (this.locked) {
      label('The yard', '');
      yardCard();
    }
    section('In the yard', '', HOUSE.filter((q) => q.where === 'yard' && q.id !== 'yard'));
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
}
