// ============================================================================
// THE PICTURES IN THE VEXEL UPDATE: the sign changing its name, everybody in the
// gym, the Trophy Case opening, and the three steps to the new icon.
// ============================================================================
import { Check, KeyRound, SquarePlus } from 'lucide-react';
import { Medal, Trophy, pixel } from '../Hardware.jsx';
import { Tube } from '../NeonSign.jsx';
import { useSteps } from './art.jsx';
import gym from '../../assets/gym.webp';
import icon from '../../assets/icon.webp';
import oldIcon from '../../assets/icon-old.webp';
import '../../styles/newsart.css';

// ---------------------------------------------------------------- one tube goes out for good, and the new one catches
export function VexelArt({ on }) {
  const k = useSteps(on, 13, 700);
  const now = on && k < 3 ? 'old' : on && k < 4 ? 'dark' : 'new';
  return (
    <div className={`a-sign n-sign ${now}`}>
      <span className="sign on" aria-hidden="true">
        <span className="sign-board">
          <i className="bolt tl" />
          <i className="bolt tr" />
          <i className="bolt bl" />
          <i className="bolt br" />
        </span>
        <span className="sign-sheen" />
        <Tube text="Forge" className="line was" />
        <Tube text="Vexel" className="line is" />
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- the Club's gym on a busy afternoon
export const GymArt = () => (
  <div className="a-gym">
    <img src={gym} alt="" draggable="false" />
  </div>
);

// ---------------------------------------------------------------- the shutter goes up, and the lights come on
const WON = ['2027-01', '2027-02'];
export function CaseArt({ on }) {
  const k = useSteps(on, 11, 640);
  const up = !on || k >= 1;
  return (
    <div className={`tc tc-case n-case ${up ? 'up' : ''}`}>
      <span className="tc-sign lit">
        <i className="tc-cut" />
        <i className="tc-cut on" />
      </span>
      <div className="tc-frame">
        <div className="tc-in">
          <div className="tc-row" style={{ '--at': '420ms' }}>
            <i className="tc-light" />
            <div className="n-shelf">
              <span className="tc-medal" style={{ '--n': 0 }}>
                <Medal px={pixel(1.34)} glint={up ? 1500 : null} />
              </span>
              {WON.map((s, i) => (
                <span key={s} className="tc-piece">
                  <Trophy season={s} px={pixel(1.5)} glint={up ? 1000 + i * 180 : null} />
                </span>
              ))}
              <span className="tc-medal" style={{ '--n': 1 }}>
                <Medal px={pixel(1.34)} glint={up ? 1700 : null} />
              </span>
            </div>
            <i className="tc-shelf" />
          </div>
          <div className="tc-shutter">
            <i className="tc-rail" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- how to swap the icon, in order
const STEPS = [[KeyRound, 'Save your code'], [SquarePlus, 'Add it again in Safari'], [Check, 'Put your code in']];
export function IconArt({ on }) {
  const k = useSteps(on, 10, 760);
  const n = on ? Math.min(3, Math.floor((k + 1) / 2)) : 3;
  return (
    <div className="n-swap">
      <span className={`n-icon ${n >= 2 ? 'new' : ''}`}>
        <img src={oldIcon} alt="" draggable="false" />
        <img src={icon} alt="" draggable="false" />
        <b key={n >= 2 ? 'v' : 'f'}>{n >= 2 ? 'Vexel' : 'Forge'}</b>
      </span>
      <ol className="plate">
        {STEPS.map(([Icon, t], i) => (
          <li key={t} className={i < n ? 'on' : ''}>
            <i>
              <Icon strokeWidth={2.5} />
            </i>
            {t}
          </li>
        ))}
      </ol>
    </div>
  );
}
