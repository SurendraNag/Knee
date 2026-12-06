// Recovery plan (v0.47.0-preview, from the two-surgeon review; ALL CONTENT FOR DOCTOR AND PHYSIOTHERAPIST REVIEW):
// the journey from injury through treatment and rehab to return to work or sport, with home exercises for each stage,
// shown in a dialog and printed as a one-to-two page patient handout. Typical times only: every person is different and the
// treating clinician's plan comes first. No three.js here; main.js decides which plan fits the injury being explained.

// ---------- exercise library ----------
// steps: what to do, in plain words; dose: how much; easy-to-hard order inside each plan stage
export const EXERCISES = {
  // knee and hip
  'quad-set': { name: 'Thigh tightening (quad sets)', steps: ['Sit or lie with the leg straight.', 'Tighten the front thigh muscle to press the back of the knee down.', 'Hold 5 seconds, relax.'], dose: '10 times, 3 times a day' },
  'slr': { name: 'Straight leg raise', steps: ['Lie on your back, other knee bent.', 'Tighten the thigh, then lift the straight leg to the height of the other knee.', 'Lower slowly.'], dose: '10 times, 2 to 3 sets' },
  'heel-slide': { name: 'Heel slides', steps: ['Lie on your back.', 'Slide the heel toward your bottom to bend the knee as far as is comfortable.', 'Slide it back to straight.'], dose: '10 times, 3 times a day' },
  'ankle-pumps': { name: 'Ankle pumps', steps: ['Point the foot down, then pull it up toward you.', 'Keep it moving smoothly.'], dose: '20 times every hour while resting (helps prevent blood clots)' },
  'knee-straight': { name: 'Knee straightening stretch', steps: ['Sit with the heel on a rolled towel, nothing under the knee.', 'Let the knee sag straight; gently press down on the thigh.'], dose: '5 minutes, 3 times a day' },
  'mini-squat': { name: 'Mini squats', steps: ['Stand holding a counter, feet hip-width apart.', 'Bend the knees a little, as if to sit, keeping the knees over the toes.', 'Stand back up.'], dose: '10 to 15 times, 3 sets' },
  'sit-to-stand': { name: 'Sit to stand', steps: ['Sit near the front of a firm chair.', 'Lean forward and stand up, using your hands only if needed.', 'Sit down slowly.'], dose: '10 times, 2 to 3 sets' },
  'step-up': { name: 'Step-ups', steps: ['Face a low step and hold a rail.', 'Step up with the injured leg, straighten it, step down slowly.'], dose: '10 to 15 times, 3 sets' },
  'bridge': { name: 'Bridge', steps: ['Lie on your back, knees bent, feet flat.', 'Squeeze the buttocks and lift the hips until the body is in a straight line.', 'Hold 3 seconds, lower slowly.'], dose: '10 times, 3 sets' },
  'clam': { name: 'Clams', steps: ['Lie on your side, hips and knees bent, heels together.', 'Lift the top knee without rolling the hips back.', 'Lower slowly.'], dose: '15 times, 3 sets each side' },
  'hip-abd-stand': { name: 'Standing leg out to the side', steps: ['Stand holding a counter.', 'Lift the leg out to the side, toes pointing forward.', 'Lower slowly.'], dose: '10 to 15 times, 2 sets' },
  'ham-curl': { name: 'Standing hamstring curl', steps: ['Stand holding a counter.', 'Bend the knee to bring the heel toward the buttock.', 'Lower slowly.'], dose: '10 to 15 times, 3 sets' },
  'bike': { name: 'Exercise bike', steps: ['Seat high enough that the knee is almost straight at the bottom.', 'Pedal with light resistance; rock back and forth first if a full turn is not yet possible.'], dose: '10 to 20 minutes a day' },
  'balance': { name: 'Single-leg balance', steps: ['Stand on the injured leg near a counter.', 'Hold your balance; make it harder by closing your eyes or standing on a cushion.'], dose: '30 seconds, 5 times' },
  'wall-sit': { name: 'Wall sit', steps: ['Lean your back on a wall, feet forward.', 'Slide down until the knees are bent about 45 to 60 degrees.', 'Hold, then slide up.'], dose: '30 to 45 seconds, 5 times' },
  'decline-squat': { name: 'Slow single-leg squat on a slope (tendon loading)', steps: ['Stand on the sore leg on a board sloping down in front.', 'Slowly bend the knee to about 60 degrees over 3 seconds.', 'Use both legs to come back up.'], dose: '15 times, 3 sets, once a day; some discomfort (up to 3 out of 10) is allowed if it settles by the next morning' },
  'iso-quad': { name: 'Thigh hold (tendon pain relief)', steps: ['Sit on a leg-extension machine or with a band round the ankle.', 'Push to hold the knee at about 60 degrees, without moving.'], dose: '45 seconds, 5 times, 1 to 2 minutes rest' },
  'lunge': { name: 'Lunges', steps: ['Take a long step forward.', 'Lower the back knee toward the floor, front knee over the ankle.', 'Push back up.'], dose: '10 times each leg, 3 sets' },
  'hop': { name: 'Hopping and landing practice (when cleared)', steps: ['Start with two-leg jumps, landing softly with knees over toes.', 'Progress to hops on the injured leg, then side to side.'], dose: 'Your physiotherapist sets the level' },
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
  'tendon-glide': { name: 'Tendon gliding', steps: ['Start with the fingers straight.', 'Make a hook fist, a full fist, a flat fist (straight fingertips) and back to straight.'], dose: '10 times, 3 times a day' },
  'grip': { name: 'Grip squeeze', steps: ['Squeeze a soft ball or putty.', 'Hold 3 seconds, relax.'], dose: '10 to 15 times, 3 sets' },
  'thumb-opp': { name: 'Thumb to each fingertip', steps: ['Touch the tip of the thumb to the tip of each finger in turn, making an O.'], dose: '10 rounds, 3 times a day' },
  'median-glide': { name: 'Nerve gliding (median nerve)', steps: ['Make a fist, then straighten the fingers and thumb.', 'Bend the wrist back, turn the palm up, and gently pull the thumb back.', 'Hold 3 to 5 seconds; it should not cause tingling that lasts.'], dose: '5 times, 2 to 3 times a day' },
  'finger-block': { name: 'Finger joint bending, one joint at a time', steps: ['Hold the finger just below the joint you are working on.', 'Bend only that joint, then straighten.'], dose: '10 times each joint, 3 times a day' },
  'thumb-iso': { name: 'Thumb base strengthening', steps: ['Press the thumb tip into the side of the index finger, making a C shape with the web space.', 'Hold 5 seconds.'], dose: '10 times, twice a day' },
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
    { name: 'What it is', when: 'Weeks to years', text: 'The median nerve is squeezed at the wrist: tingling in the thumb and first fingers, often at night.' },
    { name: 'First steps', nonop: true, when: 'Weeks 0 to 12', text: 'A wrist splint at night keeps the wrist straight. A steroid injection can help for months.', ex: ['median-glide', 'tendon-glide'] },
    { name: 'Operation: carpal tunnel release', op: true, when: 'If symptoms are constant, there is weakness or numbness, or the above did not help', text: 'The roof of the tunnel is cut under local anaesthetic to give the nerve room. Day case.' },
    { name: 'After the release', op: true, when: 'Weeks 0 to 6', text: 'Move the fingers from day one. Light use at 1 to 2 weeks; grip strength returns over about 3 months.', ex: ['tendon-glide', 'thumb-opp', 'grip'] },
    { name: 'Outlook', when: 'Weeks to months', criteria: ['Night tingling usually goes within days of a release', 'Long-standing numbness may recover only partly'] },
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
    { name: 'Rest the tendons', nonop: true, when: 'Weeks 0 to 6', text: 'A splint that holds the thumb and wrist still, lifting with the palm up and the thumb tucked in (for example lifting a baby under the bottom), and pain relief. A steroid injection into the tunnel helps most people.', ex: ['thumb-opp', 'wrist-rom'] },
    { name: 'Operation: tunnel release', op: true, when: 'If it does not settle after months', text: 'The roof of the tunnel is opened under local anaesthetic, taking care of the small skin nerve beside it. Day case.' },
    { name: 'Strength', when: 'Weeks 4 to 12', text: 'Build grip and thumb strength gradually as the pain settles.', ex: ['grip', 'thumb-iso', 'wrist-rom', 'forearm-turn'] },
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
  'patellar-tendon-rupture': 'tendonRupture', 'achilles-rupture': 'tendonRupture', 'distal-biceps-rupture': 'tendonRupture',
  'ankle-sprain': 'ankleSprain', 'high-ankle-sprain': 'ankleSprain', 'achilles-tendinopathy': 'achillesTendinopathy',
  'jumpers-knee': 'patellarTendinopathy', 'plantar-fasciitis': 'plantarFasciitis',
  'knee-arthritis': 'kneeOA', 'knee-arthritis-early': 'kneeOA', 'knee-arthritis-severe': 'kneeOA', 'knee-replacement': 'kneeOA', 'knee-cartilage-damage': 'kneeOA', 'chondromalacia-patella': 'kneeOA', 'knee-ocd': 'kneeOA',
  'hip-arthritis': 'hipOA', 'hip-replacement': 'hipOA', 'hip-labral-tear': 'hipOA', 'hip-fracture': 'hipFracture', 'hip-screws': 'hipFracture',
  'hamstring-strain': 'muscleStrain', 'calf-strain': 'muscleStrain', 'thigh-bruise': 'muscleStrain',
  'hip-dislocation': 'dislocation', 'knee-dislocation': 'dislocation', 'kneecap-dislocation': 'dislocation', 'elbow-dislocation': 'dislocation',
  'rotator-cuff-tear': 'rotatorCuff', 'rotator-cuff-partial': 'rotatorCuff', 'cuff-tendinopathy': 'cuffTendinopathy', 'biceps-long-head-rupture': 'cuffTendinopathy',
  'labral-tear': 'shoulderInstability', 'shoulder-dislocation': 'shoulderInstability', 'ac-separation': 'shoulderInstability',
  'tennis-elbow': 'elbowTendinopathy', 'golfers-elbow': 'elbowTendinopathy', 'carpal-tunnel': 'carpalTunnel', 'cubital-tunnel': 'carpalTunnel',
  'shoulder-arthritis': 'handOA', 'ac-joint-arthritis': 'handOA', 'elbow-arthritis': 'handOA', 'thumb-base-arthritis': 'handOA', 'heberden-nodes': 'handOA', 'bouchard-nodes': 'handOA', 'rheumatoid-hand': 'handOA', 'wrist-arthritis': 'handOA', 'shoulder-replacement': 'handOA',
  'skiers-thumb': 'sprainArm', 'tfcc-tear': 'sprainArm', 'scapholunate-tear': 'sprainArm', 'elbow-ucl-tear': 'sprainArm', 'mallet-finger': 'sprainArm',
  'frozen-shoulder': 'frozenShoulder', 'trigger-finger': 'triggerFinger', 'de-quervain': 'deQuervain',
  'herniated-disc-l4-l5': 'sciatica', 'herniated-disc-l5-s1': 'sciatica', 'annular-tear': 'backPain', 'worn-disc': 'backPain', 'facet-arthritis': 'backPain', 'low-back-strain': 'backPain', 'si-joint-sprain': 'backPain', 'sacroiliitis': 'backPain', 'spondylolysis': 'backPain',
  'spinal-stenosis': 'stenosis', 'spondylolisthesis': 'stenosis', 'neck-disc-herniation': 'neck', 'whiplash': 'neck', 'neck-arthritis': 'neck',
  'compression-fracture': 'spineFracture', 'rib-fracture': 'spineFracture', 'pelvic-fracture': 'spineFracture', 'acetabulum-fracture': 'hipFracture',
};
// sports medicine (v0.60, for doctor and physiotherapist review)
Object.assign(PLANS, {
  boneStress: P({ title: 'Stress fracture or shin splints', limb: 'leg', stages: [
    { name: 'What it is', when: 'Weeks', text: 'The bone was loaded faster than it could repair itself, usually after a jump in running, jumping or marching. Shin splints are the early, milder stage; a stress fracture is a small crack.' },
    { name: 'Offload', when: 'Weeks 0 to 6 to 8', text: 'Stop running and jumping. Walk as pain allows (a boot or crutches if walking hurts). Keep fit with cycling, swimming or pool running. Check food, vitamin D and, in women, periods: low energy intake weakens bone.', ex: ['bike', 'calf-raise', 'bridge', 'balance'] },
    { name: 'Build back', when: 'Weeks 6 to 12', text: 'When pressing the bone and hopping no longer hurt, start walk-jog intervals on soft, flat ground, every other day.', ex: ['calf-raise', 'step-up', 'hop', 'walk'] },
    { name: 'Return to sport', when: 'Shin splints 2 to 6 weeks; most stress fractures 6 to 12 weeks; high-risk sites (hip, front of the shin, navicular) longer', criteria: ['No pain pressing on the bone', '10 to 20 single-leg hops without pain', 'Running built up by about 10% a week', 'Cause fixed: training load, shoes, food and bone health'] },
  ] }),
  itBand: P({ title: 'IT band syndrome', limb: 'leg', stages: [
    { name: 'What it is', when: 'Weeks', text: 'The band down the outside of the thigh is irritated where it crosses the outer knee, in runners and cyclists.' },
    { name: 'Calm it down', when: 'Weeks 0 to 2', text: 'Cut distance and downhill running; check bike saddle height. Cycling or swimming to keep fit.', ex: ['clam', 'bridge', 'walk'] },
    { name: 'Strengthen the hip', when: 'Weeks 2 to 8', text: 'Weak hip muscles let the knee drift in and the band tighten. Hip strength is the main treatment.', ex: ['clam', 'hip-abd-stand', 'side-plank', 'bridge', 'balance', 'step-up'] },
    { name: 'Return to running', when: 'Usually 3 to 8 weeks', criteria: ['Pain-free single-leg squat and hopping', 'Start with short, flat runs on alternate days', 'Add distance before speed or hills'] },
  ] }),
  apophysitis: P({ title: 'Growing-bone overuse (Osgood-Schlatter, Sever\'s, Little League)', limb: 'leg', stages: [
    { name: 'What it is', when: 'Months, in growth spurts', text: 'In a growing child the tendon pulls hard on a soft growth area of bone. It is common in active children and nearly always settles when growth finishes.' },
    { name: 'Ease the load', when: 'Weeks 0 to 6', text: 'Keep playing at a level that hurts no more than 3 out of 10 and settles by the next day. Ice after sport. Throwing injuries (Little League shoulder or elbow) need complete rest from throwing first, often 4 to 12 weeks.', ex: ['calf-stretch', 'quad-set', 'bridge'] },
    { name: 'Strength and flexibility', when: 'Weeks 2 to 12', text: 'Stretches for tight muscles and strength for the hips, thighs and calves (or shoulder and shoulder blade for throwers).', ex: ['wall-sit', 'calf-raise', 'band-er', 'band-row', 'scap-squeeze'] },
    { name: 'Back to full sport', when: 'Usually weeks to a few months', criteria: ['Pain-free running, jumping or throwing', 'For throwers: a step-by-step throwing programme, pitch counts and rest days', 'See the doctor if pain is at night, the child limps, or a joint locks'] },
  ] }),
  turfToe: P({ title: 'Turf toe', limb: 'leg', stages: [
    { name: 'Injury', when: 'Day 0', text: 'The big toe was forced up and the pad and ligaments under its joint were sprained or torn.' },
    { name: 'Protect', when: 'Weeks 0 to 2 to 6', text: 'A stiff-soled shoe, boot or taping keeps the toe from bending up. A complete tear of the pad, or a toe that is out of line, may need repair.', ex: ['ankle-alphabet', 'towel-curl', 'bike'] },
    { name: 'Movement and strength', when: 'Weeks 2 to 8', text: 'Gentle toe bending, then calf and foot strength.', ex: ['towel-curl', 'calf-raise', 'balance', 'heel-raise-slow'] },
    { name: 'Return to sport', when: 'Mild 1 to 2 weeks; moderate 2 to 6 weeks; after repair 3 to 4 months', criteria: ['Big toe bends up about 50 to 60 degrees without pain', 'Running, cutting and push-off without pain', 'A stiffer shoe or insole for sport'] },
  ] }),
  fingerTendon: P({ title: 'Jersey finger (fingertip tendon pulled off)', limb: 'arm', opDefault: true, stages: [
    { name: 'Injury', when: 'Day 0', text: 'The tendon that bends the fingertip pulled off the bone. The fingertip cannot bend on its own.' },
    { name: 'Operation: tendon reattached', op: true, when: 'Ideally within 7 to 10 days', text: 'The tendon is fixed back onto the bone, often with an anchor or a pull-out stitch. Waiting longer makes repair harder.' },
    { name: 'Splint and hand therapy', when: 'Weeks 0 to 6', text: 'A splint keeps the wrist and fingers bent a little. A hand therapist guides protected movement.', ex: ['finger-block', 'tendon-glide'] },
    { name: 'Strength', when: 'Weeks 6 to 12', text: 'Gentle gripping, then stronger.', ex: ['grip', 'tendon-glide'] },
    { name: 'Return to sport', when: 'Usually 10 to 12 weeks; contact sport with buddy taping', criteria: ['Full fist and grip close to the other hand', 'Cleared by your surgeon or hand therapist'] },
  ] }),
  stinger: P({ title: 'Stinger (burner)', limb: 'neck', stages: [
    { name: 'Injury', when: 'Minutes', text: 'A nerve in the neck or shoulder was stretched or pinched in a tackle. Burning or tingling down one arm, sometimes weakness.' },
    { name: 'Check before playing again', when: 'Same day', text: 'Leave the field. Pain in both arms, in the legs, neck pain or weakness that lasts needs urgent assessment and often a scan.' },
    { name: 'Settle and strengthen', when: 'Days to weeks', text: 'Neck and shoulder strength and tackling technique lower the chance of another stinger.', ex: ['chin-tuck', 'neck-rom', 'scap-squeeze', 'band-row'] },
    { name: 'Return to play', when: 'Same game to a few weeks', criteria: ['Full, pain-free neck movement', 'Full strength and feeling in the arm, both sides compared', 'Repeated stingers need a doctor review and scan'] },
  ] }),
});
PLANS.armMuscleStrain = { ...PLANS.muscleStrain, title: 'Muscle tear (chest, side or arm)', limb: 'arm', stages: [
  { name: 'Injury', when: 'Day 0', text: 'A pop or sudden pain while lifting, throwing or twisting, often with bruising.' },
  { name: 'Protect', when: 'Weeks 0 to 2', text: 'Rest from the movement that hurts. A complete chest muscle (pectoralis major) tear off the bone is usually repaired within a few weeks.', ex: ['pendulum', 'scap-squeeze', 'breathing'] },
  { name: 'Load', when: 'Weeks 2 to 8', text: 'Gentle stretching and strengthening, building up step by step.', ex: ['iso-shoulder', 'band-row', 'wall-pushup', 'side-plank'] },
  { name: 'Return to sport', when: 'Side strain 3 to 6 weeks; partial chest tear 6 to 8 weeks; after repair about 5 to 6 months', criteria: ['Full strength and movement without pain', 'Sport-specific throwing, bowling or lifting built up gradually'] },
] };
PLANS.jointOCD = { title: 'Loose cartilage piece (OCD) in a young athlete', limb: 'arm', both: true, opDefault: false, stages: [
  { name: 'What it is', when: 'Weeks to months', text: 'A patch of cartilage and the bone under it is softening or coming loose, from repeated load on a growing joint (elbow in gymnasts and throwers, knee or ankle in running and jumping sports).' },
  { name: 'Rest from loading', nonop: true, when: 'Weeks 0 to 12', text: 'A stable piece often heals in a growing child with rest from the sport that loads the joint, keeping fit in other ways.', ex: ['elbow-bend', 'grip', 'scap-squeeze'] },
  { name: 'Operation: keyhole surgery', op: true, when: 'If the piece is loose or does not heal', text: 'The loose piece is fixed back or removed, and the bone under it is drilled to help new tissue grow.' },
  { name: 'Return to sport', when: 'Usually 3 to 6 months', criteria: ['Healing seen on an X-ray or MRI', 'Full, pain-free movement and strength', 'Loading built up gradually under guidance'] },
] };
PLANS.acJoint = { title: 'AC joint arthritis or overload', limb: 'arm', stages: [
  { name: 'What it is', when: 'Months', text: 'The small joint on top of the shoulder, where the collarbone meets the shoulder blade, is worn with age or overloaded, in lifters often by bench pressing, dips and push-ups.' },
  { name: 'Modify training', when: 'Weeks 0 to 8', text: 'Narrower grip, no lowering the bar all the way to the chest, no dips for a while. An injection can help.', ex: ['scap-squeeze', 'band-row', 'band-er', 'cross-stretch'] },
  { name: 'Back to activities', when: 'Usually 6 to 12 weeks; surgery to trim the collarbone end if it does not settle', criteria: ['Pressing and reaching across the body without pain', 'Load added back in small steps'] },
] };
Object.assign(BY_KEY, {
  'groin-strain': 'muscleStrain', 'kickers-thigh': 'muscleStrain', 'shin-splints': 'boneStress', 'tibia-stress-fracture': 'boneStress',
  'femoral-neck-stress-fracture': 'boneStress', 'metatarsal-stress-fracture': 'boneStress', 'jones-fracture': 'boneStress',
  'it-band-syndrome': 'itBand', 'turf-toe': 'turfToe', 'osgood-schlatter': 'apophysitis', 'severs-disease': 'apophysitis',
  'little-league-shoulder': 'apophysitis', 'little-league-elbow': 'apophysitis',
  'slap-tear': 'shoulderInstability', 'throwers-shoulder': 'cuffTendinopathy', 'pec-major-rupture': 'armMuscleStrain', 'side-strain': 'armMuscleStrain',
  'rib-stress-fracture': 'spineFracture', 'collarbone-fracture': 'armFracture', 'distal-radius-fracture': 'armFracture', 'scaphoid-fracture': 'armFracture',
  'boxers-fracture': 'armFracture', 'thumb-base-fracture': 'armFracture', 'tibial-plateau-fracture': 'legFracture', 'talus-fracture': 'legFracture', 'elbow-ocd': 'jointOCD', 'ac-joint-arthritis': 'acJoint', 'hamate-hook-fracture': 'armFracture', 'jersey-finger': 'fingerTendon', 'stinger': 'stinger', 'orbital-blowout': 'facial',
});
const ARM_LIMBS = new Set(['shoulder', 'hand']);
// the plan for one injury: a quick pick's own, else by kind of tissue and page; null when none fits (nerves, vessels, skin, ...)
export function planFor({ key, kind, type, limb, kids }) {
  if (key && BY_KEY[key]) return withRoute(PLANS[BY_KEY[key]], limb); // first: some children's overuse picks have their own plan
  if (kids || type === 85 || type === 86 || (type >= 91 && type <= 95)) return withRoute(PLANS.child, limb);
  if (key === 'toddlers-fracture' || key === 'scfe') return withRoute(PLANS.child, limb);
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
export function exerciseHTML(id, n) {
  const e = EXERCISES[id]; if (!e) return '';
  return `<li class="rx-ex"><b>${n ? `${n}. ` : ''}${esc(e.name)}</b><ol>${e.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><span class="rx-dose">${esc(e.dose)}</span></li>`;
}
// the journey: one row per stage (time, what happens, the exercises for that stage)
export function journeyHTML(plan, op, { exercises = true } = {}) {
  const st = stagesFor(plan, op);
  return `<ol class="rx-journey">${st.map((s, i) => `<li class="rx-stage${s.op ? ' is-op' : ''}"><span class="rx-dot">${i + 1}</span><div><div class="rx-when">${esc(s.when)}</div><b>${esc(s.name)}</b><p>${esc(s.text || '')}</p>`
    + (s.criteria ? `<ul class="rx-crit">${s.criteria.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : '')
    + (exercises && s.ex?.length ? `<details class="rx-exs"><summary>Exercises for this stage (${s.ex.length})</summary><ul>${s.ex.map((x) => exerciseHTML(x)).join('')}</ul></details>` : '')
    + '</div></li>').join('')}</ol>`;
}
// all exercises of a route, each once, in stage order
export const exercisesOf = (plan, op) => [...new Set(stagesFor(plan, op).flatMap((s) => s.ex || []))];
export const RX_NOTE = 'Typical times for many people, not a promise. Your own clinician and physiotherapist will adjust this plan for you. Stop an exercise that causes sharp pain and ask before you go on.';
