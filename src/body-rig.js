// Whole-body rig (v0.62.0-preview): lets the Body Explorer stand, sit, lie down and move its trunk, head, arms, hands and
// legs, so home exercises play on the full body (Suri, Dec 9). Every pack is skinned on the GPU: each vertex follows one
// body segment, or a blend of two across a joint. Joint centres are measured from the bones of the model itself.
// Units: metres. +X is the body's left, +Y up, +Z the front. The model stands in an A-pose with the palms forward.
// FOR REVIEW: an illustration of positions, not a biomechanical model (no muscle bulging, fingers bend as one).
import * as THREE from 'three';

const D = THREE.MathUtils.degToRad;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// segments: 0 pelvis (root), 1 lower trunk (turns at the L5/S1 disc), 2 upper trunk (T12/L1), 3 head and neck (C5/C6),
// right arm 4-8 (upper arm, forearm, hand, fingers, finger ends), left arm 9-13, right leg 14-16 (thigh, shank, foot), left 17-19
export const NSEG = 20;
const ARM = { R: 4, L: 9 }, LEG = { R: 14, L: 17 };
const SIDES = ['R', 'L'];
export const SEG_NAMES = ['pelvis', 'lower trunk', 'upper trunk', 'head',
  'right upper arm', 'right forearm', 'right hand', 'right fingers', 'right finger ends',
  'left upper arm', 'left forearm', 'left hand', 'left fingers', 'left finger ends',
  'right thigh', 'right shank', 'right foot', 'left thigh', 'left shank', 'left foot'];
const PARENT = [-1, 0, 1, 2, 2, 4, 5, 6, 7, 2, 9, 10, 11, 12, 0, 14, 15, 0, 17, 18];
const sideOf = (s) => (s >= 4 && s <= 8) || (s >= 14 && s <= 16) ? 'R' : (s >= 9 && s <= 13) || s >= 17 ? 'L' : null;

// the neutral pose every exercise starts from: standing, arms by the sides, palms toward the thighs
export const BODY_REST = { ox: 0, ly: 0, oy: 0, tf: 0, ts: 0, tr: 0, nf: 0, nt: 0, nl: 0 };
for (const s of SIDES) Object.assign(BODY_REST, { [`sf${s}`]: 0, [`sa${s}`]: 6, [`sr${s}`]: 0, [`ef${s}`]: 0, [`fp${s}`]: 80, [`wf${s}`]: 0, [`fc${s}`]: 0.1, [`ft${s}`]: 0.1, [`hf${s}`]: 0, [`ha${s}`]: 0, [`hr${s}`]: 0, [`kf${s}`]: 0, [`af${s}`]: 0 });

// ---------- reading a pack's vertices in metres ----------
export function packWorld(pk) {
  if (pk.world) return pk.world;
  const a = pk.mesh.geometry.attributes.position.array, n = a.length / 3, out = new Float32Array(n * 3);
  const mn = pk.info.min, mx = pk.info.max, sx = (mx[0] - mn[0]) / 65535, sy = (mx[1] - mn[1]) / 65535, sz = (mx[2] - mn[2]) / 65535;
  for (let i = 0; i < n; i++) { out[i * 3] = mn[0] + a[i * 3] * sx; out[i * 3 + 1] = mn[1] + a[i * 3 + 1] * sy; out[i * 3 + 2] = mn[2] + a[i * 3 + 2] * sz; }
  pk.world = out; return out;
}
const ranges = (p) => p.pieces || [[p.v0, p.vc]];
function partPts(pk, name) {
  const p = pk.info.parts.find((q) => q.name === name); if (!p) return null;
  const W = packWorld(pk), out = [];
  for (const [v0, vc] of ranges(p)) for (let i = v0; i < v0 + vc; i++) out.push(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]);
  return out;
}
// centre of the bounding box of the points that pass a test
function boxOf(P, keep = () => true) {
  const lo = V(Infinity, Infinity, Infinity), hi = V(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < P.length; i += 3) if (keep(P[i], P[i + 1], P[i + 2])) { lo.min(V(P[i], P[i + 1], P[i + 2])); hi.max(V(P[i], P[i + 1], P[i + 2])); }
  return { lo, hi, c: lo.clone().add(hi).multiplyScalar(0.5) };
}
// the point furthest along a direction
function extreme(P, d) {
  let best = -Infinity, k = 0;
  for (let i = 0; i < P.length; i += 3) { const t = P[i] * d[0] + P[i + 1] * d[1] + P[i + 2] * d[2]; if (t > best) { best = t; k = i; } }
  return V(P[k], P[k + 1], P[k + 2]);
}

// ---------- building the rig from the skeleton ----------
const FINGERS = ['index finger', 'middle finger', 'ring finger', 'little finger'];
export function buildBodyRig(skel) {
  const pts = (n) => partPts(skel, n);
  const J = new Array(NSEG), caps = Array.from({ length: NSEG }, () => []), samples = [];
  const cap = (s, a, b, r) => caps[s].push({ a: a.clone(), b: b.clone(), r });
  const disc = (n) => { const P = pts(n); return P ? boxOf(P).c : null; };
  const L5 = disc('Intervertebral disk of fifth lumbar vertebra'), T12 = disc('Intervertebral disk'), C5 = disc('Intervertebral disk of fifth cervical vertebra');
  const skull = pts('Frontal bone'), top = V(0, boxOf(skull).hi.y, C5.z + 0.01);
  const hip = {}, knee = {}, ankle = {}, sh = {}, elb = {}, wr = {}, mcp = {}, pip = {}, alpha = {};
  for (const s of SIDES) {
    const side = s === 'R' ? 'right' : 'left', sx = s === 'R' ? -1 : 1;
    const fem = pts(`${side[0].toUpperCase() + side.slice(1)} femur`), fb = boxOf(fem);
    // femoral head: the inner part of the top of the femur (the outer part is the greater trochanter)
    const topF = boxOf(fem, (x, y) => y > fb.hi.y - 0.06), inner = Math.min(Math.abs(topF.lo.x), Math.abs(topF.hi.x));
    hip[s] = boxOf(fem, (x, y) => y > fb.hi.y - 0.055 && Math.abs(x) < inner + 0.045).c;
    const tib = pts(`${cap1(side)} tibia`), tb = boxOf(tib);
    const fBot = boxOf(fem, (x, y) => y < fb.lo.y + 0.03).c;
    knee[s] = V(fBot.x, (fb.lo.y + tb.hi.y) / 2 + 0.012, fBot.z - 0.004);
    const tal = pts(`${cap1(side)} talus`), talB = boxOf(tal);
    ankle[s] = V(talB.c.x, talB.c.y + 0.006, talB.c.z);
    const hum = pts(`${cap1(side)} humerus`), hb = boxOf(hum);
    const hTop = boxOf(hum, (x, y) => y > hb.hi.y - 0.045);
    sh[s] = V(hTop.c.x, hb.hi.y - 0.024, hTop.c.z);
    const hBot = boxOf(hum, (x, y) => y < hb.lo.y + 0.03).c;
    elb[s] = V(hBot.x, hb.lo.y + 0.013, hBot.z);
    wr[s] = boxOf(pts(`${cap1(side)} capitate`)).c;
    const m3 = pts(`${cap1(side)} third metacarpal bone`), m3b = boxOf(m3);
    mcp[s] = boxOf(m3, (x, y) => y < m3b.lo.y + 0.012).c;
    // fingers bend as one: the middle joints of the four fingers, averaged
    const pipPts = FINGERS.map((f) => { const P = pts(`Proximal phalanx of ${side} ${f}`), b = boxOf(P); return boxOf(P, (x, y) => y < b.lo.y + 0.006).c; });
    pip[s] = pipPts.reduce((a, b) => a.add(b), V()).multiplyScalar(0.25);
    // the arm hangs out to the side by this much in the model (A-pose)
    alpha[s] = Math.atan2(Math.abs(elb[s].x - sh[s].x), sh[s].y - elb[s].y);
    const a = ARM[s], l = LEG[s];
    J[a] = sh[s]; J[a + 1] = elb[s]; J[a + 2] = wr[s]; J[a + 3] = mcp[s]; J[a + 4] = pip[s];
    J[l] = hip[s]; J[l + 1] = knee[s]; J[l + 2] = ankle[s];
    cap(a, sh[s], elb[s], 0.045); cap(a + 1, elb[s], wr[s], 0.035); cap(a + 2, wr[s], mcp[s], 0.028);
    const th = [pts(`Proximal phalanx of ${side} thumb`), pts(`Distal phalanx of ${side} thumb`)];
    cap(a + 2, boxOf(pts(`${cap1(side)} trapezium`)).c, boxOf(th[1]).c, 0.014);
    FINGERS.forEach((f, i) => {
      const P = pts(`Proximal phalanx of ${side} ${f}`), b = boxOf(P), tip = boxOf(pts(`Distal phalanx of ${side} ${f}`));
      cap(a + 3, boxOf(P, (x, y) => y > b.hi.y - 0.006).c, pipPts[i], 0.011);
      cap(a + 4, pipPts[i], V(tip.c.x, tip.lo.y + 0.004, tip.c.z), 0.0095);
    });
    const calc = pts(`${cap1(side)} calcaneus`), toe = boxOf(pts(`Distal phalanx of ${side} big toe`)), mt1 = pts(`${cap1(side)} first metatarsal bone`), mt5 = pts(`${cap1(side)} fifth metatarsal bone`);
    const heel = extreme(calc, [0, -1, -0.6]), ball = boxOf(mt1).c;
    cap(l, hip[s], knee[s], 0.075); cap(l + 1, knee[s], ankle[s], 0.05);
    cap(l + 2, ankle[s], heel, 0.035); cap(l + 2, ankle[s], V(ball.x, ball.y, toe.c.z), 0.035); cap(l + 2, boxOf(mt5).c, V(toe.c.x, toe.c.y, toe.c.z), 0.03);
    // points the body rests on: heels, balls of the feet and toes (standing); sitting bones (sitting); all round (lying)
    samples.push({ seg: l + 2, p: heel, tag: `foot${s}`, pad: 0.012 }, { seg: l + 2, p: extreme(mt1, [0, -1, 0.3]), tag: `foot${s}`, pad: 0.012 },
      { seg: l + 2, p: extreme(mt5, [0, -1, 0.2]), tag: `foot${s}`, pad: 0.012 }, { seg: l + 2, p: V(toe.c.x, toe.lo.y, toe.c.z), tag: `foot${s}`, pad: 0.008 });
    const hb2 = pts(`${cap1(side)} hip bone`);
    samples.push({ seg: 0, p: extreme(hb2, [0, -1, -0.15]), tag: `isch${s}`, pad: 0.02 });
    // lying: the outside and back of each body part
    for (const [seg, P] of [[l, fem], [l + 1, tib], [l + 2, calc], [a, hum], [a + 1, pts(`${cap1(side)} ulna`)], [0, hb2], [2, pts(`${cap1(side)} scapula`)], [2, pts(`${cap1(side)} sixth rib`)], [a + 2, pts(`${cap1(side)} third metacarpal bone`)]])
      for (const d of [[0, 0, -1], [0, 0, 1], [sx, 0, 0], [0, -1, 0], [0, 1, 0]]) samples.push({ seg, p: extreme(P, d), tag: 'all', pad: seg === 0 ? 0.03 : seg === 2 ? 0.02 : 0.015 });
    samples.push({ seg: l, p: boxOf(pts(`${cap1(side)} patella`)).c, tag: `knee${s}`, pad: 0.01 }, { seg: a + 1, p: extreme(pts(`${cap1(side)} ulna`), [0, 1, -1]), tag: `elbow${s}`, pad: 0.012 });
  }
  const occ = pts('Occipital bone'), sac = pts('Sacrum');
  for (const d of [[0, 0, -1], [0, 1, 0], [0, 0, 1], [1, 0, 0], [-1, 0, 0]]) samples.push({ seg: 3, p: extreme(occ.concat(skull), d), tag: 'all', pad: 0.01 });
  samples.push({ seg: 0, p: extreme(sac, [0, 0, -1]), tag: 'all', pad: 0.03 }, { seg: 2, p: extreme(pts('Sixth thoracic vertebra'), [0, 0, -1]), tag: 'all', pad: 0.015 });
  const hipC = hip.R.clone().add(hip.L).multiplyScalar(0.5);
  J[0] = hipC; J[1] = L5; J[2] = T12; J[3] = C5;
  cap(0, hip.R, hip.L, 0.1); cap(0, hipC.clone().setY(hipC.y - 0.06), L5, 0.11);
  cap(1, L5, T12, 0.12);
  cap(2, T12, C5, 0.13); cap(2, sh.R.clone().lerp(sh.L, 0.2), sh.L.clone().lerp(sh.R, 0.2), 0.08);
  cap(3, C5, top.clone().setY(top.y - 0.09), 0.085);
  // the main direction of each segment, from its joint, for blending across joints
  const axis = new Array(NSEG);
  axis[0] = V(0, 1, 0); axis[1] = V(0, 1, 0); axis[2] = V(0, 1, 0); axis[3] = V(0, 1, 0);
  for (const s of SIDES) {
    const a = ARM[s], l = LEG[s];
    axis[a] = elb[s].clone().sub(sh[s]).normalize(); axis[a + 1] = wr[s].clone().sub(elb[s]).normalize();
    axis[a + 2] = mcp[s].clone().sub(wr[s]).normalize(); axis[a + 3] = pip[s].clone().sub(mcp[s]).normalize(); axis[a + 4] = axis[a + 3].clone();
    axis[l] = knee[s].clone().sub(hip[s]).normalize(); axis[l + 1] = ankle[s].clone().sub(knee[s]).normalize(); axis[l + 2] = V(0, -0.35, 1).normalize();
  }
  return { J, caps, axis, samples, alpha, hipC, pts: { hip, knee, ankle, sh, elb, wr, mcp, pip, L5, T12, C5, top } };
}
function cap1(s) { return s[0].toUpperCase() + s.slice(1); }

// ---------- binding: which segment(s) each vertex follows ----------
// bones follow one segment whole (by name); everything else by distance to the segments, blended across joints
const BONE_SEG = [
  [/^(right|left) hip bone$|^sacrum$|^coccyx$/i, () => 0],
  [/lumbar vertebra$|^intervertebral disk of (first|second|third|fourth|fifth) lumbar/i, () => 1],
  [/thoracic vertebra$|^intervertebral disk( of .*thoracic vertebra)?$|\brib$|costal cartilage|\bsternum\b|manubrium|xiphoid|\bclavicle$|\bscapula$/i, () => 2],
  [/cervical vertebra$|^atlas$|^axis$|intervertebral disk of (axis|.*cervical)|\b(frontal|parietal|temporal|occipital|sphenoid|nasal) bone$|^(ethmoid|vomer|mandible)$|\b(maxilla|zygomatic bone|palatine bone|lacrimal bone)$|tooth$|hyoid|gingiva|(cricoid|thyroid|alar|arytenoid|corniculate|cuneiform) cartilage$/i, () => 3],
  [/\bhumerus$/i, (s) => ARM[s]], [/\b(radius|ulna)$/i, (s) => ARM[s] + 1],
  [/\b(scaphoid|lunate|triquetral|pisiform|trapezium|trapezoid|capitate|hamate)$|metacarpal bone$|phalanx of (right|left) thumb$/i, (s) => ARM[s] + 2],
  [/^proximal phalanx of (right|left) (index|middle|ring|little) finger$/i, (s) => ARM[s] + 3],
  [/^(middle|distal) phalanx of (right|left) (index|middle|ring|little) finger$/i, (s) => ARM[s] + 4],
  [/\b(femur|patella)$/i, (s) => LEG[s]], [/\b(tibia|fibula)$/i, (s) => LEG[s] + 1],
  [/\b(talus|calcaneus|cuboid bone|cuneiform bone)$|navicular bone of|metatarsal bone$|phalanx of (right|left) (big|second|third|fourth|little) toe$|sesamoid bone of/i, (s) => LEG[s] + 2],
];
const BLEND = [0, 0.06, 0.08, 0.04, 0.05, 0.035, 0.02, 0.01, 0.008, 0.05, 0.035, 0.02, 0.01, 0.008, 0.06, 0.04, 0.025, 0.06, 0.04, 0.025];
const CHILDREN = Array.from({ length: NSEG }, () => []); PARENT.forEach((p, s) => { if (p >= 0) CHILDREN[p].push(s); });

function capDist(x, y, z, c) {
  const ax = c.b.x - c.a.x, ay = c.b.y - c.a.y, az = c.b.z - c.a.z, px = x - c.a.x, py = y - c.a.y, pz = z - c.a.z;
  const ll = ax * ax + ay * ay + az * az; let t = ll > 1e-12 ? (px * ax + py * ay + pz * az) / ll : 0; t = Math.max(0, Math.min(1, t));
  const dx = px - ax * t, dy = py - ay * t, dz = pz - az * t; return Math.sqrt(dx * dx + dy * dy + dz * dz);
}
// private region (kept on the pelvis, so it never stretches with the thighs)
// trunk-to-arm muscles: [name, distance from the shoulder joint (m) where the arm's share starts to fall, where it reaches 0]
const SPAN = [
  [/pectoralis major/i, 0.03, 0.2], [/latissimus dorsi/i, 0.03, 0.22], [/teres major/i, 0.03, 0.14],
  [/pectoralis minor|subclavius|serratus anterior|trapezius|rhomboid|levator scapulae/i, 0, 0.001],
  // the shoulder blade's own muscles (the rig has no shoulder blade): trunk near the spine, arm near the shoulder
  [/infraspinatus|supraspinatus|subscapularis|teres minor/i, 0.03, 0.13],
];
const TRUNK_ONLY = /diaphragm|sphincter|puborectalis|coccygeus|perine|levator ani|ischiocavernosus|bulbospongiosus|intercostal|external oblique|internal oblique|rectus abdominis|transversus abdominis|transversus thoracis|levatores costarum|serratus posterior|iliocostalis|longissimus|spinalis|multifidus|rotatores|quadratus lumborum/i;
export function bindPack(pk, rig, { keep = null } = {}) {
  const W = packWorld(pk), n = W.length / 3, out = new Uint8Array(n * 4);
  const { caps, axis } = rig, J = rig.J0 || rig.J; // binding is done on the source body (before arms are lengthened)
  const seg = new Int8Array(n).fill(-1);
  for (const p of pk.info.parts) {
    const side = /\bright\b/i.test(p.name) ? 'R' : /\bleft\b/i.test(p.name) ? 'L' : null;
    if (pk.info.id !== 'skeleton' && pk.info.id !== 'joints') continue;
    const hit = BONE_SEG.find(([re]) => re.test(p.name)); if (!hit) continue;
    const s = hit[1](side || 'R'); if (s == null || ((s >= 4) && !side)) continue;
    for (const [v0, vc] of ranges(p)) seg.fill(s, v0, v0 + vc);
  }
  // muscles that run from the trunk to the upper arm (chest, broad back, deltoid): each vertex blends trunk -> arm by its
  // distance from the shoulder joint, so the whole muscle stretches smoothly instead of tearing where the nearest-segment
  // choice flips (Suri, Dec 11: the chest looked shredded with the arm raised)
  const span = new Float32Array(n).fill(-1), spanSide = new Int8Array(n);
  if (pk.info.id === 'muscles') for (const p of pk.info.parts) {
    const hit = SPAN.find(([re]) => re.test(p.name)); if (!hit) continue;
    const side = /\bright\b/i.test(p.name) ? 'R' : /\bleft\b/i.test(p.name) ? 'L' : null; if (!side) continue;
    const [, r0, r1] = hit, Js = J[ARM[side]];
    for (const [v0, vc] of ranges(p)) for (let i = v0; i < v0 + vc; i++) {
      const d = Math.hypot(W[i * 3] - Js.x, W[i * 3 + 1] - Js.y, W[i * 3 + 2] - Js.z);
      span[i] = 1 - smooth(d, r0, r1); spanSide[i] = ARM[side];
    }
  }
  // muscles of the chest wall, belly and back: they stay on the trunk (near the armpit the nearest-segment choice gave
  // some of their points to the raised arm, which pulled them into spikes; Suri, Dec 11)
  const trunkOnly = new Uint8Array(n), vSide = new Int8Array(n); // vSide: -1 right, 1 left (from the part's name), 0 none
  if (pk.info.id === 'muscles') for (const p of pk.info.parts) { const sd = /\bright\b/i.test(p.name) ? -1 : /\bleft\b/i.test(p.name) ? 1 : 0; if (sd) for (const [v0, vc] of ranges(p)) vSide.fill(sd, v0, v0 + vc); }
  if (pk.info.id === 'muscles') for (const p of pk.info.parts) if (TRUNK_ONLY.test(p.name)) for (const [v0, vc] of ranges(p)) trunkOnly.fill(1, v0, v0 + vc);
  for (let i = 0; i < n; i++) {
    const x = W[i * 3], y = W[i * 3 + 1], z = W[i * 3 + 2];
    if (seg[i] >= 0) { out[i * 4] = out[i * 4 + 1] = seg[i]; continue; }
    if (span[i] >= 0) { out[i * 4] = 2; out[i * 4 + 1] = spanSide[i]; out[i * 4 + 2] = Math.round(span[i] * 255); continue; }
    const inPrivate = keep && Math.abs(x - keep.c[0]) < keep.r[0] && Math.abs(y - keep.c[1]) < keep.r[1] && Math.abs(z - keep.c[2]) < keep.r[2];
    let best = 0, bs = Infinity;
    for (let s = 0; s < (trunkOnly[i] ? 4 : NSEG); s++) {
      const sd = sideOf(s);
      if (sd && (inPrivate || (sd === 'R' ? x > -0.012 : x < 0.012))) continue;
      for (const c of caps[s]) { const d = capDist(x, y, z, c) / c.r; if (d < bs) { bs = d; best = s; } }
    }
    let a = best, b = best, f = 0;
    // round the shoulder (skin and the muscles not blended above): upper trunk -> upper arm by the distance down the arm,
    // fading out away from the arm, so the armpit and shoulder stretch smoothly when the arm is raised or brought forward
    if ((pk.info.id === 'muscles' || pk.info.id === 'skin') && !trunkOnly[i] && (best === 1 || best === 2 || best === 4 || best === 9) && Math.abs(x) > 0.05) {
      const ua = (vSide[i] || Math.sign(x)) < 0 ? 4 : 9, dx = x - J[ua].x, dy = y - J[ua].y, dz = z - J[ua].z, t = dx * axis[ua].x + dy * axis[ua].y + dz * axis[ua].z;
      const rad = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - t * t));
      if (t > -0.1 && t < 0.2 && rad < 0.14) {
        const w = smooth(rad, 0.07, 0.14), fArm = best === ua ? smooth(t, -0.05, 0.1) * (1 - w) + w : smooth(t, -0.05, 0.1) * (1 - w) * (1 - smooth(t, 0.12, 0.2));
        out[i * 4] = 2; out[i * 4 + 1] = ua; out[i * 4 + 2] = Math.round(Math.min(1, fArm) * 255); continue;
      }
    }
    // round the hip (muscles and skin): blend pelvis -> thigh by the distance down the thigh, so the buttock, groin and
    // the muscles crossing the hip bend smoothly with a raised or bent leg instead of tearing into long spikes (Suri, Dec 12)
    if ((pk.info.id === 'muscles' || pk.info.id === 'skin') && !trunkOnly[i] && (best === 0 || best === 14 || best === 17) && y < J[14].y + 0.06 && (vSide[i] || Math.abs(x) > 0.002)) {
      const th = (vSide[i] || Math.sign(x)) < 0 ? 14 : 17, t = (x - J[th].x) * axis[th].x + (y - J[th].y) * axis[th].y + (z - J[th].z) * axis[th].z;
      if (t > -0.14 && t < 0.3) { out[i * 4] = 0; out[i * 4 + 1] = th; out[i * 4 + 2] = Math.round(smooth(t, -0.08, 0.14) * Math.max(vSide[i] ? 1 : smooth(Math.abs(x), 0.0, 0.045), smooth(t, 0.16, 0.24)) * 255); continue; }
    }
    // near this segment's own joint: blend with the parent
    const p = PARENT[best], w = BLEND[best];
    const t0 = p >= 0 ? (x - J[best].x) * axis[best].x + (y - J[best].y) * axis[best].y + (z - J[best].z) * axis[best].z : Infinity;
    if (trunkOnly[i]) { /* trunk and head segments only: no blend toward an arm or leg */ if (p >= 0 && t0 < w) { a = p; b = best; f = smooth(t0, -w, w); } }
    else if (p >= 0 && t0 < w) { a = p; b = best; f = smooth(t0, -w, w); }
    else {
      // near a child's joint (and within reach of the child, not across the body): blend with the child
      let bt = -Infinity;
      for (const c of CHILDREN[best]) {
        if (inPrivate && sideOf(c)) continue;
        const wc = BLEND[c], dx = x - J[c].x, dy = y - J[c].y, dz = z - J[c].z, t = dx * axis[c].x + dy * axis[c].y + dz * axis[c].z;
        const rad = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - t * t)), reach = caps[c][0].r * 2.4;
        if (t > -wc && rad < reach && t > bt) { bt = t; a = best; b = c; f = smooth(t, -wc, wc); }
      }
    }
    out[i * 4] = a; out[i * 4 + 1] = b; out[i * 4 + 2] = Math.round(f * 255);
  }
  return out;
}

// ---------- posing ----------
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _t = new THREE.Matrix4(), _u = new THREE.Matrix4();
const X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
function rotAbout(J, q, out) { _m.makeRotationFromQuaternion(q); out.makeTranslation(J.x, J.y, J.z).multiply(_m).multiply(_u.makeTranslation(-J.x, -J.y, -J.z)); return out; }
const qa = (ax, deg) => new THREE.Quaternion().setFromAxisAngle(ax, D(deg));
// matrices (world, metres) for a pose; anchor: { feet: { R: h, L: h } } standing, { seat: h, feet } sitting, { mat: h } lying
export function poseMatrices(rig, v, anchor) {
  const { J, axis, alpha } = rig, M = rig.M ||= Array.from({ length: NSEG }, () => new THREE.Matrix4()), L = new THREE.Matrix4();
  const local = (s, q) => rotAbout(J[s], q, L);
  // root: lie on the back (ox -90), then on the side (ly), turned about the hips
  M[0].copy(local(0, qa(Z, v.ly).multiply(qa(X, v.ox)).multiply(qa(Y, v.oy))));
  const trunk = (k) => qa(X, v.tf * k).multiply(qa(Z, v.ts * k)).multiply(qa(Y, v.tr * k));
  M[1].multiplyMatrices(M[0], local(1, trunk(0.4)));
  M[2].multiplyMatrices(M[1], local(2, trunk(0.6)));
  M[3].multiplyMatrices(M[2], local(3, qa(X, v.nf).multiply(qa(Y, v.nt)).multiply(qa(Z, v.nl || 0))));
  for (const s of SIDES) {
    const a = ARM[s], l = LEG[s], sg = s === 'R' ? 1 : -1;
    const up = axis[a].clone().negate(), foreUp = axis[a + 1].clone().negate();
    // shoulder: forward (sf), out to the side (sa, from hanging straight down) and turning out (sr)
    const qs = qa(X, -v[`sf${s}`]).multiply(qa(Z, sg * (-v[`sa${s}`] + THREE.MathUtils.radToDeg(alpha[s])))).multiply(qa(up, -sg * v[`sr${s}`]));
    M[a].multiplyMatrices(M[2], local(a, qs));
    const hinge = (ax) => Z.clone().cross(ax).normalize();
    M[a + 1].multiplyMatrices(M[a], local(a + 1, qa(hinge(axis[a]), -v[`ef${s}`]).multiply(qa(foreUp, sg * v[`fp${s}`]))));
    M[a + 2].multiplyMatrices(M[a + 1], local(a + 2, qa(hinge(axis[a + 1]), -v[`wf${s}`])));
    M[a + 3].multiplyMatrices(M[a + 2], local(a + 3, qa(hinge(axis[a + 2]), -90 * v[`fc${s}`])));
    M[a + 4].multiplyMatrices(M[a + 3], local(a + 4, qa(hinge(axis[a + 3]), -100 * v[`ft${s}`])));
    const qh = qa(X, -(v[`hf${s}`] + (anchor?.hipExt || 0))).multiply(qa(Z, -sg * v[`ha${s}`])).multiply(qa(Y, -sg * v[`hr${s}`]));
    M[l].multiplyMatrices(M[0], local(l, qh));
    M[l + 1].multiplyMatrices(M[l], local(l + 1, qa(X, v[`kf${s}`])));
    M[l + 2].multiplyMatrices(M[l + 1], local(l + 2, qa(X, -v[`af${s}`])));
  }
  // put the body on the floor, the seat or the mat: lift (or lower) it until the lowest resting point touches
  if (anchor) {
    let lift = -Infinity; const q = V();
    for (const sp of rig.samples) {
      let h = null;
      if (anchor.mat != null && !(anchor.noArms && sp.seg >= 4 && sp.seg <= 13)) h = anchor.mat; // lying: the body, not the arm under the head, rests on the mat
      if (anchor.feet && sp.tag.startsWith('foot') && anchor.feet[sp.tag.slice(4)] != null) h = anchor.feet[sp.tag.slice(4)];
      if (anchor.seat != null && sp.tag.startsWith('isch')) h = anchor.seat;
      if (h == null) continue;
      q.copy(sp.p).applyMatrix4(M[sp.seg]);
      // sink: soft parts (the buttocks) flatten on a mat, so they may go this far into it
      lift = Math.max(lift, h + sp.pad - q.y - (anchor.sink?.[sp.seg] || 0));
    }
    if (lift > -Infinity) { _t.makeTranslation(0, lift, 0); for (const m of M) m.premultiply(_t); }
    // wall: slide the body back until the back of the trunk touches the wall at z = anchor.wall (the wall sit)
    if (anchor.wall != null) {
      let zmin = Infinity;
      for (const sp of rig.samples) { if (sp.seg > 2) continue; q.copy(sp.p).applyMatrix4(M[sp.seg]); zmin = Math.min(zmin, q.z - sp.pad); }
      if (zmin < Infinity) { _t.makeTranslation(0, 0, anchor.wall - zmin); for (const m of M) m.premultiply(_t); }
    }
  }
  return M;
}
export const posed = (rig, seg, p) => p.clone().applyMatrix4(rig.M[seg]);
export const sample = (rig, tag) => rig.samples.filter((s) => s.tag === tag).map((s) => posed(rig, s.seg, s.p));

// ---------- GPU skinning (added to the Body Explorer's materials) ----------
// aSeg = (segment a, segment b, blend 0..255); uBones are world matrices, applied to world positions
export function skinUniforms(info) {
  return { uBones: { value: Array.from({ length: NSEG }, () => new THREE.Matrix4()) }, uPosed: { value: 0 }, uMin: { value: V(...info.min) }, uSize: { value: V(...info.max).sub(V(...info.min)) } };
}
export function patchSkinning(sh, U) {
  Object.assign(sh.uniforms, U);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>
      attribute vec4 aSeg; uniform mat4 uBones[${NSEG}]; uniform float uPosed; uniform vec3 uMin; uniform vec3 uSize;`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      mat4 skA = uBones[int(aSeg.x + 0.5)], skB = uBones[int(aSeg.y + 0.5)]; float skF = aSeg.z / 255.0;
      if (uPosed > 0.5) {
        vec3 nw = objectNormal / uSize;
        objectNormal = uSize * mix(mat3(skA) * nw, mat3(skB) * nw, skF);
      }`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      if (uPosed > 0.5) {
        vec4 w = vec4(uMin + transformed * uSize, 1.0);
        transformed = (mix((skA * w).xyz, (skB * w).xyz, skF) - uMin) / uSize;
      }`);
}

// The source body's upper arm is short (shoulder to elbow 27.5 cm at 1.73 m; anatomy review Dec 14: fingertips should
// reach mid-thigh): move the elbow and everything below it down the upper-arm axis by dl metres. Vertices follow in the
// shaders (uArm*) and on the CPU (armShift); binding keeps the original joints (rig.J0).
export function lengthenArms(rig, dl) {
  if (rig.J0) return;
  const { J, axis, samples, pts } = rig;
  rig.J0 = J.map((v) => v.clone()); rig.armD = {};
  for (const s of SIDES) {
    const a = ARM[s], d = axis[a].clone().multiplyScalar(dl), A = rig.J0[a], B = rig.J0[a + 1], ab = B.clone().sub(A), L2 = ab.lengthSq();
    rig.armD[a] = d;
    for (let k = a + 1; k <= a + 4; k++) J[k].add(d);
    for (const sm of samples) {
      if (sm.seg > a && sm.seg <= a + 4) sm.p = sm.p.clone().add(d);
      else if (sm.seg === a) { const t = Math.min(1, Math.max(0, sm.p.clone().sub(A).dot(ab) / L2)); sm.p = sm.p.clone().addScaledVector(d, t); }
    }
    for (const k of ['elb', 'wr', 'mcp', 'pip']) if (pts[k]?.[s]) pts[k][s] = pts[k][s].clone().add(d);
  }
}
// CPU copy of the shader's arm shift: v (rest, metres) of segment sg
export function armShift(rig, v, sg) {
  if (!rig.armD) return v;
  const a = sg >= 4 && sg <= 8 ? 4 : sg >= 9 && sg <= 13 ? 9 : -1; if (a < 0) return v;
  const d = rig.armD[a];
  if (sg > a) return v.add(d);
  const A = rig.J0[a], B = rig.J0[a + 1], abx = B.x - A.x, aby = B.y - A.y, abz = B.z - A.z;
  const t = Math.min(1, Math.max(0, ((v.x - A.x) * abx + (v.y - A.y) * aby + (v.z - A.z) * abz) / (abx * abx + aby * aby + abz * abz)));
  return v.addScaledVector(d, t);
}
// The rig as seen by a mesh already made in the lengthened-arm rest stance (the Meshy figure, body-figure.js): joints with
// the arms lengthened and the arm capsules moved with them, and no J0, so bindPack binds on the lengthened joints
export function lengthenedRig(rig) {
  const caps = rig.caps.map((cs, s) => cs.map((c) => {
    const a = s >= 4 && s <= 8 ? 4 : s >= 9 && s <= 13 ? 9 : -1; if (a < 0 || !rig.armD) return c;
    const d = rig.armD[a], A = rig.J0[a], B = rig.J0[a + 1], ab = B.clone().sub(A), L2 = ab.lengthSq();
    const mv = (p) => (s > a ? p.clone().add(d) : p.clone().addScaledVector(d, Math.min(1, Math.max(0, p.clone().sub(A).dot(ab) / L2))));
    return { a: mv(c.a), b: mv(c.b), r: c.r };
  }));
  return { J: rig.J, caps, axis: rig.axis };
}
