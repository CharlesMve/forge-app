// ============================================================================
// THE ? ON EVERY TAB. What's in it that you wouldn't find by yourself: one line
// each, and a picture that plays it out. New here? Each one opens by itself the
// first time you get to its tab. (The Club has its own, club/ClubSplash.jsx.)
// Something new in the app? It belongs in here too.
// ============================================================================
import { Splash } from './Splash.jsx';
import { MIN_MINUTES, MIN_SETS } from '../../lib/rules.js';
import { runRule } from '../../lib/runs.js';
import { CalendarArt, CollectionArt, DemoArt, LeverArt, MapArt, PauseArt, PostersArt, SeasonArt, StreakArt, TalkArt, WarmArt, WheelArt } from './art.jsx';
import { CountArt, GoldArt, LevelArt, PersonArt, PlanArt, RateArt, ScaleArt, ScoreArt, SquadsArt, TallArt } from './helpArt.jsx';

// me: { look, accent, du }
const HELP = {
  today: {
    label: 'How Today works',
    pages: (me) => [
      { k: 'rate', title: 'Your numbers are set', body: 'They come from last time. Say how a lift felt and the next one adjusts.', art: (on) => <RateArt on={on} /> },
      { k: 'counts', tone: '#10B981', title: 'What counts', body: `${MIN_SETS} sets and ${MIN_MINUTES} minutes, or a run of ${runRule(me.du)}.`, art: (on) => <CountArt on={on} look={me.look} accent={me.accent} /> },
      { k: 'streak', tone: '#FB923C', title: 'Keep the streak', body: 'Rest days are fine until you run out. Tap your streak to see how many are left.', art: (on) => <StreakArt on={on} /> },
      { k: 'pause', tone: '#38BDF8', title: 'Sick or away?', body: 'Tap your streak to freeze it. Twice a year, up to a week each.', art: () => <PauseArt /> },
    ],
  },
  workouts: {
    label: 'How Workouts works',
    pages: (me) => [
      { k: 'plan', tone: '#3B82F6', title: 'Get a plan made', body: 'Pick your goals and it builds one. Keep a few and switch at the top.', art: (on) => <PlanArt on={on} /> },
      { k: 'wheel', tone: '#8B5CF6', title: 'Your week on a wheel', body: 'Tap a slice to open that day. They go in order, so one you skip waits for you.', art: (on) => <WheelArt on={on} /> },
      { k: 'level', tone: '#EC4899', title: 'Days level up', body: 'The more you do one, the higher it gets. Every level pays Plates.', art: (on) => <LevelArt on={on} /> },
      { k: 'lever', tone: '#F59E0B', title: 'Short on time?', body: 'Pick your minutes and pull. It goes for the muscles you’ve missed.', art: () => <LeverArt /> },
      { k: 'warm', tone: '#14B8A6', title: 'Warm-ups that fit you', body: 'In a workout, say what’s tight or sore and get the moves for it.', art: (on) => <WarmArt on={on} /> },
      { k: 'demo', title: 'See how it’s done', body: 'Tap How to on a lift. Full dot, main muscle. Half dot, a helper.', art: (on) => <DemoArt on={on} look={me.look} tags /> },
    ],
  },
  progress: {
    label: 'How Progress works',
    pages: () => [
      { k: 'calendar', title: 'Tap any day', body: 'Fix a workout for 7 days, or add one you forgot within 48 hours.', art: () => <CalendarArt /> },
      { k: 'recap', bleed: true, tone: '#D9A441', title: 'Your month in posters', body: 'A new recap every month. The old ones stay in your calendar.', art: (on) => <PostersArt on={on} /> },
      { k: 'tall', tone: '#A78BFA', title: 'Watch a lift grow', body: 'On the ruler or as a graph. Est. max is the most you could lift once.', art: (on) => <TallArt on={on} /> },
      { k: 'coll', tone: '#F59E0B', title: 'Every lift is a trophy', body: 'Bronze to start. Do it more and the metal gets better.', art: (on) => <CollectionArt on={on} /> },
      { k: 'map', tone: '#10B981', title: 'Fill to the green', body: 'Each bar is a muscle’s week. Green is enough to grow.', art: (on) => <MapArt on={on} /> },
      { k: 'weight', title: 'Follow the line', body: 'The scale jumps around. The line is what’s really happening.', art: () => <ScaleArt /> },
    ],
  },
  squad: {
    label: 'How Squad works',
    pages: () => [
      { k: 'score', tone: '#34D399', title: 'A fair fight', body: 'You’re scored on your own plan, never on how much you lift.', art: (on) => <ScoreArt on={on} /> },
      { k: 'season', tone: '#FBBF24', title: 'Win the month', body: 'First each week gets a medal and 40 Plates. The most points in the month gets the trophy and 250.', art: (on) => <SeasonArt on={on} /> },
      { k: 'gold', tone: '#F2C14A', title: 'Prove you were there', body: 'Take a picture mid-workout and your X turns gold. Tap it to see the picture. Gone in 14 days.', art: (on) => <GoldArt on={on} /> },
      { k: 'person', tone: '#3B82F6', title: 'Tap anybody', body: 'See their workouts and their best lifts next to yours. You can send them your plan there too.', art: (on) => <PersonArt on={on} /> },
      { k: 'talk', tone: '#A855F7', title: 'Talk that talk', body: 'It lands on their Lock Screen. You get two every six hours.', art: (on) => <TalkArt on={on} /> },
      { k: 'squads', tone: '#F472B6', title: 'Up to three squads', body: 'Friends, family, work. Start another in the three dots, then tap the name to switch.', art: (on) => <SquadsArt on={on} /> },
    ],
  },
};

export function HelpSplash({ tab, me, from, onClose }) {
  const h = HELP[tab];
  return h ? <Splash pages={h.pages(me)} label={h.label} from={from} onClose={onClose} /> : null;
}
