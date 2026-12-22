// ============================================================================
// THE ? ON EVERY TAB. Only what you couldn't work out by using it, in one line
// each; the picture does the rest. (The Club has its own, club/ClubSplash.jsx.)
// ============================================================================
import { Splash } from './Splash.jsx';
import { MIN_MINUTES, MIN_SETS } from '../../lib/rules.js';
import { PlanLoop } from '../modals/PlanSheet.jsx';
import { CalendarArt, LeverArt, MapArt, MarksArt, MaxArt, MusclesArt, PauseArt, PointsArt, SeasonArt, StakesArt, StreakArt, TalkArt, WeightArt, WheelArt } from './art.jsx';

const HELP = {
  today: {
    label: 'How Today works',
    pages: [
      { k: 'marks', title: 'Your numbers are set', body: 'They come from last time. The mark shows what changed.', art: () => <MarksArt /> },
      { k: 'streak', tone: '#FB923C', title: 'Keep the streak', body: `A day counts at ${MIN_SETS} sets and ${MIN_MINUTES} minutes. Rest days are fine until you run out.`, art: (on) => <StreakArt on={on} /> },
      { k: 'pause', tone: '#38BDF8', title: 'Sick or away?', body: 'Tap your streak to freeze it. Twice a year, up to a week each.', art: () => <PauseArt /> },
    ],
  },
  workouts: {
    label: 'How Workouts works',
    pages: [
      { k: 'wheel', tone: '#8B5CF6', title: 'Your week on a wheel', body: 'Tap a slice to open that day. It starts on whatever’s next.', art: (on) => <WheelArt on={on} /> },
      { k: 'order', tone: '#10B981', title: 'Days go in order', body: 'Not by weekday. Skip one and it waits for you.', art: (on) => <div className="a-loop"><PlanLoop on={on} /></div> },
      { k: 'muscles', title: 'What a lift works', body: 'Full dot, main muscle. Half dot, a helper, and it counts half.', art: (on) => <MusclesArt on={on} /> },
      { k: 'lever', tone: '#F59E0B', title: 'Short on time?', body: 'Pick your minutes and pull. It goes for the muscles you’ve missed.', art: () => <LeverArt /> },
    ],
  },
  progress: {
    label: 'How Progress works',
    pages: [
      { k: 'calendar', title: 'Tap any day', body: 'Fix a workout for 7 days, or add one you forgot within 48 hours.', art: () => <CalendarArt /> },
      { k: 'max', tone: '#A78BFA', title: 'Est. max', body: 'The most you could lift once, worked out from your sets.', art: () => <MaxArt /> },
      { k: 'map', tone: '#10B981', title: 'Fill to the green', body: 'Each bar is a muscle’s week. Green is enough to grow.', art: (on) => <MapArt on={on} /> },
      { k: 'weight', title: 'Follow the line', body: 'The scale jumps around. The line is what’s really happening.', art: () => <WeightArt /> },
    ],
  },
  squad: {
    label: 'How Squad works',
    pages: [
      { k: 'points', title: 'A fair fight', body: 'You’re scored on your own plan, never on how much you lift.', art: () => <PointsArt /> },
      { k: 'season', tone: '#FBBF24', title: 'Win the month', body: 'Your place each week earns points. The most takes the trophy.', art: (on) => <SeasonArt on={on} /> },
      { k: 'stakes', tone: '#FB7185', title: 'Last place pays', body: 'Everyone locks in an idea. The week’s winner picks one.', art: () => <StakesArt /> },
      { k: 'talk', tone: '#A855F7', title: 'Talk that talk', body: 'It lands on their Lock Screen. You get two every six hours.', art: (on) => <TalkArt on={on} /> },
    ],
  },
};

export function HelpSplash({ tab, from, onClose }) {
  const h = HELP[tab];
  return h ? <Splash pages={h.pages} label={h.label} from={from} onClose={onClose} /> : null;
}
