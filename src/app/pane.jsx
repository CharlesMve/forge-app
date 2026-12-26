// ============================================================================
// PANES. Every tab stays alive in its own scrolling pane, so sliding between
// them only moves pictures that are already there.
//   usePane()  → { active, scroller() } for anything inside a tab
//   <Layer>    → draws sheets above everything, whichever tab opened them
// ============================================================================
import { cloneElement, createContext, memo, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export const PaneContext = createContext({ active: true, scroller: () => null });
export const usePane = () => useContext(PaneContext);

// A tab is drawn again when something it's given is new (see steady.js), and only while you can see it: one you can't
// see catches up when the app is idle, or when you head for it. (`seen`: after a minute it's drawn again anyway, for
// the things that go by the clock.)
export const Frozen = memo(
  function Frozen({ node, seen }) {
    seen.current = performance.now();
    return node ? cloneElement(node) : null;
  },
  (was, next) => {
    if (!next.active && next.fresh === was.fresh) return Boolean(was.node) === Boolean(next.node);
    return was.node === next.node && performance.now() - next.seen.current < 60000;
  }
);

const layerRoot = () => document.getElementById('forge-layers');
export function Layer({ children }) {
  const [root, setRoot] = useState(layerRoot);
  useEffect(() => {
    if (!root) setRoot(layerRoot() || document.body);
  }, [root]);
  return root ? createPortal(children, root) : null;
}
