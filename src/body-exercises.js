// Home exercises on the whole body (v0.62.0-preview, Suri Dec 9: "more with full body sitting or standing"). Each exercise of
// exercise-anims.js is placed in a whole-body position (sitting at a table, standing, lying on a mat), and its hand or leg
// movement is carried over onto the right arm or leg. FOR PHYSIOTHERAPIST REVIEW: illustrative positions.
import { ANIMS } from './exercise-anims.js';
import { BODY_REST } from './body-rig.js';

// the model's names for what each exercise works on (right side)
const NAMES = {
  median_nerve: ['@median'], flexor_retinaculum: ['@retinaculum'],
  flexor_carpi_radialis: ['Right flexor carpi radialis'], flexor_carpi_ulnaris: ['Humeral head of right flexor carpi ulnaris', 'Ulnar head of right flexor carpi ulnaris'],
  palmaris_longus: ['Right palmaris longus'], flexor_digitorum_superficialis: ['Right flexor digitorum superficialis'], flexor_digitorum_profundus: ['Right flexor digitorum profundus'],
  flexor_pollicis_longus: ['Right flexor pollicis longus'],
  extensor_carpi_radialis: ['Right extensor carpi radialis longus', 'Right extensor carpi radialis brevis'], extensor_carpi_ulnaris: ['Right extensor carpi ulnaris'],
  extensor_digitorum: ['Right extensor digitorum'], extensor_digiti_minimi: ['Right extensor digiti minimi'],
  interossei: ['Set of dorsal interossei of right hand', 'Set of palmar interossei of right hand'], lumbricals: ['Set of lumbricals of right hand'],
  thenar_muscles: ['Right abductor pollicis brevis', 'Right opponens pollicis', 'Right flexor pollicis brevis', 'Superficial head of right flexor pollicis brevis'], // the median-nerve thumb muscles only (adductor pollicis is ulnar)
  pronator_teres: ['Humeral head of right pronator teres', 'Ulnar head of right pronator teres'], pronator_quadratus: ['Right pronator quadratus'], supinator: ['Right supinator'],
  vastus_medialis: ['Right vastus medialis'], vastus_lateralis: ['Right vastus lateralis'], vastus_intermedius: ['Right vastus intermedius'], rectus_femoris: ['Right rectus femoris'],
  iliopsoas: ['Right iliacus', 'Right psoas major'], gluteus_medius: ['Right gluteus medius'], gluteus_minimus: ['Right gluteus minimus'], gluteus_maximus: ['Right gluteus maximus'],
  tensor_fasciae_latae: ['Right tensor fasciae latae'], piriformis: ['Right piriformis'],
  biceps_femoris: ['Long head of right biceps femoris', 'Short head of right biceps femoris'], semitendinosus: ['Right semitendinosus'], semimembranosus: ['Right semimembranosus'],
  gastrocnemius_medial: ['Medial head of right gastrocnemius'], gastrocnemius_lateral: ['Lateral head of right gastrocnemius'], soleus: ['Right soleus'],
  patella: ['Right patella'], patellar_cartilage: [],
};
export const bodyNames = (ids) => [...new Set(ids.flatMap((k) => NAMES[k] || []))];

// whole-body positions
const SIT = { hfR: 88, hfL: 88, kfR: 85, kfL: 85, afR: -3, afL: -3, haR: 5, haL: 5, tf: 4 };
// lying on the back: arms down by the sides, resting on the mat
const SUPINE = { ox: -90, sfR: -11, sfL: -11, nf: -7 }; // nf -7: the back of the head rests on the mat (Dec 14)
// lying on the left side: the lower arm bent forward on the mat, the trunk resting on the hip and shoulder, the head on a pillow
const SIDE_LYING = { ox: -90, ly: -90, ts: 14, saL: 10, sfL: 90, efL: 110, nt: 0, nl: -22 };
const ON = { sit: { seat: 0.46, feet: { R: 0, L: 0 } }, stand: { feet: { R: 0, L: 0 } }, mat: { mat: 0.016, sink: { 0: 0.075 }, hipExt: -2 }, side: { mat: 0.016, soft: { 9: 0.004, 10: 0.004 } } };
// the left arm resting: on the thigh when sitting, by the side otherwise
const LEFT_ON_LAP = { sfL: 30, efL: 55, fpL: 150, saL: 8 };
const LEFT_ON_TABLE = { sfL: 25, efL: 75, fpL: 165, saL: 4 };

// how the hand page's movements show on the body's right hand
function handToBody(p) {
  const c = p.c || [0, 0, 0, 0], avg = (c[0] + c[1] + c[2] + c[3]) / 4;
  return { wfR: p.wf || 0, fcR: Math.max(avg, p.xm || 0), ftR: Math.max(avg, p.xp || 0, p.xd || 0) * 0.95, fpR: p.fr ?? 0 };
}
function legToBody(p, both) {
  const o = { hfR: p.hf || 0, haR: p.ha || 0, hrR: p.hr || 0, kfR: p.kf || 0, afR: p.af || 0, ox: p.ox || 0, ly: p.ly || 0 };
  if (both) Object.assign(o, { hfL: o.hfR, haL: o.haR, hrL: o.hrR, kfL: o.kfR, afL: o.afR });
  return o;
}

// per exercise: base position, where the body rests (on), props, camera, and extra per-position changes (by position index)
const SETUPS = {
  // ----- carpal tunnel (right hand) -----
  'median-glide': { base: { ...SIT, sfR: 18, efR: 118, ...LEFT_ON_LAP }, on: ON.sit, props: ['chair'], cam: { at: 'upper', dir: [-1, 0.15, 0.55], dist: 3.0 },
    extra: { 5: { sfL: 42, saL: -26, efL: 112, fpL: 60, wfL: 10 } } },
  'tendon-glide': { base: { ...SIT, sfR: 45, efR: 126, ...LEFT_ON_TABLE }, on: ON.sit, props: ['chair', 'table'], cam: { at: 'upper', dir: [-0.9, 0.2, 0.75], dist: 3.0 } },
  'wrist-flex-stretch': { base: { sfR: 88, efR: 0, sfL: 70, saL: -12, efL: 45, fpL: 160 }, on: ON.stand, props: [], cam: { at: 'upper', dir: [-1, 0.15, 0.5], dist: 3.0 },
    extra: { 1: { sfL: 78, saL: -18, efL: 30, wfL: -20 } } },
  'wrist-ext-stretch': { base: { sfR: 88, efR: 0, sfL: 70, saL: -12, efL: 45, fpL: 170 }, on: ON.stand, props: [], cam: { at: 'upper', dir: [-1, 0.15, 0.5], dist: 3.0 },
    extra: { 1: { sfL: 78, saL: -16, efL: 30, wfL: 30 } } },
  'fist-spread': { base: { ...SIT, sfR: 45, efR: 126, fpR: 0, ...LEFT_ON_TABLE }, on: ON.sit, props: ['chair', 'table'], cam: { at: 'upper', dir: [-0.5, 0.15, 1], dist: 3.0 } },
  'hand-shake': { base: { sfR: 14, efR: 25 }, on: ON.stand, props: [], cam: { at: 'body', dir: [-0.6, 0.12, 1], dist: 4.1 } },
  'thumb-opp': { base: { ...SIT, sfR: 45, efR: 126, fpR: 0, ...LEFT_ON_TABLE }, on: ON.sit, props: ['chair', 'table'], cam: { at: 'upper', dir: [-0.5, 0.15, 1], dist: 3.0 } },
  'grip': { base: { ...SIT, sfR: 12, efR: 86, ...LEFT_ON_TABLE }, on: ON.sit, props: ['chair', 'table'], cam: { at: 'upper', dir: [-0.8, 0.3, 0.9], dist: 3.0 } },
  'wrist-rom': { base: { ...SIT, sfR: 28, efR: 66, ...LEFT_ON_TABLE }, on: ON.sit, props: ['chair', 'table'], cam: { at: 'upper', dir: [-1, 0.2, 0.55], dist: 3.0 } },
  'forearm-turn': { base: { ...SIT, sfR: 4, efR: 90, ...LEFT_ON_LAP }, on: ON.sit, props: ['chair'], cam: { at: 'upper', dir: [-0.5, 0.15, 1], dist: 3.0 } },
  // ----- kneecap pain and other knee plans (right leg) -----
  'quad-set': { leg: true, base: { ...SUPINE }, on: ON.mat, props: ['mat'], cam: { at: 'body', dir: [-1, 0.6, 0.25], dist: 3.4 } },
  'slr': { leg: true, base: { ...SUPINE, hfL: 50, kfL: 105, afL: -35 }, on: ON.mat, props: ['mat'], cam: { at: 'body', dir: [-1, 0.55, 0.25], dist: 3.4 } },
  'heel-slide': { leg: true, base: { ...SUPINE }, on: ON.mat, props: ['mat'], cam: { at: 'body', dir: [-1, 0.6, 0.25], dist: 3.4 } },
  'side-leg-raise': { leg: true, base: { ...SIDE_LYING, hfL: 20, kfL: 35, sfR: 0 }, on: ON.side, props: ['mat', 'pillow'], cam: { at: 'body', dir: [-1, 0.4, 0.2], dist: 4.8 } },
  'clam': { leg: true, both: true, base: { ...SIDE_LYING }, on: ON.side, props: ['mat', 'pillow'], cam: { at: 'body', dir: [0.25, 0.8, 1], dist: 4.1 }, keepLeft: true },
  'bridge': { leg: true, both: true, base: { ...SUPINE }, on: ON.mat, props: ['mat'], cam: { at: 'body', dir: [-1, 0.35, 0.2], dist: 3.5 },
    // feet flat on the mat: ankle = knee - hip - 90 when lying on the back
    lift: { 0: { hfR: 46, hfL: 46, kfR: 100, kfL: 100, afR: -40, afL: -40 }, 1: { ox: -113, nf: 16, hfR: 0, hfL: 0, kfR: 105, kfL: 105, afR: -8, afL: -8, sfR: -34, sfL: -34 }, 2: { hfR: 46, hfL: 46, kfR: 100, kfL: 100, afR: -40, afL: -40 } } },
  'mini-squat': { leg: true, both: true, base: { sfR: 30, sfL: 30, efR: 20, efL: 20 }, on: ON.stand, props: [], cam: { at: 'body', dir: [-1, 0.1, 0.55], dist: 4.1 }, trunk: 0.45 },
  'wall-sit': { leg: true, both: true, base: {}, on: { feet: { R: 0, L: 0 }, wall: -0.1 }, props: ['wall'], cam: { at: 'body', dir: [-1, 0.1, 0.5], dist: 4.1 } },
  'step-down': { leg: true, base: { hfL: 22, afL: 5, sfL: 10, saL: 22 }, on: { feet: { R: 0.15, L: null } }, props: ['step'], cam: { at: 'body', dir: [-0.45, 0.12, 1], dist: 4.1 }, trunk: 0.3 },
  'step-up': { leg: true, base: {}, on: { feet: { R: 0.15, L: 0 } }, props: ['step'], cam: { at: 'body', dir: [-1, 0.1, 0.6], dist: 4.1 }, trunk: 0.3 },
  'quad-stretch': { leg: true, base: { sfL: 32, saL: 18, efL: 12, fpL: 150 }, on: { feet: { R: null, L: 0 } }, props: ['chairSide'], cam: { at: 'body', dir: [-1, 0.1, 0.45], dist: 4.1 },
    extra: { 1: { sfR: -42, efR: 25, saR: 12, fpR: 40, fcR: 0.7, ftR: 0.7 } } },
  'ham-stretch': { leg: true, base: { ...SUPINE }, on: ON.mat, props: ['mat'], cam: { at: 'body', dir: [-1, 0.5, 0.25], dist: 3.4 },
    extra: { 1: { sfR: 24, efR: 6, sfL: 24, efL: 8, saL: -16, saR: 2 } } }, // hands hold behind the raised thigh (Dec 14)
  'calf-stretch': { leg: true, base: { sfR: 78, sfL: 78, efR: 25, efL: 25, saR: 12, saL: 12, fpR: 150, fpL: 150, hfL: 0, kfL: 0 }, on: ON.stand, props: ['wallFront'], cam: { at: 'body', dir: [-1, 0.12, 0.25], dist: 4.1 },
    extra: { 1: { hfL: 32, kfL: 35, afL: 4, tf: 6, sfR: 82, sfL: 82, efR: 35, efL: 35 } } },
  'hip-abd-stand': { leg: true, base: { sfL: 32, saL: 18, efL: 12, fpL: 150 }, on: { feet: { R: null, L: 0 } }, props: ['chairSide'], cam: { at: 'body', dir: [-0.2, 0.1, 1], dist: 4.1 } },
  'ham-curl': { leg: true, base: { sfL: 32, saL: 18, efL: 12, fpL: 150 }, on: { feet: { R: null, L: 0 } }, props: ['chairSide'], cam: { at: 'body', dir: [-1, 0.1, 0.4], dist: 4.1 } },
};

export const BODY_ANIMS = {};
for (const [id, a] of Object.entries(ANIMS)) {
  const s = SETUPS[id]; if (!s) continue;
  const poses = a.poses.map((ps, i) => {
    const moved = s.leg ? legToBody(ps.p, s.both) : handToBody(ps.p);
    if (s.leg && s.keepLeft && s.both) Object.assign(moved, { haL: 0, hrL: 0 }); // clam: only the top knee opens
    const p = { ...s.base, ...moved, ...(s.extra?.[i] || {}), ...(s.lift?.[i] || {}) };
    // standing knee bends: lean the trunk forward a little, as people do
    if (s.trunk && moved.hfR) p.tf = (p.tf || 0) + moved.hfR * s.trunk;
    if (s.leg && (p.ox || 0) === 0) { delete p.ox; delete p.ly; }
    if (s.leg && s.base.ox) { p.ox = s.base.ox; if (s.base.ly) p.ly = s.base.ly; } // the whole body's own lying tilt, not the leg page's
    if (s.lift?.[i]) Object.assign(p, s.lift[i]);
    return { ...ps, p };
  });
  BODY_ANIMS[id] = { ...a, page: 'body', from: a.page, on: s.on, props: s.props, bcam: s.cam,
    work: (a.work || []).map((w) => ({ ...w, names: bodyNames(w.ids) })), poses };
}
export const bodyFull = (p) => ({ ...BODY_REST, ...p });
