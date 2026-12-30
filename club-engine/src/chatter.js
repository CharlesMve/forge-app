/* What people in the clubhouse say to each other. Every conversation here is written as one: the answers belong to the
   questions. A line is "who|face: words" (a and b are the two talking, c is somebody else nearby who can't help
   joining in, "b|shock>laugh" also gives the listener a face). `when` says when it makes sense: who trained what, a PR,
   the time, the day, the cat. {slots} are filled in from the same facts, and a conversation that needs a fact nobody
   has is never picked. Marcus has his own (he's the coach: people ask him things, and what he answers is true). */
const CHATTER = (() => {
  const H = 3600;
  const PACKS = [];
  const pack = (kind, w, list) => list.forEach((q, i) => PACKS.push({ id: `${kind}${i}`, kind, w: q.w || w, when: q.when || null, lines: Array.isArray(q) ? q : q.l }));
  const on = (when, l, w) => ({ when, l, w });

  // ---------------------------------------------------------------- two friends, about nothing
  pack('f', 1, [
    ["a: I had ice cream for breakfast.", "b: How much?", "a|smug: The protein one. So, health.", "b: That's not how that works.", "a|smug>laugh: Two bowls. Double health."],
    ["a: Do you ever forget how to walk when someone's watching?", "b: Every time I leave the squat rack.", "a|laugh: My arms just stop having a plan."],
    ["a: I named my dumbbells.", "b: Please don't.", "a: The left one's Kevin. The right one's also Kevin.", "b|shock: ...why?", "a: I can't tell them apart."],
    ["a: How long do you rest between sets?", "b: One song.", "a: What if it's a podcast?", "b|laugh: Then I'm done for the day."],
    ["a: Somebody used my towel.", "b: What'd it look like?", "a: Grey. Slightly damp.", "b|sad: ...I'll buy you a new towel."],
    ["a: If we were a heist crew, who would I be?", "b: The one who needs a snack in the vault.", "a: Fair. Who are you?", "b|smug>laugh: The one who brought the snacks."],
    ["a: Would you fight one horse-sized duck?", "b: What's its deadlift?", "a: I... don't know.", "b: Then I'm not going in there blind."],
    ["a: I dreamed I skipped leg day and my legs left.", "b: Where'd they go?", "a|sad>laugh: Out for a run. Without me."],
    ["a|happy: Personal best today.", "b: Which lift?", "a|smug: Groceries. Every bag, one trip.", "b: ...respect, actually."],
    ["a: I'm thinking of getting into running.", "b: Running from what?", "a: From nothing. For fun.", "b|shock: Blink twice if you need help."],
    ["a: How long can laundry stay in the washer?", "b: An hour?", "a: What about since Sunday?", "b|laugh: That's not laundry anymore. That's soup."],
    ["a: Who keeps setting the heat to 60?", "b: It builds character.", "a|angry: I can see my breath in the kitchen.", "b|smug: That's weakness leaving the kitchen."],
    ["a: I bought the jumbo tub of protein.", "b: How big is jumbo?", "a: I had to put its seatbelt on.", "b|laugh: Have you named it?", "a: We're taking it slow."],
    ["a: What's your karaoke song?", "b: I don't sing. I stand near singing.", "a|sad: That's the saddest thing you've ever said."],
    ["a: My watch told me to breathe.", "b: Were you not?", "a: Apparently not well enough."],
    ["a: Are we out of eggs again?", "b: There were thirty yesterday.", "a: So, yes.", "b|shock: Who eats thirty eggs?", "a|smug: Let's not make this about people."],
    ["a: I can't open this jar.", "b: You deadlift more than I do.", "a|angry>laugh: The jar doesn't have a bar on it."],
    ["a: Settle something. Is a hot dog a sandwich?", "b: A hot dog is a taco.", "a|shock: ...I need to sit down."],
    ["a: I've been practicing my PR face.", "b: Show me.", "a|strain: ...", "b|laugh: That's your doing-taxes face."],
    ["a: I tried meditating this morning.", "b: How was it?", "a: I thought about burritos for ten minutes.", "b: So it worked."],
    ["a: One lift for the rest of your life. Go.", "b: Getting off the couch.", "a|laugh: Only if you pause at the bottom."],
    ["a|happy: I meal prepped for the whole week.", "b: Nice!", "a|sad>laugh: Then I ate it. Sunday night."],
    ["a: Your playlist went from metal to a love song.", "b|smug: I'm a complicated person.", "a: I was mid-squat!", "b: Did you get it?", "a|sad: I cried, and I got it."],
    ["a: The barista called me champ today.", "b: And?", "a|smug: I added five pounds to everything."],
    ["a: Did you know an octopus has three hearts?", "b: Imagine its cardio.", "a: Imagine eight arms on curl day.", "b|shock: ...I need a minute."],
    ["a: I told my mom I hit a PR.", "b: What'd she say?", "a: 'Is that the one with the chair?'", "b|laugh: Close enough."],
    ["a|angry: Somebody ate my leftovers.", "b: What was it?", "a: Chicken and rice.", "b: That could be anyone's. That's everyone's."],
    ["a: What's your walk-out song?", "b: The microwave beeping.", "a|shock: Honestly? Chilling."],
    ["a: I'm getting a tattoo of my best lift.", "b: What happens when it goes up?", "a|smug: Then I'll need bigger arms."],
    ["a: Do you ever talk to the bar?", "b: What do you say to it?", "a: Mostly 'please.'"],
    ["a: How many pillows is too many?", "b: How many have you got?", "a: Nine.", "b|laugh: That's not a bed. That's a nest."],
    ["a: My alarm's been going off since six.", "b|angry: I know. We ALL know.", "a: I like to ease into it.", "b: It's a foghorn."],
    ["a|smug: I invented a sandwich.", "b: What's in it?", "a: Another sandwich.", "b|shock: ...go on."],
    ["a: Is it weird to wave at a stranger's dog?", "b: Only if you ignore the person.", "a|shock: There was a person?"],
    ["a: I think the fridge hates me.", "b: You open it every ten minutes.", "a: I'm checking on it."],
    ["a|sad: Say something nice, I'm having a day.", "b: Your calves look like they pay rent.", "a|happy: ...that really helped."],
    ["a: Truth or dare.", "b: Truth.", "a: Who left one sip in the milk?", "b|shock: Dare."],
    ["a: Best gym invention ever?", "b: The water fountain.", "a: Over the barbell?", "b|smug: You can't drink a barbell."],
    ["a: Guess how many steps I did today.", "b: Ten thousand?", "a: Four hundred.", "b|angry>laugh: Why would you make me guess that?"],
    ["a|happy: I think I'm getting abs.", "b: Where?", "a: In spirit."],
    ["a: Do you believe in ghosts?", "b: Something keeps taking my charger.", "a: That's me.", "b: Then no."],
    ["a: I tried your pre-workout.", "b: How much of it?", "a|shock: I cleaned the entire bathroom.", "b: ...oh no.", "a|shock>laugh: I can hear the fridge thinking."],
    ["a: Teach me a handshake.", "b: Okay. Up, down, snap, explode.", "a|sad: I exploded too early.", "b|laugh: Everyone does."],
    ["a: I haven't looked at my phone all day.", "b: Good for you. Since when?", "a|laugh: Since it died."],
    ["a: What are you doing for dinner?", "b: Something with protein.", "a: That's not a food.", "b: It's a personality."],
    ["a: Scale of one to ten, how loud do I breathe?", "b: On cardio?", "a: No, right now.", "b|smug: ...seven."],
    ["a: I'm on a no-sugar week.", "b: What day is it?", "a: Day one.", "b: What's in your pocket?", "a|shock: Day zero."],
    ["a: Why is there a kettlebell in the hallway?", "b: Doorstop.", "a: It's fifty pounds.", "b|smug: Secure doorstop."],
    ["a: Do these shorts make me look fast?", "b: They make you look late.", "a|laugh: I'll take it."],
    ["a: I can touch my toes now!", "b|happy: Show me.", "a: Not in front of people.", "b|laugh: So no."],
    ["a: What's the longest you've held a plank?", "b: Until I started negotiating with it."],
    ["a: I read you burn calories thinking.", "b: Explains why you're so rested.", "a|shock>laugh: WOW."],
    ["a: If I vanish, check the snack drawer.", "b: You'd be hiding in there?", "a: No. That's what I'd want at the funeral."],
    ["a: We should get a bigger table.", "b: We should get plates that match.", "a: Dinner plates or...", "b|laugh: Listen to what this house did to you."],
    ["a: Somebody left the seat all the way up on the bike.", "b: Tall people have rights.", "a: I got on it like a horse."],
    ["a: My shaker's been in my bag since Tuesday.", "b|shock: Don't open it.", "a: It's hissing.", "b: Then it's alive. Let it go."],
  ]);

  // ---------------------------------------------------------------- with somebody butting in
  pack('g', 1.5, [
    ["a: Be honest. Do I snore?", "b: No.", "c|smug: Yes.", "a|sad>laugh: ...thank you, {c}."],
    ["a: Who wants pizza?", "b: I'm eating clean.", "c|happy: I HEARD PIZZA.", "a|laugh: One clean, one very loud."],
    ["a: Rate my outfit.", "b: Seven.", "c: Six and a half.", "a|angry: I didn't ask the whole house."],
    ["a: Movie tonight?", "b: Nothing sad.", "c: Nothing over two hours.", "a|laugh: So, a trailer."],
    ["a: I bet I can fit this whole banana in my mouth.", "b: Nobody asked.", "c|happy: I'm asking."],
    ["a: Whose turn is it to vacuum?", "b: Not mine.", "c: Not mine.", "a|laugh: Great. The dirt wins."],
    ["a: Quick, what's seven times eight?", "b: Fifty... four?", "c: Fifty-six.", "a: And two plates a side?", "b|smug: 225.", "a|laugh: There it is."],
  ]);

  // ---------------------------------------------------------------- on the couch
  pack('s', 1, [
    ["a: What are we watching?", "b: A man restoring a rusty pan.", "a: ...did it work?", "b: Shh."],
    ["a: Is this a rerun?", "b: It's the weather.", "a|laugh: Huh. Rain again."],
    ["a: Five more minutes and I'll stretch.", "b: You said that an hour ago.", "a: And I stand by it."],
    ["a: That team is down by twenty.", "b: They need a rest day."],
    ["a: Who's the bad guy?", "b: The one who doesn't re-rack.", "a|shock: ...it's a cooking show.", "b: I said what I said."],
    ["a: Can you reach the remote?", "b: No. Can you?", "a: No.", "b|laugh: Guess this is our show now."],
    ["a: If I fall asleep, wake me up.", "b: When?", "a: When I'm rested."],
  ]);

  // ---------------------------------------------------------------- round the campfire
  pack('c', 1, [
    ["a: Tell a scary story.", "b: Once, somebody trained legs twice in one day.", "a|shock: Stop. I have to sleep out here."],
    ["a: How do you like your marshmallow?", "b: Golden.", "a: Yours is on fire.", "b|smug: Golden with ambition."],
    ["a: Did you hear that?", "b: That's an owl.", "a: What does it want?", "b|laugh: Mostly mice. You're fine."],
    ["a: How many marshmallows is a serving?", "b: Who's asking?", "a: My coach.", "b|smug: Then two."],
    ["a: We should sit out here more.", "b|happy: Yeah.", "a: No phones or anything.", "b: You're holding your phone.", "a|laugh: For the light."],
    ["a: Which one's the Big Dipper?", "b: That one.", "a: That's a plane.", "b|laugh: Then it's leaving."],
    ["a: Why does the smoke always follow me?", "b: It can tell you skipped your stretching."],
    ["a: Who chopped all this wood?", "b: Me.", "a: Really?", "b|smug: Four sets of twelve."],
    ["a: I could live out here.", "b: You'd miss the fridge.", "a|sad: I already miss the fridge."],
    ["a: Who's in charge of the fire?", "b: I thought you were.", "a|shock: I've never been in charge of anything.", "b|laugh: It's going great."],
    ["a: Is it too late for one more?", "b: You've had six.", "a: That wasn't my question."],
    ["a: Do you know any campfire songs?", "b: I know half of one.", "a|happy: Which half?", "b|laugh: The humming."],
  ]);

  // ---------------------------------------------------------------- about what somebody just trained (a did it)
  const did = (type) => (c) => c.A.type === type && c.A.ago < 30 * H;
  pack('w', 5, [
    on(did('legs'), ["b: Why are you walking like that?", "a: Leg day.", "b|laugh: You look like a baby deer.", "a|smug: The deer hit every set."]),
    on(did('legs'), ["b: Race you up the stairs?", "a|shock: Don't say that word to me.", "b|laugh: So legs went well.", "a|sad: Too well."]),
    on(did('legs'), ["a: I sat down an hour ago.", "b: And?", "a|laugh: That's it. I live here now. Legs."]),
    on(did('push'), ["b|happy: High five!", "a|strain: I can't lift my arms.", "b: Push day?", "a|sad: You knew that."]),
    on(did('push'), ["b: How was {aw}?", "a: Good. I can't reach my own face.", "b: Need your nose scratched?", "a: ...left side."]),
    on(did('pull'), ["a: Pull day got me. I can't hold a fork.", "b: Soup?", "a|sad>laugh: I can't hold soup either."]),
    on(did('pull'), ["b: Your shirt looks scared.", "a|smug: It was pull day.", "b: Tell your back to relax.", "a: It won't listen. It's huge."]),
    on(did('upper'), ["b: How was {aw}?", "a: I tried to wash my hair after.", "b: And?", "a|laugh: My hair won."]),
    on(did('full'), ["a: Did full body today.", "b: Which part hurts?", "a|strain: It's in the name."]),
    on(did('cardio'), ["a: I did cardio today.", "b|shock: On purpose?", "a|smug: Nobody was even chasing me."]),
    on((c) => c.A.ago < 14 * H, ["b: How was {aw}?", "a|happy: Great. I left everything in there.", "b: You left your towel, too."], 3),
    on((c) => c.A.ago < 14 * H, ["b: You trained already?", "a|smug: {Aw}. Done.", "b: You've brought it up four times.", "a: Five, now."], 3),
    on((c) => c.A.ago < 14 * H, ["a: Ask me how {aw} went.", "b: How'd it go?", "a|smug: I don't like to talk about it.", "b|laugh: You literally just..."], 3),
    on((c) => c.A.ago < 14 * H && c.B.ago < 14 * H, ["a: We both trained today.", "b: Look at us.", "a: Role models.", "b|laugh: Who are still in yesterday's socks."], 4),
    on((c) => c.A.pr && c.A.prAgo < 72 * H, ["b|happy: {apr} on {al}?!", "a: You saw that?", "b|laugh: I HEARD it. The windows moved."], 7),
    on((c) => c.A.pr && c.A.prAgo < 72 * H, ["a: So. {apr} on {al}.", "b: You told me.", "a: I told everyone.", "b: You told the plant.", "a|smug: The plant was impressed."], 7),
    on((c) => c.A.pr && c.A.prAgo < 72 * H, ["b: Heard you moved {apr} on {al}.", "a: It moved me first.", "b: And then?", "a|smug: Then we talked."], 6),
    on((c) => c.A.idle > 4 && c.A.idle < 30, ["b: Haven't seen you in the gym lately.", "a: I'm building mystery.", "b|laugh: Build a squat."], 3),
    on((c) => c.A.idle > 3 && c.A.idle < 30, ["a: I'm training tomorrow.", "b: You said that yesterday.", "a|smug: And I'll say it tomorrow."], 3),
    on((c) => c.A.week > c.B.week && c.A.week > 1, ["b: You're ahead this week.", "a: Am I? I hadn't noticed.", "b|laugh: It's your wallpaper."], 3),
    on((c) => c.A.week === c.B.week && c.A.week > 1, ["a: We're tied this week.", "b: {an} each. So what now?", "a|smug: Now nobody sleeps."], 4),
    on((c) => c.A.goal && c.A.week >= c.A.goal, ["b: You hit your goal already?", "a|smug: {an} out of {ag}.", "b: So what do you do now?", "a|laugh: Walk around slowly so people ask."], 4),
    on((c) => c.A.goal && c.A.week === c.A.goal - 1 && c.A.goal > 1, ["b: One more and your week's done.", "a|shock: Don't say it out loud.", "b: Why not?", "a: My legs can hear you."], 4),
    on((c) => c.A.streak > 6, ["b: {as} days in a row. How?", "a: I'm scared of the number zero.", "b: ...yeah. Same, honestly."], 4),
    on((c) => c.live, ["a: Is {live} still in there?", "b: Yep.", "a: Should we bring water?", "b|laugh: Should we bring a chair?"], 6),
    on((c) => c.live, ["a: {live}'s training.", "b: I can hear the plates.", "a: Should we clap?", "b: Not mid-rep. That's how people get hurt."], 5),
  ]);

  // ---------------------------------------------------------------- the time, the day, the season
  pack('t', 3, [
    on((c) => c.hour >= 6 && c.hour < 10, ["a|happy: Morning.", "b: Don't.", "a: Coffee?", "b|happy: ...morning."]),
    on((c) => c.hour >= 6 && c.hour < 11, ["a: How'd you sleep?", "b: Like a baby.", "a: Aw.", "b|sad>laugh: Up every two hours, crying."]),
    on((c) => c.hour >= 20 && c.hour < 23, ["a: Is it too late for coffee?", "b: It's almost bedtime.", "a: So that's a no from you."]),
    on((c) => c.hour >= 20 && c.hour < 23, ["a: We should go to bed.", "b: After this.", "a: After what? You're just standing there.", "b|laugh: I'm winding down."]),
    on((c) => c.hour >= 12 && c.hour < 15, ["a: What time is lunch?", "b: You ate lunch.", "a: What time is the other lunch?"]),
    on((c) => c.dow === 1, ["a: Monday. International bench day.", "b: There's a line.", "a|shock: We LIVE here.", "b: And there's still a line."]),
    on((c) => c.dow === 5, ["a|happy: It's Friday.", "b: Chest and arms?", "a|laugh: Chest, arms, and no regrets."]),
    on((c) => c.dow === 0, ["a: Sunday's for resting.", "b: And meal prep.", "a: And resting from meal prep."]),
    on((c) => c.dow === 6, ["a: Any plans today?", "b: Lift. Eat. Lie down dramatically.", "a|happy: Busy day."]),
    on((c) => c.month === 11, ["a: Are we doing a tree this year?", "b: Kitkat would be in it by noon.", "a|laugh: Kitkat would BE it."]),
    on((c) => c.month === 11, ["a: What do you want for the holidays?", "b: Eight hours.", "a: Of what?", "b|sad: Sleep."]),
    on((c) => c.month === 11 && c.day > 18, ["a: I'm bulking for the holidays.", "b: On purpose?", "a|smug: It's got a name now. So, yes."]),
    on((c) => c.month === 0 && c.day < 20, ["a|happy: New year, new me.", "b: You're holding a cookie.", "a|smug: New me eats them on purpose."]),
    on((c) => c.month === 0 && c.day < 25, ["a: The gym's going to be packed this month.", "b: Good. More people to spot.", "a: That's the nicest way to say it."]),
    on((c) => c.month >= 5 && c.month <= 7, ["a: It's too hot to train.", "b: It's too hot to do anything.", "a: So we train?", "b|sad: So we train."]),
    on((c) => c.month === 9, ["a: What are you being for Halloween?", "b: A rest day.", "a: How?", "b|smug: You won't see me."]),
  ]);

  // ---------------------------------------------------------------- the cat
  pack('k', 1.4, [
    ["a: Did you feed Kitkat?", "b: Yeah.", "a|shock: I fed him too.", "b: He told me he was starving.", "a: He told ME he was starving."],
    ["a: Kitkat sleeps sixteen hours a day.", "b: Recovery's where the gains are.", "a: He's never trained once.", "b|shock: Imagine if he did."],
    ["a: I think Kitkat judges my squats.", "b: Why?", "a: He watched one and blinked.", "b|laugh: Too high, then."],
    ["a|happy: Kitkat sat on my lap for an hour.", "b: Weren't you supposed to train?", "a: Medically, I couldn't move."],
    ["a: Why's he called Kitkat, anyway?", "b: He only came over when you opened one.", "a: ...honestly, same."],
    ["a: If Kitkat could talk, what would he say?", "b: 'You rest too long.'", "a|sad>laugh: Rude. And correct."],
    ["a: Kitkat followed me into the bathroom again.", "b: He's spotting you.", "a|laugh: I don't need a spot for that."],
    ["a: I told Kitkat all my problems.", "b: What'd he do?", "a: Knocked one off the table."],
    on((c) => c.cat.mug < 600, ["a: Kitkat knocked the mug off again.", "b: What'd you say to him?", "a|sad>laugh: Sorry, mostly."], 7),
    on((c) => c.cat.cardio < 600, ["a: Did you see Kitkat on the treadmill?", "b: He's more consistent than me.", "a|laugh: He didn't even hold the rails."], 7),
    on((c) => c.cat.asleep, ["a: Kitkat's asleep on his window seat.", "b: Shh.", "a: I'm whispering.", "b|laugh: You're whispering LOUDLY."], 3),
  ]);

  // ---------------------------------------------------------------- asking Marcus (m). He keeps it short, and it's true
  pack('q', 1, [
    ["a: Marcus, how heavy should I go?", "m: Heavy enough that the last two reps slow down.", "a: And if they don't?", "m|smug: Then that was a warm-up."],
    ["a: How much protein do I actually need?", "m: About {protein} a day.", "a: In one meal?", "m: ...spread it out."],
    ["a: My bench is stuck.", "m: Pause every rep on your chest. One second.", "m: And bench twice a week, not once.", "a: That's it?", "m: That's it. Boring works."],
    ["a: Can I train if I'm sore?", "m: Sore's fine. Sharp pain isn't.", "m: Warm up. If it loosens, go."],
    ["a: How long should I rest?", "m: Big lifts, two to three minutes. Small ones, about one.", "a: That feels lazy.", "m: Heavy's heavy. Breathe."],
    ["a: Do I have to go to failure?", "m: Not usually. Leave a rep or two in you.", "m: Save failure for the last set of small stuff."],
    ["a: My back rounds when I deadlift.", "m: Take some weight off.", "m: Then squeeze oranges in your armpits.", "a|shock: Real oranges?", "m: Imaginary. Please."],
    ["a: My knees cave in when I squat.", "m: Push the floor apart with your feet.", "m: Knees go where your toes point.", "a|happy: ...oh, that's way better."],
    ["a: Is cardio going to kill my gains?", "m: No. Skipping sleep will.", "a|smug: So I should nap.", "m: Now you're coaching me."],
    ["a: What's the best time of day to train?", "m: The one you'll show up for."],
    ["a: Creatine. Yes or no?", "m: Yes. Three to five grams a day, whenever.", "a: Do I have to load it?", "m: No. Just remember it.", "m: Kidney trouble? Ask a doctor first."],
    ["a: I can't feel my back on rows.", "m: Forget your hands. Drive your elbows back.", "a|shock: ...oh.", "m|smug: There it is."],
    ["a: My grip quits before my back does.", "m: Hold the last rep of every set. Ten seconds.", "m: Straps for the really heavy ones. No shame."],
    ["a: How do I get bigger arms?", "m: Chin-ups. Close-grip bench. Then curls.", "a: Can I skip to the curls?", "m: Everybody tries that."],
    ["a: How deep should I squat?", "m: As low as your heels stay down and your back stays tight.", "a: And if that's not very low?", "m: Then it's lower next month."],
    ["a: My shoulders hurt when I bench.", "m: Blades back and down. Elbows in a bit.", "m: Still hurts? Use dumbbells and get it checked."],
    ["a: What should I eat before training?", "m: Carbs and a little protein, an hour or two before.", "a|happy: Is that a burrito?", "m: ...annoyingly, yes."],
    ["a: Do I really need to warm up?", "m: Same lift, lighter. Two or three sets, climbing.", "m: Costs five minutes. Saves five weeks."],
    ["a: How do I know I'm getting stronger?", "m: More weight, more reps, or less drama.", "a: I bring a lot of drama.", "m: I've heard."],
    ["a: Should I switch programs?", "m: How long have you run this one?", "a: Two weeks.", "m: Then no."],
    ["a|sad: I get nervous before heavy sets.", "m: Good. Same breath, same steps, every time.", "m: Nervous with a routine is just ready."],
    ["a: What do I do on a rest day?", "m: Walk. Eat. Sleep.", "a: Can I watch TV?", "m: That's the warm-up for sleep."],
    ["a: How much sleep do I need?", "m: Seven to nine hours.", "a: This week?", "m: Go to bed."],
    ["a: Is it bad that I only like machines?", "m: Your muscles can't tell.", "m: Get close to failure, add weight over time."],
    ["a: How do you stay so consistent?", "m: I never ask if I feel like it.", "a: What do you ask?", "m: Where are my shoes."],
    ["a: How do I brace for a heavy squat?", "m: Breathe into your belly like I'm about to poke it.", "a: You're not going to, right?", "m|smug: ..."],
    ["a: Are my calves just genetics?", "m: Partly.", "a: What's the other part?", "m: Doing them."],
    ["a: How do I get my first pull-up?", "m: Jump to the top. Lower yourself slow, five seconds.", "m: Five of those, three times a week.", "a|happy: And then?", "m: And then you'll have one."],
    ["a: Everything's felt heavy this week.", "m: Take a light one. Half the sets.", "a: Isn't that quitting?", "m: It's a pit stop."],
    ["a: Should I do abs every day?", "m: You train biceps every day?", "a: ...sometimes.", "m: Two or three times a week. Both."],
    ["a: Free weights or machines?", "m: Yes."],
    ["a: How do I fix one arm being weaker?", "m: Start with the weak side.", "m: Then give the strong side the same reps. No extras."],
    on((c) => c.A.ago < 30 * H && c.A.type === 'legs', ["a|sad: Marcus. The stairs hurt.", "m: Take a ten-minute walk.", "a|shock: On THESE legs?", "m: Moving helps. Sitting doesn't."], 5),
    on((c) => c.A.ago < 30 * H, ["a: I did {aw} and I'm not even sore.", "m: Sore isn't the score. Did the numbers go up?", "a|happy: Yeah.", "m: Then you won."], 4),
    on((c) => c.A.pr && c.A.prAgo < 72 * H, ["a: I hit {apr} on {al}. What now?", "m: Enjoy it. Go lighter next time.", "a|shock: Lighter?", "m: You don't live at the top. You visit."], 6),
    on((c) => c.A.idle > 3 && c.A.idle < 60, ["a|sad: I haven't trained in days. Did I lose it all?", "m: You lost nothing.", "m: Go ten percent lighter the first day.", "m: It comes back faster than it came."], 5),
    on((c) => c.A.idle > 3 && c.A.idle < 60, ["a: I haven't been training.", "m: I know.", "a: You're not mad?", "m: Do half an hour today. Then you're somebody who trains again."], 5),
  ]);

  // ---------------------------------------------------------------- Marcus, just being Marcus
  pack('m', 1, [
    ["a: Marcus, what do you do for fun?", "m: This.", "a: Besides this.", "m: ...I fold my futon."],
    ["a: Have you ever been to the beach?", "m: Once. Sand's bad footing.", "a: Did you swim?", "m: I stood in it."],
    ["m: You moved my chalk.", "a|shock: I moved it two inches!", "m: I know where it lives."],
    ["a: What's your middle name?", "m: Dennis.", "a|laugh: Marcus DENNIS?", "m: Don't."],
    ["m: Who wrote 'property of the squad' on my lunch?", "a: Is it?", "m|sad: It was."],
    ["a: What's the heaviest thing you ever lifted?", "m: A fridge.", "a|shock: In a competition?", "m: My aunt was moving."],
    ["a: Have you ever skipped a workout?", "m: Once. 2019.", "a: What happened?", "m: Had a nice time. We don't talk about it."],
    ["a|happy: Smile, Marcus.", "m: I am."],
    ["m: I tried that meditation video.", "a: And?", "m: It's just sitting down with whale music.", "a|laugh: You loved it.", "m|smug: ...I loved it."],
    ["a: Is that a new headband?", "m: Same one.", "a: You own like six.", "m: Same one. Six times."],
    ["a: What are you reading?", "m: A cookbook.", "a: Any good?", "m: Nobody in it uses enough salt."],
    ["a: Tell me a joke.", "m: Half reps.", "a|laugh: ...that's dark."],
    ["m: You were singing in there.", "a|shock: You HEARD that?", "m: Kitkat left the room."],
    ["a: Are you ever tired?", "m: Right now.", "a: You look exactly the same.", "m: Thank you."],
    ["a: Okay, what's your secret?", "m: Rice.", "a: Seriously.", "m|smug: A lot of rice."],
    ["a: How do you sleep on that futon?", "m: On my back.", "a: That's it?", "m: It's a plank, but resting."],
    ["a: Do you think aliens lift?", "m: Depends on the gravity.", "a|laugh: You've thought about this.", "m: Big planet, small reps."],
    ["m|happy: You're looking good. Strong. Growing.", "a|happy: Marcus, thank you, that's...", "m: I was talking to the plant."],
    ["a: Want to play cards?", "m: What game?", "a: Go fish.", "m|smug: ...I'm very good at go fish."],
    ["a: What do you dream about?", "m: Level floors."],
    ["a: Be honest. Do you like me?", "m: You put your weights back.", "a: Is that a yes?", "m|happy: That's a yes."],
    ["a: Did you cut your own hair?", "m: Who else would I trust?"],
    ["m: Somebody left a banana on the bench.", "a: Is it still there?", "m: No.", "a|laugh: Did you eat the gym banana?", "m: It was resting too long."],
    ["a: Do you ever do cardio?", "m: I walk to the rack.", "a: That's six steps.", "m: And back."],
    ["a: What were you like as a kid?", "m: Shorter."],
    ["a: Can you help me move Saturday?", "m: How many flights of stairs?", "a: Four.", "m|happy: What time."],
    ["m: I bought a scented candle.", "a|shock: YOU did?", "m: 'Forest Floor.'", "a: And?", "m|happy: Smells like deadlifts in the woods."],
    ["a: What's your favorite color?", "m: The green plates.", "a: That's a weight.", "m: It's a color with a purpose."],
    ["a: Kitkat likes you best.", "m: He likes my futon.", "a: You let him have half of it.", "m: He TOOK half of it."],
    ["m: Kitkat stretches before and after.", "a: He's a cat.", "m: He's a professional."],
    ["a: Who's your favorite in the house?", "m: Kitkat.", "a|sad: You didn't even think about it.", "m: You're second."],
    on((c) => c.hour >= 6 && c.hour < 10, ["a: You're up early.", "m: I'm up.", "a: Do you ever sleep in?", "m: Slept till seven once. Felt rude."], 3),
    on((c) => c.hour >= 21, ["m: Getting late.", "a: You turning in?", "m: Muscles close at eleven."], 3),
    on((c) => c.month === 11, ["a: What do you want for the holidays?", "m: Matching dumbbells.", "a: That's all?", "m: And socks."], 3),
    on((c) => c.month === 11 && c.day > 18, ["a: Are you going home for the holidays?", "m: I am home.", "a|happy: ...aw.", "m: Don't make it weird."], 4),
    on((c) => c.A.ago < 16 * H, ["m: Saw your {aw}. Clean work.", "a|happy: You were watching?", "m: I live here."], 6),
    on((c) => c.A.ago < 16 * H && c.A.type === 'legs', ["m: How are the legs?", "a|strain: What legs?", "m|smug: Good."], 6),
    on((c) => c.A.pr && c.A.prAgo < 72 * H, ["m: {apr} on {al}.", "a|happy: You saw!", "m: I put a mark on the wall for it.", "a: Where?", "m|smug: You'll find it."], 8),
    on((c) => c.A.idle > 2 && c.A.idle < 60, ["m: The rack's been asking about you.", "a: What'd you tell it?", "m: That you're shy."], 4),
    on((c) => c.A.goal && c.A.week === c.A.goal - 1 && c.A.goal > 1, ["m: One more this week.", "a: I know.", "m: I know you know."], 5),
    on((c) => c.A.goal && c.A.week >= c.A.goal, ["m: That's your week done.", "a: Do I get a medal?", "m: You get a banana.", "a|happy: ...I'll take the banana."], 5),
    on((c) => c.A.streak > 9, ["m: {as} days.", "a: You've been counting?", "m: Somebody has to be proud quietly."], 5),
  ]);

  // ================================================================ said on their own
  const LINES = {
    // to Kitkat, and about him
    pet: ["who's a good boy", "hi, handsome", "come here, you", "there he is", "oh, you're so soft", "hey, little man", "look at this face", "you missed me. say it.", "best part of my day", "okay, two minutes"],
    petbye: ["okay. back to work.", "same time tomorrow?", "don't tell the others", "you're the best one here", "good talk"],
    belly: ["is this a trap?", "the BELLY", "he trusts me!", "oh wow. okay. gently.", "I know this is a trap"],
    trap: ["OW. okay. trap.", "knew it.", "every single time", "worth it.", "that's fair. ow."],
    hold: ["you're heavier than you look", "one rep. twelve pounds of cat.", "baby. absolute baby.", "I'm never putting him down", "bicep curl, but fluffy", "okay we live like this now"],
    lap: ["well. guess I live here now.", "nobody move.", "I've been chosen", "cancel my plans", "oh. OH. okay."],
    lapstay: ["my leg's asleep. worth it.", "can someone bring me water", "I can't get up. it's the law.", "I had a workout to do", "he's purring. I'm staying."],
    laser: ["Kitkat. look.", "ready? ...ready?", "agility training", "oh, what's THAT", "conditioning day, buddy"],
    laserend: ["every time.", "undefeated. the dot's undefeated.", "good hustle", "he'll get it one day", "that counts as cardio"],
    dinner: ["dinner, Kitkat!", "who's hungry?", "kitchen's open", "you act like nobody feeds you"],
    dinnerend: ["slow down, nobody's taking it", "bulking season", "he inhaled that", "respect the appetite"],
    pass: ["hey, Kitkat", "'sup, orange", "excuse me, sir", "hi hi hi", "hello, boss", "looking good, Kitkat", "how's the hunt?"],
    frisbee: ["go long", "watch this", "okay, no fancy stuff", "first one to drop it does dishes", "it's all in the wrist"],
    frisbeeWow: ["okay!!", "no way", "who ARE you", "did everybody see that", "that was disgusting. well done."],
    frisbeeMiss: ["wind", "my bad", "that one was yours", "sun was in my eyes", "I'm just warming up"],
    frisbeeEnd: ["new record. probably.", "we're so good at this", "okay my arm hurts", "same time tomorrow"],
    raceGo: ["eat grass", "see you at the finish", "bye", "don't blink"],
    raceWin: ["and it wasn't close", "somebody call the Olympics", "too easy", "I had another gear", "write that down"],
    raceLose: ["I ran on leg day", "false start", "two out of three", "wrong shoes", "I let you win", "lungs. gone."],
    swish: ["all net", "don't even look", "that's in every time", "somebody guard me"],
    brick: ["it's the wind", "rim's crooked", "warm up shot", "we don't count that one"],
    grill: ["okay, who's hungry", "stand back", "I've got this", "how do we all want them"],
    burgers: ["burgers are up!", "get them while they're hot", "food's ready!", "line up!"],
    eatOut: ["this is unreal", "who taught you this", "best thing I've eaten all week", "okay, one more"],
    smores: ["golden brown. watch.", "it's on fire. it's fine.", "patience", "who ate all the chocolate", "crispy is a flavor"],
    guitar: ["I only know four chords", "requests?", "this one's about leg day", "sing if you know it"],
    tub: ["ohhh yes", "I live here now", "this counts as recovery", "wake me in an hour", "why did we ever go inside"],
    lake: ["look at that water", "I could sit here all day", "the ducks have it figured out", "quiet. I like it."],
    fishYes: ["got one!", "look at the size of him", "okay buddy, back you go", "that's dinner. kidding."],
    fishNo: ["he took the bait", "he was THIS big", "tomorrow, fish", "every time"],
    dive: ["cannonball!", "somebody count me in", "watch the splash", "no thinking. just jump."],
    cold: ["it's COLD", "oh that's fresh", "come in, it's warm! (it's not)", "I can't feel my toes"],
    score: ["ten!", "9.5. bent knees.", "I got wet from here", "that's a ten", "biggest splash yet"],
    boom: ["ohhhh", "look at the water", "do the gold ones again", "I felt that one", "worth staying up for"], finale: ["ENCORE", "okay that was beautiful", "I'm not crying", "same time tomorrow?"],
    stars: ["is that a planet?", "there's a satellite", "we are so small", "found the dipper", "make a wish"],
    view: ["there's a boat out there", "I can see the cabin", "somebody's waving", "snow up there. in summer."],
    arcade: ["one more try", "I'm so close", "who set this high score", "it's rigged"],
    hiscore: ["NEW HIGH SCORE", "put my name on it", "retire the machine"],
    record: ["turn it up", "this is the one", "side B is better", "oh this SLAPS"],
    asleep: ["look at him...", "shh. he's sleeping.", "sixteen hours a day. goals.", "how is he that round", "I want to boop him so bad", "best sleeper in the house"],
    table: ["Kitkat. table. no.", "he knows he's not allowed", "off the table! ...or not.", "he's looking right at me"],
    mugwarn: ["Kitkat. don't.", "Kitkat... no.", "don't you dare", "he's going to do it"],
    mug: ["KITKAT.", "every. single. time.", "that was my MUG", "he looked me in the eyes", "and he's proud of it"],
    mugpick: ["not even chipped", "third time this week", "nobody saw anything", "tough mug"],
    cardio: ["is he on the TREADMILL", "look at his little legs", "voluntary cardio. unbelievable.", "somebody film this", "his pace is better than mine"],
    zoom: ["there he goes", "zoomies!", "what did he SEE", "somebody's awake"],
    // at the mirror, the fridge, the TV, the treadmill, getting up
    gym: ["who loaded this", "one more. I mean it.", "okay that counts", "this got heavy fast", "somebody count for me", "don't look, I'm resting"],
    spar: ["gloves up", "light rounds, right?", "not the face", "you first", "winner picks dinner"],
    mirror: ["okay, shoulders", "who IS that", "honest lighting today", "left arm, catch up", "we're getting there", "don't mind me", "hold on. new angle."],
    fridge: ["hello again", "just looking", "who finished the good yogurt", "still nothing. okay.", "one shelf is just eggs", "this is a snack, not a meal", "what goes with hot sauce?"],
    eat: ["okay, that's good", "worth the walk", "macros, probably", "don't look at me", "mmm. fuel."],
    tv: ["one episode", "how is this still going", "he's going to open the door. don't open the door.", "I could do that", "who picked this"],
    jog: ["why is it still going", "this is my villain origin", "one more minute. I lied.", "I can see the couch from here"],
    wake: ["*yawn*", "five more minutes", "morning, squad", "who turned on the sun", "I was winning that dream", "up. I'm up.", "is there coffee"],
    dude: ["♪ mm-hmm ♪", "did I lock the door?", "what was I doing", "I should stretch", "it's so quiet", "smells like chalk in here", "I could eat"],
    // cheering
    cheer: ["LET'S GO", "up up UP", "light weight!", "you got this", "all you!", "one more!", "easy money"],
    cheerbig: ["LET'S GOOO", "PR!!! 🔥", "NO WAY", "beast mode", "did you SEE that", "I'm calling everyone"],
  };
  // the coach's versions, where he'd say it differently
  const COACH = {
    pet: ["you.", "good posture today", "at ease", "you did well today", "..fine. come here."],
    petbye: ["that's enough. same time tomorrow.", "back to work. both of us.", "tell no one"],
    belly: ["bold move, showing me that", "weak spot. exposed.", "I respect the confidence"],
    trap: ["good reflexes", "..that's on me", "strong grip. nice."],
    hold: ["twelve pounds. easy set.", "good weight. bad handles.", "don't look at me like that", "this is for my biceps"],
    lap: ["you're sitting on my cooldown", "I don't do this for everyone", "fine. rest day."],
    lapstay: ["we're still doing this", "good breathing. slow. like that.", "I had things to do. had."],
    laser: ["footwork. go.", "eyes on the dot", "change of direction drills"],
    laserend: ["better hips today", "again tomorrow", "he hesitated. we'll work on it."],
    dinner: ["protein. come on.", "post-workout meal", "eat. you earned nothing, but eat."],
    dinnerend: ["good appetite", "forty grams of protein, that cat", "chew."],
    pass: ["Kitkat.", "stand tall", "partner", "as you were"],
    raceGo: ["knees up"], raceWin: ["again?", "good legs. all of you."], raceLose: ["one more", "that was my warm up"],
    grill: ["protein's on", "medium. everybody gets medium."], burgers: ["eat.", "burgers. now."], tub: ["ten minutes. then stretch."], frisbee: ["shoulders loose"], dive: ["tight core"], swish: ["follow through"], brick: ["again"], guitar: ["quiet one"], smores: ["one each"], cold: ["good for you"], arcade: ["what does this do"], hiscore: ["I don't know how"], stars: ["good night for it"], boom: ["loud"], finale: ["alright. that was good."],
    asleep: ["elite recovery", "don't wake him. he's growing.", "that's how you rest", "nobody rests like him"],
    table: ["that's not a box jump", "off. ...good landing, though."],
    mugwarn: ["think about it", "don't.", "that's a one-rep max mistake"],
    mug: ["Kitkat.", "that's twenty burpees", "follow-through was good, at least"],
    mugpick: ["good mug", "I'll add it to his tab"],
    cardio: ["steady pace. good.", "finally, some discipline in here", "nobody asked him to. that's the lesson."],
    zoom: ["sprint work", "good knee drive"],
    gym: ["slow on the way down", "two more", "good weight"],
    spar: ["hands up", "keep moving", "let's go"],
    mirror: ["checking form", "still here", "symmetry", "headband's straight"],
    fridge: ["rice", "where's the chicken", "eggs. more eggs."],
    eat: ["fuel", "needs salt", "good chicken"],
    tv: ["bad form", "that's not how you carry a box", "nice hip hinge, that guy"],
    jog: ["warm-up", "steady"],
    wake: ["good morning", "up.", "legs feel good", "it's a good day for squats"],
    dude: ["good air in here", "who moved the 45s", "level floor. nice.", "hm."],
    cheer: ["push!", "good depth", "breathe", "that's it", "strong", "again"],
    cheerbig: ["THAT'S how you do it", "I knew it", "write it down"],
  };

  // ================================================================ Talk that Talk, when nobody typed the words: a line and the
  // answers that go with it (someone's own words get an answer that fits anything of that kind). The third part says when
  // it makes sense: a is the one talking, b the one it's for (see view() below); {slots} come from the same facts
  const HOUR = 3600, bPR = (a, b) => b.pr && b.prAgo < 6 * 86400, aPR = (a) => a.pr && a.prAgo < 6 * 86400;
  const TALK = {
    nudge: {
      pairs: [["gym. now. 👉", ["ok ok I'm going", "fine. FINE."]], ["the rack's open, get in here", ["save it for me", "five more minutes..."]], ["your shoes miss you", ["my couch would miss me more", "...okay, one set"]], ["you coming or what?", ["let me finish my snack", "yeah yeah, shoes"]], ["I'll count your reps for you", ["you skip numbers!", "...deal"]],
        ["one set. then you can go back to whatever this is", ["this is called resting", "one. I'm counting."]], ["you've been standing there for ten minutes", ["I'm warming up my mind", "nine, actually"]], ["what's the plan today?", ["I was hoping you had one", "legs. probably. maybe."]], ["race you to the squat rack", ["you're closer!", "no running in the gym"]], ["I put your playlist on. now you have to", ["that's dirty. okay.", "is it the good one?"]], ["get up, I need a spotter", ["you need a friend", "you need a lighter bar"]], ["ten minutes. I'll time you", ["starting when?", "make it nine"]],
        ["it's been {bd} days. BLINK if you're okay", ["*blinks*", "I'm on a journey"], (a, b) => b.idle >= 3 && b.idle < 60], ["{bn} of {bg} this week. let's get one more", ["you're keeping count?", "...yeah, okay"], (a, b) => b.goal && b.week && b.week < b.goal], ["you're one workout from your goal", ["don't make it emotional", "getting my shoes"], (a, b) => b.goal && b.goal - b.week === 1]],
      reply: ["ok ok I'm going", "fine. FINE.", "five more minutes...", "okay, okay, shoes on", "you're right. I hate it.", "after this song", "you sound like my watch", "carry me there"],
      coach: [["Shoes on.", ["yes, coach", "how did you know"]], ["Half an hour. That's all.", ["...okay. half an hour.", "you always say that"]], ["The bar's not going to lift itself.", ["have you tried asking it?", "on my way"]], ["You and me. Five sets. Now.", ["what did I do", "...can I pick the lift?"]], ["You can stand there or you can get strong.", ["can I do both?", "that's fair"]], ["Day {bd}. I've been counting.", ["please stop counting", "I was going to go tomorrow"], (a, b) => b.idle >= 3 && b.idle < 60]],
    },
    flex: {
      pairs: [["these? just arms 💪", ["put those away", "okay, wow"]], ["hold on, lighting's good", ["there he goes again", "...the lighting IS good"]], ["I didn't even warm up", ["we can tell", "please warm up"]], ["feel that. go on. feel it.", ["I'm good", "...okay that's solid"]], ["doors fear me", ["just turn sideways", "doors are doing fine"]],
        ["does this shirt look small on you? asking for me", ["it's a kids' medium", "it looks scared"]], ["I sneezed and hit a double biceps", ["bless you. and wow.", "see a doctor"]], ["guess how much I curl. higher. higher.", ["I didn't say anything", "a hundred? a thousand?"]], ["left one's Thunder. right one's also Thunder", ["you can't have two", "nice to meet you both"]], ["somebody take a picture", ["my phone's full. of you.", "say cheese"]], ["I could do this all day. I have done this all day.", ["we noticed", "you've been here since six"]], ["be honest. bigger?", ["than who?", "...yeah. annoyingly."]], ["I carried the couch in. with someone on it", ["that was me!", "nobody asked you to"]],
        ["{apr} on {al}. ask me how.", ["how?", "I was there. you screamed."], aPR], ["{as} in a row. I don't miss", ["you missed my birthday", "okay, that's a lot"], (a) => a.streak >= 4], ["{an} workouts this week. what's a couch?", ["it's lovely, try it", "you're going to need one"], (a) => a.week >= 3]],
      reply: ["...show-off", "wait, WHAT", "ok that's crazy", "put it on a poster", "fine. impressive.", "I've seen bigger. on a horse.", "do the other one", "who let you out like that"],
      coach: [["Still got it.", ["you never lost it", "we know, Marcus"]], ["Front double. For science.", ["whose science?", "ten out of ten"]], ["This is from 1998. It's vintage.", ["it's aged well", "it's older than me"]], ["Sleeves were never an option.", ["we've noticed", "do you OWN sleeves?"]]],
    },
    taunt: {
      pairs: [["catch me if you can 😈", ["I'm RIGHT behind you", "slow down then"]], ["scared of the squat rack?", ["it's scared of me", "...a little"]], ["I'll wait for you at the top", ["bring a chair", "don't get comfortable"]], ["is that your working weight?", ["it's my warm-up", "it's working fine, thanks"]],
        ["loser does the winner's dishes", ["I don't own dishes", "you're ON"]], ["you hear that? that's me winning", ["that's the fridge", "sounds quiet"]], ["I set your high score as my warm-up", ["you did NOT", "bold. wrong, but bold."]], ["want a head start? I'll close my eyes", ["close them for a week", "I can see you peeking"]], ["pick any lift. any one.", ["napping", "okay. push-ups. go."]], ["you blinked. I win", ["we weren't playing", "best of three"]], ["my little cousin asked if you're new here", ["your cousin's four", "tell him I said hi"]], ["enjoy that spot on the board while it's yours", ["I put a lock on it", "I'm painting my name there"]],
        ["me, {an}. you, {bn}. just reading the board", ["I can read", "rude. true."], (a, b) => a.week > b.week], ["you're ahead. for now. I'm being polite", ["be polite back there", "take your time"], (a, b) => b.week > a.week], ["{bpr} on {bl}? cute. watch this", ["I'm watching", "careful with your back"], bPR]],
      reply: ["say less.", "oh, it's ON", "we'll see", "write that down so you can eat it later", "big words. small plates.", "who's been feeding you confidence", "tell me at the end of the week", "I'd be scared if I were you. I'm scared FOR you."],
      coach: [["I've seen you do better.", ["...okay, watch this", "ouch. fair."]], ["That's all you've got?", ["there's more. somewhere.", "give me a minute"]], ["My mother squats that. She's 81.", ["your mother is SCARY", "...what's her program?"]], ["Beat me at pull-ups and I'll wear a shirt.", ["I need to train.", "nobody wants that, Marcus"]]],
    },
    mock: {
      pairs: [["your warm-up needs a warm-up 🤡", ["it's a long process", "WOW."]], ["did you skip legs, or did they skip you?", ["we're taking a break", "that one hurt"]], ["those arms are a rumor", ["ask around", "I'm telling the squad"]], ["I've seen better form on a folding chair", ["that chair trains hard", "rude. and specific."]],
        ["you count reps like you count snacks. low", ["one bag is one snack", "...they were small reps"]], ["nice outfit. who lost the bet?", ["I dressed in the dark", "me. I lost the bet."]], ["you rest so long the lights turned off", ["I like the quiet", "it was mood lighting"]], ["is that a plank or are you looking for something?", ["both. I dropped a chip.", "it's a plank! mostly!"]], ["you said cardio and walked to the fridge", ["it's far!", "I jogged back"]], ["you've been on that bench since lunch", ["it's a long set", "what year is it"]], ["you sweat when you open a jar", ["it was a TIGHT jar", "I was nervous"]], ["your gym bag still has the tags on", ["it's a loaner", "that's how you know it's nice"]], ["did you stretch or fall over slowly?", ["we'll never know", "that's yoga"]],
        ["{bd} days off. your gym card filed for divorce", ["who gets the towel?", "we're in counseling"], (a, b) => b.idle >= 4 && b.idle < 60], ["{bn} workouts this week. I had to squint", ["it's quality", "it's early!"], (a, b) => b.week === 0 && b.idle < 60]],
      reply: ["WOW.", "I'm telling the squad", "that one hurt", "who raised you", "...that was good, though", "I'll be thinking about that at 3am", "delete that", "okay, comedian"],
      coach: [["Was that a rep or a sneeze?", ["it was both", "...I'll do it again"]], ["You curl like you're waving goodbye.", ["to my dignity, yeah", "I'm being friendly!"]], ["I've seen that squat before. On a deer.", ["was it a strong deer?", "I'm new here"]], ["You bounced that bar. Is it a basketball?", ["...nothing but net", "I'll slow it down"]]],
    },
    glaze: {
      pairs: [["your form was CLEAN today 🍩", ["stop 🥹", "say it louder"], (a, b) => b.ago < 20 * HOUR], ["you're actually {him}", ["okay, you're too kind", "I know. but thank you."]], ["that set belongs in a museum", ["next to the dinosaurs?", "ily"], (a, b) => b.ago < 20 * HOUR], ["I want to be you when I grow up", ["we're the same age", "you're doing great already"]],
        ["what's your secret? be honest", ["naps", "I cry in the car first"]], ["everybody's better when you're here", ["who told you to say that", "I'm going to need a minute"]], ["you walked in and I stood up straighter", ["your back says thanks", "at ease"]], ["you make that look easy. it's not easy", ["it's very hard", "my legs are lying to you"]], ["can I train with you forever?", ["let's start with today", "bring snacks"]], ["I told my mom about you", ["what did she say?", "all good things?"]], ["good hair day. good back day. unfair", ["it's all in the towel", "I woke up like this. at noon."]], ["you put your weights back. I saw that", ["somebody has to", "don't tell anyone, I have a reputation"]],
        ["{bpr} on {bl}?? who ARE you", ["just a kid with a dream", "say it again, slower"], bPR], ["{bs} in a row. you're a machine", ["machines need oil. and pizza.", "I'm tired, but thank you"], (a, b) => b.streak >= 4], ["{bn} already this week? save some for us", ["there's plenty", "I can't stop. send help."], (a, b) => b.week >= 3]],
      reply: ["stop 🥹", "ok you're too kind", "ily", "say it again, slower", "I'm writing that down", "you're making it weird. keep going.", "my mom's going to hear about this", "...are you okay? thank you, though"],
      coach: [["Good work today. I mean it.", ["Marcus... 🥹", "I'm framing that"], (a, b) => b.ago < 20 * HOUR], ["You're getting strong.", ["you noticed?", "that's the nicest thing you've ever said"]], ["Best depth in this gym. Don't let it change you.", ["it's already changing me", "can you say it louder?"]], ["If I had ten like you, I'd have a team.", ["you'd have a mess", "I know nine people"]], ["{bpr} on {bl}. I wrote it on the wall.", ["you did?!", "which wall?"], bPR]],
    },
  };

  // ================================================================ facts, picking, filling in
  const typeOf = (n) => { const s = String(n || '').toLowerCase(); return /run|cardio|hiit|condition|bike|cycl|swim|walk/.test(s) ? 'cardio' : /leg|lower|squat|glute|quad|ham/.test(s) ? 'legs' : /push|chest/.test(s) ? 'push' : /pull|back/.test(s) ? 'pull' : /full/.test(s) ? 'full' : /upper|arm|shoulder|bicep|tricep/.test(s) ? 'upper' : 'other'; };
  const low = (s) => String(s || '').replace(/\b(Day)\b/g, 'day').replace(/^([A-Z])([a-z])/, (_, a, b) => a.toLowerCase() + b);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const curly = (s) => s.replace(/'(?=\d|sup)/g, '’').replace(/(^|[\s(.])'(?=\S)/g, '$1‘').replace(/'/g, '’').replace(/\.\.\./g, '…').replace(/^\.\.(?=\w)/, '…');
  // what we know about someone, seen from now. f: { workout, at, pr, lift, prAt, week, goal, streak } (times in seconds since 1970)
  function view(f, now) {
    f = f || {}; const ago = f.at ? Math.max(0, now - f.at) : 1e12;
    return { workout: f.workout || '', type: f.workout ? typeOf(f.workout) : f.at ? 'other' : '', ago: f.workout ? ago : 1e12, idle: f.at ? ago / 86400 : 0, pr: f.pr && f.lift ? f.pr : 0, lift: f.lift || '', prAgo: f.prAt ? Math.max(0, now - f.prAt) : 1e12, week: f.week || 0, goal: f.goal || 0, streak: f.streak || 0 };
  }
  const parse = (l) => { const m = /^([abcm])(?:\|(\w+))?(?:>(\w+))?: ([\s\S]*)$/.exec(l); return { who: m[1], face: m[2] || null, other: m[3] || null, text: m[4] }; };
  // o: { marcus: he's one of the two, seated (on the couch), fire: by the campfire, c: is there somebody nearby, A, B: view()s, hour, dow, month, day, live, cat, unit, names: {a, b, c}, seen: ids used lately (oldest first), kinds: only these }
  function pick(o) {
    const fits = (p) => {
      if (o.kinds && !o.kinds.includes(p.kind)) return false;
      const coach = p.kind === 'q' || p.kind === 'm';
      if (coach !== Boolean(o.marcus)) return false;
      if ((p.kind === 's') !== Boolean(o.seated && !o.fire)) return false;
      if ((p.kind === 'c') !== Boolean(o.fire)) return false;
      if (p.kind === 'g' && !o.c) return false;
      return !p.when || p.when(o);
    };
    let L = PACKS.filter(fits); if (!L.length) return null;
    // not one of the recent ones; when all of them are, the one heard longest ago
    const age = (p) => { const i = o.seen ? o.seen.lastIndexOf(p.id) : -1; return i < 0 ? 1e9 : o.seen.length - i; };
    const fresh = L.filter((p) => age(p) > Math.min(140, L.length * 0.75)); L = fresh.length ? fresh : L.sort((p, q) => age(q) - age(p)).slice(0, 3);
    if (o.marcus && !o.kinds) { const wantQ = Math.random() < 0.45, part = L.filter((p) => (p.kind === 'q') === wantQ); if (part.length) L = part; }
    let r = Math.random() * L.reduce((s, p) => s + p.w, 0), P = L[0]; for (const p of L) if ((r -= p.w) <= 0) { P = p; break; }
    const kg = o.unit === 'kg', S = { a: o.names.a, b: o.names.b, c: o.names.c || '', aw: low(o.A.workout), Aw: cap(low(o.A.workout)), apr: o.A.pr, al: String(o.A.lift || '').replace(/\b[A-Z][a-z]+/g, (w) => w.toLowerCase()), an: o.A.week, ag: o.A.goal, as: o.A.streak, live: o.live || '', protein: kg ? '1.6 to 2.2 grams per kilo' : '0.7 to 1 gram per pound' };
    return { id: P.id, kind: P.kind, lines: P.lines.map(parse).map((l) => ({ ...l, text: curly(l.text.replace(/\{(\w+)\}/g, (_, k) => S[k] ?? '')) })) };
  }
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  // a line somebody says on their own; not the same one twice in a row
  const lastSaid = {};
  function line(key, coach) {
    const L = (coach && COACH[key]) || LINES[key] || ['…'], opts = L.length > 1 ? L.filter((t) => t !== lastSaid[key]) : L, t = rnd(opts); lastSaid[key] = t; return curly(t);
  }
  // (one that hasn't been said in here lately, and that's true: o is { A, B }, both of them seen from now)
  const said = [];
  function talkLine(kind, coach, o = {}) {
    const T = TALK[kind], A = o.A || view(null, 0), B = o.B || view(null, 0), all = (coach && T.coach ? T.coach : T.pairs).filter((q) => !q[2] || q[2](A, B)), fresh = all.filter((q) => !said.includes(q[0]));
    // something only true right now is worth more than something anybody could say
    const L = fresh.length ? fresh : all, bag = L.flatMap((q) => (q[2] ? [q, q, q] : [q])), q = rnd(bag); said.push(q[0]); if (said.length > 34) said.shift();
    const lift = (l) => String(l || '').replace(/\b[A-Z][a-z]+/g, (w) => w.toLowerCase()), S = { apr: A.pr, al: lift(A.lift), as: A.streak, an: A.week, bpr: B.pr, bl: lift(B.lift), bs: B.streak, bn: B.week, bg: B.goal, bd: Math.floor(B.idle) }, fill = (t) => curly(t.replace(/\{(\w+)\}/g, (m, k) => (k === 'him' ? m : S[k] ?? '')));
    return { text: fill(q[0]), replies: q[1].map(fill) };
  }
  const talkReply = (kind) => curly(rnd(TALK[kind].reply));
  return { pick, line, talkLine, talkReply, view, typeOf, PACKS, LINES, COACH, TALK, parse, curly };
})();
if (typeof module !== 'undefined') module.exports = CHATTER;
