// ============================================================================
// PANES. Every tab stays alive in its own scrolling pane, so sliding between
// them only moves pictures that are already there.
//   usePane()  → { active, scroller() } for anything inside a tab
//   <Layer>    → draws sheets above everything, whichever tab opened them
// ============================================================================
import { createContext, memo, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export const PaneContext = createContext({ active: true, scroller: () => null });
export const usePane = () => useContext(PaneContext);

// A tab you can't see doesn't re-render with every change; it catches up when the app is idle (or you head for it)
export const Frozen = memo(
  ({ children }) => children,
  (was, next) => !(next.active || next.fresh !== was.fresh)
);

const layerRoot = () => document.getElementById('forge-layers');
export function Layer({ children }) {
  const [root, setRoot] = useState(layerRoot);
  useEffect(() => {
    if (!root) setRoot(layerRoot() || document.body);
  }, [root]);
  return root ? createPortal(children, root) : null;
}
