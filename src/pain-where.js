// Place names for a point on the body ("Inner side of the right knee"), from the whole-body model's coordinates
// (metres; the patient's right is -x, the front is +z). Used by the pain map (pain.js) and by pain marking on the
// region pages (pain-mark.js, which maps its points back to the body first).
import * as THREE from 'three';
// ---------- where on the body is a point? (patient's own right and left; right is -x, front is +z) ----------
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function segs(s) { // one side's limbs, s = -1 right, +1 left
  const X = (x) => -x * s; // x given for the right side (negative); flipped for the left
  return [
    ['upperarm', V(X(-0.18), 1.40, -0.03), V(X(-0.225), 1.10, -0.03), 0.05],
    ['forearm', V(X(-0.225), 1.10, -0.03), V(X(-0.275), 0.86, 0.0), 0.04],
    ['hand', V(X(-0.275), 0.86, 0.0), V(X(-0.315), 0.725, 0.0), 0.035],
    ['thigh', V(X(-0.09), 0.90, -0.01), V(X(-0.083), 0.465, 0.0), 0.075],
    ['shin', V(X(-0.083), 0.465, 0.0), V(X(-0.072), 0.075, -0.02), 0.05],
    ['foot', V(X(-0.072), 0.075, -0.02), V(X(-0.085), 0.01, 0.13), 0.04],
  ].map(([k, a, b, r]) => ({ k, a, b, r, side: s < 0 ? 'right' : 'left' }));
}
const SEGS = [
  { k: 'head', a: V(0, 1.6, 0.005), b: V(0, 1.66, 0.0), r: 0.09 },
  { k: 'neck', a: V(0, 1.45, -0.02), b: V(0, 1.53, -0.01), r: 0.05 },
  { k: 'trunk', a: V(0, 0.84, -0.01), b: V(0, 1.42, -0.02), r: 0.13 },
  ...segs(-1), ...segs(1),
];
const _ab = new THREE.Vector3(), _ap = new THREE.Vector3(), _vp = new THREE.Vector3();
// the nearest limb, trunk, neck or head segment, how far along it, and the closest point on its centre line.
// opts (region pages, whose points are mapped from a separate model and can sit a few cm off these axes):
// only = the segment kinds that page shows, side = the limb side it shows, ends = also count how far a point lies
// past the end of a segment (so a palm a few cm off the hand's axis is not taken for the end of the forearm)
export function nearestAxis(p, opts) {
  let best = null, bd = Infinity, bt = 0;
  for (const s of SEGS) {
    if (opts?.only && !opts.only.includes(s.k)) continue;
    if (opts?.side && s.side && s.side !== opts.side) continue;
    _ab.subVectors(s.b, s.a); _ap.subVectors(p, s.a);
    const raw = _ap.dot(_ab) / _ab.lengthSq(), t = THREE.MathUtils.clamp(raw, 0, 1);
    const past = opts?.ends ? Math.abs(raw - t) * Math.sqrt(_ab.lengthSq()) : 0;
    const d = _ap.sub(_ab.multiplyScalar(t)).length() - s.r + past;
    if (d < bd) { bd = d; best = s; bt = t; }
  }
  return { seg: best, t: bt, point: best.a.clone().lerp(best.b, bt) };
}
export function whereIs(p, n, opts) {
  const { seg: best, t: bt } = nearestAxis(p, opts);
  const side = p.x < 0 ? 'right' : 'left', S = side;
  const sx = Math.sign(p.x) || 1;
  const front = n.z > 0.45, back = n.z < -0.45, up = n.y > 0.6, down = n.y < -0.55;
  const outer = n.x * (best.side ? (best.side === 'left' ? 1 : -1) : sx) > 0.45, inner = n.x * (best.side ? (best.side === 'left' ? 1 : -1) : sx) < -0.45;
  const mid = Math.abs(p.x) < 0.03;
  const y = p.y, t = bt, L = best.side;
  switch (best.k) {
    case 'head':
      if (y < 1.565 && n.z > 0) return mid ? 'Chin' : `${cap(S)} jaw`;
      if (n.z > 0.35 && y < 1.66) return mid ? 'Face (nose and mouth)' : `${cap(S)} side of the face`;
      if (n.z > 0.35) return 'Forehead';
      if (y > 1.69 && n.y > 0.5) return 'Top of the head';
      if (n.z < -0.3) return 'Back of the head';
      return `${cap(S)} side of the head (temple and ear)`;
    case 'neck':
      return front ? 'Front of the neck' : back ? (mid ? 'Back of the neck (over the spine)' : `Back of the neck, ${S} side`) : `${cap(S)} side of the neck`;
    case 'trunk':
      if (front) {
        if (y > 1.22) return mid ? 'Centre of the chest (breastbone)' : `${cap(S)} side of the chest`;
        if (y > 1.08) return Math.abs(p.x) < 0.04 ? 'Upper belly, centre' : `Upper belly, ${S} side`;
        if (y > 0.95) return Math.abs(p.x) < 0.035 ? 'Lower belly, centre (around the belly button)' : `Lower belly, ${S} side`;
        return Math.abs(p.x) < 0.04 ? 'Lower belly, just above the pubic bone' : `${cap(S)} groin`;
      }
      if (back) {
        const spine = Math.abs(p.x) < 0.03 ? ' (over the spine)' : `, ${S} side`;
        if (y > 1.25) return Math.abs(p.x) > 0.07 ? `${cap(S)} shoulder blade` : `Upper back${spine}`;
        if (y > 1.12) return `Middle of the back${spine}`;
        if (y > 0.97) return `Lower back${spine}`;
        return Math.abs(p.x) < 0.035 ? 'Tailbone and sacrum' : `${cap(S)} buttock`;
      }
      if (y > 1.36 && up) return `Top of the ${S} shoulder`;
      if (y > 1.18) return `${cap(S)} side of the ribs (under the arm)`;
      if (y > 0.97) return `${cap(S)} side of the waist (flank)`;
      return `Outer ${S} hip`;
    case 'upperarm':
      if (t < 0.17) return front ? `Front of the ${L} shoulder` : back ? `Back of the ${L} shoulder` : `${cap(L)} shoulder`;
      if (t > 0.86) return elbow(L, front, back, inner, outer);
      return `${cap(L)} upper arm` + (front ? ', front (biceps)' : back ? ', back (triceps)' : inner ? ', inner side' : outer ? ', outer side' : '');
    case 'forearm':
      if (t < 0.13) return elbow(L, front, back, inner, outer);
      if (t > 0.88) return `${cap(L)} wrist` + (front ? ', palm side' : back ? ', back' : outer ? ', thumb side' : inner ? ', little-finger side' : '');
      return `${cap(L)} forearm` + (front ? ', palm side' : back ? ', back' : outer ? ', thumb side' : inner ? ', little-finger side' : '');
    case 'hand':
      if (t < 0.12) return `${cap(L)} wrist` + (front ? ', palm side' : back ? ', back' : '');
      if (t > 0.5) return `${cap(L)} fingers`;
      return front ? `${cap(L)} palm` : back ? `Back of the ${L} hand` : outer ? `${cap(L)} hand, thumb side` : `${cap(L)} hand, little-finger side`;
    case 'thigh':
      if (t < 0.16) return front ? `Front of the ${L} hip (groin crease)` : back ? `${cap(L)} buttock` : outer ? `Outer ${L} hip` : `Inner ${L} thigh, top`;
      if (t > 0.86) return knee(L, front, back, inner, outer);
      return `${cap(L)} thigh` + (front ? ', front' : back ? ', back (hamstrings)' : inner ? ', inner side' : outer ? ', outer side' : '');
    case 'shin':
      if (t < 0.12) return knee(L, front, back, inner, outer);
      if (t > 0.86) return back ? `Back of the ${L} ankle (Achilles tendon)` : inner ? `Inner ${L} ankle` : outer ? `Outer ${L} ankle` : `Front of the ${L} ankle`;
      return front ? `${cap(L)} shin` : back ? `${cap(L)} calf` : inner ? `Inner side of the ${L} lower leg` : outer ? `Outer side of the ${L} lower leg` : `${cap(L)} lower leg`;
    case 'foot':
      if (down || y < 0.012) return t < 0.3 ? `${cap(L)} heel, underneath` : `Sole of the ${L} foot`;
      if (t < 0.12) return back ? `${cap(L)} heel` : inner ? `Inner ${L} ankle` : outer ? `Outer ${L} ankle` : `Front of the ${L} ankle`;
      if (p.z < -0.04) return `${cap(L)} heel`;
      if (t > 0.78) return `${cap(L)} toes`;
      return `Top of the ${L} foot` + (inner ? ', inner side' : outer ? ', outer side' : '');
  }
  return 'Body';
}
function cap(s) { return s[0].toUpperCase() + s.slice(1); }
function elbow(L, front, back, inner, outer) { return front ? `Inside of the ${L} elbow` : back ? `Point of the ${L} elbow` : outer ? `Outer ${L} elbow (thumb side)` : inner ? `Inner ${L} elbow (funny-bone side)` : `${cap(L)} elbow`; }
function knee(L, front, back, inner, outer) { return front ? `Front of the ${L} knee (kneecap)` : back ? `Back of the ${L} knee` : inner ? `Inner side of the ${L} knee` : outer ? `Outer side of the ${L} knee` : `${cap(L)} knee`; }
