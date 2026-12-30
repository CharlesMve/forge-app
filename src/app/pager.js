// ============================================================================
// THE PAGER. Two things, kept apart on purpose:
//   the bubble  `pos` is where the drop of glass is on the bar (1.5 = halfway from
//               Workouts to Progress). A finger, a tap or a spring move it.
//   the page    only turns once you've let go and the bubble has picked a tab. The
//               wall stays where it is; what's on it leaves and the next page's
//               things come in. A finger on the page itself nudges it first.
// Everything is placed from here, every frame, without React.
// ============================================================================
import { triggerHaptic } from '../lib/feedback.js';
import { WALL_H } from './wallSize.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mod = (a, n) => ((a % n) + n) % n;
// past either end it pulls like a rubber band
const rubber = (pos, max) => (pos < 0 ? -0.32 * (1 - 1 / (-pos * 1.4 + 1)) : pos > max ? max + 0.32 * (1 - 1 / ((pos - max) * 1.4 + 1)) : pos);
const still = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const NUDGE = 46; // how far a page follows a finger before it turns
const ARMED = 60; // how far the finger has to go for that

export class Pager {
  constructor(count, { onSettle, onReach, start = 0 }) {
    this.max = count - 1;
    this.onSettle = onSettle; // (index): that page is showing
    this.onReach = onReach; // (index): that page is about to show
    this.page = start; // the page you're looking at
    this.rest = start; // the tab the bubble is on (or heading to)
    this.pos = start;
    this.vel = 0;
    this.panes = []; // { outer, inner, things, lamps }
    this.bar = null;
    this.raf = 0;
    this.mode = 'rest'; // rest | bar | page | spring
    this.pending = null; // the page to turn to once the bubble has nearly landed
    this.turning = null;
    this.pull = 0;
    this.reached = new Set([start]);
    this.lift = 0;
    this.liftTo = 0;
    this.bubble = start; // where the bubble is drawn (it trails `pos` a touch, and stretches as it does)
    this.stretch = 0;
  }

  setPane(i, pane) {
    this.panes[i] = pane;
    if (pane) {
      pane.wy = 0;
      this.show();
    }
  }
  // the bricks behind the page you're on, moved up or down (something in front of it has scrolled the same wall)
  shiftWall(by) {
    const a = this.panes[this.page];
    if (!a || !by) return;
    a.wy = mod(a.wy + by, WALL_H);
    a.outer.style.setProperty('--wy', `${a.wy}px`);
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
  // A page that goes is hidden and its loops paused first (data-off), and only then put away
  // (data-shut, not laid out at all). Put away at once, it never hears about the pause and ticks on.
  show() {
    this.panes.forEach((p, i) => {
      if (!p) return;
      p.outer.toggleAttribute('data-off', i !== this.page);
      if (i === this.page) p.outer.removeAttribute('data-shut');
    });
    clearTimeout(this.shutting);
    this.shutting = setTimeout(() => this.panes.forEach((p, i) => p && i !== this.page && p.outer.setAttribute('data-shut', '')), 120);
  }
  place() {
    this.bar?.draw(rubber(this.bubble, this.max), this.lift, this.stretch);
  }

  // ---- the loop: the spring, the bubble chasing it, and its lift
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
        const a = -236 * (this.pos - this.target) - 24.5 * this.vel;
        this.vel += a * h;
        this.pos += this.vel * h;
      }
      if (this.pending !== null && Math.abs(this.pos - this.target) < 0.2) {
        const to = this.pending;
        this.pending = null;
        this.turn(to);
      }
      if (Math.abs(this.pos - this.target) < 0.0012 && Math.abs(this.vel) < 0.02) {
        this.pos = this.target;
        this.vel = 0;
        this.mode = 'rest';
      } else alive = true;
    }
    if (this.mode === 'bar') this.pos += (this.want - this.pos) * (1 - Math.exp(-34 * dt));
    // the bubble: glued to the finger while you hold it, elastic otherwise
    const goal = this.pos;
    const before = this.bubble;
    const follow = this.mode === 'bar' ? 70 : this.mode === 'page' ? 40 : 26;
    this.bubble += (goal - this.bubble) * (1 - Math.exp(-follow * dt));
    if (Math.abs(goal - this.bubble) < 0.0008) this.bubble = goal;
    else alive = true;
    // nearly there: set it down
    if (this.flying && this.mode !== 'bar' && Math.abs(this.bubble - this.target) < 0.3) {
      this.flying = false;
      this.liftTo = 0;
    }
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
    if (alive || this.mode === 'bar') this.kick();
  };

  // ---- the bubble
  setLift(v) {
    this.liftTo = still() ? 0 : v;
    this.kick();
  }
  grab() {
    this.mode = 'bar';
    this.flying = false;
    this.pending = null;
    this.vel = 0;
    this.want = this.pos;
    this.kick();
  }
  drag(pos) {
    this.want = clamp(pos, -1, this.max + 1);
    this.reach(Math.round(this.want)); // so the page is ready if you let go here
    this.kick();
  }
  // let go: on to the tab it's nearest to, or the next one if it was thrown (velocity in tabs per second)
  release(velocity = 0) {
    this.pos += (this.want - this.pos) * 0.5;
    const at = this.want;
    let to = Math.round(at);
    if (Math.abs(velocity) > 0.9) to = velocity > 0 ? Math.ceil(at - 0.08) : Math.floor(at + 0.08);
    to = clamp(to, 0, this.max);
    this.springTo(to, velocity);
    this.reach(to);
    this.pending = to;
  }
  springTo(to, velocity = 0) {
    this.target = to;
    this.rest = to;
    this.vel = clamp(velocity, -14, 14);
    this.mode = 'spring';
    // (it only leaves the bar if it's really going somewhere)
    this.flying = !still() && (this.lift > 0.5 || Math.abs(this.bubble - to) > 0.5);
    this.liftTo = this.flying ? 1 : 0;
    this.kick();
  }
  // a tap on a tab (or the app sending you there): bubble and page set off together
  go(to, { jump = false } = {}) {
    if (to === this.rest && to === this.page && this.mode === 'rest') return;
    this.pending = null;
    this.reach(to);
    if (jump) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.stopTurn();
      Object.assign(this, { pos: to, bubble: to, rest: to, target: to, vel: 0, stretch: 0, lift: 0, liftTo: 0, liftV: 0, flying: false, mode: 'rest' });
      this.swap(to);
      this.place();
      this.onSettle?.(to);
      return;
    }
    this.springTo(to);
    this.turn(to);
  }

  // ---- the page
  // The wall has to line up with itself whichever page it's behind, however far each is scrolled
  swap(to) {
    const a = this.panes[this.page];
    const b = this.panes[to];
    if (a && b && a !== b) {
      b.wy = mod(a.wy - a.inner.scrollTop + b.inner.scrollTop, WALL_H);
      b.outer.style.setProperty('--wy', `${b.wy}px`);
      b.outer.removeAttribute('inert');
    }
    this.page = to;
    this.show();
  }
  stopTurn() {
    const t = this.turning;
    this.turning = null;
    t?.anims.forEach((a) => a.cancel());
    clearTimeout(t?.timer);
  }
  turn(to) {
    if (to === this.page) {
      // changed your mind on the way out: what was leaving comes back
      if (this.turning) this.stopTurn();
      this.settleBack();
      return;
    }
    if (this.turning?.to === to) return;
    this.stopTurn();
    const from = this.page;
    const dir = Math.sign(to - from);
    const a = this.panes[from];
    const b = this.panes[to];
    const x = this.pull;
    this.pull = 0;
    if (!a || !b || !a.things.animate) {
      this.swap(to);
      this.onSettle?.(to);
      return;
    }
    const shift = still() ? 0 : 1;
    const see = 1 - 0.35 * (Math.abs(x) / NUDGE);
    const out = { duration: x ? 105 : 125, easing: 'cubic-bezier(0.4,0,1,1)', fill: 'forwards' };
    const turning = { to, anims: [], timer: 0 };
    this.turning = turning;
    const leave = a.things.animate(
      [{ transform: `translate3d(${x}px,0,0)`, opacity: see }, { transform: `translate3d(${x - dir * 18 * shift}px,0,0)`, opacity: 0 }],
      out
    );
    turning.anims.push(leave, a.lamps.animate([{ opacity: 1 }, { opacity: 0 }], out));
    a.things.style.transform = '';
    a.things.style.opacity = '';
    let done = false;
    const next = () => {
      if (done || this.turning !== turning) return;
      done = true;
      clearTimeout(turning.timer);
      this.swap(to);
      const came = turning.anims;
      const inn = { duration: 340, easing: 'cubic-bezier(0.22,1,0.36,1)' };
      turning.anims = [
        b.things.animate([{ transform: `translate3d(${dir * 30 * shift}px,0,0)`, opacity: 0 }, { opacity: 1, offset: 0.55 }, { transform: 'none', opacity: 1 }], inn),
        b.lamps.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-out' }),
      ];
      came.forEach((n) => n.cancel());
      turning.anims[0].onfinish = () => {
        if (this.turning === turning) this.turning = null;
      };
      // React hears about it once the new page is already moving
      requestAnimationFrame(() => setTimeout(() => this.page === to && this.onSettle?.(to), 0));
    };
    leave.onfinish = next;
    turning.timer = setTimeout(next, 260); // (an animation that never reports back)
  }

  // ---- a finger on the page
  holdPage() {
    if (this.turning && this.turning.to !== this.page) return false; // on its way out already
    if (this.turning) this.stopTurn();
    this.pending = null;
    this.mode = 'page';
    this.flying = false;
    this.liftTo = 0;
    this.vel = 0;
    this.armed = false;
    this.pullTo(0);
    return true;
  }
  pullTo(dx) {
    const dir = dx < 0 ? 1 : -1;
    const open = this.page + dir >= 0 && this.page + dir <= this.max;
    const reach = open ? NUDGE : 14;
    const x = Math.sign(dx) * reach * (1 - Math.exp(-Math.abs(dx) / (reach * 1.7)));
    this.pull = x;
    const p = this.panes[this.page];
    if (p) {
      p.things.style.transform = x ? `translate3d(${x.toFixed(2)}px,0,0)` : '';
      p.things.style.opacity = open && x ? (1 - 0.35 * (Math.abs(x) / NUDGE)).toFixed(3) : '';
    }
    if (open) this.reach(this.page + dir);
    const armed = open && Math.abs(dx) > ARMED;
    if (armed !== this.armed) {
      this.armed = armed;
      if (armed) triggerHaptic(5);
    }
    // the bubble leans the way you're going
    this.pos = this.page + (open ? dir * 0.34 * (Math.abs(x) / NUDGE) : dir * 0.05 * (Math.abs(x) / 14));
    this.kick();
  }
  letGoPage(dx, velocity = 0) {
    const dir = dx < 0 ? 1 : -1;
    const to = this.page + dir;
    const onward = -velocity * dir; // px per second, the way you were going
    const go = to >= 0 && to <= this.max && Math.abs(dx) > 14 && ((this.armed && onward > -120) || onward > 340);
    if (go) {
      this.springTo(to, 2 * dir);
      this.turn(to);
    } else {
      this.springTo(this.page);
      this.settleBack();
    }
  }
  settleBack() {
    const p = this.panes[this.page];
    const x = this.pull;
    this.pull = 0;
    if (!p) return;
    const o = p.things.style.opacity || 1;
    p.things.style.transform = '';
    p.things.style.opacity = '';
    if (x && p.things.animate) p.things.animate([{ transform: `translate3d(${x}px,0,0)`, opacity: o }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(0.22,1.25,0.36,1)' });
  }
  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.stopTurn();
  }
}
