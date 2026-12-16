// Animated home exercises (v0.62.0-preview): the positions of each exercise as poses of the 3D hand (pose-rigs.js), played
// by exercise-player.js. FOR PHYSIOTHERAPIST AND HAND-THERAPIST REVIEW: positions, hold times and repetitions are typical
// values from common programmes, not a prescription.
// A pose lists only what differs from the hand at rest; `say` is the cue shown (and read out) at that position; `hold` in
// seconds (the real hold; "Quick look" shortens it); `ms` how long the move into it takes.
//
// fr turns the forearm palm down (pronation): 0 palm forward as in the anatomy model, 90 thumb up, 170 palm down.
export const REST = { wf: 0, wd: 0, c: [0, 0, 0, 0], sp: 0, to: 0, tb: 0, xm: 0, xp: 0, xd: 0, te: 0, fr: 0 };
export const LEG_REST = { hf: 0, ha: 0, hr: 0, kf: 0, af: 0, qs: 0, ox: 0, ly: 0 };
const C = (x) => [x, x, x, x];
// what each exercise works on, coloured on the model while it plays (Suri, Dec 7): yellow = the nerve or tendons that glide,
// red = the muscle that is stretched or working, or the tight spot (the roof of the carpal tunnel). A pose's `g` (0 to 1)
// sets how strongly they glow there: more stretch, more glow.
// v0.63 (physio review): red was doing three jobs. Now orange = a muscle working, teal = a muscle stretching,
// yellow = a nerve or tendons gliding, red = only the problem area (the roof of the carpal tunnel, the pressure behind the kneecap).
// v0.65 (Suri, Dec 13: fitness-app look): red = working (as in fitness apps), blue = stretching, yellow = gliding,
// pink = only the problem area.
export const GLOW = { w: 0xe8473b, s: 0x3a8dff, y: 0xffc531, r: 0xff3fa4 };
const FLEXORS = ['flexor_carpi_radialis', 'flexor_carpi_ulnaris', 'palmaris_longus', 'flexor_digitorum_superficialis', 'flexor_digitorum_profundus'];
const EXTENSORS = ['extensor_carpi_radialis', 'extensor_carpi_ulnaris', 'extensor_digitorum', 'extensor_digiti_minimi'];
const W = (col, ids, label, by) => ({ col, ids, label, by });
const QUADS = W('w', ['vastus_medialis', 'vastus_lateralis', 'vastus_intermedius', 'rectus_femoris'], 'the front thigh muscles (quadriceps) work');
const KNEECAP = W('r', ['patella', 'patellar_cartilage'], 'the kneecap: its glow shows the pressure behind it, which rises as the knee bends', 'kf');
const GLUTE_MED = W('w', ['gluteus_medius', 'gluteus_minimus'], 'the side hip muscles work (they keep the knee in line)');
const HAMS = ['biceps_femoris', 'semitendinosus', 'semimembranosus'];
// camera: direction from the hand to the camera in the forearm's own frame (x thumb side, y fingers, z palm), distance (cm)
export const CAMS = {
  palm: { dir: [0.12, 0.08, 1], dist: 54, target: [0.5, 5, 1] },
  side: { dir: [1, 0.12, 0.2], dist: 54, target: [0, 5, 0] },
  // leg page: directions in the room (the body may lie down), from the outside of the right leg, the front, or above
  legSide: { world: true, dir: [-1, 0.12, 0.18], dist: 255 },
  legFront: { world: true, dir: [-0.25, 0.1, 1], dist: 255 },
  legFeet: { world: true, dir: [0.55, 0.35, 1], dist: 230 },
  legAbove: { world: true, dir: [1, 0.3, 0.08], dist: 250 },
};

export const ANIMS = {
  'median-glide': {
    work: [W('y', ['median_nerve'], 'the median nerve glides'), W('r', ['flexor_retinaculum'], 'the roof of the carpal tunnel, where it is squeezed')],
    page: 'hand', cam: 'side', reps: 5,
    tip: 'Move slowly. A mild stretch or brief tingling is fine; tingling that lasts after you stop means you went too far: stay at the last comfortable position.',
    poses: [
      { say: 'Make a fist with the thumb outside the fingers, wrist straight.', p: { c: C(1), to: 0.3, tb: 0.5, fr: 90 }, hold: 5, g: 0.25 },
      { say: 'Straighten the fingers and thumb, wrist still straight.', p: { fr: 90 }, hold: 5, g: 0.4 },
      { say: 'Bend the wrist back, fingers straight, thumb beside the hand.', p: { wf: -60, fr: 90 }, hold: 5, g: 0.6 },
      { say: 'Keep the wrist back and stretch the thumb out to the side.', p: { wf: -60, te: 1, fr: 90 }, hold: 5, g: 0.75 },
      { say: 'Turn the forearm so the palm faces up.', p: { wf: -60, te: 1, fr: 0 }, hold: 5, ms: 1300, g: 0.9 },
      { say: 'With the other hand, gently pull the thumb a little further back.', p: { wf: -66, te: 1, xm: -0.15, fr: 0 }, hold: 5 },
    ],
  },
  'tendon-glide': {
    work: [W('y', ['flexor_digitorum_superficialis', 'flexor_digitorum_profundus', 'flexor_pollicis_longus'], 'the finger tendons glide'), W('r', ['flexor_retinaculum'], 'the roof of the carpal tunnel')],
    page: 'hand', cam: 'side', reps: 10,
    tip: 'Each position slides the finger tendons a different way through the carpal tunnel. Keep the wrist straight.',
    poses: [
      { say: 'Fingers straight.', p: { fr: 90 }, hold: 3, g: 0.35 },
      { say: 'Hook fist: bend the two finger joints, keep the knuckles straight.', p: { xp: 1, xd: 1, fr: 90 }, hold: 3 },
      { say: 'Full fist.', p: { c: C(1), to: 0.35, tb: 0.6, fr: 90 }, hold: 3 },
      { say: 'Tabletop: fingers straight, bent only at the knuckles.', p: { xm: 1, fr: 90 }, hold: 3 },
      { say: 'Straight fist: fingertips to the base of the palm, end joints straight.', p: { xm: 1, xp: 1, fr: 90 }, hold: 3 },
    ],
  },
  'wrist-flex-stretch': {
    work: [W('s', FLEXORS, 'the muscles on the front of the forearm stretch')],
    page: 'hand', cam: 'side', reps: 3,
    tip: 'Shown with the elbow straight (the stronger stretch). For carpal tunnel start with the elbow bent. Gentle: stop if the fingers tingle.',
    poses: [
      { say: 'Arm straight in front, palm up.', p: { fr: 0 }, hold: 1, g: 0.15 },
      { say: 'With the other hand, gently bend the wrist and fingers back until you feel a stretch in the front of the forearm.', p: { wf: -62, xm: -0.25, fr: 0 }, hold: 20 },
    ],
    end: { fr: 0 },
  },
  'wrist-ext-stretch': {
    work: [W('s', EXTENSORS, 'the muscles on the back of the forearm stretch')],
    page: 'hand', cam: 'side', reps: 3,
    tip: 'Elbow straight, arm in front of you. A pull on the back of the forearm, not pain.',
    poses: [
      { say: 'Arm straight in front, palm down.', p: { fr: 170 }, hold: 1, ms: 1200, g: 0.15 },
      { say: 'With the other hand, gently bend the wrist down until you feel a stretch on the back of the forearm.', p: { wf: 72, c: C(0.25), fr: 170 }, hold: 20 },
    ],
  },
  'fist-spread': {
    work: [W('w', ['interossei', 'lumbricals', 'thenar_muscles'], 'the small muscles of the hand work')],
    page: 'hand', cam: 'palm', reps: 10,
    poses: [
      { say: 'Make a gentle fist.', p: { c: C(1), to: 0.45, tb: 0.65 }, hold: 2 },
      { say: 'Open the hand and spread the fingers and thumb wide.', p: { sp: 20, te: 0.8 }, hold: 2 },
    ],
  },
  'hand-shake': {
    work: [W('y', ['median_nerve'], 'the median nerve')],
    page: 'hand', cam: 'side', reps: 8,
    tip: 'For tingling at night or after gripping: a loose shake often eases it within a minute.',
    poses: [
      { say: 'Let the hand hang loose and shake it gently, as if shaking off water.', p: { wf: 28, c: C(0.2), fr: 90 }, hold: 0, ms: 170 },
      { say: 'Let the hand hang loose and shake it gently, as if shaking off water.', p: { wf: -18, c: C(0.05), fr: 90 }, hold: 0, ms: 170 },
    ],
  },
  'thumb-opp': {
    work: [W('w', ['thenar_muscles'], 'the thumb muscles work (often weak in carpal tunnel)')],
    page: 'hand', cam: 'palm', reps: 10,
    poses: [
      { say: 'Thumb tip to the index fingertip, making an O.', p: { c: [0.45, 0.12, 0.1, 0.08], to: 0.85, tb: 0.4 }, hold: 1 },
      { say: 'Thumb tip to the middle fingertip.', p: { c: [0.15, 0.52, 0.15, 0.1], to: 0.95, tb: 0.45 }, hold: 1 },
      { say: 'Thumb tip to the ring fingertip.', p: { c: [0.1, 0.2, 0.6, 0.25], to: 1, tb: 0.5 }, hold: 1 },
      { say: 'Thumb tip to the little fingertip.', p: { c: [0.08, 0.15, 0.35, 0.72], to: 1, tb: 0.55 }, hold: 1 },
      { say: 'Open the hand.', p: {}, hold: 1, g: 0.2 },
    ],
  },
  'grip': {
    work: [W('w', ['flexor_digitorum_superficialis', 'flexor_digitorum_profundus', 'thenar_muscles'], 'the grip muscles work')],
    page: 'hand', cam: 'palm', reps: 10,
    tip: 'Use a soft ball or putty. After a release operation, start only when your surgeon or therapist says so (often at 2 to 4 weeks).',
    poses: [
      { say: 'Squeeze the ball firmly.', p: { c: C(0.82), to: 0.4, tb: 0.55 }, hold: 3 },
      { say: 'Relax the hand.', p: { c: C(0.15) }, hold: 1, g: 0.15 },
    ],
  },
  'wrist-rom': {
    work: [W('w', ['flexor_carpi_radialis', 'extensor_carpi_radialis'], 'the wrist muscles move the wrist')],
    page: 'hand', cam: 'side', reps: 10,
    poses: [
      { say: 'Forearm on a table, hand over the edge, palm down. Lift the hand up.', p: { wf: -55, fr: 170 }, hold: 1, ms: 900 },
      { say: 'Let it bend down.', p: { wf: 65, c: C(0.2), fr: 170 }, hold: 1, ms: 900 },
    ],
  },
  'forearm-turn': {
    work: [W('w', ['pronator_teres', 'pronator_quadratus', 'supinator'], 'the muscles that turn the forearm work')],
    page: 'hand', cam: 'palm', reps: 10,
    tip: 'Elbow bent at your side. In this model the whole forearm turns; in real life the radius rolls over the ulna.',
    poses: [
      { say: 'Turn the palm up.', p: { c: C(0.15), fr: 0 }, hold: 1, ms: 1100 },
      { say: 'Turn the palm down.', p: { c: C(0.15), fr: 170 }, hold: 1, ms: 1100 },
    ],
  },
  // ---------- leg: kneecap pain (chondromalacia patella / patellofemoral pain) and other knee and hip plans ----------
  // Standing exercises keep the foot flat: knee bend = hip bend + ankle bend (the pelvis stays still, so the foot moves).
  'quad-set': {
    page: 'leg', cam: 'legSide', reps: 10, work: [QUADS, KNEECAP],
    tip: 'Lying on your back. Watch the kneecap slide up as the thigh tightens.',
    poses: [
      { say: 'Lie on your back with the leg straight and relaxed.', p: { ox: -90 }, hold: 1, ms: 1200, g: 0.15 },
      { say: 'Tighten the front thigh muscle and press the back of the knee down.', p: { ox: -90, qs: 1, af: 10 }, hold: 5, g: 1 },
    ],
  },
  'slr': {
    page: 'leg', cam: 'legSide', reps: 10, work: [W('w', QUADS.ids.concat(['iliopsoas']), 'the thigh and hip muscles lift the leg')],
    poses: [
      { say: 'Lie on your back, other knee bent. Tighten the thigh first.', p: { ox: -90, qs: 1 }, hold: 1, ms: 1200, g: 0.4 },
      { say: 'Keeping the knee straight, lift the leg to the height of the other knee.', p: { ox: -90, qs: 1, hf: 40, af: 5 }, hold: 2, ms: 1300, g: 1 },
      { say: 'Lower it slowly.', p: { ox: -90, qs: 1 }, hold: 1, ms: 1600, g: 0.5 },
    ],
  },
  'heel-slide': {
    page: 'leg', cam: 'legSide', reps: 10, work: [W('s', QUADS.ids, 'the front thigh stretches as the knee bends further')],
    poses: [
      { say: 'Lie on your back, leg straight.', p: { ox: -90 }, hold: 1, ms: 1200, g: 0.2 },
      { say: 'Slide the heel toward your bottom as far as is comfortable.', p: { ox: -90, hf: 50, kf: 95, af: -10 }, hold: 2, ms: 1600, g: 1 },
    ],
  },
  'side-leg-raise': {
    page: 'leg', cam: 'legAbove', reps: 12, work: [GLUTE_MED],
    tip: 'Keep the hips stacked and the toes pointing forward, not up.',
    poses: [
      { say: 'Lie on your side, the sore leg on top, both legs straight.', p: { ox: -90, ly: -90 }, hold: 1, ms: 1400, g: 0.2 },
      { say: 'Lift the top leg up and slightly back, toes forward.', p: { ox: -90, ly: -90, ha: 30, hf: -5 }, hold: 2, ms: 1300, g: 1 },
      { say: 'Lower slowly.', p: { ox: -90, ly: -90 }, hold: 1, ms: 1500, g: 0.4 },
    ],
  },
  'clam': {
    page: 'leg', cam: 'legFeet', reps: 15, work: [W('w', ['gluteus_medius', 'gluteus_minimus', 'piriformis', 'gluteus_maximus'], 'the buttock muscles that hold the knee in line work')],
    tip: 'Strong hip muscles stop the knee falling inward, which pulls the kneecap off its track.',
    poses: [
      { say: 'Lie on your side, hips and knees bent, heels together.', p: { ox: -90, ly: -90, hf: 45, kf: 90 }, hold: 1, ms: 1500, g: 0.2 },
      { say: 'Lift the top knee, keeping the heels together and the hips still.', p: { ox: -90, ly: -90, hf: 45, kf: 90, ha: 28, hr: 22 }, hold: 2, ms: 1100, g: 1 },
      { say: 'Lower slowly.', p: { ox: -90, ly: -90, hf: 45, kf: 90 }, hold: 1, ms: 1300, g: 0.4 },
    ],
  },
  'bridge': {
    page: 'leg', cam: 'legSide', reps: 10, work: [W('w', ['gluteus_maximus', 'biceps_femoris', 'semitendinosus', 'semimembranosus'], 'the buttock and hamstrings lift the hips')],
    tip: 'In this model the pelvis stays still, so the thigh and foot move instead of the hips lifting.',
    poses: [
      { say: 'Lie on your back, knees bent, feet flat.', p: { ox: -90, hf: 60, kf: 95, af: -5 }, hold: 1, ms: 1500, g: 0.2 },
      { say: 'Squeeze the buttocks and lift the hips until the body is in a straight line.', p: { ox: -90, hf: 10, kf: 90, af: -5 }, hold: 3, ms: 1300, g: 1 },
      { say: 'Lower slowly.', p: { ox: -90, hf: 60, kf: 95, af: -5 }, hold: 1, ms: 1500, g: 0.4 },
    ],
  },
  'mini-squat': {
    page: 'leg', cam: 'legSide', reps: 12, work: [QUADS, KNEECAP],
    tip: 'Kneecap pain: stay in the shallow, pain-free range. The pink kneecap glows more as the knee bends, because the pressure behind it rises.',
    poses: [
      { say: 'Stand holding a counter, feet hip-width apart.', p: {}, hold: 1, g: 0.2 },
      { say: 'Bend the knees a little, as if to sit, knees in line with the second toe, not falling inward.', p: { hf: 25, kf: 45, af: 20 }, hold: 2, ms: 1300, g: 1 },
      { say: 'Stand back up.', p: {}, hold: 1, ms: 1200, g: 0.3 },
    ],
  },
  'wall-sit': {
    page: 'leg', cam: 'legSide', reps: 5, work: [QUADS, KNEECAP],
    tip: 'Kneecap pain: start high (knees bent about 30 to 45 degrees) and go lower only if it stays pain-free.',
    poses: [
      { say: 'Back against a wall, feet a step forward.', p: { af: 5, hf: 5, kf: 10 }, hold: 1, g: 0.2 },
      { say: 'Slide down until the knees are bent about 45 degrees, back flat on the wall, shins upright. Hold, breathing normally.', p: { hf: 45, kf: 45, af: 2 }, hold: 30, ms: 1500, g: 1 },
    ],
  },
  'step-down': {
    page: 'leg', cam: 'legFront', reps: 10, work: [W('w', QUADS.ids.concat(['gluteus_medius']), 'the thigh and side hip muscles control the knee'), KNEECAP],
    tip: 'Use a mirror: the kneecap should stay over the second toe and not drop inward.',
    poses: [
      { say: 'Stand on a low step on the sore leg.', p: {}, hold: 1, g: 0.2 },
      { say: 'Slowly bend the knee to lower the other heel to the floor, knee over the second toe.', p: { hf: 25, kf: 40, af: 15 }, hold: 1, ms: 2000, g: 1 },
      { say: 'Straighten back up.', p: {}, hold: 1, ms: 1300, g: 0.3 },
    ],
  },
  'step-up': {
    page: 'leg', cam: 'legSide', reps: 12, work: [W('w', QUADS.ids.concat(['gluteus_maximus']), 'the thigh and buttock muscles lift you'), KNEECAP],
    poses: [
      { say: 'Face a low step, foot of the sore leg on the step.', p: { hf: 35, kf: 45, af: 10 }, hold: 1, ms: 1300, g: 0.8 },
      { say: 'Step up and straighten the knee.', p: {}, hold: 1, ms: 1400, g: 0.5 },
    ],
  },
  'quad-stretch': {
    page: 'leg', cam: 'legSide', reps: 3, work: [W('s', ['rectus_femoris', 'vastus_intermedius', 'vastus_lateralis', 'vastus_medialis'], 'the front thigh muscles stretch')],
    tip: 'A tight front thigh presses the kneecap into its groove. Keep the knees together and do not arch the back.',
    poses: [
      { say: 'Stand holding a counter.', p: {}, hold: 1, g: 0.15 },
      { say: 'Bend the knee and hold the ankle, bringing the heel toward the buttock.', p: { hf: -8, kf: 125, af: -30 }, hold: 30, ms: 1600, g: 1 },
    ],
  },
  'ham-stretch': {
    page: 'leg', cam: 'legSide', reps: 3, work: [W('s', HAMS, 'the hamstrings stretch')],
    poses: [
      { say: 'Lie on your back.', p: { ox: -90 }, hold: 1, ms: 1200, g: 0.15 },
      { say: 'Lift the straight leg, holding behind the thigh (or with a towel round the foot), until you feel a stretch at the back of the thigh.', p: { ox: -90, hf: 70, af: 10 }, hold: 30, ms: 1800, g: 1 },
    ],
  },
  'calf-stretch': {
    page: 'leg', cam: 'legSide', reps: 3, work: [W('s', ['gastrocnemius_medial', 'gastrocnemius_lateral', 'soleus'], 'the calf stretches')],
    poses: [
      { say: 'Face a wall, the sore leg behind.', p: {}, hold: 1, g: 0.15 },
      { say: 'Heel down and knee straight, lean forward until you feel a stretch in the calf.', p: { hf: -18, af: 18 }, hold: 30, ms: 1500, g: 1 },
    ],
  },
  'hip-abd-stand': {
    page: 'leg', cam: 'legFront', reps: 12, work: [GLUTE_MED],
    poses: [
      { say: 'Stand holding a counter.', p: {}, hold: 1, g: 0.2 },
      { say: 'Lift the leg out to the side, toes forward.', p: { ha: 25 }, hold: 1, ms: 1200, g: 1 },
      { say: 'Lower slowly.', p: {}, hold: 1, ms: 1300, g: 0.3 },
    ],
  },
  'ham-curl': {
    page: 'leg', cam: 'legSide', reps: 12, work: [W('w', HAMS, 'the hamstrings work')],
    poses: [
      { say: 'Stand holding a counter.', p: {}, hold: 1, g: 0.2 },
      { say: 'Bend the knee to bring the heel toward the buttock.', p: { kf: 90, af: -10 }, hold: 1, ms: 1300, g: 1 },
      { say: 'Lower slowly.', p: {}, hold: 1, ms: 1500, g: 0.3 },
    ],
  },
};
// one full pose for a step (everything not named is at rest)
export const restOf = (page) => (page === 'leg' ? LEG_REST : REST);
export const fullPose = (p, page = 'hand') => (page === 'leg' ? { ...LEG_REST, ...p } : { ...REST, ...p, c: p.c ? p.c.slice() : REST.c.slice() });
export const hasAnim = (id) => !!ANIMS[id];
