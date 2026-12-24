// ============================================================================
// THE YARD AND THE THINGS THE SQUAD CAN BUY FOR THE CLUB, on screen: the lock on
// the greyed-out yard, the pop-up that shows what's behind it, the Club tab in
// Customize, and the little staged scenes in both (your own avatar using the
// thing, drawn by the same engine as the house). ClubView owns one of these.
// ============================================================================
import { HOUSE, HOUSE_BY, aThing, houseBlock, housePrice, houseSet, hasHouse, SQUAD_ROOM } from './house.js';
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
const fmtN = (n) => Math.round(n).toLocaleString('en-US');
// what this phone has already watched arrive, for each squad
const SEEN_KEY = 'forge_house_seen_v1';
const readSeen = () => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY)) || {};
  } catch {
    return {};
  }
};
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export class HouseUI {
  constructor(view) {
    this.v = view;
    this.have = {};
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
    b.setAttribute('aria-label', `The yard is locked. Unlock it for ${housePrice('yard')} Plates`);
    b.innerHTML = `<span class="yl-disc">${svg(LOCK)}</span><span class="yl-price">${PLATE_SVG}<b>${fmtN(housePrice('yard'))}</b></span>`;
    v.worldEl.querySelector('.zones').before(b);
    b.addEventListener('click', () => this.openPop());
    this.lockEl = b;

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
    p.setAttribute('aria-label', 'Unlock the yard');
    const y = HOUSE_BY.yard;
    p.innerHTML = `
      <div class="yp-view"><canvas></canvas><button class="yp-x cglass" aria-label="Close">${svg(X_ICON)}</button></div>
      <div class="yp-body">
        <h2>Unlock the yard</h2>
        <p class="yp-lead"></p>
        <ul>${y.gives.map(([ic, t, d]) => `<li><i>${svg(GIVES[ic])}</i><div><b>${t}</b><span>${d}</span></div></li>`).join('')}</ul>
        <p class="yp-more"></p>
      </div>
      <div class="yp-foot">
        <div class="yp-bar" hidden><i></i></div>
        <button class="yp-go"><span class="yp-l"></span><span class="bb-p">${PLATE_SVG}<b>${fmtN(y.price)}</b></span></button>
        <p class="yp-bal"></p>
      </div>`;
    v.sheetRoot.append(p);
    this.pop = p;
    p.querySelector('.yp-x').addEventListener('click', () => this.closePop());
    p.querySelector('.yp-go').addEventListener('click', () => this.buyYard());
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
  // me: which of the squad this phone belongs to
  setHouse(have, { perWorkout, me, scope = 'me' } = {}) {
    const { club } = this.v;
    const was = houseSet(this.have);
    const now = houseSet(have || {});
    this.have = have || {};
    if (perWorkout) this.perWorkout = perWorkout;
    if (me) this.me = me;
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
    if (!fresh.length && !gone.length) return;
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

  refresh() {
    const { v } = this;
    v.placeEveryone?.();
    if (v.sheet.classList.contains('on') && v.cat === 'Club') {
      v.drawOpts();
      v.syncBuyBar();
    }
    if (this.pop.classList.contains('on')) this.fillPop();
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
    if (!this.waiting.length || !v.attached || v.asleep || !v.inView) return;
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
        v.club.log(id === 'yard' ? `${name || 'Somebody'} unlocked the yard for everybody` : `${name || 'Somebody'} got everybody ${aThing(id)}`, 'gain', by === this.me ? 'you' : v.club.byId[by] ? by : null);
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

  // ---------------------------------------------------------------- the pop-up
  openPop() {
    const { v } = this;
    if (!this.locked || v.gated) return;
    if (v.sheet.classList.contains('on')) v.closeSheet();
    v.homeSheet();
    triggerHaptic(10);
    this.fillPop();
    this.pop.classList.add('on');
    v.shade.classList.add('on');
    this.play('yard', this.pop.querySelector('canvas'));
    setTimeout(() => this.pop.querySelector('.yp-x').focus({ preventScroll: true }), 60);
  }

  closePop() {
    if (!this.pop.classList.contains('on')) return;
    this.pop.classList.remove('on');
    this.v.shade.classList.remove('on');
    this.stop();
    this.settle();
  }

  fillPop() {
    const { v } = this;
    const p = this.pop;
    if (p.querySelector('.yp-go').classList.contains('paid')) return;
    const { price } = HOUSE_BY.yard;
    const bal = v.wallet.balance;
    const short = Math.max(0, price - bal);
    const squad = v.data?.inSquad !== false;
    p.querySelector('.yp-lead').textContent = squad ? 'One of you unlocks it, and it’s open for the whole squad.' : 'Unlock it once and it’s yours to keep.';
    const names = HOUSE.filter((q) => q.where === 'yard' && q.id !== 'yard').map((q) => q.n.toLowerCase());
    p.querySelector('.yp-more').innerHTML = `Then make it yours. You can add a <b>${names.slice().reverse().slice(0, 5).join('</b>, <b>')}</b> and more in Customize.`;
    const go = p.querySelector('.yp-go');
    go.classList.toggle('short', short > 0);
    go.disabled = short > 0;
    p.querySelector('.yp-l').textContent = short > 0 ? `Need ${fmtN(short)} more` : 'Unlock the yard';
    const n = Math.max(1, Math.ceil(short / Math.max(20, this.perWorkout)));
    p.querySelector('.yp-bal').textContent = short > 0 ? `You have ${fmtN(bal)}. That’s about ${n} more workout${n === 1 ? '' : 's'}.` : `You have ${fmtN(bal)} Plates`;
    const bar = p.querySelector('.yp-bar');
    bar.hidden = short <= 0;
    bar.firstChild.style.width = `${Math.min(100, (bal / price) * 100)}%`;
  }

  buyYard() {
    const { v } = this;
    const go = this.pop.querySelector('.yp-go');
    if (houseBlock('yard', this.have, v.wallet.balance) || !v.onBuyHouse?.('yard')) {
      this.nope(go);
      return;
    }
    if (v.sound) playCoin(true);
    triggerHaptic([12, 50, 20]);
    go.disabled = true;
    go.classList.add('paid');
    this.pop.querySelector('.yp-l').textContent = 'Unlocked!';
    setTimeout(() => {
      this.closePop();
      setTimeout(() => go.classList.remove('paid'), 320);
    }, 750);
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
    this.capEl.querySelector('span').textContent = got ? (this.buyer(this.pick) ? `${this.buyer(this.pick)} got this for everybody` : 'The squad has this') : q.does;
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
    const aria = (q) => (hasHouse(this.have, q.id) ? `${q.n}, the squad has it` : `${q.n}, locked, ${fmtN(q.price)} Plates`);
    if (this.locked) {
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
      b.append(cv, d, badge('yard'));
      b.addEventListener('click', () => this.choose('yard'));
      host.append(b);
    }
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
        b.append(cv, n, badge(q.id));
        b.addEventListener('click', () => this.choose(q.id));
        g.append(b);
      }
      host.append(g);
    };
    section('For the yard', this.locked ? 'Unlock the yard first' : '', HOUSE.filter((q) => q.where === 'yard' && q.id !== 'yard'));
    section('For the house', '', HOUSE.filter((q) => q.where === 'house'));
    const tip = document.createElement('p');
    tip.className = 'fit-tip';
    tip.textContent = v.data?.inSquad === false ? 'Buy something once and it’s in the Club for good.' : `Anything you buy here is for the whole squad. One person pays, and everybody can use it.${this.locked ? ` The yard also makes room for ${SQUAD_ROOM.yard} people instead of ${SQUAD_ROOM.house}.` : ''}`;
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
    const why = houseBlock(id, this.have, this.v.wallet.balance);
    const short = housePrice(id) - this.v.wallet.balance;
    return { name: HOUSE_BY[id].n, price: housePrice(id), kind: this.v.data?.inSquad === false ? 'For the Club' : 'For the squad', label: why === 'yard' ? 'Yard first' : why === 'short' ? `Need ${fmtN(short)} more` : id === 'yard' ? 'Take a look' : 'Unlock', off: why === 'short' };
  }

  buy(go) {
    const { v } = this;
    const id = this.pick;
    const why = houseBlock(id, this.have, v.wallet.balance);
    // the yard gets its own page, whichever way you came to it
    if (why === 'yard' || (id === 'yard' && why !== 'have')) {
      this.openPop();
      return;
    }
    if (why || !v.onBuyHouse?.(id)) {
      this.nope(go);
      return;
    }
    triggerHaptic([12, 50, 20]);
    if (v.sound) playCoin(true);
    flyCoins(v.balEl, go, { n: 6, onLand: () => v.sound && playTone(1567.98, 0.18, 'triangle', 0.08) });
    bump(v.balEl);
    // then back to the house, to see it arrive
    setTimeout(() => v.closeSheet(), 900);
  }
}
