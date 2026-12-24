// ============================================================================
// HOW THE CLUB WORKS: shown the first time you open the tab, and from the ? any
// time after. Three cards; the rest you find by poking around.
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { clubEngine, canonLook } from './ClubView.js';
import { Plate } from './ClubQuests.jsx';
import { Splash } from '../components/splash/Splash.jsx';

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

export function ClubSplash({ look, hasAvatar, from = null, onClose, onCreate }) {
  const me = { ...look, build: 1 };
  const drip = { ...look, build: 1.6, acc: { ...(look.acc || {}), hat: 'crown', chain: true } };
  const pages = [
    {
      k: 'welcome',
      title: 'Your clubhouse',
      body: 'Your whole squad lives here. Avatars act out what you really do.',
      art: () => (
        <div className="cs-row">
          <Sprite cfg={LOOK_B} steps={IDLE} every={760} className="cs-side" yaw={30} />
          <Sprite cfg={me} steps={CHEER} every={260} scale={3.4} />
          <Sprite cfg={LOOK_C} steps={IDLE} every={700} className="cs-side" yaw={-30} />
        </div>
      ),
    },
    {
      k: 'gains',
      tone: '#22C55E',
      title: 'Train and it grows',
      body: 'Run out of rest days and it shrinks.',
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
  ].map((q) => ({ ...q, art: () => <div className="cs">{q.art()}</div> }));
  return <Splash pixel pages={pages} label="How the Club works" from={from} onClose={onClose} cta={hasAvatar ? null : { label: 'Create my avatar', onClick: onCreate }} />;
}
