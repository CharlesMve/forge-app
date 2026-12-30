import { Sheet } from '../Sheet.jsx';
import { triggerHaptic } from '../../lib/feedback.js';

// You tapped Start while another workout is still going: nothing you've logged is thrown away unless you say so
export function SwitchWorkoutSheet({ current, run = false, setsDone, next, onResume, onSwitch, onClose }) {
  return (
    <Sheet onClose={onClose} label="You're already in a workout" className="p-6 space-y-4">
      {(close) => (
        <>
          <div className="space-y-1.5">
            <h3 className="font-extrabold text-xl text-zinc-100">You&apos;re still {run ? 'on a run' : `in ${current}`}</h3>
            <p className="text-sm text-zinc-400 leading-relaxed">
              {setsDone > 0 ? `${setsDone} ${setsDone === 1 ? 'set' : 'sets'} logged so far. ` : ''}Finish that one first, or drop it and start {next}.
            </p>
          </div>
          <div className="space-y-2.5">
            <button
              onClick={() => {
                triggerHaptic(10);
                onResume();
                close();
              }}
              className="w-full min-h-[52px] rounded-2xl accent-bg font-bold text-base vexel-tap"
            >
              Back to {run ? 'the run' : current}
            </button>
            <button
              onClick={() => {
                triggerHaptic([10, 40, 10]);
                onSwitch();
                close();
              }}
              className="w-full min-h-[50px] rounded-2xl bg-[#1C1C21] text-rose-400 font-bold text-[15px] vexel-tap"
            >
              Drop it and start {next}
            </button>
            <button onClick={close} className="w-full min-h-[44px] text-zinc-400 font-semibold text-sm">
              Never mind
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}
