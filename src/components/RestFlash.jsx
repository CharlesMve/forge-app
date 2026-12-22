// ============================================================================
// REST IS OVER: the gym clock says GO and the edge of the screen lights up. You
// see it from the floor, with the phone on silent.
// ============================================================================
import { useEffect, useState } from 'react';

export function RestFlash({ n }) {
  const [show, setShow] = useState(0);
  useEffect(() => {
    if (!n) return undefined;
    setShow(n);
    const t = setTimeout(() => setShow(0), 2500);
    return () => clearTimeout(t);
  }, [n]);
  if (!show) return null;
  return (
    <div key={show} className="forge-go" role="status">
      <p className="forge-go-card">GO</p>
    </div>
  );
}
