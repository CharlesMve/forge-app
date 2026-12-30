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
import { opensAt, SQUAD_ROOM } from '../../club/house.js';
import { HOWTO_IDS } from '../../lib/howTo.js';
import { PREP_COUNT } from '../../lib/prepLibrary.js';
import { PAYS } from '../../lib/hardware.js';
import { runRule } from '../../lib/runs.js';
import { CalendarArt, ClubArt, CollectionArt, CountsArt, DemoArt, FitsArt, GlassArt, LeagueArt, LeverArt, LooksArt, NumbersArt, PostersArt, SignArt, SlideArt, WarmArt, YardArt } from './art.jsx';
import { CountArt, GoldArt, PersonArt, PlanArt, SquadsArt } from './helpArt.jsx';
import { CaseArt, GymArt, IconArt, VexelArt } from './newsArt.jsx';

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
    line: 'The app’s one big gym wall now.',
    also: 'Also new: height marks for your strength, a gym clock while you rest, tally marks for your sets, and a warmer light mode.',
    art: () => <SignArt />,
    pages: () => [
      { k: 'sign', title: 'It’s all on the wall', body: 'What’s next is up in neon. Pull the chain to switch it off.', art: () => <SignArt /> },
      { k: 'cal', tone: '#8B5CF6', title: 'Cross off your days', body: 'Every workout gets an X. A star means you hit a PR.', art: () => <CalendarArt /> },
      { k: 'quick', tone: '#F59E0B', title: 'Shorter quick sessions', body: 'Usually four or five lifts. More time gets you more sets.', art: () => <LeverArt /> },
    ],
  },
  {
    id: 'house',
    key: 'house',
    date: 'December 23',
    name: 'The Club got bigger',
    line: `A bunk room, a yard to open together, and room for up to ${SQUAD_ROOM.yard} of you.`,
    also: 'Also new: more hair, beards, piercings and jackets, outfits you can save, Customize in full screen, and more going on around the house.',
    art: (on) => <YardArt on={on} at={opensAt('yard')} />,
    pages: (me) => [
      { k: 'house', bleed: true, title: 'The Club got bigger', body: `There’s a bunk room now, so ${SQUAD_ROOM.house} of you fit. And something’s behind the kitchen door.`, art: (on) => <ClubArt on={on} /> },
      {
        k: 'yard',
        bleed: true,
        tone: '#22C55E',
        title: 'Unlock the yard',
        body: `It opens once ${me.inSquad ? 'your squad has done' : 'you’ve done'} ${opensAt('yard')} workouts. Keep going for a hoop, a campfire and a hot tub.`,
        art: (on) => <YardArt on={on} at={opensAt('yard')} />,
      },
      { k: 'looks', tone: '#A855F7', title: 'New looks', body: 'Hair, beards, piercings, shoes and jackets. All the hair is free.', art: (on) => <LooksArt on={on} /> },
      { k: 'fits', tone: '#3B82F6', title: 'Save your outfits', body: 'Keep up to nine and switch with one tap.', art: (on) => <FitsArt on={on} /> },
    ],
    cta: (me) => ({ label: me.hasAvatar ? 'Go to the Club' : 'Make my avatar', go: 'club' }),
  },
  {
    id: 'glass',
    key: 'glass',
    date: 'December 27',
    name: 'Updated Look',
    line: 'Clear glass, a recap of your month, and warm-ups and stretches that fit you.',
    also: 'Also new: Plates when one of your days levels up, a new muscle map, and one button to claim all your quests.',
    art: (on) => <PostersArt on={on} />,
    pages: (me) => [
      { k: 'glass', bleed: true, title: 'Updated Look', body: 'The bar and buttons are clear now. Want them easier to read? Pick Frosted in Settings.', art: (on) => <GlassArt on={on} /> },
      { k: 'recap', bleed: true, tone: '#D9A441', title: 'Your month in posters', body: 'Take the flashlight and find each one. Every past month is in your calendar.', art: (on) => <PostersArt on={on} /> },
      { k: 'warm', tone: '#14B8A6', title: 'Warm-ups that fit you', body: `Pick what’s tight or sore and get the moves for it. There are ${PREP_COUNT} stretches, drills and cardio to choose from.`, art: (on) => <WarmArt on={on} /> },
      { k: 'demo', tone: '#3B82F6', title: 'See how it’s done', body: `${HOWTO_IDS.length} lifts have a video now, with ${me.hasAvatar ? 'your own avatar' : 'an avatar'} doing it. Look for How to.`, art: (on) => <DemoArt on={on} look={me.look} /> },
      { k: 'coll', tone: '#F59E0B', title: 'Your lift collection', body: 'Every lift you do turns into a trophy of you doing it. The more you do it, the better the metal. They’re in Progress.', art: (on) => <CollectionArt on={on} /> },
    ],
    cta: (me) => ({ label: me.hasAvatar ? 'Go to the Club' : 'Make my avatar', go: 'club' }),
  },
  {
    id: 'vexel',
    key: 'vexel',
    date: 'December 30',
    name: 'Forge is now Vexel',
    line: 'New name, new icon, a real gym in the Club, trophies to win, and plans made for your goals.',
    also: 'Also new: the yard opens with workouts now, so your Plates are back, and graphs show the weight you really lifted.',
    art: (on) => <VexelArt on={on} />,
    pages: (me) => [
      { k: 'name', tone: '#A855F7', title: 'Forge is now Vexel', body: 'New name, same app. Everything you’ve done is still here.', art: (on) => <VexelArt on={on} /> },
      { k: 'gym', bleed: true, tone: '#3B82F6', title: 'The Club’s new gym', body: 'There’s a heavy bag, a rower, a bench, and a ring to spar in.', art: () => <GymArt /> },
      { k: 'case', tone: '#F59E0B', title: 'Win some hardware', body: `Win a week for a medal and ${PAYS.week} Plates. Win the month for the trophy and ${PAYS.season}.`, art: (on) => <CaseArt on={on} /> },
      ...(me.inSquad ? [{ k: 'gold', tone: '#F2C14A', title: 'Prove you were there', body: 'Take a picture mid-workout and your X turns gold. It’s gone in 14 days.', art: (on) => <GoldArt on={on} /> }] : []),
      ...(me.inSquad ? [{ k: 'person', tone: '#3B82F6', title: 'Tap anybody', body: 'See their workouts, and their best lifts next to yours.', art: (on) => <PersonArt on={on} /> }] : []),
      { k: 'squads', tone: '#F472B6', title: 'Up to three squads', body: 'Each one gets its own Club. Start another in the three dots on Squad.', art: (on) => <SquadsArt on={on} /> },
      { k: 'plan', tone: '#10B981', title: 'Plans for your goals', body: 'Pick what you’re after and it builds one. Switch plans at the top of Workouts.', art: (on) => <PlanArt on={on} /> },
      { k: 'run', tone: '#FB923C', title: 'Runs count now', body: `${runRule(me.du)[0].toUpperCase()}${runRule(me.du).slice(1)} is a whole workout.`, art: (on) => <CountArt on={on} look={me.look} accent={me.accent} only /> },
      { k: 'icon', tone: '#A855F7', title: 'Get the new icon', body: 'The old one still works. If you swap, save your code first or you’ll start from zero.', art: (on) => <IconArt on={on} /> },
    ],
    cta: () => ({ label: 'Save my code', sheet: 'backup' }),
  },
];
export const ALL_SEEN = Object.fromEntries(UPDATES.map((u) => [u.key, true]));
