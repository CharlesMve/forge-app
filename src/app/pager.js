// ============================================================================
// THE PAGER: one number drives everything. `pos` is where you are between tabs
// (0 = Today, 1.5 = halfway from Workouts to Progress). A finger on the bubble,
// a swipe on the page, a tap or a spring all just move `pos`, and every frame
// the pages and the bubble are placed from it. No React in the loop.
// ============================================================================
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// past either end it pulls like a rubber band
const rubber = (pos, max) => (pos < 0 ? -0.32 * (1 - 1 / (-pos * 1.4 + 1)) : pos > max ? max + 0.32 * (1 - 1 / ((pos - max) * 1.4 + 1)) : pos);

export class Pager {
  constructor(count, { onSettle, onReach, start = 0 }) {
    this.max = count - 1;
    this.onSettle = onSettle; // (index): it came to rest on a tab
    this.onReach = onReach; // (index): that tab is about to come into view
    this.pos = start;
    this.rest = start; // the tab it's resting on (or heading to)
    this.vel = 0;
    this.panes = [];
    this.bar = null;
    this.raf = 0;
    this.mode = 'rest'; // rest | bar | page | spring
    this.pair = null; // a tap: only the two tabs involved slide, however far apart they are
    this.reached = new Set([start]);
    this.lift = 0;
    this.liftTo = 0;
    this.bubble = start; // where the bubble is drawn (it trails `pos` a touch, and stretches as it does)
    this.stretch = 0;
  }

  setPane(i, el) {
    this.panes[i] = el;
    if (el) this.place();
  }
  setBar(bar) {
    this.bar = bar;
    this.place();
  }
  reach(i) {
    const k = clamp(i, 0, this.max);
    if (this.reached.has(k)) return;
    this.reached.add(k);
    this.onReach?.(k);
  }

  // ---- drawing
  place() {
    const busy = this.mode !== 'rest';
    const p = rubber(this.pos, this.max);
    for (let i = 0; i <= this.max; i++) {
      const el = this.panes[i];
      if (!el) continue;
      let x = i - p;
      if (this.pair) {
        const { from, to } = this.pair;
        const t = from === to ? 1 : clamp((this.pos - from) / (to - from), -0.2, 1.2);
        const dir = Math.sign(to - from) || 1;
        x = i === to ? (1 - t) * dir : i === from ? -t * dir : 9;
      }
      const on = busy ? Math.abs(x) < 0.999 : i === this.rest;
      if (on !== el.__on) {
        el.__on = on;
        el.toggleAttribute('data-off', !on);
      }
      if (!on) continue;
      if (busy) el.style.transform = `translate3d(${(x * 100).toFixed(3)}%,0,0)`;
      else if (el.style.transform) el.style.transform = '';
    }
    this.bar?.draw(rubber(this.bubble, this.max), this.lift, this.stretch);
  }

  // ---- the loop: the page spring, the bubble chasing it, and its lift
  kick() {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.step);
  }
  step = (now) => {
    this.raf = 0;
    const dt = Math.min(0.032, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    let alive = false;

    if (this.mode === 'spring') {
      // a touch under-damped: it arrives quickly with the smallest overshoot
      const n = Math.max(1, Math.round(dt / 0.004));
      for (let i = 0; i < n; i++) {
        const h = dt / n;
        const a = -this.k * (this.pos - this.target) - this.c * this.vel;
        this.vel += a * h;
        this.pos += this.vel * h;
      }
      if (Math.abs(this.pos - this.target) < 0.0012 && Math.abs(this.vel) < 0.02) {
        this.pos = this.target;
        this.vel = 0;
        this.mode = 'rest';
        this.pair = null;
      } else alive = true;
    }
    if (this.mode === 'bar') {
      // the bar moves a lot of page for a little finger: a hair of smoothing keeps it silky
      this.pos += (this.want - this.pos) * (1 - Math.exp(-34 * dt));
    }
    // the bubble: glued to the finger while you hold it, elastic otherwise
    const goal = this.pos;
    const before = this.bubble;
    const follow = this.mode === 'bar' ? 70 : this.mode === 'page' ? 60 : 26;
    this.bubble += (goal - this.bubble) * (1 - Math.exp(-follow * dt));
    if (Math.abs(goal - this.bubble) < 0.0008) this.bubble = goal;
    else alive = true;
    const speed = (this.bubble - before) / dt;
    this.stretch += (clamp(speed / 9, -1, 1) - this.stretch) * (1 - Math.exp(-16 * dt));
    if (Math.abs(this.stretch) > 0.004) alive = true;
    else this.stretch = 0;
    const dl = this.liftTo - this.lift;
    this.liftV = (this.liftV || 0) + (dl * 420 - (this.liftV || 0) * 26) * dt;
    this.lift += this.liftV * dt;
    if (Math.abs(dl) > 0.004 || Math.abs(this.liftV) > 0.02) alive = true;
    else this.lift = this.liftTo;

    this.place();
    if (this.mode === 'rest' && this.settling) {
      this.settling = false;
      this.onSettle?.(this.rest);
    }
    if (alive || this.mode === 'bar' || this.mode === 'page') this.kick();
  };

  // ---- moving
  setLift(v) {
    this.liftTo = v;
    this.kick();
  }
  grab(mode) {
    this.mode = mode;
    this.pair = null;
    this.vel = 0;
    this.want = this.pos;
    const i = Math.round(this.pos);
    this.reach(i - 1);
    this.reach(i + 1);
    this.kick();
  }
  drag(pos) {
    const to = clamp(pos, -1, this.max + 1);
    if (this.mode === 'bar') this.want = to;
    else this.pos = to;
    this.reach(Math.floor(to));
    this.reach(Math.ceil(to));
    this.kick();
  }
  // let go: on to the tab it's nearest to, or the next one if it was thrown (velocity in tabs per second)
  release(velocity = 0, { from = null } = {}) {
    if (this.mode === 'bar') this.pos = this.pos + (this.want - this.pos) * 0.5;
    const at = this.mode === 'bar' ? this.want : this.pos;
    let to = Math.round(at);
    if (Math.abs(velocity) > 0.9) to = velocity > 0 ? Math.ceil(at - 0.08) : Math.floor(at + 0.08);
    if (from !== null) to = clamp(to, from - 1, from + 1); // a page swipe moves one tab at a time
    this.springTo(clamp(to, 0, this.max), velocity);
  }
  springTo(to, velocity = 0) {
    this.target = to;
    this.rest = to;
    this.vel = clamp(velocity, -14, 14);
    this.k = 260;
    this.c = 29;
    this.mode = 'spring';
    this.settling = true;
    this.reach(to);
    // you can press things on the page you're going to before it has quite stopped
    this.panes[to]?.removeAttribute('inert');
    this.kick();
  }
  // a tap on a tab (or the app sending you there)
  go(to, { jump = false } = {}) {
    if (to === this.rest && this.mode === 'rest') return;
    this.reach(to);
    if (jump) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      Object.assign(this, { pos: to, bubble: to, rest: to, target: to, vel: 0, stretch: 0, mode: 'rest', pair: null, settling: false });
      this.place();
      this.onSettle?.(to);
      return;
    }
    const from = Math.round(this.pos);
    // far apart: slide straight from one to the other instead of flying past everything between
    this.pair = Math.abs(to - from) > 1 ? { from, to } : null;
    this.springTo(to, 0);
    if (this.pair) {
      this.k = 210;
      this.c = 27;
    }
  }
  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}
