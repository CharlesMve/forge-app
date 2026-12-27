// ============================================================================
// PREP & RECOVERY: everything you'd do before the lifts or after them. It's part
// of the Lift Collection like any lift, and it counts on the muscle map.
//
// Each row: [id, name, muscle, helpers, equipment, kind, when, dose, sides, areas, sore spots, aliases, how]
//   kind   cardio, move (mobility), on (activation), stretch, roll (foam rolling)
//   when   w before the lifts, c after them, b either
//   dose   '2x10' reps, '30s' or '2x30s' a hold, '5m' minutes
//   sides  1: it's done on each side
// ============================================================================
const HG = 'Hamstrings/Glutes';
const ROWS = [
  // ---------------- CARDIO: get warm, or wind down ----------------
  ['treadmill-walk', 'Easy Walk', 'Quads', [HG, 'Calves'], 'Cardio', 'cardio', 'b', '5m', 0, 'full', 'back', 'walk|walking|treadmill walk|5 min walk|light walk|cool down walk|easy bike or walk', 'A relaxed pace where you could hold a conversation.'],
  ['incline-walk', 'Incline Walk', HG, ['Calves', 'Quads'], 'Cardio', 'cardio', 'b', '5m', 0, 'full|glutes', 'knees', 'incline treadmill walk|treadmill incline|12 3 30|hill walk', 'Set a slope you can walk up without holding the rails.'],
  ['run', 'Run', 'Quads', [HG, 'Calves'], 'Cardio', 'cardio', 'b', '10m', 0, 'full', '', 'running|jog|jogging|treadmill run|outdoor run|easy run|light jog|mile run', 'Keep it easy: short steps, relaxed shoulders, landing under your hips.'],
  ['sprints', 'Sprint Intervals', HG, ['Quads', 'Calves'], 'Cardio', 'cardio', 'b', '8m', 0, 'full', '', 'sprint|sprints|strides|interval run|hill sprints', 'Fast for 10 to 20 seconds, walk until your breath is back, then again.'],
  ['bike', 'Stationary Bike', 'Quads', [HG], 'Cardio', 'cardio', 'b', '5m', 0, 'full|quads', 'knees|hips', 'easy bike|bike|cycling|cycle|spin bike|exercise bike|recumbent bike|biking', 'Seat about hip height, so your knee stays a little bent at the bottom.'],
  ['air-bike', 'Air Bike', 'Quads', [HG, 'Shoulders'], 'Cardio', 'cardio', 'b', '5m', 0, 'full', '', 'assault bike|echo bike|fan bike', 'Push and pull the handles while you pedal. Start slower than you think.'],
  ['rower', 'Rowing Machine', 'Back', ['Quads', HG], 'Cardio', 'cardio', 'b', '5m', 0, 'full|upperback', '', 'erg|rowing|concept 2|rower|easy row', 'Legs first, then lean back, then arms. Go back the other way round.'],
  ['ski-erg', 'Ski Erg', 'Back', ['Triceps', 'Core'], 'Cardio', 'cardio', 'b', '5m', 0, 'full|upperback', '', 'skierg|ski machine', 'Reach tall, then hinge and pull the handles down past your hips.'],
  ['elliptical', 'Elliptical', 'Quads', [HG], 'Cardio', 'cardio', 'b', '5m', 0, 'full', 'knees', 'cross trainer|elliptical machine', 'Stand tall and push through your whole foot.'],
  ['stairs', 'Stair Climber', HG, ['Quads', 'Calves'], 'Cardio', 'cardio', 'b', '5m', 0, 'full|glutes', '', 'stairmaster|stair master|stepmill|stair machine', 'Whole foot on each step, and rest your hands instead of leaning on them.'],
  ['swim', 'Swimming', 'Back', ['Shoulders', 'Core'], 'Cardio', 'cardio', 'b', '10m', 0, 'full', 'knees|back', 'swim|laps|freestyle', 'Easy laps, any stroke you like.'],
  ['jump-rope', 'Jump Rope', 'Calves', ['Quads', 'Shoulders'], 'Cardio', 'cardio', 'w', '3m', 0, 'full|calves', '', 'skipping|skipping rope|rope skipping|jumprope', 'Small hops on the balls of your feet. The turn comes from your wrists.'],
  ['jumping-jacks', 'Jumping Jacks', 'Calves', ['Shoulders', 'Quads'], 'Bodyweight', 'cardio', 'w', '1m', 0, 'full', '', 'jumping jack|star jumps', 'Land softly, and reach all the way up.'],
  ['high-knees', 'High Knees', 'Quads', ['Core', 'Calves'], 'Bodyweight', 'cardio', 'w', '1m', 0, 'full|hips', '', 'high knee run|running in place', 'Run in place, bringing your knees up to hip height.'],
  ['butt-kicks', 'Butt Kicks', HG, ['Calves'], 'Bodyweight', 'cardio', 'w', '1m', 0, 'full|hams|quads', '', 'heel flicks|butt kickers', 'Jog in place and flick your heels up to your glutes.'],
  ['march', 'March in Place', 'Quads', ['Core'], 'Bodyweight', 'cardio', 'w', '1m', 0, 'full|hips', 'knees|back', 'marching|marching in place', 'Stand tall and lift each knee as high as is comfortable.'],
  ['side-shuffle', 'Side Shuffle', HG, ['Quads', 'Calves'], 'Bodyweight', 'cardio', 'w', '1m', 0, 'full|hips', '', 'lateral shuffle|side shuffles', 'Stay low, chest up, and quick feet both ways.'],
  ['a-skips', 'A-Skips', 'Quads', ['Calves', 'Core'], 'Bodyweight', 'cardio', 'w', '1m', 0, 'hips|calves', '', 'a skip|skips|power skips', 'Skip forward, driving one knee up and snapping the foot back down.'],
  ['shadow-boxing', 'Shadow Boxing', 'Shoulders', ['Core', 'Calves'], 'Bodyweight', 'cardio', 'w', '2m', 0, 'full|shoulders', '', 'shadowboxing|boxing', 'Light on your feet, loose punches, and turn your hips into them.'],
  ['burpees', 'Burpees', 'Quads', ['Chest', 'Shoulders'], 'Bodyweight', 'cardio', 'w', '1m', 0, 'full', '', 'burpee', 'Hands down, feet back, feet in, jump. Step instead of jumping to go easier.'],

  // ---------------- FULL BODY ----------------
  ['worlds-greatest', 'World’s Greatest Stretch', HG, ['Quads', 'Back'], 'Bodyweight', 'move', 'b', '1x6', 1, 'full|hips|upperback', 'hips|back|desk', 'worlds greatest stretch|greatest stretch|lunge elbow to instep|lunge and rotate', 'Long lunge, elbow down by your front foot, then open that arm to the ceiling.'],
  ['inchworm', 'Inchworms', 'Core', [HG, 'Shoulders'], 'Bodyweight', 'move', 'w', '1x6', 0, 'full|hams', '', 'inchworm|walkouts|hand walkouts|walk outs', 'Fold down, walk your hands out to a plank, then walk your feet up to them.'],
  ['bear-crawl', 'Bear Crawl', 'Core', ['Shoulders', 'Quads'], 'Bodyweight', 'move', 'w', '2x30s', 0, 'full|core|shoulders', '', 'bear crawls|bear walk', 'Knees just off the floor, back flat, small steps with opposite hand and foot.'],
  ['crab-reach', 'Crab Reach', HG, ['Shoulders', 'Back'], 'Bodyweight', 'move', 'w', '1x5', 1, 'full|shoulders|hips', 'desk', 'crab walk|thoracic bridge', 'From a crab position, lift your hips and reach one arm back over your head.'],
  ['spiderman-lunge', 'Lizard Lunge', HG, ['Quads', 'Core'], 'Bodyweight', 'move', 'w', '1x6', 1, 'full|hips', 'hips', 'spiderman|spiderman lunge|spiderman stretch|spiderman walk|lizard pose|lizard stretch', 'From a plank, bring one foot outside your hand and let your hips sink.'],
  ['dog-to-cobra', 'Down Dog to Cobra', 'Shoulders', ['Core', HG], 'Bodyweight', 'move', 'b', '1x8', 0, 'full|shoulders|lowback', 'back|desk', 'downward dog to cobra|down dog to up dog|sun salutation|dive bomber', 'Push your hips up and back, then glide forward and down until your chest opens.'],
  ['squat-to-stand', 'Squat to Stand', HG, ['Quads', 'Back'], 'Bodyweight', 'move', 'w', '1x8', 0, 'full|hams|hips', 'hips', 'sumo squat to stand|toe grab squat', 'Hold your toes, sink into a squat with your chest up, then straighten your legs.'],
  ['lunge-twist', 'Lunge With a Twist', 'Quads', [HG, 'Core'], 'Bodyweight', 'move', 'w', '1x6', 1, 'full|hips|quads', '', 'lunge and twist|walking lunge with twist|lunge with rotation', 'Step into a lunge and turn your chest over your front leg.'],
  ['turkish-getup', 'Turkish Get-Up', 'Shoulders', ['Core', HG], 'Kettlebell', 'on', 'w', '1x3', 1, 'full|shoulders|core', '', 'tgu|get up|turkish get up', 'Lying down to standing with one arm locked straight up. Learn it with no weight.'],

  // ---------------- NECK ----------------
  ['neck-circles', 'Neck Half Circles', 'Back', [], 'Bodyweight', 'move', 'b', '1x6', 1, 'neck', 'neck|desk', 'neck circles|neck rolls|head circles', 'Chin to chest, then roll slowly from one shoulder to the other.'],
  ['neck-turns', 'Neck Turns', 'Back', [], 'Bodyweight', 'move', 'b', '1x8', 1, 'neck', 'neck|desk', 'neck rotations|head turns', 'Look over one shoulder, hold for a breath, then over the other.'],
  ['chin-tucks', 'Chin Tucks', 'Back', [], 'Bodyweight', 'on', 'b', '2x10', 0, 'neck|upperback', 'neck|desk', 'chin tuck|neck retraction', 'Slide your head straight back, like making a double chin. Hold for two seconds.'],
  ['side-neck-stretch', 'Side Neck Stretch', 'Back', [], 'Bodyweight', 'stretch', 'c', '30s', 1, 'neck', 'neck|desk', 'upper trap stretch|trap stretch|ear to shoulder', 'Ear toward your shoulder, and let the weight of your hand do the work.'],
  ['levator-stretch', 'Nose-to-Armpit Stretch', 'Back', [], 'Bodyweight', 'stretch', 'c', '30s', 1, 'neck', 'neck|desk', 'levator scapulae stretch|levator stretch', 'Turn your head halfway to one side, then look down toward your armpit.'],

  // ---------------- SHOULDERS ----------------
  ['arm-circles', 'Arm Circles', 'Shoulders', [], 'Bodyweight', 'move', 'w', '1x15', 1, 'shoulders', 'shoulders', 'arm circle|shoulder circles', 'Start small and make them bigger. Forward, then back.'],
  ['arm-swings', 'Arm Swings', 'Chest', ['Shoulders', 'Back'], 'Bodyweight', 'move', 'w', '1x15', 0, 'shoulders|chest|upperback', 'shoulders|desk', 'arm hugs|bear hugs|cross body arm swings', 'Swing both arms wide open, then hug yourself. Swap which arm’s on top.'],
  ['shoulder-rolls', 'Shoulder Rolls', 'Shoulders', ['Back'], 'Bodyweight', 'move', 'b', '1x10', 0, 'shoulders|neck', 'neck|desk', 'shoulder roll', 'Up, back and down, nice and slow.'],
  ['pass-throughs', 'Shoulder Pass-Throughs', 'Shoulders', ['Chest'], 'Band', 'move', 'w', '2x10', 0, 'shoulders|chest', 'shoulders|desk', 'pass throughs|band dislocates|shoulder dislocates|pvc pass throughs|stick pass throughs', 'Wide grip on a band or stick, arms straight, from your hips over to your back.'],
  ['wall-slides', 'Wall Slides', 'Shoulders', ['Back'], 'Bodyweight', 'on', 'w', '2x10', 0, 'shoulders|upperback', 'shoulders|neck|desk', 'wall slide|serratus wall slide', 'Forearms on the wall, slide them up while you push gently into it.'],
  ['wall-angels', 'Wall Angels', 'Shoulders', ['Back'], 'Bodyweight', 'move', 'w', '2x10', 0, 'shoulders|upperback|chest', 'shoulders|neck|desk', 'wall angel|snow angels', 'Back flat on a wall. Slide your arms up and down without losing contact.'],
  ['scap-pushup', 'Scap Push-Ups', 'Chest', ['Shoulders', 'Core'], 'Bodyweight', 'on', 'w', '2x10', 0, 'shoulders|chest', 'shoulders', 'scapular push up|scap pushup|scapular pushups|serratus push up', 'In a plank with straight arms, let your shoulder blades meet, then push them apart.'],
  ['scap-pullup', 'Scap Pull-Ups', 'Back', ['Forearms'], 'Bodyweight', 'on', 'w', '2x8', 0, 'shoulders|upperback', 'shoulders', 'scapular pull up|scap pull up|scap pullups|active hang', 'Hang with straight arms and pull your shoulders down away from your ears.'],
  ['band-er', 'Band External Rotation', 'Shoulders', [], 'Band', 'on', 'w', '2x15', 1, 'shoulders', 'shoulders|elbows', 'external rotation|external rotations|band external rotations|rotator cuff|shoulder external rotation|cable external rotation', 'Elbow pinned to your side, turn your forearm out against the band.'],
  ['band-ir', 'Band Internal Rotation', 'Shoulders', ['Chest'], 'Band', 'on', 'w', '2x15', 1, 'shoulders', 'shoulders', 'internal rotation|internal rotations|cable internal rotation', 'Elbow pinned to your side, turn your forearm in across your stomach.'],
  ['side-lying-er', 'Side-Lying External Rotation', 'Shoulders', [], 'Dumbbell', 'on', 'w', '2x12', 1, 'shoulders', 'shoulders', 'side lying external rotation|lying external rotation|db external rotation', 'On your side, elbow on your ribs, lift a very light dumbbell to level.'],
  ['ytw', 'Y-T-W Raises', 'Shoulders', ['Back'], 'Bodyweight', 'on', 'w', '1x8', 0, 'shoulders|upperback', 'shoulders|neck|desk', 'ytw|y t w|ytws|prone t raise', 'Face down, thumbs up, lift your arms into a Y, then a T, then a W.'],
  ['band-face-pull', 'Band Face Pull', 'Shoulders', ['Back'], 'Band', 'on', 'w', '2x15', 0, 'shoulders|upperback', 'shoulders|neck|desk', 'banded face pull|band face pulls', 'Pull the band to your forehead and finish with your knuckles pointing back.'],
  ['kb-halo', 'Kettlebell Halo', 'Shoulders', ['Core'], 'Kettlebell', 'move', 'w', '2x6', 1, 'shoulders|core', '', 'halo|halos|kettlebell halos|plate halo', 'Circle a light weight around your head, close to your ears, ribs down.'],
  ['cross-body-stretch', 'Cross-Body Shoulder Stretch', 'Shoulders', ['Back'], 'Bodyweight', 'stretch', 'c', '30s', 1, 'shoulders', 'shoulders', 'cross body stretch|rear delt stretch|posterior shoulder stretch|shoulder stretch', 'Pull one arm across your chest and keep that shoulder down.'],
  ['sleeper-stretch', 'Sleeper Stretch', 'Shoulders', [], 'Bodyweight', 'stretch', 'c', '30s', 1, 'shoulders', 'shoulders', 'sleeper', 'On your side, elbow in front of you, press your hand gently to the floor.'],

  // ---------------- UPPER BACK ----------------
  ['open-book', 'Open Books', 'Back', ['Chest'], 'Bodyweight', 'move', 'b', '1x8', 1, 'upperback|chest', 'back|neck|desk', 'open book|side lying rotation|thoracic rotation|t spine rotation|thoracic rotations', 'On your side with knees bent, open your top arm across to the other side.'],
  ['quad-tspine', 'Kneeling Upper-Back Rotation', 'Back', ['Core'], 'Bodyweight', 'move', 'w', '1x8', 1, 'upperback', 'shoulders|desk', 'quadruped thoracic rotation|quadruped t spine rotation|t spine opener', 'On all fours, hand behind your head, turn that elbow down and then up.'],
  ['thread-needle', 'Thread the Needle', 'Back', ['Shoulders'], 'Bodyweight', 'stretch', 'b', '30s', 1, 'upperback|shoulders', 'neck|shoulders|desk', 'thread the needle stretch', 'On all fours, slide one arm under your chest and rest on that shoulder.'],
  ['roller-extension', 'Foam Roller Back Extension', 'Back', [], 'Foam Roller', 'move', 'w', '1x8', 0, 'upperback', 'neck|shoulders|desk', 'thoracic extension|t spine extension|foam roller thoracic extension', 'Roller across your upper back, hands behind your head, lean back over it.'],
  ['prone-cobra', 'Prone Cobra Hold', 'Back', ['Shoulders'], 'Bodyweight', 'on', 'w', '2x20s', 0, 'upperback|lowback', 'neck|desk', 'prone cobra', 'Face down, lift your chest a little, thumbs out, shoulder blades squeezed.'],
  ['kneeling-lat', 'Kneeling Lat Stretch', 'Back', ['Triceps'], 'Bodyweight', 'stretch', 'b', '30s', 0, 'upperback|shoulders', 'shoulders|desk', 'bench lat stretch|prayer lat stretch|lat stretch', 'Elbows on a bench, sit your hips back and let your chest sink.'],
  ['doorway-lat', 'Standing Lat Stretch', 'Back', [], 'Bodyweight', 'stretch', 'c', '30s', 1, 'upperback', 'back', 'doorway lat stretch|side lat stretch|rack lat stretch', 'Hold a post with one hand and sit your hips back and away from it.'],
  ['band-lat', 'Band Lat Stretch', 'Back', ['Shoulders'], 'Band', 'stretch', 'b', '30s', 1, 'upperback|shoulders', 'shoulders', 'banded lat stretch|banded shoulder distraction', 'Loop a band overhead, hold it, and sink back until your side lengthens.'],
  ['upper-back-hug', 'Upper-Back Hug Stretch', 'Back', ['Shoulders'], 'Bodyweight', 'stretch', 'c', '30s', 0, 'upperback|neck', 'neck|desk', 'rhomboid stretch|upper back stretch|hug stretch', 'Clasp your hands in front and push them away as you round your upper back.'],

  // ---------------- CHEST ----------------
  ['doorway-pec', 'Doorway Pec Stretch', 'Chest', ['Shoulders'], 'Bodyweight', 'stretch', 'b', '45s', 1, 'chest|shoulders', 'shoulders|neck|desk', 'doorway stretch|pec stretch|chest stretch|door chest stretch|corner stretch', 'Forearm on the frame, elbow at shoulder height, step through and turn away.'],
  ['lying-pec', 'Lying Pec Stretch', 'Chest', ['Shoulders'], 'Bodyweight', 'stretch', 'c', '40s', 1, 'chest|shoulders', 'desk', 'floor pec stretch|prone pec stretch', 'Face down with one arm out, roll your body away from that arm.'],
  ['clasp-stretch', 'Hands-Behind-Back Stretch', 'Chest', ['Shoulders', 'Biceps'], 'Bodyweight', 'stretch', 'b', '30s', 0, 'chest|shoulders|arms', 'neck|desk', 'chest opener|hands behind back|clasped hands stretch', 'Lace your fingers behind you, straighten your arms and lift them a little.'],
  ['roller-chest', 'Foam Roller Chest Opener', 'Chest', ['Shoulders'], 'Foam Roller', 'stretch', 'b', '1m', 0, 'chest|upperback', 'neck|desk', 'foam roller chest stretch|snow angel on roller', 'Lie along the roller, arms out to the sides, and breathe into your chest.'],

  // ---------------- ARMS AND WRISTS ----------------
  ['wrist-circles', 'Wrist Circles', 'Forearms', [], 'Bodyweight', 'move', 'w', '1x10', 1, 'arms', 'elbows|desk', 'wrist rolls|wrist rotations', 'Slow, full circles both ways.'],
  ['wrist-rocks', 'Wrist Rocks', 'Forearms', [], 'Bodyweight', 'move', 'w', '1x12', 0, 'arms', 'elbows', 'wrist rockers|wrist mobility|kneeling wrist rocks', 'On all fours, palms flat, rock gently forward and back over your hands.'],
  ['wrist-flexor', 'Wrist Flexor Stretch', 'Forearms', [], 'Bodyweight', 'stretch', 'b', '30s', 1, 'arms', 'elbows|desk', 'forearm stretch|palm up wrist stretch', 'Arm straight, palm up, pull your fingers back toward you.'],
  ['wrist-extensor', 'Wrist Extensor Stretch', 'Forearms', [], 'Bodyweight', 'stretch', 'b', '30s', 1, 'arms', 'elbows|desk', 'palm down wrist stretch|tennis elbow stretch', 'Arm straight, palm down, pull the back of your hand toward you.'],
  ['finger-extensions', 'Band Finger Extensions', 'Forearms', [], 'Band', 'on', 'b', '2x20', 1, 'arms', 'elbows', 'finger openers|rubber band finger extension', 'Rubber band around your fingers, spread them wide, close slowly.'],
  ['slow-wrist-lower', 'Slow Wrist Lowers', 'Forearms', [], 'Dumbbell', 'on', 'b', '2x12', 1, 'arms', 'elbows', 'eccentric wrist extension|wrist eccentrics', 'Palm down with a light dumbbell. Help it up, then lower for four seconds.'],
  ['tri-stretch', 'Overhead Triceps Stretch', 'Triceps', ['Back'], 'Bodyweight', 'stretch', 'c', '30s', 1, 'arms|shoulders', 'elbows', 'triceps stretch|tricep stretch|overhead tricep stretch', 'Hand down between your shoulder blades, ease the elbow back with the other hand.'],
  ['biceps-stretch', 'Wall Biceps Stretch', 'Biceps', ['Chest', 'Forearms'], 'Bodyweight', 'stretch', 'c', '30s', 1, 'arms|chest', 'elbows', 'biceps stretch|bicep stretch|wall bicep stretch', 'Palm on a wall behind you, arm straight, and turn your body away.'],

  // ---------------- CORE ----------------
  ['shoulder-taps', 'Plank Shoulder Taps', 'Core', ['Shoulders'], 'Bodyweight', 'on', 'b', '2x20', 0, 'core|shoulders', '', 'shoulder taps|plank taps|plank shoulder tap', 'In a high plank, tap each shoulder without letting your hips sway.'],
  ['bear-hold', 'Bear Plank Hold', 'Core', ['Quads', 'Shoulders'], 'Bodyweight', 'on', 'w', '2x20s', 0, 'core', 'back', 'bear plank|bear hold', 'On all fours, lift your knees an inch and keep your back flat.'],
  ['flutter-kicks', 'Flutter Kicks', 'Core', [], 'Bodyweight', 'on', 'b', '2x30s', 0, 'core', '', 'flutter kick|scissor kicks', 'Lower back pressed down, small fast kicks with straight legs.'],
  ['heel-taps', 'Heel Taps', 'Core', [], 'Bodyweight', 'on', 'b', '2x20', 0, 'core', '', 'heel touches|heel touch|penguin crunch|alternating heel touches', 'On your back, knees bent, reach side to side and tap your heels.'],
  ['toe-touches', 'Lying Toe Touches', 'Core', [], 'Bodyweight', 'on', 'b', '2x15', 0, 'core', '', 'toe touch crunch|toe touches|lying toe touch', 'Legs straight up, reach for your toes and lower slowly.'],
  ['plank-jacks', 'Plank Jacks', 'Core', ['Shoulders', 'Calves'], 'Bodyweight', 'on', 'b', '2x30s', 0, 'core|full', '', 'plank jack', 'Hold a plank and hop your feet out and in.'],
  ['curl-up', 'McGill Curl-Up', 'Core', [], 'Bodyweight', 'on', 'w', '2x8', 0, 'core|lowback', 'back', 'mcgill curl up|modified curl up', 'One knee bent, hands under your lower back, lift just your head and shoulders.'],
  ['breathing-360', 'Deep Belly Breathing', 'Core', [], 'Bodyweight', 'stretch', 'b', '1m', 0, 'core|full', 'back|neck|desk', 'diaphragmatic breathing|belly breathing|box breathing|breathing drill|90 90 breathing', 'In through your nose until your ribs widen, then a long, slow breath out.'],

  // ---------------- LOWER BACK ----------------
  ['cat-cow', 'Cat-Cow', 'Back', ['Core'], 'Bodyweight', 'move', 'b', '1x10', 0, 'lowback|upperback', 'back|neck|desk', 'cat cow|cat camel|cat cows|cat and cow', 'On all fours, round your back up to the ceiling, then let it sink.'],
  ['bird-dog', 'Bird Dog', 'Core', ['Back', HG], 'Bodyweight', 'on', 'w', '2x8', 1, 'core|lowback|glutes', 'back', 'bird dogs|birddog|quadruped arm leg raise', 'On all fours, reach the opposite arm and leg long. Hold for a breath.'],
  ['pelvic-tilt', 'Pelvic Tilts', 'Core', ['Back'], 'Bodyweight', 'move', 'b', '1x12', 0, 'lowback|core', 'back', 'pelvic tilt|posterior pelvic tilt', 'On your back with knees bent, press your lower back into the floor, then let go.'],
  ['knee-rocks', 'Lying Knee Rocks', 'Core', ['Back'], 'Bodyweight', 'move', 'b', '1x10', 1, 'lowback|hips', 'back|hips', 'lower trunk rotation|lower trunk rotations|windshield wipers|knee drops', 'On your back with knees bent, let both knees fall slowly side to side.'],
  ['childs-pose', 'Child’s Pose', 'Back', [HG], 'Bodyweight', 'stretch', 'b', '45s', 0, 'lowback|upperback|hips', 'back|desk', 'childs pose|child pose|prayer stretch', 'Knees wide, sit back on your heels and reach your arms long.'],
  ['childs-pose-side', 'Side-Reach Child’s Pose', 'Back', [], 'Bodyweight', 'stretch', 'c', '30s', 1, 'lowback|upperback', 'back', 'childs pose side reach|side childs pose|ql stretch', 'From child’s pose, walk both hands over to one side.'],
  ['press-up-ext', 'Cobra Press-Up', 'Core', ['Back'], 'Bodyweight', 'move', 'b', '1x10', 0, 'lowback|core', 'back|desk', 'mckenzie press up|cobra|cobra stretch|cobra pose|prone press up|up dog', 'Face down, press your chest up and leave your hips on the floor.'],
  ['sphinx', 'Sphinx Stretch', 'Core', ['Back'], 'Bodyweight', 'stretch', 'c', '45s', 0, 'lowback|core', 'back|desk', 'sphinx pose', 'Prop yourself on your forearms and let your lower back relax.'],
  ['knees-to-chest', 'Knees to Chest', 'Back', [HG], 'Bodyweight', 'stretch', 'c', '30s', 0, 'lowback|glutes', 'back', 'knee to chest|knee hug|double knee to chest', 'On your back, hug both knees in and rock a little.'],
  ['supine-twist', 'Lying Spinal Twist', 'Back', [HG], 'Bodyweight', 'stretch', 'c', '40s', 1, 'lowback|glutes|chest', 'back|hips|desk', 'supine twist|spinal twist|lying twist|supine spinal twist', 'On your back, drop one knee across you and look the other way.'],
  ['seated-twist', 'Seated Spinal Twist', 'Back', [HG], 'Bodyweight', 'stretch', 'c', '30s', 1, 'lowback|upperback|glutes', 'back|desk', 'seated spinal rotation', 'Sit tall, cross one foot over, and turn toward the raised knee.'],
  ['side-bend', 'Standing Side Bend', 'Core', ['Back'], 'Bodyweight', 'stretch', 'b', '20s', 1, 'lowback|core|upperback', 'back|desk', 'side bend stretch|side stretch|oblique stretch|standing side stretch', 'One arm overhead, lean away from it without twisting.'],

  // ---------------- HIPS ----------------
  ['leg-swings', 'Leg Swings', HG, ['Quads'], 'Bodyweight', 'move', 'w', '1x12', 1, 'hips|hams|quads', 'hips', 'leg swing|front to back leg swings|forward leg swings', 'Hold something, swing one leg forward and back, a bit higher each time.'],
  ['side-leg-swings', 'Side-to-Side Leg Swings', HG, [], 'Bodyweight', 'move', 'w', '1x12', 1, 'hips', 'hips', 'lateral leg swings|side leg swings', 'Hold something and swing one leg across you and out to the side.'],
  ['hip-circles', 'Standing Hip Circles', HG, ['Core'], 'Bodyweight', 'move', 'w', '1x10', 1, 'hips|lowback', 'hips|back|desk', 'hip circle|hip openers|open the gate', 'Lift one knee, open it out to the side, and circle it back down.'],
  ['quad-hip-circles', 'Kneeling Hip Circles', HG, ['Core'], 'Bodyweight', 'move', 'w', '1x8', 1, 'hips|glutes', 'hips|back', 'hip cars|quadruped hip circles|controlled hip circles', 'On all fours, draw the biggest slow circle you can with one knee.'],
  ['fire-hydrant', 'Fire Hydrants', HG, ['Core'], 'Bodyweight', 'on', 'w', '2x12', 1, 'hips|glutes', 'hips|knees|back', 'fire hydrant|quadruped hip abduction', 'On all fours, lift one bent knee out to the side without leaning.'],
  ['hip-switch', '90/90 Hip Switches', HG, ['Core'], 'Bodyweight', 'move', 'w', '1x8', 1, 'hips', 'hips|back|desk', '90 90 hip switch|90/90|90 90|shin box|hip switches|90 90 switches', 'Sit with both knees bent to one side, then turn them over to the other.'],
  ['stretch-9090', '90/90 Stretch', HG, [], 'Bodyweight', 'stretch', 'c', '45s', 1, 'hips|glutes', 'hips|back', '90 90 stretch|90 90 hip stretch', 'Front and back leg both at 90 degrees. Lean over your front shin, back flat.'],
  ['hip-flexor', 'Half-Kneeling Hip Flexor Stretch', 'Quads', ['Core'], 'Bodyweight', 'stretch', 'b', '40s', 1, 'hips|quads', 'hips|back|knees|desk', 'hip flexor stretch|kneeling hip flexor stretch|lunge stretch|hip flexor|low lunge', 'One knee down, squeeze that glute, and shift forward without arching.'],
  ['couch-stretch', 'Couch Stretch', 'Quads', [], 'Bodyweight', 'stretch', 'c', '45s', 1, 'quads|hips', 'hips|knees|desk', 'couch|wall quad stretch', 'Back shin up a wall or bench, other foot forward, chest tall.'],
  ['pigeon', 'Pigeon Stretch', HG, [], 'Bodyweight', 'stretch', 'c', '45s', 1, 'hips|glutes', 'hips|back', 'pigeon pose|pigeon', 'Front shin across you, back leg long, and fold over your front leg.'],
  ['figure-4', 'Figure-4 Stretch', HG, [], 'Bodyweight', 'stretch', 'c', '40s', 1, 'glutes|hips', 'back|hips|knees|desk', 'figure four|figure 4|lying glute stretch|piriformis stretch|glute stretch|supine figure 4', 'On your back, ankle over the other knee, pull that thigh toward you.'],
  ['butterfly', 'Butterfly Stretch', HG, [], 'Bodyweight', 'stretch', 'c', '45s', 0, 'hips', 'hips', 'groin stretch|seated groin stretch|adductor stretch', 'Soles of your feet together, sit tall, and let your knees drop.'],
  ['frog-stretch', 'Frog Stretch', HG, [], 'Bodyweight', 'stretch', 'b', '45s', 0, 'hips', 'hips', 'frog pose|frog', 'On all fours, slide your knees wide and sit your hips back.'],
  ['happy-baby', 'Happy Baby', HG, ['Back'], 'Bodyweight', 'stretch', 'c', '45s', 0, 'hips|lowback', 'back|hips', 'happy baby pose', 'On your back, hold your feet and draw your knees down beside your ribs.'],
  ['adductor-rock', 'Adductor Rock-Backs', HG, [], 'Bodyweight', 'move', 'w', '1x10', 1, 'hips', 'hips|knees', 'adductor rock back|adductor rockbacks|kneeling adductor stretch', 'On all fours with one leg straight out to the side, rock your hips back.'],
  ['deep-squat-hold', 'Deep Squat Hold', 'Quads', [HG, 'Calves'], 'Bodyweight', 'stretch', 'b', '45s', 0, 'hips|calves|lowback', 'hips|back|desk', 'squat hold|deep squat|asian squat|bodyweight squat hold|goblet squat hold|malasana', 'Sink all the way down, heels flat, and nudge your knees out with your elbows.'],
  ['cossack', 'Cossack Squat', 'Quads', [HG], 'Bodyweight', 'move', 'w', '2x6', 1, 'hips|quads', 'hips', 'cossack squats|cossack', 'Wide stance, sink over one leg and keep the other straight.'],
  ['lateral-lunge', 'Side Lunge', 'Quads', [HG], 'Bodyweight', 'move', 'w', '1x8', 1, 'hips|quads', '', 'lateral lunge|lateral lunges|side lunges', 'Step wide, sit back over that leg, and push back to the middle.'],
  ['knee-hugs', 'Walking Knee Hugs', HG, ['Calves'], 'Bodyweight', 'move', 'w', '1x8', 1, 'hips|glutes', 'back', 'knee hugs|walking knee hug|knee hug walk', 'Every step, hug a knee to your chest and rise onto your toes.'],
  ['hip-airplane', 'Hip Airplanes', HG, ['Core'], 'Bodyweight', 'on', 'w', '1x5', 1, 'hips|glutes', 'hips|back', 'hip airplane|airplanes', 'Balance on one leg, hinge forward, and turn your hips open and closed.'],

  // ---------------- GLUTES ----------------
  ['bw-glute-bridge', 'Bodyweight Glute Bridge', HG, ['Core'], 'Bodyweight', 'on', 'w', '2x15', 0, 'glutes|hips|lowback', 'back|knees|hips|desk', 'floor bridge|floor glute bridge|bodyweight bridge|bodyweight glute bridges|bridge hold', 'On your back, push through your heels and squeeze your glutes at the top.'],
  ['bridge-march', 'Glute Bridge March', HG, ['Core'], 'Bodyweight', 'on', 'w', '2x8', 1, 'glutes|core', 'back', 'marching bridge|glute bridge marches', 'Hold a bridge and lift one knee at a time without dropping your hips.'],
  ['clamshell', 'Clamshells', HG, [], 'Band', 'on', 'w', '2x15', 1, 'glutes|hips', 'knees|hips|back', 'clamshell|clams|banded clamshell|banded clamshells', 'On your side with knees bent, open the top knee and keep your feet together.'],
  ['band-walk', 'Lateral Band Walks', HG, ['Quads'], 'Band', 'on', 'w', '2x12', 1, 'glutes|hips', 'knees|hips', 'band walk|banded side steps|lateral band walk|crab walks|banded lateral walk|x band walk', 'Band above your knees, stay low, and step sideways without your knees caving.'],
  ['monster-walk', 'Monster Walks', HG, ['Quads'], 'Band', 'on', 'w', '2x12', 0, 'glutes|hips', 'knees|hips', 'monster walk|banded monster walk', 'Band above your knees, walk forward and back with wide, low steps.'],
  ['donkey-kick', 'Donkey Kicks', HG, ['Core'], 'Bodyweight', 'on', 'w', '2x12', 1, 'glutes', 'back', 'quadruped hip extension', 'On all fours, push one heel to the ceiling with your knee bent.'],
  ['side-leg-raise', 'Side-Lying Leg Raise', HG, [], 'Bodyweight', 'on', 'w', '2x15', 1, 'glutes|hips', 'knees|hips', 'side lying leg raises|side leg raise|lying hip abduction', 'On your side, lift your top leg with your toes pointing slightly down.'],
  ['hinge-drill', 'Hip Hinge Drill', HG, ['Back'], 'Bodyweight', 'move', 'w', '1x10', 0, 'glutes|hams|lowback', 'back', 'hip hinge|dowel hinge|bodyweight good morning|wall hinge', 'Push your hips back to a wall behind you, back flat, knees soft.'],

  // ---------------- QUADS AND KNEES ----------------
  ['bw-squat', 'Bodyweight Squat', 'Quads', [HG], 'Bodyweight', 'move', 'w', '2x12', 0, 'quads|hips|glutes', '', 'air squat|air squats|bodyweight squats|bw squat|bw squats', 'Feet about shoulder width, sit down between your hips, and stand tall.'],
  ['bw-lunge', 'Bodyweight Lunge', 'Quads', [HG], 'Bodyweight', 'move', 'w', '1x10', 1, 'quads|glutes|hips', '', 'bodyweight lunges|bw lunge|bw lunges|bodyweight reverse lunge', 'Long step, back knee toward the floor, then push through your front heel.'],
  ['split-squat-hold', 'Split Squat Hold', 'Quads', [HG], 'Bodyweight', 'on', 'w', '2x20s', 1, 'quads|hips', 'knees', 'split squat iso|split squat iso hold|lunge hold|isometric split squat', 'Hold the bottom of a split squat, front shin close to straight up.'],
  ['tke', 'Banded Knee Extension', 'Quads', [], 'Band', 'on', 'w', '2x15', 1, 'quads', 'knees', 'tke|terminal knee extension|tkes|terminal knee extensions', 'Band behind your knee, start with it soft, and lock it straight.'],
  ['backward-walk', 'Backward Walk', 'Quads', ['Calves'], 'Cardio', 'cardio', 'w', '3m', 0, 'quads|calves', 'knees|shins', 'backwards walk|reverse walk|retro walk|backward treadmill walk|walking backwards', 'Walk backward toe to heel, slowly. Treadmills work well switched off.'],
  ['step-down', 'Slow Step-Downs', 'Quads', [HG], 'Bodyweight', 'on', 'w', '2x8', 1, 'quads|glutes', 'knees', 'step down|step downs|eccentric step down|heel taps off a step|poliquin step up', 'Stand on a low step and take three seconds to touch the other heel down.'],
  ['straight-leg-raise', 'Straight-Leg Raise', 'Quads', ['Core'], 'Bodyweight', 'on', 'w', '2x12', 1, 'quads|hips', 'knees|back', 'slr|straight leg raises', 'On your back, tighten your thigh and lift the straight leg to knee height.'],
  ['quad-stretch', 'Standing Quad Stretch', 'Quads', [], 'Bodyweight', 'stretch', 'b', '30s', 1, 'quads', 'knees', 'quad stretch|standing quadriceps stretch|quad pull', 'Heel to your glute, knees side by side, and tuck your hips under.'],
  ['side-quad-stretch', 'Side-Lying Quad Stretch', 'Quads', [], 'Bodyweight', 'stretch', 'c', '40s', 1, 'quads', 'knees|back', 'lying quad stretch', 'On your side, pull your top heel back and push that hip forward.'],
  ['quad-pulls', 'Walking Quad Pulls', 'Quads', ['Calves'], 'Bodyweight', 'move', 'w', '1x8', 1, 'quads', '', 'walking quad stretch|quad pull walk', 'Every step, pull a heel up behind you and reach the other arm up.'],
  ['knee-circles', 'Knee Circles', 'Quads', ['Calves'], 'Bodyweight', 'move', 'w', '1x10', 1, 'quads|calves', 'knees', 'knee rolls|knee rotations', 'Hands on your knees, feet together, and draw small, easy circles.'],

  // ---------------- HAMSTRINGS ----------------
  ['toy-soldiers', 'Straight-Leg Kicks', HG, ['Quads'], 'Bodyweight', 'move', 'w', '1x10', 1, 'hams|hips', '', 'toy soldiers|frankensteins|frankenstein kicks|frankenstein walk|leg kicks|straight leg march', 'Walk and kick a straight leg up to the opposite hand, chest tall.'],
  ['ham-sweeps', 'Hamstring Scoops', HG, ['Calves'], 'Bodyweight', 'move', 'w', '1x8', 1, 'hams|calves', '', 'hamstring sweeps|scoops|hamstring sweep', 'One heel forward, sweep both hands down past your toes and up.'],
  ['ham-walkout', 'Hamstring Walkouts', HG, ['Core'], 'Bodyweight', 'on', 'w', '2x6', 0, 'hams|glutes', 'knees', 'hamstring walkout|bridge walkouts', 'From a bridge, walk your heels out in small steps, then back in.'],
  ['toe-touch', 'Standing Toe Touch', HG, ['Back', 'Calves'], 'Bodyweight', 'stretch', 'b', '30s', 0, 'hams|lowback', 'back', 'standing forward fold|forward fold|standing hamstring stretch|hamstring stretch|ragdoll', 'Soft knees, fold from your hips, and let your head hang.'],
  ['seated-ham', 'Seated Hamstring Stretch', HG, ['Calves'], 'Bodyweight', 'stretch', 'c', '40s', 1, 'hams', 'back|knees', 'seated forward fold|seated toe touch|single leg hamstring stretch|hurdler stretch', 'One leg straight, the other tucked in, and reach with a flat back.'],
  ['strap-ham', 'Lying Hamstring Stretch', HG, ['Calves'], 'Bodyweight', 'stretch', 'c', '40s', 1, 'hams', 'back|knees', 'strap hamstring stretch|supine hamstring stretch|band hamstring stretch', 'On your back, loop a strap around your foot and raise the straight leg.'],
  ['straddle', 'Seated Straddle Stretch', HG, ['Back'], 'Bodyweight', 'stretch', 'c', '45s', 0, 'hams|hips', 'hips', 'straddle stretch|pancake stretch|wide leg forward fold|straddle', 'Legs wide, toes up, and walk your hands forward.'],
  ['down-dog', 'Downward Dog', HG, ['Calves', 'Shoulders'], 'Bodyweight', 'stretch', 'b', '30s', 0, 'hams|calves|shoulders', 'desk', 'downward dog|downward facing dog|down dog|pedal the dog', 'Hips high, push the floor away, and pedal your heels down one at a time.'],

  // ---------------- CALVES, ANKLES AND FEET ----------------
  ['ankle-circles', 'Ankle Circles', 'Calves', [], 'Bodyweight', 'move', 'b', '1x10', 1, 'calves', 'shins', 'ankle rolls|ankle rotations', 'Draw slow circles with your toes, both ways.'],
  ['ankle-rocks', 'Knee-to-Wall Ankle Rocks', 'Calves', [], 'Bodyweight', 'move', 'w', '1x12', 1, 'calves', 'shins|knees', 'ankle rocks|ankle mobility|knee to wall|ankle dorsiflexion|ankle rockers', 'Heel flat, drive your knee over your toes to touch the wall.'],
  ['bw-calf-raise', 'Bodyweight Calf Raise', 'Calves', [], 'Bodyweight', 'on', 'w', '2x15', 0, 'calves', 'shins|knees', 'bodyweight calf raises|heel raises|heel raise|standing heel raise', 'Rise up over your big toe, pause, and take your time coming down.'],
  ['heel-drops', 'Slow Heel Drops', 'Calves', [], 'Bodyweight', 'on', 'b', '2x12', 1, 'calves', 'shins', 'eccentric heel drops|eccentric calf raise|achilles drops|alfredson', 'Up on two feet on a step, down on one for three seconds, below the edge.'],
  ['pogos', 'Pogo Hops', 'Calves', ['Quads'], 'Bodyweight', 'on', 'w', '2x20', 0, 'calves', '', 'pogo jumps|pogos|ankle hops', 'Quick, springy hops with nearly straight knees.'],
  ['heel-walks', 'Heel Walks', 'Calves', [], 'Bodyweight', 'on', 'w', '1x30s', 0, 'calves', 'shins', 'heel walk|walking on heels', 'Walk on your heels with your toes pulled up.'],
  ['toe-walks', 'Toe Walks', 'Calves', [], 'Bodyweight', 'on', 'w', '1x30s', 0, 'calves', 'shins', 'toe walk|walking on toes|tip toe walk', 'Walk tall on the balls of your feet.'],
  ['wall-calf', 'Wall Calf Stretch', 'Calves', [], 'Bodyweight', 'stretch', 'b', '30s', 1, 'calves', 'shins|knees', 'calf stretch|gastroc stretch|standing calf stretch|runners stretch', 'Back leg straight, heel down, and lean your hips toward the wall.'],
  ['soleus-stretch', 'Bent-Knee Calf Stretch', 'Calves', [], 'Bodyweight', 'stretch', 'c', '30s', 1, 'calves', 'shins', 'soleus stretch|deep calf stretch|achilles stretch', 'Hands on a wall, one foot back. Bend that knee and keep its heel down.'],
  ['shin-stretch', 'Kneeling Shin Stretch', 'Calves', ['Quads'], 'Bodyweight', 'stretch', 'c', '30s', 0, 'calves', 'shins', 'shin stretch|tibialis stretch|kneeling ankle stretch', 'Kneel with the tops of your feet flat and sit back gently.'],
  ['ankle-band', 'Banded Ankle Turns', 'Calves', [], 'Band', 'on', 'w', '2x15', 1, 'calves', 'shins', 'ankle eversion|ankle inversion|banded ankle eversion|ankle strengthening', 'Band around your foot, turn it out against the pull, then in.'],
  ['single-leg-balance', 'Single-Leg Balance', 'Calves', [HG, 'Core'], 'Bodyweight', 'on', 'b', '30s', 1, 'calves|hips', 'shins|knees', 'one leg stand|balance drill|single leg stand', 'Stand on one leg, knee soft. Close your eyes when it gets easy.'],
  ['foot-roll', 'Foot Ball Roll', 'Calves', [], 'Foam Roller', 'roll', 'b', '1m', 1, 'calves', 'shins', 'plantar fascia roll|foot massage|lacrosse ball foot roll|arch roll', 'Roll a small ball under your arch, from heel to toes.'],
  ['legs-up-wall', 'Legs Up the Wall', HG, [], 'Bodyweight', 'stretch', 'c', '2m', 0, 'hams|lowback|full', 'back|shins', 'legs up wall|legs up the wall pose', 'Hips near a wall, legs resting up it, and breathe slowly.'],

  // ---------------- FOAM ROLLING ----------------
  ['roll-quads', 'Foam Roll Quads', 'Quads', [], 'Foam Roller', 'roll', 'b', '1m', 1, 'quads', 'knees', 'foam roll quad|quad foam roll|roll out quads', 'Face down on the roller, hip to just above the knee. Pause on tight spots.'],
  ['roll-hams', 'Foam Roll Hamstrings', HG, [], 'Foam Roller', 'roll', 'b', '1m', 1, 'hams', 'knees|back', 'hamstring foam roll|roll out hamstrings', 'Sit with the roller under your thigh and roll from glute to knee.'],
  ['roll-glutes', 'Foam Roll Glutes', HG, [], 'Foam Roller', 'roll', 'b', '1m', 1, 'glutes|hips', 'back|hips', 'glute foam roll|lacrosse ball glutes|roll out glutes', 'Sit on the roller, ankle over the other knee, and lean into that side.'],
  ['roll-calves', 'Foam Roll Calves', 'Calves', [], 'Foam Roller', 'roll', 'b', '1m', 1, 'calves', 'shins', 'calf foam roll|roll out calves', 'Roller under your calf, other leg on top, and turn your foot in and out.'],
  ['roll-upper-back', 'Foam Roll Upper Back', 'Back', [], 'Foam Roller', 'roll', 'b', '1m', 0, 'upperback', 'neck|shoulders|desk', 'upper back foam roll|roll out back|foam roll back|foam rolling back', 'Hug yourself, hips off the floor, and roll from mid-back to shoulders.'],
  ['roll-lats', 'Foam Roll Lats', 'Back', [], 'Foam Roller', 'roll', 'b', '1m', 1, 'upperback|shoulders', 'shoulders', 'lat foam roll|roll out lats', 'On your side with one arm overhead, roll from armpit to mid-ribs.'],
  ['roll-it-band', 'Foam Roll Outer Thigh', 'Quads', [HG], 'Foam Roller', 'roll', 'b', '1m', 1, 'quads|hips', 'knees|hips', 'it band foam roll|foam roll it band|it band|itb roll', 'On your side, roll from hip to just above the knee, easy on the pressure.'],
  ['roll-adductors', 'Foam Roll Inner Thigh', HG, [], 'Foam Roller', 'roll', 'b', '1m', 1, 'hips', 'hips|knees', 'adductor foam roll|foam roll adductors|groin foam roll', 'Face down, roller along your inner thigh, and roll in short strokes.'],
  ['roll-pecs', 'Ball Roll Pecs', 'Chest', [], 'Foam Roller', 'roll', 'b', '1m', 1, 'chest|shoulders', 'shoulders|desk', 'lacrosse ball pec|pec release|pec ball roll', 'Pin a small ball between your chest and a wall and move slowly around it.'],
];

const splits = (s) => (s ? s.split('|') : []);
const doseOf = (d) => {
  const m = d.match(/^(?:(\d+)x)?(\d+)(s|m)?$/);
  const n = Number(m[2]);
  return m[3] ? { sets: Number(m[1] || 1), secs: m[3] === 'm' ? n * 60 : n } : { sets: Number(m[1] || 1), reps: String(n) };
};
const WHEN = { w: ['warmup'], c: ['cooldown'], b: ['warmup', 'cooldown'] };

export const PREP_LIBRARY = ROWS.map(([id, name, muscle, helpers, equipment, kind, when, dose, sides, areas, sore, aliases, how]) => ({
  id,
  name,
  muscle,
  helpers,
  equipment,
  pattern: `prep-${kind}`,
  compound: false,
  aliases: splits(aliases),
  prepOnly: true, // (not a lift: no records, and Marcus doesn't push it)
  prep: { kind, when: WHEN[when], ...doseOf(dose), sides: Boolean(sides), areas: splits(areas), sore: splits(sore), how },
}));

// Lifts that have always been here and get used the same way: [kind, when, dose, sides, areas, sore spots]
const TAGGED = {
  'band-pull-apart': ['on', 'w', '2x15', 0, 'shoulders|upperback', 'shoulders|neck|desk'],
  'dead-hang': ['stretch', 'b', '2x20s', 0, 'shoulders|upperback', 'shoulders|back'],
  'dead-bug': ['on', 'w', '2x10', 0, 'core|lowback', 'back'],
  superman: ['on', 'w', '2x20s', 0, 'lowback|glutes', 'back'],
  plank: ['on', 'b', '2x30s', 0, 'core', 'back'],
  'side-plank': ['on', 'b', '1x30s', 1, 'core|lowback', 'back'],
  'hollow-hold': ['on', 'b', '2x20s', 0, 'core', ''],
  'mountain-climbers': ['cardio', 'w', '2x30s', 0, 'core|full', ''],
  'pallof-press': ['on', 'w', '2x10', 1, 'core', 'back'],
  'frog-pump': ['on', 'w', '2x15', 0, 'glutes|hips', 'hips'],
  'wall-sit': ['on', 'w', '2x30s', 0, 'quads', 'knees'],
  'spanish-squat': ['on', 'w', '2x30s', 0, 'quads', 'knees'],
  'tibialis-raise': ['on', 'w', '2x15', 0, 'calves', 'shins|knees'],
  'incline-pushups': ['on', 'w', '2x10', 0, 'chest|shoulders', 'shoulders'],
};
export const PREP_TAGS = Object.fromEntries(
  Object.entries(TAGGED).map(([id, [kind, when, dose, sides, areas, sore]]) => [id, { kind, when: WHEN[when], ...doseOf(dose), sides: Boolean(sides), areas: splits(areas), sore: splits(sore) }])
);

export const PREP_COUNT = PREP_LIBRARY.length + Object.keys(PREP_TAGS).length;

// ---------------------------------------------------------------- how they're sorted
export const PREP_NAME = 'Prep & recovery';
export const PREP_KINDS = [
  { id: 'cardio', name: 'Cardio' },
  { id: 'move', name: 'Mobility' },
  { id: 'on', name: 'Activation' },
  { id: 'stretch', name: 'Stretches' },
  { id: 'roll', name: 'Foam rolling' },
];
export const PREP_AREAS = [
  { id: 'full', name: 'Full body' },
  { id: 'neck', name: 'Neck' },
  { id: 'shoulders', name: 'Shoulders' },
  { id: 'chest', name: 'Chest' },
  { id: 'upperback', name: 'Upper back' },
  { id: 'arms', name: 'Arms & wrists' },
  { id: 'core', name: 'Core' },
  { id: 'lowback', name: 'Lower back' },
  { id: 'hips', name: 'Hips' },
  { id: 'glutes', name: 'Glutes' },
  { id: 'quads', name: 'Quads' },
  { id: 'hams', name: 'Hamstrings' },
  { id: 'calves', name: 'Calves & ankles' },
];
export const PREP_SORE = [
  { id: 'knees', name: 'Achy knees' },
  { id: 'back', name: 'Stiff lower back' },
  { id: 'shoulders', name: 'Sore shoulders' },
  { id: 'hips', name: 'Tight hips' },
  { id: 'neck', name: 'Stiff neck' },
  { id: 'elbows', name: 'Elbows & wrists' },
  { id: 'shins', name: 'Shins & ankles' },
  { id: 'desk', name: 'Desk all day' },
];
