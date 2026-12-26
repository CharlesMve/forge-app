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
import { housePrice, SQUAD_ROOM } from '../../club/house.js';
import { TOUR } from '../../club/tour.js';
import { HOWTO_IDS } from '../../lib/howTo.js';
import { CalendarArt, ChipInArt, ClubArt, CollectionArt, CountsArt, DemoArt, FitsArt, LeagueArt, LeverArt, LooksArt, NumbersArt, SaveArt, SignArt, SlideArt, StakesArt, YardArt } from './art.jsx';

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
        body: me.inSquad ? 'Your place each week earns points. Most in a month takes the trophy.' : 'Get a squad together. The most points in a month takes the trophy.',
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
  {
    id: 'house',
    key: 'house',
    date: 'December 23',
    name: 'The Club got bigger',
    line: `A bunk room, a yard to unlock together, and room for up to ${SQUAD_ROOM.yard} of you.`,
    also: 'Also new: more hair, beards, piercings and jackets, outfits you can save, Customize in full screen, and more going on around the house.',
    art: (on) => <YardArt on={on} price={housePrice('yard')} />,
    pages: (me) => [
      { k: 'house', bleed: true, title: 'The Club got bigger', body: `There’s a bunk room now, so ${SQUAD_ROOM.house} of you fit. And something’s behind the kitchen door.`, art: (on) => <ClubArt on={on} /> },
      {
        k: 'yard',
        bleed: true,
        tone: '#22C55E',
        title: 'Unlock the yard',
        body: me.inSquad ? 'Pay for it with your Plates, and everybody gets it. Then add a hot tub, a hoop or a campfire.' : 'Save up your Plates and it’s yours. Then add a hot tub, a hoop or a campfire.',
        art: (on) => <YardArt on={on} price={housePrice('yard')} />,
      },
      { k: 'looks', tone: '#A855F7', title: 'New looks', body: 'Hair, beards, piercings, shoes and jackets. All the hair is free.', art: (on) => <LooksArt on={on} /> },
      { k: 'fits', tone: '#3B82F6', title: 'Save your outfits', body: 'Keep up to nine and switch with one tap.', art: (on) => <FitsArt on={on} /> },
    ],
    cta: (me) => ({ label: me.hasAvatar ? 'Go to the Club' : 'Make my avatar', go: 'club' }),
  },
  {
    id: 'group',
    key: 'group',
    date: 'December 25',
    name: 'Chip in together',
    line: `Build the Club as a squad, watch how a lift’s done, and save your days when you’re happy with them.`,
    also: 'Also improved: faster loading, more precise workout times, and advice drawn from your own training.',
    art: (on) => <ChipInArt on={on} price={housePrice('yard')} />,
    pages: (me) => [
      { k: 'demo', tone: '#3B82F6', title: 'See how it’s done', body: `${HOWTO_IDS.length} lifts have a video now, with ${me.hasAvatar ? 'your own avatar' : 'an avatar'} doing it. Look for How to.`, art: (on) => <DemoArt on={on} look={me.look} /> },
      { k: 'coll', tone: '#F59E0B', title: 'Your lift collection', body: 'Every lift in the app, in one place. Do one and it’s yours. It’s in Progress.', art: (on) => <CollectionArt on={on} /> },
      { k: 'save', tone: '#10B981', title: 'Days have a Save button', body: 'Change a workout as much as you like. Nothing counts until you save it.', art: (on) => <SaveArt on={on} /> },
      {
        k: 'group',
        bleed: true,
        tone: '#22C55E',
        title: 'Build the Club together',
        body: `${me.inSquad ? 'Your whole squad can put Plates toward the yard and everything else now.' : 'Pay for the yard and everything else a little at a time.'}${me.gift ? ` We’ve got ${TOUR.gift} for you to start with. Go and get them.` : ' Go and have a look.'}`,
        art: (on) => <ChipInArt on={on} price={housePrice('yard')} />,
      },
    ],
    cta: (me) => ({ label: me.hasAvatar ? 'Go to the Club' : 'Make my avatar', go: 'club' }),
  },
];
export const ALL_SEEN = Object.fromEntries(UPDATES.map((u) => [u.key, true]));
