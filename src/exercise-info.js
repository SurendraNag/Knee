// Extra facts for each home exercise (v0.63.0-preview, Suri Dec 10): what the Exercises page filters on, and the
// easier / harder versions and "stop if" line shown in the player. Our own wording, from common physiotherapy practice.
// FOR PHYSIOTHERAPIST REVIEW: levels and progressions are typical, not a prescription.
//
// part: body parts it is for; pos: sitting | standing | lying; kit: what you need ('none' when nothing);
// level: 1 gentle, 2 moderate, 3 harder.

export const PARTS = { hand: 'Hand and wrist', knee: 'Knee', hip: 'Hip', ankle: 'Ankle and calf' };
export const POSITIONS = { sitting: 'Sitting', standing: 'Standing', lying: 'Lying down' };
export const KIT = { none: 'Nothing', chair: 'Chair', table: 'Table', ball: 'Soft ball', counter: 'Counter or rail', wall: 'Wall', step: 'Step', mat: 'Mat', towel: 'Towel or strap' };
export const LEVELS = { 1: 'Gentle', 2: 'Moderate', 3: 'Harder' };

// the same "stop if" for all the nerve and tendon gliding of the hand
const HAND_STOP = 'Stop if numbness or tingling gets worse or lasts after you stop, or if the hand turns pale, cold or very swollen.';
const KNEE_STOP = 'Stop if pain goes above 3 out of 10 during the exercise or is worse the next morning, or if the knee gives way, locks or swells.';

// "Stop if" by condition (physio review, Dec 10): the line depends on what is being treated, not on the exercise.
// An exercise's own `stop` is used when no condition is chosen or the condition has none here.
const STOP = {
  nerve: HAND_STOP,
  back: 'Stop if pain spreads further down the leg (or arm), or new numbness or weakness appears.',
  tendon: 'Pain up to 3 to 4 out of 10 is fine if it settles by the next morning; stop and do less if it is worse the next day.',
  bone: 'Stop if pain is sharp, or the area swells, goes numb or changes colour.',
  joint: 'Some ache (up to 3 to 4 out of 10) is fine if it settles within a day; stop if the joint swells, gets hot, or is worse the next day.',
  knee: KNEE_STOP,
  ankle: 'Stop if the ankle swells more, gives way, or pain is worse the next morning.',
  arm: 'Stop if pain is sharp or keeps rising, or the joint swells or feels loose.',
  muscle: 'Stop if you feel a sharp pull or the pain is worse the next day; a gentle stretch feeling is fine.',
};
export const COND_STOP = {
  carpalTunnel: 'nerve', cubitalTunnel: 'nerve',
  backPain: 'back', sciatica: 'back', stenosis: 'back', neck: 'back',
  achillesTendinopathy: 'tendon', patellarTendinopathy: 'tendon', elbowTendinopathy: 'tendon', cuffTendinopathy: 'tendon', triggerFinger: 'tendon', deQuervain: 'tendon', plantarFasciitis: 'tendon',
  armFracture: 'bone', legFracture: 'bone', hipFracture: 'bone', spineFracture: 'bone', tendonRupture: 'bone', distalBiceps: 'bone', malletFinger: 'bone', child: 'bone', dislocation: 'bone',
  kneeOA: 'joint', hipOA: 'joint', handOA: 'joint', shoulderOA: 'joint', elbowOA: 'joint',
  acl: 'knee', meniscus: 'knee', kneeSprain: 'knee', kneecapPain: 'knee',
  ankleSprain: 'ankle', sprainArm: 'arm', rotatorCuff: 'arm', shoulderInstability: 'arm', frozenShoulder: 'arm',
  muscleStrain: 'muscle',
};
// conditions treated with a break, an operation or a repair: the surgeon's limits come first
const SURGICAL = new Set(['armFracture', 'legFracture', 'hipFracture', 'spineFracture', 'tendonRupture', 'distalBiceps', 'malletFinger', 'child', 'dislocation', 'acl', 'meniscus', 'rotatorCuff', 'shoulderOA', 'hipOA', 'kneeOA']);
export const GENERAL_STOP = 'Stop and get help for chest pain, breathlessness or dizziness.';
// the safety lines for one exercise, shown in the player: stop line, then any reminders for the condition
export function safety(id, cond) {
  const i = INFO[id]; if (!i) return null;
  const stop = (cond && STOP[COND_STOP[cond]]) || i.stop;
  const notes = [];
  if (cond && SURGICAL.has(cond)) notes.push('After a break or an operation: only with the weight and movement your surgeon or physio has allowed.');
  if (cond === 'hipOA' || cond === 'hipFracture') notes.push('After a hip operation, follow your hip precautions.');
  if (cond === 'tendonRupture' && (id === 'slr' || id === 'quad-set')) notes.push('After a kneecap tendon repair: only in the brace, as told.');
  if (cond === 'acl' && id === 'ham-curl') notes.push('After an ACL reconstruction with a hamstring graft: no ankle weight until your surgeon allows (often 8 to 12 weeks).');
  if (cond === 'meniscus' && (id === 'wall-sit' || id === 'ham-curl')) notes.push('After a meniscus repair: start this only when your surgeon allows (often after 6 to 8 weeks).');
  if (cond === 'deQuervain' && id === 'thumb-opp') notes.push("Stop at the finger where the wrist starts to hurt.");
  if (cond === 'elbowTendinopathy' && id === 'grip') notes.push('Grip with the elbow bent and pain-free.');
  if (cond === 'achillesTendinopathy' && id === 'calf-stretch') notes.push('If the pain is where the tendon meets the heel bone, do not stretch past flat.');
  return { stop, notes, general: GENERAL_STOP };
}

export const INFO = {
  // ---------- hand and wrist (carpal tunnel) ----------
  'median-glide': { part: ['hand'], pos: 'sitting', kit: ['none'], level: 1,
    easier: 'Stop at the open hand with the wrist straight, or do it with the elbow bent.',
    harder: 'Add the last step with the elbow straight and the arm out to the side (only if a therapist has shown you).', stop: HAND_STOP },
  'tendon-glide': { part: ['hand'], pos: 'sitting', kit: ['table'], level: 1,
    easier: 'Do only straight hand, hook fist and full fist.',
    harder: 'Hold each position 5 seconds and do the round 15 times.', stop: HAND_STOP },
  'wrist-flex-stretch': { part: ['hand'], pos: 'standing', kit: ['none'], level: 1,
    easier: 'Start here for carpal tunnel: keep the elbow bent while you bend the wrist back.',
    harder: 'Elbow fully straight, as shown, and hold 30 seconds (this also pulls on the median nerve).', stop: HAND_STOP },
  'wrist-ext-stretch': { part: ['hand'], pos: 'standing', kit: ['none'], level: 1,
    easier: 'Keep the elbow bent and press gently.',
    harder: 'Straighten the elbow fully and make a loose fist.', stop: HAND_STOP },
  'fist-spread': { part: ['hand'], pos: 'sitting', kit: ['none'], level: 1,
    easier: 'Make a loose fist and open halfway.',
    harder: 'Spread the fingers against a rubber band around them.', stop: HAND_STOP },
  'hand-shake': { part: ['hand'], pos: 'standing', kit: ['none'], level: 1,
    easier: 'Let the hands hang and wiggle the fingers.',
    harder: 'Not needed: this is a reset between other exercises.', stop: HAND_STOP },
  'thumb-opp': { part: ['hand'], pos: 'sitting', kit: ['none'], level: 1,
    easier: 'Touch only the first two fingers.',
    harder: 'Press each fingertip firmly for 3 seconds, or pick up small coins.', stop: HAND_STOP },
  'grip': { part: ['hand'], pos: 'sitting', kit: ['ball'], level: 2,
    easier: 'Squeeze a rolled-up sock or very soft sponge.',
    harder: 'Use firmer putty or a stiffer ball, hold 5 seconds.', stop: HAND_STOP },
  'wrist-rom': { part: ['hand'], pos: 'sitting', kit: ['table'], level: 1,
    easier: 'Move only as far as is easy, with the forearm resting.',
    harder: 'Once any break has healed: hold a light can (about 0.5 kg) while you move the wrist.', stop: HAND_STOP },
  'forearm-turn': { part: ['hand'], pos: 'sitting', kit: ['table'], level: 1,
    easier: 'Turn halfway each way.',
    harder: 'Once any break has healed: hold a hammer near its head, then slide the hand down the handle to make it harder.', stop: HAND_STOP },

  // ---------- knee and hip (kneecap pain) ----------
  'quad-set': { part: ['knee'], pos: 'lying', kit: ['mat', 'towel'], level: 1,
    easier: 'Sit with the leg straight out and tighten gently.',
    harder: 'Hold 10 seconds, or with a rolled towel under the knee, lift the heel until the knee is straight (short-arc lift).', stop: KNEE_STOP },
  'slr': { part: ['knee', 'hip'], pos: 'lying', kit: ['mat'], level: 2,
    easier: 'Lift only a hand-width off the mat.',
    harder: 'Hold the top for 5 seconds, or (once any break has healed) add a light ankle weight of 0.5 to 1 kg.', stop: KNEE_STOP },
  'heel-slide': { part: ['knee'], pos: 'lying', kit: ['mat', 'towel'], level: 1,
    easier: 'Put a towel under the heel to slide more easily, or pull with a strap.',
    harder: 'Hold the bent position 5 seconds and slide further each week.', stop: KNEE_STOP },
  'side-leg-raise': { part: ['hip', 'knee'], pos: 'lying', kit: ['mat'], level: 2,
    easier: 'Bend the bottom knee for balance and lift only a little.',
    harder: 'Hold at the top 5 seconds, or (once any break has healed) add an ankle weight.', stop: KNEE_STOP },
  'clam': { part: ['hip', 'knee'], pos: 'lying', kit: ['mat'], level: 1,
    easier: 'Open the knee only halfway.',
    harder: 'Put a resistance band around both thighs, just above the knees.', stop: KNEE_STOP },
  'bridge': { part: ['hip', 'knee'], pos: 'lying', kit: ['mat'], level: 2,
    easier: 'Lift the hips only a little, feet close to the bottom.',
    harder: 'Hold 10 seconds at the top, or straighten one knee while up (single-leg bridge).', stop: KNEE_STOP },
  'mini-squat': { part: ['knee', 'hip'], pos: 'standing', kit: ['counter'], level: 2,
    easier: 'Bend only a little (a quarter squat) and hold the counter with both hands.',
    harder: 'Go a little deeper (up to 60 degrees) or hold 5 seconds at the bottom.', stop: KNEE_STOP },
  'wall-sit': { part: ['knee'], pos: 'standing', kit: ['wall'], level: 3,
    easier: 'Slide only a short way down the wall and hold 10 seconds.',
    harder: 'Hold longer (up to 45 seconds), or slide a little deeper only if it stays pain-free.', stop: KNEE_STOP },
  'step-down': { part: ['knee', 'hip'], pos: 'standing', kit: ['step', 'counter'], level: 3,
    easier: 'Use a very low step (a thick book) and hold a rail with both hands.',
    harder: 'Use a higher step and go slower (count to 4 on the way down).', stop: KNEE_STOP },
  'step-up': { part: ['knee', 'hip'], pos: 'standing', kit: ['step', 'counter'], level: 2,
    easier: 'Use a low step and hold a rail.',
    harder: 'Use a higher step, or step up without holding on.', stop: KNEE_STOP },
  'quad-stretch': { part: ['knee'], pos: 'standing', kit: ['counter', 'towel'], level: 2,
    easier: 'Lie on your side and pull the foot back, with a strap round the ankle if the knee will not bend far. Better if balance is a problem, after a break, or if bending hurts the kneecap.',
    harder: 'Tuck the bottom under to tilt the pelvis back while you hold.', stop: KNEE_STOP },
  'ham-stretch': { part: ['knee', 'hip'], pos: 'lying', kit: ['mat', 'towel'], level: 1,
    easier: 'Loop a towel round the foot to hold the leg up.',
    harder: 'Hold 45 seconds and pull the toes toward you (this also stretches the nerve: stop if it tingles).', stop: KNEE_STOP },
  'calf-stretch': { part: ['ankle', 'knee'], pos: 'standing', kit: ['wall'], level: 1,
    easier: 'Make a shorter step back.',
    harder: 'Make a longer step back. (Bending the back knee is not harder: it is a second stretch, for the lower calf.)', stop: KNEE_STOP },
  'hip-abd-stand': { part: ['hip', 'knee'], pos: 'standing', kit: ['counter'], level: 1,
    easier: 'Lift only a little, holding on with both hands.',
    harder: 'Put a resistance band around the ankles.', stop: KNEE_STOP },
  'ham-curl': { part: ['knee'], pos: 'standing', kit: ['counter'], level: 1,
    easier: 'Bend the knee only halfway.',
    harder: 'Add a light ankle weight (after an ACL reconstruction with a hamstring graft, only when your surgeon allows).', stop: KNEE_STOP },
};
