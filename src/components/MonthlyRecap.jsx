// ============================================================================
// THE MONTHLY RECAP is a small film of its own (src/recap), so it's only loaded
// when you play one. This is the door to it. It's always night in there: the app
// goes dark first, and comes back up when you leave.
// ============================================================================
import { lazy, Suspense, Component, useCallback, useEffect, useRef, useState } from 'react';
import '../styles/recap.css';

const load = () => import('../recap/Recap.jsx');
const Recap = lazy(load);
// have it ready while "your month is ready" is on screen
export const warmRecap = () => load().then((m) => m.warm?.()).catch(() => {});

class Door extends Component {
  state = { broke: false };
  static getDerivedStateFromError() {
    return { broke: true };
  }
  componentDidCatch() {
    this.props.onBroke();
  }
  render() {
    return this.state.broke ? null : this.props.children;
  }
}

const OUT = 620; // how long it takes for the lights to come back up
export function MonthlyRecap({ onClose, showToast, ...props }) {
  const [out, setOut] = useState(false);
  const gone = useRef(false);
  const timer = useRef(0);
  const leave = useCallback(() => {
    if (gone.current) return;
    gone.current = true;
    setOut(true);
    timer.current = setTimeout(onClose, OUT);
  }, [onClose]);
  const broke = useCallback(() => {
    leave();
    showToast('Couldn’t play your recap. Check your connection and try again.');
  }, [leave, showToast]);
  // the strip along the top of the phone goes dark with it
  useEffect(() => {
    const tag = document.querySelector('meta[name="theme-color"]');
    const was = tag?.getAttribute('content');
    tag?.setAttribute('content', '#000000');
    return () => {
      clearTimeout(timer.current);
      if (was) tag?.setAttribute('content', was);
    };
  }, []);
  return (
    <div className={`rc-night ${out ? 'out' : ''}`} style={{ '--out': `${OUT}ms` }}>
      <Door onBroke={broke}>
        <Suspense fallback={null}>
          <Recap {...props} onClose={(failed) => (failed === true ? broke() : leave())} />
        </Suspense>
      </Door>
    </div>
  );
}
