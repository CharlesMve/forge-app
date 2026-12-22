// ============================================================================
// EVERY UPDATE WITH SOMETHING TO SHOW, oldest first. To announce the next one,
// add it at the end: it shows itself once to everybody (see app/useUpdates.js)
// and lands at the top of What's New on the Today tab.
//   key    where "seen" is kept on the profile (clubSeen[key])
//   moot   true when there's nothing left to tell this person
//   pages  what the splash shows, for this person
//   cta    the last button; never asks for something they've already done
// ============================================================================
import { MIN_MINUTES, MIN_SETS } from '../../lib/rules.js';
import { CalendarArt, ClubArt, CountsArt, LeagueArt, LeverArt, NumbersArt, SignArt, SlideArt, StakesArt } from './art.jsx';

export const UPDATES = [
  {
    id: 'club',
    key: 'intro',
    date: 'December 21',
    name: 'The Club',
    line: 'Your squad’s pixel clubhouse. Avatars that grow when you train, Plates to earn, and things to spend them on.',
    art: (on) => <ClubArt on={on} />,
    // found their own way in, looked round and made an avatar: that's the whole update done
    moot: (me) => me.hasAvatar && me.sawClub,
    pages: (me) => [
      {
        k: 'club',
        bleed: true,
        title: 'Meet the Club',
        body: me.hasAvatar ? 'Your avatar’s already moved in. Train and it grows.' : 'Your squad’s own pixel clubhouse. Make your avatar and move in.',
        art: (on) => <ClubArt on={on} />,
      },
    ],
    cta: (me) => (me.hasAvatar ? null : { label: 'Make my avatar', go: 'club' }),
  },
  {
    id: 'training',
    key: 'training',
    date: 'December 22',
    name: 'The training update',
    line: 'Numbers that set themselves, tabs you can slide, and a league for the squad.',
    also: 'Also new: pause your streak, fix past workouts, weigh-ins, ready-made plans, muscles on every lift, and a ? on every tab.',
    slide: true,
    art: (on) => <SlideArt on={on} />,
    pages: (me) => [
      { k: 'slide', title: 'Slide between tabs', body: 'Drag the bubble, or swipe anywhere on the page.', art: (on) => <SlideArt on={on} /> },
      { k: 'numbers', tone: '#10B981', title: 'Your numbers, filled in', body: 'Based on last time. Say how it felt and the next one adjusts.', art: () => <NumbersArt /> },
      { k: 'counts', tone: '#F59E0B', title: 'What counts now', body: `${MIN_SETS} sets and ${MIN_MINUTES} minutes. Anything shorter just stays in your history.`, art: (on) => <CountsArt on={on} /> },
      {
        k: 'league',
        tone: '#FBBF24',
        title: me.inSquad ? 'The squad league' : 'Race your friends',
        body: me.inSquad ? 'Your place each week earns points. Most in a month takes the trophy.' : 'Up to five of you. The most points in a month takes the trophy.',
        art: (on) => <LeagueArt on={on} people={me.people} />,
      },
    ],
  },
  {
    id: 'wall',
    key: 'wall',
    date: 'December 22',
    name: 'The new look',
    line: 'The app’s one big gym wall now. Everything on it is bolted, taped or painted there.',
    also: 'Also new: height marks for your strength, a gym clock while you rest, tally marks for your sets, and a warmer light mode.',
    art: () => <SignArt />,
    pages: (me) => [
      { k: 'sign', title: 'It’s all on the wall', body: 'What’s next is up in neon. Pull the chain to switch it off.', art: () => <SignArt /> },
      { k: 'cal', tone: '#8B5CF6', title: 'Cross off your days', body: 'Every workout gets an X. A star means you hit a PR.', art: () => <CalendarArt /> },
      { k: 'quick', tone: '#F59E0B', title: 'Shorter quick sessions', body: 'Usually four or five lifts. More time gets you more sets.', art: () => <LeverArt /> },
      ...(me.inSquad ? [{ k: 'deal', tone: '#F43F5E', title: 'Sign the contract', body: 'Everyone signs one idea for last place. The week’s winner ticks it.', art: () => <StakesArt /> }] : []),
    ],
  },
];
export const ALL_SEEN = Object.fromEntries(UPDATES.map((u) => [u.key, true]));
