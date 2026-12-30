// ============================================================================
// HOW THE CLUB WORKS: shown the first time you open the tab, and from the ? any
// time after.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { clubEngine, canonLook } from './ClubView.js';
import { Plate } from './ClubQuests.jsx';
import { Splash } from '../components/splash/Splash.jsx';
import { FitsArt, YardArt, useSteps } from '../components/splash/art.jsx';
import { opensAt } from './house.js';
import '../styles/helpart.css';

// Looks for the pictures in here (nobody real)
const LOOK_C = { gender: 'm', build: 1.5, skin: 'brown', hair: 'fade', hairColor: '#17110f', top: 'hoodie', topColor: '#2f5d50', bottom: 'cargo', bottomColor: '#3a3b40', shoeColor: '#f4f4f6', accent: '#f97316', expr: 'smile', shoe: 'court', shoeWay: 1, acc: { hat: 'cap', hatCol: 0, chain: true } };
const LOOK_B = { gender: 'f', build: 1, skin: 'tan', hair: 'ponytail', hairColor: '#1f1517', top: 'crop', topColor: '#8b5cf6', bottom: 'leggings', bottomColor: '#1d2030', shoeColor: '#f4f4f6', accent: '#a78bfa', expr: 'smirk', shoe: 'runner', shoeWay: 1, acc: { ears: 'hoops' } };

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

const FLEX = [['flex', 0, 'smug'], ['flex', 1, 'smug'], ['flex', 2, 'strain'], ['flex', 0, 'smug'], ['flex', 1, 'smug'], ['flex', 2, 'strain'], ['flex', 4, 'smug'], ['flex', 5, 'strain'], ['flex', 4, 'smug'], ['idle', 0, 'normal'], ['breath', 0, 'normal']];
const IDLE = [['idle', 0, 'normal'], ['breath', 0, 'normal']];
const CHEER = [['cheer', 0, 'laugh'], ['cheer', 1, 'laugh'], ['cheer', 2, 'laugh'], ['cheer', 3, 'laugh']];

// tap somebody: what they're up to, and the way to their page
const CURL = [['curl', 0, 'normal'], ['curl', 1, 'strain'], ['curl', 0, 'normal'], ['curl', 1, 'strain']];
function TapArt({ on, me }) {
  const k = useSteps(on, 8, 760);
  const open = k >= 2 && k < 7;
  return (
    <div className="h-club">
      <div className="cs-row">
        <Sprite cfg={LOOK_B} steps={IDLE} every={760} scale={2.6} yaw={30} />
        <Sprite cfg={me} steps={CHEER} every={260} scale={2.6} />
        <span className="h-him">
          <Sprite cfg={LOOK_C} steps={CURL} every={520} scale={2.6} />
          <i className={`h-tap ${k === 1 ? 'go' : ''}`} />
        </span>
      </div>
      <div className={`h-glass ${open ? 'in' : ''}`}>
        <span>
          <b>Sam</b>
          <small>Dumbbell curls</small>
          <u>
            <i style={{ width: open ? '74%' : 0 }} />
          </u>
        </span>
        <em>
          Open profile
          <i className={`h-tap ${k === 5 ? 'go' : ''}`} />
        </em>
      </div>
    </div>
  );
}
// the cat: twice, and he's yours for a second
function CatArt({ on }) {
  const k = useSteps(on, 9, 420);
  const cfg = clubEngine().CATLIFE?.CFG || { cat: true };
  const happy = k >= 4;
  return (
    <div className="h-cat">
      <Sprite cfg={cfg} key={happy ? 'h' : 's'} steps={happy ? [['petted', 0, 'happy'], ['petted', 2, 'happy'], ['petted', 4, 'happy']] : [['sit', 0, 'normal'], ['sit', 1, 'normal']]} every={happy ? 180 : 420} scale={5} yaw={happy ? 40 : 0} />
      <i className={`h-tap ${k === 2 ? 'go' : ''}`} style={{ top: '62%', animationDuration: '400ms' }} />
      <i className={`h-tap ${k === 3 ? 'go' : ''}`} style={{ top: '62%', animationDuration: '400ms' }} />
      {happy && [0, 1, 2].map((i) => <svg key={i} viewBox="0 0 7 6" style={{ '--i': i }}><path d="M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z" fill="#FF6B81" /></svg>)}
    </div>
  );
}

export function ClubSplash({ look, hasAvatar, from = null, onClose, onCreate }) {
  const me = { ...look, build: 1 };
  const drip = { ...look, build: 1.6, acc: { ...(look.acc || {}), hat: 'crown', chain: true } };
  const pages = [
    {
      k: 'welcome',
      title: 'Your clubhouse',
      body: 'Your whole squad lives here, doing what you really do. Tap anybody to see what they’re up to.',
      art: (on) => <TapArt on={on} me={me} />,
    },
    {
      k: 'gains',
      tone: '#22C55E',
      title: 'Train and it grows',
      body: 'The more you train, the bigger you get. Run out of rest days and you shrink.',
      art: () => (
        <div className="cs-row cs-gains">
          {[0.5, 1.1, 2].map((b, i) => (
            <div key={b} className="cs-g" style={{ animationDelay: `${i * 140}ms` }}>
              <Sprite cfg={{ ...look, top: 'tank', topColor: '#22252f', outer: 'none', build: b }} steps={i === 2 ? FLEX : IDLE} every={i === 2 ? 330 : 700} scale={2.4} />
              <span>{[25, 55, 100][i]}%</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      k: 'plates',
      tone: '#F59E0B',
      title: 'Earn Plates',
      body: 'Your first workout each day pays, more on a long streak. Quests pay too.',
      art: () => (
        <div className="cs-row cs-plates">
          <div className="cs-coins" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span key={i} style={{ animationDelay: `${i * 180}ms` }}>
                <Plate className="cs-coin" />
              </span>
            ))}
          </div>
          <Sprite cfg={drip} steps={FLEX} every={330} scale={3.1} />
          <span className="cs-lock" aria-hidden="true">
            <Lock strokeWidth={2.4} />
            <b>
              <Plate className="cs-mini" /> 1,800
            </b>
          </span>
        </div>
      ),
    },
    { k: 'fits', tone: '#3B82F6', plain: true, title: 'Dress up', body: 'Plates buy hats, chains and jackets. Save up to nine outfits.', art: (on) => <FitsArt on={on} /> },
    { k: 'house', bleed: true, plain: true, tone: '#10B981', title: 'The house grows', body: `Every workout your squad does counts. At ${opensAt('yard')} the yard opens, and there’s more after that.`, art: (on) => <YardArt on={on} at={opensAt('yard')} /> },
    { k: 'cat', tone: '#F0994A', title: 'That’s Kitkat', body: 'He does what he wants. Double tap to pet him.', art: (on) => <CatArt on={on} /> },
  ].map((q) => (q.plain ? q : { ...q, art: (on) => <div className="cs">{q.art(on)}</div> }));
  return <Splash pixel pages={pages} label="How the Club works" from={from} onClose={onClose} cta={hasAvatar ? null : { label: 'Create my avatar', onClick: onCreate }} />;
}
