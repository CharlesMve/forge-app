// ============================================================================
// QUESTS: under the clubhouse. Weekly quests, squad quests and one-time
// milestones, each paying Plates when you claim them. Plus the one-off back
// pay card the first time the Club opens.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Target, Repeat2, Layers, Trophy, Sun, Dumbbell, Flame, Weight, Users, Radio, MessageCircle, Swords, Check, CalendarDays,
  TrendingUp, Shirt, UserPlus, Medal, ChevronDown, Lock,
} from 'lucide-react';
import { PLATE_SVG } from './plateIcon.js';
import { flyCoins, bump } from './coinFx.js';
import { OnWall } from '../app/Wall.jsx';
import { triggerHaptic, playCoin } from '../lib/feedback.js';

const ICONS = {
  goal: Target,
  b2b: Repeat2,
  sets: Layers,
  pr: Trophy,
  weekend: Sun,
  big: Dumbbell,
  three: Flame,
  volume: Weight,
  's-sameday': Users,
  's-together': Radio,
  's-talk': MessageCircle,
  's-allin': Swords,
};
const MS_ICONS = { workouts: Dumbbell, prs: Trophy, streak: Flame, gains: TrendingUp, avatar: Shirt, squad: UserPlus };

export function Plate({ className = 'cq-plate' }) {
  return <span className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: PLATE_SVG }} />;
}

const fmtK = (v) => (v >= 10000 ? `${(v / 1000).toFixed(v >= 100000 ? 0 : 1)}k` : Math.round(v).toLocaleString('en-US'));
// a pop of confetti from a button (DOM, a second or so)
function burstConfetti(el) {
  const r = el?.getBoundingClientRect?.();
  if (!r || !document.body.animate || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  const layer = document.createElement('div');
  layer.className = 'forge-coin-layer';
  document.body.append(layer);
  const cols = ['#FDE68A', '#F59E0B', '#F472B6', '#60A5FA', '#34D399', '#A78BFA', '#FB7185'];
  const n = 34;
  let left = n;
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.className = 'forge-confetto';
    c.style.background = cols[i % cols.length];
    layer.append(c);
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
    const sp = 90 + Math.random() * 170;
    const dx = Math.cos(ang) * sp;
    const dy = Math.sin(ang) * sp;
    const a = c.animate(
      [
        { transform: `translate(${x}px, ${y}px) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${x + dx}px, ${y + dy}px) rotate(${360 + Math.random() * 360}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${x + dx * 1.15}px, ${y + dy + 160}px) rotate(${720 + Math.random() * 360}deg)`, opacity: 0 },
      ],
      { duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'both' }
    );
    a.onfinish = () => {
      c.remove();
      if (--left === 0) layer.remove();
    };
  }
}

const resetsIn = (now = new Date()) => {
  const day = (now.getDay() + 6) % 7; // Mon = 0
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (7 - day), 0, 0, 0);
  const h = Math.max(1, Math.round((next - now) / 3600000));
  return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h`;
};

const Clipboard = () => (
  <>
    <i className="paper cq-sheet" aria-hidden="true" />
    <i className="cq-clip" aria-hidden="true" />
  </>
);

function QuestRow({ q, icon: Icon, onClaim, delay = 0, fmt = (v) => v }) {
  const ready = q.reached && !q.claimed;
  const pct = Math.round((Math.min(q.progress, q.target) / Math.max(1, q.target)) * 100);
  const [shown, setShown] = useState(0);
  const btn = useRef(null);
  useEffect(() => {
    const t = setTimeout(() => setShown(q.claimed || ready ? 100 : pct), 80 + delay);
    return () => clearTimeout(t);
  }, [pct, ready, q.claimed, delay]);
  return (
    <div className={`cq-row${q.claimed ? ' done' : ready ? ' ready' : ''}`} style={{ animationDelay: `${delay}ms` }}>
      <span className="cq-ic">{q.claimed ? <Check strokeWidth={3} /> : <Icon strokeWidth={2.2} />}</span>
      <div className="cq-mid">
        <p className="cq-t">{q.title}</p>
        <p className="cq-d">{q.desc}</p>
        {!q.claimed && (
          <div className="cq-prog">
            <div className="cq-bar">
              <i style={{ width: `${shown}%` }} />
            </div>
            {(ready || q.target > 1) && <span className="cq-n">{ready ? 'Done!' : `${fmt(q.progress)}/${fmt(q.target)}`}</span>}
          </div>
        )}
      </div>
      <div className="cq-r">
        {q.claimed ? (
          <span className="cq-got">
            +{q.reward}
            <Plate />
          </span>
        ) : ready ? (
          <button ref={btn} className="cq-claim" onClick={() => onClaim(q, btn.current)}>
            Claim
            <span className="cq-amt">
              <Plate />
              {q.reward}
            </span>
          </button>
        ) : (
          <span className="cq-rew">
            <Plate />
            {q.reward}
          </span>
        )}
      </div>
    </div>
  );
}

export function ClubQuests({ plates, coinTarget, sound = true, goTab, inSquad }) {
  const [allMs, setAllMs] = useState(false);
  const [paid, setPaid] = useState(false);
  const bpBtn = useRef(null);
  const claim = (q, el) => {
    const amt = plates.claim(q);
    if (!amt) return;
    triggerHaptic([10, 40, 16]);
    if (sound) playCoin();
    const target = coinTarget();
    flyCoins(el, target, { n: Math.min(12, 4 + Math.round(amt / 12)), onLand: () => bump(coinTarget()) });
  };
  const claimAll = (el) => {
    const amt = plates.claimAll(plates.readyList);
    if (!amt) return;
    triggerHaptic([12, 40, 12, 40, 20]);
    burstConfetti(el);
    if (sound) {
      playCoin();
      setTimeout(() => playCoin(), 240);
    }
    flyCoins(el, coinTarget(), { n: 16, onLand: () => bump(coinTarget()) });
  };
  const collect = () => {
    // (what the card said, so it still says it once it's collected)
    const was = { gift: plates.gift, backPay: plates.backPay, backPayDays: plates.backPayDays, welcome: plates.welcome };
    const amt = plates.collectBackPay();
    if (!amt) return;
    triggerHaptic([14, 50, 14, 50, 22]);
    burstConfetti(bpBtn.current);
    if (sound) {
      playCoin();
      setTimeout(() => playCoin(), 260);
    }
    setPaid(was);
    flyCoins(bpBtn.current, coinTarget(), { n: 16, onLand: () => bump(coinTarget()) });
  };

  const ms = useMemo(() => {
    const rank = (m) => (m.reached && !m.claimed ? 0 : !m.reached ? 1 : 2);
    return [...plates.milestones].sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? b.progress / b.target - a.progress / a.target : 0));
  }, [plates.milestones]);
  const msDone = plates.milestones.filter((m) => m.claimed).length;
  const msShown = allMs ? ms : ms.slice(0, 3);
  const ready = plates.readyList.length;
  const w = paid || plates;

  if (!plates.started) {
    return (
      <section className="cq">
        <OnWall as="div" className="cq-head">
          <h3 className="w-head">Quests</h3>
        </OnWall>
        <div className="cq-card cq-wait">
          <Clipboard />
          <span className="cq-spin" aria-hidden="true" />
          {typeof navigator !== 'undefined' && navigator.onLine === false ? 'Your Plates show up once you’re back online.' : 'Setting up your Plates…'}
        </div>
      </section>
    );
  }

  return (
    <section className="cq">
      {(plates.welcome > 0 || paid) && (
        <div className={`paper cq-bp${paid ? ' paid' : ''}`}>
          <i className="tape" aria-hidden="true" />
          <p className="cq-bp-k">Welcome to the Club. Pay to you:</p>
          <p className="cq-bp-t">
            {w.backPay > 0
              ? `${w.gift} Plates to start, plus back pay for ${w.backPayDays} ${w.backPayDays === 1 ? 'day' : 'days'} of training`
              : `${w.gift || 500} Plates to start. Go treat yourself`}
          </p>
          <div className="cq-bp-r">
            <span className="sig" aria-hidden="true">
              the Club
            </span>
            {paid ? (
              <span className="cq-got big">
                <Check strokeWidth={3} />
                Collected
              </span>
            ) : (
              <button ref={bpBtn} className="cq-claim big" onClick={collect}>
                Cash it
                <span className="cq-amt">
                  <Plate />
                  {plates.welcome.toLocaleString('en-US')}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      <OnWall as="div" className="cq-head">
        <h3 className="w-head">
          Quests{ready > 0 && <span className="cq-badge">{ready}</span>}
        </h3>
        <span className="w-note">new ones in {resetsIn()}</span>
      </OnWall>
      <div className="cq-card">
        <Clipboard />
        {ready > 1 && (
          <div className="cq-all">
            <span>{ready} to collect</span>
            <button className="cq-claim big" onClick={(e) => claimAll(e.currentTarget)}>
              Claim all
              <span className="cq-amt">
                <Plate />
                {plates.readyList.reduce((s, q) => s + q.reward, 0)}
              </span>
            </button>
          </div>
        )}
        <p className="cq-sub">
          <CalendarDays /> This week
        </p>
        {plates.weekly.map((q, i) => (
          <QuestRow key={q.key} q={q} icon={ICONS[q.id] || Target} onClaim={claim} delay={i * 70} fmt={q.id === 'volume' ? fmtK : (v) => v} />
        ))}
        <p className="cq-sub">
          <Users /> Squad
        </p>
        {plates.squad.length > 0 ? (
          plates.squad.map((q, i) => <QuestRow key={q.key} q={q} icon={ICONS[q.id] || Users} onClaim={claim} delay={210 + i * 70} />)
        ) : (
          <div className="cq-lock">
            <span className="cq-ic">
              <Lock strokeWidth={2.2} />
            </span>
            <p>{inSquad ? 'Squad quests start when someone joins your squad.' : 'Squad quests unlock when you’re in a squad.'}</p>
            {!inSquad && (
              <button className="cq-go" onClick={() => goTab?.('squad')}>
                Squad
              </button>
            )}
          </div>
        )}
        {plates.countsToday >= 2 && <p className="cq-note">Today’s first 2 workouts are in. More today won’t move your quests.</p>}
      </div>

      <OnWall as="div" className="cq-head">
        <h3 className="w-head">Milestones</h3>
        <span className="w-note">
          {msDone} of {plates.milestones.length}
        </span>
      </OnWall>
      <div className="cq-card">
        <Clipboard />
        {msShown.map((m, i) => (
          <QuestRow key={m.key} q={m} icon={MS_ICONS[m.stat] || Medal} onClaim={claim} delay={i * 60} fmt={(v) => (m.stat === 'gains' ? `${v}%` : v)} />
        ))}
        <button className={`cq-more${allMs ? ' on' : ''}`} onClick={() => setAllMs((v) => !v)}>
          {allMs ? 'Show less' : `See all ${plates.milestones.length}`}
          <ChevronDown />
        </button>
      </div>
    </section>
  );
}
