// What a lift trains, as little tags. The solid dot is the main muscle; a half
// dot is a helper, and counts half.
import { musclesOf } from '../lib/exerciseData.js';
import { muscleLabel } from '../lib/muscleNames.js';

export function MuscleTag({ m, main = true, children = null, className = '' }) {
  return (
    <span className={`mus forge-muscle-chip ${main ? '' : 'half'} ${className}`} data-muscle={m}>
      <i aria-hidden="true" />
      {muscleLabel(m)}
      {children}
    </span>
  );
}

export function MuscleTags({ ex, small = false, className = '', after = null }) {
  const list = musclesOf(ex);
  const [main, ...help] = list.map((x) => muscleLabel(x.m));
  return (
    <span className={`mus-row ${small ? 'small' : ''} ${className}`} role="img" aria-label={`Trains ${main}${help.length ? `, helped by ${help.join(' and ')}` : ''}`}>
      {list.map(({ m, main: on }) => (
        <MuscleTag key={m} m={m} main={on} />
      ))}
      {after}
    </span>
  );
}
