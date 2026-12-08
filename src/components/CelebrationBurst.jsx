import { useState, useEffect, useMemo } from 'react';

// ============================================================================
// SUBTLE CONFETTI CELEBRATION BURST
// ============================================================================
export function CelebrationBurst({ accent }) {
  const [visible, setVisible] = useState(true);
  const pieces = useMemo(() => {
    const palette = [accent, '#10B981', '#FACC15', '#F4F4F5', accent];
    return Array.from({ length: 26 }, (_, i) => {
      const angle = (i / 26) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 90 + Math.random() * 120;
      return {
        id: i,
        color: palette[i % palette.length],
        tx: `${Math.round(Math.cos(angle) * dist)}px`,
        ty: `${Math.round(Math.sin(angle) * dist - 40)}px`,
        rot: `${Math.round(Math.random() * 540 - 270)}deg`,
        size: 6 + Math.round(Math.random() * 5),
        round: i % 3 === 0,
        delay: Math.round(Math.random() * 80),
      };
    });
  }, [accent]);

  useEffect(() => {
    const t = setTimeout(() => setVisible(false), 1400);
    return () => clearTimeout(t);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[80] pointer-events-none overflow-hidden" aria-hidden="true">
      <div className="absolute left-1/2 top-[42%]">
        {pieces.map((p) => (
          <span
            key={p.id}
            className="forge-confetti-piece absolute block"
            style={{
              width: p.size,
              height: p.round ? p.size : p.size * 1.6,
              borderRadius: p.round ? '9999px' : '2px',
              backgroundColor: p.color,
              animationDelay: `${p.delay}ms`,
              '--tx': p.tx,
              '--ty': p.ty,
              '--rot': p.rot,
            }}
          />
        ))}
      </div>
    </div>
  );
}
