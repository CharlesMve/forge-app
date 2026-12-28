// Three ready-made plans as cards: tap one to look inside, tap again to take it.
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { triggerHaptic } from '../lib/feedback.js';
import { STARTER_PLANS } from '../lib/starterPlans.js';
import { LIBRARY_BY_ID } from '../lib/exerciseLibrary.js';
import { shortLift } from '../lib/coachLines.js';
import { estimateMinutes } from '../lib/dayIdentity.js';
import { Haptic } from './Haptic.jsx';
import { Pics } from './DayIcon.jsx';

const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const avgMin = (p) => Math.round(p.routines.reduce((a, r) => a + estimateMinutes(r), 0) / p.routines.length / 5) * 5;

export function StarterPlans({ goal, onPick, cta = 'Use this plan' }) {
  const fits = goal <= 3 ? 3 : goal === 4 ? 4 : 5;
  const [open, setOpen] = useState(() => STARTER_PLANS.find((p) => p.days === fits)?.id);
  return (
    <div className="space-y-2.5">
      {STARTER_PLANS.map((p) => {
        const on = open === p.id;
        return (
          <section key={p.id} className={`plan-card ${on ? 'on' : ''}`}>
            <button
              className="plan-head forge-tap"
              aria-expanded={on}
              onClick={() => {
                triggerHaptic(8);
                setOpen(on ? null : p.id);
              }}
            >
              <span className="plan-days">
                <b>{p.days}</b>days
              </span>
              <span className="flex-1 min-w-0">
                <b className="block text-[17px] font-extrabold tracking-tight leading-tight">{p.name}</b>
                <span className="block text-[13.5px] font-semibold text-zinc-400 mt-0.5">
                  About {avgMin(p)} min{p.days === fits && <span className="accent-text">, fits your week</span>}
                </span>
              </span>
              <ChevronDown className={`w-5 h-5 text-zinc-500 flex-shrink-0 transition-transform duration-300 ${on ? 'rotate-180' : ''}`} />
            </button>
            <div className="ws-fold" data-open={on || undefined} {...(on ? {} : { inert: '' })}>
              <div>
                <div className="px-4 pb-4 space-y-3">
                  <p className="text-[14.5px] text-zinc-400 leading-snug">{p.pitch}</p>
                  <div className="space-y-2">
                    {p.routines.map((r) => (
                      <div key={r.name} className="flex gap-3">
                        <span className="text-[20px] leading-6 w-7 text-center flex-shrink-0" aria-hidden="true"><Pics>{r.emoji}</Pics></span>
                        <p className="text-[14px] leading-snug text-zinc-400">
                          <b className="text-zinc-100 font-bold">{r.name}.</b> {cap(r.exercises.map((e) => shortLift(LIBRARY_BY_ID[e.id].name)).join(', '))}
                        </p>
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={() => {
                      triggerHaptic([10, 30, 16]);
                      onPick(p);
                    }}
                    className="relative w-full min-h-[52px] rounded-[18px] accent-bg font-extrabold text-[16px] forge-tap"
                  >
                    {cta}
                    <Haptic />
                  </button>
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
