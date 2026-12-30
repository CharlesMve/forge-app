// ============================================================================
// EXERCISE LIBRARY: ~250 lifts with the names people actually call them.
// Each row: [id, name, muscle, equipment, movement pattern, aliases ('|' separated)]
// The first 35 ids are the original library and must never change (your history
// points at them).
// ============================================================================

import { HOW_WORDS } from './howWords.js';
import { PREP_LIBRARY, PREP_TAGS } from './prepLibrary.js';

const ROWS = [
  // ---------------- CHEST ----------------
  ['bb-bench', 'Barbell Bench Press', 'Chest', 'Barbell', 'h-press', 'bench|bench press|flat bench|flat barbell bench|bb bench|barbell bench|flat bench press'],
  ['incline-bb-bench', 'Incline Barbell Bench Press', 'Chest', 'Barbell', 'incline-press', 'incline bench|incline press|incline barbell press|incline bb bench'],
  ['cg-bb-bench', 'Close-Grip Barbell Bench Press', 'Triceps', 'Barbell', 'tri-press', 'close grip bench|cgbp|close grip bench press|narrow grip bench'],
  ['db-bench', 'Flat Dumbbell Bench Press', 'Chest', 'Dumbbell', 'h-press', 'db bench|dumbbell bench|dumbbell bench press|flat db press|db press|dumbbell chest press'],
  ['incline-db-bench', 'Incline Dumbbell Press', 'Chest', 'Dumbbell', 'incline-press', 'incline db press|incline dumbbell bench|incline db bench|incline dumbbell bench press'],
  ['weighted-dips', 'Weighted Dips', 'Chest', 'Weighted BW', 'dip', 'weighted dip|weighted chest dips|dips weighted'],
  ['cable-fly', 'Cable Chest Fly', 'Chest', 'Cable', 'fly', 'cable fly|cable flies|cable flyes|cable crossover|crossovers|standing cable fly'],
  ['decline-bb-bench', 'Decline Barbell Bench Press', 'Chest', 'Barbell', 'h-press', 'decline bench|decline press|decline barbell press'],
  ['paused-bench', 'Paused Bench Press', 'Chest', 'Barbell', 'h-press', 'pause bench|competition bench|comp bench'],
  ['larsen-press', 'Larsen Press', 'Chest', 'Barbell', 'h-press', 'feet up bench|larsen bench'],
  ['spoto-press', 'Spoto Press', 'Chest', 'Barbell', 'h-press', 'spoto bench'],
  ['floor-press', 'Barbell Floor Press', 'Chest', 'Barbell', 'h-press', 'floor press|bb floor press'],
  ['decline-db-press', 'Decline Dumbbell Press', 'Chest', 'Dumbbell', 'h-press', 'decline db press|decline dumbbell bench'],
  ['db-floor-press', 'Dumbbell Floor Press', 'Chest', 'Dumbbell', 'h-press', 'db floor press'],
  ['db-squeeze-press', 'Dumbbell Squeeze Press', 'Chest', 'Dumbbell', 'h-press', 'squeeze press|crush press|hex press'],
  ['smith-bench', 'Smith Machine Bench Press', 'Chest', 'Smith Machine', 'h-press', 'smith bench|smith flat bench|smith machine bench'],
  ['smith-incline', 'Smith Machine Incline Press', 'Chest', 'Smith Machine', 'incline-press', 'smith incline|smith incline bench|incline smith press'],
  ['machine-chest-press', 'Machine Chest Press', 'Chest', 'Machine', 'h-press', 'chest press|seated chest press|chest press machine|hammer strength chest press|iso lateral chest press'],
  ['incline-machine-press', 'Incline Machine Press', 'Chest', 'Machine', 'incline-press', 'incline chest press|incline chest press machine|hammer strength incline'],
  ['bw-dips', 'Bodyweight Dips', 'Chest', 'Bodyweight', 'dip', 'dips|dip|chest dips|parallel bar dips'],
  ['assisted-dips', 'Assisted Dip Machine', 'Chest', 'Machine', 'dip', 'assisted dips|assisted dip'],
  ['pushups', 'Push-Ups', 'Chest', 'Bodyweight', 'h-press', 'push up|pushup|pushups|press up|press ups'],
  ['weighted-pushups', 'Weighted Push-Ups', 'Chest', 'Weighted BW', 'h-press', 'weighted push up|plate push ups|banded push ups'],
  ['deficit-pushups', 'Deficit Push-Ups', 'Chest', 'Bodyweight', 'h-press', 'deficit push up'],
  ['incline-pushups', 'Incline Push-Ups', 'Chest', 'Bodyweight', 'h-press', 'incline push up'],
  ['low-high-cable-fly', 'Low-to-High Cable Fly', 'Chest', 'Cable', 'fly', 'low to high fly|low cable fly|upper chest fly|incline cable fly'],
  ['high-low-cable-fly', 'High-to-Low Cable Fly', 'Chest', 'Cable', 'fly', 'high to low fly|decline cable fly|lower chest fly'],
  ['seated-cable-fly', 'Seated Cable Fly', 'Chest', 'Cable', 'fly', 'seated cable crossover'],
  ['db-fly', 'Dumbbell Fly', 'Chest', 'Dumbbell', 'fly', 'db fly|db flyes|dumbbell flies|dumbbell flyes|chest fly|flat fly'],
  ['incline-db-fly', 'Incline Dumbbell Fly', 'Chest', 'Dumbbell', 'fly', 'incline fly|incline db fly|incline flyes'],
  ['pec-deck', 'Pec Deck', 'Chest', 'Machine', 'fly', 'pec dec|machine fly|butterfly|chest fly machine|pec fly'],
  ['svend-press', 'Svend Press', 'Chest', 'Plate', 'fly', 'plate press|plate squeeze'],
  ['guillotine-press', 'Guillotine Press', 'Chest', 'Barbell', 'h-press', 'neck press'],

  // ---------------- BACK ----------------
  ['pendlay-row', 'Pendlay Row', 'Back', 'Barbell', 'row', 'pendlay|dead stop row'],
  ['bb-row', 'Barbell Bent-Over Row', 'Back', 'Barbell', 'row', 'barbell row|bent over row|bb row|bor|bent over barbell row|barbell rows'],
  ['weighted-chinups', 'Weighted Chin-Ups', 'Back', 'Weighted BW', 'v-pull', 'weighted chin up|weighted chinup|weighted chins'],
  ['weighted-pullups', 'Weighted Pull-Ups', 'Back', 'Weighted BW', 'v-pull', 'weighted pull up|weighted pullup|weighted pullups'],
  ['cs-db-row', 'Chest-Supported Dumbbell Row', 'Back', 'Dumbbell', 'row', 'chest supported row|incline db row|incline dumbbell row|chest supported db row|seal db row'],
  ['sa-db-row', 'Single-Arm Dumbbell Row', 'Back', 'Dumbbell', 'row', 'one arm row|db row|dumbbell row|one arm dumbbell row|single arm row|kroc row'],
  ['lat-pulldown', 'Lat Pulldown', 'Back', 'Cable', 'v-pull', 'pulldown|pull down|lat pull down|wide grip pulldown|lat pulldowns|pulldowns'],
  ['yates-row', 'Yates Row', 'Back', 'Barbell', 'row', 'underhand row|reverse grip row|underhand barbell row'],
  ['seal-row', 'Seal Row', 'Back', 'Barbell', 'row', 'bench row|prone row'],
  ['tbar-row', 'T-Bar Row', 'Back', 'Landmine', 'row', 't bar row|tbar|landmine row'],
  ['cs-tbar-row', 'Chest-Supported T-Bar Row', 'Back', 'Machine', 'row', 'chest supported t bar|machine t bar row|incline t bar row'],
  ['meadows-row', 'Meadows Row', 'Back', 'Landmine', 'row', 'meadow row'],
  ['seated-cable-row', 'Seated Cable Row', 'Back', 'Cable', 'row', 'cable row|low row|seated row|v bar row|close grip cable row|cable rows'],
  ['wide-cable-row', 'Wide-Grip Cable Row', 'Back', 'Cable', 'row', 'wide cable row|wide grip seated row'],
  ['sa-cable-row', 'Single-Arm Cable Row', 'Back', 'Cable', 'row', 'one arm cable row'],
  ['machine-row', 'Machine Row', 'Back', 'Machine', 'row', 'hammer strength row|iso lateral row|seated machine row|chest supported machine row|row machine'],
  ['inverted-row', 'Inverted Row', 'Back', 'Bodyweight', 'row', 'australian pull up|body row|bodyweight row|ring row|trx row'],
  ['pullups', 'Pull-Ups', 'Back', 'Bodyweight', 'v-pull', 'pull up|pullup|pull ups|wide grip pull up'],
  ['chinups', 'Chin-Ups', 'Back', 'Bodyweight', 'v-pull', 'chin up|chinup|chins|chin ups'],
  ['neutral-pullups', 'Neutral-Grip Pull-Ups', 'Back', 'Bodyweight', 'v-pull', 'neutral grip pull up|hammer grip pull up|parallel grip pull up'],
  ['assisted-pullups', 'Assisted Pull-Up Machine', 'Back', 'Machine', 'v-pull', 'assisted pull up|assisted pullups|gravitron|assisted chin up'],
  ['cg-pulldown', 'Close-Grip Lat Pulldown', 'Back', 'Cable', 'v-pull', 'close grip pulldown|v bar pulldown|neutral grip pulldown'],
  ['underhand-pulldown', 'Underhand Lat Pulldown', 'Back', 'Cable', 'v-pull', 'reverse grip pulldown|supinated pulldown'],
  ['sa-pulldown', 'Single-Arm Lat Pulldown', 'Back', 'Cable', 'v-pull', 'one arm pulldown|single arm pulldown'],
  ['machine-pulldown', 'Machine Lat Pulldown', 'Back', 'Machine', 'v-pull', 'hammer strength pulldown|iso lateral pulldown|plate loaded pulldown'],
  ['straight-arm-pulldown', 'Straight-Arm Pulldown', 'Back', 'Cable', 'pullover', 'straight arm pushdown|lat pushdown|cable pullover|straight arm lat pulldown'],
  ['db-pullover', 'Dumbbell Pullover', 'Back', 'Dumbbell', 'pullover', 'pullover|db pullover|pull over'],
  ['machine-pullover', 'Machine Pullover', 'Back', 'Machine', 'pullover', 'nautilus pullover'],
  ['rack-pull', 'Rack Pull', 'Back', 'Barbell', 'hinge', 'rack pulls|block pull'],
  ['bb-shrug', 'Barbell Shrug', 'Back', 'Barbell', 'shrug', 'shrug|shrugs|barbell shrugs|trap shrug|traps'],
  ['db-shrug', 'Dumbbell Shrug', 'Back', 'Dumbbell', 'shrug', 'db shrug|dumbbell shrugs'],
  ['kelso-shrug', 'Kelso Shrug', 'Back', 'Dumbbell', 'shrug', 'chest supported shrug'],
  ['hyperextension', 'Back Extension', 'Back', 'Bodyweight', 'back-ext', 'hyperextension|hyperextensions|hypers|45 degree back extension|roman chair|lower back extension'],
  ['superman', 'Superman Hold', 'Back', 'Bodyweight', 'back-ext', 'supermans'],

  // ---------------- SHOULDERS ----------------
  ['strict-ohp', 'Strict Barbell Overhead Press', 'Shoulders', 'Barbell', 'v-press', 'ohp|overhead press|military press|standing press|shoulder press|barbell overhead press|strict press|bb ohp'],
  ['seated-db-ohp', 'Seated Dumbbell Shoulder Press', 'Shoulders', 'Dumbbell', 'v-press', 'db shoulder press|dumbbell shoulder press|seated db press|dumbbell overhead press|db ohp|seated dumbbell press'],
  ['cable-face-pulls', 'Cable Face Pulls', 'Shoulders', 'Cable', 'rear-delt', 'face pull|face pulls|facepull|facepulls|rope face pull'],
  ['cable-lat-raise', 'Cable Lateral Raises', 'Shoulders', 'Cable', 'lat-raise', 'cable lateral|cable lateral raise|cable side raise|single arm cable lateral'],
  ['db-lat-raise', 'Dumbbell Lateral Raises', 'Shoulders', 'Dumbbell', 'lat-raise', 'lateral raise|lateral raises|side raise|side lateral|lat raise|laterals|side lateral raise|db lateral raise'],
  ['push-press', 'Push Press', 'Shoulders', 'Barbell', 'v-press', 'barbell push press'],
  ['seated-bb-ohp', 'Seated Barbell Overhead Press', 'Shoulders', 'Barbell', 'v-press', 'seated military press|seated barbell press'],
  ['btn-press', 'Behind-the-Neck Press', 'Shoulders', 'Barbell', 'v-press', 'behind the neck press|btn press'],
  ['z-press', 'Z Press', 'Shoulders', 'Barbell', 'v-press', 'floor seated press'],
  ['standing-db-ohp', 'Standing Dumbbell Overhead Press', 'Shoulders', 'Dumbbell', 'v-press', 'standing db press|standing dumbbell press'],
  ['arnold-press', 'Arnold Press', 'Shoulders', 'Dumbbell', 'v-press', 'arnold|arnold presses'],
  ['kb-press', 'Kettlebell Overhead Press', 'Shoulders', 'Kettlebell', 'v-press', 'kb press|kettlebell press|bottoms up press'],
  ['machine-shoulder-press', 'Machine Shoulder Press', 'Shoulders', 'Machine', 'v-press', 'shoulder press machine|seated shoulder press machine|hammer strength shoulder press'],
  ['smith-ohp', 'Smith Machine Overhead Press', 'Shoulders', 'Smith Machine', 'v-press', 'smith shoulder press|smith ohp|smith military press'],
  ['landmine-press', 'Landmine Press', 'Shoulders', 'Landmine', 'v-press', 'landmine shoulder press|half kneeling landmine press'],
  ['machine-lat-raise', 'Machine Lateral Raise', 'Shoulders', 'Machine', 'lat-raise', 'lateral raise machine|machine laterals'],
  ['lean-away-lat-raise', 'Lean-Away Lateral Raise', 'Shoulders', 'Dumbbell', 'lat-raise', 'lean away lateral|leaning lateral raise'],
  ['btb-cable-lat-raise', 'Behind-the-Back Cable Lateral', 'Shoulders', 'Cable', 'lat-raise', 'behind the back lateral|btb lateral'],
  ['cable-y-raise', 'Cable Y-Raise', 'Shoulders', 'Cable', 'lat-raise', 'y raise|y raises'],
  ['incline-y-raise', 'Incline Dumbbell Y-Raise', 'Shoulders', 'Dumbbell', 'lat-raise', 'incline y raise|prone y raise'],
  ['lu-raise', 'Lu Raise', 'Shoulders', 'Plate', 'lat-raise', 'lu raises|lu xiaojun raise'],
  ['db-front-raise', 'Dumbbell Front Raise', 'Shoulders', 'Dumbbell', 'front-raise', 'front raise|front raises|db front raise'],
  ['plate-front-raise', 'Plate Front Raise', 'Shoulders', 'Plate', 'front-raise', 'plate raise'],
  ['cable-front-raise', 'Cable Front Raise', 'Shoulders', 'Cable', 'front-raise', 'cable front raises'],
  ['rear-delt-fly', 'Dumbbell Rear Delt Fly', 'Shoulders', 'Dumbbell', 'rear-delt', 'rear delt fly|rear delt raise|bent over fly|reverse fly|bent over lateral|rear delt flyes'],
  ['reverse-pec-deck', 'Reverse Pec Deck', 'Shoulders', 'Machine', 'rear-delt', 'rear delt machine|reverse fly machine|reverse pec dec|rear delt fly machine'],
  ['cable-rear-delt', 'Cable Rear Delt Fly', 'Shoulders', 'Cable', 'rear-delt', 'cable reverse fly|cable rear delt|cross cable rear delt'],
  ['rear-delt-row', 'Rear Delt Row', 'Shoulders', 'Dumbbell', 'rear-delt', 'chest supported rear delt row|wide row rear delt'],
  ['band-pull-apart', 'Band Pull-Aparts', 'Shoulders', 'Band', 'rear-delt', 'pull aparts|pull apart|band pull apart'],
  ['upright-row', 'Upright Row', 'Shoulders', 'Barbell', 'upright-row', 'barbell upright row|ez upright row|upright rows'],
  ['cable-upright-row', 'Cable Upright Row', 'Shoulders', 'Cable', 'upright-row', 'cable upright'],
  ['db-upright-row', 'Dumbbell Upright Row', 'Shoulders', 'Dumbbell', 'upright-row', 'db upright row'],
  ['cuban-press', 'Cuban Press', 'Shoulders', 'Dumbbell', 'rear-delt', 'cuban rotation'],

  // ---------------- BICEPS ----------------
  ['bb-curl', 'Barbell / EZ-Bar Curls', 'Biceps', 'Barbell', 'curl', 'curl|curls|barbell curl|ez curl|ez bar curl|bicep curl|bicep curls|standing curl|bb curl'],
  ['hammer-curl', 'Hammer Curls', 'Biceps', 'Dumbbell', 'curl', 'hammer curl|neutral grip curl|db hammer curl'],
  ['db-curl', 'Dumbbell Curl', 'Biceps', 'Dumbbell', 'curl', 'db curl|dumbbell curls|dumbbell bicep curl|alternating curl|alternating dumbbell curl'],
  ['incline-db-curl', 'Incline Dumbbell Curl', 'Biceps', 'Dumbbell', 'curl', 'incline curl|incline curls|incline db curl'],
  ['preacher-curl', 'Preacher Curl', 'Biceps', 'EZ Bar', 'curl', 'ez preacher curl|scott curl|preacher curls|db preacher curl'],
  ['machine-preacher-curl', 'Machine Preacher Curl', 'Biceps', 'Machine', 'curl', 'bicep machine|bicep curl machine|machine curl'],
  ['cable-curl', 'Cable Curl', 'Biceps', 'Cable', 'curl', 'cable bicep curl|straight bar cable curl|cable curls|ez cable curl'],
  ['bayesian-curl', 'Bayesian Cable Curl', 'Biceps', 'Cable', 'curl', 'bayesian curl|behind the body curl|face away curl'],
  ['concentration-curl', 'Concentration Curl', 'Biceps', 'Dumbbell', 'curl', 'concentration curls'],
  ['spider-curl', 'Spider Curl', 'Biceps', 'Dumbbell', 'curl', 'spider curls|prone curl'],
  ['drag-curl', 'Drag Curl', 'Biceps', 'Barbell', 'curl', 'barbell drag curl'],
  ['cross-body-hammer', 'Cross-Body Hammer Curl', 'Biceps', 'Dumbbell', 'curl', 'cross body curl|pinwheel curl'],
  ['rope-hammer-curl', 'Cable Rope Hammer Curl', 'Biceps', 'Cable', 'curl', 'rope hammer curl|rope curl'],
  ['bb-21s', 'Barbell 21s', 'Biceps', 'Barbell', 'curl', '21s|twenty ones'],
  ['zottman-curl', 'Zottman Curl', 'Biceps', 'Dumbbell', 'curl', 'zottman curls'],
  ['high-cable-curl', 'Overhead Cable Curl', 'Biceps', 'Cable', 'curl', 'high cable curl|double bicep cable curl|crucifix curl'],
  ['waiter-curl', 'Waiter Curl', 'Biceps', 'Dumbbell', 'curl', 'goblet curl'],

  // ---------------- TRICEPS ----------------
  ['cable-oh-tri', 'Cable Overhead Tricep Ext.', 'Triceps', 'Cable', 'tri-ext', 'overhead cable extension|overhead tricep extension|cable overhead extension|rope overhead extension|overhead extensions'],
  ['cable-pushdown', 'Cable Tricep Pushdown', 'Triceps', 'Cable', 'tri-ext', 'pushdown|pushdowns|tricep pushdown|triceps pushdown|bar pushdown|straight bar pushdown|v bar pushdown'],
  ['rope-pushdown', 'Rope Tricep Pushdown', 'Triceps', 'Cable', 'tri-ext', 'rope pushdown|rope pushdowns|tricep rope pushdown'],
  ['sa-pushdown', 'Single-Arm Cable Pushdown', 'Triceps', 'Cable', 'tri-ext', 'reverse grip pushdown|one arm pushdown'],
  ['katana-ext', 'Cable Cross-Body Tricep Extension', 'Triceps', 'Cable', 'tri-ext', 'katana extension|cross body extension'],
  ['db-oh-tri', 'Dumbbell Overhead Tricep Extension', 'Triceps', 'Dumbbell', 'tri-ext', 'overhead db extension|seated tricep extension|db overhead extension|overhead dumbbell extension'],
  ['skullcrusher', 'EZ-Bar Skull Crushers', 'Triceps', 'EZ Bar', 'tri-ext', 'skull crushers|skullcrushers|skull crusher|lying tricep extension|french press|ez skull crusher|lying triceps extension'],
  ['db-skullcrusher', 'Dumbbell Skull Crushers', 'Triceps', 'Dumbbell', 'tri-ext', 'db skull crusher|dumbbell lying extension'],
  ['jm-press', 'JM Press', 'Triceps', 'Barbell', 'tri-press', 'jm presses'],
  ['tate-press', 'Tate Press', 'Triceps', 'Dumbbell', 'tri-ext', 'elbows out extension'],
  ['diamond-pushups', 'Diamond Push-Ups', 'Triceps', 'Bodyweight', 'tri-press', 'diamond push up|close grip push ups|tricep push ups'],
  ['bench-dips', 'Bench Dips', 'Triceps', 'Bodyweight', 'tri-press', 'bench dip|chair dips'],
  ['tricep-dips', 'Tricep Dips', 'Triceps', 'Bodyweight', 'tri-press', 'triceps dips|upright dips'],
  ['dip-machine', 'Seated Dip Machine', 'Triceps', 'Machine', 'tri-press', 'tricep dip machine|dip machine'],
  ['cable-kickback', 'Cable Tricep Kickback', 'Triceps', 'Cable', 'tri-ext', 'tricep kickback cable|cable kickbacks (triceps)'],
  ['db-kickback', 'Dumbbell Tricep Kickback', 'Triceps', 'Dumbbell', 'tri-ext', 'tricep kickback|kickbacks|db kickback'],
  ['machine-tri-ext', 'Machine Tricep Extension', 'Triceps', 'Machine', 'tri-ext', 'tricep machine|tricep extension machine'],

  // ---------------- FOREARMS ----------------
  ['wrist-curl', 'Wrist Curl', 'Forearms', 'Dumbbell', 'forearm', 'wrist curls|forearm curl|barbell wrist curl'],
  ['reverse-wrist-curl', 'Reverse Wrist Curl', 'Forearms', 'Dumbbell', 'forearm', 'wrist extension|reverse wrist curls'],
  ['reverse-curl', 'Reverse Curl', 'Forearms', 'EZ Bar', 'forearm', 'reverse grip curl|ez reverse curl|overhand curl'],
  ['farmers-carry', "Farmer's Carry", 'Forearms', 'Dumbbell', 'carry', 'farmers walk|farmer walk|farmers carry|farmer carries|trap bar carry'],
  ['dead-hang', 'Dead Hang', 'Forearms', 'Bodyweight', 'grip', 'bar hang|hang'],
  ['plate-pinch', 'Plate Pinch', 'Forearms', 'Plate', 'grip', 'pinch grip|plate pinches'],
  ['wrist-roller', 'Wrist Roller', 'Forearms', 'Other', 'forearm', 'forearm roller'],

  // ---------------- CORE ----------------
  ['plank', 'Plank', 'Core', 'Bodyweight', 'core-anti', 'front plank|forearm plank|planks'],
  ['side-plank', 'Side Plank', 'Core', 'Bodyweight', 'core-anti', 'side planks|copenhagen plank'],
  ['hanging-leg-raise', 'Hanging Leg Raise', 'Core', 'Bodyweight', 'core-flex', 'hanging leg raises|leg raises|hlr|toes to bar|hanging knee raise'],
  ['captains-chair', "Captain's Chair Knee Raise", 'Core', 'Machine', 'core-flex', 'knee raise|vertical knee raise|roman chair leg raise|captains chair'],
  ['lying-leg-raise', 'Lying Leg Raise', 'Core', 'Bodyweight', 'core-flex', 'floor leg raise|leg lifts'],
  ['cable-crunch', 'Cable Crunch', 'Core', 'Cable', 'core-flex', 'kneeling cable crunch|rope crunch|cable crunches|cable ab crunch'],
  ['machine-crunch', 'Ab Crunch Machine', 'Core', 'Machine', 'core-flex', 'crunch machine|ab machine'],
  ['crunch', 'Crunches', 'Core', 'Bodyweight', 'core-flex', 'crunch|ab crunch'],
  ['situp', 'Sit-Ups', 'Core', 'Bodyweight', 'core-flex', 'sit up|situp|situps'],
  ['decline-situp', 'Decline Sit-Up', 'Core', 'Weighted BW', 'core-flex', 'decline crunch|weighted decline sit up'],
  ['reverse-crunch', 'Reverse Crunch', 'Core', 'Bodyweight', 'core-flex', 'reverse crunches'],
  ['bicycle-crunch', 'Bicycle Crunch', 'Core', 'Bodyweight', 'core-rot', 'bicycle crunches|bicycles'],
  ['v-ups', 'V-Ups', 'Core', 'Bodyweight', 'core-flex', 'v up|jackknife'],
  ['ab-wheel', 'Ab Wheel Rollout', 'Core', 'Other', 'core-anti', 'ab roller|ab rollout|rollouts|ab wheel|barbell rollout'],
  ['dead-bug', 'Dead Bug', 'Core', 'Bodyweight', 'core-anti', 'dead bugs|deadbug'],
  ['hollow-hold', 'Hollow Body Hold', 'Core', 'Bodyweight', 'core-anti', 'hollow hold|hollow body|hollow rocks'],
  ['pallof-press', 'Pallof Press', 'Core', 'Cable', 'core-anti', 'anti rotation press|pallof'],
  ['russian-twist', 'Russian Twist', 'Core', 'Plate', 'core-rot', 'russian twists|seated twist'],
  ['woodchop', 'Cable Woodchopper', 'Core', 'Cable', 'core-rot', 'wood chop|woodchops|cable chop|woodchopper'],
  ['landmine-rotation', 'Landmine Rotation', 'Core', 'Landmine', 'core-rot', 'landmine twist|rainbows|landmine 180'],
  ['mountain-climbers', 'Mountain Climbers', 'Core', 'Bodyweight', 'core-anti', 'mountain climber'],
  ['suitcase-carry', 'Suitcase Carry', 'Core', 'Dumbbell', 'carry', 'single arm carry|suitcase walk'],
  ['l-sit', 'L-Sit', 'Core', 'Bodyweight', 'core-anti', 'l sit hold'],
  ['dragon-flag', 'Dragon Flag', 'Core', 'Bodyweight', 'core-flex', 'dragon flags'],
  ['stir-the-pot', 'Stir the Pot', 'Core', 'Other', 'core-anti', 'stability ball stir'],

  // ---------------- QUADS ----------------
  ['bb-back-squat', 'Barbell Back Squat', 'Quads', 'Barbell', 'squat', 'squat|squats|back squat|high bar squat|low bar squat|bb squat|barbell squat'],
  ['bb-front-squat', 'Barbell Front Squat', 'Quads', 'Barbell', 'squat', 'front squat|front squats'],
  ['db-bss', 'Dumbbell Bulgarian Split Squat', 'Quads', 'Dumbbell', 'lunge', 'bulgarian split squat|bulgarian|bss|rear foot elevated split squat|rfess|bulgarians'],
  ['leg-press', 'Leg Press', 'Quads', 'Machine', 'leg-press', 'leg press machine|45 degree leg press|sled leg press|leg presses'],
  ['leg-ext', 'Leg Extension', 'Quads', 'Machine', 'leg-ext', 'leg extensions|quad extension|knee extension'],
  ['pause-squat', 'Pause Squat', 'Quads', 'Barbell', 'squat', 'paused squat'],
  ['box-squat', 'Box Squat', 'Quads', 'Barbell', 'squat', 'box squats'],
  ['ssb-squat', 'Safety Bar Squat', 'Quads', 'Barbell', 'squat', 'ssb squat|safety squat bar'],
  ['zercher-squat', 'Zercher Squat', 'Quads', 'Barbell', 'squat', 'zercher'],
  ['smith-squat', 'Smith Machine Squat', 'Quads', 'Smith Machine', 'squat', 'smith squat'],
  ['hack-squat', 'Hack Squat', 'Quads', 'Machine', 'squat', 'machine hack squat|hack squats'],
  ['pendulum-squat', 'Pendulum Squat', 'Quads', 'Machine', 'squat', 'pendulum'],
  ['belt-squat', 'Belt Squat', 'Quads', 'Machine', 'squat', 'belt squats'],
  ['v-squat', 'V-Squat Machine', 'Quads', 'Machine', 'squat', 'v squat'],
  ['goblet-squat', 'Goblet Squat', 'Quads', 'Dumbbell', 'squat', 'kb goblet squat|db goblet squat|goblet squats'],
  ['heel-elevated-squat', 'Heel-Elevated Goblet Squat', 'Quads', 'Dumbbell', 'squat', 'cyclist squat|heels elevated squat'],
  ['sa-leg-press', 'Single-Leg Leg Press', 'Quads', 'Machine', 'leg-press', 'single leg press|one leg press'],
  ['sa-leg-ext', 'Single-Leg Extension', 'Quads', 'Machine', 'leg-ext', 'single leg extension|one leg extension'],
  ['split-squat', 'Split Squat', 'Quads', 'Dumbbell', 'lunge', 'static lunge|static split squat|db split squat'],
  ['smith-split-squat', 'Smith Machine Split Squat', 'Quads', 'Smith Machine', 'lunge', 'smith split squat|smith bulgarian'],
  ['walking-lunge', 'Walking Lunges', 'Quads', 'Dumbbell', 'lunge', 'lunges|lunge|walking lunge|db lunges|dumbbell lunges'],
  ['reverse-lunge', 'Reverse Lunge', 'Quads', 'Dumbbell', 'lunge', 'reverse lunges|backward lunge'],
  ['bb-lunge', 'Barbell Lunge', 'Quads', 'Barbell', 'lunge', 'barbell lunges|bb lunge'],
  ['step-up', 'Step-Ups', 'Quads', 'Dumbbell', 'lunge', 'step up|box step up|db step ups'],
  ['sissy-squat', 'Sissy Squat', 'Quads', 'Bodyweight', 'leg-ext', 'sissy squats'],
  ['spanish-squat', 'Spanish Squat', 'Quads', 'Band', 'squat', 'band spanish squat'],
  ['pistol-squat', 'Pistol Squat', 'Quads', 'Bodyweight', 'lunge', 'pistols|single leg squat'],
  ['wall-sit', 'Wall Sit', 'Quads', 'Bodyweight', 'squat', 'wall sits'],
  ['sled-push', 'Sled Push', 'Quads', 'Sled', 'lunge', 'prowler push|sled|prowler'],
  ['hip-adduction', 'Hip Adduction Machine', 'Hamstrings/Glutes', 'Machine', 'adduction', 'adductor|adductors|inner thigh|adduction|copenhagen adduction'],

  // ---------------- HAMSTRINGS / GLUTES ----------------
  ['conv-deadlift', 'Conventional / Trap Bar Deadlift', 'Hamstrings/Glutes', 'Barbell', 'hinge', 'deadlift|deadlifts|conventional deadlift|dl|trap bar deadlift|hex bar deadlift|barbell deadlift'],
  ['bb-rdl', 'Barbell RDL', 'Hamstrings/Glutes', 'Barbell', 'hinge', 'rdl|rdls|romanian deadlift|barbell romanian deadlift|romanian deadlifts'],
  ['bb-hip-thrust', 'Barbell Hip Thrust', 'Hamstrings/Glutes', 'Barbell', 'hip-thrust', 'hip thrust|hip thrusts|glute thrust|barbell glute bridge thrust'],
  ['nordic-curl', 'Nordic Hamstring Curls / GHR', 'Hamstrings/Glutes', 'Bodyweight', 'leg-curl', 'nordic curl|nordics|ghr|glute ham raise|nordic hamstring curl'],
  ['seated-leg-curl', 'Seated / Lying Leg Curls', 'Hamstrings/Glutes', 'Machine', 'leg-curl', 'leg curl|leg curls|hamstring curl|lying leg curl|seated leg curl|ham curl'],
  ['sumo-deadlift', 'Sumo Deadlift', 'Hamstrings/Glutes', 'Barbell', 'hinge', 'sumo|sumo dl'],
  ['deficit-deadlift', 'Deficit Deadlift', 'Hamstrings/Glutes', 'Barbell', 'hinge', 'deficit pull'],
  ['snatch-grip-dl', 'Snatch-Grip Deadlift', 'Hamstrings/Glutes', 'Barbell', 'hinge', 'snatch grip deadlift|snatch grip rdl'],
  ['sldl', 'Stiff-Leg Deadlift', 'Hamstrings/Glutes', 'Barbell', 'hinge', 'stiff legged deadlift|sldl|stiff leg deadlift'],
  ['db-rdl', 'Dumbbell RDL', 'Hamstrings/Glutes', 'Dumbbell', 'hinge', 'db rdl|dumbbell romanian deadlift|db romanian deadlift'],
  ['sl-rdl', 'Single-Leg RDL', 'Hamstrings/Glutes', 'Dumbbell', 'hinge', 'single leg rdl|single leg romanian deadlift|sl rdl'],
  ['b-stance-rdl', 'B-Stance RDL', 'Hamstrings/Glutes', 'Dumbbell', 'hinge', 'kickstand rdl|b stance'],
  ['kb-deadlift', 'Kettlebell Deadlift', 'Hamstrings/Glutes', 'Kettlebell', 'hinge', 'kb deadlift'],
  ['good-morning', 'Good Morning', 'Hamstrings/Glutes', 'Barbell', 'hinge', 'good mornings|barbell good morning'],
  ['kb-swing', 'Kettlebell Swing', 'Hamstrings/Glutes', 'Kettlebell', 'hinge', 'kb swing|kb swings|kettlebell swings|russian swing'],
  ['cable-pull-through', 'Cable Pull-Through', 'Hamstrings/Glutes', 'Cable', 'hinge', 'pull through|pull throughs|cable pull through'],
  ['reverse-hyper', 'Reverse Hyperextension', 'Hamstrings/Glutes', 'Machine', 'back-ext', 'reverse hyper|reverse hypers'],
  ['hip-ext-45', '45° Hip Extension', 'Hamstrings/Glutes', 'Bodyweight', 'back-ext', 'glute hyperextension|glute focused back extension|45 degree hip extension'],
  ['machine-hip-thrust', 'Machine Hip Thrust', 'Hamstrings/Glutes', 'Machine', 'hip-thrust', 'hip thrust machine|glute drive'],
  ['smith-hip-thrust', 'Smith Machine Hip Thrust', 'Hamstrings/Glutes', 'Smith Machine', 'hip-thrust', 'smith hip thrust'],
  ['glute-bridge', 'Glute Bridge', 'Hamstrings/Glutes', 'Barbell', 'hip-thrust', 'glute bridges|hip bridge|barbell glute bridge'],
  ['sl-hip-thrust', 'Single-Leg Hip Thrust', 'Hamstrings/Glutes', 'Bodyweight', 'hip-thrust', 'single leg hip thrust|single leg glute bridge'],
  ['frog-pump', 'Frog Pumps', 'Hamstrings/Glutes', 'Bodyweight', 'hip-thrust', 'frog pump'],
  ['cable-glute-kickback', 'Cable Glute Kickback', 'Hamstrings/Glutes', 'Cable', 'glute-iso', 'glute kickback|glute kickbacks|cable kickback glute|donkey kick'],
  ['machine-glute-kickback', 'Glute Kickback Machine', 'Hamstrings/Glutes', 'Machine', 'glute-iso', 'kickback machine|glute machine'],
  ['hip-abduction', 'Hip Abduction Machine', 'Hamstrings/Glutes', 'Machine', 'glute-iso', 'abductor|abductors|hip abductions|outer thigh|abduction machine|banded abduction'],
  ['curtsy-lunge', 'Curtsy Lunge', 'Hamstrings/Glutes', 'Dumbbell', 'lunge', 'curtsy lunges'],
  ['standing-leg-curl', 'Standing Single-Leg Curl', 'Hamstrings/Glutes', 'Machine', 'leg-curl', 'standing leg curl'],
  ['sb-leg-curl', 'Stability Ball Leg Curl', 'Hamstrings/Glutes', 'Other', 'leg-curl', 'swiss ball curl|ball leg curl|sliding leg curl'],

  // ---------------- CALVES ----------------
  ['standing-calf', 'Standing Calf Raises', 'Calves', 'Machine', 'calf', 'calf raise|calf raises|standing calf raise|standing calf|calves'],
  ['seated-calf', 'Seated Calf Raises', 'Calves', 'Machine', 'calf', 'seated calf|seated calf raise'],
  ['leg-press-calf', 'Leg Press Calf Raise', 'Calves', 'Machine', 'calf', 'calf press|leg press calf press'],
  ['smith-calf', 'Smith Machine Calf Raise', 'Calves', 'Smith Machine', 'calf', 'smith calf raise'],
  ['sl-calf', 'Single-Leg Calf Raise', 'Calves', 'Dumbbell', 'calf', 'single leg calf raise|one leg calf raise|db calf raise'],
  ['donkey-calf', 'Donkey Calf Raise', 'Calves', 'Machine', 'calf', 'donkey calf raises'],
  ['tibialis-raise', 'Tibialis Raise', 'Calves', 'Bodyweight', 'calf', 'tib raise|tib raises|tibia raise|tibialis'],

  // ---------------- JUMPS AND THROWS ----------------
  ['box-jump', 'Box Jumps', 'Quads', 'Bodyweight', 'jump', 'box jump|jump box|plyo box jump'],
  ['vertical-jump', 'Max Vertical Jumps', 'Quads', 'Bodyweight', 'jump', 'vertical jump|vert jump|countermovement jump|cmj'],
  ['broad-jump', 'Broad Jumps', 'Hamstrings/Glutes', 'Bodyweight', 'jump', 'broad jump|standing long jump|long jump'],
  ['squat-jump', 'Squat Jumps', 'Quads', 'Bodyweight', 'jump', 'jump squat|jump squats|squat jump'],
  ['split-jump', 'Split Squat Jumps', 'Quads', 'Bodyweight', 'jump', 'jumping lunges|jump lunge|lunge jumps|split jumps'],
  ['tuck-jump', 'Tuck Jumps', 'Quads', 'Bodyweight', 'jump', 'tuck jump|knee tuck jump'],
  ['depth-jump', 'Depth Jumps', 'Quads', 'Bodyweight', 'jump', 'depth jump|drop jump|drop jumps'],
  ['hurdle-hops', 'Hurdle Hops', 'Quads', 'Bodyweight', 'jump', 'hurdle jumps|hurdle hop'],
  ['skater-jump', 'Skater Jumps', 'Hamstrings/Glutes', 'Bodyweight', 'jump', 'skaters|skater hops|lateral bounds|side bounds'],
  ['bounds', 'Bounds', 'Hamstrings/Glutes', 'Bodyweight', 'jump', 'bounding|alternating bounds|power bounds'],
  ['sl-hops', 'Single-Leg Hops', 'Calves', 'Bodyweight', 'jump', 'single leg hop|one leg hops'],
  ['line-hops', 'Side-to-Side Line Hops', 'Calves', 'Bodyweight', 'jump', 'line hops|lateral hops|ski hops'],
  ['db-squat-jump', 'Dumbbell Squat Jumps', 'Quads', 'Dumbbell', 'jump', 'weighted jump squat|db jump squat|weighted squat jumps'],
  ['trapbar-jump', 'Trap Bar Jumps', 'Quads', 'Barbell', 'jump', 'trap bar jump|hex bar jump|loaded jumps'],
  ['clap-pushups', 'Clap Push-Ups', 'Chest', 'Bodyweight', 'throw', 'plyo push ups|plyometric push up|explosive push ups|clapping push ups'],
  ['mb-chest-throw', 'Medicine Ball Chest Throws', 'Chest', 'Other', 'throw', 'med ball chest pass|medicine ball chest pass|med ball throw'],
  ['mb-slam', 'Medicine Ball Slams', 'Back', 'Other', 'throw', 'ball slams|med ball slam|slam ball|slams'],
  ['mb-side-throw', 'Medicine Ball Side Throws', 'Core', 'Other', 'throw', 'rotational throw|med ball side toss|rotational med ball throw'],

  // ---------------- SPEED ----------------
  ['accel-sprints', 'Acceleration Sprints', 'Hamstrings/Glutes', 'Bodyweight', 'sprint', 'short sprints|10 yard sprints|20 yard sprints|start sprints|accelerations'],
  ['flying-sprints', 'Flying Sprints', 'Hamstrings/Glutes', 'Bodyweight', 'sprint', 'flying sprint|top speed sprints'],
  ['hill-sprints', 'Hill Sprints', 'Hamstrings/Glutes', 'Bodyweight', 'sprint', 'hill sprint|uphill sprints|incline sprints'],
  ['shuttle-runs', 'Shuttle Runs', 'Quads', 'Bodyweight', 'sprint', 'shuttle run|suicides|pro agility|5-10-5|line drills'],
  ['sled-sprints', 'Sled Sprints', 'Quads', 'Sled', 'sprint', 'sled sprint|resisted sprints|prowler sprints'],
  ['wall-drives', 'Wall Drives', 'Quads', 'Bodyweight', 'sprint', 'wall drill|sprint wall drill|wall drive'],
  ['power-clean', 'Power Clean', 'Hamstrings/Glutes', 'Barbell', 'hinge', 'power cleans|clean|cleans|hang clean|hang power clean'],
  ['db-snatch', 'Dumbbell Snatch', 'Hamstrings/Glutes', 'Dumbbell', 'hinge', 'db snatch|one arm snatch|single arm snatch'],

  // ---------------- BODY-WEIGHT STRENGTH ----------------
  ['decline-pushups', 'Decline Push-Ups', 'Chest', 'Bodyweight', 'incline-press', 'decline push up|feet elevated push ups'],
  ['archer-pushups', 'Archer Push-Ups', 'Chest', 'Bodyweight', 'h-press', 'archer push up'],
  ['pseudo-planche-pushups', 'Pseudo Planche Push-Ups', 'Chest', 'Bodyweight', 'h-press', 'planche push ups|pppu|lean push ups'],
  ['pike-pushups', 'Pike Push-Ups', 'Shoulders', 'Bodyweight', 'v-press', 'pike push up|elevated pike push ups'],
  ['wall-hspu', 'Wall Handstand Push-Ups', 'Shoulders', 'Bodyweight', 'v-press', 'handstand push up|handstand push ups|hspu'],
  ['wall-handstand', 'Wall Handstand Hold', 'Shoulders', 'Bodyweight', 'v-press', 'handstand hold|handstand|wall handstand'],
  ['negative-pullups', 'Slow Negative Pull-Ups', 'Back', 'Bodyweight', 'v-pull', 'negative pull ups|pull up negatives|eccentric pull ups'],
  ['band-pullups', 'Band-Assisted Pull-Ups', 'Back', 'Band', 'v-pull', 'band pull ups|banded pull ups'],
  ['archer-pullups', 'Archer Pull-Ups', 'Back', 'Bodyweight', 'v-pull', 'archer pull up'],
  ['muscle-ups', 'Muscle-Ups', 'Back', 'Bodyweight', 'v-pull', 'muscle up|bar muscle up|ring muscle up'],
  ['tuck-front-lever', 'Tuck Front Lever', 'Back', 'Bodyweight', 'row', 'front lever|front lever hold|tucked front lever'],
  ['table-row', 'Table Rows', 'Back', 'Bodyweight', 'row', 'under table row|home row|table pull'],
  ['bw-curl', 'Bodyweight Curls', 'Biceps', 'Bodyweight', 'curl', 'bar curl bodyweight|ring curls|inverted curl|trx curl'],
  ['bw-tri-ext', 'Bodyweight Tricep Extensions', 'Triceps', 'Bodyweight', 'tri-ext', 'bodyweight skull crusher|bench skull crusher|sphinx push up'],
  ['bw-bss', 'Bodyweight Bulgarian Split Squat', 'Quads', 'Bodyweight', 'lunge', 'bodyweight split squat|rear foot elevated split squat bodyweight'],
  ['bw-step-up', 'Bodyweight Step-Ups', 'Quads', 'Bodyweight', 'lunge', 'step ups bodyweight|chair step ups'],
  ['assisted-pistol', 'Assisted Pistol Squat', 'Quads', 'Bodyweight', 'lunge', 'box pistol squat|pistol squat to box|supported pistol'],
  ['shrimp-squat', 'Shrimp Squat', 'Quads', 'Bodyweight', 'lunge', 'shrimp squats|airborne lunge'],
  ['sliding-leg-curl', 'Sliding Leg Curls', 'Hamstrings/Glutes', 'Bodyweight', 'leg-curl', 'slider leg curl|towel leg curl|floor leg curl'],
  ['bw-calf', 'Step Calf Raises', 'Calves', 'Bodyweight', 'calf', 'calf raises on a step|stair calf raises|bodyweight single leg calf raise'],
];

const COMPOUND = new Set(['jump', 'throw', 'sprint', 'h-press', 'incline-press', 'v-press', 'dip', 'row', 'v-pull', 'squat', 'lunge', 'leg-press', 'hinge', 'hip-thrust', 'tri-press', 'carry']);

// the lifts
export const LIFT_LIBRARY = ROWS.map(([id, name, muscle, equipment, pattern, aliases]) => ({
  id,
  name,
  muscle,
  equipment,
  pattern,
  compound: COMPOUND.has(pattern),
  aliases: aliases ? aliases.split('|') : [],
  ...(HOW_WORDS[id] ? { how: HOW_WORDS[id] } : {}),
  ...(PREP_TAGS[id] ? { prep: PREP_TAGS[id] } : {}), // good for a warm-up or a cool-down too
}));
// ...and everything for before and after them
export const EXERCISE_LIBRARY = [...LIFT_LIBRARY, ...PREP_LIBRARY];

export const LIBRARY_BY_ID = Object.fromEntries(EXERCISE_LIBRARY.map((e) => [e.id, e]));
export const isCompound = (ex) => Boolean(ex && (ex.compound ?? COMPOUND.has(ex.pattern)));

// ---------------------------------------------------------------------------
// Matching: understands abbreviations (db, bb, kb, ohp…), plurals, hyphens and
// word order, so "db incline press", "Incline Dumbbell Bench" and
// "incline dumbell presses" all find the same lift.
// ---------------------------------------------------------------------------
const SYN = {
  db: 'dumbbell', dbs: 'dumbbell', dumbell: 'dumbbell', dumbells: 'dumbbell', dumbbells: 'dumbbell',
  bb: 'barbell', kb: 'kettlebell', kbs: 'kettlebell', ez: 'ezbar', ezbar: 'ezbar',
  tri: 'tricep', tris: 'tricep', triceps: 'tricep', bi: 'bicep', bis: 'bicep', biceps: 'bicep',
  delt: 'delt', delts: 'delt', lats: 'lat', ham: 'hamstring', hams: 'hamstring', hamstrings: 'hamstring',
  glutes: 'glute', quads: 'quad', abs: 'ab', flyes: 'fly', flies: 'fly', flys: 'fly',
  sl: 'single', 'single-leg': 'single', 'single-arm': 'single', one: 'single', unilateral: 'single',
  oh: 'overhead', ohp: 'ohp', rdls: 'rdl', db_: 'dumbbell', machines: 'machine', ext: 'extension', extensions: 'extension',
  pushdowns: 'pushdown', pulldowns: 'pulldown', calves: 'calf', '1': 'single',
};
const STOP = new Set(['the', 'a', 'an', 'with', 'and', 'on', 'of', 'to', 'for', 'x']);
const stem = (t) => (t.length > 4 && t.endsWith('es') && /(sh|ch|ss|x)es$/.test(t) ? t.slice(0, -2) : t.length > 3 && t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : t);
export const normalizeName = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const tokens = (s) =>
  normalizeName(s)
    .split(' ')
    .filter(Boolean)
    .map((t) => SYN[t] || t)
    .map(stem)
    .filter((t) => !STOP.has(t));
const compact = (s) => tokens(s).join('');

const keysCache = new WeakMap();
const keysFor = (ex) => {
  let k = keysCache.get(ex);
  if (k) return k;
  const names = [ex.name, ...(ex.aliases || [])];
  k = names.map((n, i) => ({ text: n, isAlias: i > 0, compact: compact(n), tokens: tokens(n) }));
  keysCache.set(ex, k);
  return k;
};

const EQUIP_WORDS = { dumbbell: 'Dumbbell', barbell: 'Barbell', cable: 'Cable', machine: 'Machine', smith: 'Smith Machine', kettlebell: 'Kettlebell', band: 'Band', ezbar: 'EZ Bar', landmine: 'Landmine' };

// Score one exercise against a query (0–100). Returns { score, via } where via
// is the alias that matched (if it wasn't the main name).
export const scoreExercise = (ex, query) => {
  const qc = compact(query);
  if (!qc) return { score: 0, via: null };
  const qt = tokens(query);
  let best = { score: 0, via: null };
  keysFor(ex).forEach((k) => {
    let s = 0;
    if (k.compact === qc) s = 100;
    else if (k.compact.startsWith(qc)) s = 82 + Math.min(10, (qc.length / k.compact.length) * 10);
    else if (k.compact.includes(qc) && qc.length >= 4) s = 70;
    else {
      // every query word matches (or starts) a word in the name
      const hits = qt.filter((t) => k.tokens.some((kt) => kt === t || (t.length >= 3 && kt.startsWith(t)))).length;
      if (hits === qt.length && qt.length) s = 62 + Math.min(18, (hits / Math.max(k.tokens.length, 1)) * 18);
      else if (k.tokens.length >= 2 && k.tokens.every((kt) => qt.includes(kt))) s = 60 + 16 * (k.tokens.length / qt.length); // query = name + extra words
      else if (hits) s = (hits / qt.length) * 45;
    }
    if (s > best.score) best = { score: s, via: k.isAlias ? k.text : null };
  });
  // the query names a piece of equipment this lift doesn't use
  const qEquip = qt.map((t) => EQUIP_WORDS[t]).filter(Boolean);
  if (qEquip.length && !qEquip.includes(ex.equipment) && best.score < 100) best.score -= 18;
  return best;
};

// boost(ex) can nudge ties, e.g. towards lifts you already do
export const searchExercises = (list, query, limit = 60, boost = null) => {
  if (!normalizeName(query)) return list.map((ex) => ({ ex, score: 0, via: null }));
  return list
    .map((ex) => {
      const r = scoreExercise(ex, query);
      // (a lift goes before a stretch with much the same name, unless whoever's asking says otherwise)
      const rank = r.score + (r.score >= 30 ? (boost ? boost(ex) : 0) + (isCompound(ex) ? 1.5 : 0) - (ex.prepOnly ? 4 : 0) : 0);
      return { ex, ...r, rank };
    })
    .filter((r) => r.score >= 30)
    .sort((a, b) => b.rank - a.rank || a.ex.name.length - b.ex.name.length)
    .slice(0, limit);
};

export const titleCase = (s) =>
  String(s || '')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\b([a-z])([a-z]*)/g, (m, a, b) => (['db', 'bb', 'kb', 'ez', 'rdl', 'ohp', 'sl'].includes(m) ? m.toUpperCase() : a.toUpperCase() + b));

// Best confident match (used for imports and to recognise old custom lifts)
export const matchExercise = (query, list = EXERCISE_LIBRARY, min = 72) => {
  const top = searchExercises(list, query, 1)[0];
  return top && top.score >= min ? top.ex : null;
};

// ---------------------------------------------------------------------------
// Guess a brand-new exercise's muscle + equipment from its name
// ---------------------------------------------------------------------------
const MUSCLE_RULES = [
  [/calf|calves|tibialis/, 'Calves'],
  [/leg curl|ham(string)? curl|nordic|ghr|glute|hip thrust|bridge|rdl|romanian|deadlift|good morning|pull ?through|kickback.*(glute|leg)|abduct|swing/, 'Hamstrings/Glutes'],
  [/wrist|forearm|grip|farmer|pinch|dead hang/, 'Forearms'],
  [/crunch|plank|sit ?up|ab |abs|core|oblique|leg raise|knee raise|hollow|dead ?bug|pallof|woodchop|twist|rollout|ab wheel|l ?sit|v ?up/, 'Core'],
  [/squat|lunge|leg press|leg extension|quad|step ?up|split|adduct|sled/, 'Quads'],
  [/skull|tricep|pushdown|push ?down|kickback|french press|jm press|dip machine|overhead extension|close ?grip bench/, 'Triceps'],
  [/curl/, 'Biceps'],
  [/lateral|side raise|front raise|rear delt|face ?pull|reverse fly|reverse pec|shoulder|overhead press|ohp|military|arnold|upright row|delt|y ?raise|pull ?apart/, 'Shoulders'],
  [/row|pulldown|pull ?down|pull ?up|chin ?up|lat |lats|pullover|shrug|trap|back extension|hyperextension/, 'Back'],
  [/bench|chest|pec|fly|flye|push ?up|dip|press/, 'Chest'],
];
const EQUIP_RULES = [
  [/smith/, 'Smith Machine'],
  [/cable|rope|pulley/, 'Cable'],
  [/\bdb\b|dumbb?ell/, 'Dumbbell'],
  [/\bkb\b|kettlebell/, 'Kettlebell'],
  [/\bez\b|ez ?bar/, 'EZ Bar'],
  [/\bbb\b|barbell|bar /, 'Barbell'],
  [/machine|hammer strength|pec deck|leg press|hack/, 'Machine'],
  [/band/, 'Band'],
  [/landmine|t ?bar/, 'Landmine'],
  [/plate/, 'Plate'],
  [/weighted/, 'Weighted BW'],
  [/push ?up|pull ?up|chin ?up|plank|bodyweight|bw|sit ?up|crunch|dip/, 'Bodyweight'],
];
export const guessExercise = (name) => {
  const n = ` ${normalizeName(name)} `;
  const muscle = (MUSCLE_RULES.find(([re]) => re.test(n)) || [null, 'Other'])[1];
  const equipment = (EQUIP_RULES.find(([re]) => re.test(n)) || [null, 'Other'])[1];
  return { muscle, equipment };
};

export const ALL_MUSCLES = ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms', 'Core', 'Quads', 'Hamstrings/Glutes', 'Calves', 'Other'];
export const ALL_EQUIPMENT = ['Barbell', 'Dumbbell', 'Cable', 'Machine', 'Smith Machine', 'Bodyweight', 'Weighted BW', 'Kettlebell', 'EZ Bar', 'Band', 'Landmine', 'Plate', 'Foam Roller', 'Cardio', 'Other'];
