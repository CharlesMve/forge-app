import { useState } from 'react';
import { X, Search } from 'lucide-react';

export function ExercisePickerModal({ title, exercises, onClose, onSelect, onAddCustom }) {
  const [q, setQ] = useState('');
  const filtered = exercises.filter(
    (e) => e.name.toLowerCase().includes(q.toLowerCase()) || e.muscle.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
      <div
        style={{ paddingBottom: 'max(calc(env(safe-area-inset-bottom, 0px) + 14px), 20px)' }}
        className="w-full max-w-[440px] max-h-[82vh] flex flex-col rounded-[28px] bg-[#131316] border border-white/10 p-5 space-y-3 forge-sheet"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-lg">{title}</h3>
          <button onClick={onClose} className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search exercises..."
            className="w-full bg-[#1C1C21] rounded-2xl pl-10 pr-4 py-3 text-base outline-none"
          />
        </div>
        <div className="flex-1 overflow-y-auto space-y-2">
          {filtered.map((ex) => (
            <button
              key={ex.id}
              onClick={() => onSelect(ex)}
              className="w-full min-h-[52px] text-left p-3.5 rounded-2xl bg-[#09090B] hover:bg-[#1C1C21] transition forge-tap"
            >
              <p className="font-semibold text-base">{ex.name}</p>
              <p className="text-[13px] text-zinc-400">{ex.muscle} · {ex.equipment}</p>
            </button>
          ))}
          {q.trim().length > 2 && onAddCustom && (
            <button
              onClick={() => {
                const custom = { id: `custom-${Date.now()}`, name: q.trim(), muscle: 'Other', equipment: 'Custom' };
                onAddCustom(custom);
                onSelect(custom);
              }}
              className="w-full min-h-[48px] rounded-2xl accent-muted-bg text-sm font-bold forge-tap"
            >
              + Create &quot;{q.trim()}&quot;
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
