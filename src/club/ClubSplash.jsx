// ============================================================================
// HOW THE CLUB WORKS: a short story shown the first time you open the tab
// (and from the ? at the top any time after).
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ArrowRight, ChevronLeft, Lock, Maximize2, Cat } from 'lucide-react';
import { clubEngine, canonLook, DEMO_CAST } from './ClubView.js';
import { Plate } from './ClubQuests.jsx';
import { triggerHaptic } from '../lib/feedback.js';

// a live little avatar: cycles through a few poses
function Sprite({ cfg, steps = [['idle', 0, 'normal']], every = 420, scale = 3, yaw = 0, className = '' }) {
  const ref = useRef(null);
  const [k, setK] = useState(0);
  const key = JSON.stringify(cfg);
  useEffect(() => {
    if (steps.length < 2) return undefined;
    const iv = setInterval(() => setK((x) => x + 1), every);
    return () => clearInterval(iv);
  }, [steps.length, every]);
  useEffect(() => {
    const { CLUB, AV } = clubEngine();
    const c = ref.current;
    if (!c) return;
    c.width = AV.W;
    c.height = AV.H;
    const [pose, frame, face] = steps[k % steps.length];
    let live = true;
    CLUB.when(canonLook(cfg), pose, frame, { face, yaw }, (img) => {
      if (!live) return;
      const g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      g.imageSmoothingEnabled = false;
      g.drawImage(img, 0, 0);
    });
    // warm the next pose
    const nx = steps[(k + 1) % steps.length];
    CLUB.want(canonLook(cfg), nx[0], nx[1], { face: nx[2], yaw });
    return () => {
      live = false;
    };
  }, [key, k, yaw]); // eslint-disable-line react-hooks/exhaustive-deps
  const { AV } = clubEngine();
  return <canvas ref={ref} className={`cs-sprite ${className}`} style={{ width: AV.W * scale, height: AV.H * scale }} aria-hidden="true" />;
}

const FLEX = [['flex', 0, 'normal'], ['flex', 1, 'smug'], ['flex', 2, 'smug'], ['flex', 1, 'smug'], ['flex', 4, 'laugh'], ['flex', 5, 'laugh'], ['idle', 0, 'normal'], ['breath', 0, 'normal']];
const IDLE = [['idle', 0, 'normal'], ['breath', 0, 'normal']];
const CHEER = [['cheer', 0, 'laugh'], ['cheer', 1, 'laugh'], ['cheer', 2, 'laugh'], ['cheer', 3, 'laugh']];

export function ClubSplash({ look, hasAvatar, onClose, onCreate, theme }) {
  const [page, setPage] = useState(0);
  const [dir, setDir] = useState(1);
  const [leaving, setLeaving] = useState(false);
  const me = { ...look, build: 1 };
  const marcus = DEMO_CAST[0].cfg;
  const maya = DEMO_CAST[3].cfg;
  const priya = DEMO_CAST[1].cfg;
  const drip = { ...look, build: 1.6, acc: { ...(look.acc || {}), hat: 'crown', chain: true } };
  const pages = [
    {
      k: 'welcome',
      title: 'Welcome to the Club',
      body: 'Your squad’s own pixel clubhouse. Everyone’s avatar lives here and acts out what you do in real life.',
      art: (
        <div className="cs-row">
          <Sprite cfg={priya} steps={IDLE} every={760} className="cs-side" yaw={30} />
          <Sprite cfg={me} steps={CHEER} every={260} scale={3.4} />
          <Sprite cfg={marcus} steps={IDLE} every={700} className="cs-side" yaw={-30} />
        </div>
      ),
    },
    {
      k: 'gains',
      title: 'Gains are earned',
      body: 'Everyone starts at 25%. Every day you train, your avatar bulks up a little. Miss a day that isn’t one of your rest days and it slims down a bit. Past 55%, every bit of muscle takes more work.',
      art: (
        <div className="cs-row cs-gains">
          {[0.5, 1.1, 2].map((b, i) => (
            <div key={b} className="cs-g" style={{ animationDelay: `${i * 140}ms` }}>
              <Sprite cfg={{ ...look, top: 'tank', topColor: '#22252f', outer: 'none', build: b }} steps={i === 2 ? FLEX : IDLE} every={i === 2 ? 330 : 700} scale={2.3} />
              <span>{[25, 55, 100][i]}%</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      k: 'plates',
      title: 'Earn Plates',
      body: 'Your first workout of the day pays out Plates, and the longer your streak, the more it pays. PRs and solid sessions add a little, quests pay extra. You start with 500: spend them in Customize on fits, kicks and accessories.',
      art: (
        <div className="cs-row cs-plates">
          <div className="cs-coins" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span key={i} style={{ animationDelay: `${i * 180}ms` }}>
                <Plate className="cs-coin" />
              </span>
            ))}
          </div>
          <Sprite cfg={drip} steps={FLEX} every={330} scale={3} />
          <span className="cs-lock" aria-hidden="true">
            <Lock strokeWidth={2.4} />
            <b>
              <Plate className="cs-mini" /> 1,800
            </b>
          </span>
        </div>
      ),
    },
    {
      k: 'quests',
      title: 'Quests',
      body: 'Weekly quests, squad quests and one-time milestones sit under the clubhouse. Your first 2 workouts each day count toward them. Tap Claim when one’s done.',
      art: (
        <div className="cs-quests" aria-hidden="true">
          {[
            ['Hit your goal', 30, 0],
            ['Same-day sweat', 25, 1],
            ['First PR', 10, 2],
          ].map(([t, r, i]) => (
            <div key={t} className="cs-q" style={{ animationDelay: `${i * 160}ms` }}>
              <b>{t}</b>
              <span className="cs-qbar">
                <i style={{ animationDelay: `${300 + i * 260}ms` }} />
              </span>
              <span className="cs-qclaim" style={{ animationDelay: `${1300 + i * 260}ms` }}>
                Claim <Plate className="cs-mini" /> {r}
              </span>
            </div>
          ))}
        </div>
      ),
    },
    {
      k: 'squad',
      title: 'Your squad, live',
      body: 'Squadmates move in once they make their avatar (Marcus lives here no matter what). Watch them train live, hit PRs and roast you to your face. The sky follows the real sunset, and it’s lights out at 11 PM.',
      art: (
        <div className="cs-row cs-talk">
          <div className="cs-say">
            <span className="cs-bubble">LIGHTWEIGHT 😤</span>
            <Sprite cfg={maya} steps={FLEX} every={330} scale={2.8} />
          </div>
          <Sprite cfg={me} steps={[['idle', 0, 'shock'], ['idle', 0, 'shock'], ['idle', 0, 'angry']]} every={600} scale={2.8} yaw={-36} />
        </div>
      ),
      extra: (
        <>
          <p className="cs-tip">
            <Maximize2 /> Tap the corner to go full screen
          </p>
          <p className="cs-tip">
            <Cat /> Kitkat’s the cat. Tap him to pet him
          </p>
        </>
      ),
    },
  ];
  const last = page === pages.length - 1;
  const go = (d) => {
    const n = Math.max(0, Math.min(pages.length - 1, page + d));
    if (n === page) return;
    triggerHaptic(6);
    setDir(d);
    setPage(n);
  };
  const close = (then) => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(() => {
      onClose();
      then?.();
    }, 260);
  };
  // swipe between pages
  const sx = useRef(null);
  const onDown = (e) => {
    sx.current = e.clientX;
  };
  const onUp = (e) => {
    if (sx.current === null) return;
    const dx = e.clientX - sx.current;
    sx.current = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
  };
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });
  const p = pages[page];
  // on <body>, above everything (with the app's colours)
  const vars = theme ? { '--accent': theme.accent, '--accent-soft': theme.soft, '--accent-muted': theme.muted, '--accent-fg': theme.fg } : undefined;
  return createPortal(
    <div className={`club-splash${leaving ? ' out' : ''}${theme?.light ? ' light' : ''}`} style={vars} role="dialog" aria-modal="true" aria-label="How the Club works">
      <div className="cs-shade" onClick={() => close()} />
      <div className="cs-card" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => (sx.current = null)}>
        <button className="cs-x" onClick={() => close()} aria-label="Close">
          <X />
        </button>
        <div key={p.k} className={`cs-page ${dir > 0 ? 'in-r' : 'in-l'}`}>
          <div className="cs-art">{p.art}</div>
          <h2 className="cs-title">{p.title}</h2>
          <p className="cs-body">{p.body}</p>
          {p.extra}
        </div>
        <div className="cs-dots" aria-hidden="true">
          {pages.map((q, i) => (
            <i key={q.k} className={i === page ? 'on' : ''} />
          ))}
        </div>
        <div className="cs-nav">
          {page > 0 ? (
            <button className="cs-back" onClick={() => go(-1)} aria-label="Back">
              <ChevronLeft />
            </button>
          ) : (
            <button className="cs-skip" onClick={() => close()}>
              Skip
            </button>
          )}
          {last ? (
            <button className="cs-next" onClick={() => close(hasAvatar ? null : onCreate)}>
              {hasAvatar ? 'Let’s go' : 'Create my avatar'}
              <ArrowRight />
            </button>
          ) : (
            <button className="cs-next" onClick={() => go(1)}>
              Next
              <ArrowRight />
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
