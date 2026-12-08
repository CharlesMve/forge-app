import { useMemo } from 'react';

// ============================================================================
// AMBIENT AURORA: slow, soft colour fields behind everything so the glass
// layer has something to blur and catch light from. Tinted by the accent.
// ============================================================================
export function Aurora() {
  return (
    <div className="forge-aurora" aria-hidden="true">
      <span className="forge-aurora-blob forge-aurora-a" />
      <span className="forge-aurora-blob forge-aurora-b" />
      <span className="forge-aurora-blob forge-aurora-c" />
      <span className="forge-aurora-grain" />
    </div>
  );
}

// Small radial spark burst (set completed, reactions, etc.)
export function SparkBurst({ color = 'var(--accent)', count = 10, radius = 26, size = 5 }) {
  const sparks = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        const r = radius * (0.75 + Math.random() * 0.5);
        return { id: i, x: `${Math.round(Math.cos(a) * r)}px`, y: `${Math.round(Math.sin(a) * r)}px`, s: size * (0.6 + Math.random() * 0.7) };
      }),
    [count, radius, size]
  );
  return (
    <span className="forge-spark-wrap" aria-hidden="true">
      {sparks.map((p) => (
        <span
          key={p.id}
          className="forge-spark"
          style={{ '--sx': p.x, '--sy': p.y, width: p.s, height: p.s, backgroundColor: color }}
        />
      ))}
    </span>
  );
}
