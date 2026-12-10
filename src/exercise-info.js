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

export const INFO = {
  // ---------- hand and wrist (carpal tunnel) ----------
  'median-glide': { part: ['hand'], pos: 'sitting', kit: ['none'], level: 1,
    easier: 'Stop at the open hand with the wrist straight, or do it with the elbow bent.',
    harder: 'Add the last step with the elbow straight and the arm out to the side (only if a therapist has shown you).', stop: HAND_STOP },
  'tendon-glide': { part: ['hand'], pos: 'sitting', kit: ['table'], level: 1,
    easier: 'Do only straight hand, hook fist and full fist.',
    harder: 'Hold each position 5 seconds and do the round 15 times.', stop: HAND_STOP },
  'wrist-flex-stretch': { part: ['hand'], pos: 'standing', kit: ['none'], level: 1,
    easier: 'Keep the elbow bent while you bend the wrist back.',
    harder: 'Straighten the elbow fully and hold 30 seconds.', stop: HAND_STOP },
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
    harder: 'Hold a light can (about 0.5 kg) while you move the wrist.', stop: HAND_STOP },
  'forearm-turn': { part: ['hand'], pos: 'sitting', kit: ['table'], level: 1,
    easier: 'Turn halfway each way.',
    harder: 'Hold a hammer or a can near its end to add weight.', stop: HAND_STOP },

  // ---------- knee and hip (kneecap pain) ----------
  'quad-set': { part: ['knee'], pos: 'lying', kit: ['mat', 'towel'], level: 1,
    easier: 'Sit with the leg straight out and tighten gently.',
    harder: 'Put a rolled towel under the knee and hold 10 seconds.', stop: KNEE_STOP },
  'slr': { part: ['knee', 'hip'], pos: 'lying', kit: ['mat'], level: 2,
    easier: 'Lift only a hand-width off the mat.',
    harder: 'Add a light ankle weight (0.5 to 1 kg) or hold the top for 5 seconds.', stop: KNEE_STOP },
  'heel-slide': { part: ['knee'], pos: 'lying', kit: ['mat', 'towel'], level: 1,
    easier: 'Put a towel under the heel to slide more easily, or pull with a strap.',
    harder: 'Hold the bent position 5 seconds and slide further each week.', stop: KNEE_STOP },
  'side-leg-raise': { part: ['hip', 'knee'], pos: 'lying', kit: ['mat'], level: 2,
    easier: 'Bend the bottom knee for balance and lift only a little.',
    harder: 'Add an ankle weight, or hold at the top 5 seconds.', stop: KNEE_STOP },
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
    harder: 'Hold longer (up to 45 seconds), or slide a little deeper.', stop: KNEE_STOP },
  'step-down': { part: ['knee', 'hip'], pos: 'standing', kit: ['step', 'counter'], level: 3,
    easier: 'Use a very low step (a thick book) and hold a rail with both hands.',
    harder: 'Use a higher step and go slower (count to 4 on the way down).', stop: KNEE_STOP },
  'step-up': { part: ['knee', 'hip'], pos: 'standing', kit: ['step', 'counter'], level: 2,
    easier: 'Use a low step and hold a rail.',
    harder: 'Use a higher step, or step up without holding on.', stop: KNEE_STOP },
  'quad-stretch': { part: ['knee'], pos: 'standing', kit: ['chair'], level: 1,
    easier: 'Lie on your side and pull the foot back, or use a strap around the ankle.',
    harder: 'Tuck the bottom under to tilt the pelvis back while you hold.', stop: KNEE_STOP },
  'ham-stretch': { part: ['knee', 'hip'], pos: 'lying', kit: ['mat', 'towel'], level: 1,
    easier: 'Loop a towel round the foot to hold the leg up.',
    harder: 'Hold 45 seconds and point the toes toward you.', stop: KNEE_STOP },
  'calf-stretch': { part: ['ankle', 'knee'], pos: 'standing', kit: ['wall'], level: 1,
    easier: 'Make a shorter step back.',
    harder: 'Make a longer step back, or bend the back knee a little to stretch the lower calf too.', stop: KNEE_STOP },
  'hip-abd-stand': { part: ['hip', 'knee'], pos: 'standing', kit: ['counter'], level: 1,
    easier: 'Lift only a little, holding on with both hands.',
    harder: 'Put a resistance band around the ankles.', stop: KNEE_STOP },
  'ham-curl': { part: ['knee'], pos: 'standing', kit: ['counter'], level: 1,
    easier: 'Bend the knee only halfway.',
    harder: 'Add a light ankle weight.', stop: KNEE_STOP },
};
