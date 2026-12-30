// ============================================================================
// YOUR STREAK: how it works in one look, and the pause for when life happens
// (two a year, up to a week each).
// ============================================================================
import { useState } from 'react';
import { Flame, X, Snowflake, Thermometer, Palmtree, Moon } from 'lucide-react';
import { Sheet } from './Sheet.jsx';
import { Haptic } from './Haptic.jsx';
import { triggerHaptic } from '../lib/feedback.js';
import { activePause, dayFromKey, pauseDaysLeft, pausesLeft, shiftKey, keyOf, PAUSE_MAX_DAYS, PAUSES_PER_YEAR } from '../lib/trainPlan.js';
import { MIN_MINUTES, MIN_SETS } from '../lib/rules.js';
import { runRule } from '../lib/runs.js';
import { dateText } from '../lib/textFormat.js';

const dayName = (key) => dateText(dayFromKey(key), 'en-US', { weekday: 'long', month: 'short', day: 'numeric' });

export function StreakSheet({ stats, du, pauses, onPause, onBack, onClose, startOpen = false }) {
  const now = activePause(pauses);
  const left = pausesLeft(pauses);
  const [setup, setSetup] = useState(startOpen && !now && left > 0);
  const [why, setWhy] = useState('sick');
  const [days, setDays] = useState(3);
  const from = shiftKey(keyOf(new Date()), stats.trainedToday ? 1 : 0);
  return (
    <Sheet onClose={onClose} label="Your streak" className="max-h-[90dvh] overflow-y-auto overscroll-contain p-5 pt-6 space-y-4">
      {(close) => (
        <>
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-[20px] flex items-center gap-2">
              {now ? <Snowflake className="w-5 h-5 text-sky-400" /> : <Flame className="w-5 h-5 accent-text" />} {setup ? 'Pause your streak' : `${stats.streak}-day streak`}
            </h3>
            <button onClick={close} className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-zinc-400" aria-label="Close">
              <X className="w-5 h-5" />
            </button>
          </div>

          {setup ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                {[['sick', 'Sick or hurt', Thermometer], ['away', 'Away', Palmtree]].map(([id, label, Icon]) => (
                  <button key={id} onClick={() => { triggerHaptic(6); setWhy(id); }} aria-pressed={why === id} className={`min-h-[74px] rounded-2xl flex flex-col items-center justify-center gap-1.5 text-[14.5px] font-bold vexel-tap ${why === id ? 'pause-on' : 'bg-[#1C1C21] text-zinc-300'}`}>
                    <Icon className="w-6 h-6" /> {label}
                  </button>
                ))}
              </div>
              <div className="pause-days" role="radiogroup" aria-label="How many days">
                {Array.from({ length: PAUSE_MAX_DAYS }, (_, i) => (
                  <button key={i} role="radio" aria-checked={days === i + 1} aria-label={`${i + 1} day${i ? 's' : ''}`} className={i < days ? 'on' : ''} onClick={() => { triggerHaptic(5); setDays(i + 1); }}>
                    {i < days ? <Snowflake className="w-4 h-4" /> : null}
                    <b>{i + 1}</b>
                  </button>
                ))}
              </div>
              <p className="text-[15px] text-zinc-300 text-center leading-snug">
                From {stats.trainedToday ? 'tomorrow' : 'today'} until <b className="text-zinc-50">{dayName(shiftKey(from, days - 1))}</b>.
                <span className="block text-[13.5px] text-zinc-400 mt-1">Train sooner and it ends by itself. {left - 1 === 0 ? 'This is your last one this year.' : `You’ll have ${left - 1} left this year.`}</span>
              </p>
              <button
                onClick={() => {
                  triggerHaptic([12, 40, 20]);
                  onPause({ days, why });
                  close();
                }}
                className="relative w-full min-h-[54px] rounded-2xl pause-go font-extrabold text-[16.5px] flex items-center justify-center gap-2 vexel-tap"
              >
                <Snowflake className="w-5 h-5" /> Freeze my streak
                <Haptic />
              </button>
              <button onClick={() => setSetup(false)} className="w-full min-h-[40px] text-[14.5px] font-semibold text-zinc-400">
                Back
              </button>
            </>
          ) : now ? (
            <>
              <div className="pause-card">
                <Snowflake className="w-9 h-9" />
                <p className="text-[24px] font-extrabold tracking-tight leading-tight">
                  Frozen at {stats.streak} day{stats.streak === 1 ? '' : 's'}
                </p>
                <p className="text-[14.5px] font-semibold opacity-80">
                  {pauseDaysLeft(now)} day{pauseDaysLeft(now) === 1 ? '' : 's'} left, until {dayName(now.to)}
                </p>
              </div>
              <p className="text-[15px] text-zinc-400 text-center leading-relaxed text-pretty">Your streak, gains and league spot stay where they are. Train sooner and the break ends by itself.</p>
              <button
                onClick={() => {
                  triggerHaptic([12, 40, 20]);
                  onBack();
                  close();
                }}
                className="relative w-full min-h-[54px] rounded-2xl accent-bg font-extrabold text-[16.5px] vexel-tap"
              >
                I&apos;m back early
                <Haptic />
              </button>
            </>
          ) : (
            <>
              <ul className="streak-rules">
                <li>
                  <Flame className="w-5 h-5 accent-text" />
                  <span>
                    <b>A day counts</b> with {MIN_SETS} sets and {MIN_MINUTES} minutes, or a run of {runRule(du)}.
                  </span>
                </li>
                <li>
                  <Moon className="w-5 h-5 text-indigo-300" />
                  <span>
                    <b>
                      {stats.allowedRest} rest day{stats.allowedRest === 1 ? '' : 's'} a week
                    </b>{' '}
                    with your {stats.goal}-day goal. One more after that and it starts over. {stats.restDaysRemaining} left this week.
                  </span>
                </li>
                <li>
                  <Snowflake className="w-5 h-5 text-sky-400" />
                  <span>
                    <b>Sick or away?</b> Pause it, {PAUSES_PER_YEAR === 2 ? 'twice' : `${PAUSES_PER_YEAR} times`} a year, up to a week each.
                  </span>
                </li>
              </ul>
              <button
                disabled={left <= 0}
                onClick={() => {
                  triggerHaptic(8);
                  setSetup(true);
                }}
                className="w-full min-h-[52px] rounded-2xl pause-soft font-bold text-[15.5px] flex items-center justify-center gap-2 vexel-tap disabled:opacity-50"
              >
                <Snowflake className="w-5 h-5" /> {left > 0 ? 'Pause my streak' : 'No pauses left this year'}
                {left > 0 && <span className="opacity-70 font-semibold">{left} left</span>}
              </button>
              <button onClick={close} className="w-full min-h-[52px] rounded-2xl accent-bg font-bold text-[16px] vexel-tap">
                Got it
              </button>
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
