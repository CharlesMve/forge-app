import { useEffect } from 'react';
import { Layer } from '../../app/pane.jsx';
import { triggerHaptic } from '../../lib/feedback.js';

// You're leaving the day editor with changes that aren't saved
export function AskSave({ ask, onAnswer }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onAnswer('cancel');
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onAnswer]);
  const pick = (how, buzz) => () => {
    triggerHaptic(buzz);
    onAnswer(how);
  };
  const name = String(ask.name || '').trim() || 'this day';
  return (
    <Layer>
      <div className="ask-save fixed inset-0 z-[62] flex items-center justify-center p-6" role="alertdialog" aria-modal="true" aria-labelledby="ask-title" aria-describedby="ask-text">
        <div className="absolute inset-0 bg-black/70 forge-backdrop-in" onClick={() => onAnswer('cancel')} aria-hidden="true" />
        <div className="ask-card relative w-full max-w-[340px] glass-sheet p-5 text-center">
          <h3 id="ask-title" className="font-extrabold text-[20px] tracking-tight">
            {ask.title || 'Leave without saving?'}
          </h3>
          <p id="ask-text" className="text-[15px] text-zinc-400 leading-snug mt-1.5 text-balance">
            {ask.empty ? `There’s nothing left in ${name}, so saving takes the day out of your wheel.` : ask.isNew ? `${name} isn’t in your wheel yet.` : `Your changes to ${name} aren’t saved yet.`}
          </p>
          <div className="space-y-2.5 mt-5">
            <button onClick={pick('save', 14)} className="w-full min-h-[50px] rounded-2xl accent-bg font-bold text-[16px] forge-tap" autoFocus>
              Save
            </button>
            <button onClick={pick('drop', [10, 40, 10])} className="w-full min-h-[48px] rounded-2xl bg-[#1C1C21] text-rose-400 font-bold text-[15px] forge-tap">
              Don’t save
            </button>
            <button onClick={pick('cancel', 6)} className="w-full min-h-[44px] text-zinc-400 font-semibold text-[15px]">
              Cancel
            </button>
          </div>
        </div>
      </div>
    </Layer>
  );
}
