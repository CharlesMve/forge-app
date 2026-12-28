// Every little picture in the app, in the Club's pixels (or the emoji itself, if it isn't one we've drawn)
//   <DayIcon emoji="🔥" size={24} />       one on its own
//   <Pics>{'Restored 12 workouts 💪'}</Pics>   a line of text with some in it
import { Fragment, memo } from 'react';
import { picsIn, pixelIcon } from '../lib/pixelIcons.js';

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

export const Pics = memo(function Pics({ children }) {
  if (typeof children !== 'string') return children ?? null;
  return picsIn(children).map((p, i) =>
    p.e ? (
      <svg key={i} className="px-pic" viewBox="0 0 16 16" shapeRendering="crispEdges" role="img" aria-label={p.e}>
        <PixelPaths art={pixelIcon(p.e)} />
      </svg>
    ) : (
      <Fragment key={i}>{p}</Fragment>
    )
  );
});
