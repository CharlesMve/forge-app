import { dateText } from './textFormat.js';
// ============================================================================
// TRASH TALK ENGINE
// Lines are written for what's actually happening in the squad this week:
// the duel score, who's showing up, days off, PRs, streaks, live sessions,
// stakes, time of day. Each template has [a|b|c] alternations and {slots}, a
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
  theirStakes: (c) => Boolean(c.duel.theirStakes),
  myStakes: (c) => Boolean(c.duel.myStakes),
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

// [id, situation(s) or '', text]. Situational lines get picked more often.
// Tone: dry, specific, a little dark. No slang that'll date by next year.
// prettier-ignore
const LINES = {
  flex: [
    ['f1', '', 'just finished a workout and honestly I\'d like to thank myself'],
    ['f2', '', 'my muscles have started asking for their own room'],
    ['f3', '', 'the gym mirror and I have reached an understanding'],
    ['f4', '', 'I don\'t want to brag, but I will, because that\'s the whole point of this message'],
    ['f5', '', 'lifted something so heavy today the floor filed a noise complaint'],
    ['f6', '', 'new rule: I only take compliments from people who trained this week. so [not you|sorry]'],
    ['f7', '', 'somebody check on the barbell. it\'s never been treated like that'],
    ['f8', '', 'I\'m in the best shape of my life and I\'ve told everyone, including strangers'],
    ['f9', '', 'they should put my last set in a museum. behind glass. with a little plaque'],
    ['f10', '', 'today\'s workout was so clean the cleaning staff thanked me'],
    ['f11', '', 'I\'ve reached the point where my warmup intimidates people'],
    ['f12', '', 'personally, I think I\'m doing amazing. the mirror agrees. you\'re outnumbered'],
    ['f13', '', 'if you need me I\'ll be busy being consistent'],
    ['f14', '', 'the protein shake has kicked in. I can hear colors'],
    ['f15', '', 'fun fact: I\'m better at this than you. [that\'s the fact|not that fun for you]'],
    ['f16', '', 'my rest timer has never been used. it\'s there for legal reasons'],
    ['f17', '', 'I\'d explain my program to you, {them}, but it requires showing up'],
    ['f18', '', 'I keep getting stronger and frankly it\'s becoming a problem for the furniture'],
    ['f19', '', 'the dumbbells have started calling me by my first name'],
    ['f20', '', 'every rep I did today was a personal message to you'],
    ['f21', '', 'my legs are sore in places I didn\'t know were legs'],
    ['f22', '', 'I\'d post a mirror pic but I don\'t want to start a war'],
    ['f23', '', 'lifted heavy, ate well, slept eight hours. I\'m basically a different species now'],
    ['f24', '', 'my body is a temple and today I added a second floor'],
    ['f25', '', 'I\'m not saying I\'m the strongest person you know. I\'m saying it loudly'],
    ['f26', '', 'my spotter just stood there the whole time. didn\'t touch the bar once. tragic for him really'],
    ['f27', '', 'they asked my secret. I said "showing up" and walked away [dramatically|slowly, for effect]'],
    ['f28', '', 'the barbell bent a little today. I\'m choosing to take that as a compliment'],
    ['f29', '', 'I\'d race you to the gym but I\'m already there'],
    ['f30', '', 'the squat rack has my fingerprints on file'],
    ['f31', '', '{them}, I don\'t want you to feel bad. I just want you to know'],
    ['f32', '', 'had a great workout. I\'m telling you so you can feel something'],
    ['goal1', 'goalHit', '{mw}/{mg} this week. the goal has been met, exceeded, and emotionally destroyed'],
    ['goal2', 'goalHit', 'weekly goal done on a {day}. everything else this week is a victory lap'],
    ['goal3', 'goalHit', '{mw} sessions already. the front desk has stopped asking for my card'],
    ['more1', 'moreThanThem', 'attendance so far: me {mw}, {them} {tw}. I\'ll let the numbers talk. they\'re very loud'],
    ['more2', 'moreThanThem', 'I\'ve been {mw} times this week. you\'ve been {tw}. I\'m not saying anything. the math is'],
    ['ahead1', 'ahead', 'up {d} in the duel and I haven\'t even tried yet. that\'s the scary part'],
    ['ahead2', 'ahead', 'duel: {ms} to {ts}. I\'d call it close but I respect you too much to lie'],
    ['ahead3', 'bigLead', '{ms} to {ts}. at this point it\'s less of a duel and more of a nature documentary'],
    ['pr1', 'myPR', 'new PR on {lift}: {wt}. the plates are scared of me now'],
    ['pr2', 'myPR', '{lift}, {wt}. the bar made a noise. I think it was respect'],
    ['pr3', 'myPR', 'put {wt} on {lift} today. not for the bragging rights. ok, entirely for the bragging rights'],
    ['streak1', 'myStreak', '{streak} sessions without missing one. at this point the streak has a streak'],
    ['streak2', 'myStreak', '{streak} in a row. the gym thinks I live there and I haven\'t corrected them'],
    ['today1', 'iTrained', 'already trained today. what did you do today, {them}? be honest'],
    ['today2', 'iTrained', 'post-workout glow so strong I\'ve been mistaken for a lamp'],
    ['today3', 'iTrained', 'today\'s workout: done. today\'s mood: unbearable'],
    ['zero1', 'meZero', '{mw} workouts this week and I\'m still more dangerous than you. imagine'],
    ['zero2', 'meZero', 'flexing my rest days this week. they\'ve been flawless'],
    ['live1', 'meLive', 'sending this between sets. that\'s how little effort this takes me'],
    ['mon1', 'monday', 'it\'s monday and I\'ve already trained. the week never stood a chance'],
    ['late1', 'late', 'trained tonight. the gym was quiet, the weights were heavy, and you were asleep. perfect'],
    ['morn1', 'morning', 'trained before you woke up. I\'ve lived a whole life since then'],
    ['less1', 'lessThanThem', 'you\'ve trained more than me this week, but I look better doing it. so it\'s a tie'],
    ['behind1', 'behind', 'down {d} in the duel, but my form is immaculate and that should count. it doesn\'t. but it should'],
    ['theylive1', 'theyLive', 'oh you\'re training right now? cute. I finished hours ago'],
  ],

  taunt: [
    ['t1', '', 'you\'re not my rival, {them}. you\'re my warmup'],
    ['t2', '', 'I\'ll be at the gym. you\'ll be on the couch, nodding thoughtfully at this message'],
    ['t3', '', 'the gym is open right now, {them}. it\'s been open all day. just saying'],
    ['t4', '', 'be honest, {them}: are you scared? your attendance says yes'],
    ['t5', '', 'hope you like the view from second place. bring snacks, you\'ll be there a while'],
    ['t6', '', 'your gains called. they\'re leaving you for me'],
    ['t7', '', 'I\'d challenge you to a lift-off but I don\'t do charity work'],
    ['t8', '', 'every rep I do is a strongly worded letter addressed to you'],
    ['t9', '', 'can\'t wait to beat you again this week. no hard feelings. lots of hard feelings, actually'],
    ['t10', '', '{them} is about to learn a valuable lesson, and the lesson is me'],
    ['t11', '', 'I\'m the reason {them} checks the duel score at 3am'],
    ['t12', '', 'real question, {them}: do you still go here?'],
    ['t13', '', 'send me your best excuse and I\'ll rate it out of 10'],
    ['t14', '', 'I think about beating you every day. it\'s very motivating. thank you for your service'],
    ['t15', '', 'pick a lift. any lift. I\'ll wait. I\'m good at waiting, you\'re good at not lifting'],
    ['t16', '', '{them}, I want you to know I\'m rooting for you. that was a lie. I\'m rooting for me'],
    ['t17', '', 'remember this moment, {them}. this is right before it gets worse'],
    ['t18', '', 'the duel isn\'t a competition. it\'s a tutorial and you\'re the one taking it'],
    ['t19', '', 'I\'d say good luck, but I\'d hate for you to think I meant it'],
    ['t20', '', 'my rest day had more output than your week'],
    ['t21', '', 'the squat rack asked who you were. I said a friend. it didn\'t believe me'],
    ['t22', '', '{them}, I\'m not competitive. I just happen to win a lot'],
    ['t23', '', 'stretch now. this week is going to be educational'],
    ['t24', '', 'I\'ll give you a head start. you\'ve had three weeks, what\'s one more'],
    ['t25', '', 'keep my name out of your mouth. actually no, keep it there. it\'s clearly motivating you'],
    ['t26', '', '{them}, I\'ll be honest with you: it\'s not looking great'],
    ['ahead1', 'ahead', '{ms} to {ts}. I\'d say it\'s close, but I don\'t lie to friends'],
    ['ahead2', 'ahead', 'I\'m up {d}. start drafting your concession speech. keep it short, like your workouts'],
    ['ahead3', ['ahead', 'endSoon'], '{hl} left and I\'m up {d}. you can still win. mathematically. barely. no'],
    ['ahead4', 'bigLead', 'up {d}. it stopped being a duel a while ago. now it\'s a crime scene'],
    ['behind1', 'behind', 'you\'re up {d}. enjoy it. I\'m just letting you feel something'],
    ['behind2', 'behind', 'your lead is a rental, {them}. it\'s due back sunday'],
    ['behind3', ['behind', 'endSoon'], '{hl} left and I\'m down {d}. this is the part of the movie where the music changes'],
    ['behind4', 'bigDeficit', 'down {d} and I\'m not even worried. that should worry you'],
    ['tied1', 'tied', 'dead even at {ms}. next workout decides everything. it\'ll be mine'],
    ['end1', 'endSoon', 'duel ends in {hl}. tick tock, {them}'],
    ['mon1', 'monday', 'new week, same result. let\'s get it over with'],
    ['lost1', 'lostLast', 'you got last week. enjoy the memory. it\'s all you\'re getting'],
    ['won1', 'wonLast', 'won last week, by the way. in case it slipped your mind. it didn\'t slip mine'],
    ['stakes1', 'theirStakes', 'you suggested "{stakes}" as the punishment. bold of you to pick your own'],
    ['stakes2', 'theirStakes', '"{stakes}." interesting choice. can\'t wait to watch you do it'],
    ['stakes3', 'myStakes', 'I\'ve written down the punishment. I\'m already picturing you doing it'],
    ['live1', 'theyLive', 'I can see you\'re training right now. lift faster. I\'m timing your rest'],
    ['live2', 'theyLive', 'you\'re at the gym? somebody get a photo. nobody will believe it'],
    ['zero1', 'theyZero', '{tw} sessions this week. I\'m not mad, just taking notes on what not to do'],
    ['off1', 'off2', '{off} days off. I\'m not saying I\'m winning by default, but the duel has gotten very quiet'],
    ['week1', 'lessThanThem', 'you\'ve trained more than me this week. cute. quality over quantity'],
    ['tt1', 'theyTrained', 'nice workout today. shame it won\'t be enough'],
    ['morn1', 'morning', 'good morning to everyone except whoever\'s in second place'],
    ['late1', 'late', 'it\'s late and I\'m still thinking about beating you. sleep well'],
    ['fri1', 'friday', 'it\'s friday. your excuses get the weekend off too'],
  ],

  mock: [
    ['m1', '', '{them}\'s last PR is in a museum now. there\'s a plaque and everything'],
    ['m2', '', '{them} trains like the barbell owes them money and they\'re too polite to ask'],
    ['m3', '', '{them}\'s cardio is walking to the fridge with intent'],
    ['m4', '', 'I\'ve seen more intensity from a phone on 1%'],
    ['m5', '', '{them} said they\'re bulking. that\'s just eating with a narrative'],
    ['m6', '', '{them}\'s form is so bad physical therapists use it as a warning'],
    ['m7', '', '{them} sets a rest timer and treats it as a suggestion'],
    ['m8', '', '{them} brings their phone to the gym like it\'s a spotter'],
    ['m9', '', 'if excuses were plates, {them} would be the strongest person alive'],
    ['m10', '', '{them} looked at a dumbbell and had to sit down for a while'],
    ['m11', '', '{them}\'s gains have been buffering since march'],
    ['m12', '', '{them} lifts with the energy of a group project due at midnight'],
    ['m13', '', 'breaking news: {them} spotted near a gym. witnesses say it was a mistake'],
    ['m14', '', '{them} has been "starting monday" for several consecutive mondays'],
    ['m15', '', '{them}\'s spotter has never broken a sweat. not once. not even a little'],
    ['m16', '', '{them} warms up for 40 minutes and works out for 12'],
    ['m17', '', '{them}\'s work ethic has the structural integrity of a paper straw'],
    ['m18', '', '{them} skipped leg day so many times their legs started a group chat without them'],
    ['m19', '', '{them}\'s max is my warmup. I say this with love. mostly'],
    ['m20', '', 'I\'d roast {them}\'s lifts but you can\'t roast what doesn\'t exist'],
    ['m21', '', '{them} isn\'t tired. {them} is retired'],
    ['m22', '', '{them}\'s gym bag has a better attendance record than {them}'],
    ['m23', '', '{them} grunts like a final boss and lifts like the tutorial'],
    ['m24', '', '{them} counts reps like 1, 2, skip a few, 10'],
    ['m25', '', '{them} has a six-day program and the attendance of a ghost'],
    ['m26', '', '{them} rests between sets like it\'s paid vacation'],
    ['m27', '', '{them}\'s hype playlist is just rain sounds'],
    ['m28', '', 'the only thing {them} has been lifting lately is their phone'],
    ['m29', '', '{them} takes a mirror selfie instead of a warmup set'],
    ['m30', '', '{them}\'s pump has been missing so long it\'s on a milk carton'],
    ['off1', 'off2', '{off} days since {them} lifted. time of death: {offWord} ago 🪦'],
    ['off2', 'off2', 'day {off} of {them} treating the gym like a rumor'],
    ['off3', 'off2', 'lit a candle for {them}\'s gains. it\'s been {offWord}. the candle has done more reps'],
    ['off4', 'off2', 'local {them} last seen near a squat rack {offWord} ago. police have no leads'],
    ['off5', 'off4', '{them}\'s muscles have filed for separation. they\'re keeping the protein'],
    ['off6', 'off4', 'it\'s been {offWord}. I\'m planning the funeral for your gains. it\'ll be small. so were they'],
    ['off7', 'off4', '{them}\'s gym membership is legally a donation at this point'],
    ['off8', 'off4', '{offWord} off. your gains are in hospice. visiting hours are whenever you get off the couch'],
    ['off9', 'off4', '{them}\'s last workout was so long ago it needs carbon dating'],
    ['zero1', 'theyZero', '{tw} workouts this week. my houseplant has better numbers'],
    ['zero2', 'theyZero', '{them} has been to the gym zero times this week. I checked. twice'],
    ['goal1', 'theyBehindGoal', '{tw}/{tg} and it\'s {day}. I\'ve seen better odds on a lottery ticket'],
    ['duel1', 'ahead', '{them} is down {d}. at this point it\'s a mercy rule situation'],
    ['duel2', 'bigLead', '{them} is down {d}. someone should call it before it gets worse'],
    ['duel3', 'behind', '{them} is up {d} and acting like they invented lifting'],
    ['tt1', 'theyTrained', '{them} trained today and is going to bring it up at least four times'],
    ['live1', 'theyLive', '{them} is training right now. by which I mean on their phone, near weights'],
    ['streak1', 'theirStreak0', '{them}\'s streak is at zero. that\'s not a streak, that\'s a crime scene'],
    ['lost1', 'lostLast', '{them} won one week and now introduces themselves as coach'],
    ['won1', 'wonLast', '{them} still hasn\'t recovered from last week. emotionally or physically'],
    ['late1', 'late', 'it\'s late and {them} is definitely in bed planning tomorrow\'s excuse'],
    ['mon1', 'monday', '{them}\'s "I\'ll start monday" era begins again today. see you next monday'],
    ['wknd1', 'weekend', 'weekend {them} is a different person. a horizontal one'],
    ['stakes1', 'theirStakes', '{them} suggested "{stakes}" as the punishment, which is brave for someone about to do it'],
  ],

  glaze: [
    ['g1', '', '{them} is genuinely the most impressive person I know. don\'t tell anyone. I\'ll deny it'],
    ['g2', '', '{them} walked into the gym and the music got noticeably better'],
    ['g3', '', '{them}\'s work ethic should be studied by scientists'],
    ['g4', '', 'if {them} trains one more time this week, the gym owes them equity'],
    ['g5', '', '{them} could carry the entire squad. on one arm. while texting'],
    ['g6', '', '{them} doesn\'t lift weights. weights get lifted by {them} and feel honored'],
    ['g7', '', '{them} is the reason I go to the gym. mostly out of spite, but still'],
    ['g8', '', '{them} is so consistent that clocks set themselves by them'],
    ['g9', '', '{them}, if you\'re reading this, you\'re doing amazing. please don\'t make it weird'],
    ['g10', '', 'complimenting {them} today because someone has to and it might as well be me'],
    ['g11', '', '{them}\'s consistency is a threat to my mental health and I respect it'],
    ['g12', '', 'someone should frame {them}\'s last workout and hang it somewhere nice'],
    ['g13', '', '{them}\'s spotter is the luckiest person in the building'],
    ['g14', '', 'if {them} were a supplement, they\'d be banned for being too effective'],
    ['g15', '', '{them}\'s rest day is more productive than most people\'s entire week'],
    ['g16', '', '{them} lifts like there\'s a camera crew following them'],
    ['g17', '', '{them}\'s warmup is a work of art'],
    ['g18', '', 'the squat rack has a framed photo of {them}. I\'ve seen it'],
    ['g19', '', '{them}\'s discipline is honestly a little terrifying'],
    ['g20', '', '{them} is living proof that consistency works. annoying proof, but proof'],
    ['g21', '', '{them}\'s muscles have a fan club and I\'m the president'],
    ['g22', '', '{them}\'s form is so clean it could pass a background check'],
    ['g23', '', '{them}\'s attendance makes the sun look lazy'],
    ['g24', '', 'every gym in town wishes they had {them}. we\'re lucky'],
    ['tt1', 'theyTrained', '{them} trained today and honestly it moved me'],
    ['wk1', 'theyGoalHit', '{tw} sessions this week?? {them} is either a machine or has a clone'],
    ['live1', 'theyLive', '{them} is training right now and the gym has never been more blessed'],
    ['pr1', 'theirPR', '{them} hit {tlift} {twt}. frame it. put it in the louvre'],
    ['streak1', 'theirStreak', '{tstreak}-day streak. {them} hasn\'t heard of rest days and frankly neither should anyone'],
    ['duel1', 'behind', '{them} is up {d} and earned every point. I hate it here'],
    ['less1', 'lessThanThem', '{them} is out-training me {tw} to {mw} and I\'m not even mad. I\'m a little mad'],
    ['off1', 'off2', '{them} hasn\'t trained in {offWord} and is still the most dangerous person in this squad. the comeback will be historic'],
    ['zero1', 'theyZero', '{them} hasn\'t trained this week, but potential this strong doesn\'t need to'],
    ['late1', ['theyTrained', 'late'], '{them} trained this late. that kind of dedication should be illegal'],
  ],

  nudge: [
    ['n1', '', '📍 gym. now. this is not a drill. it\'s a barbell'],
    ['n2', '', 'the bench is warm and nobody\'s on it. this is your moment'],
    ['n3', '', 'consider this a wellness check on your gains'],
    ['n4', '', 'two options: go to the gym, or explain to me why not. the gym is faster'],
    ['n5', '', 'your couch has started taking your shape. go before it\'s permanent'],
    ['n6', '', 'no thoughts. just squats. go'],
    ['n7', '', 'the barbell keeps looking at the door. it\'s waiting for you'],
    ['n8', '', '{them}, your future self is watching. they look disappointed'],
    ['n9', '', 'get up. drink water. lift something. in that order'],
    ['n10', '', 'this nudge expires in however long it takes you to put on shoes'],
    ['n11', '', 'your muscles left me a voicemail. it was just the word "help"'],
    ['n12', '', 'I\'m asking nicely. the next one will be less nice'],
    ['n13', '', 'go now and you\'ll feel great later. stay and you\'ll be reading this again'],
    ['n14', '', '{them}, stand up. this is an intervention'],
    ['n15', '', 'please go to the gym. I\'m tired of winning alone'],
    ['n16', '', 'think about the post-workout shower. now go earn it'],
    ['n17', '', 'the gym is open. your excuses are closed'],
    ['n18', '', 'five more minutes of scrolling won\'t fix anything. one set might'],
    ['n19', '', 'this is your sign. literally. it\'s a notification'],
    ['n20', '', 'the plates aren\'t going to lift themselves. I checked'],
    ['n21', '', 'your gym bag is judging you from the corner'],
    ['n22', '', 'the squat rack asked if you\'re coming today. don\'t make me lie to it'],
    ['n23', '', 'nobody is coming to lift for you. believe me, I\'ve asked'],
    ['n24', '', 'go to the gym or I\'m sending another one of these. I will'],
    ['n25', '', 'today\'s plan: 1. gym 2. food 3. tell me about it. you\'re on step 1'],
    ['n26', '', 'your protein powder is expiring out of spite'],
    ['n27', '', 'do it for the mirror selfie'],
    ['n28', '', 'rest days are earned. you have not earned this one'],
    ['n29', '', 'the gym called. it said "who?"'],
    ['n30', '', 'you could be getting stronger right now instead of reading this'],
    ['n31', '', 'one workout. that\'s all I\'m asking. today. I\'ll ask again tomorrow'],
    ['n32', '', '{them}, you\'re one workout away from a better mood'],
    ['n33', '', 'the dumbbells have formed a search party'],
    ['n34', '', 'quick poll: should {them} go to the gym? results are in. it\'s unanimous'],
    ['n35', '', 'the barbell believes in you. the couch does not'],
    ['n36', '', '{them}, there\'s a free spot on the rack with your name on it'],
    ['n37', '', 'nobody has ever said "I regret that workout." go'],
    ['n38', '', 'I\'m not your mom, but she\'d want you to go'],
    ['n39', '', 'your hamstrings have an appointment at the gym. don\'t stand them up'],
    ['n40', '', 'pretend the gym has free food. now go'],
    ['n41', '', '{them}, the gym is ten minutes away and your excuses are instant'],
    ['n42', '', 'you know what\'s crazy? nothing is stopping you right now'],
    ['n43', '', 'if you go today I\'ll stop sending these. (I won\'t)'],
    ['n44', '', 'this is a friendly nudge. the next one is a shove'],
    ['n45', '', 'every hour you don\'t go, a dumbbell loses hope'],
    ['n46', '', '{them}, find your headphones. we\'re doing this'],
    ['n47', '', 'the gym doesn\'t care what kind of day you had. that\'s the beauty of it'],
    ['n48', '', 'you\'re not tired. you\'re one set away from being awake'],
    ['n49', '', 'remember why you started. it was to beat me. how\'s that going'],
    ['n50', '', 'the couch will still be there when you get back. it\'s very loyal'],
    ['n51', '', 'your playlist is ready. you\'re the only thing missing'],
    ['n52', '', 'go be unbearable at the gym for an hour'],
    ['n53', '', 'your body says "let\'s go." your brain says "tomorrow." listen to your body'],
    ['n54', '', '{them}, this message was sent with love and mild concern'],
    ['n55', '', 'is the gym closed? no. are you injured? no. ok then'],
    ['n56', '', 'imagine telling future you that you skipped to watch one more video'],
    ['n57', '', 'the hardest part is getting there. the rest is just lifting'],
    ['n58', '', 'one workout is infinitely more than zero workouts. that\'s just math'],
    ['n59', '', 'sending you a spotter in spirit. now go use them'],
    ['n60', '', '{them}, the duel scoreboard refreshes every minute. it\'s hungry'],
    ['n61', '', 'what if you just went? crazy idea. hear me out'],
    ['n62', '', 'the weights don\'t care about your mood. that\'s what makes them great company'],
    ['morn1', 'morning', 'morning, {them}. the gym is empty and all yours'],
    ['morn2', 'morning', 'good morning. coffee, then squats. that\'s the whole plan'],
    ['morn3', 'morning', 'the early bird gets the squat rack'],
    ['aft1', 'afternoon', 'afternoon slump? the gym fixes that'],
    ['eve1', 'evening', 'evening check-in: haven\'t seen you lift today. there\'s still time'],
    ['eve2', 'evening', 'it\'s {time}. prime gym hours. go'],
    ['eve3', 'evening', 'dinner tastes better after a workout. that\'s science (probably)'],
    ['late1', 'late', 'it\'s late. go to sleep, then go to the gym. in that order'],
    ['mon1', 'monday', 'it\'s monday. set the tone for the week'],
    ['fri1', 'friday', 'it\'s friday. squeeze one in before the weekend'],
    ['fri2', 'friday', 'friday gym beats friday couch. ask anyone'],
    ['wknd1', 'weekend', 'weekend workouts count double. they don\'t, but go anyway'],
    ['sun1', 'sunday', 'last day of the duel week. finish strong'],
    ['off1', 'off2', 'it\'s been {offWord} since your last workout. the gym is starting to worry'],
    ['off2', 'off4', '{offWord}, {them}. {offWord}. send proof of life'],
    ['off3', 'off2', '{offWord} off is a vacation. the vacation is over'],
    ['zero1', 'theyZero', 'zero workouts so far this week. today\'s a great day to change that'],
    ['zero2', ['theyZero', 'weekend'], 'it\'s the weekend and still zero this week. one session saves the stats'],
    ['goal1', 'theyBehindGoal', '{tw}/{tg} this week. {tleft} more to go. it\'s doable. go'],
    ['goal2', 'theyBehindGoal', '{tleft} more to hit your goal. {day} is a great day to start'],
    ['duel1', 'ahead', 'you\'re down {d} in the duel. one workout is worth about {ppw}. just saying'],
    ['duel2', 'behind', 'you\'re up {d}. don\'t get comfortable. go protect it'],
    ['duel3', 'endSoon', 'the duel ends in {hl}. every session counts now'],
    ['duel4', 'ahead', 'one session and you\'re back in this. right now you\'re a spectator'],
    ['me1', 'iTrained', 'I already trained today. your turn'],
    ['me2', 'meLive', 'I\'m at the gym right now. where are you'],
    ['streak1', 'streakRisk', 'your {tstreak}-day streak is on the line. don\'t let it die like this'],
    ['tt1', 'theyTrained', 'already trained today? respect. go again'],
  ],
};

// Little extras that change how a line reads
const OPENERS = ['respectfully,', 'not to be dramatic, but', 'psa:', 'update:', 'okay listen.', 'genuinely,', 'quick reminder:', 'no offense, but', 'for the record,'];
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
        case 'stakes': return c.duel.theirStakes || 'pay up';
        default: return '';
      }
    })
    .replace(/\s+/g, ' ')
    .trim();

const endsWithEmoji = (s) => /\p{Extended_Pictographic}️?$/u.test(s) || /[‍]/.test(s.slice(-3));

// Every template, keyed "mode:id", e.g. for counting what the pool can produce
export const templateCount = (mode) => (LINES[mode] || []).length;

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
  const [id, when, raw] = pick(weighted, rnd);
  let text = fill(raw, ctx, rnd);

  // Garnish: an opener now and then, an emoji closer now and then
  if (rnd() < 0.15 && /^[a-z]/.test(text) && !text.startsWith(ctx.them.first.toLowerCase())) {
    text = `${pick(OPENERS, rnd)} ${text}`;
  }
  if (rnd() < 0.22 && !endsWithEmoji(text)) text = `${text} ${pick(CLOSERS[mode] || CLOSERS.flex, rnd)}`;

  const situations = when ? (Array.isArray(when) ? when : [when]) : [];
  return { tid: `${mode}:${id}`, text, situations };
}

// ----------------------------------------------------------------------------
// What a line was based on, shown as little chips under the preview
// ----------------------------------------------------------------------------
export function contextChips(ctx) {
  const chips = [];
  if (ctx.duel.has) {
    const d = ctx.duel.diff;
    chips.push(d > 0 ? `⚔️ You're up ${d}` : d < 0 ? `⚔️ Down ${-d}` : '⚔️ Dead even');
  }
  chips.push(`📅 You ${ctx.me.week}/${ctx.me.goal} · ${ctx.them.first} ${ctx.them.week}/${ctx.them.goal}`);
  if (ctx.them.live) chips.push(`🟢 ${ctx.them.first} is training`);
  else if (ctx.them.off !== null && ctx.them.off >= 2) chips.push(`🛌 ${ctx.them.first}: ${days(ctx.them.off)} off`);
  else if (ctx.them.trainedToday) chips.push(`✅ ${ctx.them.first} trained today`);
  if (ctx.me.pr) chips.push(`🏆 Your ${ctx.me.pr.name} PR`);
  if (ctx.duel.hoursLeft <= 30) chips.push(`⏳ ${hoursText(ctx.duel.hoursLeft)} left`);
  return chips.slice(0, 4);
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
      myStakes: duel.myStakes || '',
      theirStakes: duel.theirStakes || '',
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

// Swap sides: what the other person would say to you (used to preview a reply)
export const flipContext = (c) => ({
  ...c,
  me: { ...c.them, first: c.them.first, trainedToday: c.them.trainedToday },
  them: { ...c.me, off: c.me.trainedToday ? 0 : 1 },
  duel: {
    ...c.duel,
    diff: -c.duel.diff,
    lastWeek: c.duel.lastWeek === 'won' ? 'lost' : c.duel.lastWeek === 'lost' ? 'won' : c.duel.lastWeek,
    myStakes: c.duel.theirStakes,
    theirStakes: c.duel.myStakes,
  },
});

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
