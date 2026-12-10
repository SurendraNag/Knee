// Recovery plan (v0.47.0-preview, from the two-surgeon review; ALL CONTENT FOR DOCTOR AND PHYSIOTHERAPIST REVIEW):
// the journey from injury through treatment and rehab to return to work or sport, with home exercises for each stage,
// shown in a dialog and printed as a one-to-two page patient handout. Typical times only: every person is different and the
// treating clinician's plan comes first. No three.js here; main.js decides which plan fits the injury being explained.

import { ANIMS } from './exercise-anims.js';

// ---------- exercise library ----------
// steps: what to do, in plain words; dose: how much; easy-to-hard order inside each plan stage
export const EXERCISES = {
  // knee and hip
  'quad-set': { name: 'Thigh tightening (quad sets)', steps: ['Sit or lie with the leg straight.', 'Tighten the front thigh muscle to press the back of the knee down.', 'Hold 5 seconds, relax.'], dose: '10 times, 3 times a day' },
  'slr': { name: 'Straight leg raise', steps: ['Lie on your back, other knee bent.', 'Tighten the thigh, then lift the straight leg to the height of the other knee.', 'Lower slowly.', 'If the knee bends as you lift, go back to quad sets for now.'], dose: '10 times, 2 to 3 sets' },
  'heel-slide': { name: 'Heel slides', steps: ['Lie on your back.', 'Slide the heel toward your bottom to bend the knee as far as is comfortable.', 'Slide it back to straight.'], dose: '10 times, 3 times a day' },
  'ankle-pumps': { name: 'Ankle pumps', steps: ['Point the foot down, then pull it up toward you.', 'Keep it moving smoothly.'], dose: '20 times every hour while resting (helps prevent blood clots)' },
  'knee-straight': { name: 'Knee straightening stretch', steps: ['Sit with the heel on a rolled towel, nothing under the knee.', 'Let the knee sag straight; gently press down on the thigh.'], dose: '5 minutes, 3 times a day' },
  'mini-squat': { name: 'Mini squats', steps: ['Stand holding a counter, feet hip-width apart.', 'Bend the knees a little, as if to sit, knees in line with the second toe, not falling inward.', 'Stand back up.'], dose: '10 to 15 times, 3 sets' },
  'sit-to-stand': { name: 'Sit to stand', steps: ['Sit near the front of a firm chair.', 'Lean forward and stand up, using your hands only if needed.', 'Sit down slowly.'], dose: '10 times, 2 to 3 sets' },
  'step-up': { name: 'Step-ups', steps: ['Face a low step and hold a rail.', 'Step up with the injured leg and straighten it.', 'Step down with the other leg first, slowly, so the sore leg controls it.'], dose: '10 to 15 times, 3 sets' },
  'bridge': { name: 'Bridge', steps: ['Lie on your back, knees bent, feet flat.', 'Squeeze the buttocks and lift the hips until the body is in a straight line.', 'Hold 3 seconds, lower slowly.'], dose: '10 times, 3 sets' },
  'clam': { name: 'Clams', steps: ['Lie on your side, hips and knees bent, heels together.', 'Lift the top knee without rolling the hips back.', 'Lower slowly.'], dose: '15 times, 3 sets each side' },
  'hip-abd-stand': { name: 'Standing leg out to the side', steps: ['Stand holding a counter.', 'Lift the leg out to the side, toes pointing forward.', 'Keep the body upright: do not lean or hitch the hip.', 'Lower slowly.'], dose: '10 to 15 times, 2 sets' },
  'ham-curl': { name: 'Standing hamstring curl', steps: ['Stand holding a counter.', 'Bend the knee to bring the heel toward the buttock, keeping the thighs in line.', 'Lower slowly.'], dose: '10 to 15 times, 3 sets' },
  'bike': { name: 'Exercise bike', steps: ['Seat high enough that the knee is almost straight at the bottom.', 'Pedal with light resistance; rock back and forth first if a full turn is not yet possible.'], dose: '10 to 20 minutes a day' },
  'balance': { name: 'Single-leg balance', steps: ['Stand on the injured leg near a counter.', 'Hold your balance; make it harder by closing your eyes or standing on a cushion.'], dose: '30 seconds, 5 times' },
  'wall-sit': { name: 'Wall sit', steps: ['Lean your back on a wall, feet forward.', 'Slide down until the knees are bent about 45 to 60 degrees.', 'Hold, breathing normally (do not hold your breath), then slide up.'], dose: '30 to 45 seconds, 5 times' },
  'decline-squat': { name: 'Slow single-leg squat on a slope (tendon loading)', steps: ['Stand on the sore leg on a board sloping down in front.', 'Slowly bend the knee to about 60 degrees over 3 seconds.', 'Use both legs to come back up.'], dose: '15 times, 3 sets, once a day; some discomfort (up to 3 out of 10) is allowed if it settles by the next morning' },
  'iso-quad': { name: 'Thigh hold (tendon pain relief)', steps: ['Sit on a leg-extension machine or with a band round the ankle.', 'Push to hold the knee at about 60 degrees, without moving.'], dose: '45 seconds, 5 times, 1 to 2 minutes rest' },
  'lunge': { name: 'Lunges', steps: ['Take a long step forward.', 'Lower the back knee toward the floor, front knee over the ankle.', 'Push back up.'], dose: '10 times each leg, 3 sets' },
  'hop': { name: 'Hopping and landing practice (when cleared)', steps: ['Start with two-leg jumps, landing softly with knees over toes.', 'Progress to hops on the injured leg, then side to side.'], dose: 'Your physiotherapist sets the level' },
  'side-leg-raise': { name: 'Side-lying leg raise', steps: ['Lie on your side, the sore leg on top, both legs straight.', 'Lift the top leg up and slightly back, toes pointing forward.', 'Lower slowly.'], dose: '12 to 15 times, 3 sets' },
  'step-down': { name: 'Slow step-downs', steps: ['Stand on a low step on the sore leg, holding a rail.', 'Slowly bend that knee to touch the other heel to the floor, keeping the kneecap over the second toe.', 'Straighten back up.'], dose: '10 times, 3 sets; start with a very low step' },
  'quad-stretch': { name: 'Front thigh stretch', steps: ['Stand holding a counter.', 'Bend the knee and hold the ankle, bringing the heel toward the buttock, knees together.', 'Keep the back straight.'], dose: 'Hold 30 seconds, 3 times, twice a day' },
  'ham-stretch': { name: 'Hamstring stretch', steps: ['Lie on your back.', 'Lift the straight leg, holding behind the thigh or with a towel round the foot, until you feel a stretch at the back of the thigh.'], dose: 'Hold 30 seconds, 3 times, twice a day' },
  'walk': { name: 'Walking', steps: ['Walk on flat ground at a comfortable pace.', 'Add a few minutes each day.'], dose: 'Most days; build up to 30 minutes' },
  // ankle and foot
  'ankle-alphabet': { name: 'Ankle alphabet', steps: ['Sit with the foot off the floor.', 'Draw the letters of the alphabet in the air with your big toe.'], dose: '1 to 2 times, 3 times a day' },
  'calf-stretch': { name: 'Calf stretch', steps: ['Face a wall, injured leg behind, heel down, knee straight.', 'Lean forward until you feel a stretch in the calf. Repeat with the back knee slightly bent.'], dose: '30 seconds, 3 times each way, twice a day' },
  'band-ankle': { name: 'Ankle band exercises', steps: ['Loop an elastic band round the foot.', 'Push the foot down, pull it up, turn it in and turn it out against the band.'], dose: '10 to 15 times each way, 2 sets' },
  'calf-raise': { name: 'Calf raises', steps: ['Stand holding a counter.', 'Rise onto the balls of both feet, lower slowly.', 'Progress to the injured leg alone.'], dose: '15 times, 3 sets' },
  'heel-drop': { name: 'Slow heel drops on a step (tendon loading)', steps: ['Stand on the edge of a step on the balls of the feet.', 'Rise on both feet, then lower slowly on the sore leg until the heel is below the step.', 'Do it with the knee straight and with it bent.'], dose: '15 times, 3 sets, once a day; mild discomfort is allowed if it settles by the next morning' },
  'plantar-stretch': { name: 'Sole of the foot stretch', steps: ['Sit and cross the foot over the other knee.', 'Pull the toes back toward the shin until you feel a stretch in the arch.'], dose: '10 times, hold 10 seconds, especially before the first steps of the morning' },
  'towel-curl': { name: 'Towel scrunches', steps: ['Sit with the foot on a towel.', 'Scrunch the towel toward you with your toes.'], dose: '2 minutes, twice a day' },
  'heel-raise-slow': { name: 'Slow heel raise with toes up (arch loading)', steps: ['Stand with a rolled towel under the toes.', 'Rise up on the toes over 3 seconds, hold 2, lower over 3.'], dose: '12 times, 3 sets, every other day' },
  // shoulder and elbow
  'pendulum': { name: 'Pendulum', steps: ['Lean forward, support yourself on a table with the good arm.', 'Let the sore arm hang and gently swing it in small circles and back and forth.'], dose: '1 minute, 3 to 5 times a day' },
  'table-slide': { name: 'Table slide', steps: ['Sit at a table, hand on a towel.', 'Slide the hand forward as you lean your body forward, then back.'], dose: '10 times, 3 times a day' },
  'wall-walk': { name: 'Finger wall walk', steps: ['Face a wall.', 'Walk your fingers up the wall as far as is comfortable, then down.'], dose: '10 times, 2 to 3 times a day' },
  'er-stick': { name: 'Turning the arm out with a stick', steps: ['Lie on your back, elbows at your sides, bent to 90 degrees, holding a stick.', 'Use the good arm to push the sore hand outward.'], dose: 'Hold 10 to 20 seconds, 10 times' },
  'scap-squeeze': { name: 'Shoulder blade squeeze', steps: ['Sit or stand tall.', 'Squeeze the shoulder blades back and down.', 'Hold 5 seconds.'], dose: '10 times, 3 times a day' },
  'iso-shoulder': { name: 'Shoulder pushes against a wall (isometrics)', steps: ['Stand by a wall with the elbow bent.', 'Push gently into the wall forward, outward and inward without moving.'], dose: '5 seconds, 10 times each way' },
  'band-er': { name: 'Band: arm turning out', steps: ['Elbow at your side, bent to 90 degrees, a rolled towel under the arm.', 'Pull the band outward, then return slowly.'], dose: '15 times, 3 sets' },
  'band-ir': { name: 'Band: arm turning in', steps: ['Elbow at your side, bent to 90 degrees.', 'Pull the band across your stomach, then return slowly.'], dose: '15 times, 3 sets' },
  'band-row': { name: 'Band rows', steps: ['Hold a band fixed in front of you.', 'Pull the elbows back, squeezing the shoulder blades.'], dose: '15 times, 3 sets' },
  'wall-pushup': { name: 'Wall push-ups', steps: ['Hands on a wall at shoulder height.', 'Bend the elbows to bring your chest toward the wall, push back.'], dose: '10 to 15 times, 3 sets' },
  'cross-stretch': { name: 'Arm across the chest stretch', steps: ['Bring the sore arm across your chest.', 'Gently pull it closer at the elbow with the other hand.'], dose: '30 seconds, 3 times' },
  'wrist-ext-ecc': { name: 'Slow wrist lowering (tennis elbow loading)', steps: ['Forearm on a table, palm down, wrist over the edge, light weight in hand.', 'Lift the wrist with the other hand, then lower it slowly over 3 to 4 seconds on its own.'], dose: '15 times, 3 sets, once a day; mild pain is allowed' },
  'wrist-flex-ecc': { name: "Slow wrist lowering, palm up (golfer's elbow loading)", steps: ['Forearm on a table, palm up, wrist over the edge, light weight in hand.', 'Lift with the other hand, lower slowly on its own.'], dose: '15 times, 3 sets, once a day' },
  'elbow-bend': { name: 'Elbow bend and straighten', steps: ['Bend the elbow fully, then straighten it as far as you can.', 'Use the other hand to help gently.'], dose: '10 times, 3 to 4 times a day' },
  // wrist and hand
  'wrist-rom': { name: 'Wrist bend and straighten', steps: ['Forearm on a table, hand over the edge.', 'Bend the wrist up and down as far as is comfortable.'], dose: '10 times, 3 to 4 times a day' },
  'forearm-turn': { name: 'Forearm turning', steps: ['Elbow at your side, bent to 90 degrees.', 'Turn the palm up, then down.'], dose: '10 times, 3 to 4 times a day' },
  'tendon-glide': { name: 'Tendon gliding', steps: ['Keep the wrist straight. Start with the fingers straight.', 'Hook fist: bend the two finger joints, keep the knuckles straight.', 'Full fist.', 'Tabletop: fingers straight, bent only at the knuckles.', 'Straight fist: fingertips to the base of the palm, end joints straight. Then straighten again.'], dose: 'Hold each position 3 seconds; 10 rounds, 3 to 5 times a day' },
  'grip': { name: 'Grip squeeze', steps: ['Squeeze a soft ball or putty.', 'Hold 3 seconds, relax.'], dose: '10 to 15 times, 3 sets' },
  'thumb-opp': { name: 'Thumb to each fingertip', steps: ['Touch the tip of the thumb to the tip of each finger in turn, making an O.'], dose: '10 rounds, 3 times a day' },
  'median-glide': { name: 'Nerve gliding (median nerve)', steps: ['Fist with the thumb outside the fingers, wrist straight.', 'Straighten the fingers and thumb.', 'Bend the wrist back, fingers straight.', 'Stretch the thumb out to the side.', 'Turn the palm up.', 'With the other hand, gently pull the thumb a little further back.', 'Move slowly; it should not cause tingling that lasts after you stop.'], dose: 'Hold each position 3 to 5 seconds; 5 rounds, 2 to 3 times a day' },
  'wrist-flex-stretch': { name: 'Wrist and finger stretch (front of the forearm)', steps: ['Hold the arm in front of you, palm up, elbow bent to start with (for carpal tunnel this is the gentler way).', 'With the other hand, gently bend the wrist and fingers back until you feel a stretch in the front of the forearm.', 'Straighten the elbow only if it stays comfortable.', 'Stop if the fingers tingle.'], dose: 'Hold 15 to 30 seconds, 3 times, 2 to 3 times a day' },
  'wrist-ext-stretch': { name: 'Wrist stretch (back of the forearm)', steps: ['Hold the arm straight in front of you, palm down.', 'With the other hand, gently bend the wrist down until you feel a stretch on the back of the forearm.'], dose: 'Hold 15 to 30 seconds, 3 times, 2 to 3 times a day' },
  'fist-spread': { name: 'Fist and spread', steps: ['Make a gentle fist.', 'Open the hand and spread the fingers and thumb as wide as you can.'], dose: '10 times, 3 times a day' },
  'hand-shake': { name: 'Shake out the hand', steps: ['Let the hand hang loose by your side.', 'Shake it gently, as if shaking off water.'], dose: 'About 30 seconds, whenever the fingers tingle (for example at night)' },
  'scar-massage': { name: 'Scar massage (after the stitches are out)', steps: ['Once the wound has fully healed, rub a little unscented cream into the scar with firm circles of the thumb.', 'It softens the scar and eases tenderness in the palm (pillar pain).'], dose: '2 to 3 minutes, 2 to 3 times a day, for about 6 weeks' },
  'finger-block': { name: 'Finger joint bending, one joint at a time', steps: ['Hold the finger just below the joint you are working on.', 'Bend only that joint, then straighten.'], dose: '10 times each joint, 3 times a day' },
  'thumb-iso': { name: 'Thumb base strengthening', steps: ['Press the thumb tip into the side of the index finger, making a C shape with the web space.', 'Hold 5 seconds.'], dose: '10 times, twice a day' },
  'ulnar-glide': { name: 'Nerve gliding (ulnar nerve)', steps: ['Sit tall, arm out to the side at shoulder height, palm down, elbow straight.', 'Bend the wrist and fingers back, then slowly bend the elbow to bring the palm toward the ear.', 'Go only to a gentle pull, then straighten the elbow again.', 'Brief tingling is fine; stop if it lasts after you stop.'], dose: '5 times, 2 to 3 times a day' },
  'mallet-pip': { name: 'Middle finger joint bending (mallet splint on)', steps: ['Keep the splint on so the end joint stays straight.', 'Hold the finger below the middle joint and bend only the middle joint, then straighten.'], dose: '10 times, 3 times a day' },
  'shoulder-elbow-move': { name: 'Keep the shoulder and elbow moving', steps: ['While the wrist is in a cast or splint, lift the arm overhead and bend and straighten the elbow.'], dose: '10 times, 3 times a day' },
  // back and neck
  'pelvic-tilt': { name: 'Pelvic tilt', steps: ['Lie on your back, knees bent.', 'Gently flatten the low back into the floor by tightening the stomach, then relax.'], dose: '10 times, 2 to 3 times a day' },
  'knee-chest': { name: 'Knee to chest', steps: ['Lie on your back.', 'Pull one knee toward your chest, hold, then the other.'], dose: 'Hold 20 seconds, 3 times each side' },
  'cat-camel': { name: 'Cat and camel', steps: ['On hands and knees.', 'Slowly round the back up, then let it sag gently down.'], dose: '10 times' },
  'bird-dog': { name: 'Bird dog', steps: ['On hands and knees, back level.', 'Reach one arm forward and the opposite leg back, hold, swap.'], dose: '10 each side, hold 5 seconds' },
  'press-up': { name: 'Lying press-up (back bend)', steps: ['Lie on your front, hands under the shoulders.', 'Push the upper body up, letting the hips and back relax.', 'Stop if leg pain spreads further down the leg.'], dose: '10 times, every 2 to 3 hours in the first days' },
  'side-plank': { name: 'Side plank from the knees', steps: ['Lie on your side, propped on the elbow, knees bent.', 'Lift the hips so the body is straight from knees to head.'], dose: 'Hold 10 to 30 seconds, 3 to 5 times each side' },
  'chin-tuck': { name: 'Chin tucks', steps: ['Sit tall.', 'Slide your chin straight back (a double chin), keeping the eyes level.', 'Hold 5 seconds.'], dose: '10 times, 3 times a day' },
  'neck-rom': { name: 'Neck turns and tilts', steps: ['Slowly turn the head to each side, then tilt each ear toward the shoulder.', 'Move only as far as is comfortable.'], dose: '5 times each way, 3 times a day' },
  'nerve-floss-leg': { name: 'Sciatic nerve glide', steps: ['Sit on a chair.', 'Straighten the knee while lifting the head up, then bend the knee while lowering the head.', 'Gentle, with no lasting increase in leg pain.'], dose: '10 times, twice a day' },
  'flexion-sit': { name: 'Sitting forward bend (for stenosis)', steps: ['Sit on a chair, feet apart.', 'Slowly bend forward toward the floor, then sit up.'], dose: '10 times; bending forward often eases leg symptoms in stenosis' },
  'breathing': { name: 'Deep breathing', steps: ['Hold a pillow against the sore ribs.', 'Take a slow deep breath in, hold 3 seconds, breathe out; cough with the pillow held firmly.'], dose: '10 breaths every hour while awake (helps prevent chest infection)' },
};

// ---------- plans ----------
// A plan: title, stages in order. Stage: name, when (typical time from injury), text, ex (exercise ids), and for the last stage
// `criteria` (what is usually needed before return). `op`: a stage that applies only with an operation; `nonop` only without.
// `both`: the plan offers both routes (a switch in the dialog); `opDefault`: the operation is the usual route.
const RED_FLAGS = {
  leg: 'Call your clinician or get urgent help for: calf pain or swelling, breathlessness or chest pain, a fever, a wound that leaks or reddens, pain that keeps getting worse, or numbness or a cold, pale foot.',
  arm: 'Call your clinician or get urgent help for: fingers that go numb, pale, blue or very swollen, a cast that feels too tight, a fever, a wound that leaks or reddens, or pain that keeps getting worse.',
  spine: 'Get urgent help for: numbness around the bottom or genitals, new problems passing or holding urine or stool, weakness in the legs that gets worse, a fever, or severe pain at night that does not ease.',
  neck: 'Get urgent help for: weakness or clumsiness in the arms or legs, numbness that spreads, problems with walking or balance, or severe headache.',
  head: 'Get urgent help for: worsening headache, repeated vomiting, drowsiness, confusion, clear fluid from the nose or ears, bleeding that does not stop, or trouble breathing.',
};
const P = (o) => o;
export const PLANS = {
  acl: P({ title: 'ACL tear', limb: 'leg', both: true, opDefault: true, stages: [
    { name: 'Injury', when: 'Day 0', text: 'The ACL tore, usually in a twist or landing. The knee swells within hours. Rest, ice, raise the leg, and use crutches if walking hurts.' },
    { name: 'Prehab', when: 'Weeks 1 to 4', text: 'Before any operation: get the swelling down, the knee fully straight and the thigh muscle working again. Knees that go into surgery strong come out better.', ex: ['quad-set', 'heel-slide', 'knee-straight', 'slr', 'bike'] },
    { name: 'Operation: ACL reconstruction', op: true, when: 'Usually after 3 to 6 weeks, day case', text: 'A tendon graft (from the hamstrings, the kneecap tendon or the thigh tendon) is passed through tunnels in the bone and fixed with screws or buttons. Most people go home the same day on crutches.' },
    { name: 'Exercise-only route', nonop: true, when: 'Weeks 1 to 12', text: 'Some people, especially those who do not do twisting sports, do well with a structured exercise programme and no operation. If the knee keeps giving way, a reconstruction can still be done later.' },
    { name: 'Early rehab', when: 'Weeks 0 to 6 after surgery', text: 'Full straightening first, then bending to 90 degrees and beyond. Off crutches when walking without a limp, often by 2 to 4 weeks.', ex: ['quad-set', 'knee-straight', 'heel-slide', 'slr', 'ankle-pumps', 'mini-squat'] },
    { name: 'Strength', when: 'Months 2 to 4', text: 'Build the thigh, hamstring and hip muscles and balance. Gentle jogging often starts around 3 months when the knee is calm and strong.', ex: ['bike', 'step-up', 'wall-sit', 'bridge', 'ham-curl', 'balance', 'lunge'] },
    { name: 'Running and agility', when: 'Months 4 to 9', text: 'Running, jumping and landing training, then cutting and sport-specific drills.', ex: ['lunge', 'balance', 'hop'] },
    { name: 'Return to sport', when: 'Usually 9 to 12 months', text: 'Returning before 9 months raises the risk of tearing the graft again.', criteria: ['Thigh and hamstring strength at least 90% of the other leg', 'Hop tests at least 90% of the other leg', 'No swelling after training, full movement', 'Feeling confident in the knee; cleared by your surgeon or physiotherapist'] },
  ] }),
  meniscus: P({ title: 'Meniscus tear', limb: 'leg', both: true, opDefault: false, stages: [
    { name: 'Injury', when: 'Day 0', text: 'Twisting on a bent knee, or wear over time in older knees. Pain on the joint line, swelling the next day, sometimes catching or locking.' },
    { name: 'Settle and exercise', nonop: true, when: 'Weeks 0 to 12', text: 'Most worn (degenerative) tears and many small tears settle with exercise, without an operation.', ex: ['quad-set', 'heel-slide', 'slr', 'bike', 'mini-squat', 'bridge'] },
    { name: 'Operation: keyhole repair or trim', op: true, when: 'Day case', text: 'A tear that locks the knee (bucket-handle) or a repairable tear in a young knee is stitched (repair) or the torn part is trimmed (partial meniscectomy). After a repair, weight and deep bending are limited for about 4 to 6 weeks.' },
    { name: 'Rehab', when: 'Weeks 1 to 8 (trim) or 6 to 16 (repair)', text: 'Regain full movement, then strength and balance.', ex: ['wall-sit', 'step-up', 'ham-curl', 'balance', 'lunge'] },
    { name: 'Return to sport', when: '4 to 6 weeks after a trim; 4 to 6 months after a repair', criteria: ['No swelling or catching', 'Full movement', 'Strength close to the other leg', 'Hopping and twisting without pain'] },
  ] }),
  kneeSprain: P({ title: 'Knee ligament sprain (MCL, LCL or PCL)', limb: 'leg', stages: [
    { name: 'Injury', when: 'Day 0', text: 'A blow or twist stretched or tore a ligament at the side or back of the knee. Ice, raise the leg, crutches if needed.' },
    { name: 'Protect', when: 'Weeks 0 to 6', text: 'Most of these heal without surgery. A hinged brace may be used for a few weeks for the worse sprains.', ex: ['quad-set', 'heel-slide', 'slr', 'ankle-pumps', 'bike'] },
    { name: 'Strength', when: 'Weeks 3 to 10', text: 'Build strength and balance as the pain allows.', ex: ['mini-squat', 'step-up', 'bridge', 'balance', 'wall-sit'] },
    { name: 'Return to sport', when: 'Grade I: 1 to 3 weeks; grade II: 3 to 6 weeks; grade III: 6 to 12 weeks or more', criteria: ['No tenderness or giving way', 'Full movement and strength', 'Running, cutting and hopping without pain'] },
  ] }),
  tendonRupture: P({ title: 'Tendon rupture (Achilles or kneecap tendon)', limb: 'leg', both: true, opDefault: true, stages: [
    { name: 'Injury', when: 'Day 0', text: 'A sudden snap or a feeling of being kicked. Walking becomes weak or impossible.' },
    { name: 'Operation: tendon repair', op: true, when: 'Within days to 2 weeks', text: 'The torn ends are stitched together (a kneecap tendon rupture is nearly always repaired).' },
    { name: 'Boot or brace', when: 'Weeks 0 to 8 to 10', text: 'Achilles: a boot with heel wedges, taken out one by one; many Achilles tears now heal as well in a boot as with surgery when started early. Kneecap tendon: a straight brace, bending added step by step.', ex: ['ankle-pumps', 'quad-set', 'slr'] },
    { name: 'Strength', when: 'Months 2 to 6', text: 'Calf or thigh strength comes back slowly and needs months of loading.', ex: ['calf-raise', 'bike', 'mini-squat', 'step-up', 'balance', 'bridge'] },
    { name: 'Return to sport', when: 'Usually 6 to 12 months', criteria: ['Single-leg calf raises or squats close to the other side', 'Jogging and hopping without pain', 'Cleared by your clinician'] },
  ] }),
  ankleSprain: P({ title: 'Ankle sprain', limb: 'leg', stages: [
    { name: 'Injury', when: 'Day 0', text: 'Rolling the foot in stretches or tears the ligaments on the outside of the ankle. Swelling and bruising are common.' },
    { name: 'Protect and move', when: 'Days 1 to 7', text: 'Ice, raise the foot, walk as pain allows; a brace or support for comfort. Early gentle movement heals faster than strict rest.', ex: ['ankle-alphabet', 'ankle-pumps', 'calf-stretch'] },
    { name: 'Strength and balance', when: 'Weeks 1 to 6', text: 'Balance training cuts the chance of spraining it again by about a third to a half.', ex: ['band-ankle', 'calf-raise', 'balance'] },
    { name: 'Return to sport', when: '1 to 6 weeks (high ankle sprains take longer, 6 to 12 weeks)', criteria: ['Walking and running without a limp', 'Balance on the injured leg as good as the other', 'Hopping and cutting without pain', 'A brace or tape for sport for the next months can help'] },
  ] }),
  achillesTendinopathy: P({ title: 'Achilles tendinopathy', limb: 'leg', stages: [
    { name: 'What it is', when: 'Weeks to months', text: 'An overloaded tendon, not torn. It is stiff in the morning and hurts at the start of activity.' },
    { name: 'Calm it down', when: 'Weeks 0 to 2', text: 'Reduce running and jumping to what the tendon tolerates (pain up to 3 out of 10 that settles by the next morning is fine). Complete rest weakens the tendon.', ex: ['calf-raise', 'calf-stretch'] },
    { name: 'Load the tendon', when: 'Weeks 2 to 12', text: 'Heavy, slow calf exercises are the most proven treatment. Shockwave therapy may help if progress stalls.', ex: ['heel-drop', 'calf-raise', 'balance'] },
    { name: 'Return to running', when: 'Usually 3 to 6 months', criteria: ['25 single-leg calf raises close to the other side', 'Hopping without pain', 'Build running up by about 10% a week'] },
  ] }),
  patellarTendinopathy: P({ title: "Jumper's knee (patellar tendinopathy)", limb: 'leg', stages: [
    { name: 'What it is', when: 'Weeks to months', text: 'An overloaded kneecap tendon in jumping sports, not torn. Pain just below the kneecap.' },
    { name: 'Calm it down', when: 'Weeks 0 to 2', text: 'Cut jumping to what the tendon tolerates. Holding exercises often ease the pain.', ex: ['iso-quad', 'bridge'] },
    { name: 'Load the tendon', when: 'Weeks 2 to 12', text: 'Slow heavy loading builds the tendon back up.', ex: ['decline-squat', 'wall-sit', 'step-up', 'lunge'] },
    { name: 'Return to sport', when: 'Usually 3 to 6 months', criteria: ['Single-leg decline squat with little pain', 'Hopping and landing with pain no more than 3 out of 10', 'Jumping added back step by step'] },
  ] }),
  plantarFasciitis: P({ title: 'Plantar fasciitis (heel pain)', limb: 'leg', stages: [
    { name: 'What it is', when: 'Weeks to months', text: 'Overload of the thick band under the sole where it starts at the heel. Worst with the first steps in the morning.' },
    { name: 'First steps', when: 'Weeks 0 to 6', text: 'Supportive shoes, a heel cushion or insole, stretching, and less standing and running for a while.', ex: ['plantar-stretch', 'calf-stretch', 'towel-curl'] },
    { name: 'Load the arch', when: 'Weeks 2 to 12', text: 'Strength exercises for the foot and calf. Night splints, shockwave or an injection may be offered if it does not settle.', ex: ['heel-raise-slow', 'calf-raise'] },
    { name: 'Outlook', when: 'Most settle within 6 to 12 months', criteria: ['Morning pain gone or mild', 'Walking and standing without pain', 'Running built up gradually'] },
  ] }),
  kneeOA: P({ title: 'Knee arthritis', limb: 'leg', both: true, opDefault: false, stages: [
    { name: 'What it is', when: 'Years', text: 'Wear of the joint cartilage. Pain, stiffness and swelling come and go. Exercise is the most helpful treatment at every stage.' },
    { name: 'Exercise and weight', nonop: true, when: 'Ongoing', text: 'Strengthening, staying active and losing weight if needed reduce pain. Pain relief, a brace or an injection can help flares.', ex: ['quad-set', 'slr', 'sit-to-stand', 'bike', 'bridge', 'step-up', 'walk'] },
    { name: 'Operation: knee replacement', op: true, when: 'When pain and stiffness limit daily life despite the above', text: 'The worn surfaces are replaced with metal and plastic. Hospital stay is about 1 to 3 days; walking starts the same or next day.' },
    { name: 'After a replacement', op: true, when: 'Weeks 0 to 12', text: 'Bending to at least 90 degrees by 6 weeks and a straight knee are the early goals. Driving at about 6 weeks.', ex: ['ankle-pumps', 'quad-set', 'heel-slide', 'knee-straight', 'slr', 'sit-to-stand', 'bike'] },
    { name: 'Back to activities', when: '3 to 12 months', criteria: ['Walking, cycling, swimming and golf are encouraged', 'Most people avoid running and jumping on a new knee', 'The knee keeps improving for up to a year'] },
  ] }),
  kneecapPain: P({ title: 'Kneecap pain (chondromalacia patella, runner\'s knee)', limb: 'leg', stages: [
    { name: 'What it is', when: 'Weeks to months', text: "Pain around or behind the kneecap with stairs, squatting, kneeling, running or sitting for long with the knees bent. The cartilage under the kneecap can soften (chondromalacia). Often the load went up too fast, or weak hip and thigh muscles let the knee drop inward so the kneecap rubs off its track. Common in runners, jumpers, cyclists and teenagers." },
    { name: 'Calm it down', when: 'Weeks 0 to 2', text: 'Cut back what hurts for now (less running, no deep squats or kneeling, fewer stairs), not all activity. Ice after activity helps. Kneecap taping, a soft brace or insoles can ease pain in the short term. Exercise in the pain-free range.', ex: ['quad-set', 'slr', 'side-leg-raise', 'clam', 'bridge'] },
    { name: 'Strengthen hip and knee', when: 'Weeks 2 to 8', text: 'The main treatment: hip and thigh strengthening together, 3 times a week. Squats and steps stay shallow at first (knees bent up to about 45 degrees) and go deeper as pain allows. Pain up to 3 out of 10 during exercise is fine if it settles by the next morning. Stretch the front thigh, hamstrings and calf.', ex: ['clam', 'side-leg-raise', 'bridge', 'mini-squat', 'wall-sit', 'step-down', 'quad-stretch', 'ham-stretch', 'calf-stretch'] },
    { name: 'Back to running and sport', when: 'Weeks 6 to 12', text: 'Build running back gradually (walk-run, flat ground first, about 10% more a week). A slightly shorter, quicker stride lowers the load on the kneecap. Deeper squats, lunges and jumping come last.', ex: ['step-up', 'lunge', 'balance', 'hop'] },
    { name: 'Outlook', when: 'Most improve within 6 to 12 weeks', criteria: ['Stairs, squats and running without pain', 'Keep doing the hip and thigh exercises 2 to 3 times a week to stop it coming back', 'An operation is rarely needed'] },
  ] }),
  hipOA: P({ title: 'Hip arthritis', limb: 'leg', both: true, opDefault: false, stages: [
    { name: 'What it is', when: 'Years', text: 'Wear of the hip cartilage. Groin pain and stiffness, trouble with socks and shoes.' },
    { name: 'Exercise and weight', nonop: true, when: 'Ongoing', text: 'Strengthening and staying active help; a walking stick in the opposite hand takes load off the hip.', ex: ['bridge', 'clam', 'hip-abd-stand', 'sit-to-stand', 'bike', 'walk'] },
    { name: 'Operation: hip replacement', op: true, when: 'When pain limits daily life despite the above', text: 'The ball and socket are replaced. Hospital stay is about 1 to 3 days; walking starts the same or next day. Follow the movement advice your team gives to protect the new hip.' },
    { name: 'After a replacement', op: true, when: 'Weeks 0 to 12', text: 'Walking with sticks, then without. Driving usually at about 6 weeks.', ex: ['ankle-pumps', 'quad-set', 'bridge', 'hip-abd-stand', 'sit-to-stand', 'walk'] },
    { name: 'Back to activities', when: '3 to 12 months', criteria: ['Walking, cycling, swimming, golf and dancing are fine', 'Most people avoid high-impact sports'] },
  ] }),
  hipFracture: P({ title: 'Hip fracture', limb: 'leg', opDefault: true, stages: [
    { name: 'Injury', when: 'Day 0', text: 'Usually a fall in an older person with weaker bones. The leg can look shorter and turned out.' },
    { name: 'Operation', op: true, when: 'Within 36 hours', text: 'Screws, a nail or a plate hold the bone, or the ball is replaced. Getting up the day after surgery protects the lungs, the skin and the mind.' },
    { name: 'Up and walking', when: 'Days 1 to 14', text: 'A frame or sticks, with full weight on the leg in most cases. Check for blood clot prevention.', ex: ['ankle-pumps', 'quad-set', 'bridge', 'sit-to-stand', 'walk'] },
    { name: 'Rebuilding', when: 'Weeks 2 to 12', text: 'Strength and balance training at home or in rehab. A bone health check (osteoporosis) and a falls review help prevent the next fracture.', ex: ['sit-to-stand', 'hip-abd-stand', 'step-up', 'balance', 'walk'] },
    { name: 'Outlook', when: '3 to 12 months', criteria: ['Back to walking, often with a stick', 'Bone-strengthening treatment if advised', 'Home safety checked to prevent falls'] },
  ] }),
  legFracture: P({ title: 'Broken leg, ankle or foot bone', limb: 'leg', both: true, opDefault: false, stages: [
    { name: 'Injury', when: 'Day 0', text: 'The bone is checked on X-ray; a break that is out of line is put back.' },
    { name: 'Cast or boot', nonop: true, when: 'Weeks 0 to 6 to 8', text: 'A cast or boot holds a stable break while it heals. You may be told not to put weight on it at first.', ex: ['ankle-pumps', 'quad-set', 'slr', 'walk'] },
    { name: 'Operation', op: true, when: 'Days 0 to 14', text: 'A plate and screws, a nail inside the bone, or screws hold a break that is out of line or into a joint.' },
    { name: 'Weight and movement', when: 'Weeks 2 to 12', text: 'Weight on the leg is added step by step as the X-rays show healing. Most leg bones take 6 to 12 weeks to knit; the shin bone can take 4 to 6 months.', ex: ['ankle-alphabet', 'heel-slide', 'bike', 'calf-raise', 'mini-squat'] },
    { name: 'Strength', when: 'Months 3 to 6', text: 'Build strength and balance back.', ex: ['step-up', 'calf-raise', 'balance', 'bridge', 'walk'] },
    { name: 'Return to sport', when: 'Usually 4 to 9 months', criteria: ['The break has healed on X-ray', 'No limp, strength close to the other leg', 'Hopping and running without pain; cleared by your clinician'] },
  ] }),
  armFracture: P({ title: 'Broken arm, wrist or hand bone', limb: 'arm', both: true, opDefault: false, stages: [
    { name: 'Injury', when: 'Day 0', text: 'Usually a fall on an outstretched hand. A break that is out of line is put back.' },
    { name: 'Cast or splint', nonop: true, when: 'Weeks 0 to 6', text: 'A cast, splint or sling holds a stable break. Keep the fingers, elbow and shoulder moving so they do not stiffen.', ex: ['tendon-glide', 'thumb-opp', 'shoulder-elbow-move'] },
    { name: 'Operation', op: true, when: 'Days 0 to 14', text: 'A plate, nail, wires or screws hold a break that is out of line or into a joint. Movement often starts earlier after a plate.' },
    { name: 'Movement', when: 'Weeks 1 to 10', text: 'Once the cast is off, stiffness is normal. Gentle movement several times a day brings it back.', ex: ['wrist-rom', 'forearm-turn', 'elbow-bend', 'tendon-glide', 'pendulum'] },
    { name: 'Strength', when: 'Weeks 6 to 16', text: 'Grip and arm strength come back over months.', ex: ['grip', 'wall-pushup', 'band-row'] },
    { name: 'Return to work and sport', when: 'Usually 2 to 4 months; heavy lifting and contact sport later', criteria: ['The break has healed on X-ray', 'Movement and grip close to the other side', 'Cleared by your clinician'] },
  ] }),
  rotatorCuff: P({ title: 'Rotator cuff tear', limb: 'arm', both: true, opDefault: false, stages: [
    { name: 'Injury', when: 'Day 0', text: 'A fall or lift, or wear over years. Pain at night and lifting the arm is weak.' },
    { name: 'Exercise route', nonop: true, when: 'Weeks 0 to 12', text: 'Many partial and worn tears, especially in older people, do well with exercises. An injection may ease pain enough to exercise.', ex: ['pendulum', 'table-slide', 'scap-squeeze', 'iso-shoulder', 'band-er', 'band-ir', 'band-row'] },
    { name: 'Operation: cuff repair', op: true, when: 'Often within weeks for a sudden full tear in an active person', text: 'The tendon is stitched back to the bone with anchors through keyhole surgery. A sling for about 4 to 6 weeks.' },
    { name: 'Protect the repair', op: true, when: 'Weeks 0 to 6', text: 'Only movement your surgeon allows, helped by the other arm or the therapist.', ex: ['pendulum', 'elbow-bend', 'grip', 'scap-squeeze'] },
    { name: 'Movement and strength', when: 'Months 2 to 6', text: 'Active movement, then strength.', ex: ['table-slide', 'wall-walk', 'er-stick', 'band-er', 'band-ir', 'band-row', 'wall-pushup'] },
    { name: 'Back to activities', when: '6 to 12 months after a repair', criteria: ['Lifting the arm overhead without pain', 'Strength close to the other side', 'Heavy work and overhead sport last'] },
  ] }),
  cuffTendinopathy: P({ title: 'Rotator cuff tendinopathy (impingement)', limb: 'arm', stages: [
    { name: 'What it is', when: 'Weeks to months', text: 'An overloaded shoulder tendon, often with pain lifting the arm and lying on that side.' },
    { name: 'Settle', when: 'Weeks 0 to 2', text: 'Avoid the most painful overhead movements for a while, but keep the shoulder moving.', ex: ['pendulum', 'iso-shoulder', 'scap-squeeze'] },
    { name: 'Load and strengthen', when: 'Weeks 2 to 12', text: 'Strengthening is the main treatment; an injection may be offered if pain stops you exercising.', ex: ['band-er', 'band-ir', 'band-row', 'wall-pushup', 'wall-walk'] },
    { name: 'Outlook', when: 'Most improve in 3 to 6 months', criteria: ['Lifting overhead without pain', 'Sleeping on that side', 'Sport and work built up gradually'] },
  ] }),
  shoulderInstability: P({ title: 'Shoulder dislocation or labral tear', limb: 'arm', both: true, opDefault: false, stages: [
    { name: 'Injury', when: 'Day 0', text: 'The ball came out of the socket (or nearly) and was put back; the rim (labrum) can tear.' },
    { name: 'Sling', when: 'Weeks 0 to 3', text: 'A sling for comfort for 1 to 3 weeks. Avoid lifting the arm out to the side and turned out.', ex: ['pendulum', 'elbow-bend', 'grip', 'scap-squeeze'] },
    { name: 'Strength', when: 'Weeks 3 to 12', text: 'Strong cuff and shoulder-blade muscles keep the ball centred.', ex: ['iso-shoulder', 'band-er', 'band-ir', 'band-row', 'wall-pushup'] },
    { name: 'Operation: stabilisation', op: true, when: 'If it keeps coming out, or in young contact athletes', text: 'The labrum is stitched back with anchors (keyhole), or a bone block is added. A sling for about 4 to 6 weeks, then rehab.' },
    { name: 'Return to sport', when: 'About 3 months without surgery; 4 to 6 months after', criteria: ['Full, pain-free movement', 'Strength close to the other side', 'Feeling secure in throwing or contact positions'] },
  ] }),
  elbowTendinopathy: P({ title: "Tennis or golfer's elbow", limb: 'arm', stages: [
    { name: 'What it is', when: 'Weeks to months', text: 'An overloaded forearm tendon where it starts at the elbow. Gripping and lifting hurt.' },
    { name: 'Ease the load', when: 'Weeks 0 to 2', text: 'Change grip and lifting (palm up), and use a forearm strap if it helps. Avoid steroid injections for long-term relief: they can slow recovery.', ex: ['wrist-rom', 'grip'] },
    { name: 'Load the tendon', when: 'Weeks 2 to 12', text: 'Slow strengthening exercises are the main treatment.', ex: ['wrist-ext-ecc', 'wrist-flex-ecc', 'grip', 'forearm-turn'] },
    { name: 'Outlook', when: 'Most settle within 6 to 12 months', criteria: ['Gripping and lifting without pain', 'Work and sport built up gradually'] },
  ] }),
  carpalTunnel: P({ title: 'Carpal tunnel syndrome', limb: 'arm', both: true, opDefault: false, stages: [
    { name: 'What it is', when: 'Weeks to years', text: 'The median nerve is squeezed in the carpal tunnel at the wrist: tingling and numbness in the thumb, index and middle fingers, often at night or when gripping, and later a weak, clumsy thumb. In sport it is seen in cyclists (leaning on the handlebars), climbers, rowers, weightlifters and wheelchair athletes.' },
    { name: 'Take the pressure off', nonop: true, when: 'Weeks 0 to 6', text: 'A wrist splint at night that keeps the wrist straight is the first treatment. By day: take breaks from gripping and vibrating tools, keep the wrist straight on the keyboard and the handlebars (padded gloves, change hand position often), and shake the hand out when it tingles. Gentle nerve and tendon gliding keep things moving.', ex: ['hand-shake', 'tendon-glide', 'median-glide', 'fist-spread'] },
    { name: 'Stretches and gliding', nonop: true, when: 'Weeks 2 to 12', text: 'Daily gentle stretches of the forearm and the gliding exercises. Stretch to a mild pull only: a stretch that brings on tingling that lasts is too far. Gliding exercises are safe and widely used, but on their own they help less than a splint or an injection.', ex: ['median-glide', 'tendon-glide', 'wrist-flex-stretch', 'wrist-ext-stretch', 'thumb-opp'] },
    { name: 'Steroid injection', nonop: true, when: 'If the splint is not enough', text: 'An injection into the carpal tunnel often eases symptoms for weeks to months, and shows whether a release is likely to help.' },
    { name: 'Operation: carpal tunnel release', op: true, when: 'If symptoms are constant, there is weakness or numbness, or the above did not help', text: 'The roof of the tunnel (flexor retinaculum) is cut under local anaesthetic to give the nerve room, through a small cut in the palm or by keyhole. Day case.' },
    { name: 'First two weeks after the release', op: true, when: 'Weeks 0 to 2', text: 'Keep the hand raised for the first days and move the fingers from day one so the tendons glide. Light use (eating, dressing, typing) is fine; no heavy gripping until the wound has healed.', ex: ['tendon-glide', 'fist-spread', 'thumb-opp'] },
    { name: 'Getting strength back', op: true, when: 'Weeks 2 to 12', text: 'Once the stitches are out: scar massage, wrist movement and gentle stretches, then grip work. The palm can be tender to lean on (pillar pain) for a few months.', ex: ['scar-massage', 'wrist-flex-stretch', 'wrist-ext-stretch', 'grip', 'median-glide'] },
    { name: 'Back to sport and work', when: 'Desk work 1 to 2 weeks after a release; heavy work, push-ups, weights, climbing and cycling usually 4 to 6 weeks', criteria: ['Night tingling usually goes within days of a release', 'Long-standing numbness or a thin thumb muscle may recover only partly, over months', 'Grip strength close to the other hand before heavy lifting or climbing', 'Leaning on the palm (push-ups, handlebars) comfortable'] },
  ] }),
  handOA: P({ title: 'Hand or wrist arthritis', limb: 'arm', stages: [
    { name: 'What it is', when: 'Years', text: 'Wear (or inflammation) of the joints of the hand, thumb base or wrist. Pain, stiffness and knobbly joints.' },
    { name: 'Look after the joints', when: 'Ongoing', text: 'Exercise, a splint for the thumb base, easier-grip tools, and pain relief help. Inflammatory arthritis needs a rheumatologist and medicines to protect the joints.', ex: ['tendon-glide', 'thumb-opp', 'thumb-iso', 'grip', 'wrist-rom'] },
    { name: 'If it stays bad', when: 'Months to years', text: 'An injection, or an operation such as removing the trapezium (thumb base) or fusing a joint.' },
  ] }),
  backPain: P({ title: 'Low back pain', limb: 'spine', stages: [
    { name: 'What it is', when: 'Day 0', text: 'Most back pain comes from muscles, joints and discs, not serious damage, and most settles within 6 weeks.' },
    { name: 'Keep moving', when: 'Days 1 to 14', text: 'Stay as active as you can; bed rest slows recovery. Heat and simple pain relief help.', ex: ['pelvic-tilt', 'knee-chest', 'cat-camel', 'walk'] },
    { name: 'Strength', when: 'Weeks 2 to 12', text: 'Build the back, stomach and hip muscles.', ex: ['bridge', 'bird-dog', 'side-plank', 'walk'] },
    { name: 'Back to normal', when: 'Usually within 6 to 12 weeks', criteria: ['Back to work early, with changes if needed', 'Keep up regular exercise to make the next episode less likely'] },
  ] }),
  sciatica: P({ title: 'Herniated disc with sciatica', limb: 'spine', both: true, opDefault: false, stages: [
    { name: 'Injury', when: 'Day 0', text: 'The disc bulges out and presses on a nerve root: pain, tingling or weakness down the leg.' },
    { name: 'Settle', nonop: true, when: 'Weeks 0 to 6', text: 'Most herniated discs shrink on their own over weeks to months. Keep walking; pain relief and nerve medicines can help.', ex: ['walk', 'press-up', 'nerve-floss-leg', 'pelvic-tilt'] },
    { name: 'Injection or operation', op: true, when: 'If severe leg pain lasts more than about 6 to 12 weeks, or weakness grows', text: 'A steroid injection around the nerve, or a microdiscectomy (removing the piece of disc pressing on the nerve). Urgent surgery if bladder or bowel are affected.' },
    { name: 'Strength', when: 'Weeks 4 to 12', text: 'Build the back and hip muscles.', ex: ['bridge', 'bird-dog', 'side-plank', 'walk'] },
    { name: 'Back to normal', when: 'Most people within 3 months', criteria: ['Leg pain gone or mild', 'Back to work, with lifting built up gradually'] },
  ] }),
  stenosis: P({ title: 'Spinal stenosis', limb: 'spine', both: true, opDefault: false, stages: [
    { name: 'What it is', when: 'Years', text: 'The space for the nerves narrows with age. Legs get heavy or painful on walking and ease on sitting or bending forward.' },
    { name: 'Exercise', nonop: true, when: 'Ongoing', text: 'Bending-forward exercises, cycling and walking with a frame or trolley help many people.', ex: ['flexion-sit', 'knee-chest', 'pelvic-tilt', 'bike', 'walk'] },
    { name: 'Operation: decompression', op: true, when: 'If walking distance stays very short', text: 'Bone and thickened ligament are removed to give the nerves room; sometimes a fusion is added for a slipped vertebra.' },
    { name: 'Outlook', when: 'Months', criteria: ['Walking further without leg symptoms', 'Keep active to stay fit'] },
  ] }),
  neck: P({ title: 'Neck pain', limb: 'neck', stages: [
    { name: 'What it is', when: 'Day 0', text: 'A strain (such as whiplash), a worn disc or arthritis. Most neck pain settles within weeks.' },
    { name: 'Keep moving', when: 'Days 1 to 14', text: 'Gentle movement is better than a collar for most neck pain.', ex: ['neck-rom', 'chin-tuck', 'scap-squeeze'] },
    { name: 'Strength', when: 'Weeks 2 to 12', text: 'Posture and shoulder-blade strength.', ex: ['chin-tuck', 'band-row', 'scap-squeeze'] },
    { name: 'Outlook', when: 'Most within 6 to 12 weeks', criteria: ['Full movement', 'Back to work and driving when you can turn the head well'] },
  ] }),
  spineFracture: P({ title: 'Broken vertebra, rib or pelvis', limb: 'spine', stages: [
    { name: 'Injury', when: 'Day 0', text: 'Many of these breaks are stable and heal without an operation; an unstable break needs surgery.' },
    { name: 'Settle', when: 'Weeks 0 to 6', text: 'Pain relief so you can breathe deeply and move. Walk little and often.', ex: ['breathing', 'ankle-pumps', 'walk'] },
    { name: 'Strength', when: 'Weeks 6 to 12', text: 'Build back and hip strength. A bone health check after a low-energy break.', ex: ['pelvic-tilt', 'bridge', 'bird-dog', 'walk'] },
    { name: 'Outlook', when: 'Usually 6 to 12 weeks to heal', criteria: ['Pain settled', 'Back to daily activities step by step'] },
  ] }),
  muscleStrain: P({ title: 'Muscle strain (pulled muscle)', limb: 'leg', stages: [
    { name: 'Injury', when: 'Day 0', text: 'A sudden pull during sprinting or lunging, with pain and sometimes bruising.' },
    { name: 'Protect', when: 'Days 1 to 5', text: 'Walk as pain allows, ice, no stretching into pain yet.', ex: ['walk', 'ankle-pumps'] },
    { name: 'Load', when: 'Weeks 1 to 4', text: 'Strengthen early and progressively; it speeds healing.', ex: ['bridge', 'ham-curl', 'calf-raise', 'balance'] },
    { name: 'Return to sport', when: 'Mild 1 to 3 weeks; moderate 3 to 8 weeks', criteria: ['Full strength and stretch without pain', 'Sprinting at full speed without pain', 'Keep up strength work to avoid re-injury'] },
  ] }),
  dislocation: P({ title: 'Joint dislocation', limb: 'leg', stages: [
    { name: 'Injury', when: 'Day 0', text: 'The joint came out and is put back as soon as possible; nerves and blood supply are checked.' },
    { name: 'Protect', when: 'Weeks 0 to 6', text: 'A brace, sling or crutches while the joint settles. Torn ligaments may need repair.' },
    { name: 'Movement and strength', when: 'Weeks 2 to 12', text: 'Your physiotherapist guides movement back, then strength and balance.' },
    { name: 'Return to sport', when: 'Usually 3 to 6 months', criteria: ['Full movement and strength', 'The joint feels secure', 'Cleared by your clinician'] },
  ] }),
  child: P({ title: "Child's fracture", limb: 'arm', stages: [
    { name: 'Injury', when: 'Day 0', text: "Children's bones are softer and heal fast. A break that is out of line is gently put back, often under sedation." },
    { name: 'Cast, splint or sling', when: 'Weeks 0 to 6', text: 'A buckle fracture often needs only a removable splint for about 3 weeks; greenstick and growth-plate breaks usually need a cast for 4 to 6 weeks. Keep the fingers or toes moving.' },
    { name: 'Back to play', when: 'Weeks 4 to 10', text: 'Children usually get their movement back by themselves through play; formal physiotherapy is seldom needed.' },
    { name: 'Growth checks', when: 'Months 3 to 12', text: 'Growth-plate injuries are checked with X-rays to make sure the bone keeps growing straight and evenly.', criteria: ['Back to sport usually 2 to 6 weeks after the cast comes off', 'Tell the doctor if the limb looks crooked or shorter later'] },
  ] }),
  frozenShoulder: P({ title: 'Frozen shoulder', limb: 'arm', stages: [
    { name: 'Freezing', when: 'About 2 to 9 months', text: 'Pain, often worse at night, and the shoulder slowly stiffens. Pain relief, and a steroid injection into the joint, ease this phase the most. Gentle movement within comfort; forcing it hurts.', ex: ['pendulum', 'table-slide', 'scap-squeeze'] },
    { name: 'Frozen', when: 'About 4 to 12 months', text: 'Less pain but very stiff, especially turning the arm out and reaching behind the back. Daily stretching keeps the movement you have and helps it return.', ex: ['table-slide', 'wall-walk', 'er-stick', 'cross-stretch'] },
    { name: 'Thawing', when: 'About 6 months to 2 years or more', text: 'Movement slowly comes back. Strength exercises are added as it frees up. If it stays stuck, a hydrodilatation (stretching the capsule with fluid), manipulation under anaesthetic or a keyhole release can help.', ex: ['wall-walk', 'er-stick', 'band-er', 'band-ir', 'band-row'] },
    { name: 'Outlook', when: '1 to 3 years', criteria: ['Most people get back most of their movement', 'A little stiffness can remain but rarely limits daily life', 'The other shoulder is affected later in some people'] },
  ] }),
  triggerFinger: P({ title: 'Trigger finger', limb: 'arm', both: true, opDefault: false, stages: [
    { name: 'What it is', when: 'Weeks to months', text: 'The tendon catches in its pulley at the base of the finger; the finger clicks or locks, worst in the morning.' },
    { name: 'Splint and injection', nonop: true, when: 'Weeks 0 to 12', text: 'A small splint that keeps the knuckle straight at night, and a steroid injection into the tendon sheath, settle it in many people (an injection works in about 6 to 7 out of 10).', ex: ['tendon-glide', 'finger-block'] },
    { name: 'Operation: trigger finger release', op: true, when: 'If it keeps locking', text: 'The A1 pulley is cut through a small cut in the palm (or with a needle) under local anaesthetic, so the tendon glides freely. Day case.' },
    { name: 'After the release', op: true, when: 'Weeks 0 to 4', text: 'Move the finger fully from the first day; keep the wound clean and dry until it heals.', ex: ['tendon-glide', 'finger-block', 'grip'] },
    { name: 'Outlook', when: 'Weeks', criteria: ['No more catching or locking', 'Full bending and straightening', 'Back to normal use, grip strength over a few weeks'] },
  ] }),
  deQuervain: P({ title: "De Quervain's tenosynovitis", limb: 'arm', both: true, opDefault: false, stages: [
    { name: 'What it is', when: 'Weeks to months', text: 'The two thumb tendons rub in a thickened tunnel at the wrist. Pain on the thumb side of the wrist when gripping or lifting.' },
    { name: 'Rest the tendons', nonop: true, when: 'Weeks 0 to 6', text: 'A splint that holds the thumb and wrist still, lifting with the palm up and the thumb tucked in (for example lifting a baby under the bottom), and pain relief. A steroid injection into the tunnel helps most people.', ex: ['wrist-rom'] },
    { name: 'Operation: tunnel release', op: true, when: 'If it does not settle after months', text: 'The roof of the tunnel is opened under local anaesthetic, taking care of the small skin nerve beside it. Day case.' },
    { name: 'Strength', when: 'Weeks 4 to 12', text: 'Build grip and thumb strength gradually as the pain settles. Thumb to fingertip: stop at the finger where the wrist starts to hurt.', ex: ['thumb-opp', 'grip', 'thumb-iso', 'wrist-rom', 'forearm-turn'] },
    { name: 'Outlook', when: 'Most settle within weeks to a few months', criteria: ['Gripping and lifting without pain', 'Thumb use back to normal'] },
  ] }),
  facial: P({ title: 'Face or skull injury', limb: 'head', stages: [
    { name: 'Injury', when: 'Day 0', text: 'Swelling and bruising peak at 2 to 3 days. Keep the head raised and use cold packs.' },
    { name: 'Treatment', when: 'Days 0 to 14', text: 'Many breaks heal on their own; a break that is out of line is set, sometimes with small plates. Soft food for a jaw fracture.' },
    { name: 'Healing', when: 'Weeks 2 to 8', text: 'Most facial bones knit in about 6 weeks. Avoid contact sport until cleared.' },
    { name: 'Outlook', when: '6 to 8 weeks', criteria: ['Bite and breathing through the nose back to normal', 'Cleared before contact sport (a face guard may be advised)'] },
  ] }),
};

// generic plans for sprains, tendons and arthritis on other joints (arm or leg chosen at run time)
// own plans for conditions that were on a nearby plan before (physio review, Dec 10)
PLANS.malletFinger = { title: 'Mallet finger', limb: 'arm', stages: [
  { name: 'What it is', when: 'Day 0', text: 'The tendon that straightens the end of the finger has torn or pulled off a flake of bone, so the fingertip droops.' },
  { name: 'Splint full time', when: 'Weeks 0 to 6 to 8', text: 'A small splint keeps the end joint straight day and night. Do not bend the end joint at all, even to wash: slide the splint off with the finger flat on a table. One bend can stretch the healing tendon and the droop comes back.', ex: ['mallet-pip'] },
  { name: 'Night splint and gentle bending', when: 'Weeks 6 to 10', text: 'Splint at night only; start gently bending the end joint as your clinician shows you.', ex: ['finger-block'] },
  { name: 'Outlook', when: 'By 3 months', criteria: ['The fingertip stays straight', 'A small droop can remain and usually does not matter'] },
] };
PLANS.cubitalTunnel = { title: 'Cubital tunnel syndrome (ulnar nerve at the elbow)', limb: 'arm', stages: [
  { name: 'What it is', when: 'Weeks to years', text: 'The ulnar nerve is squeezed or stretched behind the inner elbow ("funny bone"): tingling in the ring and little fingers, later a weak, clumsy hand.' },
  { name: 'Ease the nerve', when: 'Weeks 0 to 12', text: 'Avoid long or held elbow bending: hold the phone in the other hand or use earphones, do not lean on the elbow, and keep the elbow straighter at night (a towel wrapped loosely round it).', ex: ['ulnar-glide', 'fist-spread'] },
  { name: 'Operation', op: true, when: 'If weakness appears or it does not settle', text: 'The nerve is freed, and sometimes moved to the front of the elbow.' },
  { name: 'Outlook', when: 'Months', criteria: ['Tingling settles', 'Grip strength back'] },
] };
PLANS.distalBiceps = { title: 'Torn biceps tendon at the elbow', limb: 'arm', both: true, opDefault: true, stages: [
  { name: 'Injury', when: 'Day 0', text: 'The biceps tendon pulled off the forearm bone at the elbow, often lifting something heavy. Bending the elbow and turning the palm up are weak.' },
  { name: 'Operation: reattach the tendon', op: true, when: 'Within 2 to 3 weeks', text: 'The tendon is fixed back to the bone. A brace protects it.' },
  { name: 'Protect', when: 'Weeks 0 to 6', text: 'Brace as told. Gentle bending and straightening only within the brace limits; no lifting.', ex: ['elbow-bend', 'forearm-turn', 'tendon-glide'] },
  { name: 'Strength', when: 'Weeks 8 to 16', text: 'Light strengthening only when your surgeon allows, then build up.', ex: ['grip', 'band-row', 'wall-pushup'] },
  { name: 'Return to work and sport', when: '4 to 6 months', criteria: ['Full movement', 'Strength close to the other side'] },
] };
PLANS.shoulderOA = { title: 'Shoulder arthritis or shoulder replacement', limb: 'arm', both: true, opDefault: false, stages: [
  { name: 'What it is', when: 'Months to years', text: 'Worn cartilage in the shoulder (or the joint at the top of it) makes it stiff and painful, often at night.' },
  { name: 'Keep it moving', nonop: true, when: 'Ongoing', text: 'Gentle daily movement, shoulder blade control and pain relief. An injection can help for a while.', ex: ['pendulum', 'table-slide', 'scap-squeeze', 'wall-walk'] },
  { name: 'Operation: shoulder replacement', op: true, when: 'When pain and stiffness are severe', text: 'The worn joint is replaced. A sling for a few weeks; only the movements your surgeon allows (often no pushing up from a chair and limited turning out at first).' },
  { name: 'After the replacement', op: true, when: 'Weeks 0 to 6', text: 'Only the movements your surgeon or physio has allowed.', ex: ['pendulum', 'table-slide', 'elbow-bend', 'tendon-glide'] },
  { name: 'Strength', when: 'Weeks 6 to 16', text: 'Light strengthening as allowed.', ex: ['scap-squeeze', 'iso-shoulder', 'band-row'] },
  { name: 'Outlook', when: 'Months', criteria: ['Less pain, especially at night', 'Daily tasks overhead easier'] },
] };
PLANS.elbowOA = { title: 'Elbow arthritis', limb: 'arm', stages: [
  { name: 'What it is', when: 'Months to years', text: 'Worn cartilage or bone spurs make the elbow stiff, often unable to straighten fully, and sore at the ends of movement.' },
  { name: 'Keep it moving', when: 'Ongoing', text: 'Daily bending, straightening and forearm turning keep the range you have. Pain relief and activity changes help; surgery can clean out spurs if it locks or is very stiff.', ex: ['elbow-bend', 'forearm-turn', 'grip'] },
  { name: 'Outlook', when: 'Ongoing', criteria: ['Range kept', 'Daily tasks manageable'] },
] };
PLANS.sprainArm = { ...PLANS.kneeSprain, title: 'Ligament sprain', limb: 'arm', stages: [
  { name: 'Injury', when: 'Day 0', text: 'A ligament was stretched or torn. Ice, raise the arm, and protect it as advised.' },
  { name: 'Protect', when: 'Weeks 0 to 6', text: 'A splint or brace for the worse sprains; some complete tears (for example the thumb UCL) are repaired.', ex: ['tendon-glide', 'wrist-rom', 'elbow-bend'] },
  { name: 'Strength', when: 'Weeks 3 to 12', text: 'Strength and control return over weeks.', ex: ['grip', 'thumb-iso', 'band-row', 'wall-pushup'] },
  { name: 'Return to sport', when: '2 to 12 weeks by grade', criteria: ['No pain or looseness', 'Strength close to the other side'] },
] };

// which plan fits a quick pick (by key)
const BY_KEY = {
  'acl-tear': 'acl', 'acl-reconstruction': 'acl', 'meniscus-tear': 'meniscus', 'bucket-handle-tear': 'meniscus',
  'mcl-sprain': 'kneeSprain', 'lcl-sprain': 'kneeSprain', 'pcl-tear': 'kneeSprain', 'knee-brace': 'kneeSprain',
  'patellar-tendon-rupture': 'tendonRupture', 'achilles-rupture': 'tendonRupture', 'distal-biceps-rupture': 'distalBiceps',
  'ankle-sprain': 'ankleSprain', 'high-ankle-sprain': 'ankleSprain', 'achilles-tendinopathy': 'achillesTendinopathy',
  'jumpers-knee': 'patellarTendinopathy', 'plantar-fasciitis': 'plantarFasciitis',
  'knee-arthritis': 'kneeOA', 'knee-arthritis-early': 'kneeOA', 'knee-arthritis-severe': 'kneeOA', 'knee-replacement': 'kneeOA', 'knee-cartilage-damage': 'kneeOA', 'chondromalacia-patella': 'kneecapPain', 'knee-ocd': 'kneeOA',
  'hip-arthritis': 'hipOA', 'hip-replacement': 'hipOA', 'hip-labral-tear': 'hipOA', 'hip-fracture': 'hipFracture', 'hip-screws': 'hipFracture',
  'hamstring-strain': 'muscleStrain', 'calf-strain': 'muscleStrain', 'thigh-bruise': 'muscleStrain',
  'hip-dislocation': 'dislocation', 'knee-dislocation': 'dislocation', 'kneecap-dislocation': 'dislocation', 'elbow-dislocation': 'dislocation',
  'rotator-cuff-tear': 'rotatorCuff', 'rotator-cuff-partial': 'rotatorCuff', 'cuff-tendinopathy': 'cuffTendinopathy', 'biceps-long-head-rupture': 'cuffTendinopathy',
  'labral-tear': 'shoulderInstability', 'shoulder-dislocation': 'shoulderInstability', 'ac-separation': 'shoulderInstability',
  'tennis-elbow': 'elbowTendinopathy', 'golfers-elbow': 'elbowTendinopathy', 'carpal-tunnel': 'carpalTunnel', 'cubital-tunnel': 'cubitalTunnel',
  'shoulder-arthritis': 'shoulderOA', 'ac-joint-arthritis': 'shoulderOA', 'elbow-arthritis': 'elbowOA', 'thumb-base-arthritis': 'handOA', 'heberden-nodes': 'handOA', 'bouchard-nodes': 'handOA', 'rheumatoid-hand': 'handOA', 'wrist-arthritis': 'handOA', 'shoulder-replacement': 'shoulderOA',
  'skiers-thumb': 'sprainArm', 'tfcc-tear': 'sprainArm', 'scapholunate-tear': 'sprainArm', 'elbow-ucl-tear': 'sprainArm', 'mallet-finger': 'malletFinger',
  'frozen-shoulder': 'frozenShoulder', 'trigger-finger': 'triggerFinger', 'de-quervain': 'deQuervain',
  'herniated-disc-l4-l5': 'sciatica', 'herniated-disc-l5-s1': 'sciatica', 'annular-tear': 'backPain', 'worn-disc': 'backPain', 'facet-arthritis': 'backPain', 'low-back-strain': 'backPain', 'si-joint-sprain': 'backPain', 'sacroiliitis': 'backPain', 'spondylolysis': 'backPain',
  'spinal-stenosis': 'stenosis', 'spondylolisthesis': 'stenosis', 'neck-disc-herniation': 'neck', 'whiplash': 'neck', 'neck-arthritis': 'neck',
  'compression-fracture': 'spineFracture', 'rib-fracture': 'spineFracture', 'pelvic-fracture': 'spineFracture', 'acetabulum-fracture': 'hipFracture',
};
const ARM_LIMBS = new Set(['shoulder', 'hand']);
// the plan for one injury: a quick pick's own, else by kind of tissue and page; null when none fits (nerves, vessels, skin, ...)
export function planFor({ key, kind, type, limb, kids }) {
  if (kids || type === 85 || type === 86 || (type >= 91 && type <= 95)) return withRoute(PLANS.child, limb);
  if (key === 'toddlers-fracture' || key === 'scfe') return withRoute(PLANS.child, limb);
  if (key && BY_KEY[key]) return withRoute(PLANS[BY_KEY[key]], limb);
  if (limb === 'head') return PLANS.facial;
  const arm = ARM_LIMBS.has(limb);
  if (kind === 'bone') {
    if ([26, 81, 82, 83, 84, 75, 76, 77, 78, 79, 71, 72, 73, 74].includes(type)) return limb === 'leg' ? PLANS.kneeOA : limb === 'spine' ? PLANS.backPain : PLANS.handOA;
    if (type === 28) return PLANS.dislocation;
    if (type === 27) return PLANS.stenosis;
    if (limb === 'spine') return PLANS.spineFracture;
    return arm ? PLANS.armFracture : PLANS.legFracture;
  }
  if (kind === 'spinaldisc') return type === 13 ? PLANS.sciatica : type === 15 ? PLANS.stenosis : PLANS.backPain;
  if (kind === 'ligament') return arm ? PLANS.sprainArm : limb === 'spine' ? PLANS.backPain : PLANS.kneeSprain;
  if (kind === 'tendon') return type === 3 ? PLANS.tendonRupture : arm ? PLANS.cuffTendinopathy : PLANS.achillesTendinopathy;
  if (kind === 'meniscus') return arm ? PLANS.sprainArm : PLANS.meniscus;
  if (kind === 'labrum') return arm ? PLANS.shoulderInstability : PLANS.hipOA;
  if (kind === 'muscle') return PLANS.muscleStrain;
  if (kind === 'jointcapsule') return PLANS.frozenShoulder;
  if (kind === 'pulley') return PLANS.triggerFinger;
  if (kind === 'sheath') return PLANS.deQuervain;
  return null;
}
// a plan used on the arm pages keeps its own red flags; the generic "dislocation" plan follows the page
const withRoute = (p, limb) => (p === PLANS.dislocation || p === PLANS.child ? { ...p, limb: ARM_LIMBS.has(limb) ? 'arm' : limb === 'leg' ? 'leg' : p.limb } : p);
export const redFlags = (plan) => RED_FLAGS[plan.limb] || RED_FLAGS.leg;
// the stages for one route: with an operation (op stages, no nonop ones) or without
export const stagesFor = (plan, op) => plan.stages.filter((s) => (op ? !s.nonop : !s.op));

// ---------- HTML ----------
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function exerciseHTML(id, n, { show = false, cond = '' } = {}) {
  const e = EXERCISES[id]; if (!e) return '';
  const a = show && ANIMS[id];
  return `<li class="rx-ex"><b>${n ? `${n}. ` : ''}${esc(e.name)}</b>${a ? ` <button class="mini rx-show" data-ex="${id}"${cond ? ` data-cond="${cond}"` : ''}>▶ Show me on the 3D body</button> <button class="mini rx-show" data-ex="${id}" data-close="1" title="The same exercise close up on the detailed ${a.page}">Close-up on the ${a.page}</button>` : ''}<ol>${e.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><span class="rx-dose">${esc(e.dose)}</span></li>`;
}
// the journey: one row per stage (time, what happens, the exercises for that stage)
export function journeyHTML(plan, op, { exercises = true } = {}) {
  const st = stagesFor(plan, op);
  // which condition this is, so "Show me" opens the Exercises page filtered to it
  const cond = Object.keys(PLANS).find((k) => PLANS[k] === plan) || Object.keys(PLANS).find((k) => PLANS[k].title === plan?.title) || '';
  return `<ol class="rx-journey">${st.map((s, i) => `<li class="rx-stage${s.op ? ' is-op' : ''}"><span class="rx-dot">${i + 1}</span><div><div class="rx-when">${esc(s.when)}</div><b>${esc(s.name)}</b><p>${esc(s.text || '')}</p>`
    + (s.criteria ? `<ul class="rx-crit">${s.criteria.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : '')
    + (exercises && s.ex?.length ? `<details class="rx-exs"><summary>Exercises for this stage (${s.ex.length})</summary><ul>${s.ex.map((x) => exerciseHTML(x, 0, { show: true, cond })).join('')}</ul></details>` : '')
    + '</div></li>').join('')}</ol>`;
}
// all exercises of a route, each once, in stage order
export const exercisesOf = (plan, op) => [...new Set(stagesFor(plan, op).flatMap((s) => s.ex || []))];
export const RX_NOTE = 'Typical times for many people, not a promise. Your own clinician and physiotherapist will adjust this plan for you. Stop an exercise that causes sharp pain and ask before you go on.';
