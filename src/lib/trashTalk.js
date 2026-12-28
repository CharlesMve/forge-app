import { dateText } from './textFormat.js';
// ============================================================================
// TRASH TALK ENGINE
// Lines are written for what's actually happening in the squad this week:
// the duel score, who's showing up, days off, PRs, streaks, live sessions,
// time of day. Each template has [a|b|c] alternations and {slots}, a
// shared memory keeps recently seen templates out of rotation (both people's),
// and optional openers/closers add another layer, so repeats are very rare.
// ============================================================================

export const TALK_MODES = [
  { id: 'nudge', label: 'Nudge', emoji: '👉', title: 'nudged you', feedTitle: 'Gym nudge', tone: 'sky' },
  { id: 'flex', label: 'Flex', emoji: '💪', title: 'is flexing on you', feedTitle: 'Flex', tone: 'amber' },
  { id: 'taunt', label: 'Taunt', emoji: '😈', title: 'is taunting you', feedTitle: 'Taunt', tone: 'violet' },
  { id: 'mock', label: 'Roast', emoji: '🤡', title: 'is roasting you', feedTitle: 'Roast', tone: 'rose' },
  { id: 'glaze', label: 'Glaze', emoji: '🍩', title: 'is glazing you', feedTitle: 'Glaze', tone: 'pink' },
];
export const talkMode = (id) => TALK_MODES.find((m) => m.id === id) || TALK_MODES[1];

// What the send button says, and what it says once it's gone out
const possessive = (n) => (/s$/i.test(n) ? `${n}'` : `${n}'s`);
const ACTION = {
  nudge: [(n) => `Nudge ${n} to the gym`, (n) => `Nudged ${n}`],
  flex: [(n) => `Flex on ${n}`, (n) => `Flexed on ${n}`],
  taunt: [(n) => `Taunt ${n}`, (n) => `Taunted ${n}`],
  mock: [(n) => `Roast ${n}`, (n) => `Roasted ${n}`],
  glaze: [(n) => `Glaze ${possessive(n)} performance`, (n) => `Glazed ${n}`],
};
export const talkAction = (mode, name) => (ACTION[mode] || ACTION.taunt)[0](name);
export const talkDone = (mode, name) => (ACTION[mode] || ACTION.taunt)[1](name);

// Two of each every 6 hours: nudges, and trash talk (flex/taunt/mock/glaze share one pool)
export const TALK_LIMIT = 2;
export const TALK_WINDOW_MS = 6 * 60 * 60 * 1000;
export const limitGroup = (mode) => (mode === 'nudge' ? 'nudge' : 'talk');

// ----------------------------------------------------------------------------
// Situations a line can be written for
// ----------------------------------------------------------------------------
const P = {
  // the duel (diff = my score minus theirs)
  ahead: (c) => c.duel.has && c.duel.diff > 0,
  bigLead: (c) => c.duel.has && c.duel.diff >= 25,
  behind: (c) => c.duel.has && c.duel.diff < 0,
  bigDeficit: (c) => c.duel.has && c.duel.diff <= -25,
  tied: (c) => c.duel.has && c.duel.diff === 0 && c.me.score + c.them.score > 0,
  endSoon: (c) => c.duel.has && c.duel.hoursLeft <= 30,
  wonLast: (c) => c.duel.lastWeek === 'won',
  lostLast: (c) => c.duel.lastWeek === 'lost',
  // attendance
  goalHit: (c) => c.me.week >= c.me.goal,
  moreThanThem: (c) => c.me.week > c.them.week,
  lessThanThem: (c) => c.me.week < c.them.week,
  meZero: (c) => c.me.week === 0,
  theyZero: (c) => c.them.week === 0 && c.time.weekday >= 1,
  theyGoalHit: (c) => c.them.week >= c.them.goal,
  theyBehindGoal: (c) => c.them.week < c.them.goal && c.time.weekday >= 4,
  iTrained: (c) => c.me.trainedToday,
  theyTrained: (c) => c.them.trainedToday,
  theyNotToday: (c) => !c.them.trainedToday,
  off2: (c) => c.them.off !== null && c.them.off >= 2,
  off4: (c) => c.them.off !== null && c.them.off >= 4,
  myStreak: (c) => c.me.streak >= 3,
  theirStreak: (c) => c.them.streak >= 3,
  theirStreak0: (c) => c.them.streak === 0,
  streakRisk: (c) => c.them.streak >= 3 && c.them.week < c.them.goal && c.time.weekday >= 4,
  myPR: (c) => Boolean(c.me.pr),
  theirPR: (c) => Boolean(c.them.pr),
  meLive: (c) => c.me.live,
  theyLive: (c) => c.them.live,
  // time
  morning: (c) => c.time.hour >= 5 && c.time.hour < 12,
  afternoon: (c) => c.time.hour >= 12 && c.time.hour < 17,
  evening: (c) => c.time.hour >= 17 && c.time.hour < 22,
  late: (c) => c.time.hour >= 22 || c.time.hour < 5,
  monday: (c) => c.time.weekday === 0,
  friday: (c) => c.time.weekday === 4,
  weekend: (c) => c.time.weekday >= 5,
  sunday: (c) => c.time.weekday === 6,
};

// [id, situation(s) or '', text, 1 if it stands alone (nothing goes in front of it or after it)].
// Situational lines get picked more often. Said the way a friend types it: short, specific, and never the same shape
// twice in a row. A fake review, a list, a quote, a question, one plain sentence. No talking barbells.
// prettier-ignore
const LINES = {
  flex: [
    ['a1', '', 'three people asked if I was using the bench. none of them asked twice'],
    ['a2', '', 'carried all the groceries in one trip. upstairs. twice, because somebody was watching'],
    ['a3', '', 'getting out of a jacket takes me two people now'],
    ['a4', '', 'my grandma asked me to open a jar. I opened all of them'],
    ['a5', '', 'before photo: you. after photo: me', 1],
    ['a6', '', 'me: one more set. also me: four more sets', 1],
    ['a7', '', 'had to buy a bigger shirt. receipt available on request'],
    ['a8', '', 'sleeve update: tight', 1],
    ['a9', '', 'I used to call that weight heavy. now I call it a warmup'],
    ['a10', '', 'a stranger wrote down my workout today. you could just ask, {them}. it\'s free for friends'],
    ['a11', '', 'someone asked how many sets I had left. I said "today, or in life?"'],
    ['a12', '', 'can\'t scratch my own back anymore. worth it'],
    ['a13', '', 'rate my workout out of 10. wrong. it was an 11', 1],
    ['a14', '', 'I took the stairs today. carrying a couch'],
    ['a15', '', 'you know that person at the gym everybody lets go first? hi'],
    ['a16', '', 'is it normal for chairs to make that sound'],
    ['a17', '', 'courtesy notice: I am bigger than I was last week. no action needed', 1],
    ['a18', '', 'somebody asked if I was a trainer. I said yes. I have clients now'],
    ['a19', '', 'today\'s menu: squats. dessert: more squats. you were invited', 1],
    ['a20', '', 'pull-up count is up. humility is down. can\'t have both'],
    ['a21', '', 'a kid in the parking lot asked if I was a superhero. I didn\'t say no'],
    ['a22', '', 'I flexed by accident reaching for the salt and dinner got quiet'],
    ['a23', '', 'last set was so good I looked around to see who saw it. everybody saw it'],
    ['a24', '', 'question: how do small people get through doors'],
    ['f4', '', 'I don\'t want to brag, but I will, because that\'s the whole point of this message'],
    ['f6', '', 'new rule: I only take compliments from people who trained this week. so [not you|sorry]'],
    ['f12', '', 'personally, I think I\'m doing amazing. the mirror agrees. you\'re outnumbered'],
    ['f14', '', 'the protein shake has kicked in. I can hear colors'],
    ['f22', '', 'I\'d post a mirror pic but I don\'t want to start a war'],
    ['f24', '', 'my body is a temple and today I added a second floor'],
    ['f26', '', 'my spotter just stood there the whole time. didn\'t touch the bar once. tragic for him really'],
    ['f29', '', 'I\'d race you to the gym but I\'m already there'],
    ['f32', '', 'had a great workout. I\'m telling you so you can feel something'],
    ['goal2', 'goalHit', 'weekly goal done on a {day}. everything else this week is a victory lap'],
    ['goal4', 'goalHit', '{mw} out of {mg}, done, and it\'s only {day}. how\'s yours looking'],
    ['goal5', 'goalHit', 'I\'ve run out of workouts to do this week. any requests?'],
    ['more3', 'moreThanThem', 'me: {mw}. you: {tw}. read it again, slowly', 1],
    ['more4', 'moreThanThem', 'I\'m at {mw} this week, you\'re at {tw}. want me to do a couple of yours?'],
    ['ahead4', 'ahead', '{ms} to {ts}, me. take the screenshot now, it gets worse'],
    ['ahead5', 'ahead', 'up {d} in the league and I still have leg day left'],
    ['ahead6', 'bigLead', '{ms} to {ts}. I had to check the app wasn\'t broken'],
    ['pr4', 'myPR', '{lift}, {wt}. go ahead, look up what you did', 1],
    ['pr5', 'myPR', 'write this down: {lift}, {wt}. you were alive for it', 1],
    ['pr6', 'myPR', '{wt} on {lift}. I made a noise I\'ve never made before'],
    ['pr3', 'myPR', 'put {wt} on {lift} today. not for the bragging rights. ok, entirely for the bragging rights'],
    ['streak3', 'myStreak', '{streak} in a row. name one other thing you\'ve done {streak} times in a row'],
    ['streak4', 'myStreak', 'day {streak} of not missing. I\'ve forgotten how couches work'],
    ['today4', 'iTrained', 'trained, showered, eaten. what are we doing with your day, {them}'],
    ['today2', 'iTrained', 'post-workout glow so strong I\'ve been mistaken for a lamp'],
    ['today5', 'iTrained', 'already trained. I\'m going to be impossible to talk to until dinner'],
    ['zero2', 'meZero', 'flexing my rest days this week. they\'ve been flawless'],
    ['zero3', 'meZero', 'zero workouts this week and I still look like this. scary'],
    ['live2', 'meLive', 'typing this with one hand. guess what the other one\'s doing'],
    ['live3', 'meLive', 'on my rest between sets. you\'re on your rest between months'],
    ['mon2', 'monday', 'it\'s monday and I\'m done already. what else have you got'],
    ['late2', 'late', 'trained tonight. place was empty. grunted as loud as I wanted'],
    ['morn2', 'morning', 'trained before breakfast. how\'s the snooze button'],
    ['less1', 'lessThanThem', 'you\'ve trained more than me this week, but I look better doing it. so it\'s a tie'],
    ['behind1', 'behind', 'down {d} in the league, but my form is immaculate and that should count. it doesn\'t. but it should'],
    ['theylive1', 'theyLive', 'oh you\'re training right now? cute. I finished hours ago'],
    ['wknd2', 'weekend', 'gym on a {day}. who does that. me. I do that'],
  ],

  taunt: [
    ['a1', '', 'pick one: a) train today b) lose to me c) both', 1],
    ['a2', '', 'you have the right to remain on the couch. anything you lift can and will be used against you', 1],
    ['a3', '', 'on a scale from 1 to second place, how are you feeling'],
    ['a4', '', 'practice this out loud: "good game, you earned it"'],
    ['a5', '', 'I can tell you just opened the app to check the score. hi, {them}'],
    ['a6', '', 'bet you a smoothie. large, extra protein. you\'re buying'],
    ['a7', '', 'I\'m going to win this week and then be weirdly nice about it'],
    ['a8', '', 'knock knock. who\'s there? not you, at the gym', 1],
    ['a9', '', 'I told my mom I\'m beating you. she said "who?"'],
    ['a10', '', 'tip for next week: start last week'],
    ['a11', '', 'I saw your plan. big fan of fiction'],
    ['a12', '', '{them}, what\'s the wifi password in second place'],
    ['a13', '', 'you train like somebody\'s about to take a picture'],
    ['a14', '', 'I wrote your name on my water bottle so I remember who I\'m doing this to'],
    ['a15', '', 'whatever you did today, I did it with a pause at the bottom'],
    ['a16', '', 'I\'d wave from up here but you\'d have to look up from your phone'],
    ['a17', '', 'somebody should tell {them} we\'re keeping score'],
    ['a18', '', 'clear your sunday. you\'re going to need it for thinking'],
    ['a19', '', 'just so we\'re clear, I\'m not even in my good shoes'],
    ['a20', '', 'say hi to your warmup for me. I heard that\'s as far as you got'],
    ['a21', '', 'you talk a lot for somebody with that many rest days'],
    ['a22', '', '"it\'s not about winning" is something people say a lot from second'],
    ['t2', '', 'I\'ll be at the gym. you\'ll be on the couch, nodding thoughtfully at this message'],
    ['t5', '', 'hope you like the view from second place. bring snacks, you\'ll be there a while'],
    ['t12', '', 'real question, {them}: do you still go here?'],
    ['t13', '', 'send me your best excuse and I\'ll rate it out of 10'],
    ['t16', '', '{them}, I want you to know I\'m rooting for you. that was a lie. I\'m rooting for me'],
    ['t17', '', 'remember this moment, {them}. this is right before it gets worse'],
    ['t25', '', 'keep my name out of your mouth. actually no, keep it there. it\'s clearly motivating you'],
    ['ahead2', 'ahead', 'I\'m up {d}. start drafting your concession speech. keep it short, like your workouts'],
    ['ahead5', 'ahead', 'up {d}. want me to wait for you?'],
    ['ahead6', 'ahead', '{ms} to {ts}. I\'ve been told to stop celebrating at red lights'],
    ['ahead3', ['ahead', 'endSoon'], '{hl} left and I\'m up {d}. you can still win. mathematically. barely. no'],
    ['ahead7', 'bigLead', 'up {d}. I\'ve started rooting for you just to feel something'],
    ['ahead8', 'bigLead', '{ms} to {ts}. do you want to call it, or should I'],
    ['behind2', 'behind', 'your lead is a rental, {them}. it\'s due back sunday'],
    ['behind5', 'behind', 'up {d} on me, huh. remember how this felt'],
    ['behind6', 'behind', 'I\'m not losing, I\'m drafting. cyclists do it. look it up'],
    ['behind3', ['behind', 'endSoon'], '{hl} left and I\'m down {d}. this is the part of the movie where the music changes'],
    ['behind7', 'bigDeficit', 'down {d}. good. I was getting bored'],
    ['tied2', 'tied', '{ms} all. whoever\'s reading this goes second'],
    ['tied3', 'tied', 'tied at {ms}. I\'m putting my shoes on as I type this'],
    ['end2', 'endSoon', '{hl} left in the week. any last words?'],
    ['mon3', 'monday', 'we\'re both at zero this morning. only one of us is going to enjoy sunday'],
    ['mon1', 'monday', 'new week, same result. let\'s get it over with'],
    ['lost1', 'lostLast', 'you got last week. enjoy the memory. it\'s all you\'re getting'],
    ['won2', 'wonLast', 'quick recap of last week: I won. end of recap', 1],
    ['live1', 'theyLive', 'I can see you\'re training right now. lift faster. I\'m timing your rest'],
    ['live2', 'theyLive', 'you\'re at the gym? somebody get a photo. nobody will believe it'],
    ['zero3', 'theyZero', 'you\'re on zero this week. so is my dog, and he\'s eleven'],
    ['off3', 'off2', '{off} days off. blink twice if you need help'],
    ['off4', 'off4', '{offWord} without a workout. are you two on a break or is it over'],
    ['week2', 'lessThanThem', 'you\'ve trained more than me this week. write it down, it won\'t happen again'],
    ['tt2', 'theyTrained', 'nice workout today, {them}. anyway, I\'m still going'],
    ['morn1', 'morning', 'good morning to everyone except whoever\'s in second place'],
    ['late1', 'late', 'it\'s late and I\'m still thinking about beating you. sleep well'],
    ['sun2', 'sunday', 'last day of the week. how are we feeling, second place'],
  ],

  mock: [
    ['a1', '', 'job opening: spotter for {them}. no experience needed. bring a book', 1],
    ['a2', '', 'review of {them}\'s last workout: "ended early. nice playlist." two stars', 1],
    ['a3', '', '{them} wears lifting straps to carry a smoothie'],
    ['a4', '', '{them} asked for a spot on the stretching mat'],
    ['a5', '', '{them} loads the bar, takes a picture, unloads the bar'],
    ['a6', '', '{them} says "light weight" and for once it\'s accurate'],
    ['a7', '', '{them} takes pre-workout. that covers the pre. we\'re still waiting on the workout'],
    ['a8', '', '{them} follows eleven fitness accounts and zero programs'],
    ['a9', '', 'I watched {them} adjust the seat for nine minutes. the set was six reps'],
    ['a10', '', '{them} owns four shaker bottles and has washed none of them'],
    ['a11', '', '{them} foam rolls for so long people ask if they need a doctor'],
    ['a12', '', '{them} calls it a deload. it\'s been a deload since spring'],
    ['a13', '', 'somebody asked {them} "how much do you bench" and got a story instead of a number'],
    ['a14', '', 'today\'s forecast for {them}: mostly stretching, no chance of squats', 1],
    ['a15', '', '{them} leaves a towel on every machine like they\'re claiming land'],
    ['a16', '', '{them} (noun): someone who says "one more set" and then leaves', 1],
    ['a17', '', '{them} curls in the squat rack and makes eye contact while doing it'],
    ['a18', '', '{them} bought new gym shoes. they\'ve been to three restaurants'],
    ['a19', '', '{them} does three reps and tells people about all twelve'],
    ['a20', '', '{them} has a cheat day. it\'s called january through december'],
    ['a21', '', '{them}\'s training split: chest, couch, back to the couch', 1],
    ['a22', '', '{them} gets winded opening the gym door. it\'s automatic'],
    ['a23', '', 'I asked {them} to spot me and they said "there you are"'],
    ['a24', '', '{them} needs a rest day from planning the rest day'],
    ['m3', '', '{them}\'s cardio is walking to the fridge with intent'],
    ['m5', '', '{them} said they\'re bulking. that\'s just eating with a narrative'],
    ['m11', '', '{them}\'s gains have been buffering since march'],
    ['m12', '', '{them} lifts with the energy of a group project due at midnight'],
    ['m14', '', '{them} has been "starting monday" for several consecutive mondays'],
    ['m16', '', '{them} warms up for 40 minutes and works out for 12'],
    ['m23', '', '{them} grunts like a final boss and lifts like the tutorial'],
    ['m24', '', '{them} counts reps like 1, 2, skip a few, 10'],
    ['off1', 'off2', '{off} days since {them} lifted. time of death: {offWord} ago 🪦'],
    ['off2', 'off2', 'day {off} of {them} treating the gym like a rumor'],
    ['off10', 'off4', 'missing: one {them}. last seen {offWord} ago by the leg press. answers to snacks', 1],
    ['off6', 'off4', 'it\'s been {offWord}. I\'m planning the funeral for your gains. it\'ll be small. so were they'],
    ['off9', 'off4', '{them}\'s last workout was so long ago it needs carbon dating'],
    ['zero3', 'theyZero', 'highlights of {them}\'s week in the gym: (end of list)', 1],
    ['zero4', 'theyZero', '{them} has the same number of workouts this week as my landlord'],
    ['goal2', 'theyBehindGoal', '{tw} of {tg} on a {day}. that\'s not a plan, that\'s a wish list'],
    ['duel4', 'ahead', '{them} is down {d} and has started calling it "just for fun"'],
    ['duel5', 'bigLead', '{them} is down {d}. everybody be nice about it. I won\'t, but everybody else'],
    ['duel3', 'behind', '{them} is up {d} and acting like they invented lifting'],
    ['tt1', 'theyTrained', '{them} trained today and is going to bring it up at least four times'],
    ['tt2', 'theyTrained', '{them} trained today. somebody call the family'],
    ['live2', 'theyLive', '{them} is at the gym. current exercise: choosing a song'],
    ['streak2', 'theirStreak0', '{them}\'s longest streak right now is on a language app'],
    ['lost1', 'lostLast', '{them} won one week and now introduces themselves as coach'],
    ['won2', 'wonLast', '{them} said last week "didn\'t count." it counted'],
    ['late2', 'late', '{them}, at this hour, searching "how fast do you lose muscle"'],
    ['mon1', 'monday', '{them}\'s "I\'ll start monday" era begins again today. see you next monday'],
    ['wknd1', 'weekend', 'weekend {them} is a different person. a horizontal one'],
  ],

  glaze: [
    ['a1', '', 'ranking everybody in this squad. 1: {them}. I\'ll do the rest later', 1],
    ['a2', '', '{them}, what do you eat. be specific. I have a pen'],
    ['a3', '', 'no notes, {them}. I looked for notes'],
    ['a4', '', '{them} did one set and two people near me went home'],
    ['a5', '', '{them} racked somebody else\'s weights without being asked. that\'s who we\'re dealing with'],
    ['a6', '', 'I told a stranger about {them} today. he had places to be. I kept going'],
    ['a7', '', 'when I grow up I want {them}\'s back'],
    ['a8', '', '{them} made a hard set look like checking the mail'],
    ['a9', '', 'if {them} says it\'s light, it\'s light'],
    ['a10', '', 'whatever {them} is on, I\'m afraid it\'s sleep and vegetables'],
    ['a11', '', 'five stars for {them}. would train next to again', 1],
    ['a12', '', '{them} could sell me a gym membership and I already have one'],
    ['a13', '', 'thank you {them} for making the rest of us look like we\'re on break'],
    ['a14', '', '{them}\'s legs should be on money'],
    ['a15', '', 'if I had {them}\'s discipline I\'d be in charge of something'],
    ['a16', '', 'saw {them} warm up and thought that was the workout'],
    ['a17', '', 'I\'d let {them} hold my baby, and I\'d let them hold the car seat, and the car'],
    ['a18', '', 'somebody asked who my favorite athlete is and I said {them} without blinking'],
    ['g2', '', '{them} walked into the gym and the music got noticeably better'],
    ['g4', '', 'if {them} trains one more time this week, the gym owes them equity'],
    ['g5', '', '{them} could carry the entire squad. on one arm. while texting'],
    ['g7', '', '{them} is the reason I go to the gym. mostly out of spite, but still'],
    ['g9', '', '{them}, if you\'re reading this, you\'re doing amazing. please don\'t make it weird'],
    ['g14', '', 'if {them} were a supplement, they\'d be banned for being too effective'],
    ['g18', '', 'the squat rack has a framed photo of {them}. I\'ve seen it'],
    ['g22', '', '{them}\'s form is so clean it could pass a background check'],
    ['tt3', 'theyTrained', 'saw {them} trained today. there goes my plan to feel good about myself'],
    ['wk1', 'theyGoalHit', '{tw} sessions this week?? {them} is either a machine or has a clone'],
    ['wk2', 'theyGoalHit', '{tw} sessions and it\'s {day}. leave some week for the rest of us, {them}'],
    ['live2', 'theyLive', '{them} is training right now. nobody call them. nobody breathe'],
    ['pr1', 'theirPR', '{them} hit {tlift} {twt}. frame it. put it in the louvre'],
    ['pr2', 'theirPR', '{tlift}, {twt}. {them} mentioned it like it was nothing. it was not nothing'],
    ['streak2', 'theirStreak', '{tstreak} days in a row, {them}. I can\'t keep a houseplant going that long'],
    ['duel1', 'behind', '{them} is up {d} and earned every point. I hate it here'],
    ['less1', 'lessThanThem', '{them} is out-training me {tw} to {mw} and I\'m not even mad. I\'m a little mad'],
    ['off2', 'off2', '{offWord} off and {them} would still win. that\'s the annoying part'],
    ['zero1', 'theyZero', '{them} hasn\'t trained this week, but potential this strong doesn\'t need to'],
  ],

  nudge: [
    ['a1', '', 'shoes. on. go'],
    ['a2', '', 'do ten minutes. if you hate it you can leave. you won\'t leave'],
    ['a3', '', 'text me one word when you get there. any word'],
    ['a4', '', 'deal: go today and I\'ll say something nice about you in public'],
    ['a5', '', 'what day is it for you? push, pull, or couch?'],
    ['a6', '', 'no speech today, {them}. just go'],
    ['a7', '', 'you have time. you\'re reading this'],
    ['a8', '', 'worst case, it\'s a bad workout. those count too'],
    ['a9', '', 'start with your favorite lift. we\'ll talk about the other ones after'],
    ['a10', '', 'coin flip. heads, you go. tails, you also go'],
    ['a11', '', 'I saved you a spot. it\'s a big gym, it wasn\'t hard'],
    ['a12', '', 'two sets in you\'ll forget you didn\'t want to'],
    ['a13', '', 'go before you talk yourself into laundry'],
    ['a14', '', 'hi {them}. it\'s your conscience. I borrowed a phone', 1],
    ['a15', '', 'put your phone in your gym bag. now you have to bring the bag'],
    ['a16', '', 'you were going to go anyway. this just makes it look like I helped'],
    ['a17', '', 'today\'s excuse has been reviewed and denied', 1],
    ['a18', '', 'nobody has to know how long you sat in the car first'],
    ['a19', '', 'forty minutes. that\'s two episodes, and you\'ve seen both'],
    ['a20', '', 'I\'m not mad. I just want to know what you\'re doing that\'s better than legs'],
    ['a21', '', 'go today and tomorrow you\'re allowed to be sore and dramatic about it'],
    ['a22', '', '{them}. gym. I\'ll bring the bad jokes'],
    ['n4', '', 'two options: go to the gym, or explain to me why not. the gym is faster'],
    ['n6', '', 'no thoughts. just squats. go'],
    ['n9', '', 'get up. drink water. lift something. in that order'],
    ['n10', '', 'this nudge expires in however long it takes you to put on shoes'],
    ['n12', '', 'I\'m asking nicely. the next one will be less nice'],
    ['n15', '', 'please go to the gym. I\'m tired of winning alone'],
    ['n19', '', 'this is your sign. literally. it\'s a notification'],
    ['n23', '', 'nobody is coming to lift for you. believe me, I\'ve asked'],
    ['n25', '', 'today\'s plan: 1. gym 2. food 3. tell me about it. you\'re on step 1', 1],
    ['n29', '', 'the gym called. it said "who?"'],
    ['n34', '', 'quick poll: should {them} go to the gym? results are in. it\'s unanimous', 1],
    ['n37', '', 'nobody has ever said "I regret that workout." go'],
    ['n38', '', 'I\'m not your mom, but she\'d want you to go'],
    ['n40', '', 'pretend the gym has free food. now go'],
    ['n43', '', 'if you go today I\'ll stop sending these. (I won\'t)'],
    ['n44', '', 'this is a friendly nudge. the next one is a shove'],
    ['n49', '', 'remember why you started. it was to beat me. how\'s that going'],
    ['n50', '', 'the couch will still be there when you get back. it\'s very loyal'],
    ['n55', '', 'is the gym closed? no. are you injured? no. ok then'],
    ['morn4', 'morning', 'go now and you get to be smug until dinner'],
    ['morn2', 'morning', 'good morning. coffee, then squats. that\'s the whole plan'],
    ['aft2', 'afternoon', 'you could be done by dinner. you could be so annoying at dinner'],
    ['eve4', 'evening', 'there\'s still a workout left in this day'],
    ['eve5', 'evening', 'it\'s {time}. in the time it takes to pick a movie you could\'ve benched'],
    ['late3', 'late', 'too late for tonight. pack the bag now, that\'s one less argument tomorrow'],
    ['mon2', 'monday', 'monday. everybody\'s at zero. go be first'],
    ['fri3', 'friday', 'go now and the weekend starts with you already done'],
    ['wknd1', 'weekend', 'weekend workouts count double. they don\'t, but go anyway'],
    ['sun2', 'sunday', 'last day of the league week. one session, then you can lie down'],
    ['off4', 'off2', '{offWord} off. you\'re rested. congratulations. now go'],
    ['off2', 'off4', '{offWord}, {them}. {offWord}. send proof of life'],
    ['off3', 'off2', '{offWord} off is a vacation. the vacation is over'],
    ['zero3', 'theyZero', 'you\'re one workout away from not being on zero'],
    ['zero2', ['theyZero', 'weekend'], 'it\'s the weekend and still zero this week. one session saves the stats'],
    ['goal3', 'theyBehindGoal', '{tw} of {tg} so far. {tleft} more. you\'ve done harder things before breakfast'],
    ['goal4', 'theyBehindGoal', '{tleft} more to hit your goal, and it\'s {day}. today would help'],
    ['duel5', 'ahead', 'you\'re down {d}. one workout is worth about {ppw}. do the math on the way there'],
    ['duel6', 'behind', 'you\'re up {d} and I\'m going to the gym. thought you should know'],
    ['duel3', 'endSoon', 'the league week ends in {hl}. every session counts now'],
    ['me3', 'iTrained', 'I went already. it was fine. you\'ll live'],
    ['me4', 'meLive', 'I\'m here right now. there\'s a bench next to mine. no pressure. some pressure'],
    ['streak2', 'streakRisk', '{tstreak} days, {them}. don\'t make me watch it end on a {day}'],
    ['tt1', 'theyTrained', 'already trained today? respect. go again'],
  ],
};

// Little extras that change how a line reads
const OPENERS = ['respectfully,', 'psa:', 'okay listen.', 'no offense, but', 'for the record,', 'real quick,', 'hey.'];
const CLOSERS = {
  nudge: ['👉', '⏰', '🏃', '🙏'],
  flex: ['💪', '😮‍💨', '🔥'],
  taunt: ['😈', '🙂', '👀'],
  mock: ['💀', '😭', '🪦', '🙂'],
  glaze: ['🍩', '✨', '👑'],
};

const pick = (arr, rnd) => arr[Math.floor(rnd() * arr.length)];
const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
const hoursText = (h) => (h >= 48 ? `${Math.round(h / 24)} days` : h >= 1 ? `${Math.round(h)}h` : 'under an hour');

const fill = (text, c, rnd) =>
  text
    .replace(/\[([^\]]+)\]/g, (_, alts) => pick(alts.split('|'), rnd))
    .replace(/\{(\w+)\}/g, (_, k) => {
      switch (k) {
        case 'them': return c.them.first;
        case 'me': return c.me.first;
        case 'mw': return String(c.me.week);
        case 'mg': return String(c.me.goal);
        case 'tw': return String(c.them.week);
        case 'tg': return String(c.them.goal);
        case 'tleft': return String(Math.max(0, c.them.goal - c.them.week));
        case 'ms': return String(c.me.score);
        case 'ts': return String(c.them.score);
        case 'd': return String(Math.abs(c.duel.diff));
        case 'ppw': return String(c.duel.ppw || 18);
        case 'off': return String(c.them.off ?? 0);
        case 'offWord': return days(c.them.off ?? 0);
        case 'streak': return String(c.me.streak);
        case 'tstreak': return String(c.them.streak);
        case 'lift': return c.me.pr?.name || 'bench';
        case 'wt': return c.me.pr ? `${c.me.pr.weight} ${c.unit}` : 'a lot';
        case 'tlift': return c.them.pr?.name || 'a PR';
        case 'twt': return c.them.pr ? `${c.them.pr.weight} ${c.unit}` : '';
        case 'day': return c.time.dayName;
        case 'time': return c.time.clock;
        case 'hl': return hoursText(c.duel.hoursLeft);
        default: return '';
      }
    })
    .replace(/\s+/g, ' ')
    .trim();

const endsWithEmoji = (s) => /\p{Extended_Pictographic}️?$/u.test(s) || /[‍]/.test(s.slice(-3));

// Every line there is, for the checks
export const allLines = () => Object.entries(LINES).flatMap(([mode, list]) => list.map((l) => [mode, ...l]));

// ----------------------------------------------------------------------------
// The generator
// ----------------------------------------------------------------------------
// recent: ids seen lately by either of you ("taunt:ahead2", ...). Those sit out
// until the pool runs dry, so the same joke doesn't come back for a long time.
export function generateLine(mode, ctx, { recent = [], rnd = Math.random } = {}) {
  const lines = LINES[mode] || LINES.flex;
  const seen = new Set(recent);
  const fits = lines.filter(([, when]) => {
    if (!when) return true;
    const list = Array.isArray(when) ? when : [when];
    return list.every((w) => P[w] && P[w](ctx));
  });
  let pool = fits.filter(([id]) => !seen.has(`${mode}:${id}`));
  if (pool.length < 4) {
    // Everything's been seen lately: let the oldest ones back in
    const order = recent.filter((r) => r.startsWith(`${mode}:`));
    const oldest = new Set(order.slice(0, Math.ceil(order.length / 2)));
    pool = fits.filter(([id]) => !seen.has(`${mode}:${id}`) || oldest.has(`${mode}:${id}`));
  }
  if (!pool.length) pool = fits.length ? fits : lines;

  // Lines written for this exact situation are 3x as likely as generic ones
  const weighted = [];
  pool.forEach((l) => {
    const n = l[1] ? 3 : 1;
    for (let i = 0; i < n; i++) weighted.push(l);
  });
  const [id, when, raw, alone] = pick(weighted, rnd);
  let text = fill(raw, ctx, rnd);

  // Garnish: an opener now and then, an emoji closer now and then
  if (!alone && rnd() < 0.12 && /^[a-z]/.test(text) && !text.startsWith(ctx.them.first.toLowerCase())) {
    text = `${pick(OPENERS, rnd)} ${text}`;
  }
  if (!alone && rnd() < 0.22 && !endsWithEmoji(text)) text = `${text} ${pick(CLOSERS[mode] || CLOSERS.flex, rnd)}`;

  const situations = when ? (Array.isArray(when) ? when : [when]) : [];
  return { tid: `${mode}:${id}`, text, situations };
}

// ----------------------------------------------------------------------------
// Build the context from what the app knows
// ----------------------------------------------------------------------------
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const firstName = (n) => String(n || 'them').trim().split(/\s+/)[0] || 'them';
const dayDiff = (iso, now) => {
  if (!iso) return null;
  const a = new Date(iso);
  if (Number.isNaN(a.getTime())) return null;
  const d0 = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  const d1 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((d1 - d0) / 86400000);
};
const recentPR = (pr, now) => (pr && pr.at && now - new Date(pr.at) < 8 * 86400000 ? pr : null);

export function buildTalkContext({ me, them, duel = {}, unit = 'lbs', now = new Date() }) {
  const weekday = (now.getDay() + 6) % 7;
  const nextMonday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + (7 - weekday));
  const meOff = dayDiff(me.lastWorkoutAt, now);
  const themOff = dayDiff(them.lastWorkoutAt, now);
  const myScore = Math.round(Number(me.score) || 0);
  const theirScore = Math.round(Number(them.score) || 0);
  return {
    unit,
    me: {
      first: firstName(me.name),
      week: Number(me.week) || 0,
      goal: Number(me.goal) || 5,
      streak: Number(me.streak) || 0,
      score: myScore,
      trainedToday: meOff === 0,
      live: Boolean(me.live),
      pr: recentPR(me.pr, now),
    },
    them: {
      first: firstName(them.name),
      week: Number(them.week) || 0,
      goal: Number(them.goal) || 5,
      streak: Number(them.streak) || 0,
      score: theirScore,
      off: themOff,
      trainedToday: themOff === 0,
      live: Boolean(them.live),
      pr: recentPR(them.pr, now),
    },
    duel: {
      has: Boolean(duel.has),
      diff: myScore - theirScore,
      hoursLeft: Math.max(0, (nextMonday - now) / 3600000),
      lastWeek: duel.lastWeek || null,
      ppw: duel.ppw || 18,
    },
    time: {
      hour: now.getHours(),
      weekday,
      dayName: WEEKDAYS[weekday],
      clock: dateText(now, undefined, { hour: 'numeric', minute: '2-digit' }).toLowerCase(),
    },
  };
}

// ----------------------------------------------------------------------------
// The 2-per-6-hours limit, from the times you've sent each kind
// ----------------------------------------------------------------------------
export function limitStatus(sentTimes = [], now = Date.now()) {
  const inWindow = sentTimes.filter((t) => now - t < TALK_WINDOW_MS).sort((a, b) => a - b);
  const left = Math.max(0, TALK_LIMIT - inWindow.length);
  const nextAt = left > 0 ? null : inWindow[0] + TALK_WINDOW_MS;
  return { left, used: inWindow.length, nextAt };
}

export const formatCountdown = (ms) => {
  const m = Math.max(1, Math.ceil(ms / 60000));
  if (m < 60) return `${m}m`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
};
