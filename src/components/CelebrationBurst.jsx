import { useState, useEffect, useMemo } from 'react';

// ============================================================================
// SUBTLE CONFETTI CELEBRATION BURST
// ============================================================================
export function CelebrationBurst({ accent, big = false }) {
  const [visible, setVisible] = useState(true);
  const pieces = useMemo(() => {
    const onLight = typeof document !== 'undefined' && Boolean(document.querySelector('.forge-light'));
    const palette = [accent, '#10B981', onLight ? '#F59E0B' : '#FACC15', onLight ? '#27272A' : '#F4F4F5', accent];
    const count = big ? 70 : 34;
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const dist = (big ? 130 : 90) + Math.random() * (big ? 190 : 120);
      return {
        id: i,
        color: palette[i % palette.length],
        tx: `${Math.round(Math.cos(angle) * dist)}px`,
        ty: `${Math.round(Math.sin(angle) * dist - 40)}px`,
        rot: `${Math.round(Math.random() * 540 - 270)}deg`,
        size: 6 + Math.round(Math.random() * (big ? 7 : 5)),
        round: i % 3 === 0,
        delay: Math.round(Math.random() * (big ? 160 : 80)),
        fall: `${260 + Math.round(Math.random() * 260)}px`,
        dur: `${(big ? 1.9 : 1.5) + Math.random() * 0.6}s`,
      };
    });
  }, [accent]);

  useEffect(() => {
    const t = setTimeout(() => setVisible(false), big ? 2900 : 2300);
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
              animationDuration: p.dur,
              '--fall': p.fall,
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
