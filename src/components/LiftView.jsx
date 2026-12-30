// The switch between what you really lifted and your est. max (see lib/liftViews.js)
import { Segmented } from './ui.jsx';

export function LiftViewSwitch({ views, view, onChange }) {
  return <Segmented value={view.id} onChange={onChange} options={views.map((v) => ({ value: v.id, label: v.name }))} />;
}
