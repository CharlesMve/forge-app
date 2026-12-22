// A day's emoji in the Club's pixels (or the emoji itself, if it isn't one we've drawn)
import { memo } from 'react';
import { pixelIcon } from '../lib/pixelIcons.js';

export const PixelPaths = ({ art }) => art.map((p) => <path key={p.fill} fill={p.fill} d={p.d} />);

export const DayIcon = memo(function DayIcon({ emoji, size = 32, className = '' }) {
  const art = pixelIcon(emoji);
  if (!art)
    return (
      <span className={`inline-flex items-center justify-center leading-none ${className}`} style={{ width: size, height: size, fontSize: size * 0.82 }} aria-hidden="true">
        {emoji}
      </span>
    );
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" className={`flex-shrink-0 ${className}`} aria-hidden="true">
      <PixelPaths art={art} />
    </svg>
  );
});
