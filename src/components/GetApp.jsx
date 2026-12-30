// ============================================================================
// THE TITLE SCREEN, FOR ANYBODY WHO ISN'T IN THE APP YET.
// On an iPhone: a little phone that does it over and over, exactly the way this
// browser does it, and the same steps in writing. Anywhere else: iPhone only.
// ============================================================================
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Ellipsis, Menu, RotateCw, Share, SquarePlus, TextSearch, ChevronDown, Glasses, Bookmark, Files, Flame, Dumbbell, TrendingUp, Users, House } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { OnWall } from '../app/Wall.jsx';
import { Tube } from './NeonSign.jsx';
import { Segmented } from './ui.jsx';
import { IOS } from '../lib/device.js';
import icon from '../assets/icon.webp';
import '../styles/getapp.css';

const I = ({ of: Icon }) => (
  <i className="ga-key">
    <Icon strokeWidth={2.4} aria-hidden="true" />
  </i>
);
const ADD = <b>Add to Home Screen</b>;
const SEE = <small>Already see it? Start here.</small>; // (Safari's tabs set to Bottom or Top)
// what to do, and what the little phone does meanwhile: [scene, what the finger taps, which step it is]
const NEW = [['page', 'first', 0], ['menu', 'share', 1], ['sheet', 'more', 2], ['all', 'add', 2], ['name', 'ok', 3], ['home', 'icon', 4], ['open', null, 4]];
const OLD = {
  look: 'share',
  steps: [<>Tap <I of={Share} /> at the bottom</>, <>Scroll down, tap {ADD}</>, <>Tap <b>Add</b></>],
  play: [['page', 'first', 0], ['sheet', 'scroll', 1], ['all', 'add', 1], ['name', 'ok', 2], ['home', 'icon', 3], ['open', null, 3]],
};
const WAYS = {
  27: { look: 'menu', steps: [<>Tap <I of={Menu} /> left of the address</>, <>Tap <I of={Share} /> <b>Share</b> {SEE}</>, <><b>View More</b>, then {ADD}</>, <>Tap <b>Add</b></>], play: NEW },
  26: { look: 'dots', steps: [<>Tap <I of={Ellipsis} /> right of the address</>, <>Tap <I of={Share} /> <b>Share</b> {SEE}</>, <><b>View More</b>, then {ADD}</>, <>Tap <b>Add</b></>], play: NEW },
  18: OLD,
  17: OLD,
  chrome: {
    look: 'chrome',
    steps: [<>Tap <I of={Share} /> right of the address</>, <><b>View More</b> or scroll, then {ADD}</>, <>Tap <b>Add</b></>],
    play: [['page', 'first', 0], ['sheet', 'more', 1], ['all', 'add', 1], ['name', 'ok', 2], ['home', 'icon', 3], ['open', null, 3]],
  },
};
const JUST_OPEN = [['home', 'icon', 0], ['open', null, 0]];

// ---------------------------------------------------------------- the little phone
function LittlePhone({ way, play, onStep }) {
  const [n, setN] = useState(0);
  const [press, setPress] = useState(false);
  const [scene, tap, step] = play[n];
  const screen = useRef(null);
  const finger = useRef(null);
  const site = window.location.host || 'vexel';
  useEffect(() => {
    onStep?.(step);
  }, [step, onStep]);
  // the finger goes to what it's about to tap, taps it, and that's the next picture
  useLayoutEffect(() => {
    const ts = [];
    const at = (ms, fn) => ts.push(setTimeout(fn, ms));
    setPress(false);
    if (!tap) {
      if (finger.current) finger.current.style.opacity = 0;
      at(2600, () => setN(0));
      return () => ts.forEach(clearTimeout);
    }
    at(520, () => {
      const el = screen.current?.querySelector(`[data-t="${tap}"]`);
      const f = finger.current;
      if (!el || !f) return;
      let x = el.offsetWidth / 2;
      let y = el.offsetHeight / 2;
      for (let q = el; q && q !== screen.current; q = q.offsetParent) {
        x += q.offsetLeft;
        y += q.offsetTop;
      }
      if (tap === 'add') y -= 43; // (the list's been pulled up)
      f.style.opacity = 1;
      f.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    });
    at(1280, () => setPress(true));
    at(tap === 'scroll' ? 2050 : 1700, () => setN((k) => (k + 1) % play.length));
    return () => ts.forEach(clearTimeout);
  }, [n, tap, play.length]);
  const top = way === 'chrome';
  const Row = ({ of: Icon, t, children }) => (
    <span data-t={t} className={press && tap === t ? 'hit' : ''}>
      {children}
      <Icon strokeWidth={2.1} />
    </span>
  );
  return (
    <div className={`ga-phone s-${scene} w-${way || 'none'} ${top && scene === 'page' ? 'up' : ''}`} aria-hidden="true">
      <div className="ga-screen" ref={screen}>
        {/* this page, in the browser */}
        <div className="ga-page">
          <b>Vexel</b>
          <u />
          <u />
        </div>
        {way && (
          <div className={`ga-bar ${top ? 'top' : ''}`}>
            <span className="ga-pill">
              {way === 'menu' && <em data-t="first" className={press && tap === 'first' ? 'hit' : ''}><Menu strokeWidth={2.4} /></em>}
              <small>{site}</small>
              {top ? <em data-t="first" className={press && tap === 'first' ? 'hit' : ''}><Share strokeWidth={2.3} /></em> : <RotateCw strokeWidth={2.2} />}
            </span>
            {way === 'dots' && <em data-t="first" className={`round ${press && tap === 'first' ? 'hit' : ''}`}><Ellipsis strokeWidth={2.6} /></em>}
            {way === 'menu' && <em className="round"><Files strokeWidth={2.1} /></em>}
            {way === 'share' && (
              <span className="ga-tools">
                <s>‹</s>
                <s>›</s>
                <em data-t="first" className={press && tap === 'first' ? 'hit' : ''}><Share strokeWidth={2.2} /></em>
                <Bookmark strokeWidth={2.1} />
                <Files strokeWidth={2.1} />
              </span>
            )}
          </div>
        )}
        {(way === 'menu' || way === 'dots') && (
          <div className="ga-menu">
            <Row of={Share} t="share">Share</Row>
            <span className="dim"><u /></span>
            <span className="dim"><u style={{ width: 62 }} /></span>
          </div>
        )}
        {way && (
          <div className="ga-sheet">
            <p>
              <img src={icon} alt="" />
              <span>
                Vexel
                <small>{site}</small>
              </span>
            </p>
            {/* the newer ones start with a few round buttons, and the rest behind the last of them */}
            {way !== 'share' && (
              <div className="ga-round">
                {[Copy, Bookmark, Glasses].map((T, i) => (
                  <span key={i}>
                    <i><T strokeWidth={2.1} /></i>
                    <u />
                  </span>
                ))}
                <span data-t="more" className={press && tap === 'more' ? 'hit' : ''}>
                  <i><ChevronDown strokeWidth={2.5} /></i>
                  <small>View More</small>
                </span>
              </div>
            )}
            <div className="ga-rows">
              <div>
                <Row of={Copy}>Copy</Row>
                <span className="dim" data-t="scroll"><u style={{ width: 92 }} /></span>
                <Row of={TextSearch}>Find on Page</Row>
                <Row of={SquarePlus} t="add">Add to Home Screen</Row>
              </div>
            </div>
          </div>
        )}
        {way && (
          <div className="ga-sheet ga-name">
            <p className="ga-head">
              <span />
              <span>Add to Home Screen</span>
              <em data-t="ok" className={press && tap === 'ok' ? 'hit' : ''}>Add</em>
            </p>
            <p>
              <img src={icon} alt="" />
              <span>
                Vexel
                <small>{site}</small>
              </span>
            </p>
            {way !== 'share' && (
              <p className="ga-tog">
                Open as Web App <i />
              </p>
            )}
          </div>
        )}
        {/* the Home Screen, and in */}
        <div className="ga-home">
          {Array.from({ length: 11 }, (_, i) => (i === 6 ? <span key={i} data-t="icon" className={`me ${press && tap === 'icon' ? 'hit' : ''}`}><img src={icon} alt="" /><small>Vexel</small></span> : <span key={i} style={{ '--h': [212, 140, 28, 330, 48, 265, 0, 190, 12, 230, 95][i] }}><u /></span>))}
        </div>
        <div className="ga-app">
          <b>Vexel</b>
          <span className="ga-tabs">
            {[Flame, Dumbbell, TrendingUp, Users, House].map((T, i) => (
              <T key={i} strokeWidth={2.3} />
            ))}
          </span>
        </div>
        <span ref={finger} className={`a-finger ga-finger ${press ? 'down' : ''} ${press && tap === 'scroll' ? 'pull' : ''}`} />
      </div>
    </div>
  );
}

// `onBackup`: this browser has somebody's workouts in it already, and they don't come along by themselves
export function GetApp({ device, way: found, accent = '#3B82F6', onBackup = null }) {
  const [way, setWay] = useState(found); // (the one it can tell you're on; pick another if it's wrong)
  const [step, setStep] = useState(0);
  const [copied, setCopied] = useState(false);
  const how = WAYS[way];
  const phone = device === 'iphone';
  const play = useMemo(() => how?.play || JUST_OPEN, [how]);
  const site = window.location.host;
  const copy = () => {
    triggerHaptic(10);
    navigator.clipboard?.writeText(`${window.location.origin}/`).then(() => setCopied(true), () => {});
  };
  return (
    <main className={`ga ${phone ? '' : 'other'}`}>
      <OnWall as="p" className="w-head ga-hi">
        Welcome to
      </OnWall>
      <h1 className="sign on onb-sign ga-sign" aria-label="Vexel" style={{ '--accent': accent }}>
        <span className="sign-board" aria-hidden="true">
          <i className="bolt tl" />
          <i className="bolt tr" />
          <i className="bolt bl" />
          <i className="bolt br" />
        </span>
        <span className="sign-sheen" aria-hidden="true" />
        <Tube text="Vexel" className="line" />
      </h1>
      <OnWall as="p" className="w-note ga-say">
        {!phone ? 'Vexel only works on iPhone.' : how ? 'Put it on your Home Screen to get in.' : 'Open this page in Safari to get in.'}
      </OnWall>

      <section className="plate ga-card">
        <i className="bolt tl" aria-hidden="true" />
        <i className="bolt tr" aria-hidden="true" />
        <i className="bolt bl" aria-hidden="true" />
        <i className="bolt br" aria-hidden="true" />
        <div className="ga-art">
          <LittlePhone key={way || device} way={how?.look || null} play={play} onStep={setStep} />
        </div>
        {IOS.includes(way) && <Segmented value={way} onChange={setWay} options={IOS.map((v) => ({ value: v, label: `iOS ${v}` }))} size="sm" className="ga-ios" />}
        {how ? (
          <ol className="ga-steps">
            {[...how.steps, <>Open <b>Vexel</b> from your Home Screen</>].map((s, i) => (
              <li key={i} className={i === step ? 'on' : ''}>
                <em>{i + 1}</em>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        ) : (
          <div className="ga-go">
            <p>{phone ? 'Copy the link, open Safari and paste it in.' : 'On your iPhone, go to'}</p>
            {!phone && <b>{site}</b>}
            {phone && (
              <button onClick={copy} className="press w-full min-h-[52px] font-extrabold text-[16.5px] flex items-center justify-center gap-2">
                {copied ? <Check className="w-5 h-5" strokeWidth={3} /> : <Copy className="w-5 h-5" />} {copied ? 'Copied' : 'Copy the link'}
              </button>
            )}
          </div>
        )}
      </section>
      {onBackup && (
        <button onClick={onBackup} className="ga-back">
          Got workouts in here already? <b>Save them first</b>
        </button>
      )}
    </main>
  );
}
